# We Live Together — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for **We Live Together: Miami Reality Loft & All-Girl Cinema Vault** (Port 3007).

- **Local Path**: `c:\Users\User\Desktop\WeLiveTogether`
- **Port**: `3007` (`http://localhost:3007` / `welivetogether.localhost` / `wlt.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 📌 Architecture & Design Milestones

### Core Lifecycle & Miami Reality Loft Architecture (Port 3007)
- [x] **Collision-Free Server Architecture (Port 3007)**:
  - Independent native SQLite WAL database (`data/library.sqlite`) and Express 206 progressive video streaming server on port 3007.
  - Dedicated lifecycle scripts (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`, `scripts/create_shortcuts.js`).
  - Desktop shortcuts (`Start WeLiveTogether.lnk`, `Stop WeLiveTogether.lnk`).
  - Multi-path storage configuration in `config.json` supporting `D:\WeLiveTogether.com` (109 full 1080p videos).
- [x] **Containerization & Docker Deployment (Port 3007)**:
  - Production `Dockerfile` and `docker-compose.yml` deploying the reality vault on port 3007 (`vault-welivetogether`).
  - Volume mounting for reality videos, metadata, and persistent SQLite database.
- [x] **Miami Sun-Drenched Cyan & Coral Design System**:
  - Deep carbon navy `#0c1017` with neon cyan `#06b6d4`, coral rose `#f43f5e`, and sunshine gold `#fbbf24` accents.
  - Modern bold typography (*Montserrat* + *Outfit*).
  - Widescreen 16:9 encounter cards with floorplan room badges.

---

## 📌 Loft Floorplan & Roommate Chemistry Engine

- [x] **Interactive Loft Floorplan Explorer (`#/loft`)**:
  - Encounters categorized by penthouse location:
    - 🛏️ Master Suite & Bed
    - 🏊 Pool Deck & Sun Loungers
    - 🛋️ Living Room Couch
    - 🍳 Kitchen Counter & Breakfast Bar
    - 🛁 Spa Bathroom & Jacuzzi
- [x] **Roommate Co-Star Chemistry Matrix (`#/pairings`)**:
  - Relational co-star pairing grid calculating mutual encounters, shared shoot counts, and duo ratings (e.g. *Lux Kassidy & Sammie Rhodes*, *Kirsten Price & Sammie Rhodes*).
- [x] **Chronological Timeline & Eras Explorer (`#/eras`)**:
  - Structured timeline grouping:
    - **Classic Era (2010–2013)**: 72 Encounters
    - **Golden Loft Era (2013–2016)**: 22 Encounters
    - **Modern 1080p Era (2016–2020)**: 15 Encounters
- [x] **Universal Configurable Hover Scrubber Engine**:
  - 5-frame WebP hover scrubber pipeline (`/cache/thumbs/scenes/<slug>/scrub_%d.webp`).
  - Configurable application scope: `both` (photos & videos), `videos` only, `photos` only, or `disabled`.
  - Configurable scrubbing density (3 to 10 frame points), active scrubber progress bar track toggle, and leave auto-reset.
- [x] **Comprehensive 5-Tab Settings Modal (`#settingsModal`)**:
  - Tab 1: Storage paths management (`config.json`) & clean database recreation.
  - Tab 2: Official WeLiveTogether Project1Service metadata sync & date formatting.
  - Tab 3: Display preferences & Miami accent themes.
  - Tab 4: Hover Scrubber Controls (scope, points, progress bar, auto-reset).
  - Tab 5: Roommate chemistry matrix & analytics.
- [x] **WeLiveTogether Missing Encounters & Reality Loft Gap Analysis Engine (Grayscale Posters & Toggle)**:
  - Cross-references local SQLite archive against official WeLiveTogether catalog via `site-api.project1service.com/v2/releases` (588 unique deduplicated releases).
  - **Multi-Batch Project1Service Ingestion**:
    - Discovered 588 official Reality Kings releases spanning 2007–2025.
    - Matching against 109 local vault scenes reveals **493 missing gap encounters** across loft zones (Master Suite: 145, Living Room: 95, Pool Deck: 81, Spa Bathroom: 68, Couch: 63, Kitchen: 41).
  - **3-Way Scope Switcher**: `[ 🏛️ Vault Encounters (109) ]`, `[ 🌫️ Missing Gaps (493) ]`, and `[ 🌐 Unified Catalog (602) ]`.
  - **Enable / Disable Toggle**: 1-click pill button in encounters toolbar (`Missing Gaps: ON / OFF`) and Settings switch (*Display Preferences*) with `localStorage` persistence.
  - **Grayscale Poster Presentation**: Missing encounters displayed with authentic poster art cached via local proxy (`/api/gap/cover/:id`), styled with grayscale filter (`filter: grayscale(100%) opacity(0.65)`) and cyan/coral gap laurel badge.
  - **Performer Discography Completion**: Profiles feature an archive completion progress bar measuring against their full WeLiveTogether career releases (e.g. *Sammie Rhodes — 60 Vault / 64 Missing (48%)*, *Riley Reid — 0 Vault / 9 Missing*).
  - **Missing Release Details Modal**: Shows release date, duration, loft zone room, era, resident roommates with tags, official synopsis, copy title shortcut, and RealityKings link.

---


## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [x] **Loft Floorplan & Room Filtering Engine (`server/db.js` & `client/js/app.js`)**:
  - Dedicated 'Filter by Room' dropdown menu on the Encounters page (`#/scenes`) next to sorting controls.
  - Filter encounters by specific penthouse location:
    - 🛏️ *Master Suite & Bed*
    - 🏊 *Pool Deck & Sun Loungers*
    - 🛋️ *Living Room Couch*
    - 🍳 *Kitchen Counter & Breakfast Bar*
    - 🛁 *Spa Bathroom & Jacuzzi*
  - Seamless URL query synchronization (`#/scenes?room=...`) preserving location selection.
  - Active filter tags with one-click "Clear filters" action.
- [x] **Multi-Criteria Sorting Engine (Newest, Oldest, Most Viewed)**:
  - Dropdown sorting selector on the Encounters page supporting:
    - *Newest* (release date descending)
    - *Oldest* (release date ascending)
    - *Most Viewed* (all-time view count descending)
- [x] **Roommate Name Search Filter (`client/js/app.js` & `client/css/styles.css`)**:
  - Dedicated interactive search bar on the 'Roommates' page (`#/roommates`) to quickly locate specific residents by typing their name.
  - Real-time instant filtering with matching character highlights (`<mark class="roommate-highlight">`).
  - Integrated clear button (`✕`), dynamic match count (`#roommatesCount`), and empty state reset button.
  - Bidirectional synchronization with the top header global search bar and URL query parameter (`#/roommates?search=...`).
- [x] **Alphabetical Filtering Bar (A–Z & #) (`client/js/app.js` & `client/css/styles.css`)**:
  - Full alphabetical navigation bar on the 'Roommates' page (`ALL`, `A` through `Z`, `#`).
  - Dynamically calculates available roommate counts per letter; dims non-matching letters (`aria-disabled="true"`).
  - Miami cyan/coral active state glow, instant client filtering, and click-to-toggle letter behavior.
  - Active filter chips strip with individual removal buttons (`Letter: K ✕`, `Search: "..." ✕`) and "Reset All" action.
  - Full URL synchronization (`#/roommates?letter=K` and combined `#/roommates?letter=K&search=...`).
- [ ] **Roommate Chemistry & Pairing Filter Matrix**:
  - Filter encounters featuring specific roommate duos or multi-roommate scenes.
  - Minimum co-star chemistry score slider (e.g. *Mutual Shoots ≥ 3*).
- [ ] **Chronological Era & Release Decade Filter**:
  - Quick-switch pills for *Classic Era (2010–2013)*, *Golden Loft Era (2013–2016)*, and *Modern 1080p Era (2016–2020)*.
  - Scene runtime duration slider (`<20m`, `20–35m`, `35m+`).
- [ ] **Loft Filter Drawer UI & Active Filter Chips Bar**:
  - Cyan and coral accented slide-out filter panel with real-time match counters.
  - URL hash query synchronization (`#/scenes?room=pool&era=golden&min_chemistry=3`) and saved custom loft presets.


---

## 💃 Performer Profile Dossier & Measurements Silhouette Visualizer

- [x] **Comprehensive Performer Profile Dossier (`#/roommates/:slug`, `server/db.js`, `client/js/app.js`)**:
  - Split-column editorial hero dossier featuring featured encounter backdrop, monogram crest, extended biographical summary, and 6-cell physical vitals grid (`Height`, `Measurements`, `Hair & Eyes`, `Hometown`, `Signature Room`, `Primary Era`).
  - Full-width 4-column quantitative KPI strip (`Loft Encounters`, `Archive Views`, `Total Screen Time`, `Composite Rating`).
  - Previous/Next performer cycle navigation bar and persistent `★ Favorite` performer toggle.
  - Interactive Penthouse Room Footprint breakdown bars and multi-criteria filmography filtering (by Loft Room, Co-Star Partner, and Sort order: *Newest*, *Oldest*, *Most Viewed*, *Highest Rated*).
- [x] **Roommate Chemistry & Proportions Comparison ("Duo Visualizer")**:
  - Calibrated side-by-side silhouette visualizer comparing roommate co-stars on a shared 185 cm height baseline.
  - Miami cyan (`#06b6d4`) and coral rose (`#f43f5e`) dual-silhouette SVG rendering with height delta ($\Delta h$), waist/hip calibration, mutual shoot links, and one-click filmography filtering.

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
  - **WeLiveTogether Loft Reality Persona Preset**:
    - Casual, intimate, voyeuristic girl-next-door narrative voice emphasizing authentic roommate camaraderie and spontaneous passion (`temperature: 0.70`, `num_predict: 200`).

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
    - Serialized verification payload stored under key `studio_age_verified`: `{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "WeLiveTogether" }`.
    - Configurable Expiration TTL (Default 30 Days; selectable options for *Session-Only*, *24 Hours*, *7 Days*, *30 Days*, *90 Days*, or *Permanent / Device Remembered*).
    - Proactive expiration check on application boot: compares `Date.now() > record.expiresAt`; automatically wipes expired consent and re-activates the modal gate.
  - **Zero-Flicker Instant Blocking Pipeline**: Synchronous inline head-script check executed prior to first DOM paint to prevent momentary flash of adult thumbnails or video clips during initial page load.
  - **Settings Modal Integration (Display & Vault Preferences Tab)**:
    - Master toggle to enable/disable the Age-Verification Gate (for private offline single-user vaults vs shared LAN environments).
    - Expiration duration selector dropdown to adjust consent TTL.
    - 1-Click `Reset Verification Status` button to instantly revoke stored consent and test/preview the gate modal.
  - **Cross-Studio Shared Standard**: Reusable modular component deployable identically across all 9 studio vaults and the central StudioGateway portal hub.

---

## 💾 Multi-Drive Storage Health & Reality Loft Quality Engine

- [ ] **Multi-Drive Storage Health & Capacity Meter Dashboard with Studio Quality Mode Switcher (`server/storage.js`, `GET /api/system/storage`, & `#storageHealthCard`)**:
  - **Multi-Volume Telemetry**: Live volume progress allocation bars across connected drives, free space monitoring, and fast-mount shortcuts.
  - **Local Vault vs Studio Catalog Dual KPI**: Query local reality scenes vs official 31MB catalog (`cache/metadata/wlt_releases.json`).
  - **Resolution Era Modeling**:
    - *Classic SD Reality Era (2004–2009)*: 480p / 576p SD (~700 MB / episode).
    - *1080p Full HD Era (2009–2017)*: 1080p Full HD debut (~2.8 GB / episode).
    - *4K Reality Era (2017–present)*: 4K UHD multi-cam episodes (~7.5 GB / episode).
  - **Interactive Quality Mode Switcher**:
    - **🌟 Master 4K Quality**: ~18.5 TB total catalog.
    - **📺 1080p Collection**: ~8.9 TB total catalog (saves ~9.6 TB / 51.9% disk space).
    - Dynamic era breakdown pills and vault coverage calculation.

---

## Cross-Vault Updates (PWA, Map Themes, Responsive, Assistant & Runtimes)

- [x] **PWA Manifest, Icons & Offline Shell SW:** Rolled out `manifest.webmanifest`, `any` + padded `maskable` icons, favicons, OG card, `apple-touch-icon.png`, `js/pwa.js`, `sw.js`, and `/` Quick Search shortcut.
- [x] **Responsive Layout Pass:** Standardized widescreen, tablet, phone, and compact phone (`<= 420px`) layouts with safe-area insets and `44px` touch targets (`styles.css?v=5.3`).
- [x] **Dual-Mode Archive Assistant Drawer (`Ctrl+J` / `⌘J`):** Deployed `Gemini AI` | `Offline Catalog` toggle backed by 6 read-only catalog tools, starter prompts, clickable result cards, `localStorage` history, and explicit `GEMINI_API_KEY` setup/fallback guidance.
- [x] **Exact Runtimes, Photo Sets-Only Stills & History Mode Routing (`app.js?v=5.5`):** Preserved exact per-clip `hh:mm:ss` / `mm:ss` runtimes, restored hero showcase runtime badge, scoped stills counts strictly to `/sets?type=photo`, exposed `window.state = state`, cleared stale `state.setTypeFilter`, and preserved `window.location.search` in History Mode routing.
