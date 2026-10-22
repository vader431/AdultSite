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

---

## 📌 Active & Upcoming Enhancements

### Settings Modal & Configuration System
- [ ] **Comprehensive 4-Tab Atelier Settings Modal (`#settingsModal` & `server/config.js`)**:
  - Implement the complete in-app Settings Modal (replacing static `config.json`-only editing) with 4 dedicated tabs:
    - **📁 Storage Paths & Database**: Multi-path volume manager for `MetArt` and `MetArtX` directories (`GET/POST /api/config`), brand assignment per source path, non-blocking multi-core `ffmpeg` scan & thumbnail queue status (`GET /api/scan/status`), and 1-click **Recreate Clean Database** (`POST /api/database/recreate`).
    - **🌐 Official Metadata & Dates**: 1-click **Sync Official MetArt & MetArtX Open REST API** (`https://www.metart.com/api/galleries` & `https://www.metartx.com/api/movies` — verified live `200 OK` open JSON for 4,584+ models, photographer credits with UUIDs, exact release dates, tags, and high-res cover art without API keys), StashDB GraphQL fallback configuration, and EXIF camera/lens extraction toggle.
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
- [ ] **Official MetArt & MetArtX Open JSON API Provider (`server/providers/metart.js`)**:
  - Direct zero-key integration with `https://www.metart.com/api/galleries`, `/api/movies`, `/api/models` (`total: 4,584` models) and `https://www.metartx.com/api/galleries`, `/api/movies` (`200 OK` unauthenticated JSON).
  - Auto-sync official release dates, high-res model headshots (`/media/headshots/<slug>.jpg`), countries, ratings, photographer credits, and exhibition synopses into SQLite (`sets`, `models`, `artists`).
- [ ] **MetArt & MetArtX Dual-Brand Missing Releases & Gap Analysis Engine (Grayscale Covers & Toggle)**:
  - Cross-references local SQLite archive against official MetArt (`www.metart.com/api/*`) and MetArtX (`www.metartx.com/api/*`) JSON catalogs (with StashDB fallback).
  - **Brand-Aware Gap Detection**: Gap analysis respects active brand filter (`metart` vs `metartx`), showing missing classical art photo sets or missing explicit cinema releases.
  - **Enable / Disable Toggle**: 1-click pill button in catalog toolbar (`Missing Sets: ON / OFF`) and Settings switch (*Display Preferences*) with `localStorage` persistence.
  - **Grayscale Cover Presentation**: Missing releases displayed with authentic cover art cached via local proxy (`/api/gap/cover/:id`), styled with antique bronze / electric violet grayscale filter (`filter: grayscale(100%) opacity(0.62)`).
  - **3-Way Scope Switcher**: `[ 🏛️ Vault Sets ]`, `[ 🌫️ Missing Gaps ]`, and `[ 🌐 Unified Catalog ]`.
  - **Performer & Artist Discography Completion**: Profiles feature an archive completion progress bar (e.g. *Elena — 3 / 11 MetArt Galleries Archived*) and photographer shoot completion tracking.
  - **Missing Release Details Modal**: Shows release date, credited muse, photographer, shoot location, copy title shortcut, and official MetArt / StashDB link.


---

## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [ ] **Dual-Brand & Fine-Art Museum Filter Matrix (`server/db.js` & `client/js/app.js`)**:
  - Filter across brand imprints (*MetArt Classical*, *MetArtX Explicit*, or *Combined Atelier*).
  - Filter by Artist (Photographer / Director) directory.
- [ ] **Environment, Setting & Technical EXIF Filtering**:
  - Setting filter: *Natural Outdoor Studies* vs *Indoor Architectural / Studio*.
  - EXIF technical specs filter: Camera body (e.g. *Canon EOS, Nikon, Sony Alpha*) and prime lens focal length.
- [ ] **MetArt Museum Filter Drawer UI & Active Filter Chips Bar**:
  - Antique bronze and electric violet luxury drawer with live exhibit counts.
  - Active filter chips bar and URL hash synchronization (`#/gallery?brand=metart&artist=leonardo&setting=outdoor`).


---

## 💃 Models Measurements Silhouette Visualizer

- [ ] **Classical Vitruvian Sculpture Silhouette**:
  - Antique bronze and marble patina outline overlay displaying Greek canonical proportions (golden ratio $\phi \approx 1.618$).
  - Resident muse physical specifications card with measurement calipers.

---

## 🤖 Supported Local LLM & Vision Models Matrix (Ollama / Local OpenAI Endpoint)

- [ ] **Standardized Local Model Support & Studio Integration (`server/ai/` & `#settingsModal`)**:
  - **Tier 1 (Ultra-Fast Lightweight Editorial & Summary Chips — 1B to 3B Parameters)**:
    - `llama3.2:3b` / `llama3.2:1b`: Instant gallery synopsis generation and card summary chips (<2.2 GB VRAM, 80+ tok/s).
    - `gemma2:2b`: Ultra-fast CPU-compatible model for museum catalog indexing and structured JSON muse tags.
    - `qwen2.5:3b`: Lightweight multilingual model for foreign artist notes.
  - **Tier 2 (High-Art Editorial & Muse Biographies — 7B to 14B Parameters)**:
    - `gemma2:9b-instruct`: Primary recommended model for MetArt — poetic, elevated fine-art prose, aesthetic critique, and museum exhibition tone.
    - `llama3.1:8b-instruct`: Detailed muse biography synthesizer, photographer portfolio retrospectives, and classic art homage commentary.
    - `qwen2.5:7b-instruct` / `qwen2.5:14b-instruct`: Multilingual powerhouse for authentic translation of Czech, Russian, French, and Italian muse profiles and photographer notes.
    - `mistral:7b-instruct`: High-coherence reasoning for artistic narrative summaries and studio setting descriptions.
  - **Tier 3 (Vision-Language Multimodal Analysis — 8B to 13B Parameters)**:
    - `llama3.2-vision:11b` & `llava:7b`: Visual appreciation of high-resolution pictorial stills (lighting direction, chiaroscuro contrast, natural outdoor settings, classical poses).
  - **Tier 4 (Vector Embeddings & Semantic Search)**:
    - `nomic-embed-text` & `bge-m3`: Semantic retrieval for artistic concepts (e.g., *"golden hour tuscan villa nude portraiture"*).
  - **MetArt Fine-Art Atelier Preset**:
    - Sophisticated, poetic, non-vulgar fine-art critique celebrating feminine aesthetics, natural lighting, and master photographer craftsmanship (`temperature: 0.65`, `num_predict: 200`).
