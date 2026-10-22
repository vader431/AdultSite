# Penthouse Gold — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for **Penthouse Gold: Pet of the Year & Editorial Pictorial Archive** (Port 3010).

- **Local Path**: `c:\Users\User\Desktop\PenthouseArchive`
- **Port**: `3010` (`http://localhost:3010` / `penthouse.localhost` / `ph.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 📌 Architecture & Design Milestones

### Core Lifecycle & Penthouse Gold Atelier Architecture (Port 3010)
- [x] **Collision-Free Server Architecture (Port 3010)**:
  - Independent native SQLite WAL database (`data/library.sqlite`) and high-resolution photo serving Express server on port 3010.
  - Dedicated lifecycle scripts (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`, `scripts/create_shortcuts.js`).
  - Desktop shortcuts (`Start Penthouse.lnk`, `Stop Penthouse.lnk`).
  - Multi-path storage configuration in `config.json` supporting `F:\Penthouse.com` (pictorials, covers, centerspreads) and `F:\Nikki Benz` (Pet portfolio).
- [x] **Containerization & Docker Deployment (Port 3010)**:
  - Production `Dockerfile` and `docker-compose.yml` deploying Penthouse on port 3010 (`vault-penthouse`).
  - Volume mounting for high-res photo sets, generated thumbnails, and persistent SQLite database.
- [x] **Penthouse Gold & Editorial Velvet Atelier Design System**:
  - Deep black obsidian `#08080a` with metallic gold `#d4af37`, warm champagne `#f3e5ab`, and crimson velvet `#991b1b` accents.
  - Classic editorial serif and grotesque typography (*Playfair Display* + *Inter*).
  - Editorial magazine double-page spread cards and Pet badge styling.

---

## 📌 Magazine Readers, Pet Portfolios & Editorial Curation

- [x] **Editorial Double-Page Reader (`#/reader`)**:
  - High-resolution magazine-style photo viewer with dual-page spreads, zoom, and centerspread mode.
  - Direct photo streaming pipeline from local drive paths without duplication.
- [x] **Pet of the Month / Pet of the Year Portfolio Grid (`#/pets`)**:
  - Performer-centric pet index tracking all historical covers, awards, and exclusive sets (e.g. *Nikki Benz*, *Kendra Sunderland*, *Abigail Mac*, *Kristina Rose*, *Sophia Santi*).
- [x] **Centerspread & Pictorial Layouts**:
  - Visual distinction between full pictorials, cover series, and solo studio sessions.
- [x] **Automatic Fast Scanner (`server/scanner.js`)**:
  - Scans multiple root directories recursively, parses pictorial titles, model names, and shoot dates.
  - Indexes 1,087+ high-resolution plates across 19 pictorial collections.
- [x] **Comprehensive 4-Tab Settings Modal (`#settingsModal`)**:
  - General atelier options, media storage directory manager, library maintenance/re-index controls, and diagnostic system stats.

