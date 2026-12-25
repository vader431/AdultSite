# API v1 Quickstart

All `/api/v1/*` endpoints (including `/api/v1/keys`) require authentication via HTTP headers (`X-API-Key` or `Authorization: Bearer`). Query-string tokens (`?api_key=`) are rejected.

## 1. Check Server Health (Unauthenticated)
```bash
curl -fsS http://127.0.0.1:3000/healthz
```

## 2. Create an API Key (Requires `ADMIN_PASSCODE` or existing API key)
Set `ADMIN_PASSCODE` in your server environment, then run:
```bash
curl -fsS -X POST http://127.0.0.1:3000/api/v1/keys \
  -H "Content-Type: application/json" \
  -H "X-Admin-Passcode: $ADMIN_PASSCODE" \
  -d '{"name":"Local Script","scopes":"read:sets,read:performers"}'
```

## 3. List Sets Using Your API Key
```bash
curl -fsS "http://127.0.0.1:3000/api/v1/sets?page=1&limit=10" \
  -H "X-API-Key: $API_KEY"
```

## 4. Check Archive Assistant Status & Query Catalog
The Archive Assistant supports both `offline` (zero-key local SQLite catalog search across 6 read-only tools) and optional server-side `gemini` mode (requires `GEMINI_API_KEY`):
```bash
curl -fsS http://127.0.0.1:3000/api/chat/status

curl -fsS -X POST http://127.0.0.1:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"mode":"offline","message":"Give me vault stats"}'
```

## 5. Hydrate Exact Per-Clip Video Runtimes (Primary Vault)
Resolves exact `hh:mm:ss` / `mm:ss` total seconds from cached/upstream per-clip metadata (max 24 IDs per batch):
```bash
curl -fsS -X POST http://127.0.0.1:3000/api/catalog/exact-durations \
  -H "Content-Type: application/json" \
  -d '{"setNumbers":[2094,2095,2096]}'
```

## 6. Run Local Ecosystem Diagnostics
```bash
npm run doctor
npm run audit
npm test
```
