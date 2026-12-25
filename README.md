# 🏴‍☠️ Cpt.Jack — StudioSites Hub

![StudioSites Hub Banner](docs/assets/banner.png)

> **Unified local-first multi-studio archive hub and streaming vault ecosystem for desktop and Docker.**

![Version](https://img.shields.io/badge/version-1.2.2-blue)
![License](https://img.shields.io/badge/license-ISC-green)
![Platform](https://img.shields.io/badge/platform-Linux%20%7C%20Windows-lightgrey)

* **Repo / Package:** `studio-sites-ecosystem` *(target ecosystem name: `cptjack-web-studiosites`)*
* **Log Prefix:** `[🏴‍☠️ Cpt.Jack/Hub]`
* **Status:** Active

Consolidates all 9 flagship studio vault portals into a single managed workspace with Docker containers, native Tauri v2 desktop apps, offline cryptographic licensing, local AI vision tools, and 1-click lifecycle scripts.

---

## 🎬 Studio Roster & Port Allocations

| Studio Portal | Directory | Port | Vault Code | Hostname / URL | Category |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **InTheCrack** | `AdultSite/` | `:3000` | `ITC` | `inthecrack.localhost` • `http://localhost:3000` | Erotic Solos & Duos |
| **DigitalDesire** | `DigitalDesire/` | `:3001` | `DD` | `digitaldesire.localhost` • `http://localhost:3001` | Haute Couture & Glamour |
| **MetArt & MetArtX** | `MetArtArchive/` | `:3002` | `MET` | `metart.localhost` • `http://localhost:3002` | Fine-Art Atelier |
| **TwistysArchive** | `TwistysArchive/` | `:3003` | `TW` | `twistys.localhost` • `http://localhost:3003` | Pop Glamour & TOTM |
| **GiveMePink** | `GiveMePink/` | `:3004` | `GMP` | `givemepink.localhost` • `http://localhost:3004` | Sensual Sapphic Romance |
| **Girlsway Vault** | `Girlsway/` | `:3005` | `GW` | `girlsway.localhost` • `http://localhost:3005` | Narrative Sapphic Cinema |
| **CinemaVault** | `CinemaVault/` | `:3006` | `CV` | `cinemavault.localhost` • `http://localhost:3006` | Feature Film Cinema |
| **WeLiveTogether** | `WeLiveTogether/` | `:3007` | `WLT` | `welivetogether.localhost` • `http://localhost:3007` | Loft Roommates Reality |
| **Penthouse Gold** | `PenthouseArchive/` | `:3010` | `PH` | `penthouse.localhost` • `http://localhost:3010` | Golden-Age Magazine |

---

## 🖥️ Desktop Apps & Local Installers (Tauri v2)

Build self-contained **NSIS (`.exe` setup)**, **MSI (`.msi`)**, and **Debian (`.deb`)** installers bundling `node.exe` + studio server/client assets (no pre-installed Node.js required on target PCs):

- **Interactive Windows Builder:** Double-click `build_installers.bat` or run:
  ```bash
  npm run desktop:installers
  ```
- **CLI Builder:**
  ```bash
  npm run desktop:build -- --studio hub    # Unified StudioSites Cinema Hub
  npm run desktop:build -- --studio itc    # Single Studio App
  npm run desktop:build -- --all           # Unified Hub + all 9 Studios
  ```
- **Native Tray Controller & Shortcuts (Zero VBScript):**
  - `npm run desktop` — Launches native compiled WinExe tray agent (`desktop/StudioSitesTray.exe`).
  - `npm run shortcuts` — Places `StudioSites Cinema.lnk` and `StudioSites Tray Manager.lnk` on the Windows Desktop.

---

## ⚙️ Key Platform Capabilities

- **First-Run Basic Configuration Wizard:** Fresh installs present an interactive setup modal to choose your **Media Library Folder** (with live path validation), **Enable/Disable Demo Showcase Data**, **Visual Theme**, **Metric/Imperial Units**, **Permalink Structure**, and **Auto-Watch / Sync** toggles.
- **Docker vs. Desktop Licensing Separation:**
  - **Docker (`DOCKER.md`):** 100% unlocked by default with zero activation prompts (`/.dockerenv` / `DOCKER_CONTAINER`).
  - **Desktop Apps:** Enforces **Option B Showcase Mode** per studio (free homepage, catalog, and search browsing; clicking a release card or performer profile prompts for a per-vault or universal `ALL-VIP-...` serial key).
- **AI Vision Studio GUI (`/admin#ai`):** Interactive Ollama / local LLM workstation with 4-tier model discovery, studio aesthetic persona presets, keyframe inspection, deterministic offline fallback, and SQLite persistence.
- **Parametric Silhouette & Anatomical Zone Studio:** Parametric body contour spline, Bust Size & Cup Visualizer, Duo Chemistry Matcher, **Tattoo & Piercing Anatomical Zone Map**, **Thigh Contour & Gap Visualizer**, and **Intimate Contour & Grooming Schematic**.
- **Universal Permalinks Engine:** HTML5 History API routing (`/scenes/111-performer`, `/performers/slug`) configurable in `/admin#prefs`, preserving query strings (`window.location.search`) across route dispatch and filter/reset helpers.
- **PWA Rollout & Offline Shell (All 9 Vaults):** Per-vault web app manifests (`short_name <= 12`, `any` and padded `maskable` icons, favicons, OG cards, `apple-touch-icon.png`), install UI, `/` Quick Search slash shortcut, and a lightweight offline shell service worker (`sw.js`) that never caches `/api/*`, `/stream/*`, or `/cache/*`.
- **World Map Explorer Themes (`AdultSite`) & Responsive Layouts (All 9 Vaults):** 6 vector map themes with toggleable graticule grid, `localStorage` persistence, `?theme=` URL override, and Left/Right keyboard controls, plus responsive breakpoints through compact phone (`<= 420px`), safe-area insets, `44px` touch targets, and iOS auto-zoom prevention.
- **Dual-Mode Archive Assistant (All 9 Vaults):** Slide-over drawer (<kbd>Ctrl+J</kbd> / <kbd>⌘J</kbd>, <kbd>Esc</kbd> to close) with an explicit **`Gemini AI` | `Offline Catalog`** toggle backed by 6 read-only catalog tools, starter prompts, clickable result cards, and per-vault `localStorage` history. `Offline Catalog` works with zero keys; `Gemini AI` is optional and server-only via `GEMINI_API_KEY` (see `.env.example`).
- **Exact Runtimes & Photo Sets Display Rule (All 9 Vaults):** Preserves exact per-clip `hh:mm:ss` / `mm:ss` video durations with disk caching and live batch hydration (`POST /api/catalog/exact-durations`). **Only the Photo Sets page** (`/sets?type=photo`) displays image counts; every other page (including the main page hero showcase and both home rows) displays video runtime.

---

## 🚀 Lifecycle & CI/CD Scripts

- `npm start` / `npm run dev`: Starts the primary `AdultSite` vault server on port `3000`.
- `npm run start:all` / `start_all.bat`: Concurrently launches all 9 studio vault servers on ports `3000`–`3010`.
- `npm stop` / `stop_all.bat`: Cross-platform shutdown across ports `3000`–`3010` (`SIGTERM` on POSIX, `taskkill` on Windows).
- `npm run status`: Checks live HTTP status and catalog counts across all 9 studio ports.
- `npm run audit`: Validates JS syntax, SQLite schema parity, and shared `node_modules` resolution.
- `GET /healthz`: Lightweight unauthenticated liveness/database health endpoint (used by Docker `HEALTHCHECK`).
- **GitLab CI/CD Release Pipeline (`.gitlab-ci.yml`):** Automatically runs `audit`, builds & pushes Docker images via Kaniko, cross-compiles all 10 `.deb` & Windows NSIS `.exe` installers on `v*` tags, uploads to Generic Package Registry, and publishes a GitLab Release.
