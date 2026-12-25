# Twistys Awards & Hall of Fame Vault

Pop-glamour studio media vault and 4K video cinema archive running on dedicated port 3003. Powered by native SQLite WAL, Treat of the Month (TOTM) awards matrix, Legend Hall of Fame, S/A/B/C/D personal tier list builder, and 5-point hover video scrubber.

---

## ✨ Features

- **Signature Glossy Light Pop UI**: High-energy air design system with hot raspberry (`#e11d48`), candy pop pink (`#db2777`), sunshine gold laurels, and 1-click *Midnight Plum* dark mode toggle.
- **Treat of the Month (TOTM) & TOTY Matrix**: Interactive 2000–2026 visual calendar tracking crowned award winners and nominees with gold laurels and trophies.
- **Trophy Cabinet & Legend Hall of Fame (`#/hall-of-fame`)**: Career award counters, golden trophy milestones, and debut release flashbacks.
- **Sub-Brand Network Selector**: Filter across *Twistys Solo*, *Twistys Hardcore*, and *When Girls Play*.
- **S/A/B/C/D Tier-List Builder (`#/tier-list`)**: Drag-and-drop performer ranking board with local persistence and PNG/JSON export.
- **5-Point Hover Video Scrubber**: Equidistant 5-zone keyframe preview on video cards with hot raspberry progress bar.

---

## 🚀 Quick Start

```bash
npm install
npm start
# Server starts on http://localhost:3003
```

Or use Windows batch scripts: `start.bat`, `stop.bat`, `restart.bat`.

---

## 🗺️ Documentation

- **[TODO.md](./TODO.md)** — Twistys Vault Roadmap & Enhancements

---

## 🧩 Cross-Vault Features (Current Baseline)

- **PWA & Offline Shell:** Installable web app manifest (`short_name <= 12`, `🏴‍☠️ Cpt.Jack`, `any` and padded `maskable` icons), `js/pwa.js`, lightweight offline shell `sw.js` (never caches `/api/*`, `/stream/*`, or `/cache/*`), and `/` Quick Search shortcut.
- **Responsive Layouts:** Breakpoints through compact phone (`<= 420px`), safe-area bottom insets, `44px` touch targets, and `16px` search inputs (`styles.css?v=5.3`).
- **Archive Assistant (`Ctrl+J` / `⌘J`):** Floating slide-over drawer toggling between **`Gemini AI`** (optional server-only `GEMINI_API_KEY`) and **`Offline Catalog`** (6 read-only catalog tools, zero key required) with starter prompts, clickable result cards, and `localStorage` history.
- **Exact Runtimes & Photo Sets Rule (`app.js?v=5.5`):** Preserves exact per-clip `hh:mm:ss` / `mm:ss` video runtimes and shows image counts **only** on the Photo Sets page (`/sets?type=photo`); all other pages (including the main page hero showcase and both home rows) display runtime, with History Mode query strings preserved across navigation.
