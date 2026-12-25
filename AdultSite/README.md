# Studio Archive — Local 4K Cinema & Photo Vault

High-performance local media gallery, 4K 60fps HTTP 206 streaming server, and multi-studio catalog manager powered by Node.js, native SQLite WAL (`node:sqlite`), and ONNX Runtime computer vision.

---

## ✨ Key Features

- **Native SQLite WAL Database**: Zero-dependency SQLite catalog (`node:sqlite`) with multi-performer relational linking (`set_models`), tag taxonomy (`set_tags`), and facial vector storage (`performer_faces`).
- **High-Speed Async Media Scanner**:
  - Preloaded in-memory index with fast-skip for unchanged folders (`~14 ms` incremental library scans).
  - Automatic hybrid collection merging across split `Pictures` and `Videos` storage directories.
  - Non-blocking multi-core `ffmpeg` background worker pool for WebP photo thumbnails and 5-point video hover scrubbers.
- **Official Studio Metadata & Gap Analysis**:
  - Synchronizes official release dates, filming locations, 24 global regions, multi-scene breakdowns, performer biometrics, and 9-category Studio Ratings (`itc_rating`).
  - **Missing Sets & Gap Analysis**: Cross-references local vault holdings against the complete official catalog with grayscale cover previews and 3-way scope switching (*Vault Sets* / *Missing Gaps* / *Unified Catalog*).
- **Zero-Crop Showcase UI & Multi-Theme Engine**:
  - Configurable **Uncropped Dual-Layer Showcase** Hero Banner and 4 **Performer VIP Backdrop** modes (*Mosaic*, *Full Fit*, *Focal Y%*, *Classic*).
  - 4 curated themes (*Gold Luxury*, *Ruby Velvet*, *Cyber Obsidian*, *Minimal Studio Light*).
- **Local AI Computer Vision**:
  - Hardware-accelerated ONNX Runtime (`DirectML` / `CUDA` / `CPU`) running WD14 auto-tagging and UltraFace + ArcFace performer co-star recognition.

---

## 🚀 Quick Start

### 1. Local Node.js Startup

```bash
npm install
npm start
```

Or use the one-click Windows lifecycle scripts:
- `start.bat` — Terminates any stale port-3000 processes, starts the server, and opens `http://localhost:3000`
- `stop.bat` — Cleanly stops the running server
- `restart.bat` — Restarts the server

### 2. Docker Deployment

See [DOCKER.md](./DOCKER.md) for full containerization details:

```bash
docker compose up -d --build
```

---

## 🗺️ Roadmap & Documentation

- **[TODO.md](./TODO.md)** — Master Studio Archive Ecosystem Index
- **[TODO_INTHETRACK.md](./TODO_INTHETRACK.md)** — InTheCrack Vault Roadmap (Port 3000)
- **[CHANGELOG.md](./CHANGELOG.md)** — Detailed Release History & Changelog

---

## 🧩 Cross-Vault Features (Current Baseline)

- **PWA & Offline Shell:** Installable web app manifest (`short_name <= 12`, `🏴‍☠️ Cpt.Jack`, `any` and padded `maskable` icons), `js/pwa.js`, lightweight offline shell `sw.js` (never caches `/api/*`, `/stream/*`, or `/cache/*`), and `/` Quick Search shortcut.
- **Responsive Layouts:** Breakpoints through compact phone (`<= 420px`), safe-area bottom insets, `44px` touch targets, and `16px` search inputs (`styles.css?v=5.3`).
- **World Map Explorer Themes:** 6 vector map themes with toggleable graticule grid, `localStorage` persistence, `?theme=` URL override, and Left/Right keyboard controls (`map_explorer.css?v=3.7`, `map_explorer.js?v=3.8`).
- **Archive Assistant (`Ctrl+J` / `⌘J`):** Floating slide-over drawer toggling between **`Gemini AI`** (optional server-only `GEMINI_API_KEY`) and **`Offline Catalog`** (6 read-only catalog tools, zero key required) with starter prompts, clickable result cards, and `localStorage` history.
- **Exact Runtimes & Photo Sets Rule (`app.js?v=5.5`):** Preserves exact per-clip `hh:mm:ss` / `mm:ss` video runtimes (`POST /api/catalog/exact-durations`) and shows image counts **only** on the Photo Sets page (`/sets?type=photo`); all other pages (including the main page hero showcase and both home rows) display runtime, with History Mode query strings preserved across navigation.
