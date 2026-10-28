# DigitalDesire Vault — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for the **DigitalDesire Editorial & High-Fashion Archive** (Port 3001).

- **Local Path**: `c:\Users\User\Desktop\DigitalDesire`
- **Port**: `3001` (`http://localhost:3001` / `digitaldesire.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 🚀 Completed Milestones

### Core Engine & Zero-Collision Architecture
- [x] **Core Engine & Zero-Collision Architecture**:
  - Independent native SQLite WAL database (`data/library.sqlite`) and Express 206 video streaming server on dedicated port 3001.
  - Multi-path storage mounting via `config.json` and in-app settings modal with recursive multi-level directory scanner.
  - Collision-free server lifecycle (`start.bat`, `stop.bat`, `scripts/start_server.js`, `scripts/stop_server.js`).
  - One-click Windows desktop shortcuts (`Start DigitalDesire.lnk`, `Stop DigitalDesire.lnk`).
- [x] **Containerization & Docker Deployment (Port 3001)**:
  - Production `Dockerfile` and `docker-compose.yml` for isolated containerized deployment on port 3001.
  - Multi-path host volume mounts for media folders, persistent `/data` SQLite storage, and persistent `/cache` thumbnail volumes.
  - Native healthchecks, non-root `node` execution, and `.dockerignore`.
- [x] **Sleek Digital Noir Design System**:
  - Bespoke UI architecture (Playfair Display, Cinzel, Outfit) with matte carbon `#07080a`, electric magenta `#e11d48`, and cyber platinum accents.
  - Clean top navigation: *Home*, *Featured*, *Photo Sets*, *Videos*, *Models*, *★ Favorites*.
  - Full-width featured release hero banners with ambient background blur and metadata chips.
- [x] **Two-Page View (Book & Magazine Reader)**:
  - Dual-page horizontal spread reader simulating printed magazine pages side-by-side.
  - Center spine crease with subtle drop shadows.
  - Keyboard arrow page turning (<kbd>←</kbd> / <kbd>→</kbd>) and 1-click launch from the fullscreen photo lightbox.
- [x] **Automatic & On-Demand WebP Thumbnail Pipeline**:
  - Pure ffmpeg Lanczos-scaled WebP generation for sets, photo stills, and model avatars.
  - On-demand thumbnail server middleware generating missing WebP previews on-the-fly and caching them forever.
- [x] **Chronological Era Timeline Explorer**:
  - Era-based navigation bar categorizing releases across *2000–2009 (Classic)*, *2010–2018 (HD)*, and *2019–Present (4K)*.
- [x] **Companion 4K Video & Photo Gallery Split View**:
  - Synchronized video streaming container with resume playback checkpointing and keyboard shortcuts (<kbd>Space</kbd>/<kbd>K</kbd>, <kbd>J</kbd>/<kbd>L</kbd>, <kbd>F</kbd>, <kbd>M</kbd>).
  - High-res contact sheet thumbnails with lightbox zoom and slideshow.
- [x] **Models Directory & VIP Profiles Overhaul**:
  - Vertical magazine-aspect model cards (2:3 portrait aspect ratio) with measurements, origin country, and release counts.
  - Interactive **Models Directory Page (`#/models`)**: Instant client-side search input, A–Z alphabet quick-jump ribbon bar, live count badges, empty-state reset, and multi-field sorting (*Most Sets, Name A–Z, Name Z–A, Most Photos, Nationality*).
  - **Centered 6-Column Layout (Matching digitaldesire.com)**: Both Home and Models pages feature a centered `1440px` column (`margin: 0 auto`) with exactly 6 items per row, 16px gaps, rounded `16px` luxury card borders, and balanced 2:3 vertical aspect-ratio model thumbnails.
  - Model profile editor modal with live date-of-birth and lifespan tracking.
  - **Cover Star Talent CV & Comp Card Studio (`client/js/cv_generator.js`, `client/css/cv_generator.css`)**:
    - Dedicated `[ 📄 Cover Star CV / Comp Card ]` trigger button directly on the editorial magazine profile cover.
    - Full profile picture / headshot avatar frame, local photo upload, and 4-lookbook editorial strip (Debut, Signature 4K, Scenic Feature, and Latest Release).
    - 3 Presentation Presets (*Agency Comp Card*, *Executive Filmography Dossier*, *Classic Print Resume*) with zero-chrome `@media print` A4/Letter PDF export, Markdown copy, and JSON dossier download.
- [x] **Local AI Face Recognition**:
  - UltraFace ONNX + ArcFace ONNX facial embedding index with 1-click "🤖 Identify Co-Stars" on release pages.
- [x] **Featured Stars Leaderboard & Standout Sets Showcase**:
  - Dedicated `#/featured` route and top navigation link.
  - Top 5 Vault Headliners ranked with custom spotlight cards (👑 #1 Top Headliner, 🥈 #2 Featured Model, 🥉 #3 Featured Model) featuring recent release preview strips, measurements, country flags, and stats.
  - Standout Sets showcase grid with interactive view switcher between top models and releases.
  - Quick-jump spotlight link directly from the Home page.
- [x] **100% Complete Thumbnail Generation & Scanner (Matching AdultSite)**:
  - Fixed scanner thumbnail generation: eliminated 8-thumbnail throttle; pre-generates 100% of WebP thumbnails for every photo and video.
  - Efficient incremental scanning: fast-skips previously processed sets while re-indexing new or incomplete sets.
  - High-quality 400×600 (2:3 vertical magazine portrait) model avatars pre-generated into `/cache/thumbs/models/<slug>/avatar.webp` with dynamic fallback to newest set cover and dark-theme SVG generator.
- [x] **Clean Database Recreation Utility**:
  - One-click "Recreate Clean Database" in Settings Modal (and `POST /api/database/recreate` endpoint) on both DigitalDesire (port 3001) and AdultSite (port 3000).
  - Cleanly wipes legacy/phantom records, purges orphaned thumbnail cache, and re-indexes all mounted media directories from scratch.
- [x] **Multi-Studio Metadata & Authentic Date Engine (StashDB + Offline EXIF/Container)**:
  - Ported over `server/providers/` (`local_media.js`, `stashdb.js`, `wikidata.js`, `performers.js`, `index.js`).
  - Added `sets.studio`, `sets.shoot_date`, `sets.shoot_location`, and `sets.metadata_source` migrations to SQLite schema.
  - Synchronized 100% of sets (41 of 41) with authentic historical release dates (spanning 2006–2024), completely eliminating all scan-day fallbacks.
  - Enriched 100% of resident models (24 of 24) with authentic birthdates, lifespan tracking, countries, and stage aliases via Wikidata integration.
- [x] **5-Point Hover Video Scrubber**:
  - Ingestion pipeline extracting 5 equidistant keyframe stills (`0%`, `20%`, `40%`, `60%`, `80%`) into `/cache/thumbs/sets/<slug>/scrub_%d.webp` using ffmpeg Lanczos scaling with automatic mirroring to `/cache/thumbs/<setId>/`.
  - On-demand fallback route in `server/app.js` (`/cache/thumbs/sets/:slug/:filename`) generating missing scrub frames dynamically on-the-fly.
  - Interactive 5-zone card hover scrubbing with haute magenta active position indicator bar (`si-indicator`), instant frame swapping, image preloading, and graceful fallback on video cards across Home, Catalog, and Model grids.
- [x] **Two-Page Spread Zoom & Pan Controls**:
  - High-magnification circular loupe lens (2.5x zoom) with realistic curved glass border, deep drop shadow, specular reflection highlight, and smooth cursor tracking across both left and right pages.
  - Dedicated `🔍 Loupe` toggle button in two-page reader header with automatic boundary detection.
- [x] **Configurable 5-Point Hover Scrubber Target Scope**:
  - Added full 4-position scrubber target selector in Display Preferences (*Both Photos & Videos*, *Videos Only*, *Photo Sets Only*, *Disabled*).
  - Expanded on-demand keyframe scrubber engine (`/cache/thumbs/sets/:slug/:filename`) to generate 5-point photo stills scrubbing for photo sets in addition to video keyframe scrubbing for cinema sets.
  - Live persistence across `localStorage` (`dd_scrubber_mode`) and server configuration (`config.json`).
- [x] **Full 4-Tab Settings Modal Expansion & Restructured Control Deck (`#settingsModal`)**:
  - Upgraded the Settings modal into the full 4-tab Settings architecture with section-based dividers:
    - **📁 Storage Paths & Database**: Live background `ffmpeg` thumbnail queue telemetry (`GET /api/scan/status`), per-source disk space indicators (`fs.statfsSync`), and 1-click batch thumbnail pre-generation (`POST /api/thumbnails/pregenerate`) alongside multi-path mounting and **Recreate Clean Database**.
    - **🌐 Official Metadata & Dates**: 1-click **Sync DigitalDesire Tour Catalog** (`/updates.php`, `/glamourgirls.php` via `POST /api/metadata/sync-tour`), **Batch Enrich Performers (Wikidata + StashDB)** (`POST /api/metadata/enrich-performers`), StashDB connection tester (`POST /api/metadata/stashdb/test`), and offline EXIF/MP4 timestamp fallback toggle.
    - **🎨 Display Preferences**: Digital Noir theme accent switcher (*Electric Magenta*, *Obsidian Gold*, *Velvet Noir*, *Editorial Light*), zero-crop hero framing & backdrop focal point controls, configurable date format selector, **5-point hover scrubber target scope**, **Show Missing Sets (Gap Analysis)** toggle, and Two-Page Magazine Reader magnification & auto-activate loupe controls.
    - **🤖 AI & Hardware Preferences**: DirectML/CUDA/CPU ONNX provider selector, GPU vs CPU benchmark tool (`POST /api/ai/benchmark`), WD14 auto-tagger threshold controls, and 1-click batch Performer Face Enrollment.

---

## 📌 Active & Upcoming Enhancements

- [x] **Model Career Milestone Badges**:
  - Dynamic awards on model profiles: *Century Club (100+ Stills)* 📸, *Cover Star* 🌟, *Legacy Performer* 👑, *Decade Legend* 🏛️, and *Ultra-HD Icon* 💎 with dedicated glowing badge chips, tooltips, and live career telemetry.
- [x] **"Cover Star" Editorial Magazine Profile View**:
  - Full-bleed vertical portrait cover framing with luxury serif masthead typography (*Cinzel* & *Playfair Display* italic), volume issue branding, career span and measurement metrics.
  - Active Era badges (*Classic 2000s, Golden HD, Modern 4K*) and 1-click `📖 Open in Magazine Reader` shortcut button linking to two-page spread reader mode (`#/reader/:slug`).
- [ ] **Background Batch Thumbnail Pre-Generator**:
  - One-click "Pre-Generate All Thumbnails" utility in Settings with background progress indicator and auto-resume.
- [x] **Official DigitalDesire Tour Catalog Scraper (`server/providers/digitaldesire.js`)**:
  - Direct parser for public SSR catalog endpoints `https://www.digitaldesire.com/updates.php` (`200 OK`) and `https://www.digitaldesire.com/glamourgirls.php` (`200 OK`) to extract official release titles, cover thumbnails, and model roster entries without requiring an API key, cascading into Wikidata + StashDB.
- [x] **DigitalDesire Missing Sets & StashDB Gap Analysis Engine (Grayscale Covers & Toggle)**:
  - Cross-references local SQLite archive against official Digital Desire tour catalog (`/updates.php`, `/glamourgirls.php`) and StashDB GraphQL API (`studio: "Digital Desire"`).
  - **Enable / Disable Toggle**: 1-click pill button in catalog toolbar (`Missing Sets: ON / OFF`) and Settings switch (*Display Preferences*) with `localStorage` persistence.
  - **Grayscale Cover Presentation**: Missing releases displayed with authentic cover art cached via local proxy (`/api/gap/cover/:id`), styled with luxury magenta/plum grayscale filter (`filter: grayscale(100%) opacity(0.62)`).
  - **3-Way Scope Switcher**: `[ 🏛️ Vault Sets ]`, `[ 🌫️ Missing Gaps ]`, and `[ 🌐 Unified Catalog ]`.
  - **Performer Discography Completion**: Profiles feature an archive completion progress bar (e.g. `4 / 18 Sets Collected — 22%`) and `Missing Gaps` / `Full Discography` sub-tabs.
  - **Missing Release Details Modal**: Shows release date, credited models, photo/video duration, copy set name shortcut, and direct StashDB / Digital Desire link.


---

## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [x] **Chronological Era & Editorial Format Filtering (`server/db.js` & `client/js/app.js`)**:
  - Filter by historical era (*2000–2009 Classic*, *2010–2018 Golden HD*, *2019–Present 4K*) with SQLite substring date range clauses across vault and missing sets.
  - Format toggle: Two-Page Magazine Pictorials (`type = 'photo'`) vs 4K Companion Cinema (`type = 'video' / 'hybrid'`).
- [x] **Cover Star, Hall of Fame & Country Filter**:
  - Filter for crowned *Cover Star* / Vault Headliner releases (performers with $\ge 3$ releases, $\ge 100$ stills, or rating $\ge 4.8$).
  - Performer nationality / country selector with live set count badges.
  - `GET /api/facets` endpoint providing live dynamic facet distribution for eras, formats, countries, and cover stars.
- [x] **Digital Noir Filter Drawer UI & Active Filter Chips Bar**:
  - Electric magenta and matte carbon slide-out drawer (`#filterDrawer`) with dynamic live facet badges.
  - Active filter chips bar (`#activeFilterChipsBar`) with single-click dismiss chips (`[ Label × ]`) and 1-click `Clear All ✕`.
  - Seamless bidirectional URL hash synchronization (`#/sets?era=classic&format=magazine&country=US&coverStar=1`).


---

## 💃 Models Measurements Silhouette Visualizer

- [x] **Editorial Fashion Mannequin Silhouette**:
  - Platinum and cyber magenta vector silhouette for resident models with fashion proportions analysis (head-to-body 1:8 ratio, inseam length, bust-waist-hip ratios).
  - Integrated into the VIP Model Profile editor with unit toggle between metric and imperial.

---

## 🤖 Supported Local LLM & Vision Models Matrix (Ollama / Local OpenAI Endpoint)

- [x] **Standardized Local Model Support & Studio Integration (`server/ai/` & `#settingsModal`)**:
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
  - **DigitalDesire Haute Couture Persona Preset**:
    - High-fashion, luxury editorial tone celebrating art-house nude aesthetics, runway lighting, and designer styling (`temperature: 0.70`, `num_predict: 200`).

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
    - Serialized verification payload stored under key `studio_age_verified`: `{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "DigitalDesire" }`.
    - Configurable Expiration TTL (Default 30 Days; selectable options for *Session-Only*, *24 Hours*, *7 Days*, *30 Days*, *90 Days*, or *Permanent / Device Remembered*).
    - Proactive expiration check on application boot: compares `Date.now() > record.expiresAt`; automatically wipes expired consent and re-activates the modal gate.
  - **Zero-Flicker Instant Blocking Pipeline**: Synchronous inline head-script check executed prior to first DOM paint to prevent momentary flash of adult thumbnails or video clips during initial page load.
  - **Settings Modal Integration (Display & Vault Preferences Tab)**:
    - Master toggle to enable/disable the Age-Verification Gate (for private offline single-user vaults vs shared LAN environments).
    - Expiration duration selector dropdown to adjust consent TTL.
    - 1-Click `Reset Verification Status` button to instantly revoke stored consent and test/preview the gate modal.
  - **Cross-Studio Shared Standard**: Reusable modular component deployable identically across all 9 studio vaults and the central StudioGateway portal hub.

---

## 💾 Multi-Drive Storage Health & Glamour Quality Engine

- [x] **Multi-Drive Storage Health & Capacity Meter Dashboard with Studio Quality Mode Switcher (`server/storage.js`, `GET /api/system/storage`, & `#storageHealthCard`)**:
  - **Multi-Volume Telemetry**: Live volume progress allocation bars across local/NAS drives, free space stats, and high-water alerts (>82%).
  - **Local Vault vs Studio Catalog Dual KPI**: Query local 3,846 media items (2.80 GB) vs official full fashion catalog.
  - **Resolution Era Modeling**:
    - *Classic Era (2000–2009)*: 345 sets • 1.45 TB (High-res stills + vintage SD/HD video).
    - *Golden HD Era (2010–2018)*: 450 sets • 2.15 TB (1080p Master Cinema + Digital Desire stills).
    - *Modern 4K Era (2019+)*: 550 sets • 4.25 TB (Full 4K Cinema + Raw Uncompressed Master Zips).
  - **Interactive Quality Mode Switcher**:
    - **🌟 Master 4K / Raw Zips**: ~7.85 TB total catalog (~5.98 GB / set across 1,345 releases).
    - **📺 1080p Collection**: ~3.25 TB total catalog (~2.47 GB / set, saving ~4.60 TB / 58.6% disk space).
- [x] **Catalog Auto-Sync on Startup & Periodic Background Schedule (`server/providers/digitaldesire.js`, `#autoSyncScheduleBox`)**:
  - Automatically queries DigitalDesire official tour updates on server startup and periodically in the background (configurable interval: 1h, 3h, 6h, 12h, 24h, or Manual).
  - Keeps library release dates and missing set catalog gap analysis synchronized without manual intervention.
  - Full UI controls in Official Metadata tab with live status pill, interval selector, and 1-click on-demand sync trigger.
