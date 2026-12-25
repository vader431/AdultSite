# Girlsway — Narrative Romance, Chemistry Matrix & Cinema Vault

Romantic narrative cinema vault and 4K streaming gallery running on dedicated port 3005. Powered by native SQLite WAL with relational Duo Chemistry Matrix, episodic mini-series explorer, and universal 5-point hover video scrubber.

---

## ✨ Features

- **Twilight Mauve & Velvet Romance Design System**: Deep carbon violet (`#0a0812`), twilight mauve (`#9333ea`), luminous orchid (`#c084fc`), and blush rose (`#fb7185`) accents with romantic editorial typography (*Playfair Display* + *Outfit*).
- **Duo & Co-Star Chemistry Matrix (`#/pairings`)**: Relational co-star pairing grid calculating mutual screen time, shared releases, and duo ratings for favorite pairings (*Charlotte Stokely & Kenna James*, *Abigail Mac & Riley Reid*, *Bree Daniels & Dana DeArmond*).
- **Episodic Mini-Series & Story Arc Explorer (`#/series`)**: Organizes releases into episodic narrative series (*The Real Me*, *Vampires*, *First Love*, *Besties*, *Girls In White*, *Sweet Sin*, *Girls Kissing Girls*).
- **Continuous Binge Player & Story Player Mode**: Auto-plays the next chapter/episode in sequence upon video completion with customizable countdown.
- **5-Point Hover Video Scrubber**: Equidistant 5-zone keyframe preview on video cards with smooth position progress bar.
- **Multi-Path Storage Manager**: Dynamic storage mapping across `GirlsWay.com` and `Sweetheart Video` libraries.

---

## 🚀 Quick Start

```bash
npm install
npm start
# Server starts on http://localhost:3005
```

Or use Windows batch scripts: `start.bat`, `stop.bat`, `restart.bat`.

---

## 🗺️ Documentation

- **[TODO.md](./TODO.md)** — Girlsway Vault Roadmap & Specifications

---

## 🧩 Cross-Vault Features (Current Baseline)

- **PWA & Offline Shell:** Installable web app manifest (`short_name <= 12`, `🏴‍☠️ Cpt.Jack`, `any` and padded `maskable` icons), `js/pwa.js`, lightweight offline shell `sw.js` (never caches `/api/*`, `/stream/*`, or `/cache/*`), and `/` Quick Search shortcut.
- **Responsive Layouts:** Breakpoints through compact phone (`<= 420px`), safe-area bottom insets, `44px` touch targets, and `16px` search inputs (`styles.css?v=5.3`).
- **Archive Assistant (`Ctrl+J` / `⌘J`):** Floating slide-over drawer toggling between **`Gemini AI`** (optional server-only `GEMINI_API_KEY`) and **`Offline Catalog`** (6 read-only catalog tools, zero key required) with starter prompts, clickable result cards, and `localStorage` history.
- **Exact Runtimes & Photo Sets Rule (`app.js?v=5.5`):** Preserves exact per-clip `hh:mm:ss` / `mm:ss` video runtimes and shows image counts **only** on the Photo Sets page (`/sets?type=photo`); all other pages (including the main page hero showcase and both home rows) display runtime, with History Mode query strings preserved across navigation.
