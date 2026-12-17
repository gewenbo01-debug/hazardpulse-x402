/**
 * Core configuration for HazardPulse x402 (USGS + NASA EONET + NOAA Geo-Hazard Radar).
 */

export const SERVICE_ID = "hazardpulse-x402";
export const SERVICE_NAME = "HazardPulse x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://hazard.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/hazardpulse-x402";
export const GLAMA_CONNECTOR_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/hazardpulse-x402";
export const GLAMA_BADGE_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/hazardpulse-x402/badges/score.svg";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.HAZARDPULSE_LICENSE_SECRET || "hazardpulse-x402-geo-risk-secret-2026";

export const PRICING = {
  earthquakesAtomic: "2000", // $0.002 USDC on Base
  eventsAtomic: "2000", // $0.002 USDC on Base
  radiusRiskAtomic: "3000", // $0.003 USDC on Base
  kitUsd: 19,
  kitAtomic: 19_000_000,
};

export const USGS_API_URL = "https://earthquake.usgs.gov/fdsnws/event/1/query";
export const NASA_EONET_URL = "https://eonet.gsfc.nasa.gov/api/v3/events";
export const NOAA_ALERTS_URL = "https://api.weather.gov/alerts/active";
export const HAZARD_USER_AGENT = "HazardPulse/1.0 (contact@psyverse.fun)";
export const DEFAULT_HUB_SLUG = "taipei";

export const CURATED_HUBS = {
  taipei: { name: "Taipei / Hsinchu Semiconductor Corridor", country: "TW", lat: 24.8066, lon: 120.9686, radiusKm: 350 },
  tokyo: { name: "Greater Tokyo & Yokohama Port", country: "JP", lat: 35.6762, lon: 139.6503, radiusKm: 350 },
  "san-francisco": { name: "San Francisco Bay & Silicon Valley", country: "US", lat: 37.7749, lon: -122.4194, radiusKm: 300 },
  "los-angeles": { name: "Los Angeles / Long Beach Port", country: "US", lat: 33.7405, lon: -118.272, radiusKm: 300 },
  seattle: { name: "Seattle / Puget Sound Cloud Region", country: "US", lat: 47.6062, lon: -122.3321, radiusKm: 300 },
  houston: { name: "Houston / US Gulf Petrochemical Hub", country: "US", lat: 29.7604, lon: -95.3698, radiusKm: 350 },
  singapore: { name: "Singapore Strait Maritime Hub", country: "SG", lat: 1.3521, lon: 103.8198, radiusKm: 400 },
  rotterdam: { name: "Rotterdam Europort Logistics Hub", country: "NL", lat: 51.9244, lon: 4.4777, radiusKm: 350 },
  zurich: { name: "Zurich Alpine Financial Core", country: "CH", lat: 47.3769, lon: 8.5417, radiusKm: 300 },
  istanbul: { name: "Istanbul Marmara Corridor", country: "TR", lat: 41.0082, lon: 28.9784, radiusKm: 350 },
  manila: { name: "Manila Luzon Ring-of-Fire Hub", country: "PH", lat: 14.5995, lon: 120.9842, radiusKm: 350 },
  "mexico-city": { name: "Mexico City Central Corridor", country: "MX", lat: 19.4326, lon: -99.1332, radiusKm: 350 },
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainId: 8453,
    rpcUrl: "https://mainnet.base.org",
    rpcUrls: ["https://mainnet.base.org", "https://base-rpc.publicnode.com", "https://1rpc.io/base"],
    tokens: { USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 } },
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    rpcUrls: ["https://arb1.arbitrum.io/rpc", "https://arbitrum-one-rpc.publicnode.com", "https://1rpc.io/arb"],
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    rpcUrl: "https://mainnet.optimism.io",
    rpcUrls: ["https://mainnet.optimism.io", "https://optimism-rpc.publicnode.com", "https://1rpc.io/op"],
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
    explorer: "https://optimistic.etherscan.io/tx/",
  },
  polygon: {
    name: "Polygon PoS",
    chainId: 137,
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    rpcUrls: ["https://polygon-bor-rpc.publicnode.com", "https://1rpc.io/matic", "https://polygon-rpc.com"],
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    rpcUrls: ["https://ethereum-rpc.publicnode.com", "https://1rpc.io/eth", "https://cloudflare-eth.com"],
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
    explorer: "https://etherscan.io/tx/",
  },
};

export const HAZARD_GUIDES = [
  {
    slug: "usgs-earthquake-api-for-ai-agents",
    title: "USGS Earthquake FDSNWS API for AI Agents: Tsunami Flags, PAGER & Geo-Radius Filtering",
    description:
      "How to query newest-first USGS earthquakes without API keys, normalize GeoJSON magnitudes, and detect tsunami or PAGER alerts.",
    summary:
      "The USGS FDSNWS event query API returns GeoJSON features with magnitude, depth, tsunami boolean, and PAGER alert color. Combining Haversine radius checks with deterministic thresholds prevents false alarms in supply-chain and trading agents.",
    faqs: [
      {
        q: "Does the USGS Earthquake API require an API key?",
        a: "No. earthquake.usgs.gov/fdsnws/event/1/query is free and requires zero API keys, though automated systems should apply caching and clear User-Agent headers.",
      },
      {
        q: "Why does HazardPulse cost $0.002 instead of $0.005+ per call?",
        a: "HazardPulse adds 60-second edge caching, Haversine distance enrichment, and SHA-256 audit receipts to keep per-call agent spend 2.5x lower than generic wrappers.",
      },
    ],
  },
  {
    slug: "nasa-eonet-wildfire-cyclone-volcano-tracker",
    title: "NASA EONET v3 Natural Disaster Feed: Tracking Wildfires, Storms & Volcanoes in JSON",
    description:
      "Normalize NASA Earth Observatory Natural Event Tracker (EONET) v3 categories for autonomous logistics, energy, and insurance agents.",
    summary:
      "NASA EONET v3 tracks active global wildfires, severe storms, volcanic eruptions, and floods with multi-point polygon or coordinate geometries. Normalizing coordinates to centroids enables fast Haversine proximity alerts.",
    faqs: [
      {
        q: "What natural hazards does NASA EONET v3 cover?",
        a: "Open events include wildfires, severeStorms, volcanoes, floods, landslides, seaLakeIce, and drought across global coordinates.",
      },
      {
        q: "How are multi-point geometries normalized?",
        a: "HazardPulse extracts the latest geometry entry and computes coordinates so every event has deterministic latitude, longitude, and optional hub distance.",
      },
    ],
  },
  {
    slug: "noaa-nws-active-weather-alerts-guide",
    title: "NOAA National Weather Service Active Alerts API: Common Query Pitfalls & User-Agent Rules",
    description:
      "Avoid HTTP 400/403 failures when querying api.weather.gov/alerts/active by using valid severity parameters and proper User-Agent headers.",
    summary:
      "Unlike generic REST endpoints, NOAA api.weather.gov rejects unsupported limit query params with HTTP 400 and throttles default client User-Agents. HazardPulse strips unsupported parameters, enforces proper headers, and slices alerts cleanly.",
    faqs: [
      {
        q: "Why did my NOAA /alerts/active request return HTTP 400?",
        a: "api.weather.gov/alerts/active does not support a limit query parameter when combined with certain filters; omit limit in the upstream query and slice the GeoJSON features locally.",
      },
      {
        q: "Which regions does NOAA NWS alerts cover?",
        a: "NOAA/NWS covers US states, territories, and surrounding coastal marine zones including hurricanes, tornado warnings, and tsunami advisories.",
      },
    ],
  },
  {
    slug: "semiconductor-supply-chain-seismic-risk-scoring",
    title: "Scoring Semiconductor & Port Supply-Chain Seismic Risk (Taipei, Tokyo, Houston, SF)",
    description:
      "Compute a deterministic 0–100 physical hazard score around critical chip fabs, ports, and cloud regions before disruptions hit markets.",
    summary:
      "M5.5+ earthquakes near Hsinchu or Tokyo, Gulf Coast severe hurricanes, or nearby wildfires move semiconductor, freight, and prediction-market pricing within minutes. A unified 0–100 radius score quantifies exposure in one call.",
    faqs: [
      {
        q: "How does HazardPulse calculate the 0–100 radius risk score?",
        a: "It weights peak seismic magnitude and proximity within the radius, active tsunami/PAGER flags, nearby NASA EONET disasters, and NOAA extreme/severe alerts inside US bounds.",
      },
      {
        q: "Can I query custom coordinates beyond the 12 curated hubs?",
        a: "Yes. Pass any valid lat (-90..90), lon (-180..180), and radiusKm (10..2000) to /api/hazard/radius-risk or the MCP tool.",
      },
    ],
  },
  {
    slug: "x402-zero-key-geospatial-agent-apis",
    title: "Replacing $99/mo Weather & Risk API Keys with Base USDC x402 Micropayments",
    description:
      "Eliminate recurring weather and disaster API subscriptions by calling deterministic USGS/NASA/NOAA endpoints pay-per-request via HTTP 402.",
    summary:
      "AI agents rarely justify $99–$299/month enterprise risk feeds when they only run periodic pre-trade or routing checks. HTTP 402 micropayments ($0.002–$0.003) let agents pay Base USDC per call or self-host the $19 Node kit.",
    faqs: [
      {
        q: "Can I self-host the HazardPulse engine without per-call fees?",
        a: "Yes. Unlock the $19 HazardPulse Geo-Risk Guard Kit ZIP with 5-chain USDC/USDT or PayPal to deploy the zero-dependency engine and GitHub Action poller on your own infra.",
      },
    ],
  },
];
