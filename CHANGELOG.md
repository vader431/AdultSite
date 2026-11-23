# Changelog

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
