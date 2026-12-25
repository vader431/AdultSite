# GiveMePink Cinema & Solo Fetish Vault — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for the **GiveMePink 4K Solo Cinema & Fetish Vault** (Port 3004).

- **Local Path**: `c:\Users\User\Desktop\GiveMePink`
- **Port**: `3004` (`http://localhost:3004` / `givemepink.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 🚀 Completed Milestones

### Core Lifecycle & Neon Noir Architecture
- [x] **Collision-Free Server Architecture (Port 3004)**:
  - Independent native SQLite WAL database (`data/library.sqlite`) and Express 206 video streaming server on port 3004.
  - Dedicated port 3004 server lifecycle (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`).
  - Desktop shortcuts (`Start GiveMePink.lnk`, `Stop GiveMePink.lnk`).
  - Multi-path storage mounting via `config.json` with recursive scanner.
- [x] **Containerization & Docker Deployment (Port 3004)**:
  - Dedicated `Dockerfile` and `docker-compose.yml` configured for port 3004 with seekable 206 video streaming.
  - Host volume mounts for 4K video media libraries, `/cache` thumbnail volumes, and persistent SQLite database (`/data/library.sqlite`).
  - Container resource allocation and multi-platform build support.
- [x] **Neon Noir & Hot Pink Design System**:
  - Ultra-dark obsidian backdrop (`#08090d`) with vibrant laser pink (`#ff2a85`), electric magenta glow, and crisp platinum typography.
  - Minimalist layout emphasizing ultra-close-up 4K cinematography.
  - Heart rating badges (`❤️ 4.85`), duration/still chips (`41:08 • 49 stills`), and macro focus badges.

### Responsive Top Navigation Menu Bar & Layout Harmonization
- [x] **Harmonized Top Navigation Menu Bar (`.nav-bar-strip` & `.gmp-header`)**:
  - Full-width sub-navigation bar strip constrained strictly to standard container width (`max-width: 1440px`), seamlessly aligning with the rest of the page (hero strip, catalog toolbar, and video cards grid).
  - Responsive studio navigation pills with active states:
    - 🎬 **Cinema Vault** (`#/`)
    - 💃 **Solo Performers** (`#/performers`)
    - 🌸 **Sapphix Network** (`#/sapphix`)
    - ❤️ **Favorites** (`#/favorites`) with real-time counter badge (`#fav-count`)
    - 🌫️ **Gap Analysis** (`#/gaps`)
  - Live catalog metric chips (`6 4K Releases`, `6 Solo Artists`) dynamically synced to database statistics.
  - Persistent header utility controls with port indicator chip (`PORT 3000` / `PORT 3004`), 1-click **↻ Re-Scan**, and **⚙ Settings** trigger.

### 5-Point Hover Video Scrubbing
- [x] **5-Point Hover Video Scrubber (Native GMP Experience)**:
  - Ingestion pipeline using ffmpeg to extract 5 equidistant keyframe stills from 4K videos (`0%`, `20%`, `40%`, `60%`, `80%`).
  - Dynamic card hover scrubbing with active position indicator bar (`si-indicator`) displaying live frames as the mouse moves across the card.

### Settings Modal & Configuration System
- [x] **Comprehensive 4-Tab Settings Modal (`#settingsModal` & `server/config.js`)**:
  - In-app Settings Modal (`#/settings` / header `⚙ Settings` button) with 4 standardized tabs:
    - **📁 Storage Paths & Database**: Multi-path directory manager for 4K solo & Sapphix video libraries (`GET/POST /api/config`), live path validation, non-blocking multi-core `ffmpeg` keyframe/thumbnail worker queue status (`GET /api/scan/status`), and 1-click **Recreate Clean Database** (`POST /api/database/recreate`).
    - **🌐 Official Metadata & Dates**: 1-click **Sync GiveMePink & Sapphix Catalog** (`givemepink.com/movies` & `/models` for official episode codes, heart ratings, durations, and cover art), Wikidata + StashDB GraphQL API key configuration, and MP4 container/EXIF date extraction fallback.
    - **🎨 Display Preferences**: Neon Noir theme switcher (*Laser Pink*, *Cyber Magenta*, *Obsidian Dark*, *Studio Light*), configurable Date Format selector, **Show Missing Episodes (Gap Analysis)** toggle, 5-Point Hover Scrubber sensitivity, and **Zero-Crop Hero & Performer Backdrop** mode selectors.
    - **🤖 AI & Hardware Preferences**: DirectML/CUDA/CPU ONNX provider selector, GPU vs CPU benchmark tool, anatomical/aesthetic AI tagger confidence controls, and batch Performer Face Enrollment.
- [x] **One-Click Clean Database Recreate Engine (`POST /api/database/recreate`)**:
  - Nuclear reset endpoint in `server/db.js` and `server/app.js` dropping and regenerating all SQLite tables (`models`, `sets`, `set_models`, `media_items`) and re-seeding default showcase sets with fresh schema migrations.
  - Interactive confirmation prompt in Settings tab with automated status toast upon recreation.

### Comprehensive Solo Performer Directory & Model Profile Pages
- [x] **Solo Performers Directory (`#/performers`)**:
  - Grid roster of all registered GiveMePink & Sapphix models with cover avatars, release counters, country of origin, measurements, and birth year.
  - Direct 1-click navigation to detailed artist profiles (`navigateToPerformerProfile`).
- [x] **Comprehensive Model Profile Pages (`#/performers/:slug` & `GET /api/models/:slug`)**:
  - **Cinematic Panoramic Hero Banner**: High-resolution backdrop cover blur, hot pink neon glowing avatar ring, verified GMP Muse badge, and Playfair Display typography.
  - **Zero-Pill Unboxed Metadata Row**: Clean typographic metadata (`🌍 Country · 🎂 Birthdate · 📏 Measurements · 🏷️ Aliases · ❤️ Macro Rating`) complying with strict frontend-design anti-slop guidelines.
  - **Discography Completion Progress Bar**: Real-time vault audit comparing local archive against official GiveMePink catalog (`e.g., 1 of 1 Sets (100% Complete)`).
  - **Neon Noir Silhouette & Anatomical Callout**: Scalable SVG body contour visualizer highlighting bust profile, tapered waist ratio, and pubic grooming.
  - **Anatomical & Cinematographic Signature Matrix**: Precision specs table tracking labia classification (*tight/innie, medium/balanced, prominent/petals*), pubic grooming (*smooth, trimmed strip, natural bush*), breast anatomy, preferred setting, average score, and total runtime footage.
  - **Sensual Muse Spotlight**: Editorial narrative celebrating the performer's cinematography.
  - **4K Macro Film Stills Gallery**: Horizontal strip of equidistant keyframe stills with 1-click high-resolution lightbox modal.
  - **Interactive Scoped Filmography Grid**: 3-way scope switcher (`[ All Releases ]`, `[ 🏛️ In Vault ]`, `[ 🌫️ Missing Gaps ]`) rendering cinema cards with 5-point hover scrubbers, heart rating, quick specs drawer, and 1-click video stream launch.
  - **Interactive Action Suite**: `▶ Stream Latest 4K Release`, `❤️ Bookmark Artist` (persistent in `localStorage`), and `🔍 Filter in Vault`.
  - **Global Deep Linking**: Clickable model links on all cinema cards, gap cards, and the 4K Cinema Player dossier directly routing to `#/performers/:slug`.

### Granular Taxonomy & Aesthetic Classification
- [x] **Granular Anatomical & Aesthetic Taxonomy Engine**:
  - Precision physical filtering matrix:
    - Labia classification (*tight, medium, prominent*).
    - Pubic styling (*smooth/shaved, trimmed strip, natural bush*).
    - Breast shape & body build (*Natural, Enhanced, Petite, Curvy*).
  - Quick-inspection card dropdown drawer (`[⚡ Specs]`) exposing anatomical attributes without opening the release page.
  - Setting and scene taxonomy: *Living Room, Sunlit Balcony, Bedroom, Luxury Bath, Studio Draped*.
- [x] **Sapphix European Network Hub (`#/sapphix`)**:
  - Dedicated filterable hub for European sibling Sapphix network releases (sensual all-girl cinema).

### Video-First Progressive Cinema Player & UI Architecture
- [x] **Complete Cinema SPA Router & View Architecture**:
  - Client-side hash router (`#/`, `#/episodes/:slug`, `#/performers`, `#/performers/:slug`, `#/sapphix`, `#/gaps`, `#/favorites`, `#/settings`).
  - Dedicated Episode Detail view with integrated 4K seekable progressive player and photo gallery strip.
- [x] **High-Performance Cinema Streaming Player (`#/episodes/:slug`)**:
  - Optimized for 40-50 min ultra-HD progressive streaming with faststart MOOV caching and seekable 206 ranges.
  - Companion horizontal photo gallery strip mounted directly below the video player with 1-click lightbox launch.
  - Playback checkpointing in `localStorage` with prompt to resume.
  - Keyboard shortcuts (<kbd>Space</kbd>/<kbd>K</kbd>, <kbd>J</kbd>/<kbd>L</kbd>, <kbd>F</kbd>, <kbd>M</kbd>, <kbd>[</kbd>/<kbd>]</kbd>).
- [x] **Catalog Toolbar: Instant Search, Tag Filters & Sorter**:
  - Real-time search by model name or release code.
  - Quality filters (`4K UHD`, `1080p`), release year sorting, and settings modal for storage path management.

### Official Public Catalog Provider & Gap Engine
- [x] **Official GiveMePink / Sapphix Public Catalog Provider (`server/providers/givemepink.js`)**:
  - Direct parser for public SSR catalog feeds `https://givemepink.com/movies` (verified live `200 OK`, 243KB payload), `/movies/page-{n}/?sort=recent`, and `https://givemepink.com/models` (`200 OK`, 87KB payload) to extract authentic episode codes, heart ratings (e.g. `4.75`), video durations, hover cover art (`media2.sapphix.com`), and solo performer rosters without an API key, cascading into Wikidata + StashDB.
- [x] **GiveMePink Missing Scenes & Fetish Cinema Gap Analysis Engine (Grayscale Covers & Toggle)**:
  - Cross-references local SQLite archive against official GiveMePink catalog (`/movies`, `/models`) and StashDB GraphQL API (`studio: "GiveMePink"`).
  - **Enable / Disable Toggle**: 1-click pill button in catalog toolbar (`Missing Sets: ON / OFF`) and Settings switch (*Display Preferences*) with `localStorage` persistence.
  - **Grayscale Cover Presentation**: Missing releases displayed with authentic cover art cached via local proxy (`/api/gap/cover/:id`), styled with neon-bordered laser pink grayscale filter (`filter: grayscale(100%) opacity(0.62)`).
  - **3-Way Scope Switcher**: `[ 🏛️ Vault Sets ]`, `[ 🌫️ Missing Gaps ]`, and `[ 🌐 Unified Catalog ]`.
  - **Performer Discography Completion**: Profiles feature an archive completion progress bar and filmography gap audit.
  - **Missing Release Details Modal**: Shows release date, credited model, video duration, copy title shortcut, and StashDB link.

---

## 📌 Active & Upcoming Enhancements

### AI Co-Star Identification & Face Enrollment Index
- [ ] **Local UltraFace + ArcFace ONNX Facial Embedding Engine**:
  - Facial bounding box detection via UltraFace ONNX model executed locally on CPU/DirectML.
  - 512-dimensional vector embedding extraction using ArcFace ONNX.
  - Cosine similarity matching against performer roster for automated performer identification in unlabeled 4K solo and Sapphix duo sets.
  - Performer enrollment pipeline in Settings tab allowing reference image indexing from local stills.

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
  - **GiveMePink Sensual Fetish Persona Preset**:
    - High-gloss fetish, latex/nylon aesthetic critique with sensory tactile descriptions and artistic pacing (`temperature: 0.70`, `num_predict: 200`).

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
    - Serialized verification payload stored under key `studio_age_verified`: `{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "GiveMePink" }`.
    - Configurable Expiration TTL (Default 30 Days; selectable options for *Session-Only*, *24 Hours*, *7 Days*, *30 Days*, *90 Days*, or *Permanent / Device Remembered*).
    - Proactive expiration check on application boot: compares `Date.now() > record.expiresAt`; automatically wipes expired consent and re-activates the modal gate.
  - **Zero-Flicker Instant Blocking Pipeline**: Synchronous inline head-script check executed prior to first DOM paint to prevent momentary flash of adult thumbnails or video clips during initial page load.
  - **Settings Modal Integration (Display & Vault Preferences Tab)**:
    - Master toggle to enable/disable the Age-Verification Gate (for private offline single-user vaults vs shared LAN environments).
    - Expiration duration selector dropdown to adjust consent TTL.
    - 1-Click `Reset Verification Status` button to instantly revoke stored consent and test/preview the gate modal.
  - **Cross-Studio Shared Standard**: Reusable modular component deployable identically across all 9 studio vaults and the central StudioGateway portal hub.

---

## Cross-Vault Updates (PWA, Map Themes, Responsive, Assistant & Runtimes)

- [x] **PWA Manifest, Icons & Offline Shell SW:** Rolled out `manifest.webmanifest`, `any` + padded `maskable` icons, favicons, OG card, `apple-touch-icon.png`, `js/pwa.js`, `sw.js`, and `/` Quick Search shortcut.
- [x] **Responsive Layout Pass:** Standardized widescreen, tablet, phone, and compact phone (`<= 420px`) layouts with safe-area insets and `44px` touch targets (`styles.css?v=5.3`).
- [x] **Dual-Mode Archive Assistant Drawer (`Ctrl+J` / `⌘J`):** Deployed `Gemini AI` | `Offline Catalog` toggle backed by 6 read-only catalog tools, starter prompts, clickable result cards, `localStorage` history, and explicit `GEMINI_API_KEY` setup/fallback guidance.
- [x] **Exact Runtimes, Photo Sets-Only Stills & History Mode Routing (`app.js?v=5.5`):** Preserved exact per-clip `hh:mm:ss` / `mm:ss` runtimes, restored hero showcase runtime badge, scoped stills counts strictly to `/sets?type=photo`, exposed `window.state = state`, cleared stale `state.setTypeFilter`, and preserved `window.location.search` in History Mode routing.
