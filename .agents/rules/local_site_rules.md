# Project Rules: StudioSites Multi-Vault Media Ecosystem

## 1. Project Overview & Multi-Studio Scope
- **Nature of Application:** Fully local, self-hosted multi-studio media portal ecosystem organizing, indexing, and streaming high-resolution photo sets and video releases across 9 dedicated studio vaults.
- **Local-First & Offline:** 100% of data, media assets, and operations must run locally. Zero external CDNs, tracking pixels, or third-party cloud leaks.
- **Port Allocation & Studio Mapping:**
  - `3000`: InTheCrack (`AdultSite`) — Vault Code: `ITC`
  - `3001`: DigitalDesire (`DigitalDesire`) — Vault Code: `DD`
  - `3002`: MetArt & MetArtX (`MetArtArchive`) — Vault Code: `MET`
  - `3003`: TwistysArchive (`TwistysArchive`) — Vault Code: `TW`
  - `3004`: GiveMePink (`GiveMePink`) — Vault Code: `GMP`
  - `3005`: Girlsway Cinema Vault (`Girlsway`) — Vault Code: `GW`
  - `3006`: CinemaVault (`CinemaVault`) — Vault Code: `CV`
  - `3007`: We Live Together (`WeLiveTogether`) — Vault Code: `WLT`
  - `3010`: Penthouse Gold (`PenthouseArchive`) — Vault Code: `PH`

---

## 2. Express Server & Route Ordering Invariants
- **CRITICAL ROUTE ORDER:** In all studio `server/app.js` files, Express matches route handlers sequentially:
  1. Middleware (`express.json()`, CORS, static assets).
  2. Core REST APIs (`/api/sets`, `/api/models`, `/api/config/*`, `/api/license/*`, `/api/upcoming/*`, `/api/system/storage`).
  3. Ecosystem Bridge (`/api/v1/*` & `ecosystem_bridge`).
  4. CMS Admin Portal (`app.get(['/admin', '/admin/'], ...)`).
  5. **Fallback Catch-All SPA Router (`app.use((req, res) => res.sendFile(...index.html))` MUST ALWAYS BE LAST** immediately before `server = app.listen(...)`.
  - *Invariant Violation Warning:* Any API or admin route defined after the fallback router is silently shadowed, returning `404 Not Found` or raw `index.html` to API callers.

---

## 3. Clean Permalinks & Routing Architecture
- **HTML5 History API Default:** All studios utilize `StudioRouter` (`client/js/router.js`) for clean, human-readable permalinks:
  - Releases / Scenes: `/scenes/%set_number%-%slug%` (or studio taxonomy base)
  - Performers: `/performers/%slug%`
  - Catalogs: `/scenes?type=video`
- **Transparent Upgrade:** Legacy `#` hash links (e.g. `/#/sets/amber-sym`) must automatically resolve and upgrade to canonical clean URLs via `history.replaceState` without full page reloads.
- **Query-String Preservation Invariant:** Whenever `window.location.hash` is empty (History Mode), route handlers, view-mode helpers, and filter/reset URL builders (`handleRoute()`, `getActiveRouteMediaType()`, `getSetFilterUrl()`, `resetSetFilters()`) MUST read `window.location.pathname + (window.location.search || '')` so query parameters like `?type=photo` or `?search=...` are never silently dropped.
- **Photo Sets Display Rule & Filter State:** Only the Photo Sets page (`/sets?type=photo`) displays image counts (`📷 N` / `N photos`); every other page (including the main page hero showcase and both home rows) displays exact video runtime. Keep `window.state = state;` exposed for `filter_drawer.js` and reset `state.setTypeFilter = null;` on route changes.
- **PWA Service Worker Cache Boundary:** Per-vault `client/sw.js` uses network-first for HTML navigations and stale-while-revalidate for static shell assets, and MUST exclude `/api/*`, `/stream/*`, and `/cache/*`.
- **Archive Assistant Secret Handling:** `Offline Catalog` mode runs locally with zero keys; optional `Gemini AI` mode reads `GEMINI_API_KEY` exclusively server-side (`process.env`) and must never expose keys in client code or UI.
- **WordPress-Style Customization:** All URL structures and taxonomy bases (`scenes`, `films`, `performers`, `stars`, `pets`) must remain customizable at runtime via Admin Preferences (`/admin?tab=prefs`).

---

## 4. Offline Cryptographic Licensing Standards
- **Standalone Offline Security:** Unified with `StudioLicensing` (`C:\Users\User\Desktop\StudioLicensing`).
- **Encoding Invariant:** Serial key generation and verification MUST strictly use the 32-character Crockford Base32 alphabet:
  ```javascript
  const BASE32_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  ```
  *(Never omit '0' or start with '1'; 31-character alphabets cause 5-bit values of 31 to evaluate to `undefined`).*
- **HMAC Verification:** License keys format `VAULT-TIER-PAYLOAD-CHECKSUM` verified against SHA-256 HMAC of payload and recipient name. Master dev bypass keys supported for local test environments.

---

## 5. Docker Multi-Container Independence
- **Service Isolation:** Every studio vault container runs independently (`docker compose up/stop <studio>`).
- **Dynamic Resolver:** Nginx gateway (`docker/nginx/conf.d/studios.conf`) MUST use dynamic Docker DNS resolution (`resolver 127.0.0.11 valid=10s ipv6=off;`) with variable proxy passes so Nginx starts and functions even if studio containers are stopped.
- **Graceful Error Screens:** Stopped containers render `docker/nginx/html/offline.html` rather than raw browser errors.

---

## 6. Git Version Control & Deployment Invariants
- **Dual Remote Parity:** Always push all commits to both remote repositories on `main`:
  ```bash
  git push origin main
  git push gitlab main
  ```
- **Syntax & Eco Audit:** Before committing ecosystem changes, run `node scripts/audit_all.js` to ensure 0 syntax errors across all 9 studios.

---

## 7. Native Desktop App & System Tray Controller Invariants
- **Silent Background Execution & Zero-VBScript Invariant:** Windows background services and tray controllers MUST be invoked via native compiled WinExe binaries (e.g. `desktop/StudioSitesTray.exe` compiled via `csc.exe /target:winexe`) or direct native GUI app targets (e.g. `msedge.exe --app="..."`). Never rely on legacy VBScript (`wscript.exe`), which is deprecated by Microsoft and phased out of Windows 11. Native WinExe binaries ensure the OS kernel never allocates a console window, providing 0.00ms flash with future-proof longevity.
- **Standalone Borderless Cinema App Mode:** Desktop mode must launch using Microsoft Edge or Chromium with `--app="http://localhost:<PORT>"` and `--start-maximized`. This strips browser chrome (tabs, URL bar, extensions) for a distraction-free native desktop media player experience.
- **Native System Tray Architecture:** The tray manager (`desktop/tray_agent.ps1`) uses native Windows Forms (`System.Windows.Forms.NotifyIcon`) to monitor ports `3000-3010` and `3099`, avoiding heavyweight multi-hundred-megabyte Electron dependencies.
