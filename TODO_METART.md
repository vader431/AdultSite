# MetArt & MetArtX Atelier Vault — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for the **MetArt & MetArtX Dual-Brand Fine-Art Atelier Vault** (Port 3002).

- **Local Path**: `c:\Users\User\Desktop\MetArtArchive`
- **Port**: `3002` (`http://localhost:3002` / `metart.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 🚀 Completed Milestones

### Atelier Architecture & Dual-Brand Experience
- [x] **Dual-Brand Atelier Architecture (Port 3002)**:
  - Standalone server on port 3002 with seamless 1-click brand switcher between:
    - 🏛️ **MetArt**: Classical fine-art nude photo galleries, sensual cinematic art films, and outdoor natural studies.
    - ⚔️ **MetArtX**: Explicit 4K cinema releases, high-intensity erotic encounters, and director-driven hardcore art scenes.
  - Dynamic colorway transitions: MetArt (deep obsidian `#0a0908`, antique bronze `#c29b62`, and champagne gold) vs MetArtX (obsidian noir `#09080b`, electric violet `#a855f7`, and platinum).
  - Unified SQLite WAL database with `brand` column (`metart`, `metartx`) allowing isolated browsing or combined catalog view.
- [x] **Collision-Free Server Architecture & Desktop Shortcuts**:
  - Dedicated port 3002 server lifecycle (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`).
  - Automatic collision cleanup terminating zombie node instances holding port 3002 before launching.
  - One-click Windows desktop shortcuts (`Start MetArt.lnk`, `Stop MetArt.lnk`).
- [x] **Multi-Path Storage & Zero-Copy Volume Mounting**:
  - Mount external hard drives (`F:\Met-Art`, `F:\MetArt-X`) via `config.json` with live directory watching (`fs.watch`).
  - Active scanner indexing 12 releases across resident muses and studio artists.
- [x] **Containerization & Docker Deployment (Port 3002)**:
  - Production `Dockerfile` and `docker-compose.yml` isolating the dual-brand Atelier server on port 3002.
  - Bind mounts for high-resolution photo archives, 4K video cinema roots, and persistent SQLite WAL database (`/data/library.sqlite`).
  - Container healthchecks and automatic container restart policies (`restart: unless-stopped`).
- [x] **5-Point Hover Video Scrubber for MetArt & MetArtX Films**:
  - Ingestion pipeline extracting 5 keyframe stills (`0%`, `20%`, `40%`, `60%`, `80%`) into `/cache/thumbs/sets/<slug>/scrub_%d.webp` for all fine-art sensual films and MetArtX 4K cinema scenes.
  - On-demand server route in `server/app.js` generating missing scrub frames dynamically on-the-fly.
  - Interactive 5-zone card hover scrubber with luxury bronze/violet position indicator bar (`si-indicator`), frame preloading on hover, and smooth fallback on video release cards.
- [x] **Deep Official Catalog Harvesting & Complete Performer Discography Synchronization**:
  - **Overcoming 240-Set Cap**: Resolved the single-page limitation (which previously fetched only page 1 with limit 60 across 4 feeds = 240 sets) by implementing multi-page feed crawling and targeted per-model harvesting.
  - **Deep Resident Model Filmography & Photo Discography Harvest**:
    - Integrated native MetArt & MetArtX model endpoint architecture (`/api/model?name=<name>&order=DATE&direction=DESC` and `/api/galleries?modelUUID=<UUID>&page=<p>&galleryType=GALLERY|MOVIE`).
    - Harvests 100% of catalog releases for resident muses across both platforms: **Mila Azul** expanded from 16 to **155 releases** (80 MetArt galleries, 26 MetArtX galleries, 14 MetArt films, 35 MetArtX films); **Sybil A** expanded to **134 releases**; **Claire Roos** to **11 releases**.
    - Expanded the active official catalog cache from 240 to **642+ releases** with deduplicated incremental caching by unique UUID and slug.
  - **On-Demand Model Sync API & Profile Integration**:
    - Added `POST /api/metadata/sync-model/:name` endpoint to fetch complete discographies on-demand.
    - Integrated with `POST /api/models/:id/sync` so syncing a resident muse automatically pulls their full catalog, accurately powering the **Discography & Vault Completion** bar.

---

## 📌 Active & Upcoming Enhancements

### Settings Modal & Configuration System
- [x] **Comprehensive 4-Tab Atelier Settings Modal (`#settingsModal` & `server/config.js`)**:
  - Implement the complete in-app Settings Modal (replacing static `config.json`-only editing) with 4 dedicated tabs:
    - **📁 Storage Paths & Database**: Multi-path volume manager for `MetArt` and `MetArtX` directories (`GET/POST /api/config`), brand assignment per source path, non-blocking multi-core `ffmpeg` scan & thumbnail queue status (`GET /api/scan/status`), and 1-click **Recreate Clean Database** (`POST /api/database/recreate`).
    - **🌐 Official Metadata & Dates**: 1-click **Sync Official MetArt & MetArtX API** (`www.metart.com/api/*` & `www.metartx.com/api/*` for release dates, high-res headshots, photographer credits, and studio ratings), StashDB GraphQL fallback configuration, and EXIF camera/lens extraction toggle.
    - **🎨 Display Preferences**: Default brand startup mode (*Combined Atelier*, *MetArt Classical*, *MetArtX Explicit*), colorway selector (*Antique Bronze*, *Electric Violet*, *Museum Ivory Light*), Date Format preferences, **Show Missing Exhibitions (Gap Analysis)** toggle, Master Loupe default magnification (`2x–5x`), and **Zero-Crop Hero & Muse VIP Backdrop** mode selectors.
    - **🤖 AI & Hardware Preferences**: Hardware-accelerated ONNX provider selector (`Auto`, `DirectML`, `CUDA`, `CPU`), WD14 fine-art aesthetic tagger controls, and batch Muse Face Recognition enrollment.

### Fine-Art Museum UI & Inspection Tools
- [ ] **Museum Exhibition UI Architecture**:
  - Refined gallery design with classical serif typography (*Cormorant Garamond*, *Cinzel*, and *Inter*).
  - Minimalist framing with generous negative space, subtle warm shadows, and dark velvet backdrops.
  - Clean top navigation: *Gallery*, *Artists (Photographers)*, *Musings (Models)*, *Collections*, *Films (Videos)*, *★ Favorites*.
- [ ] **Exhibition Detail Page & 4K Cinema Player (`#/sets/:slug`)**:
  - Dedicated exhibition showcase page replacing the stub `alert()` click handler.
  - Integrated 4K video cinema player with seekable HTTP 206 range streaming, resume playback checkpointing, and hotkey controls (<kbd>Space</kbd>/<kbd>K</kbd>, <kbd>J</kbd>/<kbd>L</kbd>, <kbd>F</kbd>, <kbd>M</kbd>).
  - High-resolution photo stills contact sheet grid with click-to-lightbox view.
  - Full-featured photo lightbox with smooth zoom, pan, keyboard arrow navigation, and auto-slideshow.
- [ ] **Resident Muses (Models) Directory & Profile Pages (`#/models`)**:
  - Implement missing `loadModels()` navigation view: curated fine-art muses directory with instant search, nationality flags, shoot counters, and measurements.
  - Muse profile pages (`#/models/:slug`) showcasing artist collaborations, debut exhibition, and resident photo sets/films.
- [ ] **High-Magnification Master Loupe Lens (100% Pixel Inspection)**:
  - Interactive circular loupe magnifying glass (2x to 5x zoom) for inspecting 60+ megapixel master stills.
  - Realistic curved glass refraction edge, highlight reflection, and smooth cursor tracking.
  - Split-screen side-by-side photo comparison for multi-shot lighting variations.
- [ ] **Ambient Soundscape Audio Player**:
  - Built-in atmospheric audio player with curated ambient soundscapes (lo-fi studio rain, classical piano, acoustic strings, natural breezes).
  - Floating mini-player in bottom corner with volume slider, track selection, and mute toggle.

### Artists, Taxonomy & EXIF Camera Pipeline
- [ ] **First-Class Photographer & Director Directory (`#/artists`)**:
  - Dedicated Artists directory alongside models, indexing renowned studio photographers (*Leonardo, Arkisi, Luca, Romy, Christian, Alex, Rion, etc.*).
  - Artist profile pages featuring biography, signature camera bodies, lighting styles, shoot counts, and their frequent muses.
  - Filter releases and sets by photographer or directorial aesthetic.
- [ ] **Architectural & Natural Setting Taxonomy**:
  - Comprehensive setting categorization: *Parisian Apartments, Tuscan Stone Villas, Mediterranean Sea Cliffs, Modernist Glass Lofts, Sunlit Woodlands, Classical Marble Baths, Private Gardens*.
  - Visual setting badge strip on release cards and detail pages.
- [ ] **EXIF Lens & Camera Metadata Inspector Engine**:
  - Ingestion pipeline extracting EXIF headers: Camera Body (*Sony A7R V, Hasselblad H6D, Canon EOS R5*), Lens Model, Focal Length (e.g. *85mm $f/1.4*), Aperture ($f$-stop), Exposure Time, and ISO.
  - Interactive "EXIF Specs" badge on photo sets and lightbox display.
- [ ] **Dual Aspect-Ratio Compositions Filter**:
  - 1-click filter between *Portrait / Vertical* (fine-art figure studies) and *Landscape / Panoramic* (architectural and wide-angle cinema).
- [ ] **Multi-Part Art Series Grouping**:
  - Multi-part session grouping (e.g. *Presenting Elena Parts I, II, & III*, *The Tuscan Suite*) with unified series overview cards.
- [x] **Official MetArt & MetArtX Open JSON API Provider (`server/providers/metart.js`)**:
  - Direct zero-key integration with `https://www.metart.com/api/galleries`, `/api/movies`, `/api/models` (`total: 4,584` models) and `https://www.metartx.com/api/galleries`, `/api/movies` (`200 OK` unauthenticated JSON).
  - Auto-sync official release dates, high-res model headshots (`/media/headshots/<slug>.jpg`), countries, ratings, photographer credits, and exhibition synopses into SQLite (`sets`, `models`, `artists`).
- [x] **MetArt & MetArtX Dual-Brand Missing Releases & Gap Analysis Engine (Grayscale Covers & Toggle)**:
  - Cross-references local SQLite archive against official MetArt (`www.metart.com/api/*`) and MetArtX (`www.metartx.com/api/*`) JSON catalogs (with StashDB fallback).
  - **Brand-Aware Gap Detection**: Gap analysis respects active brand filter (`metart` vs `metartx`), showing missing classical art photo sets or missing explicit cinema releases.
  - **Enable / Disable Toggle**: 1-click pill button in catalog toolbar (`Missing Sets: ON / OFF`) and Settings switch (*Display Preferences*) with `localStorage` persistence.
  - **Grayscale Cover Presentation**: Missing releases displayed with authentic cover art cached via local proxy (`/api/gap/cover/:id`), styled with antique bronze / electric violet grayscale filter (`filter: grayscale(100%) opacity(0.62)`).
  - **3-Way Scope Switcher**: `[ 🏛️ Vault Sets ]`, `[ 🌫️ Missing Gaps ]`, and `[ 🌐 Unified Catalog ]`.
  - **Performer & Artist Discography Completion**: Profiles feature an archive completion progress bar (e.g. *Elena — 3 / 11 MetArt Galleries Archived*) and photographer shoot completion tracking.
  - **Missing Release Details Modal**: Shows release date, credited muse, photographer, shoot location, copy title shortcut, and official MetArt / StashDB link.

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
  - **MetArt Classical Atelier Persona Preset**:
    - Elevated European fine-art atelier critique emphasizing classical figure composition, natural light, and muse aesthetics (`temperature: 0.65`, `num_predict: 200`).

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
    - Serialized verification payload stored under key `studio_age_verified`: `{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "MetArt" }`.
    - Configurable Expiration TTL (Default 30 Days; selectable options for *Session-Only*, *24 Hours*, *7 Days*, *30 Days*, *90 Days*, or *Permanent / Device Remembered*).
    - Proactive expiration check on application boot: compares `Date.now() > record.expiresAt`; automatically wipes expired consent and re-activates the modal gate.
  - **Zero-Flicker Instant Blocking Pipeline**: Synchronous inline head-script check executed prior to first DOM paint to prevent momentary flash of adult thumbnails or video clips during initial page load.
  - **Settings Modal Integration (Display & Vault Preferences Tab)**:
    - Master toggle to enable/disable the Age-Verification Gate (for private offline single-user vaults vs shared LAN environments).
    - Expiration duration selector dropdown to adjust consent TTL.
    - 1-Click `Reset Verification Status` button to instantly revoke stored consent and test/preview the gate modal.
  - **Cross-Studio Shared Standard**: Reusable modular component deployable identically across all 9 studio vaults and the central StudioGateway portal hub.

---

## 💾 Multi-Drive Storage Health & Fine-Art Cinema Quality Engine

- [ ] **Multi-Drive Storage Health & Capacity Meter Dashboard with Studio Quality Mode Switcher (`server/storage.js`, `GET /api/system/storage`, & `#storageHealthCard`)**:
  - **Multi-Volume Telemetry**: Live volume progress allocation bars across local/NAS drives, free space stats, high-water alerts (>82%), and 1-click Windows volume fast-mount shortcuts.
  - **Local Vault vs Studio Catalog Dual KPI**: Query local fine-art items (`media_items.size_bytes`) vs official 642+ movies & galleries catalog (`cache/metadata/metart_catalog.json`).
  - **Resolution Era Modeling**:
    - *Classic Era (2000–2008)*: Master stills & SD cinema (~500 MB / set).
    - *1080p Full HD Era (2009–2015)*: 1080p Full HD films (~2.5 GB / movie).
    - *4K Cinema Era (2015–present)*: 4K 60fps cinema masters (~7.5 GB / movie) + 50MP photo zips.
  - **Interactive Quality Mode Switcher**:
    - **🌟 Master 4K Cinema**: ~9.8 TB total catalog.
    - **📺 1080p Collection**: ~4.2 TB total catalog (saves ~5.6 TB / 57.1% disk space).
    - Dynamic era breakdown pills and vault coverage calculation.
