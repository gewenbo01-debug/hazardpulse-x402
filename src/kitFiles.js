/**
 * Production code files bundled in the $19 HazardPulse Geo-Risk Guard Kit ZIP & free 2-file Sample Kit.
 */

export function buildSampleKitFiles() {
  return [
    {
      name: "hazard-quickstart.mjs",
      content: `#!/usr/bin/env node
// Free Sample: Query live USGS Earthquakes (zero API keys)
const start = new Date(Date.now() - 7 * 86400e3).toISOString();
const url = \`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=\${encodeURIComponent(start)}&minmagnitude=5.0&orderby=time&limit=5\`;
const res = await fetch(url, { headers: { "User-Agent": "HazardPulseSample/1.0" } });
const data = await res.json();
for (const f of data.features || []) {
  console.log(\`M\${f.properties?.mag} | \${f.properties?.place} | tsunami=\${f.properties?.tsunami}\`);
}
`,
    },
    {
      name: "README.txt",
      content: `HazardPulse Geo-Risk Guard Kit — Free 2-File Sample
Live Demo & x402 API: https://hazard.psyverse.fun
MCP Endpoint: https://hazard.psyverse.fun/mcp
Unlock full 8-file self-hosted USGS + NASA EONET + NOAA + Supply-Chain Radius Risk Kit ($19) at:
https://hazard.psyverse.fun/#kit
Or unlock all kits in the $59 Sovereign AI Bundle:
https://sovereign-ai.psyverse.fun
`,
    },
  ];
}

export function buildHazardPulseKitFiles() {
  return [
    {
      name: "hazard-client.mjs",
      content: `// Zero-dependency USGS Earthquake + NASA EONET v3 + NOAA NWS Active Alerts client
const UA = process.env.HAZARD_USER_AGENT || "HazardPulseClient/1.0 (ops@example.com)";

export function haversineKm(lat1, lon1, lat2, lon2) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export async function fetchUsgsQuakes({ minMagnitude = 4.5, days = 7, limit = 20, lat, lon, radiusKm } = {}) {
  const qs = new URLSearchParams({
    format: "geojson",
    starttime: new Date(Date.now() - days * 86400e3).toISOString(),
    minmagnitude: String(minMagnitude),
    orderby: "time",
    limit: String(limit),
  });
  if (Number.isFinite(lat) && Number.isFinite(lon) && radiusKm) {
    qs.set("latitude", String(lat));
    qs.set("longitude", String(lon));
    qs.set("maxradiuskm", String(radiusKm));
  }
  const r = await fetch(\`https://earthquake.usgs.gov/fdsnws/event/1/query?\${qs}\`, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(\`USGS HTTP \${r.status}\`);
  return r.json();
}

export async function fetchNasaEonet({ category = "all", limit = 25 } = {}) {
  const qs = new URLSearchParams({ status: "open", limit: String(limit) });
  if (category !== "all") qs.set("category", category);
  const r = await fetch(\`https://eonet.gsfc.nasa.gov/api/v3/events?\${qs}\`, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(\`NASA EONET HTTP \${r.status}\`);
  return r.json();
}

export async function fetchNoaaAlerts({ severity = "Extreme,Severe" } = {}) {
  const r = await fetch(\`https://api.weather.gov/alerts/active?status=actual&severity=\${encodeURIComponent(severity)}\`, {
    headers: { "User-Agent": UA, Accept: "application/geo+json" },
  });
  if (!r.ok) throw new Error(\`NOAA HTTP \${r.status}\`);
  return r.json();
}
`,
    },
    {
      name: "radius-risk-scorer.mjs",
      content: `// Deterministic 0-100 Supply-Chain & Fab Geo-Radius Risk Scorer
import { fetchNasaEonet, fetchNoaaAlerts, fetchUsgsQuakes, haversineKm } from "./hazard-client.mjs";

export async function scoreHubRisk({ lat, lon, radiusKm = 350, days = 7 }) {
  const [usgs, eonet, noaa] = await Promise.all([
    fetchUsgsQuakes({ lat, lon, radiusKm, minMagnitude: 2.5, days, limit: 30 }),
    fetchNasaEonet({ limit: 80 }),
    fetchNoaaAlerts().catch(() => ({ features: [] })),
  ]);
  let score = 0;
  let tsunami = false;
  for (const f of usgs.features || []) {
    const mag = Number(f.properties?.mag || 0);
    if (f.properties?.tsunami) tsunami = true;
    if (mag >= 6.5) score += 50;
    else if (mag >= 5.5) score += 28;
    else if (mag >= 4.5) score += 12;
  }
  const nearbyEonet = (eonet.events || []).filter((ev) => {
    const g = ev.geometry?.[ev.geometry.length - 1]?.coordinates;
    return Array.isArray(g) && typeof g[0] === "number" && haversineKm(lat, lon, g[1], g[0]) <= radiusKm;
  });
  score += Math.min(35, nearbyEonet.length * 14);
  if (tsunami) score += 20;
  return {
    hazardScore: Math.min(100, score),
    tsunami,
    quakesCount: (usgs.features || []).length,
    eonetCount: nearbyEonet.length,
    noaaTotalActive: (noaa.features || []).length,
  };
}
`,
    },
    {
      name: "usgs-tsunami-poller.mjs",
      content: `// Cron/Worker Poller with Event Deduplication + Webhook Alerting
import { fetchUsgsQuakes } from "./hazard-client.mjs";

const seen = new Set();
const MIN_MAG = Number(process.env.MIN_MAGNITUDE || 5.5);
const WEBHOOK = process.env.ALERT_WEBHOOK_URL || "";

async function poll() {
  const data = await fetchUsgsQuakes({ minMagnitude: MIN_MAG, days: 1, limit: 15 });
  for (const feat of data.features || []) {
    if (seen.has(feat.id)) continue;
    seen.add(feat.id);
    const msg = \`[USGS M\${feat.properties?.mag}] \${feat.properties?.place} (tsunami=\${Boolean(feat.properties?.tsunami)})\`;
    console.log(msg);
    if (WEBHOOK) {
      await fetch(WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: msg, id: feat.id, url: feat.properties?.url }),
      }).catch(() => {});
    }
  }
}
poll();
`,
    },
    {
      name: "x402-hazard-middleware.mjs",
      content: `// Self-hosted x402 Base USDC Paywall Wrapper for Hazard Feeds
export function make402Challenge({ payTo, amountAtomic = "2000", resourceUrl, description }) {
  return {
    x402Version: 2,
    error: "Payment Required",
    accepts: [
      {
        scheme: "exact",
        network: "eip155:8453",
        amount: String(amountAtomic),
        asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        payTo,
        maxTimeoutSeconds: 120,
        extra: { name: "USD Coin", version: "2", resource: resourceUrl, description },
      },
    ],
  };
}
`,
    },
    {
      name: "mcp-stdio-bridge.mjs",
      content: `// Local stdio MCP bridge forwarding to live HazardPulse or self-hosted engine
import readline from "node:readline";
import { scoreHubRisk } from "./radius-risk-scorer.mjs";

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  const req = JSON.parse(line);
  if (req.method === "initialize") {
    console.log(JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "hazardpulse-local", version: "1.0.0" } } }));
  } else if (req.method === "tools/call") {
    const out = await scoreHubRisk(req.params?.arguments || { lat: 24.8066, lon: 120.9686, radiusKm: 350 });
    console.log(JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { content: [{ type: "text", text: JSON.stringify(out) }] } }));
  }
});
`,
    },
    {
      name: "github-action-supplychain-guard.yml",
      content: `name: Supply-Chain Geo-Hazard Guard
on:
  schedule:
    - cron: "0 */2 * * *"
  workflow_dispatch:
jobs:
  check-hubs:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
      - name: Audit Taipei, Tokyo & Houston hubs
        run: |
          node -e '
            import("./radius-risk-scorer.mjs").then(async ({ scoreHubRisk }) => {
              for (const h of [
                { name: "taipei", lat: 24.8066, lon: 120.9686 },
                { name: "tokyo", lat: 35.6762, lon: 139.6503 },
                { name: "houston", lat: 29.7604, lon: -95.3698 }
              ]) {
                const res = await scoreHubRisk({ ...h, radiusKm: 350 });
                console.log(h.name, JSON.stringify(res));
              }
            });
          '
`,
    },
    {
      name: ".env.example",
      content: `HAZARD_USER_AGENT=MyCompanyHazardOps/1.0 (ops@example.com)
MIN_MAGNITUDE=5.5
ALERT_WEBHOOK_URL=
PAY_TO_ADDRESS=0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C
`,
    },
    {
      name: "README.md",
      content: `# HazardPulse Geo-Risk Guard Kit v1.0

8 production files for zero-API-key USGS earthquake, NASA EONET natural disaster, NOAA severe alert, and supply-chain geo-radius risk monitoring.

## Quick Start
\`\`\`bash
node usgs-tsunami-poller.mjs
\`\`\`

Live hosted API & MCP: https://hazard.psyverse.fun
`,
    },
  ];
}
