# AGENTS.md — StudioSites Archive Ecosystem

## Overview
Node.js `22` multi-portal archive monorepo (`package.json`: `studio-sites-ecosystem` v`1.2.2`, branded `🏴‍☠️ Cpt.Jack — StudioSites Hub`): shared `core/` client/server engine, 9 Express + vanilla HTML/CSS/JS + built-in `node:sqlite` vaults, shared `scripts/` modules, Tauri v2/Rust desktop wrapper (`desktop-apps/src-tauri/`), Docker Compose + Nginx reverse proxy (`docker/`), and GitLab CI/CD (`.gitlab-ci.yml`).

Vault port map: `AdultSite` (`:3000`, `ITC`), `DigitalDesire` (`:3001`, `DD`), `MetArtArchive` (`:3002`, `MET`), `TwistysArchive` (`:3003`, `TW`), `GiveMePink` (`:3004`, `GMP`), `Girlsway` (`:3005`, `GW`), `CinemaVault` (`:3006`, `CV`), `WeLiveTogether` (`:3007`, `WLT`), `PenthouseArchive` (`:3010`, `PH`).

## Current Post-Fix Baseline (All 9 Vaults & Root)
- **Shared Core Architecture:** Client SPA (`core/client/js/app.js`, `admin.js`, `api.js`, `lightbox.js`, `search_engine.js`, `upcoming_carousel.js`, `age_gate.js`, `pwa.js`) and server helpers (`core/server/{atomic_fs,auth,config,license,permalinks,shared_assets,storage,upcoming}.js`).
- **Auth, Secrets & Shell Safety:** `/api/v1/keys` requires `X-Admin-Passcode` or valid `X-API-Key`/`Bearer` token (`crypto.timingSafeEqual`, no `?api_key=` query params). `license.js` reads `LICENSE_VALIDATION_SALT` / `LICENSE_DEV_PASSWORD` from `process.env` (fails closed). `ADMIN_PASSCODE` enforces privileged routes whenever set. All 9 `*/scripts/stop_server.js` use `execFileSync` with strict numeric PID/port validation and `[🏴‍☠️ Cpt.Jack/Stop]` logging (zero `execSync` left in repo code). `scripts/keychain.js` supports OS keychain with env fallback.
- **Security Headers, CSP, Age Gate & A11y:** Restricted CORS + `X-Content-Type-Options` + `Referrer-Policy` + `Permissions-Policy` + `COOP` + iframe-compatible `Content-Security-Policy` (`AdultSite/server/app.js`, `script-src 'self' 'unsafe-inline'`, `object-src 'none'`, `base-uri 'self'`), `x-powered-by` disabled, `GET /healthz`. Trailing `path.sep` boundary checks on `/media`, cache routes, and snapshots; image upload allowlist (`jpg`/`jpeg`/`png`/`webp`/`gif`). Upgraded `age_gate.js` with exact 18+ DoB validation (never stores raw DoB) + `?stateless_age_gate=1`. Skip-to-content links present in all 9 vault `client/index.html` files and `core/client/admin.html`. External Google Fonts removed (offline-first).
- **Resilience, Standards & AI Safety:** `writeFileAtomic` (`fsync` + rename + `.bak`), `scripts/http_retry.js`, `scripts/paths.js` (`XDG_*`), `scripts/logger.js` (`[🏴‍☠️ Cpt.Jack/...]` + `NO_COLOR`/`isatty()`), `scripts/rfc9457.js`, `data/ai_dlq.jsonl` DLQ in `AdultSite/server/ai/queue.js`, and `scrubSensitiveText()` in `scripts/llm_vision_engine.js`. Dual-mode Archive Assistant (`Ctrl+J` / `⌘J`) works offline (`Offline Catalog`, 6 read-only catalog tools) or with server-only `GEMINI_API_KEY`.
- **UI Consistency & Dynamic Portraits (Current Cache-Busts):** `styles.css?v=5.6`, `app.js?v=7.0`, `lightbox.js?v=3.5`, `upcoming_carousel.js?v=1.1`, `search_engine.js?v=1.2`, `ecosystem_bar.js?v=2.1`, `dynamic_portraits.css?v=2.1`, `dynamic_portraits.js?v=2.3`, `assistant_drawer.js?v=1.2`, `assistant_drawer.css?v=1.5`, SW cache `cptjack-shell-*-v2` (network-first for `.css`/`.js`). Consistent `grayscale(100%)` monochrome previews across all 9 vaults (including Featured spotlight releases and fullscreen lightbox) when no local media is mounted. Profile Picture Picker shows one unique frame per release (`limit=all`, capped at 200), labeled `#{set_number}`, with eager loading shimmer.
- **CI, Docker & Lockfiles:** `Dockerfile` runs non-root `USER node` with `npm ci --omit=dev` and `HEALTHCHECK`. All 9 services in `docker-compose.yml` enforce `security_opt: [no-new-privileges:true]` and per-port `/healthz` checks; `nginx:1.27-alpine` uses dynamic DNS `resolver 127.0.0.11`. `.gitlab-ci.yml` gates merges with `npm ci`, `npm run lint`, `npm test`, `audit_all.js --ci`, strict `npm audit --omit=dev --audit-level=high`, CycloneDX `npm sbom`, and `cargo clippy -- -D warnings`. Canonical root lockfile is `package-lock.json` (`bun.lock` excluded in `.dockerignore`); `desktop-apps/package-lock.json` is committed.

## Verified Commands
- **Start primary vault (`:3000`):** `npm run dev` or `npm start` (`node AdultSite/server/app.js`)
- **Start all 9 vaults (`:3000`–`:3010`):** `npm run start:all`
- **Stop all vaults (cross-platform):** `npm stop` (`node scripts/stop_all.js`)
- **Diagnostics:** `npm run doctor` (`node scripts/doctor.js`)
- **Unit & integration tests:** `npm test` (`node --test tests/*.test.js` — `42/42` passing)
- **Lint & syntax build:** `npm run lint` (`eslint .`) and `npm run build`
- **Ecosystem audit:** `npm run audit` (add `-- --strict-db` to require all 9 SQLite DBs initialized)
- **Health check (primary):** `curl -fsS http://127.0.0.1:3000/healthz`
- **Dependency audit / SBOM:** `npm audit --omit=dev --audit-level=high` / `npm sbom --sbom-format=cyclonedx --omit=dev`

## Architectural Invariants
- Keep the SPA catch-all middleware in `*/server/app.js` **last** before `app.listen(...)` so `/api/*` and `/admin` routes are never shadowed.
- Never commit `.env`, `config.json`, `license.json`, or `*.sqlite*`.
- Preserve built-in `node:sqlite` (Node `22+`); do not replace with native addon DB drivers without approval.
- Keep Nginx `resolver 127.0.0.11` in `docker/nginx/nginx.conf`.
- Avoid `X-Frame-Options: DENY` or restrictive `frame-ancestors 'none'` so embedded previews stay functional.
- **History Mode Query Routing:** Always parse `(window.location.hash && window.location.hash.length > 1) ? window.location.hash.slice(1) : (window.location.pathname + (window.location.search || ''))` in routing/filter helpers across all 9 vaults.
- **Photo Sets Rule:** Only `/sets?type=photo` displays image counts (`📷 N` / `N photos`); other views display exact video runtime when present. Keep `window.state = state;` exposed and reset `state.setTypeFilter = null;` on route transitions.
- **Service Worker Boundaries:** `sw.js` must never cache `/api/*`, `/stream/*`, or `/cache/*`. Bump `?v=` query params in all 9 `client/index.html` files (and matching assertions in `tests/`) when editing shared client assets.

## Stop & Ask Triggers
Ask before:
- Renaming `package.json` `"name"` from `studio-sites-ecosystem` to `cptjack-web-studiosites` (asserted in `tests/ecosystem.test.js`).
- Removing `bun.lock` or switching away from `package-lock.json` / `node:sqlite`.
- Applying breaking auth/lockout changes to sister vaults or adding a login screen to `/admin`.
- Running destructive DB migrations, resetting `data/*.sqlite`, or deleting demo seed routes/files.
- Tightening Express CSP to drop `'unsafe-inline'` before removing inline event handlers.

## Deferred P1/P2 Backlog
- Capture real desktop-browser screenshots (`docs/assets/preview-dark.png`, `preview-light.png`).
- Generate `desktop-apps/src-tauri/Cargo.lock` in an environment with Rust/Cargo installed.
- Incrementally migrate legacy `innerHTML` templates in `core/client/js/app.js`, `core/client/js/admin.js`, and `scripts/assistant_drawer.js` to safe DOM builders (allowing future removal of `'unsafe-inline'` in CSP).
