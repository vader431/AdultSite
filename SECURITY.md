# Security Policy

## Reporting a Vulnerability

Please report security issues privately to the repository maintainer rather than opening a public issue. Include:
- Affected vault/file path and endpoint
- Minimal reproduction steps
- Impact assessment

## Deployment Security Baseline

1. **Environment Secrets:** Configure `ADMIN_PASSCODE`, `LICENSE_DEV_PASSWORD`, `LICENSE_VALIDATION_SALT`, and `ALLOWED_ORIGINS` via environment variables (see `.env.example`). Never commit `.env`, `config.json`, `license.json`, or `*.sqlite*`.
2. **API Authentication:**
   - All `/api/v1/*` endpoints (including `/api/v1/keys`) require `X-API-Key` or `Authorization: Bearer` headers (query-param `?api_key=` tokens are not accepted).
   - Setting `ADMIN_PASSCODE` enforces `X-Admin-Passcode` on destructive/configuration endpoints (`/api/database/*`, `/api/config/paths*`, `/api/license/*`, `/api/demo/*`) and allows managing `/api/v1/keys`.
3. **Container Hardening:** The `Dockerfile` runs as the non-root `node` user (`UID 1000`). Ensure host bind mounts (`./data`, `./cache`, `./media`) are writable by that UID before starting containers.
4. **Offline Licensing:** Docker and local standalone directories remain unlocked by default. Enforced desktop builds require `LICENSE_VALIDATION_SALT` to verify signatures; `DEV` bypass is disabled unless `LICENSE_DEV_PASSWORD` is explicitly set.
5. **Known Hardening Backlog:** See `AGENTS.md` for deferred items (lockfile unification, ESLint/Clippy/audit CI jobs, self-hosted fonts, and replacing remaining client `innerHTML` templates).
