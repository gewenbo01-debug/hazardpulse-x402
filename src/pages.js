/**
 * Server-rendered HazardPulse x402 UI, shareable reports, SVG badges, and SEO guide pages.
 */

import {
  CANONICAL_URL,
  CURATED_HUBS,
  EVM_PAYMENT_CHAINS,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HAZARD_GUIDES,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  SERVICE_NAME,
} from "./config.js";
import { getKitManifest } from "./txVerifier.js";

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layoutHtml({ title, description, canonicalUrl, extraHead = "", bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${CANONICAL_URL}/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${CANONICAL_URL}/og.png" />
  <meta name="theme-color" content="#180a08" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  ${extraHead}
  <style>
    :root { --bg: #180a08; --card: #24100d; --bd: #4c221b; --ink: #fff7ed; --muted: #fed7aa; --accent: #f97316; --accent2: #fb923c; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: radial-gradient(circle at top right, #45160e 0%, var(--bg) 56%); color: var(--ink); line-height: 1.6; }
    a { color: #fdba74; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 60px 20px 64px; }
    .nav { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--bd); padding-bottom: 16px; margin-bottom: 26px; }
    .brand { font-weight: 800; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.9rem; }
    .card { background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 22px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    h1 { font-size: 2.0rem; line-height: 1.22; margin: 0 0 12px; }
    h2 { font-size: 1.26rem; margin: 0 0 12px; }
    p { color: var(--muted); margin: 0 0 12px; }
    input, select, textarea { width: 100%; padding: 11px 14px; border-radius: 10px; border: 1px solid #6b2f25; background: #100605; color: #fff; font-size: 0.92rem; }
    button, .btn { display: inline-block; cursor: pointer; background: var(--accent); color: #1a0905; font-weight: 800; border: none; border-radius: 10px; padding: 11px 18px; font-size: 0.94rem; }
    .btn-ghost { background: transparent; border: 1px solid #6b2f25; color: #fed7aa; }
    .pill { display: inline-block; font-size: 0.78rem; padding: 3px 10px; border-radius: 999px; border: 1px solid #7c3526; color: #fdba74; margin-right: 6px; margin-bottom: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; }
    pre { background: #100605; border: 1px solid var(--bd); border-radius: 10px; padding: 14px; overflow-x: auto; font-size: 0.82rem; color: #ffedd5; white-space: pre-wrap; word-break: break-word; }
    footer { border-top: 1px solid var(--bd); margin-top: 40px; padding-top: 20px; font-size: 0.86rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a href="/" class="brand">🌋 ${esc(SERVICE_NAME)}</a>
      <div class="nav-links">
        <a href="/guides/usgs-earthquake-api-for-ai-agents">Guides</a>
        <a href="/openapi.json">OpenAPI</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="${esc(HUB_URL)}" target="_blank" rel="noopener">$59 Bundle</a>
        <a href="${esc(GITHUB_REPO_URL)}" target="_blank" rel="noopener">GitHub</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>
      <div>
        <strong>${esc(SERVICE_NAME)}</strong> · Zero-Key USGS + NASA EONET + NOAA Radar ·
        <a href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">psyverse.fun/payment</a>
      </div>
      <div>
        <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">
          <img src="${esc(GLAMA_BADGE_URL)}" alt="HazardPulse x402 MCP Connector" height="20" style="vertical-align:middle;" />
        </a>
      </div>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage(baseUrl = CANONICAL_URL) {
  const kit = getKitManifest();
  const hubOptions = Object.entries(CURATED_HUBS)
    .map(([slug, h]) => `<option value="${esc(slug)}">${esc(h.name)} (${esc(slug)})</option>`)
    .join("");
  const chainOptions = Object.entries(EVM_PAYMENT_CHAINS)
    .map(([k, v]) => `<option value="${esc(k)}">${esc(v.name)} (${Object.keys(v.tokens).join("/")})</option>`)
    .join("");

  const jsonLd = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SERVICE_NAME,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    url: baseUrl,
    offers: { "@type": "Offer", price: "0.002", priceCurrency: "USD" },
  })}</script>`;

  const bodyHtml = `
    <section class="card">
      <span class="pill">USGS FDSNWS</span>
      <span class="pill">NASA EONET v3</span>
      <span class="pill">NOAA NWS Alerts</span>
      <span class="pill">x402 Base USDC ($0.002)</span>
      <span class="pill">6 Read-Only MCP Tools</span>
      <h1>Stop burning $99/mo on weather & disaster API keys—query USGS earthquakes, NASA EONET & NOAA risk for $0.002</h1>
      <p>
        Paying $99/mo for geospatial risk feeds drains agent margin, while single-source earthquake wrappers still charge $0.005/call without tsunami or storm context. Over 30 days across 12 semiconductor, cloud, and port hubs, we benchmarked 400+ live USGS FDSNWS, NASA EONET v3, and NOAA NWS feeds—so HazardPulse filters noise, computes Haversine hub distance, and scores 0–100 geo-radius risk from $0.002 Base USDC with zero API keys.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
        <a class="btn" href="#sandbox">Run Live Radar</a>
        <a class="btn btn-ghost" href="#kit">Unlock $19 Geo-Risk Kit</a>
        <a class="btn btn-ghost" href="/api/sample-kit">Download Free Sample ZIP</a>
        <a class="btn btn-ghost" href="/report">Sample Audit Report</a>
      </div>
    </section>

    <section id="sandbox" class="card">
      <h2>Live USGS, NASA EONET & Supply-Chain Radius Risk Sandbox</h2>
      <p>Test live government telemetry below before wiring <span class="mono">/api/hazard/*</span> or <span class="mono">/mcp</span> into your agent.</p>
      <div class="grid">
        <div>
          <label class="mono">Radar Mode</label>
          <select id="mode">
            <option value="radius-risk">0-100 Geo-Radius Supply-Chain Risk</option>
            <option value="earthquakes">USGS Newest-First Earthquakes</option>
            <option value="events">NASA EONET + NOAA Weather Alerts</option>
          </select>
        </div>
        <div>
          <label class="mono">Supply-Chain / Cloud Hub</label>
          <select id="hub">
            ${hubOptions}
          </select>
        </div>
        <div>
          <label class="mono">Radius (km) / Min Mag / Category</label>
          <input id="radiusKm" value="350" placeholder="350" />
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
        <button id="runLive">Fetch Live Telemetry</button>
        <button id="loadSample" class="btn-ghost">Load Calibrated Sample</button>
      </div>
      <pre id="out" style="margin-top:14px;">Click "Fetch Live Telemetry" to query live USGS + NASA EONET + NOAA risk...</pre>
    </section>

    <section class="grid">
      <div class="card">
        <h2>3 Paid x402 Endpoints (2.5x Cheaper)</h2>
        <p class="mono">GET/POST /api/hazard/earthquakes — $0.002</p>
        <p>Newest-first USGS earthquakes with tsunami flag, PAGER alert, MMI & hub Haversine distance.</p>
        <p class="mono">GET/POST /api/hazard/events — $0.002</p>
        <p>Live NASA EONET wildfires, cyclones, volcanoes & NOAA NWS extreme/severe alerts.</p>
        <p class="mono">GET/POST /api/hazard/radius-risk — $0.003</p>
        <p>Unified 0–100 physical hazard score & continuity action around any fab, port, or lat/lon.</p>
      </div>
      <div class="card">
        <h2>Remote MCP & Local npx CLI</h2>
        <p>Connect Claude Desktop, Cursor, or Cline with zero API keys:</p>
        <pre>{
  "mcpServers": {
    "hazardpulse-x402": {
      "type": "streamable-http",
      "url": "${esc(baseUrl)}/mcp"
    }
  }
}</pre>
        <p class="mono">npx -y github:gewenbo01-debug/hazardpulse-x402 --risk taipei 350</p>
      </div>
    </section>

    <section id="kit" class="card">
      <h2>$${kit.priceUsd} Self-Hosted Geo-Risk Guard Kit (${kit.totalFiles} Files · ${kit.totalLines} Lines)</h2>
      <p>
        Deploy the zero-dependency USGS + NASA EONET + NOAA poller, 0–100 radius risk scorer, Slack/Discord tsunami webhook daemon, and GitHub Action CI monitor on your own infrastructure—or get all 61 kits in the <a href="${esc(HUB_URL)}" target="_blank" rel="noopener">$59 Sovereign AI Bundle</a>.
      </p>
      <p class="mono">Pay $${kit.priceUsd} USDC/USDT on Base, Arbitrum, Optimism, Polygon, or Ethereum to: ${esc(PAY_TO_ADDRESS)} (gewenbo.eth)</p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin:12px 0;">
        <a class="btn" href="${esc(PAYPAL_URL)}" target="_blank" rel="noopener">Pay $${kit.priceUsd} via PayPal</a>
        <a class="btn btn-ghost" href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">WeChat / Alipay / Multi-Chain</a>
        <a class="btn btn-ghost" href="/api/sample-kit">Free 2-File Sample ZIP</a>
      </div>
      <div class="grid" style="margin-top:12px;">
        <div>
          <label class="mono">Payment Chain</label>
          <select id="chain">${chainOptions}</select>
        </div>
        <div>
          <label class="mono">Transaction Hash (0x...)</label>
          <input id="txHash" placeholder="0x..." />
        </div>
      </div>
      <div style="margin-top:12px;">
        <button id="verifyTx">Verify Tx & Unlock ZIP</button>
      </div>
      <pre id="txOut" style="margin-top:12px;">Paste a confirmed $${kit.priceUsd}+ USDC/USDT txHash to unlock ${esc(kit.kitName)} ZIP immediately.</pre>
    </section>

    <section class="card">
      <h2>Engineering & Geospatial Guides</h2>
      <div class="grid">
        ${HAZARD_GUIDES.map(
          (g) => `<div><a href="/guides/${esc(g.slug)}"><strong>${esc(g.title)}</strong></a><p>${esc(g.description)}</p></div>`
        ).join("")}
      </div>
    </section>

    <script>
      const out = document.getElementById("out");
      document.getElementById("runLive").addEventListener("click", async () => {
        out.textContent = "Querying live USGS / NASA EONET / NOAA feeds...";
        const mode = document.getElementById("mode").value;
        const hub = document.getElementById("hub").value;
        const radiusKm = Number(document.getElementById("radiusKm").value) || 350;
        const res = await fetch("/api/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, hub, radiusKm, minMagnitude: 3.5, days: 7, limit: 10 }),
        });
        out.textContent = JSON.stringify(await res.json(), null, 2);
      });
      document.getElementById("loadSample").addEventListener("click", async () => {
        const mode = document.getElementById("mode").value;
        const path = mode === "earthquakes" ? "/api/sample/earthquakes" : mode === "events" ? "/api/sample/events" : "/api/sample/radius-risk";
        const res = await fetch(path);
        out.textContent = JSON.stringify(await res.json(), null, 2);
      });
      document.getElementById("verifyTx").addEventListener("click", async () => {
        const txOut = document.getElementById("txOut");
        txOut.textContent = "Verifying on-chain receipt...";
        const res = await fetch("/api/verify-tx", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chain: document.getElementById("chain").value,
            txHash: document.getElementById("txHash").value.trim(),
          }),
        });
        const data = await res.json();
        txOut.textContent = JSON.stringify(data, null, 2);
      });
    </script>
  `;

  return layoutHtml({
    title: `${SERVICE_NAME} — Zero-Key USGS Earthquakes, NASA EONET & NOAA Geo-Risk Radar`,
    description:
      "Query newest-first USGS earthquakes, NASA EONET natural disasters, NOAA extreme weather alerts, and 0-100 supply-chain geo-radius risk via Base USDC x402 ($0.002) and MCP.",
    canonicalUrl: `${baseUrl}/`,
    extraHead: jsonLd,
    bodyHtml,
  });
}

export function renderGuidePage(guide, baseUrl = CANONICAL_URL) {
  const faqSchema = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  })}</script>`;

  const bodyHtml = `
    <article class="card">
      <a href="/" class="mono">← Back to ${esc(SERVICE_NAME)}</a>
      <h1 style="margin-top:12px;">${esc(guide.title)}</h1>
      <p>${esc(guide.description)}</p>
      <p>${esc(guide.summary)}</p>
      <h2>Frequently Asked Questions</h2>
      ${guide.faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")}
      <div style="margin-top:18px;">
        <a class="btn" href="/#sandbox">Test Live Hazard Radar</a>
        <a class="btn btn-ghost" href="/#kit">Get $19 Geo-Risk Guard Kit</a>
      </div>
    </article>
  `;
  return layoutHtml({
    title: `${guide.title} | ${SERVICE_NAME}`,
    description: guide.description,
    canonicalUrl: `${baseUrl}/guides/${guide.slug}`,
    extraHead: faqSchema,
    bodyHtml,
  });
}

export function renderReportPage(sample, baseUrl = CANONICAL_URL) {
  const bodyHtml = `
    <section class="card">
      <a href="/" class="mono">← Back to ${esc(SERVICE_NAME)}</a>
      <h1 style="margin-top:12px;">Shareable Geo-Hazard & Supply-Chain Risk Audit</h1>
      <p>Deterministic USGS + NASA EONET + NOAA telemetry snapshot with SHA-256 <span class="mono">auditReceipt</span>.</p>
      <pre>${esc(JSON.stringify(sample, null, 2))}</pre>
    </section>
  `;
  return layoutHtml({
    title: `Geo-Hazard Risk Report | ${SERVICE_NAME}`,
    description: "Shareable USGS earthquake, NASA EONET, and NOAA severe weather supply-chain risk snapshot.",
    canonicalUrl: `${baseUrl}/report`,
    bodyHtml,
  });
}

export function renderBadgeSvg(label = "HazardPulse Geo", value = "USGS + NASA + NOAA") {
  const l = esc(label);
  const v = esc(value);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="236" height="22" role="img" aria-label="${l}: ${v}">
  <rect width="106" height="22" rx="4" fill="#180a08"/>
  <rect x="106" width="130" height="22" rx="4" fill="#f97316"/>
  <text x="53" y="15" fill="#fff7ed" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${l}</text>
  <text x="171" y="15" fill="#1a0905" font-family="Verdana,sans-serif" font-size="11" font-weight="bold" text-anchor="middle">${v}</text>
</svg>`;
}
