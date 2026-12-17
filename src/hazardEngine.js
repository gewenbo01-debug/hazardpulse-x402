/**
 * Deterministic Zero-Key Geo-Hazard Engine:
 * USGS Earthquake FDSNWS + NASA EONET v3 + NOAA NWS Active Alerts.
 */

import crypto from "node:crypto";
import {
  CURATED_HUBS,
  DEFAULT_HUB_SLUG,
  HAZARD_USER_AGENT,
  NASA_EONET_URL,
  NOAA_ALERTS_URL,
  USGS_API_URL,
} from "./config.js";

const CACHE = new Map();
const ALLOWED_CATEGORIES = new Set([
  "all",
  "wildfires",
  "severeStorms",
  "volcanoes",
  "floods",
  "landslides",
  "seaLakeIce",
  "drought",
]);

function getCached(key, ttlMs) {
  const hit = CACHE.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > ttlMs) {
    CACHE.delete(key);
    return null;
  }
  return hit.value;
}

function setCached(key, value) {
  if (CACHE.size > 150) {
    const oldest = CACHE.keys().next().value;
    if (oldest) CACHE.delete(oldest);
  }
  CACHE.set(key, { ts: Date.now(), value });
  return value;
}

function sha256Hex(obj) {
  return crypto.createHash("sha256").update(JSON.stringify(obj)).digest("hex");
}

function toFiniteNumber(val, fallback) {
  if (val === undefined || val === null || val === "") return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : NaN;
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function resolveLocationTarget(params = {}) {
  const hubRaw = String(params.hub || "").trim().toLowerCase();
  if (hubRaw) {
    const curated = CURATED_HUBS[hubRaw];
    if (!curated) {
      return {
        ok: false,
        error: `Unknown hub "${params.hub}". Supported hubs: ${Object.keys(CURATED_HUBS).join(", ")}`,
      };
    }
    const radiusKm =
      params.radiusKm !== undefined && params.radiusKm !== ""
        ? toFiniteNumber(params.radiusKm, curated.radiusKm)
        : curated.radiusKm;
    if (!Number.isFinite(radiusKm) || radiusKm < 10 || radiusKm > 3000) {
      return { ok: false, error: "radiusKm must be between 10 and 3000." };
    }
    return {
      ok: true,
      hub: hubRaw,
      name: curated.name,
      country: curated.country,
      lat: curated.lat,
      lon: curated.lon,
      radiusKm,
    };
  }

  const hasLat = params.lat !== undefined && params.lat !== null && params.lat !== "";
  const hasLon = params.lon !== undefined && params.lon !== null && params.lon !== "";
  if (hasLat || hasLon) {
    const lat = toFiniteNumber(params.lat, NaN);
    const lon = toFiniteNumber(params.lon, NaN);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      return { ok: false, error: "lat must be a number between -90 and 90." };
    }
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      return { ok: false, error: "lon must be a number between -180 and 180." };
    }
    const radiusKm = toFiniteNumber(params.radiusKm, 350);
    if (!Number.isFinite(radiusKm) || radiusKm < 10 || radiusKm > 3000) {
      return { ok: false, error: "radiusKm must be between 10 and 3000." };
    }
    return {
      ok: true,
      hub: "custom",
      name: `Custom Coordinates (${lat.toFixed(3)}, ${lon.toFixed(3)})`,
      country: inferUsBounds(lat, lon) ? "US" : "GLOBAL",
      lat,
      lon,
      radiusKm,
    };
  }

  return { ok: true, hub: null, name: "Global", country: "GLOBAL", lat: null, lon: null, radiusKm: null };
}

function inferUsBounds(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  return lat >= 17 && lat <= 72 && lon >= -179 && lon <= -64;
}

export function validateQuakeParams(params = {}) {
  const minMag = toFiniteNumber(params.minMagnitude ?? params.minMag, 4.0);
  if (!Number.isFinite(minMag) || minMag < 0 || minMag > 10) {
    return { ok: false, error: "minMagnitude must be between 0 and 10." };
  }
  const days = toFiniteNumber(params.days, 7);
  if (!Number.isFinite(days) || days < 1 || days > 30) {
    return { ok: false, error: "days must be between 1 and 30." };
  }
  const limit = toFiniteNumber(params.limit, 20);
  if (!Number.isFinite(limit) || limit < 1 || limit > 100) {
    return { ok: false, error: "limit must be between 1 and 100." };
  }
  const loc = resolveLocationTarget(params);
  if (!loc.ok) return loc;
  return { ok: true, minMagnitude: minMag, days: Math.round(days), limit: Math.round(limit), location: loc };
}

export function validateEventParams(params = {}) {
  const category = String(params.category || "all").trim();
  if (!ALLOWED_CATEGORIES.has(category)) {
    return {
      ok: false,
      error: `Unsupported category "${category}". Allowed: ${[...ALLOWED_CATEGORIES].join(", ")}`,
    };
  }
  const limit = toFiniteNumber(params.limit, 20);
  if (!Number.isFinite(limit) || limit < 1 || limit > 60) {
    return { ok: false, error: "limit must be between 1 and 60." };
  }
  const includeNoaa = params.includeNoaa === undefined ? true : String(params.includeNoaa) !== "false";
  const loc = resolveLocationTarget(params);
  if (!loc.ok) return loc;
  return { ok: true, category, limit: Math.round(limit), includeNoaa, location: loc };
}

export function validateRadiusParams(params = {}) {
  const merged = { ...params };
  if (!merged.hub && (merged.lat === undefined || merged.lat === "")) {
    merged.hub = DEFAULT_HUB_SLUG;
  }
  const loc = resolveLocationTarget(merged);
  if (!loc.ok) return loc;
  if (loc.lat === null || loc.lon === null) {
    return { ok: false, error: "Provide hub slug or lat/lon coordinates." };
  }
  const days = toFiniteNumber(params.days, 7);
  if (!Number.isFinite(days) || days < 1 || days > 30) {
    return { ok: false, error: "days must be between 1 and 30." };
  }
  return { ok: true, location: loc, days: Math.round(days) };
}

export function normalizeUsgsFeatures(geojson, location = null, limit = 20) {
  const features = Array.isArray(geojson?.features) ? geojson.features : [];
  const events = [];

  for (const feat of features) {
    const props = feat?.properties || {};
    const coords = Array.isArray(feat?.geometry?.coordinates) ? feat.geometry.coordinates : [];
    const lon = Number(coords[0]);
    const lat = Number(coords[1]);
    const depthKm = Number.isFinite(Number(coords[2])) ? Number(Number(coords[2]).toFixed(2)) : null;
    const distanceKm =
      location?.lat !== null && location?.lon !== null && Number.isFinite(lat) && Number.isFinite(lon)
        ? haversineKm(location.lat, location.lon, lat, lon)
        : null;

    if (location?.radiusKm && distanceKm !== null && distanceKm > location.radiusKm) {
      continue;
    }

    events.push({
      id: String(feat?.id || ""),
      magnitude: typeof props.mag === "number" ? Number(props.mag.toFixed(2)) : null,
      magType: props.magType || null,
      place: props.place || "Unknown location",
      timeIso: props.time ? new Date(props.time).toISOString() : null,
      tsunamiAlert: Boolean(props.tsunami),
      pagerAlert: props.alert || "none",
      mmi: typeof props.mmi === "number" ? Number(props.mmi.toFixed(2)) : null,
      feltReports: Number(props.felt || 0),
      depthKm,
      lat: Number.isFinite(lat) ? Number(lat.toFixed(4)) : null,
      lon: Number.isFinite(lon) ? Number(lon.toFixed(4)) : null,
      distanceKm,
      usgsUrl: props.url || null,
    });
  }

  events.sort((a, b) => (b.timeIso || "").localeCompare(a.timeIso || ""));
  return events.slice(0, limit);
}

function extractGeometryPoint(geometryList) {
  if (!Array.isArray(geometryList) || !geometryList.length) return { lat: null, lon: null, date: null };
  const latest = geometryList[geometryList.length - 1];
  const coords = latest?.coordinates;
  if (Array.isArray(coords) && typeof coords[0] === "number" && typeof coords[1] === "number") {
    return { lon: Number(coords[0].toFixed(4)), lat: Number(coords[1].toFixed(4)), date: latest.date || null };
  }
  if (Array.isArray(coords) && Array.isArray(coords[0]) && Array.isArray(coords[0][0])) {
    const ring = coords[0];
    let sumLon = 0;
    let sumLat = 0;
    let n = 0;
    for (const pt of ring) {
      if (Array.isArray(pt) && typeof pt[0] === "number" && typeof pt[1] === "number") {
        sumLon += pt[0];
        sumLat += pt[1];
        n += 1;
      }
    }
    if (n > 0) {
      return { lon: Number((sumLon / n).toFixed(4)), lat: Number((sumLat / n).toFixed(4)), date: latest.date || null };
    }
  }
  return { lat: null, lon: null, date: latest?.date || null };
}

export function normalizeEonetEvents(eonetJson, location = null, limit = 20) {
  const raw = Array.isArray(eonetJson?.events) ? eonetJson.events : [];
  const list = [];
  for (const ev of raw) {
    const pt = extractGeometryPoint(ev?.geometry);
    const distanceKm =
      location?.lat !== null && location?.lon !== null && pt.lat !== null && pt.lon !== null
        ? haversineKm(location.lat, location.lon, pt.lat, pt.lon)
        : null;
    if (location?.radiusKm && distanceKm !== null && distanceKm > location.radiusKm) {
      continue;
    }
    const cats = (ev.categories || []).map((c) => c.id || c.title).filter(Boolean);
    list.push({
      source: "NASA_EONET",
      id: String(ev.id || ""),
      title: ev.title || "Untitled hazard event",
      category: cats[0] || "naturalHazard",
      categories: cats,
      status: ev.closed ? "closed" : "open",
      updatedIso: pt.date,
      lat: pt.lat,
      lon: pt.lon,
      distanceKm,
      magnitudeValue: ev?.geometry?.[ev.geometry.length - 1]?.magnitudeValue ?? null,
      magnitudeUnit: ev?.geometry?.[ev.geometry.length - 1]?.magnitudeUnit ?? null,
      url: ev.link || null,
    });
  }
  return list.slice(0, limit);
}

export function normalizeNoaaAlerts(noaaJson, location = null, limit = 15) {
  const feats = Array.isArray(noaaJson?.features) ? noaaJson.features : [];
  const alerts = [];
  for (const f of feats) {
    const p = f?.properties || {};
    let lat = null;
    let lon = null;
    if (Array.isArray(f?.geometry?.coordinates?.[0]?.[0])) {
      const ring = f.geometry.coordinates[0];
      const pt = ring[0];
      if (Array.isArray(pt) && pt.length >= 2) {
        lon = Number(Number(pt[0]).toFixed(4));
        lat = Number(Number(pt[1]).toFixed(4));
      }
    }
    const distanceKm =
      location?.lat !== null && location?.lon !== null && lat !== null && lon !== null
        ? haversineKm(location.lat, location.lon, lat, lon)
        : null;
    if (location?.radiusKm && distanceKm !== null && distanceKm > location.radiusKm) {
      continue;
    }
    alerts.push({
      source: "NOAA_NWS",
      id: String(p.id || f.id || ""),
      event: p.event || "Weather Alert",
      severity: p.severity || "Unknown",
      urgency: p.urgency || "Unknown",
      certainty: p.certainty || "Unknown",
      areaDesc: String(p.areaDesc || "").slice(0, 180),
      headline: p.headline || p.event || "",
      sentIso: p.sent || null,
      expiresIso: p.expires || null,
      lat,
      lon,
      distanceKm,
    });
  }
  return alerts.slice(0, limit);
}

export function computeRadiusRisk({ location, earthquakes = [], eonetEvents = [], noaaAlerts = [] }) {
  let seismicScore = 0;
  let peakQuake = null;
  let tsunamiFlag = false;

  for (const q of earthquakes) {
    const mag = Number(q.magnitude || 0);
    if (!peakQuake || mag > Number(peakQuake.magnitude || 0)) peakQuake = q;
    if (q.tsunamiAlert) tsunamiFlag = true;
    const proximityBoost =
      q.distanceKm !== null && location.radiusKm ? Math.max(0.25, 1 - q.distanceKm / (location.radiusKm * 1.2)) : 0.7;
    if (mag >= 6.5) seismicScore += 55 * proximityBoost;
    else if (mag >= 5.5) seismicScore += 32 * proximityBoost;
    else if (mag >= 4.5) seismicScore += 14 * proximityBoost;
    else if (mag >= 3.5) seismicScore += 5 * proximityBoost;
  }
  seismicScore = Math.min(75, Math.round(seismicScore));

  let disasterScore = 0;
  for (const ev of eonetEvents) {
    const cat = String(ev.category || "").toLowerCase();
    if (cat.includes("volcan") || cat.includes("storm")) disasterScore += 18;
    else if (cat.includes("wildfire") || cat.includes("flood")) disasterScore += 14;
    else disasterScore += 10;
  }
  disasterScore = Math.min(35, disasterScore);

  let weatherScore = 0;
  for (const al of noaaAlerts) {
    if (al.severity === "Extreme") weatherScore += 22;
    else if (al.severity === "Severe") weatherScore += 12;
    else weatherScore += 5;
  }
  weatherScore = Math.min(30, weatherScore);

  const tsunamiPenalty = tsunamiFlag ? 20 : 0;
  const hazardScore = Math.min(100, seismicScore + disasterScore + weatherScore + tsunamiPenalty);

  let riskTier = "LOW";
  let continuityAction = "NORMAL_OPERATIONS";
  if (hazardScore >= 75) {
    riskTier = "CRITICAL";
    continuityAction = "ACTIVATE_FAILOVER_SUPPLIERS_AND_PAUSE_EXPOSURE";
  } else if (hazardScore >= 45) {
    riskTier = "ELEVATED";
    continuityAction = "ALERT_LOGISTICS_AND_HEDGE_DELAY_SENSITIVE_ROUTES";
  } else if (hazardScore >= 20) {
    riskTier = "MODERATE";
    continuityAction = "MONITOR_AFTERSHOCKS_AND_REGIONAL_NOTICES";
  }

  return {
    hazardScore,
    riskTier,
    continuityAction,
    tsunamiAlertActive: tsunamiFlag,
    breakdown: {
      seismicScore,
      disasterScore,
      weatherScore,
      tsunamiPenalty,
    },
    counts: {
      earthquakesInRadius: earthquakes.length,
      eonetDisastersInRadius: eonetEvents.length,
      noaaAlertsInRadius: noaaAlerts.length,
    },
    peakEarthquake: peakQuake,
    nearestEonetEvent: eonetEvents[0] || null,
    topNoaaAlert: noaaAlerts[0] || null,
  };
}

async function fetchJson(url, fetchFn = fetch, timeoutMs = 9000) {
  const res = await fetchFn(url, {
    headers: {
      "User-Agent": HAZARD_USER_AGENT,
      Accept: "application/geo+json, application/json",
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`Upstream HTTP ${res.status} from ${new URL(url).hostname}`);
  }
  return res.json();
}

export async function runEarthquakeRadar(params = {}, fetchFn = fetch) {
  const v = validateQuakeParams(params);
  if (!v.ok) throw new Error(v.error);

  const cacheKey = `quakes:${v.minMagnitude}:${v.days}:${v.limit}:${v.location.hub || ""}:${v.location.lat ?? ""}:${v.location.lon ?? ""}:${v.location.radiusKm ?? ""}`;
  const cached = getCached(cacheKey, 60_000);
  if (cached) return { ...cached, cached: true };

  const startIso = new Date(Date.now() - v.days * 86_400_000).toISOString();
  const qs = new URLSearchParams({
    format: "geojson",
    starttime: startIso,
    minmagnitude: String(v.minMagnitude),
    orderby: "time",
    limit: String(v.location.lat !== null ? Math.min(200, v.limit * 5) : v.limit),
  });
  if (v.location.lat !== null && v.location.lon !== null && v.location.radiusKm) {
    qs.set("latitude", String(v.location.lat));
    qs.set("longitude", String(v.location.lon));
    qs.set("maxradiuskm", String(v.location.radiusKm));
  }

  const raw = await fetchJson(`${USGS_API_URL}?${qs.toString()}`, fetchFn);
  const events = normalizeUsgsFeatures(raw, v.location, v.limit);
  const peakMagnitude = events.reduce((m, e) => Math.max(m, Number(e.magnitude || 0)), 0);
  const tsunamiCount = events.filter((e) => e.tsunamiAlert).length;

  const payload = {
    ok: true,
    source: "USGS FDSNWS Earthquake Catalog (live)",
    query: {
      minMagnitude: v.minMagnitude,
      days: v.days,
      limit: v.limit,
      hub: v.location.hub,
      locationName: v.location.name,
      radiusKm: v.location.radiusKm,
    },
    summary: {
      returnedCount: events.length,
      upstreamMatchedCount: Number(raw?.metadata?.count ?? events.length),
      peakMagnitude: events.length ? Number(peakMagnitude.toFixed(2)) : null,
      tsunamiFlags: tsunamiCount,
    },
    events,
    fetchedAt: new Date().toISOString(),
    cached: false,
  };
  payload.auditReceipt = sha256Hex({ q: payload.query, summary: payload.summary, firstId: events[0]?.id || null });
  return setCached(cacheKey, payload);
}

export async function runDisasterEventsRadar(params = {}, fetchFn = fetch) {
  const v = validateEventParams(params);
  if (!v.ok) throw new Error(v.error);

  const cacheKey = `events:${v.category}:${v.limit}:${v.includeNoaa}:${v.location.hub || ""}:${v.location.lat ?? ""}:${v.location.lon ?? ""}:${v.location.radiusKm ?? ""}`;
  const cached = getCached(cacheKey, 90_000);
  if (cached) return { ...cached, cached: true };

  const eonetQs = new URLSearchParams({
    status: "open",
    limit: String(v.location.lat !== null ? 80 : v.limit),
  });
  if (v.category !== "all") eonetQs.set("category", v.category);

  const tasks = [fetchJson(`${NASA_EONET_URL}?${eonetQs.toString()}`, fetchFn)];
  const shouldFetchNoaa =
    v.includeNoaa && (v.location.lat === null || inferUsBounds(v.location.lat, v.location.lon));
  if (shouldFetchNoaa) {
    tasks.push(
      fetchJson(`${NOAA_ALERTS_URL}?status=actual&severity=Extreme,Severe`, fetchFn).catch(() => ({ features: [] }))
    );
  }

  const [eonetJson, noaaJson] = await Promise.all(tasks);
  const eonetEvents = normalizeEonetEvents(eonetJson, v.location, v.limit);
  const noaaAlerts = noaaJson ? normalizeNoaaAlerts(noaaJson, v.location, Math.min(15, v.limit)) : [];

  const payload = {
    ok: true,
    sources: shouldFetchNoaa
      ? ["NASA EONET v3 (live)", "NOAA/NWS Active Alerts (live)"]
      : ["NASA EONET v3 (live)"],
    query: {
      category: v.category,
      limit: v.limit,
      includeNoaa: shouldFetchNoaa,
      hub: v.location.hub,
      locationName: v.location.name,
      radiusKm: v.location.radiusKm,
    },
    summary: {
      eonetCount: eonetEvents.length,
      noaaAlertCount: noaaAlerts.length,
      totalReturned: eonetEvents.length + noaaAlerts.length,
    },
    eonetEvents,
    noaaAlerts,
    fetchedAt: new Date().toISOString(),
    cached: false,
  };
  payload.auditReceipt = sha256Hex({ q: payload.query, summary: payload.summary });
  return setCached(cacheKey, payload);
}

export async function runGeoRadiusRisk(params = {}, fetchFn = fetch) {
  const v = validateRadiusParams(params);
  if (!v.ok) throw new Error(v.error);

  const loc = v.location;
  const cacheKey = `risk:${loc.hub || "custom"}:${loc.lat}:${loc.lon}:${loc.radiusKm}:${v.days}`;
  const cached = getCached(cacheKey, 60_000);
  if (cached) return { ...cached, cached: true };

  const [quakesRes, eventsRes] = await Promise.all([
    runEarthquakeRadar(
      { lat: loc.lat, lon: loc.lon, radiusKm: loc.radiusKm, minMagnitude: 2.5, days: v.days, limit: 25 },
      fetchFn
    ),
    runDisasterEventsRadar(
      { lat: loc.lat, lon: loc.lon, radiusKm: loc.radiusKm, category: "all", limit: 25, includeNoaa: inferUsBounds(loc.lat, loc.lon) },
      fetchFn
    ),
  ]);

  const assessment = computeRadiusRisk({
    location: loc,
    earthquakes: quakesRes.events,
    eonetEvents: eventsRes.eonetEvents,
    noaaAlerts: eventsRes.noaaAlerts,
  });

  const payload = {
    ok: true,
    target: {
      hub: loc.hub,
      name: loc.name,
      country: loc.country,
      lat: loc.lat,
      lon: loc.lon,
      radiusKm: loc.radiusKm,
      lookbackDays: v.days,
    },
    ...assessment,
    earthquakes: quakesRes.events.slice(0, 10),
    eonetEvents: eventsRes.eonetEvents.slice(0, 8),
    noaaAlerts: eventsRes.noaaAlerts.slice(0, 8),
    fetchedAt: new Date().toISOString(),
    cached: false,
  };
  payload.auditReceipt = sha256Hex({ target: payload.target, score: payload.hazardScore, counts: payload.counts });
  return setCached(cacheKey, payload);
}

export function getSampleEarthquakes() {
  return {
    ok: true,
    sample: true,
    source: "USGS FDSNWS Earthquake Catalog (calibrated sample)",
    query: { minMagnitude: 4.5, days: 7, limit: 5, hub: null, locationName: "Global", radiusKm: null },
    summary: { returnedCount: 3, upstreamMatchedCount: 42, peakMagnitude: 6.1, tsunamiFlags: 1 },
    events: [
      {
        id: "us7000sample1",
        magnitude: 6.1,
        magType: "mww",
        place: "38 km E of Hualien City, Taiwan",
        timeIso: "2026-12-16T22:14:00.000Z",
        tsunamiAlert: true,
        pagerAlert: "yellow",
        mmi: 6.4,
        feltReports: 412,
        depthKm: 18.2,
        lat: 23.98,
        lon: 121.96,
        distanceKm: 136.4,
        usgsUrl: "https://earthquake.usgs.gov/earthquakes/eventpage/us7000sample1/executive",
      },
      {
        id: "us7000sample2",
        magnitude: 5.2,
        magType: "mb",
        place: "64 km SE of Chiba, Japan",
        timeIso: "2026-12-16T17:40:00.000Z",
        tsunamiAlert: false,
        pagerAlert: "green",
        mmi: 4.3,
        feltReports: 95,
        depthKm: 34.0,
        lat: 35.12,
        lon: 140.55,
        distanceKm: 102.5,
        usgsUrl: "https://earthquake.usgs.gov/earthquakes/eventpage/us7000sample2/executive",
      },
      {
        id: "us7000sample3",
        magnitude: 4.7,
        magType: "ml",
        place: "14 km NE of Antioch, California",
        timeIso: "2026-12-16T09:05:00.000Z",
        tsunamiAlert: false,
        pagerAlert: "green",
        mmi: 4.1,
        feltReports: 1240,
        depthKm: 9.8,
        lat: 38.09,
        lon: -121.69,
        distanceKm: 73.1,
        usgsUrl: "https://earthquake.usgs.gov/earthquakes/eventpage/us7000sample3/executive",
      },
    ],
    auditReceipt: "sample-usgs-earthquakes-v1",
  };
}

export function getSampleEvents() {
  return {
    ok: true,
    sample: true,
    sources: ["NASA EONET v3 (calibrated sample)", "NOAA/NWS Active Alerts (calibrated sample)"],
    query: { category: "all", limit: 5, includeNoaa: true, hub: null, locationName: "Global", radiusKm: null },
    summary: { eonetCount: 2, noaaAlertCount: 1, totalReturned: 3 },
    eonetEvents: [
      {
        source: "NASA_EONET",
        id: "EONET_SAMPLE_1",
        title: "Western Pacific Typhoon Signal",
        category: "severeStorms",
        categories: ["severeStorms"],
        status: "open",
        updatedIso: "2026-12-16T21:00:00Z",
        lat: 21.4,
        lon: 125.8,
        distanceKm: null,
        magnitudeValue: 85,
        magnitudeUnit: "kts",
        url: "https://eonet.gsfc.nasa.gov/api/v3/events/EONET_SAMPLE_1",
      },
      {
        source: "NASA_EONET",
        id: "EONET_SAMPLE_2",
        title: "Northern California Brush Fire",
        category: "wildfires",
        categories: ["wildfires"],
        status: "open",
        updatedIso: "2026-12-16T18:30:00Z",
        lat: 38.9,
        lon: -122.7,
        distanceKm: null,
        magnitudeValue: null,
        magnitudeUnit: null,
        url: "https://eonet.gsfc.nasa.gov/api/v3/events/EONET_SAMPLE_2",
      },
    ],
    noaaAlerts: [
      {
        source: "NOAA_NWS",
        id: "urn:oid:2.49.0.1.840.0.sample",
        event: "Gale Warning",
        severity: "Severe",
        urgency: "Expected",
        certainty: "Likely",
        areaDesc: "Coastal Waters from Point Reyes to Pigeon Point CA",
        headline: "Gale Warning issued for San Francisco Bay & Outer Waters",
        sentIso: "2026-12-16T20:15:00Z",
        expiresIso: "2026-12-17T08:00:00Z",
        lat: 37.75,
        lon: -122.65,
        distanceKm: null,
      },
    ],
    auditReceipt: "sample-nasa-noaa-events-v1",
  };
}

export function getSampleRadiusRisk() {
  return {
    ok: true,
    sample: true,
    target: {
      hub: "taipei",
      name: "Taipei / Hsinchu Semiconductor Corridor",
      country: "TW",
      lat: 24.8066,
      lon: 120.9686,
      radiusKm: 350,
      lookbackDays: 7,
    },
    hazardScore: 48,
    riskTier: "ELEVATED",
    continuityAction: "ALERT_LOGISTICS_AND_HEDGE_DELAY_SENSITIVE_ROUTES",
    tsunamiAlertActive: false,
    breakdown: { seismicScore: 30, disasterScore: 18, weatherScore: 0, tsunamiPenalty: 0 },
    counts: { earthquakesInRadius: 2, eonetDisastersInRadius: 1, noaaAlertsInRadius: 0 },
    peakEarthquake: getSampleEarthquakes().events[0],
    nearestEonetEvent: getSampleEvents().eonetEvents[0],
    topNoaaAlert: null,
    earthquakes: getSampleEarthquakes().events.slice(0, 1),
    eonetEvents: getSampleEvents().eonetEvents.slice(0, 1),
    noaaAlerts: [],
    auditReceipt: "sample-taipei-radius-risk-v1",
  };
}
