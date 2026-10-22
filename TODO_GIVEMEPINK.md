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

### 5-Point Hover Video Scrubbing
- [x] **5-Point Hover Video Scrubber (Native GMP Experience)**:
  - Ingestion pipeline using ffmpeg to extract 5 equidistant keyframe stills from 4K videos (`0%`, `20%`, `40%`, `60%`, `80%`).
  - Dynamic card hover scrubbing with active position indicator bar (`si-indicator`) displaying live frames as the mouse moves across the card.

---

## 📌 Active & Upcoming Enhancements

### Settings Modal & Configuration System
- [ ] **Comprehensive 4-Tab Settings Modal (`#settingsModal` & `server/config.js`)**:
  - Build the complete in-app Settings Modal (`#/settings` / header `⚙ Settings` button) with 4 standardized tabs:
    - **📁 Storage Paths & Database**: Multi-path directory manager for 4K solo & Sapphix video libraries (`GET/POST /api/config`), live path validation, non-blocking multi-core `ffmpeg` keyframe/thumbnail worker queue status (`GET /api/scan/status`), and 1-click **Recreate Clean Database** (`POST /api/database/recreate`).
    - **🌐 Official Metadata & Dates**: 1-click **Sync GiveMePink & Sapphix Catalog** (`givemepink.com/movies` & `/models` for official episode codes, heart ratings, durations, and cover art), Wikidata + StashDB GraphQL API key configuration, and MP4 container/EXIF date extraction fallback.
    - **🎨 Display Preferences**: Neon Noir theme switcher (*Laser Pink*, *Cyber Magenta*, *Obsidian Dark*, *Studio Light*), configurable Date Format selector, **Show Missing Episodes (Gap Analysis)** toggle, 5-Point Hover Scrubber sensitivity, and **Zero-Crop Hero & Performer Backdrop** mode selectors.
    - **🤖 AI & Hardware Preferences**: DirectML/CUDA/CPU ONNX provider selector, GPU vs CPU benchmark tool, anatomical/aesthetic AI tagger confidence controls, and batch Performer Face Enrollment.

### Granular Taxonomy & Aesthetic Classification
- [ ] **Granular Anatomical & Aesthetic Taxonomy Engine**:
  - Precision physical filtering matrix:
    - Labia classification (*tight, medium, prominent*).
    - Pubic styling (*smooth/shaved, trimmed strip, natural bush*).
    - Breast shape & body build.
  - Quick-inspection card dropdown drawer exposing anatomical attributes without opening the release page.
  - Setting and scene taxonomy: *Living Room, Sunlit Balcony, Bedroom, Luxury Bath, Studio Draped*.
- [ ] **Sapphix European Network Integration**:
  - Dedicated filterable hub for European sibling Sapphix network releases (sensual all-girl cinema).

### Video-First Progressive Cinema Player & UI Architecture
- [ ] **Complete Cinema SPA Router & View Architecture**:
  - Client-side hash router (`#/`, `#/episodes/:slug`, `#/performers`, `#/performers/:slug`, `#/settings`, `#/favorites`) replacing the current single-view grid.
  - Dedicated Episode Detail view replacing the stub `alert()` click handler with integrated 4K seekable progressive player and photo gallery strip.
- [ ] **High-Performance Cinema Streaming Player (`#/episodes/:slug`)**:
  - Optimized for 40-50 min ultra-HD progressive streaming with faststart MOOV caching and seekable 206 ranges.
  - Companion horizontal photo gallery strip mounted directly below the video player with 1-click lightbox launch.
  - Playback checkpointing in `localStorage` with prompt to resume.
  - Keyboard shortcuts (<kbd>Space</kbd>/<kbd>K</kbd>, <kbd>J</kbd>/<kbd>L</kbd>, <kbd>F</kbd>, <kbd>M</kbd>, <kbd>[</kbd>/<kbd>]</kbd>).
- [ ] **Solo Performer Directory & Anatomical Profiles (`#/performers`)**:
  - Dedicated Performer Directory with photo avatars, episode counters, and anatomical spec tags.
  - Performer profile view charting release history, duration totals, and macro close-up focus tags.
- [ ] **Catalog Toolbar: Instant Search, Tag Filters & Sorter**:
  - Real-time search by model name or release code.
  - Quality filters (`4K UHD`, `1080p`), release year sorting, and settings modal for storage path management.
- [ ] **AI Co-Star Identification & Clean Database Recreate**:
  - Local UltraFace + ArcFace ONNX facial embedding index.
  - One-click "Recreate Clean Database" in Settings.
- [ ] **Official GiveMePink / Sapphix Public Catalog Provider (`server/providers/givemepink.js`)**:
  - Direct parser for public SSR catalog feeds `https://givemepink.com/movies` (verified live `200 OK`, 243KB payload), `/movies/page-{n}/?sort=recent`, and `https://givemepink.com/models` (`200 OK`, 87KB payload) to extract authentic episode codes, heart ratings (e.g. `4.75`), video durations, hover cover art (`media2.sapphix.com`), and solo performer rosters without an API key, cascading into Wikidata + StashDB.
- [ ] **GiveMePink Missing Scenes & Fetish Cinema Gap Analysis Engine (Grayscale Covers & Toggle)**:
  - Cross-references local SQLite archive against official GiveMePink catalog (`/movies`, `/models`) and StashDB GraphQL API (`studio: "GiveMePink"`).
  - **Enable / Disable Toggle**: 1-click pill button in catalog toolbar (`Missing Sets: ON / OFF`) and Settings switch (*Display Preferences*) with `localStorage` persistence.
  - **Grayscale Cover Presentation**: Missing releases displayed with authentic cover art cached via local proxy (`/api/gap/cover/:id`), styled with neon-bordered laser pink grayscale filter (`filter: grayscale(100%) opacity(0.62)`).
  - **3-Way Scope Switcher**: `[ 🏛️ Vault Sets ]`, `[ 🌫️ Missing Gaps ]`, and `[ 🌐 Unified Catalog ]`.
  - **Performer Discography Completion**: Profiles feature an archive completion progress bar and filmography gap audit.
  - **Missing Release Details Modal**: Shows release date, credited model, video duration, copy title shortcut, and StashDB link.


---

## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [ ] **Granular Anatomical & Aesthetic Filter Matrix (`server/db.js` & `client/js/app.js`)**:
  - Filter 4K solo episodes by anatomical attributes:
    - **Labia Classification**: Tight, Medium, Prominent.
    - **Pubic Styling**: Smooth / Shaved, Trimmed Strip, Natural Bush.
- [ ] **Cinematographic Setting & Heart Rating Threshold**:
  - Filter by scene environment (*Living Room, Sunlit Balcony, Bedroom, Luxury Bath, Studio Draped*).
  - Minimum Heart Rating slider (`❤️ 4.00` to `❤️ 5.00`).
- [ ] **GiveMePink Filter Drawer UI & Active Filter Chips Bar**:
  - Laser pink and cyber magenta slide-out panel with live count badges.
  - Active filter chips bar and URL hash synchronization (`#/episodes?anatomy=smooth&setting=balcony&min_rating=4.8`).


---

## 💃 Models Measurements Silhouette Visualizer

- [ ] **Neon Noir Silhouette & Anatomical Callout**:
  - Laser pink silhouette highlighting physical curvature, pubic styling, and body type with close-up focus chips.

---

## 🤖 Supported Local LLM & Vision Models Matrix (Ollama / Local OpenAI Endpoint)

- [ ] **Standardized Local Model Support & Studio Integration (`server/ai/` & `#settingsModal`)**:
  - **Tier 1 (Ultra-Fast Lightweight Editorial & Summary Chips — 1B to 3B Parameters)**:
    - `llama3.2:3b` / `llama3.2:1b`: Instant heart rating summary chips, quick video blurb generation, and mobile card summaries (<2.2 GB VRAM).
    - `gemma2:2b`: Fast low-memory model for Sapphix video tag classification.
  - **Tier 2 (Sensual Sapphic Romance & Performer Retrospectives — 7B to 14B Parameters)**:
    - `llama3.1:8b-instruct`: In-depth muse spotlights, filmographies, and romantic pairing analyses across GiveMePink's European sapphic catalog.
    - `mistral:7b-instruct` / `mistral-nemo:12b`: Warm, sensual, emotionally tender narrative synopses honoring intimate female connection.
    - `qwen2.5:7b-instruct`: Multilingual parsing of Hungarian, Czech, and European performer filmography credits.
    - `gemma2:9b-instruct`: Delicate, artistic romance prose highlighting soft lighting, pastel color palettes, and intimate passion.
  - **Tier 3 (Vision-Language Multimodal Analysis — 8B to 13B Parameters)**:
    - `llama3.2-vision:11b` & `llava:7b`: Visual verification of video preview keyframes (pastel bedroom sets, floral styling, soft focus, and sensual close-ups).
  - **Tier 4 (Vector Embeddings & Semantic Search)**:
    - `nomic-embed-text` & `bge-m3`: Semantic retrieval for sapphic themes (e.g., *"soft pastel bedroom tender romantic kiss 1080p"*).
  - **GiveMePink Romantic Sapphic Persona Preset**:
    - Warm, delicate, and deeply sensual narrative voice emphasizing emotional intimacy, mutual pleasure, and aesthetic warmth (`temperature: 0.70`, `num_predict: 200`).
