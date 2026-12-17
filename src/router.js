/**
 * Shared HTTP router for Vercel Serverless (api/index.js) and local Node server (server.js).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_URL,
  CURATED_HUBS,
  DEFAULT_HUB_SLUG,
  HAZARD_GUIDES,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { buildLlmsTxt, buildMcpManifest, buildOpenApiSpec, buildX402Catalog } from "./discovery.js";
import {
  getSampleEarthquakes,
  getSampleEvents,
  getSampleRadiusRisk,
  runDisasterEventsRadar,
  runEarthquakeRadar,
  runGeoRadiusRisk,
  validateEventParams,
  validateQuakeParams,
  validateRadiusParams,
} from "./hazardEngine.js";
import { MCP_TOOLS, handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  getKitManifest,
  verifyKitToken,
  verifyOnChainStablecoinOrder,
} from "./txVerifier.js";
import {
  buildCompactPaymentHeader,
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendRaw(req, res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, corsHeaders(headers));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  sendRaw(req, res, statusCode, JSON.stringify(data, null, 2), {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
}

function sendHtml(req, res, statusCode, html) {
  sendRaw(req, res, statusCode, html, {
    "Content-Type": "text/html; charset=utf-8",
  });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  if (host.includes("hazard.psyverse.fun")) return CANONICAL_URL;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function handlePaidX402Route({
  req,
  res,
  baseUrl,
  amountAtomic,
  description,
  bazaarMeta,
  validateInput,
  runner,
}) {
  const resourceUrl = `${baseUrl}${new URL(req.url, baseUrl).pathname}`;
  const paymentPayload = extractPaymentHeader(req.headers);

  if (!paymentPayload) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta });
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED":
        encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  const inputError = validateInput ? validateInput() : null;
  if (inputError) {
    return sendJson(req, res, 400, { error: inputError });
  }

  let settled;
  try {
    settled = await verifyAndSettleX402({
      paymentPayload,
      amountAtomic,
      resourceUrl,
      description,
    });
  } catch (err) {
    return sendJson(req, res, 400, { error: err?.message || "Invalid request parameters" });
  }

  if (!settled.ok) {
    const body = {
      ...buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta }),
      verificationFailedReason: settled.reason,
    };
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED":
        encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  const result = await runner();
  const receiptHeader = encodeBase64Json({
    success: true,
    payer: settled.payer,
    settlement: settled.settlement,
  });
  return sendJson(
    req,
    res,
    200,
    { ...result, x402_settlement: settled.settlement },
    { "PAYMENT-RESPONSE": receiptHeader, "X-PAYMENT-RESPONSE": receiptHeader }
  );
}

export async function routeRequest(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  const baseUrl = getBaseUrl(req);
  const parsedUrl = new URL(req.url, baseUrl);
  const pathname = parsedUrl.pathname;

  try {
    if (pathname === "/" && (req.method === "GET" || req.method === "HEAD")) {
      return sendHtml(req, res, 200, renderHomePage(baseUrl));
    }

    if (pathname.startsWith("/guides/") && (req.method === "GET" || req.method === "HEAD")) {
      const slug = pathname.replace("/guides/", "").replace(/\/$/, "");
      const guide = HAZARD_GUIDES.find((g) => g.slug === slug);
      if (!guide) return sendJson(req, res, 404, { error: "Guide not found" });
      return sendHtml(req, res, 200, renderGuidePage(guide, baseUrl));
    }

    if (pathname === "/report" && (req.method === "GET" || req.method === "HEAD")) {
      const mode = parsedUrl.searchParams.get("mode") || "radius-risk";
      const sample =
        mode === "earthquakes"
          ? getSampleEarthquakes()
          : mode === "events"
          ? getSampleEvents()
          : getSampleRadiusRisk();
      return sendHtml(req, res, 200, renderReportPage(sample, baseUrl));
    }

    if (pathname === "/badge.svg" && (req.method === "GET" || req.method === "HEAD")) {
      const status = parsedUrl.searchParams.get("status") || "USGS + NASA + NOAA";
      return sendRaw(req, res, 200, renderBadgeSvg("HazardPulse Geo", status), {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      });
    }

    if ((pathname === "/icon.svg" || pathname === "/favicon.ico") && (req.method === "GET" || req.method === "HEAD")) {
      const svgPath = path.join(PUBLIC_DIR, "icon.svg");
      const content = fs.existsSync(svgPath) ? fs.readFileSync(svgPath) : "<svg xmlns='http://www.w3.org/2000/svg'/>";
      return sendRaw(req, res, 200, content, { "Content-Type": "image/svg+xml; charset=utf-8" });
    }

    if (pathname === "/og.png" && (req.method === "GET" || req.method === "HEAD")) {
      const ogPath = path.join(PUBLIC_DIR, "og.png");
      if (!fs.existsSync(ogPath)) return sendJson(req, res, 404, { error: "og.png not generated yet" });
      return sendRaw(req, res, 200, fs.readFileSync(ogPath), {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=3600",
      });
    }

    if (pathname === "/logo-400.png" && (req.method === "GET" || req.method === "HEAD")) {
      const logoPath = path.join(PUBLIC_DIR, "logo-400.png");
      if (!fs.existsSync(logoPath)) return sendJson(req, res, 404, { error: "logo-400.png not generated yet" });
      return sendRaw(req, res, 200, fs.readFileSync(logoPath), {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=3600",
      });
    }

    if (pathname === "/robots.txt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendRaw(req, res, 200, `User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`, {
        "Content-Type": "text/plain; charset=utf-8",
      });
    }

    if (pathname === "/sitemap.xml" && (req.method === "GET" || req.method === "HEAD")) {
      const urls = [`${baseUrl}/`, `${baseUrl}/report`, ...HAZARD_GUIDES.map((g) => `${baseUrl}/guides/${g.slug}`)];
      const xml =
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        urls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n") +
        `\n</urlset>\n`;
      return sendRaw(req, res, 200, xml, { "Content-Type": "application/xml; charset=utf-8" });
    }

    if (pathname === "/llms.txt" && (req.method === "GET" || req.method === "HEAD")) {
      return sendRaw(req, res, 200, buildLlmsTxt(baseUrl), { "Content-Type": "text/plain; charset=utf-8" });
    }

    if (
      (pathname === "/.well-known/x402" || pathname === "/.well-known/x402.json") &&
      (req.method === "GET" || req.method === "HEAD")
    ) {
      return sendJson(req, res, 200, buildX402Catalog(baseUrl));
    }

    if (pathname === "/.well-known/mcp.json" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, buildMcpManifest(baseUrl));
    }

    if (pathname === "/openapi.json" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, buildOpenApiSpec(baseUrl));
    }

    if (pathname === "/api/health" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, {
        ok: true,
        service: SERVICE_ID,
        name: SERVICE_NAME,
        version: SERVICE_VERSION,
        canonicalUrl: baseUrl,
        payTo: PAY_TO_ADDRESS,
        network: "eip155:8453",
        mcpTools: MCP_TOOLS.length,
        curatedHubs: Object.keys(CURATED_HUBS).length,
        paidEndpoints: [
          { path: "/api/hazard/earthquakes", usd: 0.002 },
          { path: "/api/hazard/events", usd: 0.002 },
          { path: "/api/hazard/radius-risk", usd: 0.003 },
        ],
      });
    }

    if (pathname === "/api/hubs" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, { count: Object.keys(CURATED_HUBS).length, hubs: CURATED_HUBS });
    }

    if (pathname === "/api/sample/earthquakes" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleEarthquakes());
    }
    if (pathname === "/api/sample/events" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleEvents());
    }
    if (pathname === "/api/sample/radius-risk" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getSampleRadiusRisk());
    }

    if (pathname === "/api/kit-manifest" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, getKitManifest());
    }

    if (pathname === "/api/sample-kit" && (req.method === "GET" || req.method === "HEAD")) {
      const zip = buildSampleZipBuffer();
      return sendRaw(req, res, 200, zip, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="hazardpulse-sample-kit.zip"',
      });
    }

    if (pathname === "/api/preview" && req.method === "POST") {
      const body = await readJsonBody(req);
      const mode = body.mode || "radius-risk";
      if (mode === "earthquakes") {
        const chk = validateQuakeParams(body);
        if (!chk.ok) return sendJson(req, res, 400, { error: chk.error });
        return sendJson(req, res, 200, await runEarthquakeRadar(body));
      }
      if (mode === "events") {
        const chk = validateEventParams(body);
        if (!chk.ok) return sendJson(req, res, 400, { error: chk.error });
        return sendJson(req, res, 200, await runDisasterEventsRadar(body));
      }
      const chk = validateRadiusParams(body);
      if (!chk.ok) return sendJson(req, res, 400, { error: chk.error });
      return sendJson(req, res, 200, await runGeoRadiusRisk(body));
    }

    if (pathname === "/api/verify-tx" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = await verifyOnChainStablecoinOrder({ chain: body.chain, txHash: body.txHash });
      return sendJson(req, res, result.status || 200, result);
    }

    if (pathname === "/api/download-kit" && (req.method === "GET" || req.method === "HEAD")) {
      const token = parsedUrl.searchParams.get("token") || "";
      const verified = verifyKitToken(token);
      if (!verified.valid) return sendJson(req, res, 403, { error: verified.reason });
      const zip = buildZipBuffer();
      return sendRaw(req, res, 200, zip, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="hazardpulse-geo-risk-kit-v1.0.zip"',
      });
    }

    // Paid x402 route 1: /api/hazard/earthquakes ($0.002 Base USDC)
    if (pathname === "/api/hazard/earthquakes" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const params =
        req.method === "POST"
          ? await readJsonBody(req)
          : {
              minMagnitude: parsedUrl.searchParams.get("minMagnitude") || parsedUrl.searchParams.get("minMag") || "4.5",
              days: parsedUrl.searchParams.get("days") || "7",
              limit: parsedUrl.searchParams.get("limit") || "15",
              hub: parsedUrl.searchParams.get("hub") || undefined,
              lat: parsedUrl.searchParams.get("lat") || undefined,
              lon: parsedUrl.searchParams.get("lon") || undefined,
              radiusKm: parsedUrl.searchParams.get("radiusKm") || undefined,
            };
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.earthquakesAtomic,
        description:
          "Live newest-first USGS earthquakes with tsunami flag, PAGER/MMI intensity & Haversine hub distance ($0.002 Base USDC)",
        bazaarMeta: {
          method: req.method === "POST" ? "POST" : "GET",
          queryParams: { minMagnitude: "4.5", days: "7", limit: "15" },
          bodyParams: { minMagnitude: 4.5, days: 7, limit: 15 },
          outputExample: getSampleEarthquakes(),
        },
        validateInput: () => {
          const chk = validateQuakeParams(params);
          return chk.ok ? null : chk.error;
        },
        runner: () => runEarthquakeRadar(params),
      });
    }

    // Paid x402 route 2: /api/hazard/events ($0.002 Base USDC)
    if (pathname === "/api/hazard/events" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const params =
        req.method === "POST"
          ? await readJsonBody(req)
          : {
              category: parsedUrl.searchParams.get("category") || "all",
              limit: parsedUrl.searchParams.get("limit") || "20",
              includeNoaa: parsedUrl.searchParams.get("includeNoaa") || "true",
              hub: parsedUrl.searchParams.get("hub") || undefined,
              lat: parsedUrl.searchParams.get("lat") || undefined,
              lon: parsedUrl.searchParams.get("lon") || undefined,
              radiusKm: parsedUrl.searchParams.get("radiusKm") || undefined,
            };
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.eventsAtomic,
        description:
          "Live NASA EONET natural disasters (wildfires, storms, volcanoes, floods) + NOAA active extreme/severe weather alerts ($0.002 Base USDC)",
        bazaarMeta: {
          method: req.method === "POST" ? "POST" : "GET",
          queryParams: { category: "all", limit: "20", includeNoaa: "true" },
          bodyParams: { category: "all", limit: 20, includeNoaa: true },
          outputExample: getSampleEvents(),
        },
        validateInput: () => {
          const chk = validateEventParams(params);
          return chk.ok ? null : chk.error;
        },
        runner: () => runDisasterEventsRadar(params),
      });
    }

    // Paid x402 route 3: /api/hazard/radius-risk ($0.003 Base USDC)
    if (pathname === "/api/hazard/radius-risk" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
      const params =
        req.method === "POST"
          ? await readJsonBody(req)
          : {
              hub: parsedUrl.searchParams.get("hub") || (parsedUrl.searchParams.get("lat") ? undefined : DEFAULT_HUB_SLUG),
              lat: parsedUrl.searchParams.get("lat") || undefined,
              lon: parsedUrl.searchParams.get("lon") || undefined,
              radiusKm: parsedUrl.searchParams.get("radiusKm") || undefined,
              days: parsedUrl.searchParams.get("days") || "7",
            };
      return handlePaidX402Route({
        req,
        res,
        baseUrl,
        amountAtomic: PRICING.radiusRiskAtomic,
        description:
          "Unified 0-100 supply-chain & geo-radius physical hazard risk score across USGS + NASA + NOAA ($0.003 Base USDC)",
        bazaarMeta: {
          method: req.method === "POST" ? "POST" : "GET",
          queryParams: { hub: DEFAULT_HUB_SLUG, radiusKm: "350", days: "7" },
          bodyParams: { hub: DEFAULT_HUB_SLUG, radiusKm: 350, days: 7 },
          outputExample: getSampleRadiusRisk(),
        },
        validateInput: () => {
          const chk = validateRadiusParams(params);
          return chk.ok ? null : chk.error;
        },
        runner: () => runGeoRadiusRisk(params),
      });
    }

    if (pathname === "/mcp" && req.method === "POST") {
      const rpc = await readJsonBody(req);
      const reply = await handleMcpRequest(rpc, { baseUrl, headers: req.headers });
      if (reply === null) return sendRaw(req, res, 202, "");
      return sendJson(req, res, 200, reply);
    }

    if (pathname === "/mcp" && (req.method === "GET" || req.method === "HEAD")) {
      return sendJson(req, res, 200, {
        service: SERVICE_NAME,
        transport: "streamable-http",
        endpoint: `${baseUrl}/mcp`,
        tools: MCP_TOOLS.map((t) => ({ name: t.name, title: t.annotations?.title })),
      });
    }

    return sendJson(req, res, 404, { error: `Route not found: ${pathname}` });
  } catch (err) {
    return sendJson(req, res, 500, { error: err?.message || "Internal server error" });
  }
}
