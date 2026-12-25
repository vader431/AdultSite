# GiveMePink Cinema & Solo Fetish Vault

Vibrant neon-noir 4K solo cinema gallery and progressive streaming vault running on dedicated port 3004. Powered by native SQLite WAL, 5-point hover video scrubber, and granular anatomical taxonomy.

---

## ✨ Features

- **Neon Noir & Hot Pink Design System**: Ultra-dark obsidian backdrop (`#08090d`) with electric laser pink (`#ff2a85`), heart rating badges (`❤️ 4.85`), and duration chips.
- **5-Point Hover Video Scrubber**: Native 5-zone video card scrubber with instant frame swapping and position indicator.
- **Progressive Cinema Player**: Seekable 206 streaming optimized for 40–50 min full-length ultra-HD solo releases with playback checkpointing.
- **Multi-Path Video Mounting**: Dynamic storage path mapping across classic and modern HD directories.

---

## 🚀 Quick Start

```bash
npm install
npm start
# Server starts on http://localhost:3004
```

Or use Windows batch scripts: `start.bat`, `stop.bat`, `restart.bat`.

---

## 🗺️ Documentation

- **[TODO.md](./TODO.md)** — GiveMePink Cinema Roadmap & Specifications

---

## 🧩 Cross-Vault Features (Current Baseline)

- **PWA & Offline Shell:** Installable web app manifest (`short_name <= 12`, `🏴‍☠️ Cpt.Jack`, `any` and padded `maskable` icons), `js/pwa.js`, lightweight offline shell `sw.js` (never caches `/api/*`, `/stream/*`, or `/cache/*`), and `/` Quick Search shortcut.
- **Responsive Layouts:** Breakpoints through compact phone (`<= 420px`), safe-area bottom insets, `44px` touch targets, and `16px` search inputs (`styles.css?v=5.3`).
- **Archive Assistant (`Ctrl+J` / `⌘J`):** Floating slide-over drawer toggling between **`Gemini AI`** (optional server-only `GEMINI_API_KEY`) and **`Offline Catalog`** (6 read-only catalog tools, zero key required) with starter prompts, clickable result cards, and `localStorage` history.
- **Exact Runtimes & Photo Sets Rule (`app.js?v=5.5`):** Preserves exact per-clip `hh:mm:ss` / `mm:ss` video runtimes and shows image counts **only** on the Photo Sets page (`/sets?type=photo`); all other pages (including the main page hero showcase and both home rows) display runtime, with History Mode query strings preserved across navigation.
