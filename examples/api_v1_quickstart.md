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

## 4. Run Local Ecosystem Diagnostics
```bash
npm run doctor
npm run audit
```
