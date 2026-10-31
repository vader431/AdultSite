# InTheCrack Vault — Roadmap & TODO

Comprehensive tracking document for completed milestones, active features, and planned future enhancements for the **InTheCrack 4K Cinema & Macro Studio Archive** (Port 3000).

- **Local Path**: `c:\Users\User\Desktop\AdultSite`
- **Port**: `3000` (`http://localhost:3000` / `inthecrack.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 🚀 Completed Milestones

### Core Architecture & Media Engine
- [x] **Native SQLite WAL Database**: High-concurrency SQLite storage via Node.js native `node:sqlite` with foreign key enforcement and WAL journal mode.
- [x] **Multi-Path Storage Configuration**: Dynamic secondary storage, external hard drive, and SSD folder mounting via `config.json` with live directory watching (`fs.watch`).
- [x] **HTTP 206 Partial Content Video Streaming**: Full seekable streaming support for ultra-high-definition MP4/MKV video releases.
- [x] **Lightweight Thumbnail Generation & High-Speed Async Scanner Pipeline**:
  - Preloaded in-memory index lookup and fast-path folder skip (`14 ms` incremental library scans across 426 folders—`407x` faster than baseline).
  - Single SQLite WAL transaction batching with hoisted prepared statements.
  - Non-blocking multi-core asynchronous `ffmpeg` background worker pool (`spawn`) with `GET /api/scan/status` real-time progress reporting (`41 ms` single-set rescan response for 200-photo collections).
- [x] **Authentic Studio Ratings (`itc_rating`) Across Sets & Performers**:
  - Replaced artificial `5.00` placeholder set ratings with official 9-category InTheCrack Studio Ratings (`8.68–9.68`, vault avg `9.42`) via `syncSetStudioRatings()`, including automatic co-star rating averaging for multi-performer (Duo/Lesbian) sets.
  - Replaced `Avg Rating` (`5.00`) on VIP Performer Profiles with **Studio Rating**, added `★ Highest Studio Rating` sorting in the Performers Directory, and added a 1-click `↺` restore-to-studio-rating button on Set Detail views.
- [x] **Zero-Collision Server Lifecycle & Desktop Shortcuts**:
  - `start.bat` & `stop.bat` one-click batch scripts and desktop `.lnk` shortcuts to launch and stop the gallery server.
  - Automatic collision resolution (`scripts/stop_server.js`): detects and cleanly terminates any zombie/orphaned node instances holding port 3000 before launching to prevent `EADDRINUSE` port bugs.
  - Automatic browser launch upon successful server readiness.
- [x] **Containerization**: Production and development Docker configurations (`Dockerfile`, `docker-compose.yml`, `docker-compose.dev.yml`).

### Universal Multi-Studio Metadata & Authentic Date Engine
- [x] **InTheCrack Official Catalog Ingestion & Live Sync**:
  - Direct connection to official catalog API (`api.inthecrack.com/Collection`) caching 2,083 releases locally (`cache/metadata/collections.json`).
  - Automatic synchronization of all 206 local archive sets with exact historical release dates (spanning 2007–2026), official production shoot dates, and filming locations (`sets.shoot_location`, `sets.shoot_date`).
  - Filming location and shoot date pills rendered cleanly on set detail headers and collection showcases.
- [x] **Multi-Studio Provider Architecture (`server/providers/`)**:
  - `local_media.js`: 100% offline fallback extracting `DateTimeOriginal` from JPEG APP1 EXIF headers and MP4 `creation_time` via `ffprobe` to prevent sets from defaulting to directory scan timestamps.
  - `stashdb.js`: StashDB GraphQL API client (`https://stashdb.org/graphql`) with disk caching under `cache/metadata/stashdb/` for studios without direct public APIs (Digital Desire, Twistys, MetArt, GiveMePink, etc.).
  - `inthecrack.js`: Official direct API catalog provider.
  - `index.js`: Master coordinator providing automatic studio detection (`detectStudio`), set number extraction, and synchronous/asynchronous cascading resolution.
- [x] **Database Schema & Scanner Integration**:
  - Added `sets.studio` (default `'InTheCrack'`), `sets.shoot_date`, `sets.shoot_location`, and `sets.metadata_source` columns to SQLite `sets` table.
  - Scanner auto-populates authentic studio metadata during library directory scans.
- [x] **Comprehensive 4-Tab Settings Modal (`#settingsModal` in `client/index.html` & `server/config.js`)**:
  - **📁 Tab 1 — Storage Paths & Database**: Multi-path media source manager (`Pictures` + `Videos` hybrid merging), live disk path verification, incremental/force rescan triggers with background `ffmpeg` worker queue status, and 1-click **Recreate Clean Database**.
  - **🌐 Tab 2 — Official Metadata & Dates**: Dedicated **Official Metadata & Dates** tab with InTheCrack catalog status (`2,083` releases cached, `209` library sets synced), 1-click **Sync Release Dates**, **Sync Official Covers**, **Sync Performer Biometrics & Studio Ratings**, **Sync Editorial Scene Synopses**, and **StashDB Integration Card** (API key input + live connection test).
  - **🎨 Tab 4 — Display Preferences**: Curated 5-theme palette switcher (*Nexora Dark*, *Minimal Studio Light*, *Gold Luxury*, *Ruby Velvet*, *Cyber Obsidian*), Grid Card Density selector (*Comfortable*, *Compact*, *Dense*), unified 2-column Interactive Card Scrubber settings (*Target Type Scope* & *Step Granularity 10%/20%/5%/25%*), Motion Choreography & Zero-Crop Hero/VIP stage presentation, **Parametric Silhouette Spline Generator & Bust Size Visualizer** customization card (`#silhouetteSettingsCard`), **Milestones & Accolades Customization** card (`#milestonesSettingsCard` — master enable/disable toggle, threshold selectors for stills century club, 4K cinema master, and hall of fame rating, plus 8 individual badge visibility toggles), Upcoming Releases carousel scraper TTL/speed/limit, regional Date Format selector, and Catalog Gap Analysis.
  - [ ] **Upcoming Settings Enhancements**:
    - [x] **Multi-Drive Storage Health & Capacity Meter Dashboard with Real-Time Library & Released Catalog Size Scraper (`server/storage.js`, `GET /api/system/storage`, `POST /api/catalog/scrape-sizes`, & `#storageHealthCard`)**: Live multi-volume telemetry across all configured library drives and system volumes with visual progress allocation bars, aggregate storage pool capacity, high-water warning alerts (>82% full), 1-click Windows volume fast-mount shortcuts, and dual KPI analytics: **Total Local Library Size** (30.52 GB across 209 sets) vs. **Total Released Studio Catalog Size** with interactive quality mode switcher (**🌟 Master 4K Quality** at 11.18 TB vs. **📺 1080p Standardized Collection** at 5.89 TB saving 5.29 TB / 47.3% space, accurately reflecting historical era boundaries #1–113 Classic 720p/SD, #114–954 1080p Full HD debut, #955+ 4K UHD debut) and 1-click official release file size scraper.
    - [x] **Universal 18+ Adult Age-Verification Gate Modal with Persistent Expiration Storage (`client/js/age_gate.js` & `#ageGateModal`)**: Theme-adaptive glassmorphism compliance gate shielding adult assets until age majority confirmation with 30-day cookie/localStorage TTL.
    - [x] **1-Click SQLite Snapshot Backup & Restore Download (`server/db.js`, `server/app.js`, `client/js/app.js`, & `#dbSnapshotCard`)**:
      - **Live Backup Download**: 1-click immediate browser download of an atomic point-in-time SQLite snapshot (`GET /api/database/backup`) using `VACUUM INTO` with zero read interruption.
      - **In-Place Snapshots**: Timestamped local recovery points saved directly to `data/backups/` with file size and set/model counts (`POST /api/database/snapshot`, `GET /api/database/snapshots`).
      - **Drag-and-Drop Restore Engine**: Interactive dropzone in Settings Tab 1 accepting `.sqlite`/`.db` files with instant magic-header validation (`SQLite format 3\0`), automated safety pre-restore rollback archiving (`library.sqlite.pre-restore.bak`), clean handle closing, and post-restore integrity checking (`PRAGMA quick_check`).
      - **Local Snapshot Recovery Drawer**: Visual list of all stored snapshots with 1-click `[↺ Restore]` and `[🗑️ Delete]` controls.
    - [x] **Biometric Face Recognition & Performer Enrollment Fine-Tuning (`server/ai/face.js`, `server/config.js`, & `#settingsTabAi`)**:
      - Configurable detection sensitivity threshold (`faceDetectionThreshold`, default `0.65`) and matching confidence threshold (`faceMatchThreshold`, default `0.52`).
      - Configurable face embedding vectors capacity per performer (`maxFaceVectorsPerModel`, default `5`).
      - High-resolution candidate discovery engine extracting real portrait photo stills directly from mounted `media_items` records alongside avatars and set covers.
      - "Force Re-Enroll" option to regenerate face vector embeddings across all library performers.
    - [ ] **Standalone Desktop Packaging & Cryptographic Licensing Gate (`server/license.js`, `client/js/license.js`, & `#activationGateModal`)**:
      - **Dual-Mode Activation**: Support for both Master Dev Password (`DEV-TEST-2026`) and asymmetric Ed25519 product keys (`ITC-VIP-XXXX-YYYY-ZZZZ`) verified 100% offline.
      - **Persistent License Storage**: Local encrypted token storage in SQLite `settings` table and localStorage so verified users are never re-prompted.
      - **Standalone Desktop .exe & NSIS Installer**: Native WebView2 desktop wrapper (<25 MB RAM idle) with password/key gate.
    - [ ] **Optional Local Vault PIN / Password Lock**: 4-digit PIN lock screen shielding library access for shared or multi-user workstation privacy.

### Model & Performer Directory (`#/models`)
- [x] **Luxe Performers Directory**: Responsive auto-fill grid displaying resident models with studio counts and statistics banner.
- [x] **Instant Real-Time Filtering**: Live search by name, origin country, or bio text.
- [x] **Alphabet Quick-Jump Bar**: One-click navigation across letters (`ALL`, `A` through `Z`).
- [x] **Smart Sorting & Full Catalog Ranking**: Filter by *Most Releases*, *Alphabetical (A → Z)*, *Age (Youngest First)*, *Age (Oldest First)*, *Nationality / Origin*, *Most Stills*, *Most Viewed*, and *Recently Added* without artificial 10-item cutoffs, listing every archive model.
- [x] **Performer Talent CV, Comp Card & Lookbook Studio (`client/js/cv_generator.js`, `client/css/cv_generator.css`)**:
  - Direct `[ 📄 Performer CV / Comp Card ]` launch button on VIP performer profile headers and `[ 📄 CV ]` quick action on model cards in directory.
  - Profile picture / headshot avatar frame with interactive photo switcher and local file upload (`FileReader` data URL).
  - 4-slot editorial lookbook strip (Debut, Signature 4K, Scenic Feature, and Latest Release) with in-modal swap picker.
  - 3 Presentation Presets (*Agency Comp Card*, *Executive Filmography Dossier*, *Classic Print Resume*) with zero-chrome `@media print` A4/Letter PDF export, Markdown copy, and JSON dossier download.
- [x] **InTheCrack Mutually Exclusive Filter Bars**:
  - Dynamically activates the signature **Sort by Nationality** 39-country picker when sorting by country.
  - Dynamically activates the signature **Sort by Age** picker (`18 19 20 21 22...`) when sorting by age.
  - Hides the A-Z letter jump bar while age or nationality bars are engaged, matching the InTheCrack experience.
- [x] **Cleaned Model Card Layout**:
  - Centered country flag and origin on Line 1 with hover highlight.
  - Centered birthdate and computed age on Line 2 (`Born: Feb 3, 1998 (28 years)`).
  - Omitted measurements from cards to keep the visual grid elegant and uncluttered.
  - Reduced recent release filmstrip previews from 5 to 4 items for a clean single-line fit on desktop.
- [x] **Country Filter with National Flags**:
  - Searchable dropdown in the performers toolbar with country flag icons, names, and active archive performer counts.
  - Elevated z-index stacking ensuring dropdown renders cleanly above performer cards without clipping.
  - One-click filter to display performers exclusively from any origin country (e.g. Latvia, United States, Czech Republic, International).
  - Clickable country badges on performer cards and VIP detail pages to instantly filter the directory.
- [x] **Country Flag Dropdown Editor**: Searchable dropdown list with country flags and country names in the Performer Profile Editor modal.
- [x] **Automated Performer Metadata Enrichment (StashDB + Wikidata)**:
  - Multi-tiered provider architecture in `server/providers/performers.js` cascading StashDB GraphQL API (`searchPerformers`) into Wikidata Open API (`searchPerformer`).
  - Fetches exact birthdates, date of death (for lifespan freezing), measurements (`32A-24-34`), country of origin (with flag resolution), and stage aliases.
  - Interactive **"✨ Auto-Fill Info"** button in Performer Profile Editor modal with live loading feedback, instant age preview recomputation, and visual confirmation toast/banner.
  - REST endpoints: `GET /api/performers/lookup?name=...` and `POST /api/performers/enrich-all`.
  - Batch command-line utility `scripts/enrich_performers.js` with `--dry-run` and `--force` options to automatically scan and backfill missing performer metadata across the entire database.

### InTheCrack Collections Architecture (`#/collections`, `#/collections/1..7`)
- [x] **InTheCrack Collections Switcher Bar**:
  - Top navigation pill bar (`📁 All Collections`, `📸 #1 Photo Sets`, `🎬 #2 4K Videos`, `👑 #3 Performers (A-Z)`, `🎂 #4 Sort by Age`, `🌍 #5 Nationalities`, `🏝️ #6 Exotic Destinations`, `👭 #7 Lesbian`) with active ruby glow.
  - Consistent across all collection views for instant 1-click switching with zero page reloads.
- [x] **Collections Hub Portal (`#/collections`)**:
  - Overview showcase cards for all 7 signature collections detailing release volume, performer counts, and direct entry points.
- [x] **Collection #1: Photo Sets (`#/collections/1`)**: Dedicated high-res photo gallery collection with Switcher Bar.
- [x] **Collection #2: 4K Videos (`#/collections/2`)**: Dedicated 4K cinema video collection with Switcher Bar.
- [x] **Collection #3: Performers A-Z (`#/collections/3`)**: Dedicated alphabetical performer archive with Switcher Bar.
- [x] **Collection #4: Sort by Age (`#/collections/4`)**:
  - Signature single-line `SORT BY AGE: [ALL] 18 19 20 21 22 23...` horizontal selector bar.
  - **No alphabetical A-Z jump bar** (exclusive age navigation matching InTheCrack Collection 4).
  - Dedicated active age hero statistics, release counts, and dual Performers / Studio Sets tabs.
- [x] **Collection #5: Nationalities (`#/collections/5`)**:
  - Signature 39-country nationality picker bar with national flags, live country search, and active cyan glow.
  - Active country hero statistics, performer directory, and associated catalog releases.
- [x] **Collection #6: Exotic Filming Destinations Hub (`#/collections/6`, `#/destinations`, `/Region`)**:
  - Dedicated showcase for all 24 official InTheCrack filming regions worldwide (Mayan Riviera, French Polynesia, Palau, Faroe Islands, Costa Rica, Croatia, New Zealand, etc.).
  - Automatic ingestion and caching of studio regions via `api.inthecrack.com/Region` with local SQLite vault aggregation (`sets.region_id`).
  - Active Region Hero card with region badges, vault release counters, and 1-click filter reset.
  - Interactive destination cards with territory badges, vault availability pills, descriptions, and sample set thumbnail filmstrips.
  - Top navigation pill switcher connecting all 7 collections seamlessly.
- [x] **Collection #7: Lesbian & Multi-Performer Auto-Classification (`#/collections/7`, `#/lesbian`, `#/sets?tag=lesbian`)**:
  - Scanner (`server/scanner.js`) and database (`server/db.js` `syncLesbianCollectionForSet`) automatically detect when 2 or more performers appear in a set (via folder name, `meta.json`, `.nfo` `<actor>` tags, official InTheCrack catalog lookup, or AI Face Recognition `[+ Add as Co-Star]`) and assign the set to the **Lesbian** (`#lesbian`, `#duo` / `#trio`) collection while removing any contradictory `#solo` tag.
  - Dedicated `#/collections/7` (`#/lesbian`) collection view, `👭 Lesbian` filter pill in the Sets toolbar, `👭 Lesbian` card badges, and Missing Sets Gap Analysis support (`3` local vault releases + `94` missing official Lesbian duo releases).
- [x] **Performer Physical Specs & Biometrics Sync (`/Model`)**:
  - Ingestion from `api.inthecrack.com/Model` caching 678 official studio models (`cache/metadata/models.json`).
  - Automatic synchronization of local performers: height (cm + ft/in), weight (kg + lbs), ethnicity, birthdate, country, and official subscriber rating (`itc_rating`).
  - VIP Performer Profiles display studio rating badges (`★ 9.61 Studio Rating`), physical specs pills, and a direct `⚡ Sync Studio Stats` button.
  - Performer Profile Editor modal features fields for height, weight, ethnicity, and auto-sync capabilities.
  - Batch synchronizer in Settings (*Performer Physical Stats & Biometrics*) with live summary.
- [x] **Authentic Editorial Scene Synopses & Multi-Clip Breakdown (`/Collection/:id`)**:
  - Direct retrieval of multi-clip breakdowns from `api.inthecrack.com/Collection/:id` cached under `cache/details/`.
  - Parses scene chapters: titles, durations (`formatDuration()`), scene numbers, and rich editorial writeups.
  - Populates authentic studio descriptions into local SQLite sets database and local `meta.json` files.
  - Set Detail pages render a dedicated **Multi-Scene Breakdown** card with scene badges, timestamps, and chapters.
  - Header actions include `🎬 Official Scenes` for on-demand 1-click single set synchronization.
  - Batch synchronizer in Settings (*Editorial Scene Synopses & Multi-Scene Breakdown*) with live summary.
- [x] **Unified Router & Cache Resilience**:
  - Robust regex router matching both singular (`/collection/:id`) and plural (`/collections/:id`), normalized trailing slashes, and query params.
  - Cache-busting script queries (`?v=3.4`) and Express `Cache-Control: no-store` headers to eliminate stale browser caching issues.

### VIP Model Profile Pages (`#/models/:slug`)
- [x] **Cinematic VIP Header**: Immersive full-width hero backdrop with gradient vignette and breadcrumb navigation.
- [x] **Performer Statistics Strip**: Floating glass strip detailing Total Sets, Photo Sets, 4K Videos, Total Stills, Video Run Time, and Average Rating.
- [x] **Smart Avatar/Banner Fallback**: Automatic selection of the latest release cover thumbnail when custom avatars are unassigned.
- [x] **Signature Tags Strip**: Clickable tag chips indicating top attributes for that performer with set frequency counts.
- [x] **Portfolio Releases Tab Navigation**:
  - Filter tabs for *All Releases*, *Photo Sets*, and *4K Videos*.
  - Inline search, sorting, and Release Year Quick-Jump bar (`ALL`, `2026`, `2025`...) within performer's catalog.
  - **Single Number Set Cards**: On profile pages, cards cleanly display just `#Number` (e.g. `#1910`, `#100`) without redundant model name repetition.
- [x] **Release Year Quick-Jump Bar & Multi-Field Sorting (Catalog & Profiles)**:
  - Dynamic release year quick-jump bar aggregating available release years via `GET /api/years`.
  - Multi-criteria sorting (Newest, Oldest, Highest Rated, Most Views, Set Number #).
  - Fast reset filter buttons and active filter counters.
- [x] **"Discover More Performers" Section**: Recommended resident models at the bottom of profile pages.
- [x] **Performer Profile Editor**: Modal dialog to live-edit display name, origin country (with flag dropdown), birthdate, measurements, biography, and custom avatar/banner paths.
- [x] **Performer Birthdate & Age Calculation**:
  - SQLite database migration adding `birthdate` column to `models` table.
  - Robust `PATCH /api/models/:id` endpoint handling birthdate validation and persistence.
  - Interactive HTML5 date picker in the profile editor with dynamic live age badge preview (`🎂 X years`).
  - Dynamic age calculation accounting for leap years and exact month/day boundaries.
  - Automatic `🎂 Born: [Date] (X years)` badge on model directory cards and cinematic VIP profile headers.
  - **Deceased Performer Lifespan & Age Freezing**: Added `deathdate` column to freeze age at date of death (`deathdate - birthdate`), tasteful `🕊️ IN MEMORIAM` badges, black & white monochrome avatar filters (`grayscale(100%)`), date-of-death picker in editor modal, and lifespan display (`19xx – 20xx (Aged X)`).
- [x] **Configurable Gallery Date Format Preferences**:
  - User-configurable date format in Settings modal (`⚙ Settings > 🎨 Display Preferences`).
  - Supports `MM-DD-YYYY`, `MM/DD/YYYY`, `DD-MM-YYYY`, `DD/MM/YYYY`, `YYYY-MM-DD`, `MMM D, YYYY`, and `D MMMM YYYY`.
  - Live interactive preview showing formatted release dates and birthdates.
  - Persisted in browser `localStorage` and dynamically applied across all sets, cards, and profile views.

### Set Titles & In-Place Editing
- [x] **Standardized Set Title Pattern**: Database and scanner normalization to `#Number Model Name` (e.g. `#1910 Alexis Crystal`).
- [x] **Calculated Performer Age at Shoot / Release Date**:
  - Dynamically calculates performer age when the shoot was released based on `models.birthdate` and `sets.release_date`.
  - Clean `Released:` label with formatted date (`formatDate()`) replacing verbose `Release Date:`.
  - Subtle gold chip (`Age: 27`) on performer portfolio cards (`#/models/:slug`) and set cards.
  - Dedicated `🎂 Age at Shoot: X years` specification on Set Detail pages (`#/sets/:slug`), supporting multi-performer co-star age breakdowns.
  - Immediate dynamic recalculation when editing release date or performer birthdate with zero database desynchronization.
- [x] **Editable Release Date**:
  - Interactive date badge next to *Released:* on set detail pages.
  - Inline HTML5 calendar date picker (`<input type="date">`) with keyboard shortcut support (<kbd>Enter</kbd> to save, <kbd>Escape</kbd> to cancel).
  - REST endpoint `PATCH /api/sets/:id` with instant SQLite persistence.
- [x] **Inline Rating Modifier**:
  - Interactive 5-star rating widget on Set Detail page with hover preview and click-to-save.
  - Numeric score badge updating in real-time (`★ 4.80`).
- [x] **Inline Title & Description Editing**:
  - In-place title editor with pencil toggle (`✏`), <kbd>Enter</kbd> / <kbd>Escape</kbd> shortcuts, and instant persistence.
  - In-place editorial synopsis editor with textarea and quick save/cancel controls.
- [x] **Manual Tagging Management**:
  - "+ Add Tag" toggle button opening an inline input form with category selector.
  - Real-time autocomplete dropdown matching existing catalog tags.
  - Instant chip injection with category styling, confidence indicator, and one-click deletion (`&times;`).
- [x] **Video-Exclusive Quality Tags**:
  - Quality tags and resolution badges (`4K`, `1080p`, `720p`, `60fps`) are strictly scoped to video and hybrid releases.
  - Photo sets omit video resolution badges on cards and detail pages, displaying actual still counts instead.
  - Backend and AI queue automatically exclude video quality terms from picture galleries.

### File Uploads & Local Media Management
- [x] **Direct Image Upload for Models**:
  - Interactive drag-and-drop avatar and banner image uploader in the *Edit Performer Profile* modal.
  - Native base64 streaming with backend disk persistence (`/media/models/<slug>/avatar.<ext>`) and live preview.
- [x] **Manual Set Re-scanner**:
  - Dedicated "↺ Re-scan Set" action on set detail pages.
  - Endpoint `POST /api/sets/:id/rescan` to re-sync media items, frame counts, thumbnails, and resolution on demand.
- [x] **Performer Stage Aliases**:
  - Dedicated `aliases` column in `models` table with automatic database migration.
  - Stage name / spelling aliases editable in profile modal and displayed on VIP model headers.
  - Full-text search matching across performers directory (`/models?search=...`) and set catalog (`/sets?search=...`).

### AI Tagging & Vision Synopsis
- [x] **WD14 ONNX Computer Vision Tagger**: Automatic tag classification across general, character, and visual style categories.
- [x] **Ollama Local LLM Editorial Writer**: Automated editorial release synopses based on tags and video resolution.
- [x] **Background Job Queue**: Multi-set asynchronous tagging queue with real-time status polling.

### Multi-Performer Releases & Catalog Scaling
- [x] **Relational Multi-Performer Support (`set_models` Junction Table)**:
  - Database schema migration introducing `set_models` table linking sets to multiple models with auto-populating migration.
  - Multi-performer scanner detecting title patterns (e.g. `#1910 Model A & Model B` or `Model A and Model B`) and binding releases to each respective performer record.
  - Set cards, detail views, and hero banners cleanly link to all co-stars without creating artificial combined performer profiles.
- [x] **Infinite Scrolling & Smooth Batch Loading**:
  - Sets catalog (`#/sets`) implements high-performance `IntersectionObserver` infinite scrolling replacing hard limits.
  - Batch pagination (36-48 items per slice) with bottom sentinel, dynamic DOM append, and "Loaded all X releases" footer indicator.
- [x] **Dedicated Home (`#/`) & Featured Leaderboard (`#/featured`) Split**:
  - **Home Page (`#/`)**: Features the latest studio release hero banner, 5 latest Ultra-HD Photo Sets, 5 latest 4K Cinema Videos, and an Archive Overview quick-explore stat strip.
  - **Featured Page (`#/featured`)**: Highlights the **Top 5 performers** filtered by most releases (`set_count DESC`), all rendered in consistent luxurious spotlight showcase cards with Olympic metallic avatar rings (Gold for #1, Silver for #2, Bronze for #3), rank badges, full metadata, metrics strip, and recent release filmstrip previews.
  - Top navigation bar cleanly separates "Home" and "Featured" views with active route indicators.
- [x] **InTheCrack Upcoming Drops & Scheduled Sets Carousel (`#/`)**:
  - Live reverse-engineered InTheCrack front page upcoming releases carousel (`https://api.inthecrack.com/Home/coming_soon`).
  - Native multi-card horizontal slider placed directly below Latest 4K 60fps Videos and above the Archive Overview.
  - Pre-cached high-resolution teaser images with zero-latency local proxy (`/api/upcoming/image/:id`).
  - Real-time countdown badges (`🎉 RELEASING TODAY`, `⚡ TOMORROW`, `⏳ In X days`).
  - Dynamic local vault correlation: detects if upcoming performers already exist in local archive, highlighting `⭐ In Vault (X Releases)` with direct 1-click links to their VIP Performer Profiles (`#/models/:slug`).
  - Interactive controls: smooth Prev (`◀`) & Next (`▶`) navigation, auto-advance with hover pause, touch swipe & mouse drag gestures, pagination dots, slide counter, and 1-click `↻ Refresh Schedule` synchronizer.
  - Fully responsive across mobile (1 card), tablet (2 cards), desktop (3 cards), and ultrawide (4 cards), with support for all 4 gallery themes.
- [x] **InTheCrack Missing Sets & Gap Analysis Engine (Grayscale Covers & Toggle)**:
  - Cross-references local SQLite archive (190 sets) against all 2,083 official releases from `api.inthecrack.com/Collection` to detect 1,874 unarchived release gaps.
  - **Enable / Disable Control & Auto-Scope Switch**: Dedicated toggle switch in Settings (*Display Preferences* tab) and an interactive 1-click pill button in the catalog toolbar (`Missing Sets: ON / OFF`) persisting state in `localStorage`. Automatically transitions `state.catalogScope` from `'vault'` to `'missing'` upon enabling.
  - **Grayscale Cover Presentation**: Missing releases display with authentic official cover art loaded via server-side cached image proxy (`/api/itc/cover/:setNumber`), styled with high-contrast grayscale (`filter: grayscale(100%) opacity(0.62)`), transitioning smoothly towards partial color on hover.
  - **3-Way Acquisition Availability Scope Filter**: Prominent segmented pill control directly in the sets-toolbar for instant 1-click filtering:
    - `[ 🌐 All Sets ]` (Unified catalog combining local vault + missing gaps).
    - `[ 🏛️ Available Sets ]` (Only sets currently archived in your local media library).
    - `[ ⚠️ Missing Sets ]` (Only unarchived gap releases missing from your library to prioritize acquisition).
  - **Performer Discography Completion**: Profiles feature an archive completion progress bar (e.g. `2 / 13 Releases Archived — 15% Complete`) and sub-tabs (`In Vault`, `Photos`, `Videos`, `Missing Gaps`, `Discography`).
  - **Missing Release Details Modal**: Interactive modal showing official set number, shoot dates, filming locations, photo counts, video runtimes, a toggle between Grayscale and Full Color cover preview, a copy release name shortcut, and direct links to InTheCrack.com.
- [x] **Official InTheCrack Studio Cover Scraping & Auto-Ingestion**:
  - Direct scraping and caching of official high-resolution studio poster covers from InTheCrack's CDN (`api.inthecrack.com/image/resize/images/posters/collections/${padded}.jpg?w=800` and master fallback).
  - **Batch 1-Click Sync**: "🖼️ Sync Official Covers" and "🔄 Force Re-download" in Settings (*Official Metadata & Dates*) syncing all vault releases with numerical set numbers (209 sets) and updating local `meta.json` files.
  - **Automated Scanner Ingestion**: Automatic assignment of official studio poster covers during folder scans and single-set rescans whenever a valid `set_number` is detected.
  - **Single Set Detail Action**: "🖼️ Official Cover" button in set detail header actions to immediately pull and assign official studio art on demand.
  - **Resilient Fallback Proxy (`/api/itc/cover/:setNumber`)**: High-speed disk-cached proxy under `cache/thumbs/itc_covers/` with seamless fallback to set's generated thumbnail if remote CDN is unreachable.
- [x] **Official InTheCrack Direct Asset Scraping & Integration Pipeline**:
  - **Toggleable Asset Scraping Controls**: Settings pipeline toggles (`scrapeContactSheets`, `scrapeSampleStills`) for on/off control over automatic background contact sheet and sample stills downloading.
  - **Instant 10-Column Contact Sheet Hover Scrubber**:
    - Direct reverse-engineered scraping of official InTheCrack video contact sheets from `api.inthecrack.com/FileStore/images/ContactSheets/{clipBaseName}.jpg`.
    - Local disk caching under `cache/metadata/itc_assets/contact_sheets/` and high-speed API routes `GET /api/itc/contactsheet/:setNumber` and `GET /api/itc/contactsheet/:setNumber/:clipNumber`.
    - Hardware-accelerated `<canvas>` multi-row sprite scrubber mapping mouse hover across 120–140 chronological video frames with zero server CPU/ffmpeg video decoding overhead.
    - Graceful automatic fallback to local 5-point webp scrubber if contact sheet is not yet cached.
  - **15-Still Master Preview Gallery & Filmstrip**:
    - Scrapes and serves all 15 authentic uncompressed sample stills from `api.inthecrack.com/FileStore/images/gallerysamples/{setNumber}/{setNumber}_{pad3}.jpg`.
    - Manifest endpoint `GET /api/itc/samples/:setNumber` and cached binary proxy `GET /api/itc/sample/:setNumber/:index`.
    - Responsive 15-photo preview grid integrated into Set Detail pages and Gap Analysis Unarchived Release modals with 1-click fullscreen Lightbox navigation.
  - **1400w Ultra HD Master Posters Upgrade**:
    - Upgrade pipeline pulling 1400w Ultra HD master posters from `api.inthecrack.com/image/resize/images/posters/collections/{padded}.jpg?w=1400` with raw master asset fallback.
    - REST endpoint `POST /api/itc/upgrade-covers` and 1-click **"✨ Upgrade to 1400w Master Posters"** action in Settings (*Official Metadata & Dates*) with real-time progress toast.
  - **HTML5 Player Scene Chapter Drawer & Timeline Markers**:
    - Endpoint `GET /api/itc/chapters/:setNumber` calculating cumulative timeline boundaries, durations, scene titles, descriptions, and contact sheet thumbnails.
    - Visual chapter notches along the video scrub-bar and collapsible Scene Chapters drawer with 1-click seeking.

### Client UX & Lightbox
- [x] **Full-Featured Photo Lightbox**: Zoom in/out, pan, keyboard arrows, auto-advancing slideshow, fullscreen mode, and bottom filmstrip scrubber.
- [x] **Playback State Preservation**: Automatic video timestamp checkpointing in `localStorage` with prompt to resume playback.
- [x] **Dual Favorites Hub (`#/favorites`)**: Tabbed bookmarking for *Saved Releases* and *★ Favorite Performers*.

---

## 📌 Active & High-Priority Next Steps

### 1. Universal Multi-Studio Metadata & Release Date Engine (Hybrid StashDB + Local EXIF)
- [x] **Hybrid Metadata Provider Architecture (`server/providers/`)**:
  - **InTheCrack Direct Provider (`server/providers/inthecrack.js`)**: Direct connection to `api.inthecrack.com/Collection` for all 2,083 releases (zero API key required, 100% offline cache).
  - **StashDB GraphQL Provider (`server/providers/stashdb.js`)**:
    - Connect to open StashDB GraphQL API (`https://stashdb.org/graphql`) for studios without public APIs (**Digital Desire**, **MetArt**, **Vixen**, **Evil Angel**, etc.).
    - Query scenes and releases by studio name and performer/title; fetch exact official release dates, descriptions, and performer line-ups.
    - Persistent disk caching in `/cache/metadata/stashdb/` to prevent redundant network calls.
  - **Local Media & EXIF Inspector (`server/providers/local_media.js`)**:
    - 100% offline fallback when network/APIs are unavailable.
    - Extracts `DateTimeOriginal` / `CreateDate` EXIF tags from original high-resolution photo JPEGs.
    - Extracts MP4 container `creation_time` and `quicktime:creation_date` via `ffprobe`.
    - Automatically falls back to earliest preserved file modification/birth timestamp, guaranteeing no set defaults to the directory scan date.
  - **Provider Coordinator & Studio Routing (`server/providers/index.js`)**:
    - Automatic studio detection from folder names (e.g. `[Digital Desire]`, `DD_...`, `#1058 ...`).
    - Cascading priority: `meta.json` override → Direct Studio API (InTheCrack) → StashDB GraphQL → Local EXIF/Container timestamps → Scan date fallback.
  - **Database Schema Enhancements**:
    - Add `studio` column (`TEXT DEFAULT 'InTheCrack'`) and `metadata_source` column (`TEXT DEFAULT 'local'`) to `sets` table in SQLite with safe migrations.
    - Display studio branding badges across Set Cards and Set Detail headers.
  - **Settings UI Integration**:
    - Expand Settings Modal ("Official Metadata & Dates" tab) with a **StashDB Integration Card**: API Key input field (link to StashDB.org), connection status indicator, and local EXIF fallback toggle.

### 2. Video Playback & Cinema Player Innovations
- [x] **Universal Interactive Hover Video & Photo Scrubber Settings**:
  - Ingestion pipeline using ffmpeg to extract 5 equidistant keyframe stills from 4K videos (`0%`, `20%`, `40%`, `60%`, `80%`) saved into `/cache/thumbs/sets/<slug>/scrub_%d.webp` with mirroring to `/cache/thumbs/<setId>/`.
  - On-demand server route in `server/app.js` generating missing scrub frames dynamically.
  - Dynamic card hover scrubbing: as cursor moves across any video or photo set card, thumbnail instantly swaps between contact sheet frames or keyframe stills with frame preloading on enter.
  - Multi-segment active position indicator bar (`si-indicator`) dynamically rendering segment indicators corresponding to configured steps.
  - **Configurable Scrubber Target Mode**: Settings UI selector for `Both Photos & Videos`, `Videos Only`, `Photos Only`, or `Disabled` (`state.scrubberMode`).
  - **Configurable Scrubber Step Granularity**: Settings UI selector for step density (`state.scrubberSteps`):
    - `10% Step (10 Columns / Segments)` — Standard fine-grain precision.
    - `20% Step (5 Columns / Segments)` — Fast 5-step quick preview.
    - `5% Step (20 Columns / Segments)` — Micro 20-step high precision keyframe inspection.
    - `25% Step (4 Columns / Segments)` — Broad 4-quarter preview.
- [ ] **Keyboard Shortcuts for Video Player**:
  - <kbd>Space</kbd> / <kbd>K</kbd>: Play / Pause
  - <kbd>J</kbd> / <kbd>L</kbd>: Seek backward / forward 10 seconds
  - <kbd>F</kbd>: Toggle Fullscreen
  - <kbd>M</kbd>: Toggle Mute
  - <kbd>[</kbd> / <kbd>]</kbd>: Decrease / increase playback speed (0.25x to 2x)
- [ ] **Continuous Playback & Sequence Queue**:
  - "Play All Videos by Performer" mode.
  - Auto-play next release in sequence upon video completion with customizable countdown.
- [ ] **Picture-in-Picture (PiP) Floating Mini-Player**:
  - Float playing video in a draggable corner viewport while continuing to browse photo sets and model profiles.
- [ ] **Timestamp Bookmarks & Chapter Markers**:
  - Allow user to bookmark specific highlight timestamps in a video with custom labels and thumbnail snapshots.

---

## 🎯 Medium-Term Roadmap

### 2. Smart Discovery, Geolocation & AI Computer Vision
- [x] **Interactive Global World Map Explorer (`#/map`)**:
  - Full-screen interactive dark-mode map (Leaflet.js with CartoDB Dark Matter / vector SVG) plotting geographic pins for all shoot locations worldwide.
  - Smart marker clustering (e.g. `Riga (85)`, `Prague (140)`, `Miami (30)`) that smoothly expands into individual pins upon zooming in.
  - Floating glass release preview popups with cover thumbnail, release title, performer names, runtime, and 1-click launch to player/lightbox.
  - Filter pins dynamically by Performer, Year, Studio, or Media Type (Photo Sets vs 4K Videos).
  - Interactive Collection #6 (`#/collections/6` & `#/destinations`) integration with instant pin-click filtering for the release list below, active location pill banner, and one-click reset.
- [ ] **Editable Shoot Location & City Autocomplete Engine**:
  - In-place location badge and editor on Set Detail page (`📍 Riga, Latvia` or `📍 + Add Location`) with pencil edit toggle.
  - SQLite schema update adding `location_name`, `latitude`, `longitude`, `city`, and `country_code` columns to `sets` table.
  - Fast search-as-you-type city geocoding autocomplete (e.g. typing "Prague" auto-attaches `50.0755, 14.4378` without looking up coordinates).
  - Mini interactive pin-dropper popup map for manual precision positioning.
  - Automatic EXIF GPS extraction fallback during directory scans when camera GPS headers are present.
  - Catalog multi-select batch location assigner for multi-shoot travel sets and villa sessions.
- [ ] **Visual Similarity Engine ("Find Similar Stills / Sets")**:
  - Compute lightweight visual embeddings (MobileNet/CLIP) via ONNX Runtime for photo stills.
  - "Find Visually Similar" button in lightbox to discover matching poses, outfits, and lighting styles across all 25,000+ photos.
- [ ] **Natural Language & Mood Search**:
  - Semantic text search querying tags, descriptions, and visual metadata (e.g. "outdoor sunlight", "black lace", "studio solo").
- [x] **Standardized Local Model Support & Studio Integration (`server/ai/describer.js` & `#settingsModal`)**:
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
  - **InTheCrack Persona & Tone Preset**: High-detail, sensual, anatomically articulate editorial tone with chapter-by-chapter pacing and camera shot breakdowns (`temperature: 0.70`, `num_predict: 220`).

### 3. Next-Gen VIP Performer Profile Pages Overhaul
- [x] **VIP Header Decluttering & 1-Line Frequent Co-Stars Pill**:
  - Stripped redundant filler badges (`RESIDENT EXCLUSIVE`, `VERIFIED ARCHIVE`, and marketing quality strings) for an uncluttered editorial look.
  - Omitted boilerplate placeholder bio paragraphs when unedited, allowing the visual layout to breathe.
  - Implemented sleek 1-line **✨ Frequent Co-Stars** chip row dynamically aggregating shared releases from `set_models` with country flags and click-to-view navigation (hidden automatically for solo-only models).
- [x] **Sequential Performer Breadcrumb Navigation & Interactive Portrait Lightbox**:
  - Added `‹ Prev` and `Next ›` sequential performer navigation pills with `X/Y` directory position indicator in the VIP breadcrumb bar.
  - Made the VIP portrait avatar clickable (`.clickable-avatar` with hover zoom indicator `🔍`) and added a `🖼️ Cover Gallery` action button opening the performer's portrait, backdrop, and all release cover artworks in the Fullscreen Lightbox.
  - Made Floating Statistics Strip tiles (`Total Sets`, `Photo Sets`, `4K Videos`, `Run Time`) interactive 1-click portfolio tab filters with active indicators.
- [x] **"Signature Release" Spotlight Banner**:
  - Single prominent showcase card featuring the performer's top-rated or latest flagship 4K release above the portfolio grid to establish an immediate visual focal point.
  - Upgraded Spotlight media preview with full 10-column official Contact Sheet scrubbing (`data-set-number`) and user-configured scrubber target mode (`state.scrubberMode`) & step granularity (`state.scrubberSteps`).
- [x] **Always-Available Discography Completion Bar & Portfolio Toolbar Polish**:
  - Automatic background gap check for each performer displaying the **InTheCrack Archive Completion** progress bar (`✓ Owned in Vault`, `⚠️ Unarchived Official Releases`, `🌐 Full Discography`), deduplicated to delegate interactive scope switching cleanly to the single authoritative `.portfolio-tabs` bar directly below.
  - Portfolio toolbar upgraded with search input focus/caret preservation, 1-click clear (`×`) button, `#set` / title / location matching, and an inline Grid Density switcher (`⊞ | ⊟ | ▦`).
- [ ] **Cinematic Ambient Hero Reel & Ken Burns Slideshow**:
  - Dynamic slow-panning Ken Burns crossfade of model's master stills and optional 10-second muted looping 4K teaser reel.
- [ ] **Compact Signature Stills Filmstrip (Single-Line Highlight Reel)**:
  - Subtle single-line horizontal preview strip (5–6 curated master shots) or optional "Stills" tab, keeping the main profile clean, lightweight, and uncluttered.
- [x] **Interactive Chronological Career Timeline & Age Progression**:
  - Visual timeline charting releases from debut shoot to present day, displaying age-at-shoot badges (`Age 19` → `Age 28`), career horizon metrics, chronological/reverse sorting, and direct jump anchors.
- [x] **Interactive Physical Dossier & Career Milestone Badges**:
  - Structured dossier card (measurements, height, weight, ethnicity) + accolade badges (*Studio Debut*, *Century Club / Archival Titan*, *4K Cinema Master*, *Studio Resident*, *Hall of Fame / Premier Rating*, *Co-Star Chemistry*).
- [x] **Performer Versus / Co-Star Comparison**:
  - Side-by-side and concentric performer comparison via the **Duo Chemistry Matcher** & **5-Axis Anthropometrics Radar** on Performer Profiles and Collection #7 Multi-Model Sets, with interactive Co-Star / Vault Performer selector, shared release counts, crown-to-crown height delta (`Δ cm / in`), WHR harmony, and pairing archetype badges.
- [x] **Performer Talent CV, Studio VIP ID Card, Hall of Fame Certificate & Magazine Cover Studio (`client/js/cv_generator.js`, `client/css/cv_generator.css`)**:
  - **6 Interactive Templates**: 🌟 *Agency Comp Card*, 🎬 *Executive Filmography*, 📄 *Classic Print*, 🪪 *Studio VIP ID / Work Card* (Vertical Lanyard Pass & Horizontal CR80 Badge with 4 security themes, biometric grid, QR matrix, barcode, and reverse clearance pass), 🏆 *Top 5 Featured Stars — Hall of Fame Award Certificate* (Landscape Diploma & Portrait Plaque with 4 ornamental finishes, Top 5 Featured Stars switcher, rank-aware honorifics `#1`–`#5`, 5-pillar career metrics, 3-still career triptych, and embossed 24K gold seal), and 📰 *Luxury Editorial Magazine Cover & 2-Page Spread* (auto-detected studio masthead, 3 layout modes including 2-page Inside Editorial Spread, 4 foil themes, 1-click cover art cycler, focal framing selector, editable headlines/teasers, and retail UPC barcode).
  - **Single-Page Print & Hi-DPI PNG Export**: Fixed `@media print` (`body > *:not(#cvModalBackdrop) { display: none !important; }`) for single-sheet A4/Letter output plus 2x Hi-DPI PNG download (`downloadIdCardPng`, `downloadCertificatePng`, `downloadMagazinePng`).
- [ ] **Custom Curated Collections & Playlists**:
  - User-created playlists and custom moodboards (e.g., "All-Time Best Stills", "Favorite 4K 60fps", "Latvia Studio Favorites") with custom drag-and-drop order.
- [ ] **Interactive Avatar & Banner Cropper**:
  - In-browser crop and positioning tool allowing the user to select any photo from a performer's catalog to perfectly frame their avatar or banner.

### 4. Library Management, Duplicate Cleaning & Batch Tools
- [ ] **Perceptual Duplicate & Corrupt File Detector**:
  - Scan library for identical or resized duplicate photos (using dHash / pHash) and zero-byte or unplayable video files to free SSD space.
- [ ] **Batch Metadata & Tag Operations**:
  - Multi-select set cards in catalog to bulk-apply tags, modify release years, or re-assign performers at once.
- [ ] **Kodi / Jellyfin / Stash NFO Metadata Exporter**:
  - Export and sync `.nfo` metadata and `poster.jpg` files directly into media folders for cross-platform compatibility.
- [ ] **Automated Folder Ingestion Normalizer**:
  - Web UI staging area to detect messy incoming folder names and automatically rename/restructure them into standard `#Number Performer Name` format before scanning.

---

## 💡 Long-Term & Infrastructure Considerations

### 5. UI Personalization & Power-User Controls
- [x] **Curated Theme Accents & Light Mode**:
  - Multi-theme engine supporting *Minimal Studio Light*, *Gold Luxury* (default dark), *Ruby Velvet* (crimson noir), and *Cyber Obsidian* (OLED laser cyan).
  - Header quick-toggle button with theme emoji/indicator to cycle themes in one click.
  - Interactive theme palette picker in `Settings > 🎨 Display Preferences` with color preview swatches.
  - Full persistence in browser storage (`localStorage`) with zero page-flash on initial load.
- [x] **Grid Card Density & View Scale Control (Comfortable, Compact, Dense — All Site & Per-Page)**:
  - 3 customizable view modes: **Comfortable** (default spacious 3–4 columns), **Compact** (~4–5 columns with tight padding and balanced text), and **Dense** (~6–8 columns with micro-badges and ultra-compact card bodies to maximize visible releases).
  - Dedicated UI control located exclusively in `Settings > 🎨 Display Preferences` (keeping browse headers and page toolbars uncluttered).
  - Global persistence via `localStorage` (`vault_grid_density` for site-wide default, `vault_grid_density_pages` for per-page overrides) with live per-page dropdown selectors, custom override badges, and 1-click reset to site default.
- [x] **Lazy Loading for Thumbnail Images & Skeleton Shimmer (`.media-grid` & `.itc-clips-selector-grid`)**:
  - High-performance `IntersectionObserver` lazy loading with `250px` rootMargin preloading, preventing hundreds of off-screen covers from downloading simultaneously.
  - Ultra-lightweight inline placeholder SVG data URIs (`viewBox='0 0 16 10'`) preserving card aspect ratio with zero layout shift.
  - Progressive blur-to-sharp fade-in transition (`lazy-thumb.loaded`) and animated skeleton shimmer wave effect (`lazyThumbShimmer`).
  - Seamless hover video scrubber compatibility: automatically promotes `data-src` on `mouseenter` so 5-point frame previewing starts smoothly without delay.
- [ ] **Master Keyboard Navigation (Vim & Media Center Shortcuts)**:
  - <kbd>/</kbd> to instantly focus search.
  - <kbd>G</kbd> then <kbd>H</kbd> for Home, <kbd>G</kbd> then <kbd>F</kbd> for Featured, <kbd>G</kbd> then <kbd>M</kbd> for Models, <kbd>G</kbd> then <kbd>S</kbd> for Sets.
  - Arrow keys and <kbd>Enter</kbd> to traverse media grid without mouse.

### 6. Performance, Hardware & Storage Architecture
- [x] **Hardware-Accelerated ONNX Inference**:
  - Integrated `server/ai/onnxConfig.js` resolving native DirectML (`dml` for DirectX 12 GPU on Windows) and CUDA execution providers with graceful multi-threaded CPU fallback.
  - Accelerated WD14 computer vision tagger, UltraFace detector, and ArcFace embedding extractor with 3x–5x latency reduction (~89ms vs ~432ms per inference).
  - Configurable in `Settings > 🤖 AI Preferences` with provider selector (`Auto`, `DirectML`, `CUDA`, `CPU`), live hardware status badge, and real-time GPU vs CPU benchmark tool (`/api/config/ai/benchmark`).
- [ ] **Faststart MOOV Automated Optimization**:
  - Run `ffmpeg -c copy -movflags +faststart` check during directory scan for instant progressive HTTP streaming without loading entire video index.
- [ ] **Multi-Drive Storage Health Dashboard**:
  - Visual disk space meter in Settings showing used and free capacity across all configured external storage paths.
- [ ] **Local Vault PIN / Password Lock**:
  - Optional privacy PIN code screen to unlock gallery access.
- [ ] **One-Click SQLite Backup & Restore Utility**:
  - Download or restore compressed database snapshots directly from the Settings modal.


---

## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [x] **Compound Parameterized Query Engine (`server/db.js` & `GET /api/sets`)**:
  - Multi-condition SQL CTE accumulator supporting simultaneous combinations:
    - **Studio Rating Range**: Dual slider filtering sets by official studio rating (`8.50–10.00`).
    - **Age-at-Shoot Range**: Slider filtering releases by model's exact age during filming (`18–35+`).
    - **Cast Composition**: Segmented pills for Solo, Lesbian Duo, and Group shoots.
    - **Filming Destinations**: Multi-select filtering across 39 countries and 24 exotic regions.
    - **Media Type & Resolution**: 4K Cinema, 1080p Full HD, and High-Resolution Photo Stills.
    - **AI & Anatomical Tags**: Searchable multi-tag selection with boolean `AND` / `OR` toggle.
    - **Release Date & Year Range**: Dual-ended year slider (`2007–2026`).
- [x] **Dynamic Real-Time Facet Aggregator (`GET /api/facets`)**:
  - Live facet counting endpoint computing available match counts for each filter option based on currently active filters, preventing dead-end zero-match states.
- [x] **Collapsible Filter Drawer UI & Active Filter Chips Bar**:
  - Slide-out filter panel with smooth glassmorphism backdrop, dual-range sliders, and instant live count updates.
  - Sticky active filter chips ribbon (`[ Studio Rating: ≥9.4 ★ × ]`, `[ Cast: Duo × ]`) with individual removal and 1-click `Clear All` reset.
- [x] **URL Hash & Query State Synchronization**:
  - Bi-directional synchronization of complete filter state to URL hash (`#/sets?rating_min=9.4&cast=duo&country=cz`) enabling deep linking, bookmarking, and native browser Back/Forward navigation.
- [x] **Smart Collections & Saved Filter Presets**:
  - 1-click "Save Filter Preset" modal creating named custom collections (e.g. *9.5+ Solo 4K Masterpieces*, *European Summer Shoots*), saved to `localStorage` and SQLite `user_presets`.


---

## 💃 Models Measurements Silhouette & Bust Size Visualizer

- [x] **Parametric Silhouette Spline Generator (`client/js/silhouette.js`)**:
  - Pure SVG cubic Bézier vector body curve engine mapping performer biometrics (`height`, `weight`, and explicit or derived `Bust-Waist-Hips` + cup volume) into calibrated laser silhouettes.
  - Dual Frontal Contour (with stature crown line, bust/waist/hip laser calipers, and WHR badge) + Lateral Side Profile (showing posture S-curve and natural teardrop vs. full cup projection).
- [x] **Bust Size & Cup Projection Visualizer (`renderBustSizeVisualizerSvg`)**:
  - Multi-cup lateral projection spectrum (`A` → `B` → `C` → `D` → `DD` → `F`) with the performer's active cup contour highlighted and laser apex projection caliper (`+cm / +in`).
  - Anatomical Cup Volume (`~cc / side`) & Studio Vault Cup Distribution bar chart comparing the performer's band/cup volume against the vault average.
  - Interactive Cup & Slope Simulator toolbar (`A`, `B`, `C`, `D`, `DD`, `F` + `Auto / Teardrop / Enhanced` slope) allowing live preview on both the Bust Visualizer and Parametric Body Spline with 1-click reset to actual biometrics.
- [x] **Lesbian Duo Proportions Comparison ("Chemistry Matcher")**:
  - Calibrated baseline comparison on Performer Profiles and Collection #7 Multi-Model Set Detail pages, showing crown-to-crown Height Delta (`Δ cm / in`), WHR harmony, and Pairing Archetype.
  - Supports instant switching between **Side-by-Side Calibrated** and **Concentric Contour Overlay** modes, plus an interactive Co-Star / Vault Performer comparison selector.
- [x] **Settings Panel Integration & Customization (`#silhouetteSettingsCard` in `#settingsModal`)**:
  - Master Enable/Disable switch (`vault_silhouette_enabled`) plus individual sub-module toggles for Body Contour Spline, Bust Size Visualizer, and Duo Chemistry Matcher.
  - Customizable Measurement Units (`Metric` vs `Imperial`), Bust Slope Profile (`Auto`, `Natural Teardrop`, `Enhanced Full`), Laser Contour Accent Theme (`Cyber Cyan`, `Champagne Gold`, `Velvet Rose`, `Emerald Matrix`), Duo Render Mode, and Laser Caliper visibility.


---

## 🌐 Official InTheCrack Asset Scraping & Direct Integration Pipeline

- [x] **Instant Official 10-Column Hover Scrubber (Zero CPU/FFmpeg Overhead)**:
  - Pipe pre-rendered official high-DPI Contact Sheet sprite sheets (`https://api.inthecrack.com/FileStore/images/ContactSheets/{clipBaseName}.jpg`) with 10-column CSS background position mapping.
  - Eliminates local multi-minute `ffmpeg` frame extraction on 20GB+ 4K files while delivering instant, silky-smooth 60fps hover scrubbing on video cards.
- [x] **Gap Analysis with 15 Public High-Res Sample Stills**:
  - Integrate public gallery sample photos (`https://api.inthecrack.com/FileStore/images/gallerysamples/{id}/{filename}`) into Set Detail and Gap Analysis modals.
  - Allows previewing up to 15 authentic uncompressed photo stills in full lightbox mode for any missing release before downloading.
- [x] **1-Click "Upgrade to Official Master Covers" (`Settings > 🌐 Official Metadata`)**:
  - In-app utility to batch download pristine 1400w official master posters (`https://api.inthecrack.com/image/resize/images/posters/collections/{id}.jpg?w=1400` or original raw masters) directly into local set directories.
  - Replaces blurry, generic, or legacy folder covers with studio master one-sheets.
- [x] **Scene Chapter Drawer & Timeline Markers on Local 4K Video Player**:
  - Map official collection scene breakdowns from `api.inthecrack.com/Collection/{id}` onto the local HTML5/VOD progressive cinema player.
  - Displays color-coded chapter segments on the timeline scrub bar, tooltip previews with scene titles, and an interactive slide-out **Scene Drawer** with 1-click seeking directly to scene start times.
- [x] **"Upcoming Drops" Live Calendar Widget (`/Home/coming_soon`)**:
  - Direct live scraper and local cache (`server/upcoming.js`) querying `https://api.inthecrack.com/Home/coming_soon` with 1-hour cache TTL, fallback releases (2085–2090), and performer biometrics/country cross-referencing.
  - Interactive multi-card horizontal carousel on Home view (`client/index.html` & `client/js/app.js`) with responsive card layout (1–4 cards), uncropped portrait (`2085.jpg`) vs landscape framing, ambient lighting glow, and real-time countdown badges (`🎉 RELEASING TODAY`, `⚡ TOMORROW`, `⏳ In X days`).
  - Local vault correlation badge (`⭐ In Vault (X Releases)`) with direct links to VIP Performer Profiles, header filter pills (`All Drops` vs `★ In Vault`), manual drag/swipe gestures, and auto-advance speed selector (`0s` pause to `12s`).
  - Settings Modal Tab 4 configuration: enable/disable toggle, max scheduled drops dropdown, cache TTL selector, auto-advance speed dropdown, and 1-click `⚡ Sync Schedule Now` trigger.

---

## 🤖 Supported Local LLM & Vision Models Matrix (Ollama / Local OpenAI Endpoint)

- [x] **Standardized Local Model Support & Studio Integration (`server/ai/describer.js` & `#settingsModal`)**:
  - **Tier 1 (Ultra-Fast Lightweight Editorial & Summary Chips — 1B to 4B Parameters)**:
    - `llama3.2:3b` / `llama3.2:1b`: Primary low-latency models (<2.2 GB VRAM, 80+ tok/s real-time generation on CPU/DirectML/CUDA for gallery card synopses, quick tags, and instant query parsing).
    - `qwen2.5:3b` / `qwen2.5:1.5b`: High-density edge multilingual models for international performer alias resolution and foreign title translation.
    - `phi3.5:3.8b`: Compact high-reasoning instruction model with strict JSON formatting compliance for metadata synthesis in memory-constrained environments.
  - **Tier 2 (Flagship Editorial Prose, Deep Biographies & Reasoning — 7B to 14B Parameters)**:
    - `llama3.1:8b-instruct`: Flagship workhorse for deep performer biographies, career retrospectives, co-star chemistry commentary, and awards contextualization.
    - `phi4:14b`: Advanced synthetic-data reasoning model (14B) delivering elevated editorial prose, classical atelier critiques, and deep narrative retrospectives.
    - `mistral:7b-instruct` / `mistral-nemo:12b`: High-coherence reasoning for long-form narrative arcs, cinema scene progression breakdowns, and sensual tone-tagged editorial copy.
    - `qwen2.5:7b-instruct` / `qwen2.5:14b-instruct`: State-of-the-art multilingual engine for translating European, Czech, Hungarian, and Japanese muse profiles and production notes.
    - `deepseek-r1:8b` / `deepseek-r1:14b`: Chain-of-thought reasoning model for complex co-star relationship graphs, multi-model chemistry analysis, and catalog anomaly audits.
  - **Tier 3 (Multimodal Vision-Language Models — Direct Keyframe & Cover Inspection)**:
    - `llama3.2-vision:11b`: Flagship multimodal model for direct inspection of release covers and video keyframes (detecting lingerie fabrics, architectural interior settings, lighting styles, and pose geometry without external taggers).
    - `llava:7b` / `llava:13b`: Classical open vision-language model for zero-shot pose and scene description.
    - `minicpm-v:8b`: High-efficiency multimodal model with superior OCR, watermark detection, and spatial detail recognition.
  - **Tier 4 (Vector Embedding Models for Semantic Catalog Search)**:
    - `nomic-embed-text`: Matryoshka 768/512/256-dim embeddings for natural language semantic search across set descriptions, performer bios, and tags.
    - `bge-m3`: Dense multilingual embeddings for cross-studio federated semantic retrieval.
    - `all-minilm-l6-v2`: Ultra-compact 384-dim embeddings for instant CPU-only vector similarity search.
  - **InTheCrack Persona & Tone Preset**:
    - High-detail, sensual, anatomically articulate editorial tone with chapter-by-chapter pacing and camera shot breakdowns (`temperature: 0.70`, `num_predict: 220`).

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
    - Serialized verification payload stored under key `studio_age_verified`: `{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "InTheCrack" }`.
    - Configurable Expiration TTL (Default 30 Days; selectable options for *Session-Only*, *24 Hours*, *7 Days*, *30 Days*, *90 Days*, or *Permanent / Device Remembered*).
    - Proactive expiration check on application boot: compares `Date.now() > record.expiresAt`; automatically wipes expired consent and re-activates the modal gate.
  - **Zero-Flicker Instant Blocking Pipeline**: Synchronous inline head-script check executed prior to first DOM paint to prevent momentary flash of adult thumbnails or video clips during initial page load.
  - **Settings Modal Integration (Display & Vault Preferences Tab)**:
    - Master toggle to enable/disable the Age-Verification Gate (for private offline single-user vaults vs shared LAN environments).
    - Expiration duration selector dropdown to adjust consent TTL.
    - 1-Click `Reset Verification Status` button to instantly revoke stored consent and test/preview the gate modal.
  - **Cross-Studio Shared Standard**: Reusable modular component deployable identically across all 9 studio vaults and the central StudioGateway portal hub.

---

## 💻 Standalone Desktop Application & Cryptographic Licensing System

- [x] **Private Studio Licensing Center Web App (`C:\Users\User\Desktop\StudioLicensing`)**:
  - [x] **Complete Out-of-Tree Security Isolation**: Lives completely outside `AdultSite` and other studio repositories to prevent accidental commits or bundling in client releases.
  - [x] **Cryptographic Engine (`keygen_core.js`)**: Ed25519 asymmetric keypair auto-generation (`private_key.pem` and `public_key.pem`), Crockford Base32 encoding, and signature verification with zero external dependencies (Node.js standard library only).
  - [x] **Web App Server (`server.js`)**: Lightweight HTTP server listening on port `3099`, serving static dashboard assets and JSON API routes (`/api/status`, `/api/keys/generate`, `/api/keys/ledger`, `/api/keys/verify`, `/api/keys/revoke`, `/api/keys/export`).
  - [x] **Admin Dashboard UI (`public/index.html`, `public/style.css`, `public/app.js`)**:
    - **Vault Catalog Selector**: Support for all 9 Primary Studio Vaults (`ITC`, `DD`, `MET`, `TW`, `GMP`, `GW`, `CV`, `WLT`, `PH`), all 20 Dedicated Single-Performer Portals (`JSAT`, `APEA`, `ELOV`, `AMAC`, `MMAL`, `ALOP`, `SJEN`, `KKRO`, `NSTA`, `JSTE`, `JJAY`, `CHOP`, `LBEL`, `TPAT`, `MAZU`, `ATEX`, `ACHE`, `ZAFI`, `ADAR`, `JCOV`), and `ALL` Master All-Access Pass.
    - **License Tier Selector**: VIP Lifetime (`VIP`), Standard Edition (`STD`), 30-Day Evaluation (`TRL`), and Developer Pass (`DEV`).
    - **Licensee & Audit Tracking**: Recipient name, notes, and timestamped issue records.
    - **1-Click Generation & Clipboard Copy**: Instant key generation with Crockford Base32 format (`ITC-VIP-XXXX-YYYY-ZZZZ-WWWW`) and one-click copy feedback.
    - **Live Key Verification Tester**: Built-in test sandbox to validate any key against the public cryptographic rule without switching tools.
    - **Persistent Audit Ledger (`ledger/keys_ledger.json`)**: Live audit table showing all issued keys, vault badges, timestamps, recipients, and one-click revocation.
  - [x] **1-Click Windows Batch Launcher (`Start_Keygen_Studio.bat`)**: Launches the licensing web app server and automatically opens `http://localhost:3099` in the default browser.

- [x] **InTheCrack Dual-Mode Client Activation Gate (`server/license.js` & `#activationModal`)**:
  - [x] **Dual-Mode Activation Engine (`server/license.js`)**:
    - **Dev Master Password Mode**: Instant activation using `DEV-TEST-2026` for rapid testing and development.
    - **Offline Product Key Mode**: 100% offline verification of `ITC-VIP-...` serial keys against the embedded public key, requiring zero internet connectivity.
  - [x] **Backend Activation Endpoints (`server/app.js`)**:
    - `GET /api/license/status`: Returns current activation status, tier, vault code, and licensee info.
    - `POST /api/license/activate`: Accepts either the master password or a cryptographic product key, verifies it, and stores the activation state.
    - `POST /api/license/deactivate`: Clears the stored license token and resets vault to locked state for testing.
  - [x] **Persistent Storage**: Stores activation state in SQLite settings table and local client storage (`data/license.json`) so activated vaults remain unlocked across reboots.
  - [x] **Luxury Glassmorphic Activation Gate Modal (`client/index.html`, `client/js/activation_gate.js`)**:
    - High-impact modal that checks activation state on page load. If not activated, locks access and prompts for product key or master dev password.
    - Input with automatic uppercase formatting and hyphens, live status alerts, and 1-click unlock.
  - [x] **Settings Modal Integration**: Dedicated *Product Activation & Licensing* card in Settings Tab 3 / Display Preferences displaying active license badge (`VIP LIFETIME`, `DEV MASTER`, etc.) and a button to re-test or change license.

- [x] **Standalone Desktop Packaging (.exe / NSIS Installer)**:
  - [x] Standalone desktop wrapper configuration utilizing Tauri v2 + WebView2 (~2.54 MB NSIS installer, <25 MB RAM idle).
  - [x] Compiled `StudioVault_1.0.0_x64-setup.exe` in `StudioPortalDesktop/src-tauri/target/release/bundle/nsis/`.
  - [x] First-run product key / Dev Master passphrase activation gate integrated directly into the desktop client.
