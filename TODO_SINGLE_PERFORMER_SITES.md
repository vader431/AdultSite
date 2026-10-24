# 🌟 Single-Performer Studio Portals — Master Roadmap & Architecture

Comprehensive technical blueprint, roadmap, and milestone tracker for building dedicated, high-fidelity **Single-Performer Solo Vaults & Career Retrospective Portals** in the studio archive ecosystem.

---

## 🏛️ Candidate Roster & System Overview

| Performer Portal | Port / Host | Primary Archetype | Total Releases | Studio Sources | Primary Focus |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **1. Jenna Sativa** | `:3020`<br>`jennasativa.localhost` | **Cross-Studio Career Portal** | **17** releases | `InTheCrack` (8), `WeLiveTogether` (5), `Girlsway` (2), `DigitalDesire` (2) | 4K Cinema, Macro Stills, Multi-Studio Aggregation, Co-Star Chemistry |
| **2. Anita Pearl** | `:3021`<br>`anitapearl.localhost` | **Deep Chronological Archive** | **43** releases | `Twistys` (42), `GiveMePink` (1) | 40+ Set Career Timeline, Treat of the Year / TOTM Trophy Room, Contact Sheets |
| **3. Eva Lovia** | `:3022`<br>`evalovia.localhost` | **Glamour & Cinema Showcase** | **21** releases | `Twistys` (12), `WeLiveTogether` (7), `DigitalDesire` (2) | Two-Page Editorial Spreads, Reality Loft Cinema, Pop Glamour Calendars |

---

## 📐 System Architecture & Shared Engine

```mermaid
flowchart TD
    subgraph Harvester ["1. Cross-Studio Harvester & Ingestion"]
        DBs["Existing Studio SQLite DBs\n(InTheCrack, Twistys, WeLiveTogether, DigitalDesire, Girlsway)"]
        MediaFiles["Local Media Directories\n(4K Videos, Ultra-HD Photo Sets, Scrubber Frames)"]
        Collector["scripts/harvest_performer.js\n(Extracts metadata, media paths, ratings, co-stars)"]
        DBs & MediaFiles --> Collector
    end

    subgraph PortalCore ["2. Dedicated Single-Performer Vault"]
        PerformerDB["data/library.sqlite\n(Targeted Single-Performer Schema)"]
        FastServer["server/app.js\n(Node.js node:sqlite, port 302X)"]
        Collector --> PerformerDB --> FastServer
    end

    subgraph FrontendExperience ["3. Bespoke Luxury UI & Presentation"]
        Hero["Zero-Crop Panoramic Spotlight Header\n(Era Timeline & Bio Badges)"]
        Silhouette["Parametric Silhouette Spline Generator\n& Bust Size Visualizer"]
        Chemistry["Duo Co-Star Proportions Matcher"]
        Players["4K Cinema Player + Two-Page Spread Reader\n+ Universal 5-Point Scrubber"]
        FastServer --> Hero & Silhouette & Chemistry & Players
    end

    subgraph Gateway ["4. Reverse Proxy Routing"]
        Nginx["StudioGateway (:80)\n*.localhost RFC 6761 Virtual Hosts"]
        FastServer --> Nginx
    end
```

---

## 💎 Phase 1: Jenna Sativa Dedicated Portal (`:3020` — `jennasativa.localhost`)

- [ ] **Cross-Studio Data Harvester (`scripts/harvest_jenna_sativa.js`)**:
  - Automatically queries and extracts Jenna Sativa releases from:
    - `AdultSite` (8 InTheCrack 4K Cinema & Ultra-HD photo sets: `#1019`, `#1221`, `#1504`, etc.)
    - `WeLiveTogether` (5 Miami penthouse reality scenes with co-star pairings)
    - `Girlsway` (2 romantic cinema narrative features)
    - `DigitalDesire` (2 haute-couture editorial fashion sets)
  - Copies or symlinks cached 5-point hover scrubbers (`/cache/thumbs/sets/<slug>/scrub_%d.webp`).
- [ ] **Studio Aesthetic Selector / Multi-Studio Era Navigation**:
  - 1-click filter bar to browse by studio production aesthetic:
    - `All Studios` (17 Releases)
    - `🏛️ InTheCrack Cinema & Macro Stills` (8 Sets)
    - `🌴 We Live Together Reality Loft` (5 Scenes)
    - `🔮 Girlsway Sapphic Romance` (2 Films)
    - `🖤 DigitalDesire High Fashion` (2 Spreads)
- [ ] **Co-Star Chemistry Matrix & Duo Proportions Matcher**:
  - Interactive partner comparison across co-stars (AJ Applegate, Alina Lopez, Shyla Jennings, etc.).
  - Side-by-side and concentric contour overlay comparing height deltas, WHR harmony, and pairing archetype badges.
- [ ] **Unified Media Player Suite**:
  - 4K 60fps HTML5 cinema player with progressive streaming (206 Partial Content).
  - High-res photo gallery with keyboard navigation (`←`/`→`) and 8x macro loupe zoom.
- [ ] **Parametric Silhouette & Bust Size Visualizer**:
  - Integrated frontal hourglass and lateral profile spline modeling her natural proportions.
  - Interactive A–G cup spectrum and cc volumetric displacement.

---

## 👑 Phase 2: Anita Pearl Dedicated Archive (`:3021` — `anitapearl.localhost`)

- [ ] **Chronological Career Timeline Explorer (2008–2020)**:
  - Interactive horizontal scrubbable timeline charting 42+ releases from debut to retirement.
  - Era grouping: *Early Twistys Glamour (2008–2010)*, *Peak Studio Era (2011–2014)*, and *Legacy Releases*.
- [ ] **Trophy Room & Awards Medallion Showcase**:
  - Dedicated interactive awards cabinet displaying:
    - 🏆 *Twistys Treat of the Year (TOTY)*
    - 👑 *Multiple Treat of the Month (TOTM)* honors with original high-res calendar covers.
- [ ] **Infinite High-Speed Contact Sheet & Photo Strip Reader**:
  - 10-column contact sheet grid with instant full-resolution lightbox expansion.
  - Fast thumbnail cache pipeline with zero latency.
- [ ] **Parametric Silhouette & Bust Visualizer**:
  - Calibrated body contour spline with metric/imperial toggle.
  - Volumetric bust cup projection and slope analysis.

---

## 💄 Phase 3: Eva Lovia Dedicated Showcase (`:3022` — `evalovia.localhost`)

- [ ] **Two-Page Magazine Spread & Cinema Hybrid Reader**:
  - Flips between double-page high-fashion magazine spreads (DigitalDesire sets) and 1080p/4K cinema streaming (WeLiveTogether and Twistys).
  - Circular magnifying loupe lens (2.5x) for examining photography textures.
- [ ] **Cross-Studio Style Palette Theming**:
  - Dynamic palette switching matching the active content source:
    - *Digital Noir* (dark platinum and crimson)
    - *Twistys Light Pop* (raspberry and sunshine gold)
    - *Miami Velvet* (cyan and coral rose)
- [ ] **Duo Co-Star Network Graph**:
  - Interactive visual network displaying mutual scene connections with roommates and co-stars.
- [ ] **Parametric Silhouette & Bust Visualizer**:
  - Lateral projection curve and bust simulator pills.

---

## 🛠️ Cross-Portal Standard Architecture Checklist

Every single-performer portal implements the standardized studio ecosystem architecture:

- [ ] **Server Architecture**:
  - Ultra-fast Node.js backend using built-in `node:sqlite` (`DatabaseSync`) in WAL mode.
  - Zero external database daemon dependencies.
- [ ] **Standardized 4-Tab Settings Modal (`#settingsModal`)**:
  - `📁 Storage Paths & Database`: Local directory mounts and clean re-index.
  - `🌐 Metadata & Dates`: Official scraper toggles and StashDB connection tester.
  - `🎨 Display Preferences`: Theme selector, date format, and silhouette preferences.
  - `🤖 AI Preferences`: Supported LLM models matrix and execution provider.
- [ ] **Lifecycle Scripts & Shortcuts**:
  - `start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`.
  - Windows `.lnk` desktop shortcut generation.
- [ ] **StudioGateway Reverse Proxy Integration**:
  - Upstream configs in `C:\Users\User\Desktop\StudioGateway\nginx\conf.d\`:
    - `jennasativa.conf` (`jennasativa.localhost` $\to$ `:3020`)
    - `anitapearl.conf` (`anitapearl.localhost` $\to$ `:3021`)
    - `evalovia.conf` (`evalovia.localhost` $\to$ `:3022`)

