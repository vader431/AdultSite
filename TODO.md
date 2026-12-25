# TODO — StudioSites Archive Ecosystem

Central repository-level roadmap and audit backlog (using relative paths). For per-studio feature roadmaps, see each studio's own `TODO.md` (for example `AdultSite/TODO.md`).

## Completed (Audit Phase 2 + Sister Vault Rollout + P1/P2 + Final Polish)
- [x] Protected `/api/v1/keys` and hardened `auth.js` (timing-safe comparisons, header-only tokens, optional `ADMIN_PASSCODE` enforcement) across all 9 vaults.
- [x] Removed hardcoded license secrets and restored missing `verifyKey()` across all 8 sister vaults.
- [x] Restricted CORS, disabled `X-Powered-By`, added baseline security headers, `GET /healthz`, path boundary checks, upload allowlists, and SVG XML escaping.
- [x] Added per-vault `atomic_fs.js` (`config.js`, `license.js`, `AdultSite/server/metadata_store.js`, `upcoming.js`, `providers/*`, `metadata_sync.js`, `profile.json`, `DigitalDesire` uploads).
- [x] Hardened `Dockerfile` (non-root `USER node`, `npm ci --omit=dev` with `package-lock.json`, `HEALTHCHECK`), `.dockerignore`, `docker/nginx/nginx.conf`, `docker-compose.yml` (`no-new-privileges`, pinned `nginx:1.27-alpine`, primary `healthcheck`), and Tauri CSP (`desktop-apps/src-tauri/tauri.conf.json`).
- [x] Removed external Google Fonts CDN links across all 9 vaults; added skip-to-content links in `AdultSite/client/index.html` and `admin.html`.
- [x] Added `LICENSE` (ISC), canonical `package-lock.json`, pinned `release-cli:v0.20.0` in `.gitlab-ci.yml`, `docs/PERFORMANCE.md`, `BRANDING.md`, `docs/assets/icon.svg`, `SECURITY.md`, `AGENTS.md`, and `examples/api_v1_quickstart.md`.
- [x] Added `scripts/doctor.js` (`npm run doctor`), `scripts/http_retry.js`, `scripts/paths.js` (`XDG_*`), `scripts/logger.js` (`NO_COLOR`/`isatty()` + `[🏴‍☠️ Cpt.Jack/...]` prefix), `scripts/rfc9457.js` (opt-in `application/problem+json` on `AdultSite` `/api` 404), `scripts/keychain.js` (OS keychain helper with env fallback), `data/ai_dlq.jsonl` dead-letter logging in `AdultSite/server/ai/queue.js`, `scrubSensitiveText()` in `scripts/llm_vision_engine.js`, and replaced `execSync` in `scripts/git_sync_all.js` and `scripts/build_desktop_apps.js`.
- [x] Moved live-server check scripts into `tests/` (`tests/test_license_status.js`, `tests/test_permalinks_status.js`) and added `tests/ecosystem.test.js` (`npm test` using built-in `node:test`).
- [x] Hardened `scripts/ecosystem_bar.js` with `escapeHtml()`/`safeHref()` escaping across dynamic templates, and upgraded `age_gate.js`/`age_gate.css` across all 9 vaults with full Month/Day/Year Date of Birth validation (leap-year clamping, exact 18+ boundary check, never stores raw DoB) plus opt-in stateless mode.
- [x] Rolled out PWA manifests (`short_name <= 12`, `any` + padded `maskable` icons, favicons, OG cards, `apple-touch-icon.png`), `js/pwa.js` install UI, lightweight offline shell `sw.js`, and `/` Quick Search shortcut across all 9 vaults (keeping `package.json` name `studio-sites-ecosystem`).
- [x] Added 6 vector World Map Explorer themes (`AdultSite`, with grid toggle, persistence, `?theme=` override, and keyboard controls) and responsive layouts across all 9 vaults (`styles.css?v=5.3`, `map_explorer.css?v=3.7`, `map_explorer.js?v=3.8`).
- [x] Shipped the dual-mode Archive Assistant slide-over drawer (`Ctrl+J` / `⌘J`) across all 9 vaults with explicit `Gemini AI` | `Offline Catalog` toggle, 6 read-only catalog tools, starter prompts, sanitized clickable cards, `localStorage` history, and explicit setup/fallback errors when `GEMINI_API_KEY` is missing or invalid.
- [x] Fixed exact per-clip `hh:mm:ss` / `mm:ss` runtimes (`POST /api/catalog/exact-durations`), hero showcase runtime badge, Photo Sets-only stills display (`/sets?type=photo`), `window.state` exposure, stale filter clearing, and History Mode `window.location.search` routing across all 9 vaults (`app.js?v=5.5`, 20/20 tests passing).

- [x] **Master Audit Pass 2 (2026-12-25):** Replaced `execSync` with `execFileSync` in all 9 `*/scripts/stop_server.js` (fixed stale default ports on `Girlsway`/`WeLiveTogether`/`PenthouseArchive` + `[🏴‍☠️ Cpt.Jack/Stop]` logger); generated `desktop-apps/package-lock.json`; hardened all 8 sister services in `docker-compose.yml` (`no-new-privileges:true` + per-port `/healthz`); added skip-to-content links across all 8 sister vaults; added iframe-compatible Express CSP in `AdultSite/server/app.js`; tightened `.gitlab-ci.yml` (`npm ci`, `npm run lint`, `npm test`, strict `npm audit`, `npm sbom`, `cargo clippy -- -D warnings`); aligned `scripts/audit_all.js` fresh-clone DB parity (`--strict-db`); added GPU/VRAM & ONNX notes in `docs/PERFORMANCE.md`; refreshed `AGENTS.md` and `CHANGELOG.md` (`styles.css?v=5.6`, `app.js?v=7.0`, `42/42` tests passing).

## Remaining Manual / Optional Items
- [ ] Capture real live UI screenshots into `docs/assets/` (`preview-dark.png`, `preview-light.png`) using a desktop browser (not fabricated).
- [ ] Generate and commit `desktop-apps/src-tauri/Cargo.lock` from a machine/runner with Rust/Cargo installed.
- [ ] Continue incremental refactor of legacy `innerHTML` templates inside `core/client/js/app.js`, `core/client/js/admin.js`, and `scripts/assistant_drawer.js`.
- [ ] Maintainer decision if renaming `package.json` `"name"` from `studio-sites-ecosystem` to `cptjack-web-studiosites` (also requires updating `tests/ecosystem.test.js`).
