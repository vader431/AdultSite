# DigitalDesire — Editorial Glamour & Fine-Art Cinema Vault

Bespoke local media archive and 4K streaming gallery inspired by high-fashion editorial magazines. Runs on dedicated port 3001 with native SQLite WAL, two-page book reader, 5-point hover scrubber, and era timeline explorer.

---

## ✨ Features

- **Digital Noir Editorial UI**: Centered 6-column grid matching the official layout, vertical 2:3 magazine aspect ratio, Playfair Display & Cinzel typography.
- **Two-Page Spread Reader**: Dual-page horizontal book/magazine viewer with center spine shadow, keyboard page turning (<kbd>←</kbd> / <kbd>→</kbd>), and 2.5x high-magnification circular loupe lens.
- **Chronological Era Timeline**: Rapid navigation across *Classic (2000–2009)*, *HD (2010–2018)*, and *4K Era (2019–Present)*.
- **5-Point Hover Video Scrubber**: Instant 5-zone keyframe preview on video cards with position indicator.
- **Local AI Face Recognition**: UltraFace + ArcFace ONNX facial embedding index with 1-click uncredited co-star identification.
- **Multi-Studio Metadata Engine**: StashDB GraphQL + offline EXIF/container timestamp extraction eliminating scan-day fallback dates.

---

## 🚀 Quick Start

```bash
npm install
npm start
# Server starts on http://localhost:3001
```

Or use Windows batch scripts: `start.bat`, `stop.bat`, `restart.bat`.

---

## 🗺️ Documentation

- **[TODO.md](./TODO.md)** — DigitalDesire Vault Roadmap & Enhancements

---

## 🧩 Cross-Vault Features (Current Baseline)

- **PWA & Offline Shell:** Installable web app manifest (`short_name <= 12`, `🏴‍☠️ Cpt.Jack`, `any` and padded `maskable` icons), `js/pwa.js`, lightweight offline shell `sw.js` (never caches `/api/*`, `/stream/*`, or `/cache/*`), and `/` Quick Search shortcut.
- **Responsive Layouts:** Breakpoints through compact phone (`<= 420px`), safe-area bottom insets, `44px` touch targets, and `16px` search inputs (`styles.css?v=5.3`).
- **Archive Assistant (`Ctrl+J` / `⌘J`):** Floating slide-over drawer toggling between **`Gemini AI`** (optional server-only `GEMINI_API_KEY`) and **`Offline Catalog`** (6 read-only catalog tools, zero key required) with starter prompts, clickable result cards, and `localStorage` history.
- **Exact Runtimes & Photo Sets Rule (`app.js?v=5.5`):** Preserves exact per-clip `hh:mm:ss` / `mm:ss` video runtimes and shows image counts **only** on the Photo Sets page (`/sets?type=photo`); all other pages (including the main page hero showcase and both home rows) display runtime, with History Mode query strings preserved across navigation.
