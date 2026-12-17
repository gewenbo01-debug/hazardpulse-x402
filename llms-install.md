# HazardPulse x402 Installation Guide for AI Assistants

## Option 1: Remote Streamable HTTP MCP (Zero Install)
Add to your MCP client config:
```json
{
  "mcpServers": {
    "hazardpulse-x402": {
      "type": "streamable-http",
      "url": "https://hazard.psyverse.fun/mcp"
    }
  }
}
```

## Option 2: Local stdio MCP via npx
```json
{
  "mcpServers": {
    "hazardpulse-x402": {
      "command": "npx",
      "args": ["-y", "github:gewenbo01-debug/hazardpulse-x402", "--stdio"]
    }
  }
}
```

## CLI Quick Commands
```bash
npx -y github:gewenbo01-debug/hazardpulse-x402 --sample
npx -y github:gewenbo01-debug/hazardpulse-x402 --quakes 4.5 10
npx -y github:gewenbo01-debug/hazardpulse-x402 --events severeStorms 10
npx -y github:gewenbo01-debug/hazardpulse-x402 --risk taipei 350
```
