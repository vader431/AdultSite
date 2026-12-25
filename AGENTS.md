# AGENTS.md — StudioSites Archive Ecosystem

## Overview
Node.js `22` multi-portal archive monorepo (9 Express + vanilla HTML/CSS/JS + built-in `node:sqlite` vaults), a Tauri v2 / Rust desktop wrapper (`desktop-apps/src-tauri/`), Docker Compose + Nginx reverse proxy (`docker/`), and GitLab CI/CD (`.gitlab-ci.yml`).

Primary vault port map: `AdultSite` (`:3000`, `ITC`), `DigitalDesire` (`:3001`, `DD`), `MetArtArchive` (`:3002`, `MET`), `TwistysArchive` (`:3003`, `TW`), `GiveMePink` (`:3004`, `GMP`), `Girlsway` (`:3005`, `GW`), `CinemaVault` (`:3006`, `CV`), `WeLiveTogether` (`:3007`, `WLT`), `PenthouseArchive` (`:3010`, `PH`).

## Current Post-Fix Baseline (All 9 Studio Vaults & Root)
- **Auth & Secrets (All 9 Vaults):** `/api/v1/keys` requires `X-Admin-Passcode` or valid `X-API-Key`/`Bearer` token. `*/server/auth.js` uses `crypto.timingSafeEqual` and rejects `?api_key=` query params. `*/server/license.js` reads `LICENSE_VALIDATION_SALT` / `LICENSE_DEV_PASSWORD` from `process.env` (no hardcoded secrets; fails closed). Privileged routes in `*/server/app.js` enforce `ADMIN_PASSCODE` whenever set. Shared `scripts/keychain.js` supports macOS `security` / Linux `secret-tool` with env fallback.
- **Safety & Age Gate (All 9 Vaults):** Restricted CORS + security headers + `x-powered-by` disabled + `GET /healthz`; trailing `path.sep` boundary checks on `/media`, cache routes, and snapshot deletion; image upload extension allowlist (`jpg`/`jpeg`/`png`/`webp`/`gif`) on `AdultSite` and `DigitalDesire`; escaped XML on `/assets/demo` SVGs; HTML-escaped dynamic templates in `scripts/ecosystem_bar.js` and `api_explorer.js`; upgraded `age_gate.js`/`age_gate.css` with full Month/Day/Year Date of Birth validation (leap-year clamping, exact 18+ check, raw DoB never stored) + opt-in stateless mode (`?stateless_age_gate=1`). Tauri CSP enabled (`desktop-apps/src-tauri/tauri.conf.json`).
- **Resilience & Standards:** Per-vault `*/server/atomic_fs.js` (`writeFileAtomic` with `fsync`, rename, optional `.bak`); shared `scripts/http_retry.js`, `scripts/paths.js` (`XDG_*`), `scripts/logger.js` (`[🏴‍☠️ Cpt.Jack/...]` + `NO_COLOR`/`isatty()`), `scripts/rfc9457.js` (opt-in `application/problem+json`), `data/ai_dlq.jsonl` dead-letter logging in `AdultSite/server/ai/queue.js`, and `scrubSensitiveText()` in `scripts/llm_vision_engine.js`.
- **Offline, CI, Packaging & Docs:** External Google Fonts removed from all 9 vaults; skip-to-content links in `AdultSite/client/index.html` and `admin.html`; root `LICENSE` (ISC), canonical `package-lock.json` (`npm ci --omit=dev` in `Dockerfile`), pinned `nginx:1.27-alpine` (`docker-compose.yml`) and `release-cli:v0.20.0` (`.gitlab-ci.yml`), `SECURITY.md`, `BRANDING.md`, `docs/assets/icon.svg`, `docs/PERFORMANCE.md`, `examples/api_v1_quickstart.md`, `TODO.md`, and `tests/ecosystem.test.js` (`npm test`, 20/20 passing).
- **PWA, Responsive UI, Map Themes & Assistant (All 9 Vaults):** Per-vault PWA manifests (`short_name <= 12`, `any` + padded `maskable` icons), `js/pwa.js`, lightweight offline shell `sw.js`, `/` Quick Search shortcut, responsive breakpoints (`styles.css?v=5.3`), 6-theme World Map Explorer (`AdultSite`, `map_explorer.css?v=3.7`, `map_explorer.js?v=3.8`), and dual-mode Archive Assistant (`scripts/archive_assistant.js`, `scripts/assistant_drawer.js`, `Ctrl+J` / `⌘J`) offering `Gemini AI` (optional server-only `GEMINI_API_KEY`) and `Offline Catalog` (6 read-only catalog tools, zero key required).
- **Exact Runtimes & Photo Sets Rule (All 9 Vaults):** `AdultSite/server/metadata_sync.js` caches exact per-clip seconds and serves `POST /api/catalog/exact-durations`; `loadSetPlayerChapters()` and `renderSetDetail()` prefer exact clip sums (`app.js?v=5.5`).

## Verified Commands
- **Start primary vault (`:3000`):** `npm run dev` or `npm start` (`node AdultSite/server/app.js`)
- **Start all 9 vaults (`:3000`–`:3010`):** `npm run start:all`
- **Stop all vaults (cross-platform):** `npm stop` (`node scripts/stop_all.js`)
- **Diagnostics:** `npm run doctor` (`node scripts/doctor.js`)
- **Unit tests:** `npm test` (`node --test tests/*.test.js`)
- **Health check (primary):** `curl -fsS http://127.0.0.1:3000/healthz`
- **Syntax / lint check:** `npm run lint` (also `npm run build`)
- **Full ecosystem audit:** `npm run audit` (`node scripts/audit_all.js`)
- **Status check across ports:** `npm run status`

## Architectural Invariants
- Keep the SPA catch-all middleware in `*/server/app.js` **last** before `app.listen(...)` so `/api/*` and `/admin` routes are never shadowed.
- Never commit `.env`, `config.json`, `license.json`, or `*.sqlite*`.
- Preserve `node:sqlite` built-in usage (Node `22+`); do not replace with native addon DB drivers without approval.
- Keep Nginx dynamic DNS resolution (`resolver 127.0.0.11`) in `docker/nginx/nginx.conf`.
- Avoid `X-Frame-Options: DENY` or restrictive `frame-ancestors 'none'` on the web server so embedded previews stay functional.
- **History Mode Query-String Routing:** Always parse `(window.location.hash && window.location.hash.length > 1) ? window.location.hash.slice(1) : (window.location.pathname + (window.location.search || ''))` in `handleRoute()`, `getActiveRouteMediaType()`, `getSetFilterUrl()`, and `resetSetFilters()` across all 9 vaults so clean URLs like `/sets?type=photo` never drop query params.
- **Photo Sets Display & State Rule:** Only the Photo Sets page (`/sets?type=photo`) displays image counts (`📷 N` / `N photos`); all other views (including the main page hero showcase and both home rows) display exact video runtime when present. Keep `window.state = state;` exposed for `filter_drawer.js` and reset `state.setTypeFilter = null;` on route transitions.
- **PWA Service Worker Boundaries:** `*/client/sw.js` must never cache `/api/*`, `/stream/*`, or `/cache/*` responses. Bump `app.js?v=` cache-bust query params in all 9 `client/index.html` files when editing shared client scripts.

## Stop & Ask Triggers
Ask before:
- Applying breaking auth/lockout changes to the remaining 8 sister vaults or refactoring `/admin` to add a login screen.
- Running destructive DB migrations, resetting `data/*.sqlite`, or deleting demo seed routes/files.
- Changing licensing behavior for Docker/standalone installations.
- Updating runtime dependency major versions or switching away from `node:sqlite`.

## Remaining Manual / Optional Items
- Capture real UI screenshots into `docs/assets/` using a desktop browser.
- Continue incremental refactor of legacy `innerHTML` templates inside large studio client files (`AdultSite/client/js/app.js`, `admin.js`).
