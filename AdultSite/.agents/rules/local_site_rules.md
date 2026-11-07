# Project Rules: Local Media & Gallery Web Application

## 1. Project Overview & Scope
- **Nature of Application:** Fully local, self-hosted media gallery and video streaming web application designed for organizing, indexing, and viewing high-resolution photo sets and video content.
- **Local-First & Offline:** 100% of data, media assets, and operations must run locally. Zero telemetry, zero external tracking, and zero leaks to third-party CDNs or cloud services.

---

## 2. Architecture & Tech Stack Rules
- **Backend / Local Server:**
  - Lightweight local server (e.g., Node.js / Fastify / Express or Python / FastAPI).
  - Efficient file system scanning and indexing.
  - SQLite for fast local relational storage (sets, models/performers, tags, media files).
- **Frontend:**
  - Modern, clean UI built with responsive layout.
  - Dark mode by default with minimal chrome to keep full visual focus on the media.
  - High-performance thumbnail grids with virtualized scrolling for large libraries.
- **Media Processing:**
  - Local thumbnail & preview generation (using `ffmpeg` / `sharp` or native canvas).
  - Video streaming support via HTTP byte-range requests (`Accept-Ranges: bytes`) for smooth seeking.

---

## 3. Core Feature Specifications (Inspired by InTheCrack UI/UX)
- **Model / Performer Profiles:**
  - Dedicated profile pages indexing all shoots/sets for a specific performer.
  - Bio, shoot count, cover banner, and chronological gallery list.
- **Set & Gallery Architecture:**
  - Grouping by Set / Shoot (e.g., `Set #001 - [Model Name] - [Date]`).
  - Seamless division between Photo Sets (high-res image gallery) and Video Releases.
- **Photo Set Viewer:**
  - High-speed thumbnail grid with customizable sizing.
  - Fullscreen lightbox viewer with keyboard navigation (`ArrowLeft`, `ArrowRight`, `Escape`, `Space`).
  - Pan & zoom capability for high-resolution images.
  - Slide/filmstrip overview bar at the bottom.
- **Video Player:**
  - HTML5 video player with keyboard shortcuts (seek 5s, volume, fullscreen).
  - Hover scrub preview / storyboard thumbnails if generated.
  - Direct format switching / resolution quality selector if multiple versions exist.
- **Tagging & Filtering:**
  - Flexible tag taxonomy (models, categories, shoot date, studio/creator).
  - Quick multi-tag search and sorting (alphabetical, date added, shoot date, rating).

---

## 4. Privacy, Security & Data Handling
- **Air-Gapped Operation:** No external scripts, analytics, fonts, or tracking pixels. All fonts, icons, and libraries must be bundled locally.
- **Local File Safety:**
  - Read-only media mount by default to prevent accidental deletion or file corruption.
  - Sanitized path parsing to avoid path traversal vulnerabilities on local endpoints.
- **Optional Local Authentication:**
  - Optional local session PIN/passcode lock for privacy on shared local machines or home networks.

---

## 5. Coding & Performance Standards
- **Lazy Loading & Virtualization:** Always lazy-load images and virtualize long lists to prevent browser memory bloat on sets containing hundreds of 4K+ images.
- **Asset Caching:** Local browser caching for thumbnails and static metadata.
- **Clean Project Structure:**
  ```text
  AdultSite/
  ├── server/            # Backend server, API routes, streaming handlers
  ├── client/            # Frontend SPA or server-rendered templates & UI
  ├── data/              # SQLite database and app settings
  ├── cache/             # Generated thumbnails, video preview sprites
  └── .agents/rules/     # Workspace assistant rules
  ```
