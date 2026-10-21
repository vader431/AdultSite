# CinemaVault — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for **CinemaVault: Feature Films & Multi-Scene Theatrical Archive** (Port 3006).

- **Local Path**: `c:\Users\User\Desktop\CinemaVault`
- **Port**: `3006` (`http://localhost:3006` / `cinemavault.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 📌 Architecture & Design Milestones

### Core Lifecycle & Theatrical Cinema Architecture (Port 3006)
- [ ] **Collision-Free Server Architecture (Port 3006)**:
  - Independent native SQLite WAL database (`data/library.sqlite`) and Express 206 progressive video streaming server on port 3006.
  - Dedicated lifecycle scripts (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`).
  - Desktop shortcuts (`Start CinemaVault.lnk`, `Stop CinemaVault.lnk`).
  - Dynamic multi-path mounting in `config.json` optimized for massive multi-gigabyte film files (10–40GB per feature).
- [ ] **Containerization & Docker Deployment (Port 3006)**:
  - Standalone `Dockerfile` and `docker-compose.yml` for isolated containerized deployment on port 3006.
  - Read-only volume mounting for feature film archives, multi-disc sets, and persistent SQLite database (`/data/library.sqlite`).
  - Faststart MOOV atom validation worker to ensure immediate HTTP 206 streaming without buffering pauses.
- [ ] **Golden Age Theatrical Design System**:
  - Deep midnight noir `#08090c` backdrop with cinema gold `#eab308` / `#f59e0b`, velvet burgundy `#881337`, and polished platinum accents.
  - Theatrical one-sheet movie poster framing (`2:3` vertical aspect ratio) with high-res 16:9 cinematic widescreen backdrops.
  - Interactive 3D **Box-Art Flip Card**: 1-click flip between **Front Poster**, **Back Box Art** (synopsis, technical specs, scene breakdowns), and **Full Jacket Wrap**.

---

## 📌 Relational Scenes & Chapter Splitting Engine

- [ ] **Hierarchical Movie & Chapter Schema**:
  - Relational SQLite schema separating features into discrete, queryable scenes:
    - `movies` (title, original title, director, studio/imprint, release year, duration, synopsis, box art, awards).
    - `movie_scenes` (scene number, start/end timestamps, title, synopsis, keyframe preview).
    - `scene_performers` (cast per individual scene with lead/cameo roles).
  - Ingestion scanner auto-parsing chapter metadata and timestamps from MKV/MP4 internal markers via `ffprobe`.
- [ ] **Interactive Scene Selector Drawer (Quick-Jump)**:
  - Slide-out bottom tray / drawer displaying all scenes with preview thumbnails, timestamps, and credited performers.
  - 1-click instant jump seeking the video directly to `video.currentTime = scene.start_time`.

---

## 📌 VOD Progressive Cinema Player & Storyboard Trickplay

- [ ] **Segmented Chapter Bar on Video Timeline**:
  - Color-coded chapter segments on the scrub bar reflecting each individual scene.
  - Dynamic hover tooltip over segments displaying Scene Title, Cast in that scene, and exact timestamp.
- [ ] **Storyboard Trickplay / WebVTT Sprite Scrubber**:
  - High-performance keyframe sprite sheet (`keyframes_sprite.webp`) with WebVTT timestamps generated every 10 seconds.
  - Smooth, real-time visual scrubbing across 2+ hour feature films without network buffering lag.
- [ ] **Playback Checkpointing & Multi-Track Audio/Subtitles**:
  - Precision timestamp resume in `localStorage` with "Resume Watching" prompt.
  - Subtitle track selector (`.srt`/`.vtt`) and multi-audio channel switcher.

---

## 📌 Ensemble Cast, Auteurs & Studio Imprints

- [ ] **Comprehensive 4-Tab Theatrical Settings Modal (`#settingsModal` & `server/config.js`)**:
  - Implement the unified 4-tab Settings Modal tailored for full-length feature films:
    - **📁 Storage Paths & Database**: Multi-drive storage manager optimized for 10–40 GB feature film folders and multi-disc editions, background `ffprobe` chapter parser + storyboard sprite sheet worker queue status (`GET /api/scan/status`), Faststart MOOV atom optimization toggle, and 1-click **Recreate Clean Database** (`POST /api/database/recreate`).
    - **🌐 Official Metadata & Dates**: 1-click **Sync Official Gamma Algolia + Project1Service + TMDB / StashDB Movie APIs** (syncing front/back theatrical box art, release years, director credits, studio imprints, awards, and per-scene cast breakdowns), API key configuration, and MKV/MP4 container timestamp fallback.
    - **🎨 Display Preferences**: Golden Age Theatrical theme selector (*Cinema Gold*, *Velvet Burgundy*, *IMAX Obsidian*, *Silver Screen Light*), default 3D Box-Art Flip Card view (*Front Poster* vs *Full Jacket*), configurable Date Format selector, **Show Missing Feature Films (Filmography Gap Analysis)** toggle, and **Zero-Crop Hero & Star Backdrop** mode selectors.
    - **🤖 AI & Hardware Preferences**: DirectML/CUDA/CPU ONNX execution provider selector, GPU benchmark utility, scene-level cast face recognition (`Identify Scene Cast`), and batch Ensemble Cast Face Enrollment.
- [ ] **Cast & Crew Filmography Directory (`#/cast`)**:
  - Comprehensive performer profiles distinguishing between **Full Feature Films** (starring roles) and individual scene appearances.
- [ ] **Director & Classic Studio Imprints Directory (`#/directors`, `#/studios`)**:
  - Indexing legendary feature adult directors (Bree Mills, Axel Braun, Paul Thomas, etc.) and classic cinema studios (Wicked Pictures, Digital Playground, Private, Elegant Angel).
  - Award laurels showcase (*AVN / XBIZ Feature Movie of the Year, Best Director*).
- [ ] **Official Gamma Algolia + Project1Service Feature Film API Provider (`server/providers/cinemavault.js`)**:
  - Queries Gamma Entertainment's live Algolia index (`TSMKFA364Q-dsn.algolia.net` — 70,617+ scenes/movies) and Project1Service (`/v2/releases?type=movie`) alongside TMDB / StashDB Movie GraphQL to automatically pull theatrical box art, full movie synopses, director credits, and per-scene cast breakdowns.
- [ ] **CinemaVault Missing Feature Films & Studio Filmography Gap Analysis Engine (Grayscale Posters & Toggle)**:
  - Cross-references local SQLite archive against official full-length feature movie catalogs via Gamma Algolia, Project1Service, TMDB API & StashDB Movie GraphQL endpoint.
  - **Director & Studio Filmography Gap Audit**: Comprehensive filmography tracking by director (e.g. *Axel Braun, Bree Mills*) and classic cinema studios (*Wicked Pictures, Digital Playground, Private, Elegant Angel*), identifying missing feature films.
  - **Enable / Disable Toggle**: 1-click pill button in movie theatre toolbar (`Missing Movies: ON / OFF`) and Settings switch (*Display Preferences*) with `localStorage` persistence.
  - **Grayscale Theatrical One-Sheet Presentation**: Missing movies displayed with authentic theatrical vertical 2:3 posters cached via local proxy (`/api/gap/poster/:id`), styled with cinema-gold/velvet-burgundy grayscale filter (`filter: grayscale(100%) opacity(0.62)`).
  - **3-Way Scope Switcher**: `[ 🏛️ Vault Features ]`, `[ 🌫️ Missing Gaps ]`, and `[ 🌐 Complete Filmography ]`.
  - **Cast & Star Filmography Completion**: Actress and actor profiles show filmography completion progress bar (e.g. *Riley Reid — 12 / 38 Full Feature Films Archived*).
  - **Missing Movie Details Modal**: Shows release year, director, studio imprint, runtime, full ensemble cast, synopsis, copy title shortcut, and TMDB / StashDB links.
