# 🎬 CinemaVault — Theatrical Feature Films & Multi-Scene Cinema Archive

CinemaVault is a dedicated theatrical movie streaming vault and relational scene archive running on dedicated port **3006** (`http://localhost:3006` / `cinemavault.localhost`).

## 🌟 Highlights
- **Golden Age Theatrical Design System**: Deep midnight noir (`#08090c`), cinema gold (`#f59e0b`), and velvet burgundy (`#881337`) aesthetic.
- **Interactive 3D Box-Art Flip Card**: 1-click flip between Vertical 2:3 One-Sheet Poster, Back Box Art (specs, synopsis, chapter breakdown), and Full Jacket Wrap.
- **Relational Chapter & Scene Splitting**: Divides multi-hour feature films into discrete chapters with preview thumbnails and instant seek.
- **Universal 5-Point Hover Video Scrubber**: Real-time 5-frame preview on movie poster hover.
- **Progressive HTTP 206 Streaming**: Ultra-smooth seeking for massive 10–40GB MKV and MP4 feature films.
- **Comprehensive 4-Tab Settings Modal**: Storage mounting (`D:\FILMY`), clean DB recreation, theatrical theme customization, and metadata synchronizers.

## 🚀 Quick Start
```bash
# Install dependencies
npm install

# Scan configured movie folders
npm run scan

# Launch CinemaVault
npm start
```

---

## 🧩 Cross-Vault Features (Current Baseline)

- **PWA & Offline Shell:** Installable web app manifest (`short_name <= 12`, `🏴‍☠️ Cpt.Jack`, `any` and padded `maskable` icons), `js/pwa.js`, lightweight offline shell `sw.js` (never caches `/api/*`, `/stream/*`, or `/cache/*`), and `/` Quick Search shortcut.
- **Responsive Layouts:** Breakpoints through compact phone (`<= 420px`), safe-area bottom insets, `44px` touch targets, and `16px` search inputs (`styles.css?v=5.3`).
- **Archive Assistant (`Ctrl+J` / `⌘J`):** Floating slide-over drawer toggling between **`Gemini AI`** (optional server-only `GEMINI_API_KEY`) and **`Offline Catalog`** (6 read-only catalog tools, zero key required) with starter prompts, clickable result cards, and `localStorage` history.
- **Exact Runtimes & Photo Sets Rule (`app.js?v=5.5`):** Preserves exact per-clip `hh:mm:ss` / `mm:ss` video runtimes and shows image counts **only** on the Photo Sets page (`/sets?type=photo`); all other pages (including the main page hero showcase and both home rows) display runtime, with History Mode query strings preserved across navigation.
