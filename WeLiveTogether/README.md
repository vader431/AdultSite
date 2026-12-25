# 🌴 We Live Together — Miami Reality Loft & Sapphic Cinema Vault

We Live Together is a dedicated local streaming vault and roommate chemistry archive running on port **3007** (`http://localhost:3007` / `welivetogether.localhost`).

## 🌟 Highlights
- **Miami Penthouse Loft Theme**: Sun-drenched cyan (`#06b6d4`), coral rose (`#f43f5e`), and warm gold accents.
- **Loft Floorplan Explorer**: Filter scenes by room location in the luxury Miami penthouse (*Master Bedroom, Pool Deck, Living Room Couch, Kitchen Counter, Bathroom Spa*).
- **Roommate Co-Star Chemistry Matrix**: Track duo roommate shoots, shared scene volume, and chemistry ratings.
- **Chronological Eras Archive**: 2010–2013 Classic Sammie Rhodes Era, 2013–2016 Golden Loft Era, 2016–2020 Modern 1080p Era.
- **Universal 5-Point Hover Video Scrubber**: Real-time 5-frame preview on movie poster hover.
- **Comprehensive 4-Tab Settings Modal**: Clean database recreation, multi-path storage, and roommate pairing telemetry.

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
