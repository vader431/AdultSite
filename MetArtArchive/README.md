# MetArt & MetArtX Atelier Vault

Dual-brand fine-art figure study gallery and 4K erotic cinema archive running on dedicated port 3002. Powered by native SQLite WAL with seamless brand switching between MetArt classical fine-art and MetArtX cinema releases.

---

## ✨ Features

- **Dual-Brand Atelier Experience**: Instant 1-click brand switching between:
  - 🏛️ **MetArt**: Classical fine-art nude galleries, sensual outdoor studies, obsidian & antique bronze colorway (`#c29b62`).
  - ⚔️ **MetArtX**: Explicit 4K cinema releases, high-intensity erotic encounters, obsidian & electric violet colorway (`#a855f7`).
- **5-Point Hover Video Scrubber**: Equidistant keyframe previewing across fine-art films with active bronze/violet scrubber bar.
- **Photographer & Artist Recognition**: Dedicated credit tracking for renowned studio artists and directors (*Leonardo, Arkisi, Luca, Romy, Christian*).
- **Multi-Path Volume Mounting**: Discrete external storage path support for high-res photo archives and cinema directories.
- **Museum UI Architecture**: Minimalist framing, generous negative space, Cormorant Garamond serif typography.

---

## 🚀 Quick Start

```bash
npm install
npm start
# Server starts on http://localhost:3002
```

Or use Windows batch scripts: `start.bat`, `stop.bat`, `restart.bat`.

---

## 🗺️ Documentation

- **[TODO.md](./TODO.md)** — MetArt & MetArtX Atelier Roadmap & Specifications

---

## 🧩 Cross-Vault Features (Current Baseline)

- **PWA & Offline Shell:** Installable web app manifest (`short_name <= 12`, `🏴‍☠️ Cpt.Jack`, `any` and padded `maskable` icons), `js/pwa.js`, lightweight offline shell `sw.js` (never caches `/api/*`, `/stream/*`, or `/cache/*`), and `/` Quick Search shortcut.
- **Responsive Layouts:** Breakpoints through compact phone (`<= 420px`), safe-area bottom insets, `44px` touch targets, and `16px` search inputs (`styles.css?v=5.3`).
- **Archive Assistant (`Ctrl+J` / `⌘J`):** Floating slide-over drawer toggling between **`Gemini AI`** (optional server-only `GEMINI_API_KEY`) and **`Offline Catalog`** (6 read-only catalog tools, zero key required) with starter prompts, clickable result cards, and `localStorage` history.
- **Exact Runtimes & Photo Sets Rule (`app.js?v=5.5`):** Preserves exact per-clip `hh:mm:ss` / `mm:ss` video runtimes and shows image counts **only** on the Photo Sets page (`/sets?type=photo`); all other pages (including the main page hero showcase and both home rows) display runtime, with History Mode query strings preserved across navigation.
