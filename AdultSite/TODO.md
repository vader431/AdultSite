# Studio Archive Ecosystem — Master Roadmap & Directory

Central index and directory connecting dedicated roadmap and TODO documents for each studio vault and system in the local media gallery ecosystem.

---

## 🏛️ Studio Vaults & Roadmap Index

| Studio Vault | Port & URL | Dedicated Roadmap File | Status | Primary Focus |
| :--- | :--- | :--- | :---: | :--- |
| **InTheCrack** | `3000`<br>`inthecrack.localhost` | [TODO_INTHETRACK.md](file:///c:/Users/User/Desktop/AdultSite/TODO_INTHETRACK.md) | 🟢 Active | 4K Cinema, Collections #1–7 (incl. Lesbian Duo), Parametric Silhouette & Bust Visualizer, Studio Ratings, Macro Loupe |
| **DigitalDesire** | `3001`<br>`digitaldesire.localhost` | [TODO_DIGITALDESIRE.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_DIGITALDESIRE.md) | 🟢 Active | Digital Noir Editorial, Two-Page Magazine Reader, Era Timeline, 6-Col Grid |
| **MetArt & MetArtX** | `3002`<br>`metart.localhost` | [TODO_METART.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_METART.md) | 🟢 Active | Dual-Brand Fine-Art Atelier, Museum UI, Photographer Directory, EXIF Specs |
| **Twistys** | `3003`<br>`twistys.localhost` | [TODO_TWISTYS.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_TWISTYS.md) | 🟢 Active | Pop Glamour, Treat of the Month Calendar, Hall of Fame, Tier-List Builder |
| **GiveMePink** | `3004`<br>`givemepink.localhost` | [TODO_GIVEMEPINK.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_GIVEMEPINK.md) | 🟢 Active | Neon Noir Solo Cinema, 5-Point Hover Scrubber, Granular Anatomical Taxonomy |
| **Girlsway** | `3005`<br>`girlsway.localhost` | [TODO_GIRLSWAY.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_GIRLSWAY.md) | 🟢 Active | Twilight Mauve Romance, Chemistry Matrix, Episodic Mini-Series Explorer |
| **CinemaVault** | `3006`<br>`cinemavault.localhost` | [TODO_CINEMAVAULT.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_CINEMAVAULT.md) | 🟢 Active | Feature Films, 3D Box-Art Flip, Relational Chapter Engine, Storyboard Sprites |
| **WeLiveTogether** | `3007`<br>`welivetogether.localhost` | [TODO_WELIVETOGETHER.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_WELIVETOGETHER.md) | 🟢 Active | Miami Reality Loft, 1080p Cinema, Floorplan Navigation, Chemistry Matrix |
| **Penthouse Gold** | `3010`<br>`penthouse.localhost` | [TODO_PENTHOUSE.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_PENTHOUSE.md) | 🟢 Active | Editorial Pictorials, Double-Page Spreads, Pet of the Year/Month Archive |
| **Studio Portal Hub** | `80 / 443`<br>`localhost` | [TODO_STUDIOPORTAL.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_STUDIOPORTAL.md) | 🟢 Active | Multi-Container Docker Stack, Launchpad Dashboard, Universal Scrubber |

### 🌟 Dedicated Single-Performer Portals (Planned)

| Performer Portal | Port & URL | Dedicated Roadmap File | Status | Primary Focus |
| :--- | :--- | :--- | :---: | :--- |
| **Jenna Sativa** | `3020`<br>`jennasativa.localhost`<br>`/performers/jennasativa/` | [TODO_SINGLE_PERFORMER_SITES.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_SINGLE_PERFORMER_SITES.md) | 🟢 Active | Cross-Studio Flagship (17 releases across 4 vaults: InTheCrack, WLT, Girlsway, DD) |
| **Anita Pearl** | `3021`<br>`anitapearl.localhost` | [TODO_SINGLE_PERFORMER_SITES.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_SINGLE_PERFORMER_SITES.md) | 📋 Planned | Deep 43-Set Chronological Archive, Treat of the Year/Month Showcase, High-Speed Contact Sheets |
| **Eva Lovia** | `3022`<br>`evalovia.localhost` | [TODO_SINGLE_PERFORMER_SITES.md](file:///c:/Users/User/Desktop/AdultSite/docs/roadmaps/TODO_SINGLE_PERFORMER_SITES.md) | 📋 Planned | Glamour & Cinema Showcase (21 releases across Twistys, WLT, DD), Two-Page Magazine Reader |

---

## 🧭 Cross-Studio Shared Milestones

### Completed Cross-Studio Standards
- [x] **Full-Screen Studio CMS & Admin Panel Workspace (`#/admin/*`, `client/js/admin_shell.js`, `client/css/admin.css`)**:
  - Replaces the legacy 1,600-line popup Settings Modal with a full-viewport, responsive glassmorphic Studio CMS.
  - Multi-module sidebar navigation with deep sub-routing:
    - `#/admin` — Dashboard, KPIs (Sets, Gaps, Performers, Stills, Runtime), system resource telemetry, and real-time worker logs.
    - `#/admin/sets` — Release & Catalog CMS data-grid with live query filters, bulk multi-select, and slide-out release editor drawer.
    - `#/admin/performers` — Talent Roster Studio with biometric specs (Bust/Waist/Hips), portraits, and slide-out performer editor drawer.
    - `#/admin/storage` — Media mount directories, scanner controls, and safe SQLite database backup/recreation utility.
    - `#/admin/scrapers` — Studio zero-key official metadata sync (Shoot dates, Covers, Specs, Synopses) and StashDB GraphQL configuration.
    - `#/admin/ai-studio` — Ollama local LLM auto-discovery, Tier 1–4 editorial studio presets, and multimodal vision keyframe inspection.
    - `#/admin/taxonomy` — Granular anatomical taxonomy, acts, attire, and tag merging.
    - `#/admin/settings` — Color themes (Nexora, Gold, Light, Ruby, Cyber, Emerald), VIP backdrop preferences, and 18+ gate policy.
    - `#/admin/health` — Complete 2,086 official catalog coverage benchmark and gap analysis.
    - `#/admin/api` — REST API v1 key generator and interactive endpoints runner.
  - Top utility dock quick-launcher `⚡ CMS Admin` and global keyboard shortcut <kbd>Shift</kbd>+<kbd>A</kbd>.
- [x] **Universal Collision-Free Lifecycle & Desktop Shortcuts**: Complete suite of start/stop batch scripts (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`, `scripts/create_shortcuts.js`) and `.lnk` desktop shortcuts standardized across all 9 studio vaults.
- [x] **Universal 5-Point Hover Video Scrubber**: Standardized 5-frame WebP keyframe caching pipeline (`/cache/thumbs/sets/<slug>/scrub_%d.webp`) and interactive card scrubber UI across all video-capable sister studios.
- [x] **Universal Multi-Studio Metadata & Authentic Date Engine**: Unified provider cascade (Direct API → StashDB GraphQL → Local EXIF/Container creation date) eliminating scan-day fallback dates across all vaults.
- [x] **Multi-Container Docker Orchestration (`docker-compose.master.yml`)**: Unified reverse proxy gateway with RFC 6761 `*.localhost` virtual host routing for all 9 studios.
- [x] **Clean Database Recreation Pipeline**: One-click purge & deep re-index utility across active SQLite instances (`POST /api/database/recreate`).
- [x] **Unified 4-Tab Settings Modal & Configuration Architecture Across All 9 Vaults (`#settingsModal` / `GET|POST /api/config`)**:
  - **Status**: Complete across all 9 Studio Vaults (✅ InTheCrack, ✅ DigitalDesire, ✅ Twistys, ✅ Girlsway, ✅ CinemaVault, ✅ WeLiveTogether, ✅ PenthouseArchive, ✅ MetArt, ✅ GiveMePink).
  - Standardized the comprehensive 4-tab Settings Modal:
    1. **📁 Storage Paths & Database**: Multi-path local/NAS directory mounting (`config.json`), live path existence verification, one-click incremental/deep scanner trigger with live worker queue progress (`GET /api/scan/status`), and 1-click **Recreate Clean Database** (`POST /api/database/recreate`).
    2. **🌐 Official Metadata & Dates**: Studio-specific zero-key official API sync controls (release dates, official covers, performer physical biometrics, studio ratings, editorial synopses), StashDB GraphQL API key & connection tester, and offline EXIF/container timestamp fallback toggle.
    3. **🎨 Display Preferences**: Multi-theme palette switcher, configurable date format selector (`MM-DD-YYYY`, `YYYY-MM-DD`, `MMM D, YYYY`, etc.), **Show Missing Sets (Gap Analysis)** toggle, **Zero-Crop Hero Banner & VIP Performer Backdrop** mode selectors (`Showcase`/`Classic`, `Mosaic`/`Full Fit`/`Focal Y%`), and **Parametric Silhouette Spline Generator & Bust Size Visualizer** settings card (`#silhouetteSettingsCard`).
    4. **🤖 AI & Performance Preferences**: Hardware execution provider selector (`Auto`, `DirectML`, `CUDA`, `CPU`), GPU vs CPU ONNX benchmark runner, WD14 vision confidence threshold slider, Ollama / Local OpenAI LLM model selector (with Tier 1-4 supported model presets), and 1-click batch Performer Face Enrollment.
- [x] **Interactive Models Measurements Silhouette & Bust Size Visualizer** (✅ Implemented across all 9 studio sites — `client/js/silhouette.js` & `client/css/silhouette.css`):
  - Full engineering and mathematical blueprint in [models_measurements_silhouette_visualizer_plan.md](file:///C:/Users/User/.gemini/antigravity/brain/d64f0d7d-99f2-414d-8cdd-e818f1f952d4/models_measurements_silhouette_visualizer_plan.md).
  - **Parametric Anthropometric Spline Engine**: Dynamic SVG cubic Bézier body curves calculated from normalized physical measurements (height, weight, bust band/cup, natural vs enhanced, waist, hips).
  - **Bust Size & Cup Projection Visualizer**: Multi-cup lateral projection spectrum (`A`–`F`), laser apex caliper (`+cm / +in`), estimated anatomical volume (`~cc / side`) & vault cup distribution chart, and live interactive Cup & Slope Simulator pills.
  - **Dual-View Projections**: Frontal hourglass silhouette and lateral profile projection modeling natural teardrop slope vs enhanced upper-pole fullness.
  - **Side-by-Side Duo Co-Star Proportions ("Chemistry Matcher")**: Calibrated floor baseline & concentric contour overlay rendering for co-stars comparing absolute height differentials ($\Delta h$), WHR harmony, and silhouette contrast.
- [x] **Universal 18+ Adult Age-Verification Gate Modal with Persistent Expiration Storage (`client/js/age_gate.js` & `#ageGateModal`)**:
  - **Status**: Standardized & Deployed Across All 9 Studio Vaults & StudioGateway Hub (✅ InTheCrack, ✅ DigitalDesire, ✅ MetArt, ✅ Twistys, ✅ GiveMePink, ✅ Girlsway, ✅ CinemaVault, ✅ WeLiveTogether, ✅ PenthouseArchive, ✅ StudioGateway).
  - **Dynamic Site & Theme-Adaptive Styling**: Modal styling dynamically inherits and adapts to the host site's branding, color palettes (Nexora violet, Atelier gold, Theatrical gold, Velvet romance mauve, Miami cyan, Neon pink, Couture magenta, Penthouse heritage gold), typography, and active theme classes (with live MutationObserver syncing when switching themes in Settings).
  - **Aesthetic Glassmorphism Gating Overlay**: High-impact, dark luxury modal backdrop (`backdrop-filter: blur(32px)`, `rgba(12, 13, 18, 0.94)`) preventing background page interaction, disabling document scrolling, trapping keyboard focus (<kbd>Tab</kbd>, <kbd>Enter</kbd>), and shielding explicit media thumbnails/posters prior to positive consent.
  - **Dual-Action Compliance Controls**:
    - **Affirmative Entry**: Primary action `[ I AM 18 OR OLDER — ENTER ARCHIVE ]` confirming majority age and consent to view adult content.
    - **Safe Exit Redirect**: Secondary action `[ EXIT / LEAVE ARCHIVE ]` immediately redirecting window location to a safe neutral search destination (`https://www.google.com`).
    - **Optional Age Verification Picker**: Configurable Date-of-Birth / Year-of-Birth picker mode for jurisdictions or preferences requiring explicit age verification.
  - **Persistent Expiration Storage Architecture (`localStorage` + Fallback Cookie)**:
    - Serialized verification payload stored under key `studio_age_verified`: `{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "InTheCrack" }`.
    - Configurable Expiration TTL (Default 30 Days; selectable options for *Session-Only*, *24 Hours*, *7 Days*, *30 Days*, *90 Days*, or *Permanent / Device Remembered*).
    - Proactive expiration check on application boot: compares `Date.now() > record.expiresAt`; automatically wipes expired consent and re-activates the modal gate.
  - **Zero-Flicker Instant Blocking Pipeline**: Synchronous inline head-script check executed prior to first DOM paint to prevent momentary flash of adult thumbnails or video clips during initial page load.
  - **Settings Modal Integration (Display & Vault Preferences Tab)**:
    - Master toggle to enable/disable the Age-Verification Gate (for private offline single-user vaults vs shared LAN environments).
    - Expiration duration selector dropdown to adjust consent TTL.
    - 1-Click `Reset Verification Status` button to instantly revoke stored consent and test/preview the gate modal.

- [x] **Universal Performer Talent CV, Comp Card, Studio ID Card & Hall of Fame Certificate Studio (`client/js/cv_generator.js`, `client/css/cv_generator.css`)**:
  - **Status**: Standardized & Deployed Across All 9 Studio Vaults (✅ InTheCrack, ✅ DigitalDesire, ✅ Twistys, ✅ Girlsway, ✅ CinemaVault, ✅ WeLiveTogether, ✅ PenthouseArchive, ✅ MetArt, ✅ GiveMePink).
  - **Integrated Profile Picture & Portrait Engine**: Clean single-portrait comp card frame (duplicate header mini-avatar removed) with click-to-swap action, local photo file upload (`FileReader` data URL), and 4-slot editorial lookbook strip (Debut, Signature 4K, Scenic Feature, and Latest Release).
  - **6 Presentation Presets & Luxury Styling**:
    1. 🌟 *Agency Comp Card* (dark luxury glassmorphism with vitals & KPIs).
    2. 🎬 *Executive Filmography* (specs, runtimes, camera resolutions, co-stars).
    3. 📄 *Classic Print* (high-contrast editorial layout).
    4. 🪪 *Studio VIP ID Card & Work Pass* (`openPerformerIdCardModal` / `downloadIdCardPng`): Vertical Lanyard Pass & Horizontal CR80 Work Badge, 4 security color themes (`cyan`, `gold`, `ruby`, `emerald`), holographic foil seal, biometric grid, KPI micro-bar, SVG QR verification matrix, Code-128 barcode, cursive signature, and reverse-side stage clearance matrix.
    5. 🏆 *Top 5 Featured Stars — Hall of Fame Award Certificate* (`openPerformerCertificateModal` / `downloadCertificatePng`): 1-click Top 5 Featured Stars sidebar switcher, rank-aware honorific titles (`#1 Supreme Icon` through `#5 Premier Inductee`), Landscape Diploma & Portrait Plaque layouts, 4 ornamental finishes (`gold`, `platinum`, `ruby`, `parchment`), corner filigree, medallion portrait, 5-pillar career metrics, 3-still career triptych, and embossed 24K gold foil seal.
    6. 📰 *Luxury Editorial Magazine Cover & 2-Page Spread Generator* (`openPerformerMagazineModal` / `downloadMagazinePng`): Auto-detected studio publication masthead across all 9 vaults (*IN THE CRACK*, *PENTHOUSE*, *METART*, *DIGITAL DESIRE*, *TWISTYS*, *GIRLSWAY*, *GIVE ME PINK*, *WE LIVE TOGETHER*, *CINEMA VAULT*), 3 layout modes (*Haute Editorial Cover*, *Collector's Framed Monograph*, and *2-Page Cover + Inside Feature Spread*), 4 foil palettes (`gold`, `ruby`, `platinum`, `noir`), 1-click Cover Artwork Cycler (`🔄 Next Cover Art`), vertical framing focus (`Top`, `Center`, `Lower`), live-editable headlines/story teasers, retail UPC barcode, and 2x Hi-DPI PNG export (`1200×1650`).
  - **Multi-Format Export & Single-Page Print Engine**: 🖨️ Overhauled `@media print` with `body > *:not(#cvModalBackdrop) { display: none !important; }` so CV, ID Card, and Certificate print cleanly on a single A4/Letter page without blank leading pages, plus 2x Hi-DPI PNG export (`downloadIdCardPng`, `downloadCertificatePng`), 📋 Copy Markdown dossier, and 💾 Standardized talent JSON export (`[slug]-talent-cv.json`).
  - **Universal Multi-Studio Adapter**: Self-adapting data fetcher across models, roommates, pets, cast members, and artistes with direct `📄 CV`, `🪪 Studio ID Card`, and `🏆 Award Certificate` buttons on Performer Profiles and Top 5 Featured Stars pages across all 9 vaults.

### Active Cross-Studio Initiatives
- [ ] **Standalone Windows Desktop Packaging & Cryptographic Licensing System**:
  - [x] **Private Licensing Center Web App (`C:\Users\User\Desktop\StudioLicensing`)**:
    - [x] Complete out-of-tree isolation preventing accidental packaging or Git commits of private signing keys.
    - [x] Cryptographic keypair generation and core signing engine (`keygen_core.js`).
    - [x] Web App Server on port `3099` (`server.js`) with zero external npm dependencies (native `node:crypto`, `node:http`, `node:fs`, `node:path`).
    - [x] Dark luxury Glassmorphic Web App UI (`public/index.html`, `public/style.css`, `public/app.js`):
      - Multi-Vault selector: All 9 Primary Studios (`ITC`, `DD`, `MET`, `TW`, `GMP`, `GW`, `CV`, `WLT`, `PH`), All 20 Single-Performer Portals (`JSAT`, `APEA`, `ELOV`, `AMAC`, `MMAL`, `ALOP`, `SJEN`, `KKRO`, `NSTA`, `JSTE`, `JJAY`, `CHOP`, `LBEL`, `TPAT`, `MAZU`, `ATEX`, `ACHE`, `ZAFI`, `ADAR`, `JCOV`), or `ALL` All-Access Pass.
      - Tier selector: `VIP` (Lifetime), `STD` (Standard), `TRL` (30-Day Trial), and `DEV` (Developer).
      - Recipient name / licensee note tracking.
      - 1-Click Key Generator and Clipboard Copy (`[ 📋 Copy Key ]`).
      - Live Key Verification & Diagnostic Sandbox tab (test keys in real time).
      - Searchable JSON Key Ledger (`ledger/keys_ledger.json`) with live revocation toggle and JSON/CSV export.
    - [x] 1-Click launcher batch script `Start_Keygen_Studio.bat` that boots server and opens `http://localhost:3099`.
  - [x] **Dual-Mode Client Activation Gate (`server/license.js` & `#activationModal`)**:
    - [x] **Dev Mode**: Instant bypass using master passphrase (`DEV-TEST-2026`) for rapid local testing without generating keys.
    - [x] **Product Key Mode**: Offline signature verification of `ITC-VIP-XXXX-YYYY-ZZZZ-WWWW` keys against embedded public key / verification engine with zero internet requirement.
    - [x] **Backend Activation API**: `GET /api/license/status`, `POST /api/license/activate`, `POST /api/license/deactivate`.
    - [x] **Luxury Glassmorphic Activation Gate Modal**: Blocks unactivated vaults on boot, displays license status, active tier, and licensee badge.
    - [x] **Settings Integration**: Dedicated License Management Card in Settings Modal (*Display & Vault Preferences* tab) with live tier badge and license info.
    - [x] **Persistent Storage**: License token securely persisted in SQLite settings and local storage.
  - [x] **Standalone Desktop Packaging (.exe / NSIS Installer)**:
    - [x] Lightweight Tauri v2 WebView2 packaging (~2.54 MB NSIS installer, <25 MB RAM idle) via `StudioPortalDesktop`.
    - [x] Compiled `StudioVault_1.0.0_x64-setup.exe` in `src-tauri/target/release/bundle/nsis/`.
    - [x] Integrated client-side cryptographic offline Activation Gate with dual-mode support (`DEV-TEST-2026` + `ALL-VIP-...` serial keys).
- [ ] **Cross-Studio Unified Master Performer CV in StudioGateway & Single-Performer Portals**:
  - **Unified Multi-Studio Talent Resume**: Aggregate an artist's career across all 9 primary studio archives (`InTheCrack`, `DigitalDesire`, `Twistys`, `MetArt`, `Girlsway`, `WeLiveTogether`, `PenthouseArchive`, `CinemaVault`, `GiveMePink`) into a single master talent resume.
  - **Cross-Vault KPI Breakdown**: Combined production totals, cumulative 4K UHD video runtime (in hours & minutes), lifetime high-definition photos captured, career debut studio, and all-network awards history.
  - **Multi-Studio Lookbook Comp Card**: Curate signature 4K stills and covers spanning multiple distinct studios into an overarching career lookbook.
  - **Federated Co-Star Network**: Graph of collaborators across all studios with chemistry ratings and cross-studio duo statistics.
- [ ] **Universal Multi-Drive Storage Health & Capacity Meter Dashboard with Studio Quality Mode Switcher (`server/storage.js`, `GET /api/system/storage`, & `#storageHealthCard`)**:
  - **Standardized Multi-Volume Telemetry Engine**: Port the storage telemetry engine (`server/storage.js`) and capacity meter card (`#storageHealthCard`) proven in InTheCrack across all sister studio archives (Twistys, MetArt, WeLiveTogether, Girlsway, DigitalDesire, CinemaVault, PenthouseArchive, GiveMePink).
  - **Studio-Specific Historical Resolution Era Modeling**: Model each studio's authentic historical resolution transitions from Classic SD/720p → 1080p Full HD debut → 4K Ultra HD debut.
  - **Interactive Quality Mode Switcher (🌟 Master 4K vs 📺 1080p Standardized Collection)**:
    - **Twistys**: 🌟 Master 4K (~14.2 TB) vs 📺 1080p Collection (~7.6 TB, saves ~6.6 TB / 46%).
    - **MetArt Network**: 🌟 Master 4K (~9.8 TB) vs 📺 1080p Collection (~4.2 TB, saves ~5.6 TB / 57%).
    - **WeLiveTogether**: 🌟 Master 4K (~18.5 TB) vs 📺 1080p Collection (~8.9 TB, saves ~9.6 TB / 52%).
    - **Girlsway**: 🌟 Master 4K (~5.2 TB) vs 📺 1080p Collection (~2.4 TB, saves ~2.8 TB / 54%).
    - **DigitalDesire**: 🌟 Master 4K (~7.85 TB) vs 📺 1080p Collection (~3.25 TB, saves ~4.60 TB / 58.6% across 1,345 releases).
  - **Dual KPI & Storage Allocation**: Live Total Local Library Size vs Total Official Released Studio Catalog Size KPI, percentage vault coverage badge, volume allocation progress bars, high-water allocation alerts (>82%), and 1-click Windows volume fast-mount shortcuts.

- [x] **Official Zero-Key Studio API Providers (`server/providers/`)**:
  - **InTheCrack (`api.inthecrack.com`)**: ✅ Catalog Ingested & Verified (`200 OK` Open JSON — `/Collection`, `/Model`, `/Region`, `/Home/coming_soon`, plus 1400w master covers, 10-column contact sheets, 15 public sample photos, and scene chapter breakdowns).
  - **MetArt & MetArtX (`api.metart.com` & `api.metartx.com`)**: ✅ Verified Live (`200 OK` Open JSON `/api/galleries` & `/api/movies` — 4,584+ models, photographer credits, UUIDs, release dates, tags, and cover assets).
  - **Twistys (`site-api.project1service.com`)**: ✅ Verified Live (`200 OK` JSON via auto-negotiated guest `instance_token` JWT cookie → `/v2/releases` & `/v1/actors` for release dates, scene descriptions, official covers, and TOTM/TOTY awards).
  - **We Live Together (`site-api.project1service.com`)**: ✅ Verified Live (`200 OK` JSON via auto-negotiated guest `instance_token` JWT cookie with brand `realitykings` → `/v2/releases` for loft scenes, shoot dates, roommate cast lists, and poster images).
  - **Girlsway & CinemaVault (`TSMKFA364Q-dsn.algolia.net`)**: ✅ Verified Live (`200 OK` JSON via auto-extracted Algolia key from `window.env` — 70,622 releases across `all_scenes_latest_desc`, `all_actors`, and `all_photosets` with 1080p covers and director credits).
  - **Penthouse Gold (`penthouse.com/wp-json/wp/v2/pets`)**: ✅ Verified Live (`200 OK` Open WordPress REST API — 348KB payload with complete Pet of the Month/Year archive, high-res pictorial stills, publication dates, and model biographies).
  - **GiveMePink (`givemepink.com` & `media2.sapphix.com`)**: ✅ Verified Live (`200 OK` Sapphix SSR catalog scraper & CDN — exact heart ratings `4.75`, video durations, hover cover stills, and model filmographies).
  - **DigitalDesire (`digitaldesire.com`)**: ✅ Verified Live (`200 OK` Public SSR fashion catalog — dedicated model portfolios `/{model}.php`, chronological updates, and pictorial cover plates).
- [ ] **Cross-Studio Performer Face Vector Matching**: Shared 512-dimensional ArcFace vector index linking performer identities and aliases across studios.
- [ ] **Universal Studio Quick-Switcher Bar**: Persistent top navigation component to jump between all 9 vaults with live latency/ping indicators.
- [ ] **Unified Media Center Keyboard Protocol**: Universal hotkey standard across all web apps (<kbd>/</kbd>, <kbd>G</kbd> navigation chords, <kbd>Space</kbd>/<kbd>K</kbd>, <kbd>←</kbd>/<kbd>→</kbd>).
- [ ] **Universal Multi-Facet Advanced Filtering & Discovery Systems**:
  - Full engineering blueprint in [advanced_filtering_systems_plan.md](file:///C:/Users/User/.gemini/antigravity/brain/d64f0d7d-99f2-414d-8cdd-e818f1f952d4/advanced_filtering_systems_plan.md).
  - **Dynamic Compound Query Builder**: SQL CTE and parameterized multi-condition builder supporting multi-dimensional filtering across rating ranges, performer age-at-shoot, cast composition (Solo vs Duo), filming destinations, resolution, and AI tags.
  - **Dynamic Facet Counting (`GET /api/facets`)**: Live counts for each available filter option based on current active criteria to prevent dead-end zero-match states.
  - **URL-Synchronized Bookmarkable State**: Bi-directional serialization of full filter state into URL hash queries (`#/sets?min_rating=9.4&cast=duo...`) with browser back/forward history support.
  - **Active Filter Chips & Instant Dismissal**: Floating horizontal chip bar with individual `[ Tag: Value × ]` removal and 1-click `Clear All` reset.
  - **Smart Collections / Saved Filter Presets**: Named filter presets saved to `localStorage` and SQLite `user_presets` table for 1-click recall.
  - **StudioGateway Cross-Studio Federated Search Hub**: Asynchronous fan-out search dispatcher querying all 9 studio APIs concurrently and aggregating unified result cards.
- [x] **Standardized Supported Local LLM & Multimodal Vision Models Matrix (Ollama / Local OpenAI Endpoint)**:
  - **Tier 1 (Ultra-Fast Lightweight Editorial & Summary Chips — 1B to 4B Parameters)**:
    - `llama3.2:3b` / `llama3.2:1b`: Primary low-latency models (<2.2 GB VRAM, 80+ tok/s real-time generation on CPU/DirectML/CUDA for gallery card synopses, quick tags, and instant query parsing).
    - `qwen2.5:3b` / `qwen2.5:1.5b`: High-density edge multilingual models for international performer alias resolution and foreign title translation.
    - `phi3.5:3.8b`: Compact high-reasoning instruction model with strict JSON formatting compliance for metadata synthesis in memory-constrained environments.
  - **Tier 2 (Flagship Editorial Prose, Deep Biographies & Reasoning — 7B to 14B Parameters)**:
    - `llama3.1:8b-instruct`: Flagship workhorse for deep performer biographies, career retrospectives, co-star chemistry commentary, and awards contextualization.
    - `qwen3.5:9b`: Next-generation native multimodal & multilingual reasoning workhorse with 262k context for deep career filmography analysis and European muse retrospectives.
    - `phi4:14b`: Advanced synthetic-data reasoning model (14B) delivering elevated editorial prose, classical atelier critiques, and deep narrative retrospectives.
    - `mistral:7b-instruct` / `mistral-nemo:12b`: High-coherence reasoning for long-form narrative arcs, cinema scene progression breakdowns, and sensual tone-tagged editorial copy.
    - `qwen2.5:7b-instruct` / `qwen2.5:14b-instruct`: Proven multilingual engines for translating European, Czech, Hungarian, and Japanese muse profiles and production notes.
    - `deepseek-r1:8b` / `deepseek-r1:14b`: Chain-of-thought reasoning model for complex co-star relationship graphs, multi-model chemistry analysis, and catalog anomaly audits.
  - **Tier 3 (Multimodal Vision-Language Models — Direct Keyframe & Cover Inspection)**:
    - `llama3.2-vision:11b`: Flagship multimodal model for direct inspection of release covers and video keyframes (detecting lingerie fabrics, architectural interior settings, lighting styles, and pose geometry without external taggers).
    - `qwen3-vl:8b` / `qwen3-vl:4b`: High-resolution spatial comprehension, fine-grained contact sheet inspection, and edge-friendly (<4 GB VRAM for 4B) pose, attire, and studio setting recognition.
    - `minicpm-v:8b`: High-efficiency multimodal model with superior OCR, watermark detection, and spatial detail recognition.
    - `llava:7b` / `llava:13b`: Classical open vision-language baseline for zero-shot pose and scene description.
  - **Tier 4 (Vector Embedding Models for Semantic Catalog Search)**:
    - `nomic-embed-text`: Matryoshka 768/512/256-dim embeddings for natural language semantic search across set descriptions, performer bios, and tags.
    - `bge-m3`: Dense multilingual embeddings for cross-studio federated semantic retrieval.
    - `all-minilm-l6-v2`: Ultra-compact 384-dim embeddings for instant CPU-only vector similarity search.
  - **Ecosystem Integration Specifications**:
    - **Dynamic Model Auto-Discovery**: Settings modal queries `GET /api/tags` on `http://localhost:11434` (Ollama) to populate the model picker with locally installed weights, grouped by Tier.
    - **OpenAI-Compatible Endpoint Fallback**: Configurable custom endpoint URL (`http://localhost:1234/v1`, `http://localhost:8000/v1`) for LM Studio, vLLM, LocalAI, Jan, or text-generation-webui.
    - **Studio-Specific Aesthetic Persona Presets**:
      - *MetArt*: Classical European atelier, fine-art figure studies, and muse critiques (`temp: 0.65`).
      - *DigitalDesire*: Haute couture, high-fashion glamour, runway styling editorial (`temp: 0.70`).
      - *Twistys*: Pop glamour, energetic, playful, Treat of the Month awards accolades (`temp: 0.72`).
      - *InTheCrack*: Sensual, highly articulate, anatomically detailed chapter breakdowns (`temp: 0.70`).
      - *WeLiveTogether*: Candid reality loft, roommate chemistry, girl-next-door voyeurism (`temp: 0.70`).
      - *Girlsway*: All-girl romance cinema, narrative drama, emotional intimacy (`temp: 0.68`).
      - *GiveMePink*: Sensual fetish, high-gloss latex/nylon aesthetics, explicit cinema (`temp: 0.70`).
      - *Penthouse*: Heritage gold editorial, Pet of the Month pictorial reviews (`temp: 0.65`).
      - *CinemaVault*: Prestige feature cinema, director filmography retrospectives (`temp: 0.60`).

