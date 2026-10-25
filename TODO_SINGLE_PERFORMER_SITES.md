# 🌟 Single-Performer Studio Portals — Master Roadmap & Architecture

Comprehensive technical blueprint, roadmap, and milestone tracker for building dedicated, high-fidelity **Single-Performer Solo Vaults & Career Retrospective Portals** in the studio archive ecosystem.

---

## 🏛️ Candidate Roster & System Overview

The Single-Performer Portal network transforms multi-studio catalog holdings into bespoke, performer-centric retrospective vaults. Performers are prioritized based on their cross-studio release volume, archival longevity, and distinct production archetypes across the 9 primary studio archives (`InTheCrack`, `Twistys`, `WeLiveTogether`, `DigitalDesire`, `Girlsway`, `CinemaVault`, `GiveMePink`, `MetArt`, and `Penthouse`).

### 🏆 Tier 1: Flagship Core Candidates (Immediate Implementation — Ports 3020–3024)

| Performer Portal | Port / Host | Primary Archetype | Total Releases | Studio Sources Breakdown | Primary Focus & Signature Features |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **1. Jenna Sativa** | `:3020`<br>`jennasativa.localhost` | **Cross-Studio Flagship** | **17** releases | `InTheCrack` (8)<br>`WeLiveTogether` (5)<br>`Girlsway` (2)<br>`DigitalDesire` (2) | 4K Cinema & Macro Stills, Cross-Studio Aggregation, Sapphic Romance, Roommate Chemistry Matcher |
| **2. Anita Pearl** | `:3021`<br>`anitapearl.localhost` | **Deep Chronological Archive** | **43** releases | `Twistys` (42)<br>`GiveMePink` (1) | 40+ Set Career Timeline (2008–2020), Treat of the Year (TOTY) & TOTM Trophy Room, 10-Col Contact Sheets |
| **3. Eva Lovia** | `:3022`<br>`evalovia.localhost` | **Glamour & Cinema Showcase** | **21** releases | `Twistys` (12)<br>`WeLiveTogether` (7)<br>`DigitalDesire` (2) | Two-Page Editorial Spreads, Reality Loft Cinema, Pop Glamour Calendars, Co-Star Network Graph |
| **4. Abigail Mac** | `:3023`<br>`abigailmac.localhost` | **Cross-Studio Hall of Fame** | **18** releases | `Twistys` (11)<br>`WeLiveTogether` (3)<br>`DigitalDesire` (2)<br>`Girlsway` (1)<br>`Penthouse` (1) | 5-Studio Career Retrospective, Hall of Fame Showcase, Penthouse Pet Pictorials, Multi-Era Timeline |
| **5. Mia Malkova** | `:3024`<br>`miamalkova.localhost` | **Pop Glamour & Cinema Star** | **14** releases | `WeLiveTogether` (5)<br>`DigitalDesire` (4)<br>`Twistys` (3)<br>`InTheCrack` (2) | Dual-Layer Showcase Headers, 4K Progressive Streaming, High-Fashion Spreads, 5-Point Hover Scrubbers |

### 🌟 Tier 2: Expansion Candidates (Phase 2 Pipeline — Ports 3025–3029)

| Performer Portal | Port / Host | Primary Archetype | Total Releases | Studio Sources Breakdown | Primary Focus & Signature Features |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **6. Alina Lopez** | `:3025`<br>`alinalopez.localhost` | **Sapphic Romance & Cinema** | **10** releases | `Girlsway` (6)<br>`WeLiveTogether` (3)<br>`InTheCrack` (1) | Narrative Mini-Series, Episodic Romantic Cinema, Concentric Chemistry Matcher, 4K Cinema Player |
| **7. Shyla Jennings** | `:3026`<br>`shylajennings.localhost` | **Reality Loft & Romance Icon** | **12** releases | `WeLiveTogether` (8)<br>`Girlsway` (2)<br>`DigitalDesire` (2) | Miami Reality Loft Scenes, Loft Floorplan Navigation, Romantic Duos, Haute Couture Spreads |
| **8. Kayden Kross** | `:3027`<br>`kaydenkross.localhost` | **Editorial Noir & Glamour** | **12** releases | `Twistys` (7)<br>`DigitalDesire` (4)<br>`InTheCrack` (1) | High-Fashion Noir Spreads, Two-Page Reader, Editorial Pictorial Plates, 4K Cinema Solo Features |
| **9. Natalia Starr** | `:3028`<br>`nataliastarr.localhost` | **Pop Glamour & Reality Loft** | **12** releases | `Twistys` (7)<br>`WeLiveTogether` (3)<br>`InTheCrack` (2) | Treat of the Month Calendar Archive, Reality Loft Chemistry, Macro Stills Inspection |
| **10. Jada Stevens** | `:3029`<br>`jadastevens.localhost` | **InTheCrack Archival Titan** | **12** releases | `InTheCrack` (11)<br>`WeLiveTogether` (1) | 11-Set 4K Cinema & Macro Stills Archive, Century Club Titan Badges, High-Precision Caliper Analysis |

---

## 📐 System Architecture & Shared Engine

```mermaid
flowchart TD
    subgraph MultiStudioEcosystem ["1. Multi-Studio Archival Ecosystem"]
        ITC["InTheCrack Vault (:3000)\n(4K Cinema & Macro Stills)"]
        DD["DigitalDesire Vault (:3001)\n(Editorial Spreads & Noir)"]
        TW["Twistys Vault (:3003)\n(Pop Glamour & TOTM/TOTY)"]
        GMP["GiveMePink Vault (:3004)\n(Neon Solo Cinema)"]
        GW["Girlsway Vault (:3005)\n(Mauve Romance & Mini-Series)"]
        WLT["WeLiveTogether Vault (:3007)\n(Reality Loft Cinema)"]
        PH["Penthouse Gold (:3010)\n(Editorial Pictorials)"]
    end

    subgraph HarvesterPipeline ["2. Automated Harvester & ETL Engine"]
        HarvesterScript["scripts/harvest_performer.js\n(Targeted ETL Ingestion Pipeline)"]
        ITC & DD & TW & GMP & GW & WLT & PH --> HarvesterScript
        HarvesterScript -->|Extracts Releases & Co-Stars| Normalizer["Metadata Normalizer & Biometrics Resolver"]
        HarvesterScript -->|Symlinks/Caches Keyframes| ThumbCache["5-Point Scrubbers & Contact Sheets Cache"]
    end

    subgraph PerformerVaultCore ["3. Dedicated Single-Performer Vault (:302X)"]
        TargetDB["data/library.sqlite\n(Targeted Single-Performer SQLite WAL)"]
        FastNodeServer["server/app.js\n(Node.js native node:sqlite, Port 302X)"]
        Normalizer --> TargetDB
        TargetDB & ThumbCache --> FastNodeServer
    end

    subgraph BespokeUI ["4. Bespoke Luxury Frontend Presentation"]
        HeroBanner["Zero-Crop Panoramic Spotlight Header\n(Era Timeline, Biometric Badges, Career Horizons)"]
        StudioAesthetic["Multi-Studio Aesthetic Mode Switcher\n(InTheCrack / Twistys / WLT / Girlsway / DD Styles)"]
        SilhouetteEngine["Parametric Anthropometric Spline Engine\n& Interactive Bust Size Cup Visualizer"]
        ChemistryMatcher["Side-by-Side & Concentric Duo Chemistry Matcher"]
        MediaPlayerSuite["4K 60fps Cinema Player + 10-Col Contact Sheets\n+ Two-Page Magazine Reader + 8x Macro Loupe"]
        AgeGateModal["Universal 18+ Age Gate & Compliance Modal"]
        FastNodeServer --> HeroBanner & StudioAesthetic & SilhouetteEngine & ChemistryMatcher & MediaPlayerSuite & AgeGateModal
    end

    subgraph ReverseProxy ["5. StudioGateway Gateway Routing"]
        NginxGateway["StudioGateway (:80 / :443)\nRFC 6761 *.localhost Virtual Hosts"]
        FastNodeServer --> NginxGateway
        NginxGateway --> ClientBrowser["User Browser / Desktop Client\n(e.g., http://jennasativa.localhost)"]
    end
```

### 🏛️ Core Architectural Pillars

1. **Cross-Studio ETL Data Harvester (`scripts/harvest_performer.js`)**:
   - Queries source studio SQLite databases (`AdultSite`, `TwistysArchive`, `WeLiveTogether`, `DigitalDesire`, `Girlsway`, `GiveMePink`, `MetArtArchive`, `PenthouseArchive`) to extract matching performer releases, co-star links, studio ratings, and authentic release dates.
   - Automatically symlinks or copies cached 5-point WebP hover scrubbers (`/cache/thumbs/sets/<slug>/scrub_%d.webp`) and 10-column contact sheets with zero re-encoding overhead.
   - Normalizes heterogeneous database schemas (InTheCrack sets, Twistys sets/awards, WeLiveTogether scenes/roommates, Girlsway series, DigitalDesire pictorials, Penthouse pets/photosets) into a unified relational model.

2. **Targeted Single-Performer SQLite WAL Database (`data/library.sqlite`)**:
   - Lean, high-performance database schema powered by Node.js native `node:sqlite` (`DatabaseSync`) with WAL journal mode.
   - Schema tables: `releases`, `studios`, `co_stars`, `release_co_stars`, `milestones`, `awards`, `media_items`, and `user_favorites`.
   - Pre-computed timeline horizons (debut shoot date, career span, total runtime, multi-studio release distribution) enabling instantaneous sub-millisecond query responses.

3. **Dynamic Studio Aesthetic & Theme Switching**:
   - 1-click filter bar to view releases grouped by studio aesthetic or chronologically across all studios.
   - Contextual visual styling: cards and headers dynamically inherit the signature branding accents of the originating studio:
     - 🏛️ **InTheCrack**: Ruby cinema glow, 1400w posters, 10-column contact sheet scrubbing, and macro loupe zoom.
     - 🌴 **We Live Together**: Sunlit cyan & coral reality loft framing, roommate badges, and floorplan navigation.
     - 🔮 **Girlsway**: Twilight mauve romance, episodic mini-series badges, and chemistry tags.
     - 🖤 **DigitalDesire**: Platinum noir editorial layouts and double-page magazine spread reader.
     - 🎀 **Twistys**: Pop glamour raspberry styling, TOTM/TOTY award badges, and calendar cover overlays.
     - 👑 **Penthouse**: Gold luxury borders, Pet of the Year medallions, and high-fashion pictorial spreads.

4. **Integrated Visual Presentation Suite**:
   - **Zero-Crop Panoramic Spotlight Header**: Responsive dual-layer stage with uncropped performer portrait, biographical dossier, and career horizon progress badges.
   - **Parametric Silhouette & Bust Size Visualizer**: Dynamic SVG cubic Bézier contour curves calculated from authentic physical measurements, multi-cup lateral projection spectrum (`A`–`G`), anatomical cc volume displacement, and interactive cup simulator.
   - **Duo Co-Star Proportions & Chemistry Matcher**: Side-by-side floor baseline and concentric contour overlays comparing height differentials ($\Delta h$), waist-to-hip ratio (WHR) harmony, and pairing archetype badges.
   - **Universal Media Player Suite**: HTML5 4K 60fps cinema player with progressive streaming (206 Partial Content), two-page magazine spread flip reader, 10-column contact sheet scrubbing, and 8x macro loupe lens.
   - **Universal 18+ Age-Verification Gate**: Standardized glassmorphism modal overlay with persistent expiration storage (default 30 days) and zero-flicker blocking pipeline.

5. **Collision-Free Lifecycle & Reverse Proxy Routing**:
   - Dedicated port allocations (`:3020` through `:3029`) with zero-collision server lifecycle management (`start.bat`, `stop.bat`, `restart.bat`).
   - Standardized StudioGateway reverse proxy upstream configurations routing RFC 6761 `*.localhost` virtual host domains seamlessly.

---

## 💎 Phase 1: Jenna Sativa Dedicated Portal (`:3020` — `jennasativa.localhost` & `localhost/performers/jennasativa/`)

- [x] **Subdirectory Architecture Scaffolding (`SinglePerformers/jennasativa/`)**:
  - Initialized dedicated directory inside `C:\Users\User\Desktop\SinglePerformers\` preventing desktop clutter.
  - Linked shared root `node_modules` junction for zero disk redundancy.
- [x] **Cross-Studio Data Harvester (`SinglePerformers/scripts/harvest_performer.js`)**:
  - Automatically queried and extracted 17 Jenna Sativa releases across 4 studio archives:
    - `AdultSite` (8 InTheCrack 4K Cinema & Ultra-HD photo sets: `#1138`, `#1176`, `#1221`, `#1244`, `#1309`, `#1327`, `#1356`, `#1425`)
    - `WeLiveTogether` (5 Miami penthouse reality scenes with co-star pairings)
    - `Girlsway` (2 romantic cinema narrative features)
    - `DigitalDesire` (2 haute-couture editorial fashion sets)
  - Normalized biometrics: `34B-25-34`, 160 cm (5'3"), 48 kg (106 lbs), Latina, Natural physique.
- [x] **Studio Aesthetic Selector / Multi-Studio Era Navigation**:
  - 1-click filter bar to browse by studio production aesthetic:
    - `All Studios` (17 Releases)
    - `🏛️ InTheCrack Cinema & Macro Stills` (8 Sets)
    - `🌴 We Live Together Reality Loft` (5 Scenes)
    - `🔮 Girlsway Sapphic Romance` (2 Films)
    - `🖤 DigitalDesire High Fashion` (2 Spreads)
- [x] **Co-Star Chemistry Matrix & Duo Proportions Matcher**:
  - Interactive partner comparison across 7 co-stars (Leah Gotti, Lexi Belle, Shyla Jennings, Karla Kush, Lela Star, Ariana Grand, Kristen Scott).
- [x] **Universal 18+ Adult Age-Verification Gate**:
  - Glassmorphism consent modal with persistent expiration storage (`client/js/age_gate.js`).
- [x] **StudioGateway Reverse Proxy Dual-Routing**:
  - Configured `StudioGateway/nginx/conf.d/performers.conf` and `default.conf` for both `http://jennasativa.localhost/` and `http://localhost/performers/jennasativa/`.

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

## 👑 Phase 4: Abigail Mac Dedicated Career Portal (`:3023` — `abigailmac.localhost`)

- [ ] **5-Studio Cross-Catalog Career Harvester**:
  - Extracts and unifies 18 releases spanning 5 major studios:
    - `Twistys` (11 glamour releases & Treat of the Month awards)
    - `WeLiveTogether` (3 Miami reality loft scenes)
    - `DigitalDesire` (2 high-fashion editorial pictorials)
    - `Girlsway` (1 romantic cinema feature)
    - `Penthouse` (1 iconic Penthouse Pet of the Month pictorial)
- [ ] **Hall of Fame & Multi-Studio Accolades Room**:
  - Dedicated medallion showcase highlighting Treat of the Month, Penthouse Pet, and industry lifetime achievement honours.
- [ ] **Multi-Era Career Progression Navigator**:
  - Chronological career horizon charting evolution from early glamour debut through flagship cinema productions.

---

## 🎀 Phase 5: Mia Malkova Dedicated Portal (`:3024` — `miamalkova.localhost`)

- [ ] **4-Studio Glamour & Cinema Harvester**:
  - Extracts 14 releases across 4 studios:
    - `WeLiveTogether` (5 Miami loft scenes)
    - `DigitalDesire` (4 high-fashion spreads)
    - `Twistys` (3 pop glamour sets)
    - `InTheCrack` (2 4K cinema & macro stills sets)
- [ ] **Dual-Layer Panoramic Spotlight Header**:
  - Hero presentation showcasing 4K cinema trailers and high-definition photography stills.
- [ ] **Parametric Silhouette & Bust Size Visualizer**:
  - Precision calibrated spline modeling her proportions with imperial/metric biometrics toggling.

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
    - `abigailmac.conf` (`abigailmac.localhost` $\to$ `:3023`)
    - `miamalkova.conf` (`miamalkova.localhost` $\to$ `:3024`)
