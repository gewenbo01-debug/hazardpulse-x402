/**
 * Discovery descriptors for HazardPulse x402:
 * /.well-known/x402.json, /.well-known/mcp.json, /openapi.json, /llms.txt
 */

import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  CURATED_HUBS,
  DEFAULT_HUB_SLUG,
  GITHUB_REPO_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { getSampleEarthquakes, getSampleEvents, getSampleRadiusRisk } from "./hazardEngine.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      maxTimeoutSeconds: 120,
      extra: {
        name: "USD Coin",
        version: "2",
        resource: resourceUrl,
        description,
      },
    },
  ];
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  const endpoints = [
    {
      method: "GET",
      url: `${baseUrl}/api/hazard/earthquakes`,
      pricing: "$0.002 USDC (Base)",
      description:
        "Live newest-first USGS earthquakes with tsunami flag, PAGER/MMI intensity & Haversine hub distance ($0.002 Base USDC)",
      accepts: buildAccept(
        PRICING.earthquakesAtomic,
        "USGS newest-first earthquakes with tsunami & radius filtering ($0.002 Base USDC)",
        `${baseUrl}/api/hazard/earthquakes`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/hazard/events`,
      pricing: "$0.002 USDC (Base)",
      description:
        "Live NASA EONET natural disasters (wildfires, storms, volcanoes, floods) + NOAA active extreme/severe weather alerts ($0.002 Base USDC)",
      accepts: buildAccept(
        PRICING.eventsAtomic,
        "NASA EONET + NOAA active severe weather & disaster radar ($0.002 Base USDC)",
        `${baseUrl}/api/hazard/events`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/hazard/radius-risk`,
      pricing: "$0.003 USDC (Base)",
      description:
        "Unified 0-100 supply-chain & geo-radius physical hazard risk score across USGS + NASA + NOAA ($0.003 Base USDC)",
      accepts: buildAccept(
        PRICING.radiusRiskAtomic,
        "Geo-radius supply-chain seismic & disaster risk score ($0.003 Base USDC)",
        `${baseUrl}/api/hazard/radius-risk`
      ),
    },
  ];

  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — USGS Earthquakes, NASA EONET & NOAA Severe Weather Risk Radar`,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    sampleUrl: `${baseUrl}/api/sample/earthquakes`,
    resources: [
      `${baseUrl}/api/hazard/earthquakes`,
      `${baseUrl}/api/hazard/events`,
      `${baseUrl}/api/hazard/radius-risk`,
    ],
    accepts: endpoints[0].accepts,
    endpoints,
    discovery: {
      mcp: `${baseUrl}/mcp`,
      mcpManifest: `${baseUrl}/.well-known/mcp.json`,
      openapi: `${baseUrl}/openapi.json`,
      llms: `${baseUrl}/llms.txt`,
    },
    hub: HUB_URL,
  };
}

export function buildMcpManifest(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_ID,
    displayName: SERVICE_NAME,
    version: SERVICE_VERSION,
    description:
      "Zero-API-key USGS earthquake catalog, NASA EONET natural disasters, NOAA active weather alerts & 0-100 geo-radius supply-chain risk scoring.",
    url: baseUrl,
    remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
    x402: {
      network: "eip155:8453",
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      endpoints: [
        { path: "/api/hazard/earthquakes", method: "GET", priceUsd: "0.002", amountAtomic: PRICING.earthquakesAtomic },
        { path: "/api/hazard/events", method: "GET", priceUsd: "0.002", amountAtomic: PRICING.eventsAtomic },
        { path: "/api/hazard/radius-risk", method: "GET", priceUsd: "0.003", amountAtomic: PRICING.radiusRiskAtomic },
      ],
    },
    freeEndpoints: [
      "/api/health",
      "/api/hubs",
      "/api/sample/earthquakes",
      "/api/sample/events",
      "/api/sample/radius-risk",
      "/api/sample-kit",
      "/mcp",
    ],
    repository: GITHUB_REPO_URL,
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  const hubSlugs = Object.keys(CURATED_HUBS).join(", ");
  return {
    openapi: "3.1.0",
    info: {
      title: SERVICE_NAME,
      version: SERVICE_VERSION,
      description:
        "Zero-API-key USGS Earthquake FDSNWS feed, NASA EONET v3 natural disaster tracker, NOAA/NWS active extreme/severe weather alerts, and 0-100 geo-radius supply-chain risk scoring via Base USDC x402 & MCP.",
      contact: {
        name: "Psyverse",
        url: PAYMENT_PORTAL,
      },
      "x-guidance":
        `1. Test FREE /api/hubs, /api/sample/earthquakes, /api/sample/events, /api/sample/radius-risk, or /mcp first. 2. Paid x402 routes require EIP-3009 USDC on Base (eip155:8453) to ${PAY_TO_ADDRESS} via PAYMENT-SIGNATURE ($0.002-$0.003). 3. Curated hubs: ${hubSlugs} (or custom lat/lon/radiusKm). 4. Unlock the $19 HazardPulse Geo-Risk Guard Kit ZIP via POST /api/verify-tx.`,
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Service health & paid endpoint metadata",
          security: [],
          responses: { "200": { description: "Healthy" } },
        },
      },
      "/api/hubs": {
        get: {
          operationId: "listCuratedHubs",
          summary: "List 12 curated global supply-chain, semiconductor & port hubs",
          security: [],
          responses: { "200": { description: "Curated hub coordinates" } },
        },
      },
      "/api/sample/earthquakes": {
        get: {
          operationId: "sampleEarthquakes",
          summary: "Free calibrated USGS earthquake sample",
          security: [],
          responses: {
            "200": {
              description: "Sample earthquakes JSON",
              content: { "application/json": { example: getSampleEarthquakes() } },
            },
          },
        },
      },
      "/api/sample/events": {
        get: {
          operationId: "sampleEvents",
          summary: "Free calibrated NASA EONET & NOAA weather alerts sample",
          security: [],
          responses: {
            "200": {
              description: "Sample disaster events JSON",
              content: { "application/json": { example: getSampleEvents() } },
            },
          },
        },
      },
      "/api/sample/radius-risk": {
        get: {
          operationId: "sampleRadiusRisk",
          summary: "Free calibrated geo-radius supply-chain risk sample",
          security: [],
          responses: {
            "200": {
              description: "Sample radius risk JSON",
              content: { "application/json": { example: getSampleRadiusRisk() } },
            },
          },
        },
      },
      "/api/hazard/earthquakes": {
        get: {
          operationId: "getEarthquakesX402",
          summary: "Newest-first USGS earthquakes with tsunami flag & hub distance ($0.002 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.002", currency: "USD" },
          },
          parameters: [
            { name: "minMagnitude", in: "query", required: false, schema: { type: "string", default: "4.5" } },
            { name: "days", in: "query", required: false, schema: { type: "string", default: "7" } },
            { name: "limit", in: "query", required: false, schema: { type: "string", default: "15" } },
            { name: "hub", in: "query", required: false, schema: { type: "string" } },
          ],
          responses: {
            "200": {
              description: "Normalized USGS earthquake catalog",
              content: { "application/json": { example: getSampleEarthquakes() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "postEarthquakesX402",
          summary: "Newest-first USGS earthquakes via POST ($0.002 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.002", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    minMagnitude: { type: "number", default: 4.5 },
                    days: { type: "number", default: 7 },
                    limit: { type: "number", default: 15 },
                    hub: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Normalized USGS earthquake catalog",
              content: { "application/json": { example: getSampleEarthquakes() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/hazard/events": {
        get: {
          operationId: "getHazardEventsX402",
          summary: "Live NASA EONET natural disasters + NOAA severe weather alerts ($0.002 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.002", currency: "USD" },
          },
          parameters: [
            { name: "category", in: "query", required: false, schema: { type: "string", default: "all" } },
            { name: "limit", in: "query", required: false, schema: { type: "string", default: "20" } },
            { name: "includeNoaa", in: "query", required: false, schema: { type: "string", default: "true" } },
          ],
          responses: {
            "200": {
              description: "NASA EONET + NOAA alerts payload",
              content: { "application/json": { example: getSampleEvents() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "postHazardEventsX402",
          summary: "Live NASA EONET + NOAA severe weather alerts via POST ($0.002 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.002", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    category: { type: "string", default: "all" },
                    limit: { type: "number", default: 20 },
                    includeNoaa: { type: "boolean", default: true },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "NASA EONET + NOAA alerts payload",
              content: { "application/json": { example: getSampleEvents() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/hazard/radius-risk": {
        get: {
          operationId: "getRadiusRiskX402",
          summary: "0-100 geo-radius supply-chain seismic & disaster risk score ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          parameters: [
            { name: "hub", in: "query", required: false, schema: { type: "string", default: DEFAULT_HUB_SLUG } },
            { name: "radiusKm", in: "query", required: false, schema: { type: "string", default: "350" } },
            { name: "days", in: "query", required: false, schema: { type: "string", default: "7" } },
          ],
          responses: {
            "200": {
              description: "0-100 physical hazard score and continuity recommendation",
              content: { "application/json": { example: getSampleRadiusRisk() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "postRadiusRiskX402",
          summary: "0-100 geo-radius supply-chain seismic & disaster risk score via POST ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    hub: { type: "string", default: DEFAULT_HUB_SLUG },
                    lat: { type: "number" },
                    lon: { type: "number" },
                    radiusKm: { type: "number", default: 350 },
                    days: { type: "number", default: 7 },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "0-100 physical hazard score and continuity recommendation",
              content: { "application/json": { example: getSampleRadiusRisk() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/mcp": {
        post: {
          operationId: "mcpEndpoint",
          summary: "Streamable HTTP MCP server (6 read-only tools)",
          security: [],
          responses: { "200": { description: "JSON-RPC 2.0 MCP response" } },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}
> Zero-API-key USGS Earthquake FDSNWS feed, NASA EONET v3 natural disaster tracker, NOAA/NWS active severe weather alerts, and 0-100 geo-radius supply-chain risk scoring via Base USDC x402 & MCP.

## Base URL
${baseUrl}

## Paid x402 Endpoints (Base USDC eip155:8453)
- GET/POST ${baseUrl}/api/hazard/earthquakes ($0.002) — Live newest-first USGS earthquakes with tsunami flag & hub distance
- GET/POST ${baseUrl}/api/hazard/events ($0.002) — Live NASA EONET natural disasters + NOAA active weather alerts
- GET/POST ${baseUrl}/api/hazard/radius-risk ($0.003) — Unified 0-100 supply-chain & geo-radius hazard score

## Free Endpoints & MCP
- GET ${baseUrl}/api/hubs
- GET ${baseUrl}/api/sample/earthquakes
- GET ${baseUrl}/api/sample/events
- GET ${baseUrl}/api/sample/radius-risk
- POST ${baseUrl}/mcp (Streamable HTTP MCP · 6 read-only tools)
- GET ${baseUrl}/api/sample-kit (Free 2-file starter ZIP)

## $19 HazardPulse Geo-Risk Guard Kit ZIP (8 production files)
Pay $19 USDC/USDT on Base, Arbitrum, Optimism, Polygon, or Ethereum to ${PAY_TO_ADDRESS} (gewenbo.eth), or $19 via PayPal (https://paypal.me/gewenbo888/19), then verify txHash at POST ${baseUrl}/api/verify-tx.
Or unlock all kits in the $59 Sovereign AI Bundle at ${HUB_URL}.
`;
}
