# Performance & Reliability Budgets — StudioSites Archive Ecosystem

Baseline targets for local desktop, LAN, and single-container Docker deployments (`AdultSite` primary portal on `:3000`, all 9 vaults on `:3000`–`:3010`).

## Server & Startup Budgets
- **Cold start (`node AdultSite/server/app.js`):** `< 2.5s` until `GET /healthz` responds `200 OK`.
- **Health endpoint (`GET /healthz`):** `< 25ms` p95, zero disk writes, zero external calls.
- **Catalog / stats API (`GET /api/stats`, `GET /api/itc/samples/:n`):** `< 150ms` p95 on cached SQLite/disk reads.
- **Idle RSS memory (per vault):** `< 180 MB` without active ONNX inference sessions.

## Web Vitals Targets (Client SPA)
- **LCP (Largest Contentful Paint):** `< 2.5s` (zero external CDN font requests; system font stack).
- **INP (Interaction to Next Paint):** `< 200ms`.
- **CLS (Cumulative Layout Shift):** `< 0.1` (lazy thumbnails keep intrinsic aspect/placeholder SVGs).

## Verification Commands
```bash
npm run doctor
curl -fsS -w "\nTTFB: %{time_starttransfer}s Total: %{time_total}s\n" http://127.0.0.1:3000/healthz
```
