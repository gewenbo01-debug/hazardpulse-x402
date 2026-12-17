#!/usr/bin/env node
/**
 * HazardPulse x402 CLI & local stdio MCP server.
 */

import readline from "node:readline";
import { CANONICAL_URL, DEFAULT_HUB_SLUG } from "../src/config.js";
import {
  getSampleEarthquakes,
  getSampleEvents,
  getSampleRadiusRisk,
  runDisasterEventsRadar,
  runEarthquakeRadar,
  runGeoRadiusRisk,
} from "../src/hazardEngine.js";
import { handleMcpRequest } from "../src/mcp.js";

function runStdioMcp() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const rpc = JSON.parse(trimmed);
      const res = await handleMcpRequest(rpc, { baseUrl: CANONICAL_URL, headers: {} });
      if (res !== null) process.stdout.write(`${JSON.stringify(res)}\n`);
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--stdio")) {
    runStdioMcp();
    return;
  }

  if (args.includes("--sample")) {
    console.log(
      JSON.stringify(
        {
          earthquakes: getSampleEarthquakes(),
          events: getSampleEvents(),
          radiusRisk: getSampleRadiusRisk(),
        },
        null,
        2
      )
    );
    return;
  }

  const qIdx = args.indexOf("--quakes");
  if (qIdx >= 0) {
    const minMagnitude = args[qIdx + 1] && !args[qIdx + 1].startsWith("--") ? Number(args[qIdx + 1]) : 4.5;
    const limit = args[qIdx + 2] && !args[qIdx + 2].startsWith("--") ? Number(args[qIdx + 2]) : 10;
    console.log(JSON.stringify(await runEarthquakeRadar({ minMagnitude, days: 7, limit }), null, 2));
    return;
  }

  const eIdx = args.indexOf("--events");
  if (eIdx >= 0) {
    const category = args[eIdx + 1] && !args[eIdx + 1].startsWith("--") ? args[eIdx + 1] : "all";
    const limit = args[eIdx + 2] && !args[eIdx + 2].startsWith("--") ? Number(args[eIdx + 2]) : 10;
    console.log(JSON.stringify(await runDisasterEventsRadar({ category, limit }), null, 2));
    return;
  }

  const rIdx = args.indexOf("--risk");
  if (rIdx >= 0) {
    const hub = args[rIdx + 1] && !args[rIdx + 1].startsWith("--") ? args[rIdx + 1] : DEFAULT_HUB_SLUG;
    const radiusKm = args[rIdx + 2] && !args[rIdx + 2].startsWith("--") ? Number(args[rIdx + 2]) : 350;
    console.log(JSON.stringify(await runGeoRadiusRisk({ hub, radiusKm }), null, 2));
    return;
  }

  console.log(`HazardPulse x402 CLI (${CANONICAL_URL})
Usage:
  hazardpulse-x402 --sample
  hazardpulse-x402 --quakes [minMagnitude] [limit]
  hazardpulse-x402 --events [all|wildfires|severeStorms|volcanoes|floods] [limit]
  hazardpulse-x402 --risk [taipei|tokyo|san-francisco|houston|...] [radiusKm]
  hazardpulse-x402 --stdio`);
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message }));
  process.exit(1);
});
