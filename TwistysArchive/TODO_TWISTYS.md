# Twistys Awards & Hall of Fame Vault — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for the **Twistys Pop-Glamour & Awards Vault** (Port 3003).

- **Local Path**: `c:\Users\User\Desktop\TwistysArchive`
- **Port**: `3003` (`http://localhost:3003` / `twistys.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 🚀 Completed Milestones

### Core Lifecycle & Pop Glamour Design System
- [x] **Collision-Free Server Architecture (Port 3003)**:
  - Independent native SQLite WAL database (`data/library.sqlite`) and Express 206 video streaming server on port 3003.
  - Collision-free server lifecycle (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`).
  - Desktop shortcuts (`Start Twistys.lnk`, `Stop Twistys.lnk`).
  - Dynamic multi-path mounting in `config.json` with recursive scanner, 100% WebP cover & avatar generation, HTTP 206 video range streaming, and on-demand thumbnail pipelines.
- [x] **Multi-Studio Metadata & Authentic Date Engine (StashDB + Offline EXIF/Container)**:
  - Ported over `server/providers/` (`local_media.js`, `stashdb.js`, `wikidata.js`, `performers.js`, `index.js`).
  - Added `sets.studio`, `sets.shoot_date`, `sets.shoot_location`, and `sets.metadata_source` migrations to SQLite schema.
  - Normalized messy folder-based model duplicates (e.g. collapsing `Anita Pearl 21 Sets...` into `Anita Pearl`, date-named folders into `Dani Jensen`, `AJ Applegate`, `Shawna Lenee`, `Kagney Linn Karter`, `Natalia Starr`, and linking duo sets).
  - Pruned orphan models and eliminated phantom root sets (`Videos`), establishing a pristine 52-model resident directory.
  - Synchronized 100% of sets (178 of 178) with authentic historical release dates spanning 2002–2024 with zero scan-day fallbacks.
  - Enriched 100% of resident models (52 of 52) with authentic birthdates, national flags, and aliases via Wikidata.
- [x] **Containerization & Docker Deployment (Port 3003)**:
  - Standalone `Dockerfile` and `docker-compose.yml` for isolated containerized deployment on port 3003.
  - Host directory volume mapping for Twistys Solo, Hardcore, and When Girls Play media storage (`:ro`).
  - Persistent volume mounts for SQLite WAL database (`/data/library.sqlite`) and generated WebP thumbnail caches.
  - Native healthchecks, non-root `node` execution, and `.dockerignore`.
- [x] **Glossy Pop Glamour UI & Typography (Signature Light Pop Default)**:
  - Official, high-energy **Signature Glossy Light Pop Design System (Default)**: Bright airy background (`#f8fafc` / `#ffffff`), hot raspberry ruby (`#e11d48`), candy pop pink (`#db2777`), and sunshine gold crowns (`#d97706`).
  - Seamless **1-Click Theme Switcher** in header to toggle between *Signature Light Pop* ☀️ and *Midnight Plum* 🌙 dark mode, with `localStorage` persistence.
  - Modern bold typography (*Outfit* + *Montserrat*), editorial magazine cover headlines, and badge ribbons.
  - Clean top navigation: *Home*, *Treat of the Month*, *Hall of Fame*, *Solo Sets*, *Hardcore*, *When Girls Play*, *Models*, *★ Favorites*.

### Treat of the Month (TOTM) & Hall of Fame Engine
- [x] **Treat of the Month (TOTM) & Treat of the Year (TOTY) Historical Matrix**:
  - Interactive **Visual Calendar Matrix (2000–2026)**: Visual year-by-year and month-by-month grid jumping directly to that month's crowned *Treat of the Month* winner.
  - Dynamic gold crown laurels, trophy icons, and medal ribbons on performer profile headers and release cards.
  - Filter sets by award status: *All Awards*, *Treat of the Year (TOTY)*, *Treat of the Month (TOTM)*, *Nominees & Runners-Up*.
- [x] **Trophy Cabinet & Legend Hall of Fame Showcase (`#/hall-of-fame`)**:
  - VIP showcase honoring multi-award-winning iconic performers (*Tori Black, Lexi Belle, Riley Reid, Ashlynn Brooke, Jesse Jane, Bree Olson, etc.*).
  - Career award counters, golden trophy milestones, and debut release flashbacks.
- [x] **Sub-Brand Network Selector**:
  - Quick-switch tabs for sub-network releases:
    - 🌸 **Twistys Solo**: Classic glamor, sensual solo shoots, and soft-focus studio portraiture.
    - 💥 **Twistys Hardcore**: Explicit video features, high-energy cinema drops, and multi-performer scenes.
    - 💋 **When Girls Play**: Dedicated all-girl / lesbian duo releases and story features.
- [x] **5-Point Hover Video Scrubber & Video Vault Ingestion**:
  - Resolved root recursion bug in scanner (previously skipped all video subfolders due to root `banner.png`).
  - Successfully ingested **52 full video releases** across 27 top performers (*Eva Lovia, Lana Rhoades, Abigail Mac, Ariana Marie, Mia Malkova, Kimmy Granger, etc.*), expanding the active vault from 102 to **179 sets** and **63 models**.
  - Dynamic card hover scrubber wired with live keyframe image swapping (`/cache/thumbs/sets/${slug}/scrub_${zone}.webp`) across 5 equidistant zones with smooth hover fallback.

- [x] **Separate Content Types Architecture (Videos vs Pictures) & Glossy Pop Lightbox Engine**:
  - **Content Type Differentiation**: Completely separates photo sets (`type = 'photo'`) from video scenes (`type = 'video'` or `'hybrid'`).
  - **Visual & Card Distinctions**:
    - Video cards display `🎬 VIDEO` badge, video duration tag (e.g. `14:28`), and interactive 5-point hover scrubber.
    - Picture set cards display `📸 PICTURES` badge, photo count tag (e.g. `108 Photos`), and clean high-res photo zoom without misleading video scrubber dots.
  - **Navigation & Filtering**:
    - Top navigation links for `🎬 Videos` (`#/sets?type=video`) and `📸 Pictures` (`#/sets?type=photo`).
    - Dedicated Content Type Filter Bar (`[ All Content ] [ 🎬 Videos ] [ 📸 Pictures ]`) in catalog view with live set counts.
    - Performer Profile monograph filters (`[ All ] [ 🎬 Videos ] [ 📸 Pictures ]`) to easily browse a model's filmography vs photo shoots.
  - **Set Detail Page Dynamic Presentation**:
    - **Video Features**: Embedded HTML5 4K UHD video player with custom video stream endpoint (`/api/video/stream/:id`), status overlays, and seekable 5-point keyframe scrubber strip.
    - **Picture Sets**: Pop glamour hero showcase with model avatar, release specs, and high-density responsive photo gallery grid (`photo-gallery-grid`).
  - **Full-Featured Glossy Pop Lightbox Engine (`#lightboxModal`)**:
    - High-res fullscreen photo viewer with click-to-zoom (1.8x pan & zoom).
    - Previous/Next navigation with smooth slide animations and keyboard shortcuts (<kbd>←</kbd> / <kbd>→</kbd> / <kbd>Esc</kbd> / <kbd>Space</kbd> / <kbd>F</kbd>).
    - Auto-playing slideshow mode with configurable intervals.
    - Bottom thumbnail filmstrip tray with active photo tracking and instant jump.
    - Native Fullscreen API integration.

### Taxonomy, Measurements & Personal Rankings
- [x] **Performer Physical Specification & Measurements Matrix**:
  - Detailed physical attributes database: Bust size (cup & band), natural vs enhanced, hair color, eye color, tattoos, piercings, debut year, and height.
  - **Vertical 2:3 Glamour Portrait Thumbnails**: Replaced 1:1 square crop with sleek `2:3` aspect ratio thumbnails (`400×600` Lanczos WebP) and compact high-density responsive grid (`minmax(180px, 1fr)`) on both Models directory (`#/models`) and Home page showcase.
  - Interactive filter chips in model directory by physical metrics.
- [x] **Personal S/A/B/C/D Tier-List Builder (`#/tier-list`)**:
  - Interactive drag-and-drop ranking board allowing the user to rank performers and releases into custom tiers (S, A, B, C, D).
  - Local persistence in browser `localStorage` or SQLite with 1-click export to PNG/JSON.

---

## 📌 Active & Upcoming Enhancements

- [x] **Full 4-Tab Settings Modal Expansion (`#settingsModal` Parity with InTheCrack)**:
  - Standardized 4-tab configuration suite:
    - **📁 Storage Paths & Database**: Multi-path storage manager for *Twistys Solo*, *Twistys Hardcore*, and *When Girls Play* folders, live async `ffmpeg` thumbnail worker progress (`GET /api/scan/status`), and 1-click **Recreate Clean Database** (`POST /api/database/recreate`).
    - **🌐 Official Metadata & Dates**: 1-click **Sync Official Twistys Project1Service API** (auto-negotiated guest `instance_token` → `/v2/releases` & `/v1/actors` for release dates, official covers, TOTM/TOTY awards, and performer bios), Wikidata + StashDB GraphQL API key/connection tester, and local EXIF date fallback toggle.
    - **🎨 Display Preferences**: Theme palette selector (*Signature Light Pop* ☀️, *Midnight Plum* 🌙, *Hot Raspberry*, *Sunshine Gold*), configurable Date Format selector, **Show Missing Sets & TOTM Gaps** toggle, and **Zero-Crop Hero & Performer VIP Backdrop** mode selectors (`Mosaic`, `Full Fit`, `Focal Y%`, `Classic`).
    - **🤖 AI & Hardware Preferences**: DirectML/CUDA/CPU ONNX execution provider selector, live hardware benchmark, WD14 vision tagger controls, and 1-click batch Performer Face Enrollment.
- [ ] **Fast 10-Second Looping Video Teaser Reels**:
  - Ingestion pipeline extracting 10-second lightweight looping MP4/WebP video previews.
  - Dynamic hover video playback with instant sound toggle on video cards.
- [x] **Official Twistys Project1Service API Provider (`server/providers/twistys.js`)**:
  - Zero-account auto-authentication: fetches guest `instance_token` cookie from `https://www.twistys.com/` and passes it via the `Instance:` request header to `https://site-api.project1service.com` (verified live `200 OK` returning 192KB JSON releases).
  - Queries `/v2/releases` (scenes & photo sets) and `/v1/actors` (performers) to sync official release dates, scene descriptions, HD poster covers, sub-network tags (*Twistys*, *Twistys Hardcore*, *When Girls Play*), and performer bios.
- [x] **Twistys Missing Sets & Treat of the Month (TOTM) Gap Analysis Engine (Grayscale Covers & Toggle)**:
  - Cross-references local SQLite archive against official Twistys catalog via `site-api.project1service.com/v2/releases` (with StashDB fallback).
  - **Overcoming 28-Set Truncation via Multi-Batch Crawling**:
    - Previously, catalog syncing requested only a single page of 100 releases (`offset=0`), which after matching local sets yielded only 28 missing sets and stopped there.
    - Upgraded ingestion pipeline to execute multi-batch offset pagination in parallel chunks (`offset=0, 100, 200, ...`), expanding the official catalog from 28 to **2,921 verified releases** (2,344 *Twistys Solo*, 577 *When Girls Play*, 196 crowned *TOTM* winners, 60 *TOTY* winners).
    - Removed arbitrary `limit: 100` and `limit: 24` truncation defaults in `getMissingSets` and `getUnifiedSets` in `server/db.js`, allowing users to browse the full unified catalogue of 3,036 releases.
  - **Award Winner Gap Audit**: Special highlight for missing *Treat of the Month* (TOTM) and *Treat of the Year* (TOTY) award winners, discovering 194 historical crowned winner gaps with gold laurels on grayscale covers.
  - **Sub-Brand Network Support**: Analyzes missing releases across sub-networks: *Twistys Solo*, *Twistys Hardcore*, and *When Girls Play*.
  - **Enable / Disable Toggle**: 1-click pill button in catalog toolbar (`Missing Sets: ON / OFF`) and Settings switch (*Display Preferences*) with `localStorage` persistence.
  - **Grayscale Cover Presentation**: Missing releases displayed with authentic cover art cached via local proxy (`/api/gap/cover/:id`), styled with glossy raspberry grayscale filter (`filter: grayscale(100%) opacity(0.62)`).
  - **3-Way Scope Switcher**: `[ 🏛️ Vault Sets ]`, `[ 🌫️ Missing Gaps ]`, and `[ 🌐 Unified Catalog ]`.
  - **Performer Discography Completion**: Profiles feature an accurate archive completion progress bar measuring against their full Twistys career releases (e.g. *Tori Black — 1 Vault / 14 Missing*, *Riley Reid — 25 releases*) and Hall of Fame gap tracking.
  - **Missing Release Details Modal**: Shows release date, credited model, sub-brand, award status, copy title shortcut, and official Twistys / StashDB link.


---

## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [ ] **Physical Biometrics & Glamour Filter Matrix (`server/db.js` & `client/js/app.js`)**:
  - Multi-condition filtering across performer measurements and physical traits:
    - **Bust Measurements**: Cup size selector (`A` through `H`) and band size range (`30–38`).
    - **Natural vs Enhanced**: Filter for all-natural or cosmetically enhanced performers.
    - **Hair & Eye Color**: Multi-select pills for Blonde, Brunette, Black, Redhead, Hazel, Blue, Green, Brown.
    - **Height & Body Specs**: Height range slider and tattoos/piercings filter.
- [ ] **Sub-Brand & Award Laurel Filtering**:
  - Filter across network channels (*Twistys Solo*, *Twistys Hardcore*, *When Girls Play*).
  - Award winner filter: Crowned *Treat of the Month* (TOTM) winners, *Treat of the Year* (TOTY) champions, and nominees.
  - Personal Tier-List filter: Filter sets by user's assigned tier rank (`Tier S`, `Tier A`, `Tier B`, `Tier C`, `Tier D`).
- [ ] **Twistys Filter Drawer UI & Active Chips Bar**:
  - Slide-out filter drawer styled with glossy light pop and midnight plum accents.
  - Active filter chips bar with instant single-click badge dismissal and reset.
- [ ] **URL Hash Query State Sync & Saved Glamour Presets**:
  - Sync filter combinations to URL hash (`#/sets?sub_brand=solo&cup=D&natural=true&totm=true`).
  - 1-click saved presets in `localStorage` (e.g. *Natural Blonde TOTM Winners*, *When Girls Play Classics*).


---

## 💃 Models Measurements Silhouette Visualizer

- [x] **Twistys Glamour Silhouette Visualizer (`client/js/silhouette.js`)**:
  - Direct integration with Twistys 56-model measurement database (bust size, natural vs enhanced, height, hair, eyes).
  - Candy pop raspberry and sunshine gold silhouette rendering with TOTM award laurel badges.
- [x] **When Girls Play Duo Proportions Matcher**:
  - Side-by-side co-star comparison for all-girl duo releases with calibrated height ruler and measurement calipers.
- [x] **Bust Cup & Curve Proportions Spider Radar**:
  - Real-time radar chart calculating WHR, cup projection delta, and hourglass symmetry.

---

## 🤖 Supported Local LLM & Vision Models Matrix (Ollama / Local OpenAI Endpoint)

- [ ] **Standardized Local Model Support & Studio Integration (`server/ai/` & `#settingsModal`)**:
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
  - **Twistys Glamour Persona Preset**:
    - Vibrant, flirtatious, high-energy glamour editorial tone highlighting performer charisma, styling, and awards pedigree (`temperature: 0.72`, `num_predict: 180`).

---

## 🛡️ Age-Verification & Compliance Architecture

- [x] **Universal 18+ Adult Age-Verification Gate Modal with Persistent Expiration Storage (`client/js/age_gate.js` & `#ageGateModal`)**:
  - **Dynamic Site & Theme-Adaptive Styling**: Modal styling dynamically inherits and adapts to the host site's branding, color palettes (Nexora violet, Atelier gold, Theatrical gold, Velvet romance mauve, Miami cyan, Neon pink, Couture magenta, Penthouse heritage gold), typography, and active theme classes (with live MutationObserver syncing when switching themes in Settings).
  - **Aesthetic Glassmorphism Gating Overlay**: High-impact luxury dark backdrop (`backdrop-filter: blur(20px)`, `rgba(0,0,0,0.88)`) preventing background page interaction, disabling document scrolling, trapping keyboard focus (<kbd>Tab</kbd>, <kbd>Enter</kbd>), and shielding explicit media thumbnails/posters prior to positive consent.
  - **Dual-Action Compliance Controls**:
    - **Affirmative Entry**: Primary action `[ I AM 18 OR OLDER — ENTER ARCHIVE ]` confirming majority age and consent to view adult content.
    - **Safe Exit Redirect**: Secondary action `[ EXIT / LEAVE ]` immediately redirecting window location to a safe neutral search destination (e.g., `https://www.google.com` or `https://duckduckgo.com`).
    - **Optional Age Verification Picker**: Configurable Date-of-Birth / Year-of-Birth picker mode for jurisdictions or preferences requiring explicit age verification.
  - **Persistent Expiration Storage Architecture (`localStorage` + Fallback Cookie)**:
    - Serialized verification payload stored under key `studio_age_verified`: `{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "Twistys" }`.
    - Configurable Expiration TTL (Default 30 Days; selectable options for *Session-Only*, *24 Hours*, *7 Days*, *30 Days*, *90 Days*, or *Permanent / Device Remembered*).
    - Proactive expiration check on application boot: compares `Date.now() > record.expiresAt`; automatically wipes expired consent and re-activates the modal gate.
  - **Zero-Flicker Instant Blocking Pipeline**: Synchronous inline head-script check executed prior to first DOM paint to prevent momentary flash of adult thumbnails or video clips during initial page load.
  - **Settings Modal Integration (Display & Vault Preferences Tab)**:
    - Master toggle to enable/disable the Age-Verification Gate (for private offline single-user vaults vs shared LAN environments).
    - Expiration duration selector dropdown to adjust consent TTL.
    - 1-Click `Reset Verification Status` button to instantly revoke stored consent and test/preview the gate modal.
  - **Cross-Studio Shared Standard**: Reusable modular component deployable identically across all 9 studio vaults and the central StudioGateway portal hub.

---

## 💾 Multi-Drive Storage Health & Studio Quality Engine

- [ ] **Multi-Drive Storage Health & Capacity Meter Dashboard with Studio Quality Mode Switcher (`server/storage.js`, `GET /api/system/storage`, & `#storageHealthCard`)**:
  - **Multi-Volume Telemetry**: Live volume progress allocation bars across local/NAS drives, free space stats, high-water alerts (>82%), and 1-click Windows volume fast-mount shortcuts.
  - **Local Vault vs Studio Catalog Dual KPI**: Query local media files (`media_items.size_bytes`) vs official ~3,000+ scene/photoset catalog (`cache/metadata/twistys_catalog.json`).
  - **Resolution Era Modeling**:
    - *Classic SD / 720p Era (2004–2009)*: 480p / 720p Solo releases.
    - *1080p Full HD Era (2009–2016)*: 1080p Full HD scene debut (~2.2 GB / set).
    - *4K Ultra HD Era (2016–present)*: 4K UHD Treats & Hardcore releases (~6.5 GB / set).
  - **Interactive Quality Mode Switcher**:
    - **🌟 Master 4K Quality**: ~14.2 TB total catalog.
    - **📺 1080p Collection**: ~7.6 TB total catalog (saves ~6.6 TB / 46.5% disk space).
    - Dynamic era breakdown pills and vault coverage calculation.
