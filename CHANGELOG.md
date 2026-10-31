# Changelog — Studio Archive

All notable changes, fixes, and feature additions to the Studio Archive local media vault are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased]

### Added
- **Set Details Metadata & Tag Classifications Editor Form (`#/sets/:slug`, `POST /api/sets/:id/metadata`)**:
  - Added an interactive **Edit Release Metadata & Tag Classifications** form (`#setMetadataFormPanel`) in the Set Details view allowing manual updates to `release_date` (with `Today` and `Clear` shortcuts), `description` / editorial notes, and categorized `tags` (`General`, `Attire`, `Setting`, `Pose`, `Appearance`, `Lighting`) with per-tag category selectors, comma-separated tag entry, autocomplete, and Quick Add chips.
  - Persists all manual metadata and tag classification updates across SQLite (`sets`, `tags`, `set_tags`), central `data/metadata.json`, root `metadata.json`, and per-folder `metadata.json` / `meta.json`, with automatic startup restoration via `restoreUserRatingsOnStartup()`.
- **InTheCrack Collection #7: Lesbian (Multi-Performer) Auto-Classification (`#/collections/7`, `#/lesbian`, `#/sets?tag=lesbian`)**:
  - Added automatic multi-performer detection in `server/scanner.js` and `syncLesbianCollectionForSet()` in `server/db.js`: whenever a release has `> 1` performer (detected via folder naming `#Num Model A & Model B`, `meta.json` `models`/`performers` arrays, `.nfo` `<actor>` tags, official `api.inthecrack.com/Collection` cross-check, or AI Face Recognition `[+ Add as Co-Star]`), it is automatically assigned to the **Lesbian** (`#lesbian`, `#duo`, `#trio`) collection and any contradictory `#solo` tag is removed.
  - Added dedicated `#/collections/7` and `#/lesbian` views (`renderLesbianCollectionView` in `client/js/app.js`), `👭 Lesbian` filter pills in the Sets catalog and Collections Switcher Bar, `👭 Lesbian` card badges, and Missing Sets Gap Analysis filtering (`isMultiPerformerItem` in `server/metadata_sync.js`).
- **High-Speed Scanner Overhaul & Non-Blocking Multi-Core FFmpeg Thumbnail Pool (`server/scanner.js`, `server/app.js`)**:
  - Preloaded existing sets, media counts, and performer records into memory at scan start with a fast-skip check for unchanged folders, reducing incremental library scans across 426 folders from `5,704 ms` to **`14 ms`** (`407x` faster).
  - Wrapped directory scan and single-set rescan database writes in a single SQLite `BEGIN TRANSACTION ... COMMIT` with hoisted prepared statements.
  - Replaced synchronous per-image `spawnSync('ffmpeg')` calls with an asynchronous multi-core background worker queue (`enqueueThumbnailJob` / `pumpThumbnailQueue`) with cover-image priority and live queue telemetry at `GET /api/scan/status`, reducing 200-photo single-set rescans to **`41 ms`**.
- **Authentic Studio Ratings (`itc_rating`) Across Performers & Releases (`server/db.js`, `server/scanner.js`, `server/metadata_sync.js`, `client/js/app.js`)**:
  - Added `syncSetStudioRatings()` in `server/db.js` and scanner/metadata-sync hooks to replace the hardcoded `5.00` placeholder across all 209 sets with the performer's official 9-category InTheCrack Studio Rating (`8.68–9.68`, vault average `9.42`), or the combined co-star average on multi-performer sets.
  - Replaced the static `★ 5.00 Avg Rating` tile on VIP Performer Profiles (`#/models/:slug`) with **Studio Rating**, added **`★ Highest Studio Rating`** sorting and gold rating pills to the Performers Directory (`#/models`), and added a 1-click `↺` restore-to-studio-rating action on Set Detail pages (`#/sets/:slug`).
- **Configurable Zero-Crop Hero Banner & Performer VIP Backdrop Overhaul (`#/` & `#/models/:slug`)**:
  - **Home Hero Banner (`.hero-banner`)**: Added **✨ Uncropped Dual-Layer Showcase** mode (`hero-mode-showcase`) featuring an ambient blurred studio backdrop, directional left-to-right `.hero-overlay`, unobstructed left typography column, and a right-side uncropped `3:2` showcase frame with live **5-Point Hover Video Scrubbing**—plus a 1-click top-right toggle pill to switch back to **🏛️ Classic Full-Bleed Cover** (`hero-mode-classic`).
  - **Performer VIP Header (`.model-vip-banner-backdrop`)**: Added 4 configurable backdrop modes selectable via a top-right pill bar on the profile banner or in `Settings > 🎨 Display Preferences`:
    1. **🎞️ Mosaic (`mosaic`)**: Arranges 2–4 of the performer's release covers side-by-side in a panoramic strip (`4.5:1` natural ratio) with zero vertical head/legs cropping.
    2. **🖼️ Full Fit (`fit`)**: Anchors the 100% uncropped banner/cover on the right over an ambient blurred fill while de-occluding `.model-vip-content-row`.
    3. **🎯 Focal Y% (`focal`)**: Full-width cover with an interactive per-performer `Y: 0%–100%` range slider persisted in `localStorage`.
    4. **🏛️ Classic (`classic`)**: Reverts to the original full-bleed `340px` `object-fit: cover` and `-110px` overlap styles.
  - Added a master **Zero-Crop Banner & Backdrop Overhaul** toggle switch and style selectors in `Settings > 🎨 Display Preferences` (`client/index.html`).
- **Performer "Signature Release" Spotlight Banner (`#/models/:slug`)**:
  - Added `renderModelSignatureSpotlightHtml()` in `client/js/app.js` and `.sig-spotlight-section` in `client/css/styles.css` directly above the portfolio grid on VIP Performer Profile pages.
  - Features a widescreen 16:9 interactive preview with live **5-Point Hover Video Scrubbing**, ambient blurred backdrop glow, collection number, rating, release date, **Age at Shoot** badge, co-star chips, editorial synopsis, and 1-click **▶ Watch 4K Feature** / **📸 View Photo Gallery** launch buttons.
  - Includes interactive **👑 Flagship**, **🔥 Latest**, and **📌 Pin Custom Release** switcher controls persisted per performer in `localStorage`.
- **InTheCrack Unified Hybrid Collection Merger & Multi-Clip Tab System (`#/sets/:slug`, `#/collection/:id`)**:
  - Mounted `F:\INNE\InTheCrack\Videos` alongside `F:\INNE\InTheCrack\Pictures` in `config.json`, indexing **244 total studio collections** (`120` merged hybrid collections, `89` photo-only collections, and `35` video-only collections), **26,263 photo stills**, and **684 video clips** across **93 resident performers**.
  - Updated `server/scanner.js` (`scanLocalMediaDirectory` & `rescanSingleSet`) so overlapping folder names across `Pictures` and `Videos` (e.g., `#1019 Henessy`) automatically merge into a unified `hybrid` collection instead of colliding or skipping the second media source.
  - Added `parseVideoNfo()` in `server/scanner.js` to parse tinyMediaManager/Kodi `.nfo` XML sidecar files (`<title>`, `<plot>`, `<episode>`, `<premiered>`, `<width>`, `<height>`, `<durationinseconds>`) and store clip-level metadata (`title`, `description`, `release_date`, `clip_number`) directly on `media_items`.
  - Added `filterGalleryPhotos()` and hidden-directory filtering (`.actors`) in `server/scanner.js` so video sidecar posters (`1019_01_knickerflick.jpg`, `-thumb.png`) and collection covers (`1059.jpg`) inside `Videos` folders are excluded from photo galleries and used as clip thumbnails instead.
  - Implemented the **InTheCrack Collection Media Tab Bar** inside `renderSetDetail()` (`client/js/app.js` & `client/css/styles.css`, modeled after `inthecrack.com/collection/2081`):
    - Primary tabs for **📸 Photos**, **🎬 Video Clips**, and **⚡ All Media** (split view), plus direct clip selector pills (`#01 Knicker Flick.`, `#02 Back to the Floor Tease.`, `#03 Rubber Goods.`, `#04 Dink a Smooth Henessy.`).
    - Added the **Active Clip Header Bar** (`CLIP #01 OF 04`, clip title, duration, resolution, file size, and `⏮ Prev` / `Next ⏭` clip navigation buttons).
    - Added the **Multi-Clip Visual Selector Grid** underneath the video player with per-clip thumbnails, `NOW PLAYING` badges, clip synopses, per-clip playback resume memory, and an **Auto-play next clip** toggle.
    - Added direct route resolution for `#/collection/:setNumber` (e.g., `#/collection/1019`) and updated `createSetCardHtml()` to display `Photos + Video` badges and dual `📷 Stills • 🎬 Runtime` footers on hybrid cards.
  - Updated `server/db.js` (`getSets`, `getSetsCount`, `getReleaseYears`, `getModelBySlug`, `getStats`) so `hybrid` collections appear under **both** `Photo Sets` (`209` sets) and `Videos` (`155` sets) filter views.
  - Enhanced on-demand 5-point hover video scrubber (`/cache/thumbs/sets/:slug/scrub_0..4.webp`) and on-demand clip thumbnail routes (`/cache/thumbs/:setId/:filename`) in `server/app.js` to resolve media files across multiple storage sources.
- **Missing Sets & Gap Analysis Engine + Official InTheCrack Cover & Metadata Sync**:
  - Added `/api/catalog/missing` and `/api/itc/cover/:setNumber` in `server/metadata_sync.js` & `server/app.js` to compare local vault holdings against all **2,083 official InTheCrack collections**, caching official high-resolution studio covers locally in `cache/thumbs/itc_covers/`.
  - Added the **Show Missing Sets** toggle and **3-Way Scope Switcher** (`Vault Sets` / `Missing Gaps` / `Unified Catalog`) in `#/sets` and performer profiles (`#/models/:slug`), rendering unarchived sets with grayscale studio covers (`filter: grayscale(100%)`) that reveal full color on hover, plus a Missing Release Preview Modal and Performer Discography Completion Progress Bar.
  - Added **Collection #6: Exotic Filming Destinations (`#/destinations`)** powered by `api.inthecrack.com/Region`, **Performer Physical Biometrics** (`height`, `weight`, `ethnicity`, `itc_rating`) powered by `api.inthecrack.com/Model`, and **Multi-Scene Editorial Synopses** powered by `api.inthecrack.com/Collection/:id`.
- **Video-Exclusive Synopsis & Interactive Clip Guide**:
  - Removed synopsis/description text from the homepage hero banner and photo set detail views, ensuring clip-specific synopses only display where relevant.
  - Positioned the **Video Synopsis & Clip Breakdown** directly underneath the video player on video sets, perfectly aligning narrative with video playback.
  - Added an interactive **Synopsis Toggle (ON / OFF)** button with smooth collapse/expand transitions and persistent user preference saved to `localStorage`.
  - Added interactive scene timeline jumping: clicking any scene in the multi-scene breakdown immediately seeks the video player to that scene's timestamp (`▶ Start at MM:SS`).
- **Top 5 Featured Stars & Olympic Avatar Rings (Gold, Silver, Bronze)**:
  - Re-architected the Featured page (`#/featured`) to showcase the **Top 5 performers** filtered by most releases, replacing the previous mixed layout with a consistent, luxurious VIP card design for all 5 stars.
  - Each featured star card showcases an ambient blurred banner background, rank crest badge, circular avatar with glowing metallic ring, resident bio, key metrics strip, archive jump action, and a 6-set filmstrip preview.
  - Implemented dynamic **Olympic Avatar Rings & Ambient Glows**:
    - **#1 (1st place)**: Radiant Gold metallic ring (`#ffd700`) with warm ambient gold halo.
    - **#2 (2nd place)**: Sleek Silver chrome metallic ring (`#ffffff` / `#c0c0c0`) with frosted silver halo.
    - **#3 (3rd place)**: Warm Bronze metallic ring (`#f6b26b` / `#b86b28`) with deep bronze glow.
    - **#4 & #5**: Refined platinum/ruby neon accent ring.
  - Propagated rank-based avatar rings to **Performer VIP Profile pages** (`#/models/:slug`) with dedicated top badges (`👑 #1 MOST FEATURED`, `🥈 #2`, `🥉 #3`) and across directory catalog cards.
  - Streamlined primary top navigation by removing redundant "Collections", "Age (#4)", and "Nationalities (#5)" links, leaving a pristine and uncluttered core menu (*Home*, *Featured*, *Photo Sets*, *Videos*, *Models*, *★ Favorites*).
  - Retired legacy numbered collection URLs (`#/collections/1..5`) in favor of clean standard routes (`#/sets?type=photo`, `#/sets?type=video`, `#/models`, `#/age`, `#/nationalities`) with automatic seamless redirects.
  - Removed the secondary numbered collections switcher bar across all gallery and directory views for a cleaner, modern layout.
- **Deceased Performer Lifespan & Age Freezing (`deathdate`)**:
  - Added `deathdate` column migration to SQLite `models` table with persistence via `PATCH /api/models/:id` and local JSON scanner support.
  - Dynamically freezes performer age at date of death (`Age = deathdate - birthdate`) preventing deceased performers from continuing to age up.
  - Added Date of Death input and dynamic live preview in the **Edit Performer Profile** modal with real-time `🕊️ Passed at X years` indicator and `[🕊️ Deceased]` badge.
  - Added dignified **`🕊️ IN MEMORIAM`** badges to performer directory cards and VIP cinematic headers.
  - Automatically transforms performer avatar photos into dignified monochrome / black & white with memorial slate borders across directory cards, VIP profiles, and spotlight sections.
  - Displays full lifespan formatting across performer profile headers and directory meta lines (e.g. `🕊️ Lifespan: Feb 3, 1980 – Nov 12, 2018 (Aged 38)`).
  - Seamlessly integrates with Collection #4 (*Sort by Age*) and performer age filters, grouping deceased models under their exact age at passing.
- **AI Performer Identification & Co-Star Suggestions**:
  - Implemented pure local Node.js facial recognition running UltraFace ONNX (1.18 MB) for face detection and ArcFace ONNX (136.6 MB) for 512-dimensional facial embedding vector extraction (zero external Python daemon required).
  - Designed the SQLite `performer_faces` database table storing L2-normalized embedding vectors indexed from model avatars and release covers/thumbnails.
  - Added fast cosine similarity dot-product matching with confidence scoring (>50% match, with high confidence >65%).
  - Added interactive **"🤖 Identify Co-Stars"** action on the Set Detail page (`#/sets/:slug`) that scans representative stills from the release, confirms credited performers, and automatically suggests uncredited co-stars.
  - Implemented 1-click `[+ Add as Co-Star]` action button that immediately links the detected performer to the release via `set_models` and re-renders the set header.
  - Added Performer Enrollment tool in AI Settings (`settingsModal`) allowing 1-click batch enrollment of all library performers.
  - Added REST API endpoints:
    - `GET /api/ai/face/status`: reports enrolled performer and embedding vector counts.
    - `POST /api/ai/face/enroll/:modelId`: extracts and stores facial vectors for a performer.
    - `POST /api/ai/face/enroll-all`: batch enrolls library performers.
    - `POST /api/sets/:id/identify-performers`: scans set stills and returns credited vs. uncredited suggestions.
    - `POST /api/sets/:id/add-performer`: dynamically links confirmed co-stars to sets.
    - `DELETE /api/sets/:id/performers/:modelId`: unlinks a performer from a set.
- **InTheCrack Collection #4: Sort by Age (`#/collections/4`)**:
  - Implemented the dedicated InTheCrack Collection #4 layout featuring the signature single-line `SORT BY AGE: [ALL] 18 19 20 21 22...` horizontal picker bar.
  - Completely omitted the alphabetical A-Z jump bar on the age collection page, keeping the view exclusively focused on age navigation matching InTheCrack Collection 4.
  - Dynamic active age hero statistics, release counts, and dual tabs for filtering both resident performers and studio releases.
  - Seeded archive model birthdates spanning ages 19 to 46 for full catalog coverage.
- **InTheCrack Collections Architecture & Hub (`#/collections`, `#/collections/1..5`)**:
  - Created the **Collections Hub Portal** (`#/collections`) presenting all 5 signature collections in an interactive showcase card grid.
  - Added the **InTheCrack Collections Switcher Bar** (`📁 All Collections`, `📸 #1 Photo Sets`, `🎬 #2 4K Videos`, `👑 #3 Performers (A-Z)`, `🎂 #4 Sort by Age`, `🌍 #5 Nationalities`) across all collection pages with active ruby glow.
  - First-class routing and dedicated view handlers for Collection #1 (`#/collections/1`: Photo Sets), Collection #2 (`#/collections/2`: 4K Videos), Collection #3 (`#/collections/3`: Performers A-Z), Collection #4 (`#/collections/4`: Sort by Age), and Collection #5 (`#/collections/5`: Nationalities).
  - Added direct "Collections" link to the primary top header navigation.
- **Model Directory Age Sorting & InTheCrack Mutually Exclusive Quick Bars**:
  - Added *🎂 Age (Youngest First)* and *🎂 Age (Oldest First)* to the Model Directory sort dropdown.
  - Implemented mutually exclusive quick-jump bars: selecting *Age* displays the single-line age bar, selecting *Nationality* displays the 39-country picker, and standard sorts display the A-Z jump bar.
- **Model Card Layout Refinements**:
  - Reorganized performer card metadata into a clean, 2-line centered layout:
    - **Line 1 (Centered)**: Nationality badge with flag icon and country name (with hover effect and 1-click filtering).
    - **Line 2 (Centered)**: Birthdate with age (`Born: Feb 3, 1998 (28 years)`).
  - Omitted measurements from cards to eliminate visual clutter.
  - Reduced recent release filmstrip previews from 5 to 4 items for a single-line fit on desktop viewports.
- **InTheCrack Signature Nationality Picker & Collections #5 (`#/nationalities` & `#/collections/5`)**:
  - Implemented the authentic 39-country multi-column nationality picker bar matching [InTheCrack Collections #5](https://inthecrack.com/collections/5) with national flags, responsive name truncation, and glowing electric cyan (`#38bdf8`) active highlight.
  - Embedded the picker directly into the **Models Directory** (`#/models`) and **Sets Catalog** (`#/sets`) for instant, one-click sorting and filtering.
  - Created a dedicated **Nationalities Showcase view** (`#/nationalities` and `#/collections/5`) displaying selected country hero badges, resident performer cards, and archived 4K sets with performer/releases tabs.
  - Added "Nationalities" link to the top header navigation.
  - Updated backend database queries (`getSets`, `getSetsCount`, `getPerformerCountries`) to filter releases and performers by country and calculate both model and set counts per nationality.
  - Added real-time quick search input within the picker bar and one-click toggle to select, deselect, or reset all nationalities.
- **Dedicated Featured Page (`#/featured`)**:
  - Performer leaderboard ranked by catalog volume (`set_count DESC`, `total_photos DESC`).
  - `#1 Most Featured Performer` spotlight card (Casey Norhman) featuring gold ambient glow, VIP badge, performer biography, age, measurements, release stats, and recent set filmstrips.
  - Custom rank ribbons on performer cards (`#1` gold, `#2` silver, `#3` bronze, and `#4+` dark ruby).
  - Navigation header updated with dedicated "Featured" tab and active route highlighting.
- **Home Page (`#/`) Redesign**:
  - Latest studio release hero banner with co-star links, format info, and favorites toggle.
  - Latest High-Res Photo Sets expanded to 5 items to fill wide desktop viewports.
  - Latest 4K 60fps Videos row (5 items).
  - Archive Overview & Explore Shortcuts strip featuring real-time stat counts for Resident Performers, Studio Releases, Ultra-HD Stills, and Cinema Video Vault.
- **Relational Multi-Performer Support (`set_models` Junction Table)**:
  - SQLite database migration introducing `set_models` junction table linking media sets to multiple performers.
  - Media scanner detects multi-performer title patterns (e.g. `#1910 Model A & Model B` or `Model A and Model B`) and associates releases to each co-star independently.
  - Set cards, detail views, and hero banners cleanly render all performer links without generating duplicate or combined composite model entries.
- **Infinite Scroll on Sets Catalog (`#/sets`)**:
  - High-performance `IntersectionObserver` infinite scrolling replacing rigid set limits.
  - Batch pagination (36-48 sets per chunk) with dynamic DOM injection and bottom sentinel.
  - "Loaded all X releases" footer indicator when reaching the end of catalog or filtered results.
- **Zero-Collision Server Lifecycle & Desktop Shortcuts**:
  - `start.bat`: One-click startup script that checks for and terminates any conflicting processes before launching, then opens the browser automatically.
  - `stop.bat`: One-click shutdown script that terminates all running instances and confirms port 3000 is completely released.
  - `restart.bat`: One-click clean restart script.
  - Desktop shortcuts (`Start AdultSite.lnk` and `Stop AdultSite.lnk`) placed directly on Windows Desktop.
  - `scripts/stop_server.js` and `scripts/start_server.js`: Cross-platform Node.js lifecycle manager with automatic port detection, PID termination, and clean exit handling.
  - `npm run stop` and `npm run restart` commands in `package.json`.

### Fixed
- **Router Fallback & Collections Redirection**:
  - Resolved issue where navigating to collection routes (`#/collections/4`, `#/collections/5`) caused the page to blink and fall back to the home page.
  - Fixed syntax error in router error handling catch block.
  - Added robust path normalization to handle trailing slashes (`/collections/5/`), singular routes (`/collection/5`), and query parameters.
- **Browser Script Caching**:
  - Added cache-busting version parameters (`?v=2.6`) to client scripts in `index.html`.
  - Configured Express static file serving with `Cache-Control: no-store, no-cache, must-revalidate` to ensure browsers immediately pick up code updates.
- **Media Scanner SQLite Unique Constraint**:
  - Resolved `UNIQUE constraint failed: sets.id` crash during library scanning using conditional collision checks and upsert logic.
- **Performer Profile Birthdate Persistence**:
  - Fixed "Failed to update performer profile" error when saving birthdate in the edit modal.
  - Server `PATCH /api/models/:id` endpoint now validates, formats, and persists `birthdate` to SQLite without constraint failures.
- **Country Dropdown Z-Index Stacking**:
  - Resolved issue where country selector dropdown menu rendered underneath adjacent performer cards or modal elements.
  - Applied appropriate stacking context and elevated `z-index` to ensure the menu renders above cards.
- **Performer Directory Sorting Limits**:
  - Fixed sorting by "Most Releases" and "Most Stills" stopping at 10 items.
  - Removed artificial limits in model query resolvers so all resident performers are ranked and visible.
- **Duplicate Process & Port Collision**:
  - Resolved `EADDRINUSE` port 3000 overlap errors when launching the server while a previous instance was running in the background.

---

## [1.2.0] — 2026-10-15

### Added
- **Performer Birthdate & Age Calculation**:
  - SQLite column `birthdate` on `models` table.
  - HTML5 calendar date picker in the Performer Profile Editor modal.
  - Dynamic age badge (`🎂 X yrs`) calculating exact calendar age based on year, month, and day boundaries.
  - Age badge integration on model cards and VIP profile headers.
- **Country Filter & National Flags**:
  - Performer country metadata with national flag icons (SVG/WebP).
  - Searchable country dropdown filter in the performer directory toolbar.
  - Clickable country badges on performer cards to filter directory by nationality.
- **Single-Number Set Cards on Profile Pages**:
  - Removed redundant performer name repetition on model profile pages, displaying clean `#Number` titles.

### Fixed
- **Photo Set Resolution Badges**:
  - Removed misleading video resolution badges (`4K`, `1080p`) from photo-only sets, reserving them exclusively for video media.

---

## [1.1.0] — 2026-10-14

### Added
- **In-Place Metadata & Release Date Editing**:
  - Interactive calendar picker on set detail pages for editing release dates.
  - Real-time rating widget with 5-star interactive rating modifier.
  - In-place title and editorial description editors with keyboard shortcuts.
- **Interactive Photo Lightbox**:
  - Fullscreen photo viewer with zoom, pan, thumbnail filmstrip, and auto-play slideshow.
- **Multi-Path Storage Configuration**:
  - Secondary hard drive and external storage mounting via `config.json`.
  - Live directory watching (`fs.watch`) for automatic ingestion of newly added sets.

---

## [1.0.0] — 2026-10-12

### Added
- Initial release of Studio Archive local media gallery and streaming server.
- Native SQLite database with WAL mode using Node.js `node:sqlite`.
- HTTP 206 partial content streaming for 4K 60fps video playback.
- Lanczos-scaled WebP photo thumbnail and video frame preview generation.
- Responsive dark-mode interface with gold accent styling.
- Local AI tagging engine with WD14 computer vision and Ollama synopsis generator.
