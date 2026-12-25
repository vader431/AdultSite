# Security Policy

## Reporting a Vulnerability

Please report security issues privately to the repository maintainer rather than opening a public issue. Include:
- Affected vault/file path and endpoint
- Minimal reproduction steps
- Impact assessment

## Deployment Security Baseline

1. **Environment Secrets:** Configure `ADMIN_PASSCODE`, `LICENSE_DEV_PASSWORD`, `LICENSE_VALIDATION_SALT`, `ALLOWED_ORIGINS`, and optional `GEMINI_API_KEY` via server-side environment variables (see `.env.example`). Never commit `.env`, `config.json`, `license.json`, or `*.sqlite*`, and never expose API keys in client code or UI.
2. **API Authentication:**
   - All `/api/v1/*` endpoints (including `/api/v1/keys`) require `X-API-Key` or `Authorization: Bearer` headers (query-param `?api_key=` tokens are not accepted).
   - Setting `ADMIN_PASSCODE` enforces `X-Admin-Passcode` on destructive/configuration endpoints (`/api/database/*`, `/api/config/paths*`, `/api/license/*`, `/api/demo/*`) and allows managing `/api/v1/keys`.
3. **Archive Assistant Safety:** Both `Gemini AI` and `Offline Catalog` modes use the same 6 read-only catalog tools (`search_releases`, `get_upcoming_releases`, `search_performers`, `get_performer_detail`, `list_collections`, `get_vault_stats`) and strictly sanitize all card links (`sanitizeCardHref`) and image URLs (`sanitizeImageUrl`). Missing or invalid `GEMINI_API_KEY` values fail explicitly (`GEMINI_NOT_CONFIGURED` / `GEMINI_KEY_INVALID`) with guidance to update server secrets or switch to **Offline Catalog**.
4. **PWA Offline Shell Boundary:** Service workers (`sw.js`) strictly skip `/api/*`, `/stream/*`, and `/cache/*` so authenticated responses and dynamic media are never cached offline.
5. **Container Hardening:** The `Dockerfile` runs as the non-root `node` user (`UID 1000`). Ensure host bind mounts (`./data`, `./cache`, `./media`) are writable by that UID before starting containers.
6. **Offline Licensing:** Docker and local standalone directories remain unlocked by default. Enforced desktop builds require `LICENSE_VALIDATION_SALT` to verify signatures; `DEV` bypass is disabled unless `LICENSE_DEV_PASSWORD` is explicitly set.
7. **Known Hardening Backlog:** See `AGENTS.md` for deferred items (capturing real UI screenshots and replacing remaining legacy client `innerHTML` templates).
