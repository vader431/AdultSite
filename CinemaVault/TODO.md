# CinemaVault — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for **CinemaVault: Feature Films & Multi-Scene Theatrical Archive** (Port 3006).

- **Local Path**: `c:\Users\User\Desktop\CinemaVault`
- **Port**: `3006` (`http://localhost:3006` / `cinemavault.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 📌 Architecture & Design Milestones

### Core Lifecycle & Theatrical Cinema Architecture (Port 3006)
- [x] **Collision-Free Server Architecture (Port 3006)**:
  - Independent native SQLite WAL database (`data/library.sqlite`) and Express 206 progressive video streaming server on port 3006.
  - Dedicated lifecycle scripts (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`).
  - Desktop shortcuts (`Start CinemaVault.lnk`, `Stop CinemaVault.lnk`).
  - Dynamic multi-path mounting in `config.json` optimized for massive multi-gigabyte film files (10–40GB per feature).
- [x] **Containerization & Docker Deployment (Port 3006)**:
  - Standalone `Dockerfile` and `docker-compose.yml` for isolated containerized deployment on port 3006.
  - Read-only volume mounting for feature film archives, multi-disc sets, and persistent SQLite database (`/data/library.sqlite`).
  - Faststart MOOV atom validation worker to ensure immediate HTTP 206 streaming without buffering pauses.
- [x] **Golden Age Theatrical Design System**:
  - Deep midnight noir `#08090c` backdrop with cinema gold `#eab308` / `#f59e0b`, velvet burgundy `#881337`, and polished platinum accents.
  - Theatrical one-sheet movie poster framing (`2:3` vertical aspect ratio) with high-res 16:9 cinematic widescreen backdrops.
  - Interactive 3D **Box-Art Flip Card**: 1-click flip between **Front Poster**, **Back Box Art** (synopsis, technical specs, scene breakdowns), and **Full Jacket Wrap**.

---

## 📌 Relational Scenes & Chapter Splitting Engine

- [x] **Hierarchical Movie & Chapter Schema**:
  - Relational SQLite schema separating features into discrete, queryable scenes:
    - `movies` (title, original title, director, studio/imprint, release year, duration, synopsis, box art, awards).
    - `movie_scenes` (scene number, start/end timestamps, title, synopsis, keyframe preview).
    - `scene_performers` (cast per individual scene with lead/cameo roles).
  - Ingestion scanner auto-parsing chapter metadata and timestamps from MKV/MP4 internal markers via `ffprobe` / NFO XML.
- [x] **Interactive Scene Selector Drawer (Quick-Jump)**:
  - Slide-out bottom tray / drawer displaying all scenes with preview thumbnails, timestamps, and credited performers.
  - 1-click instant jump seeking the video directly to `video.currentTime = scene.start_time`.

---

## 📌 VOD Progressive Cinema Player & Storyboard Trickplay

- [x] **Segmented Chapter Bar on Video Timeline**:
  - Color-coded chapter segments on the scrub bar reflecting each individual scene.
  - Dynamic hover tooltip over segments displaying Scene Title, Cast in that scene, and exact timestamp.
- [x] **Universal 5-Point Hover Video Scrubber**:
  - High-performance keyframe preview WebP scrub frames (`scrub_%d.webp`) generated across runtime.
  - Smooth, real-time visual scrubbing across 2+ hour feature films without network buffering lag.
- [x] **Playback Checkpointing & Range Streaming**:
  - HTTP 206 byte-range streaming for MKV and MP4 feature films.
  - Watchlist manager in `localStorage`.

---

## 📌 Ensemble Cast, Auteurs & Studio Imprints

- [x] **Comprehensive 4-Tab Theatrical Settings Modal (`#settingsModal` & `server/config.js`)**:
  - Implement the unified 4-tab Settings Modal tailored for full-length feature films:
    - **📁 Storage Paths & Database**: Multi-drive storage manager optimized for 10–40 GB feature film folders (`D:\FILMY`), background thumbnail & 5-point scrubber worker status (`GET /api/scan/status`), and 1-click **Recreate Clean Database** (`POST /api/database/recreate`).
    - **🌐 Official Metadata & Dates**: tinyMediaManager / Kodi NFO parser, Gamma Algolia & TMDB / StashDB API integration settings.
    - **🎨 Display Preferences**: Golden Age Theatrical theme selector (*Cinema Gold*, *Velvet Burgundy*, *IMAX Obsidian*), default 3D Box-Art Flip Card view, and Hover Scrubber toggle.
    - **🤖 AI & Hardware Preferences**: DirectML/CUDA/CPU ONNX execution provider selector, scene-level cast face recognition toggle.
- [x] **Cast & Crew Filmography Directory (`#/cast`)**:
  - Comprehensive performer profiles with starring roles and feature filmography.
- [x] **Director & Classic Studio Imprints Directory (`#/directors`, `#/studios`)**:
  - Indexing legendary feature movie directors and classic cinema studio imprints.
  - Award laurels showcase (*AVN / XBIZ Feature Movie of the Year, Best Director*).
- [ ] **Official Gamma Algolia + Project1Service Feature Film API Provider (`server/providers/cinemavault.js`)**:
  - Queries Gamma Entertainment's live Algolia index (`TSMKFA364Q-dsn.algolia.net` — verified live `200 OK`, 70,622 scenes/movies) and Project1Service (`/v2/releases?type=movie`) alongside TMDB / StashDB Movie GraphQL to automatically pull theatrical box art, full movie synopses, director credits, and per-scene cast breakdowns.
- [ ] **CinemaVault Missing Feature Films & Studio Filmography Gap Analysis Engine (Grayscale Posters & Toggle)**:
  - Cross-references local SQLite archive against official full-length feature movie catalogs via Gamma Algolia, Project1Service, TMDB API & StashDB Movie GraphQL endpoint.
  - **Director & Studio Filmography Gap Audit**: Comprehensive filmography tracking by director (e.g. *Axel Braun, Bree Mills*) and classic cinema studios (*Wicked Pictures, Digital Playground, Private, Elegant Angel*), identifying missing feature films.
  - **Enable / Disable Toggle**: 1-click pill button in movie theatre toolbar (`Missing Movies: ON / OFF`) and Settings switch (*Display Preferences*) with `localStorage` persistence.
  - **Grayscale Theatrical One-Sheet Presentation**: Missing movies displayed with authentic theatrical vertical 2:3 posters cached via local proxy (`/api/gap/poster/:id`), styled with cinema-gold/velvet-burgundy grayscale filter (`filter: grayscale(100%) opacity(0.62)`).
  - **3-Way Scope Switcher**: `[ 🏛️ Vault Features ]`, `[ 🌫️ Missing Gaps ]`, and `[ 🌐 Complete Filmography ]`.
  - **Cast & Star Filmography Completion**: Actress and actor profiles show filmography completion progress bar (e.g. *Riley Reid — 12 / 38 Full Feature Films Archived*).
  - **Missing Movie Details Modal**: Shows release year, director, studio imprint, runtime, full ensemble cast, synopsis, copy title shortcut, and TMDB / StashDB links.


---

## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [ ] **Theatrical Genre Matrix & Relational Filter (`server/db.js` & `client/js/app.js`)**:
  - Multi-select genre filtering across 12 theatrical genres with boolean `AND` / `OR` toggle.
  - Live facet counters showing exact movie counts per genre.
- [ ] **Feature Runtime & Chapter Granularity Filtering**:
  - Runtime duration range slider and quick buckets (`<60m`, `60–90m`, `90–120m`, `120m+ Epic Features`).
  - Chapter count filter: Standalone Scenes vs Multi-Scene Features (e.g. *4+ Chapters*).
- [ ] **Auteur, Director & Studio Imprint Directory**:
  - Filter movies by visionary director, production studio imprint, and award recognition.
- [ ] **Theatrical Filter Drawer UI & Active Filter Chips Bar**:
  - Velvet burgundy and cinema gold slide-out drawer with 3D poster previews.
  - Active filter chips ribbon with 1-click dismissal and URL hash sync (`#/movies?genre=romance,drama&runtime=90-120&director=...`).


---

## 💃 Models Measurements Silhouette Visualizer

- [ ] **Theatrical Casting Call Silhouette & Specifications**:
  - Cinema gold and midnight noir physical casting profile card with height and proportions comparison for leading ensemble cast.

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
  - **CinemaVault Prestige Filmography Persona Preset**:
    - Cinephile editorial critique analyzing direction, aspect ratios, color grading, and feature film progression (`temperature: 0.60`, `num_predict: 220`).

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
    - Serialized verification payload stored under key `studio_age_verified`: `{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "CinemaVault" }`.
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
