# 🏴‍☠️ Cpt.Jack — Ecosystem Branding Guidelines (`BRANDING.md`)

A single, consistent branding reference for all `🏴‍☠️ Cpt.Jack` repositories, apps, ComfyUI node packs, frontends, data pipelines, and web services. Apply only the visual asset rules relevant to the project type (headless CLI and data pipelines skip icons and banners).

## 1. Canonical Identity & Log Prefix
* **Ecosystem Mark:** `🏴‍☠️ Cpt.Jack` (always keep the flag emoji, casing, and period exact; never translate in `i18n` bundles).
* **Structured Log Prefix:** `[🏴‍☠️ Cpt.Jack/{ShortName}]`
  * Example (App): `[🏴‍☠️ Cpt.Jack/LogParser]`
  * Example (Node Pack): `[🏴‍☠️ Cpt.Jack/Utils]`
  * Example (Frontend): `[🏴‍☠️ Cpt.Jack/UI-ForgeNeo]`
  * Example (Pipeline): `[🏴‍☠️ Cpt.Jack/CivitaiSync]`
  * Example (Web): `[🏴‍☠️ Cpt.Jack/Hub]`
  * Example (OS Spin): `[🏴‍☠️ Cpt.Jack/OS-Forge]`
* **ComfyUI Node Category (4-Level Mandatory):**
  `CATEGORY = "🏴‍☠️ Cpt.Jack/{Pack Type}/{Pack Name}/{Node Name}"`

## 2. Repository & Package Naming Hierarchy
Before locking a name, verify it is not trademarked or actively used on PyPI, npm, crates.io, GitHub, GitLab, or the ComfyUI Registry.
* **Desktop / CLI / TUI / Hybrid App:** `cptjack-{domain}-{app-name}`
* **ComfyUI Custom Node Pack:** `ComfyUI-CptJack-{PackName}`
* **ComfyUI Custom Frontend:** `cptjack-ui-{name}`
* **Data Pipeline / API Adapter:** `cptjack-data-{source-name}`
* **Web Site / Dashboard / Service:** `cptjack-web-{site-name}`
* **Custom Linux Distro / Spin:** `cptjack-os-{spin-name}`

## 3. Icons & Visual Assets (UI / Storefront Targets Only)
Never ship generic placeholder, stock, or default framework icons. Keep one clean vector master per project and export target formats via a script or build step.
* **Vector Master:** `docs/assets/icon.svg` (square `1:1`, clean silhouette readable down to `16x16` px).
* **Desktop Apps:**
  * Windows: `icon.ico` (multi-res `16`, `24`, `32`, `48`, `64`, `256`)
  * macOS: `icon.icns`
  * Linux: freedesktop PNG set (`16`–`512`) + scalable `.svg`
* **Web & PWA:**
  * `favicon.ico` + `favicon.svg`
  * `apple-touch-icon.png` (`180x180`)
  * Maskable PWA icons (`192x192` and `512x512`) wired in `manifest.webmanifest`
  * OpenGraph / Twitter preview card (`1200x630` PNG/WebP)
* **Pure CLI & Headless Data Pipelines:**
  * Skip icons, banners, and preview screenshots (`N/A`).

## 3.5 Tray Icons & Extra Assets (Where Needed)
Include only the assets that match the project's actual runtime—skip everything below for pure headless pipelines and minimal scripts.
* **System Tray / Menu Bar Icons (Background & Daemon Apps):** Provide monochrome template icons (`16x16` / `24x24` / SVG) for macOS menu bar and Linux/Windows system trays, plus clear badge states for Active / Paused / Error.
* **CLI / TUI Startup Banner (Optional):** Plain ASCII/Unicode banner with `🏴‍☠️ Cpt.Jack` only on interactive TTYs (`isatty()`). Automatically suppress when `--quiet`, `--output json`, `NO_COLOR`, or `TERM=dumb` is set.
* **Installer & Storefront Graphics (Packaged Desktop Apps):** Optional Windows MSI/NSIS header & sidebar bitmaps, macOS DMG background (`600x400` px with app -> Applications arrow), and Flathub/Snap storefront screenshots.
* **Empty-State & Error Graphics (UI Apps):** Minimal inline SVG marks matching the theme accent (no stock clipart) for empty galleries, offline server states, and 404/error screens.

## 4. ComfyUI Registry Icon & Banner Specs
For `ComfyUI-CptJack-*` packs, wire assets inside `[tool.comfy]` in `pyproject.toml` (never place `Tags` under `[tool.comfy]`):
* **Registry Icon:** `docs/assets/icon.png` (`512x512` px PNG, square, high contrast on dark/light backgrounds).
* **Registry Banner:** `docs/assets/banner.png` (`1280x640` px or `2:1` landscape ratio; keep title text centered with safe margins).
* **Workflow / Interface Previews:** Capture real, running screenshots from the actual interface (`GUI`, `HUD`, `Web`, or ComfyUI graph) in `docs/assets/preview-dark.png` and `docs/assets/preview-light.png` where both themes are supported. No mocked UI graphics.

## 5. Theme, Surface & Color Defaults
Graphical interfaces (Desktop, Web, ComfyUI Frontends, and optional `WEB_DIRECTORY` HUDs) follow either **Windows 11 Fluent Design** or **KDE Plasma 6 / Breeze** inspiration (subject to per-repo approval):
* **Theme Support:** Dark, Light, and System-follow modes (Dark is the recommended default for creative/ComfyUI tooling).
* **Surface Layering:** Mica/Acrylic translucency on capable surfaces with **automatic solid opaque fallbacks** when transparency effects are disabled, battery saver is active, or high-contrast mode is on.
* **Accessibility Floor:** WCAG 2.2 AA contrast (`4.5:1` body text, `3:1` UI components/large text). Never convey status solely by color (pair with icons or text labels).
* **Suggested Ecosystem Palette (Override per Project):**
  * **Background (Dark):** `#0F1419` (base), `#181F26` (card/panel)
  * **Background (Light):** `#F6F8FA` (base), `#FFFFFF` (card/panel)
  * **Primary Accent:** `#3B82F6` (clean steel blue) or project accent
  * **Status Colors:** `#22C55E` (OK), `#F59E0B` (Warn), `#EF4444` (Err)
  * **Text (Dark / Light):** `#E6EDF3` / `#1F2328`

## 6. Standard `README.md` Header Template
Every repository opens with a clean, consistent header matching this structure (remove the banner/screenshot line for headless repos):

```markdown
# 🏴‍☠️ Cpt.Jack — {Display Name}

![{Display Name} Banner](docs/assets/banner.png)

> **{One-sentence description of what it does and who it is for.}**

![Version](https://img.shields.io/badge/version-0.1.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Platform](https://img.shields.io/badge/platform-Linux%20%7C%20Windows-lightgrey)

* **Repo / Package:** `{cptjack-... or ComfyUI-CptJack-...}`
* **Category (ComfyUI only):** `🏴‍☠️ Cpt.Jack/{Pack Type}/{Pack Name}/{Node Name}`
* **Status:** Active / Beta / Experimental
```

## 7. Quick Branding Audit Checklist (This Repository: StudioSites Hub)
* [x] Log prefix uses `[🏴‍☠️ Cpt.Jack/Hub]` (`scripts/logger.js` + `AdultSite/server/app.js` lifecycle logs).
* [x] Canonical `🏴‍☠️ Cpt.Jack` strings remain untranslated (`manifest.webmanifest`, `README.md`, `BRANDING.md`).
* [x] Bespoke vector masters & exported assets exist: `docs/assets/icon.svg`, `docs/assets/icon.png` (`512x512`), `docs/assets/banner.svg`, `docs/assets/banner.png` (`1280x640`), `docs/assets/og-card.png` (`1200x630`), `docs/assets/tray-icon.svg`, and `scripts/export_brand_assets.js`.
* [x] Web & PWA assets wired on primary portal (`AdultSite/client/assets/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `og-card.png`, `manifest.webmanifest`).
* [x] Desktop platform exports present in `desktop-apps/src-tauri/icons/` (`.ico`, `.icns`, PNGs).
* [x] `README.md` opens with the standard header and status block.
* [ ] Repo/package rename to `cptjack-web-studiosites` — pending maintainer decision (currently `studio-sites-ecosystem` in `package.json`).
* [ ] Real running UI screenshots in `docs/assets/preview-dark.png` & `preview-light.png` — requires local desktop browser capture.
* [ ] ComfyUI `[tool.comfy]` Icon/Banner — `N/A` (not a ComfyUI custom node pack).
