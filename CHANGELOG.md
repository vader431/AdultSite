# Changelog

## [Unreleased] - 2026-12-23
### Security & Breaking Changes
- **Protected `/api/v1/keys` (`AdultSite/server/routes/api_v1.js`, `auth.js`):** Moved key listing, creation, and revocation behind `X-Admin-Passcode` (when `ADMIN_PASSCODE` is set) or an existing valid `X-API-Key` / `Authorization: Bearer` header. Removed `?api_key=` query-param authentication and switched key verification to `crypto.timingSafeEqual`.
- **Removed Hardcoded License Secrets (`AdultSite/server/license.js`):** `LICENSE_DEV_PASSWORD` and `LICENSE_VALIDATION_SALT` are now read exclusively from `process.env`; the dev bypass is disabled unless `LICENSE_DEV_PASSWORD` is configured, and signature verification fails closed without `LICENSE_VALIDATION_SALT`.
- **Optional Admin Gate on Privileged Routes (`AdultSite/server/app.js`):** Added `requireAdminIfConfigured` on database reset/restore/snapshot deletion, media path changes, license activate/deactivate, and demo seed/remove endpoints (active whenever `ADMIN_PASSCODE` is set in `.env`).
- **Traversal, Upload, SQL & XSS Hardening (`AdultSite/server/app.js`, `db.js`, `client/js/api_explorer.js`):** Enforced trailing `path.sep` boundary checks on `/media`, `resolveMediaRelativePath`, `/cache/thumbs/sets/:slug/:filename`, and snapshot deletion; restricted `/api/models/:id/upload` to `jpg`/`jpeg`/`png`/`webp`/`gif`; escaped XML in `/assets/demo` SVGs; escaped quotes and blocked null bytes in `VACUUM INTO`; escaped API key fields and errors in `api_explorer.js`.
- **Restricted CORS, Security Headers & Tauri CSP (`AdultSite/server/app.js`, `docker/nginx/nginx.conf`, `desktop-apps/src-tauri/tauri.conf.json`):** Replaced wildcard CORS with same-origin / `localhost` / `*.localhost` / `ALLOWED_ORIGINS`; disabled `X-Powered-By` and Nginx `server_tokens`; added `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy`; replaced `"csp": null` in Tauri with an explicit local-first CSP.

### Added & Changed
- **Atomic File Writes (`AdultSite/server/atomic_fs.js`):** Added temp-file + `fsync` + `renameSync` helper with optional `.bak` rotation, wired into `config.js`, `license.js`, `metadata_store.js`, `upcoming.js`, and `profile.json` updates.
- **Health Endpoint & Non-Root Docker (`AdultSite/server/app.js`, `Dockerfile`, `.dockerignore`):** Added lightweight unauthenticated `GET /healthz`, switched `Dockerfile` to non-root `USER node` with `HEALTHCHECK`, and excluded `.env*`, `license.json`, and `bun.lock` from `.dockerignore`.
- **Cross-Platform Shutdown & Route Cleanup (`scripts/stop_all.js`, `AdultSite/server/app.js`):** Replaced Windows-only `netstat`/`taskkill` shell strings with cross-platform `execFileSync` + `SIGTERM` on POSIX; removed dead `if (false)` route and duplicate `GET /api/config`.
- **Docs (`AGENTS.md`, `SECURITY.md`, `README.md`, `.env.example`):** Added repo-specific `AGENTS.md` and `SECURITY.md`, updated `README.md` to `v1.2.2` and accurate startup commands, and documented new env vars in `.env.example`.
- **Sister Vault Rollout (All 8 Remaining Vaults):** Propagated `atomic_fs.js`, timing-safe `auth.js` + `/api/v1/keys` auth, env-backed `license.js` (fail-closed, and restored missing `verifyKey()` definition that caused a `ReferenceError` on module load in all 8 sister vaults), restricted CORS, security headers, `x-powered-by` disabled, `/healthz`, `requireAdminIfConfigured` on privileged routes, path boundary checks (`/media`, `/cache/thumbs/*`, `TwistysArchive` demo/avatar caches), `DigitalDesire` upload allowlist + atomic write, and SVG XML escaping across `DigitalDesire`, `MetArtArchive`, `TwistysArchive`, `GiveMePink`, `Girlsway`, `CinemaVault`, `WeLiveTogether`, and `PenthouseArchive`.
- **P1/P2 Modernization & Hygiene:** Removed external Google Fonts CDN links across all 9 vaults (offline-first); added in-memory credential prompt & header support to `AdultSite/client/js/api_explorer.js` and safe clipboard copy; added skip-to-content links in `AdultSite/client/index.html` and `admin.html`; wired `writeFileAtomic` into `metadata_sync.js`, `wikidata.js`, and `stashdb.js`; added `scripts/http_retry.js`, `ai_dlq.jsonl` dead-letter logging in `AdultSite/server/ai/queue.js`, and `scrubSensitiveText()` in `scripts/llm_vision_engine.js`; replaced `execSync` with `execFileSync` in `scripts/git_sync_all.js` and `scripts/build_desktop_apps.js`; added `scripts/doctor.js` (`npm run doctor`), CI security/SBOM/SHA-256 steps in `.gitlab-ci.yml`, `no-new-privileges` + primary healthcheck in `docker-compose.yml`, updated `package.json` `main`, and added `BRANDING.md`, `docs/assets/icon.svg`, root `TODO.md`, and `examples/api_v1_quickstart.md`.
- **License, Tests, Shared Helpers & Full Date-of-Birth Age Gate (All 9 Vaults):** Added root `LICENSE` (ISC), canonical `package-lock.json` (`npm ci --omit=dev` in `Dockerfile`), pinned `nginx:1.27-alpine` (`docker-compose.yml`) and `release-cli:v0.20.0` (`.gitlab-ci.yml`), `docs/PERFORMANCE.md`, shared `scripts/paths.js` (`XDG_*`), `scripts/logger.js` (`[🏴‍☠️ Cpt.Jack/...]` + `NO_COLOR`/`isatty()`), `scripts/rfc9457.js` (opt-in `application/problem+json` on `AdultSite` `/api` 404), and `scripts/keychain.js` (OS keychain helper with env fallback). Moved live check scripts into `tests/` and added `tests/ecosystem.test.js` (`npm test`). Escaped dynamic templates in `scripts/ecosystem_bar.js`, and upgraded `age_gate.js` / `age_gate.css` across all 9 vaults with full Month/Day/Year Date of Birth validation (leap-year clamping, exact 18+ birthday boundary check, privacy-safe local-only check) plus opt-in stateless mode.

## [1.2.2] - 2026-11-30

### Added
- **Cross-Platform System Autostart (`ecosystem_bridge.js`, `ecosystem_bar.js`, `main.rs`):** Added `GET/POST /api/setup/autostart` (managing `~/.config/autostart/studiosites-*.desktop` on Linux and `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` on Windows) with tickboxes in both the Basic Setup Wizard and Admin Preferences (`#panelPrefs`).
- **Native Desktop Notifications (`ecosystem_bridge.js`, `ecosystem_bar.js`, `admin_ai_studio.js`, `silhouette.js`):** Added `GET/POST /api/notifications/config` and `POST /api/notifications/send` (`notify-send` on Linux, PowerShell `NotifyIcon` on Windows, plus Web `Notification` API & in-app toast fallback), per-event settings in Admin Preferences, a **Test Notification** button, and completion alerts for Batch AI Vision Queue & 6-Zone Silhouette Auto-Classify.
- **Linux `.deb` Builder Shell Scripts (`build_deb.sh`, `desktop/build_deb_local.sh`):** Interactive & CLI `.sh` builder mirroring the Windows `.ps1` / `.bat` installer workflow.

### Fixed
- **Exact `MM:SS` / `H:MM:SS` Runtime Display (`*/client/js/app.js`, `ecosystem_bar.js`):** Preserved exact seconds in `formatDuration(seconds)` across all 9 studios (no `${h}h ${m}m` truncation) and synced exact playback seconds on `<video>` `loadedmetadata`.
- **Linux WebKitGTK Dark Dropdowns (`ecosystem_bar.js`, `main.rs`):** Fixed white-on-white `<select>` / `<option>` dropdowns on Linux by setting `color-scheme: dark`, explicit dark option rules, and `GTK_THEME=Adwaita:dark`.
- **First-Run Basic Setup Wizard (`ecosystem_bridge.js`, `ecosystem_bar.js`):** Fixed `setupCompleted` being prematurely `true` when demo/bundled releases exist and added an always-accessible **`⚙️ Setup`** button in the top Ecosystem Bar.

## [1.2.1] - 2026-11-24

### Fixed
- **Linux / Ubuntu WebKitGTK App Hang (`desktop-apps/src-tauri/src/main.rs`):** Set `WEBKIT_DISABLE_COMPOSITING_MODE=1` alongside `WEBKIT_DISABLE_DMABUF_RENDERER=1` on Linux to prevent WebKitWebProcess compositing deadlocks in VMs and Wayland/X11 sessions, moved `spawn_studio_server` off the GTK main thread into the background worker, and made tray icon initialization non-fatal.

## [1.2.0] - 2026-11-24

### Added
- **Real-Photo Silhouette & 6-Zone Anatomical Classification (`silhouette.js`, `ecosystem_bridge.js`, `lightbox.js`):** Added 3 display modes (`📐 Vector`, `🖼️ Photo + Calipers`, and live HTML5 `<canvas>` `✨ Sobel Edge Blueprint`), 6 anatomical photo slots (`fullBodyFront`, `fullBodyBack`, `bust`, `thighs`, `intimateResting`, `intimateSpread`), a **`Resting` | `Spread`** close-up toggle, tag + aspect-ratio auto-classification (`POST /api/silhouette/auto-classify/:slug`), and 1-click lightbox zone pinning (`#lbPinZoneSelect`).
- **4-Step Interactive Silhouette Setup Wizard (`silhouette.js`):** Guided modal (`🧙 Setup Wizard`) for selecting rendering engine/theme, visually picking gallery photos for all 6 anatomical zones (`GET /api/silhouette/candidates/:slug`), configuring bust/thigh/intimate styling, and pinning tattoos & piercings.
- **Customizable LLM Editorial & Tagging Template Engine (`llm_vision_engine.js`, `admin_ai_studio.js`):** Added 6 built-in editorial prompt templates + user-defined custom templates with `{{variable}}` interpolation (`{{biometrics}}`, `{{intimate_profile}}`, `{{body_mods}}`, etc.), configurable Tagging Taxonomy & Format Ruleset (`snake_case` WD-14 / Silhouette 6-zone tags, `kebab-case`, `Title Case`, pinned/excluded words), interactive tag curation, and SQLite `tags` + `set_tags` persistence.
- **Batch AI Vision & 6-Zone Queue (`admin_ai_studio.js`):** Sequential batch processor for untagged releases, full catalogs, or performer filmographies with live progress tracking and automatic 6-zone Silhouette syncing.
- **Interactive Video Timeline Heatmap & Hover Scrubbing Filmstrip (`ecosystem_bar.js`, `ecosystem_bridge.js`):** Universal `<video>` enhancer adding a 40-bucket engagement heatmap spline (`GET/POST /api/video/heatmap`), hover frame-preview `<canvas>` filmstrip tooltip, click-to-seek, and A-B segment looping.
- **GitLab Pages Showcase, Docs & Releases Portal (`pages-src/`, `scripts/build_pages.js`):** Automated static portal with live GitLab Releases download cards, Docker self-hosting snippet, and interactive Silhouette Lab.

## [1.1.1] - 2026-11-23

### Fixed
- **Ubuntu / Linux Desktop Startup Freeze (`desktop-apps/src-tauri/src/main.rs`):** Dispatched all WebView/window navigation and show calls onto the GTK main thread via `run_on_main_thread(...)`, set `WEBKIT_DISABLE_DMABUF_RENDERER=1` on Linux, and enabled initial window visibility so the loading splash displays cleanly without deadlocking Wayland/X11.

## [1.1.0] - 2026-11-22

### Added
- **Tauri v2 Standalone Desktop Apps (`desktop-apps/`):** Parameterized Rust/WebView2 shell supporting both the **Unified StudioSites Cinema Hub** and **all 9 individual per-studio apps**, with silent bundled `node.exe` sidecar management, `%LOCALAPPDATA%` writable storage (`DATA_DIR`, `CACHE_DIR`, `CONFIG_PATH`), single-instance lock, and native System Tray menu.
- **Local Installer Builder (`build_installers.bat`, `desktop/build_installers_local.ps1`, `scripts/build_desktop_apps.js`):** Interactive and CLI builder producing lean NSIS (`-setup.exe`), MSI (`.msi`), and Debian (`.deb`) installers.
- **GitLab CI/CD Release Pipeline (`.gitlab-ci.yml`):** 5-stage automated pipeline (`audit`, daemonless Kaniko `docker`, parallel 10-app `desktop` builds for `.deb` + cross-compiled Windows NSIS `.exe`, `upload` to Generic Package Registry, and `release`).
- **First-Run Basic Configuration Wizard (`scripts/ecosystem_bar.js`, `scripts/ecosystem_bridge.js`):** Interactive initial setup modal with media folder path validation, **Enable/Disable Demo Showcase Data** checkbox, theme preset, Metric/Imperial units, permalink style, and auto-watch/sync toggles.
- **Docker vs. Desktop Licensing Separation:** Docker containers (`/.dockerenv`) run 100% unlocked; Desktop Apps use **Option B Showcase Mode** (free homepage & search browsing, per-studio card-click VIP gating with dismissible modal).
- **Local AI Vision Studio GUI (`client/js/admin_ai_studio.js`):** Interactive Admin interface for Ollama model discovery, 4-tier model selection, studio aesthetic personas, keyframe inspection, and direct SQLite persistence.
- **Anatomical Zone Visualizers (`client/js/silhouette.js`):** Added **Tattoo & Piercing Anatomical Zone Map** (Front + Back interactive pins), **Thigh Contour & Gap Visualizer**, and **Intimate Contour & Grooming Schematic**.

### Changed
- **Zero-VBScript Desktop Controller:** Replaced deprecated `.vbs` wrappers with native compiled WinExe (`desktop/StudioSitesTray.exe`) and direct browser GUI shortcuts (`desktop/create_shortcuts.ps1`).
- **Monochrome Consistency:** Unified unarchived/missing card monochrome filters across studio stylesheets (`grayscale(100%) contrast(104%) brightness(0.92)`) to match upcoming releases.
- **Desktop Settings Navigation:** Fixed `openSettingsModal()` across all 9 studios to navigate in-window when running inside Tauri WebView2.

## [1.0.0] - 2026-11-15
- Initial unified 9-studio ecosystem release with Express/SQLite vaults, Docker Compose + Nginx gateway, Crockford Base32 offline licensing, and HTML5 History permalinks engine.
