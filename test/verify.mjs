import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { PAY_TO_ADDRESS } from "../src/config.js";
import {
  computeRadiusRisk,
  haversineKm,
  normalizeEonetEvents,
  normalizeNoaaAlerts,
  normalizeUsgsFeatures,
  resolveLocationTarget,
  validateQuakeParams,
} from "../src/hazardEngine.js";
import { routeRequest } from "../src/router.js";
import { buildSampleZipBuffer, buildZipBuffer, inspectStablecoinLogs, issueKitToken, verifyKitToken } from "../src/txVerifier.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("resolveLocationTarget validates curated hubs, custom coordinates, and rejects invalid inputs", () => {
  const tw = resolveLocationTarget({ hub: "taipei" });
  assert.equal(tw.ok, true);
  assert.equal(tw.country, "TW");
  assert.equal(tw.radiusKm, 350);

  const bad = resolveLocationTarget({ hub: "unknown-city" });
  assert.equal(bad.ok, false);

  const badLat = resolveLocationTarget({ lat: 120, lon: 10 });
  assert.equal(badLat.ok, false);

  const qBad = validateQuakeParams({ minMagnitude: 15 });
  assert.equal(qBad.ok, false);

  const dist = haversineKm(24.8066, 120.9686, 23.98, 121.96);
  assert.ok(dist > 100 && dist < 200);
});

test("normalizers and computeRadiusRisk handle USGS, NASA EONET, and NOAA GeoJSON", () => {
  const quakes = normalizeUsgsFeatures(
    {
      features: [
        {
          id: "q1",
          properties: { mag: 6.1, magType: "mww", place: "Hualien", time: 1734380000000, tsunami: 1, alert: "yellow" },
          geometry: { coordinates: [121.96, 23.98, 18.2] },
        },
      ],
    },
    { lat: 24.8066, lon: 120.9686, radiusKm: 350 },
    10
  );
  assert.equal(quakes.length, 1);
  assert.equal(quakes[0].tsunamiAlert, true);

  const eonet = normalizeEonetEvents(
    {
      events: [
        {
          id: "e1",
          title: "Pacific Typhoon",
          categories: [{ id: "severeStorms" }],
          geometry: [{ date: "2026-12-16T10:00:00Z", coordinates: [122.1, 24.5] }],
        },
      ],
    },
    { lat: 24.8066, lon: 120.9686, radiusKm: 350 },
    10
  );
  assert.equal(eonet.length, 1);

  const noaa = normalizeNoaaAlerts(
    {
      features: [
        {
          id: "n1",
          properties: { event: "Hurricane Warning", severity: "Extreme", urgency: "Immediate", certainty: "Observed" },
          geometry: { coordinates: [[[121.0, 24.8], [121.1, 24.9]]] },
        },
      ],
    },
    { lat: 24.8066, lon: 120.9686, radiusKm: 350 },
    10
  );
  assert.equal(noaa.length, 1);

  const risk = computeRadiusRisk({
    location: { radiusKm: 350 },
    earthquakes: quakes,
    eonetEvents: eonet,
    noaaAlerts: noaa,
  });
  assert.ok(risk.hazardScore >= 75);
  assert.equal(risk.riskTier, "CRITICAL");
  assert.equal(risk.tsunamiAlertActive, true);
});

test("txVerifier ZIP builders, HMAC tokens, and Arbitrum USDT verification work", () => {
  const proZip = buildZipBuffer();
  assert.equal(proZip.readUInt32LE(0), 0x04034b50);
  const sampleZip = buildSampleZipBuffer();
  assert.equal(sampleZip.readUInt32LE(0), 0x04034b50);

  const tok = issueKitToken({ payer: "0xabc", chain: "arbitrum", tokenSymbol: "USDT", txHash: "0x1", amountUsd: 19 });
  assert.equal(verifyKitToken(tok).valid, true);
  assert.equal(verifyKitToken(`${tok}x`).valid, false);

  const transferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
  const logs = [
    {
      address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
      topics: [
        transferTopic,
        "0x0000000000000000000000001111111111111111111111111111111111111111",
        `0x000000000000000000000000${PAY_TO_ADDRESS.slice(2).toLowerCase()}`,
      ],
      data: "0x" + (19_000_000).toString(16).padStart(64, "0"),
    },
  ];
  const inspected = inspectStablecoinLogs({ chainKey: "arbitrum", logs });
  assert.equal(inspected.matched, true);
  assert.equal(inspected.tokenSymbol, "USDT");
  assert.equal(inspected.amountUsd, 19);
});

test("HTTP router serves HTML/discovery/402-first/MCP/CLI endpoints cleanly", async () => {
  const server = http.createServer((req, res) => routeRequest(req, res));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    for (const p of [
      "/",
      "/api/health",
      "/api/hubs",
      "/api/sample/earthquakes",
      "/api/sample/events",
      "/api/sample/radius-risk",
      "/api/sample-kit",
      "/api/kit-manifest",
      "/.well-known/x402.json",
      "/.well-known/mcp.json",
      "/openapi.json",
      "/llms.txt",
      "/sitemap.xml",
      "/robots.txt",
      "/badge.svg",
      "/report",
      "/guides/usgs-earthquake-api-for-ai-agents",
    ]) {
      const r = await fetch(`${base}${p}`);
      assert.equal(r.status, 200, `${p} expected 200, got ${r.status}`);
      const rh = await fetch(`${base}${p}`, { method: "HEAD" });
      assert.equal(rh.status, 200, `HEAD ${p} expected 200, got ${rh.status}`);
    }

    for (const paid of ["/api/hazard/earthquakes", "/api/hazard/events", "/api/hazard/radius-risk"]) {
      const r = await fetch(`${base}${paid}`);
      assert.equal(r.status, 402, `${paid} expected 402`);
      const hdr = r.headers.get("payment-required");
      assert.ok(hdr, `${paid} missing PAYMENT-REQUIRED header`);
      const body = await r.json();
      assert.equal(body.accepts[0].payTo, PAY_TO_ADDRESS);
      assert.ok(body.extensions?.bazaar?.schema?.properties?.input);
    }

    const bad400 = await fetch(`${base}/api/hazard/earthquakes?minMagnitude=99`, {
      headers: { "PAYMENT-SIGNATURE": JSON.stringify({ x402Version: 2 }) },
    });
    assert.equal(bad400.status, 400);

    const mcpList = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    assert.equal(mcpList.status, 200);
    const listJson = await mcpList.json();
    assert.equal(listJson.result.tools.length, 6);
    for (const t of listJson.result.tools) {
      assert.equal(t.annotations?.readOnlyHint, true);
    }

    const mcpSample = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "score_geo_radius_risk", arguments: { sample: true } },
      }),
    });
    const sampleJson = await mcpSample.json();
    assert.equal(JSON.parse(sampleJson.result.content[0].text).hazardScore, 48);

    // stdio CLI roundtrip
    const cliPath = path.resolve(__dirname, "..", "bin", "cli.mjs");
    const stdioOut = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [cliPath, "--stdio"]);
      let buf = "";
      child.stdout.on("data", (d) => {
        buf += d.toString();
        if (buf.includes("\n")) {
          child.kill();
          resolve(buf.trim());
        }
      });
      child.on("error", reject);
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 9, method: "initialize" }) + "\n");
    });
    assert.equal(JSON.parse(stdioOut).result.serverInfo.name, "hazardpulse-x402");
  } finally {
    server.close();
  }
});
