# 👑 Penthouse Gold — Legacy Pet of the Year & Editorial Atelier Archive

Penthouse Gold is a dedicated editorial glamour and centerfold magazine reader running on port **3010** (`http://localhost:3010` / `penthouse.localhost`).

## 🌟 Highlights
- **Black & Penthouse Gold Theme**: Editorial luxury aesthetic (`#08080a` and `#d4af37`).
- **Double-Page Centerfold Reader**: Smooth two-page magazine layout and high-res horizontal pan & zoom.
- **Pet of the Month / Pet of the Year Calendar**: Chronological archive timeline.
- **High-Res Photo Sets**: Instant caching and thumbnail generation for Penthouse shoots.
- **Comprehensive 4-Tab Settings Modal**: Clean database recreation, multi-path storage, and reader preferences.

## 🚀 Quick Start
```bash
npm install
npm run scan
npm start
```

---

## 🧩 Cross-Vault Features (Current Baseline)

- **PWA & Offline Shell:** Installable web app manifest (`short_name <= 12`, `🏴‍☠️ Cpt.Jack`, `any` and padded `maskable` icons), `js/pwa.js`, lightweight offline shell `sw.js` (never caches `/api/*`, `/stream/*`, or `/cache/*`), and `/` Quick Search shortcut.
- **Responsive Layouts:** Breakpoints through compact phone (`<= 420px`), safe-area bottom insets, `44px` touch targets, and `16px` search inputs (`styles.css?v=5.3`).
- **Archive Assistant (`Ctrl+J` / `⌘J`):** Floating slide-over drawer toggling between **`Gemini AI`** (optional server-only `GEMINI_API_KEY`) and **`Offline Catalog`** (6 read-only catalog tools, zero key required) with starter prompts, clickable result cards, and `localStorage` history.
- **Exact Runtimes & Photo Sets Rule (`app.js?v=5.5`):** Preserves exact per-clip `hh:mm:ss` / `mm:ss` video runtimes and shows image counts **only** on the Photo Sets page (`/sets?type=photo`); all other pages (including the main page hero showcase and both home rows) display runtime, with History Mode query strings preserved across navigation.
