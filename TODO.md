# Studio Archive Ecosystem — Master Roadmap & Directory

Central index and directory connecting dedicated roadmap and TODO documents for each studio vault and system in the local media gallery ecosystem.

---

## 🏛️ Studio Vaults & Roadmap Index

| Studio Vault | Port & URL | Dedicated Roadmap File | Status | Primary Focus |
| :--- | :--- | :--- | :---: | :--- |
| **InTheCrack** | `3000`<br>`inthecrack.localhost` | [TODO_INTHETRACK.md](file:///c:/Users/User/Desktop/AdultSite/TODO_INTHETRACK.md) | 🟢 Active | 4K Cinema, Collections #1–7 (incl. Lesbian Duo), High-Speed Async Scanner, Studio Ratings, Macro Loupe |
| **DigitalDesire** | `3001`<br>`digitaldesire.localhost` | [TODO_DIGITALDESIRE.md](file:///c:/Users/User/Desktop/AdultSite/TODO_DIGITALDESIRE.md) | 🟢 Active | Digital Noir Editorial, Two-Page Magazine Reader, Era Timeline, 6-Col Grid |
| **MetArt & MetArtX** | `3002`<br>`metart.localhost` | [TODO_METART.md](file:///c:/Users/User/Desktop/AdultSite/TODO_METART.md) | 🟡 In Progress | Dual-Brand Fine-Art Atelier, Museum UI, Photographer Directory, EXIF Specs |
| **Twistys** | `3003`<br>`twistys.localhost` | [TODO_TWISTYS.md](file:///c:/Users/User/Desktop/AdultSite/TODO_TWISTYS.md) | 🟢 Active | Pop Glamour, Treat of the Month Calendar, Hall of Fame, Tier-List Builder |
| **GiveMePink** | `3004`<br>`givemepink.localhost` | [TODO_GIVEMEPINK.md](file:///c:/Users/User/Desktop/AdultSite/TODO_GIVEMEPINK.md) | 🟡 In Progress | Neon Noir Solo Cinema, 5-Point Hover Scrubber, Granular Anatomical Taxonomy |
| **Girlsway** | `3005`<br>`girlsway.localhost` | [TODO_GIRLSWAY.md](file:///c:/Users/User/Desktop/AdultSite/TODO_GIRLSWAY.md) | 🟢 Active | Twilight Mauve Romance, Chemistry Matrix, Episodic Mini-Series Explorer |
| **CinemaVault** | `3006`<br>`cinemavault.localhost` | [TODO_CINEMAVAULT.md](file:///c:/Users/User/Desktop/AdultSite/TODO_CINEMAVAULT.md) | 🟢 Active | Feature Films, 3D Box-Art Flip, Relational Chapter Engine, Storyboard Sprites |
| **WeLiveTogether** | `3007`<br>`welivetogether.localhost` | [TODO_WELIVETOGETHER.md](file:///c:/Users/User/Desktop/AdultSite/TODO_WELIVETOGETHER.md) | 🟢 Active | Miami Reality Loft, 1080p Cinema, Floorplan Navigation, Chemistry Matrix |
| **Penthouse Gold** | `3010`<br>`penthouse.localhost` | [TODO_PENTHOUSE.md](file:///c:/Users/User/Desktop/AdultSite/TODO_PENTHOUSE.md) | 🟢 Active | Editorial Pictorials, Double-Page Spreads, Pet of the Year/Month Archive |
| **Studio Portal Hub** | `80 / 443`<br>`localhost` | [TODO_STUDIOPORTAL.md](file:///c:/Users/User/Desktop/AdultSite/TODO_STUDIOPORTAL.md) | 🟢 Active | Multi-Container Docker Stack, Launchpad Dashboard, Universal Scrubber |

---

## 🧭 Cross-Studio Shared Milestones

### Completed Cross-Studio Standards
- [x] **Universal Collision-Free Lifecycle & Desktop Shortcuts**: Complete suite of start/stop batch scripts (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`, `scripts/create_shortcuts.js`) and `.lnk` desktop shortcuts standardized across all 9 studio vaults.
- [x] **Universal 5-Point Hover Video Scrubber**: Standardized 5-frame WebP keyframe caching pipeline (`/cache/thumbs/sets/<slug>/scrub_%d.webp`) and interactive card scrubber UI across all video-capable sister studios.
- [x] **Universal Multi-Studio Metadata & Authentic Date Engine**: Unified provider cascade (Direct API → StashDB GraphQL → Local EXIF/Container creation date) eliminating scan-day fallback dates across all vaults.
- [x] **Multi-Container Docker Orchestration (`docker-compose.master.yml`)**: Unified reverse proxy gateway with RFC 6761 `*.localhost` virtual host routing for all 9 studios.
- [x] **Clean Database Recreation Pipeline**: One-click purge & deep re-index utility across active SQLite instances.

### Active Cross-Studio Initiatives
- [ ] **Unified 4-Tab Settings Modal & Configuration Architecture Across All 9 Vaults (`#settingsModal` / `GET|POST /api/config`)**:
  - **Status**: 7 of 9 Studio Vaults Complete (✅ InTheCrack, ✅ DigitalDesire, ✅ Twistys, ✅ Girlsway, ✅ CinemaVault, ✅ WeLiveTogether, ✅ PenthouseArchive | ⏳ MetArt, ⏳ GiveMePink).
  - Standardize the comprehensive 4-tab Settings Modal (modeled after InTheCrack's full implementation):
    1. **📁 Storage Paths & Database**: Multi-path local/NAS directory mounting (`config.json`), live path existence verification, one-click incremental/deep scanner trigger with live worker queue progress (`GET /api/scan/status`), and 1-click **Recreate Clean Database** (`POST /api/database/recreate`).
    2. **🌐 Official Metadata & Dates**: Studio-specific zero-key official API sync controls (release dates, official covers, performer physical biometrics, studio ratings, editorial synopses), StashDB GraphQL API key & connection tester, and offline EXIF/container timestamp fallback toggle.
    3. **🎨 Display Preferences**: Multi-theme palette switcher, configurable date format selector (`MM-DD-YYYY`, `YYYY-MM-DD`, `MMM D, YYYY`, etc.), **Show Missing Sets (Gap Analysis)** toggle, and **Zero-Crop Hero Banner & VIP Performer Backdrop** mode selectors (`Showcase`/`Classic`, `Mosaic`/`Full Fit`/`Focal Y%`).
    4. **🤖 AI & Performance Preferences**: Hardware execution provider selector (`Auto`, `DirectML`, `CUDA`, `CPU`), GPU vs CPU ONNX benchmark runner, WD14 vision confidence threshold slider, Ollama LLM model selector, and 1-click batch Performer Face Enrollment.
- [ ] **Official Zero-Key Studio API Providers (`server/providers/`)**:
  - **InTheCrack (`api.inthecrack.com`)**: ✅ Catalog Ingested & Verified (`200 OK` Open JSON — `/Collection`, `/Model`, `/Region`, `/Home/coming_soon`, plus 1400w master covers, 10-column contact sheets, 15 public sample photos, and scene chapter breakdowns).
  - **MetArt & MetArtX (`www.metart.com/api/*` & `www.metartx.com/api/*`)**: `[ ]` Integrate open JSON endpoints (`/api/galleries`, `/api/movies`, `/api/models` — 4,584+ models, photographer credits, UUIDs, headshots, and release dates).
  - **Twistys (`site-api.project1service.com`)**: `[ ]` Integrate auto-negotiated guest JWT (`instance_token` cookie from `twistys.com` → `Instance:` header) for `/v2/releases` and `/v1/actors` (official scenes, photo sets, sub-brands, and performer bios).
  - **Girlsway & CinemaVault (`TSMKFA364Q-dsn.algolia.net`)**: `[ ]` Integrate auto-extracted Algolia credentials from `girlsway.com/en` (`applicationID: TSMKFA364Q` + signed `apiKey`) querying `all_scenes_latest_desc`, `all_actors`, and `all_photosets` (70,617+ scenes, movies, series, and cast pairings).
  - **DigitalDesire (`digitaldesire.com`)**: `[ ]` Integrate public SSR catalog scraper (`/updates.php`, `/glamourgirls.php`) alongside Wikidata + StashDB fallback.
  - **GiveMePink (`givemepink.com`)**: `[ ]` Integrate public Sapphix SSR catalog scraper (`/movies`, `/models`, `/movies/page-1/`) alongside Wikidata + StashDB fallback.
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
- [ ] **Interactive Models Measurements Silhouette Visualizer**:
  - Full engineering and mathematical blueprint in [models_measurements_silhouette_visualizer_plan.md](file:///C:/Users/User/.gemini/antigravity/brain/d64f0d7d-99f2-414d-8cdd-e818f1f952d4/models_measurements_silhouette_visualizer_plan.md).
  - **Parametric Anthropometric Spline Engine**: Dynamic SVG/Canvas cubic Bézier body curves calculated from normalized physical measurements (height, weight, bust band/cup, natural vs enhanced, waist, hips).
  - **Dual-View & 360° Rotational Projections**: Frontal hourglass silhouette and lateral profile projection modeling natural teardrop slope vs enhanced upper-pole fullness.
  - **Side-by-Side Duo Co-Star Proportions ("Chemistry Matcher")**: Calibrated floor baseline rendering for co-stars comparing absolute height differentials ($\Delta h$) and silhouette contrast.
  - **Anatomical Golden Ratio & Proportions Radar**: Spider chart displaying Waist-to-Hip Ratio (WHR), Bust-to-Waist Ratio (BWR), and curvature indices with metric/imperial toggle.
