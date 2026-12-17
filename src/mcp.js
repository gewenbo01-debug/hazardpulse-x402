/**
 * Streamable HTTP & stdio MCP Server for HazardPulse x402.
 */

import {
  CANONICAL_URL,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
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
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const HUB_ENUM = [
  "taipei",
  "tokyo",
  "san-francisco",
  "los-angeles",
  "seattle",
  "houston",
  "singapore",
  "rotterdam",
  "zurich",
  "istanbul",
  "manila",
  "mexico-city",
];
const CAT_ENUM = ["all", "wildfires", "severeStorms", "volcanoes", "floods", "landslides", "seaLakeIce", "drought"];

const TOOL_LIST = [
  {
    name: "get_usgs_earthquakes",
    description:
      "Fetch newest-first live USGS earthquakes with tsunami flags, PAGER/MMI alerts, and optional hub distance (or pass sample=true).",
    annotations: {
      title: "USGS Earthquake Radar",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        minMagnitude: { type: "number", minimum: 0, maximum: 10, description: "Minimum magnitude (default 4.0)" },
        days: { type: "integer", minimum: 1, maximum: 30, description: "Lookback window in days (default 7)" },
        limit: { type: "integer", minimum: 1, maximum: 100, description: "Max events returned (default 20)" },
        hub: { type: "string", enum: HUB_ENUM, description: "Optional curated supply-chain hub filter" },
        sample: { type: "boolean", description: "Return calibrated offline sample without network calls" },
      },
    },
  },
  {
    name: "get_nasa_noaa_hazards",
    description:
      "Fetch live NASA EONET natural disasters (wildfires, storms, volcanoes, floods) plus NOAA active extreme/severe weather alerts (or pass sample=true).",
    annotations: {
      title: "NASA EONET & NOAA Alerts Radar",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        category: { type: "string", enum: CAT_ENUM, description: "EONET hazard category (default all)" },
        limit: { type: "integer", minimum: 1, maximum: 60, description: "Max events returned (default 20)" },
        includeNoaa: { type: "boolean", description: "Include NOAA/NWS Extreme & Severe alerts (default true)" },
        hub: { type: "string", enum: HUB_ENUM, description: "Optional curated hub filter" },
        sample: { type: "boolean", description: "Return calibrated offline sample without network calls" },
      },
    },
  },
  {
    name: "score_geo_radius_risk",
    description:
      "Compute a unified 0-100 supply-chain & physical hazard risk score around a curated hub or custom lat/lon coordinates (or pass sample=true).",
    annotations: {
      title: "Geo-Radius Supply-Chain Risk Scorer",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        hub: { type: "string", enum: HUB_ENUM, description: "Curated hub slug (default taipei)" },
        lat: { type: "number", minimum: -90, maximum: 90, description: "Custom latitude (-90..90)" },
        lon: { type: "number", minimum: -180, maximum: 180, description: "Custom longitude (-180..180)" },
        radiusKm: { type: "integer", minimum: 10, maximum: 3000, description: "Search radius in km (default 350)" },
        days: { type: "integer", minimum: 1, maximum: 30, description: "Lookback window in days (default 7)" },
        sample: { type: "boolean", description: "Return calibrated offline sample without network calls" },
      },
    },
  },
  {
    name: "get_usgs_earthquakes_paid",
    description:
      "Paid x402 endpoint ($0.002 Base USDC): newest-first USGS earthquakes with tsunami flags & SHA-256 auditReceipt.",
    annotations: {
      title: "Paid USGS Earthquake Radar (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        minMagnitude: { type: "number", minimum: 0, maximum: 10 },
        days: { type: "integer", minimum: 1, maximum: 30 },
        limit: { type: "integer", minimum: 1, maximum: 100 },
        hub: { type: "string", enum: HUB_ENUM },
      },
    },
  },
  {
    name: "get_nasa_noaa_hazards_paid",
    description:
      "Paid x402 endpoint ($0.002 Base USDC): live NASA EONET disasters + NOAA alerts with SHA-256 auditReceipt.",
    annotations: {
      title: "Paid NASA & NOAA Hazards (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        category: { type: "string", enum: CAT_ENUM },
        limit: { type: "integer", minimum: 1, maximum: 60 },
        includeNoaa: { type: "boolean" },
        hub: { type: "string", enum: HUB_ENUM },
      },
    },
  },
  {
    name: "score_geo_radius_risk_paid",
    description:
      "Paid x402 endpoint ($0.003 Base USDC): 0-100 geo-radius supply-chain physical risk score with SHA-256 auditReceipt.",
    annotations: {
      title: "Paid Geo-Radius Risk Scorer (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        hub: { type: "string", enum: HUB_ENUM },
        lat: { type: "number", minimum: -90, maximum: 90 },
        lon: { type: "number", minimum: -180, maximum: 180 },
        radiusKm: { type: "integer", minimum: 10, maximum: 3000 },
        days: { type: "integer", minimum: 1, maximum: 30 },
      },
    },
  },
];

export const MCP_TOOLS = TOOL_LIST;

function jsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function toolResult(data, isError = false) {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    isError,
  };
}

async function handlePaidMcpTool({ args, headers, baseUrl, amountAtomic, pathName, description, validateFn, runFn }) {
  const paymentPayload = extractPaymentHeader(headers);
  if (!paymentPayload) {
    return toolResult(
      buildPaymentRequiredBody({
        amountAtomic,
        resourceUrl: `${baseUrl}${pathName}`,
        description,
        bazaarMeta: { method: "POST", bodyParams: args || {} },
      }),
      true
    );
  }
  const chk = validateFn(args);
  if (!chk.ok) return toolResult({ error: chk.error }, true);
  const settled = await verifyAndSettleX402({
    paymentPayload,
    amountAtomic,
    resourceUrl: `${baseUrl}${pathName}`,
    description,
  });
  if (!settled.ok) return toolResult({ error: settled.reason }, true);
  const out = await runFn();
  return toolResult({ ...out, x402_settlement: settled.settlement });
}

export async function handleMcpRequest(rpc, { baseUrl = CANONICAL_URL, headers = {} } = {}) {
  if (!rpc || typeof rpc !== "object" || rpc.jsonrpc !== "2.0") {
    return jsonRpcError(rpc?.id, -32600, "Invalid JSON-RPC 2.0 request");
  }
  const { id, method, params } = rpc;
  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: SERVICE_ID, version: SERVICE_VERSION, title: SERVICE_NAME },
      },
    };
  }

  if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: TOOL_LIST } };

  if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};

    try {
      if (name === "get_usgs_earthquakes") {
        if (args.sample) return { jsonrpc: "2.0", id, result: toolResult(getSampleEarthquakes()) };
        const chk = validateQuakeParams(args);
        if (!chk.ok) return { jsonrpc: "2.0", id, result: toolResult({ error: chk.error }, true) };
        return { jsonrpc: "2.0", id, result: toolResult(await runEarthquakeRadar(args)) };
      }

      if (name === "get_nasa_noaa_hazards") {
        if (args.sample) return { jsonrpc: "2.0", id, result: toolResult(getSampleEvents()) };
        const chk = validateEventParams(args);
        if (!chk.ok) return { jsonrpc: "2.0", id, result: toolResult({ error: chk.error }, true) };
        return { jsonrpc: "2.0", id, result: toolResult(await runDisasterEventsRadar(args)) };
      }

      if (name === "score_geo_radius_risk") {
        if (args.sample) return { jsonrpc: "2.0", id, result: toolResult(getSampleRadiusRisk()) };
        const chk = validateRadiusParams(args);
        if (!chk.ok) return { jsonrpc: "2.0", id, result: toolResult({ error: chk.error }, true) };
        return { jsonrpc: "2.0", id, result: toolResult(await runGeoRadiusRisk(args)) };
      }

      if (name === "get_usgs_earthquakes_paid") {
        const res = await handlePaidMcpTool({
          args,
          headers,
          baseUrl,
          amountAtomic: PRICING.earthquakesAtomic,
          pathName: "/api/hazard/earthquakes",
          description: "USGS newest-first earthquakes with tsunami & hub distance ($0.002 Base USDC)",
          validateFn: validateQuakeParams,
          runFn: () => runEarthquakeRadar(args),
        });
        return { jsonrpc: "2.0", id, result: res };
      }

      if (name === "get_nasa_noaa_hazards_paid") {
        const res = await handlePaidMcpTool({
          args,
          headers,
          baseUrl,
          amountAtomic: PRICING.eventsAtomic,
          pathName: "/api/hazard/events",
          description: "NASA EONET + NOAA active severe weather & disaster radar ($0.002 Base USDC)",
          validateFn: validateEventParams,
          runFn: () => runDisasterEventsRadar(args),
        });
        return { jsonrpc: "2.0", id, result: res };
      }

      if (name === "score_geo_radius_risk_paid") {
        const res = await handlePaidMcpTool({
          args,
          headers,
          baseUrl,
          amountAtomic: PRICING.radiusRiskAtomic,
          pathName: "/api/hazard/radius-risk",
          description: "0-100 geo-radius supply-chain physical risk score ($0.003 Base USDC)",
          validateFn: validateRadiusParams,
          runFn: () => runGeoRadiusRisk(args),
        });
        return { jsonrpc: "2.0", id, result: res };
      }

      return jsonRpcError(id, -32601, `Unknown tool: ${name}`);
    } catch (err) {
      return { jsonrpc: "2.0", id, result: toolResult({ error: err?.message || "Execution failed" }, true) };
    }
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}
