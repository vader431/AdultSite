# We Live Together — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for **We Live Together: Miami Reality Loft & All-Girl Cinema Vault** (Port 3007).

- **Local Path**: `c:\Users\User\Desktop\WeLiveTogether`
- **Port**: `3007` (`http://localhost:3007` / `welivetogether.localhost` / `wlt.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 📌 Architecture & Design Milestones

### Core Lifecycle & Miami Reality Loft Architecture (Port 3007)
- [x] **Collision-Free Server Architecture (Port 3007)**:
  - Independent native SQLite WAL database (`data/library.sqlite`) and Express 206 progressive video streaming server on port 3007.
  - Dedicated lifecycle scripts (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`, `scripts/create_shortcuts.js`).
  - Desktop shortcuts (`Start WeLiveTogether.lnk`, `Stop WeLiveTogether.lnk`).
  - Multi-path storage configuration in `config.json` supporting `D:\WeLiveTogether.com` (109 full 1080p videos).
- [x] **Containerization & Docker Deployment (Port 3007)**:
  - Production `Dockerfile` and `docker-compose.yml` deploying the reality vault on port 3007 (`vault-welivetogether`).
  - Volume mounting for reality videos, metadata, and persistent SQLite database.
- [x] **Miami Sun-Drenched Cyan & Coral Design System**:
  - Deep carbon navy `#0c1017` with neon cyan `#06b6d4`, coral rose `#f43f5e`, and sunshine gold `#fbbf24` accents.
  - Modern bold typography (*Montserrat* + *Outfit*).
  - Widescreen 16:9 encounter cards with floorplan room badges.

---

## 📌 Loft Floorplan & Roommate Chemistry Engine

- [x] **Interactive Loft Floorplan Explorer (`#/loft`)**:
  - Encounters categorized by penthouse location:
    - 🛏️ Master Suite & Bed
    - 🏊 Pool Deck & Sun Loungers
    - 🛋️ Living Room Couch
    - 🍳 Kitchen Counter & Breakfast Bar
    - 🛁 Spa Bathroom & Jacuzzi
- [x] **Roommate Co-Star Chemistry Matrix (`#/pairings`)**:
  - Relational co-star pairing grid calculating mutual encounters, shared shoot counts, and duo ratings (e.g. *Lux Kassidy & Sammie Rhodes*, *Kirsten Price & Sammie Rhodes*).
- [x] **Chronological Timeline & Eras Explorer (`#/eras`)**:
  - Structured timeline grouping:
    - **Classic Era (2010–2013)**: 72 Encounters
    - **Golden Loft Era (2013–2016)**: 22 Encounters
    - **Modern 1080p Era (2016–2020)**: 15 Encounters
- [x] **Universal 5-Point Hover Video Scrubber**:
  - 5-frame WebP hover scrubber pipeline (`/cache/thumbs/scenes/<slug>/scrub_%d.webp`).
- [x] **Comprehensive 4-Tab Settings Modal (`#settingsModal`)**:
  - Storage paths management, clean database recreation, theme customization, and pairing telemetry.
- [ ] **Official WeLiveTogether Project1Service API Provider (`server/providers/welivetogether.js`)**:
  - Auto-negotiated guest `instance_token` JWT cookie from `https://www.welivetogether.com/` (brand `realitykings`) passed via `Instance:` header to `https://site-api.project1service.com/v2/releases` (verified live `200 OK`).
  - Automatically syncs official release dates, full scene descriptions, roommate cast pairings, and official poster artwork (`card_main_rect`, `poster`).



---

## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [ ] **Loft Floorplan & Room Filtering Engine (`server/db.js` & `client/js/app.js`)**:
  - Filter encounters by specific penthouse location:
    - 🛏️ *Master Suite & Bed*
    - 🏊 *Pool Deck & Sun Loungers*
    - 🛋️ *Living Room Couch*
    - 🍳 *Kitchen Counter & Breakfast Bar*
    - 🛁 *Spa Bathroom & Jacuzzi*
- [ ] **Roommate Chemistry & Pairing Filter Matrix**:
  - Filter encounters featuring specific roommate duos or multi-roommate scenes.
  - Minimum co-star chemistry score slider (e.g. *Mutual Shoots ≥ 3*).
- [ ] **Chronological Era & Release Decade Filter**:
  - Quick-switch pills for *Classic Era (2010–2013)*, *Golden Loft Era (2013–2016)*, and *Modern 1080p Era (2016–2020)*.
  - Scene runtime duration slider (`<20m`, `20–35m`, `35m+`).
- [ ] **Loft Filter Drawer UI & Active Filter Chips Bar**:
  - Cyan and coral accented slide-out filter panel with real-time match counters.
  - URL hash query synchronization (`#/scenes?room=pool&era=golden&min_chemistry=3`) and saved custom loft presets.


---

## 💃 Models Measurements Silhouette Visualizer

- [ ] **Roommate Chemistry & Proportions Comparison ("Duo Visualizer")**:
  - Calibrated side-by-side silhouette visualizer comparing roommate co-stars on a shared height baseline.
  - Miami cyan and coral rose dual-silhouette rendering with height delta ($\Delta h$) and waist/hip contrast.
  - Integrated directly into the Chemistry Matrix (`#/pairings`) and scene detail views.

---

## 🤖 Supported Local LLM & Vision Models Matrix (Ollama / Local OpenAI Endpoint)

- [ ] **Standardized Local Model Support & Studio Integration (`server/ai/` & `#settingsModal`)**:
  - **Tier 1 (Ultra-Fast Lightweight Editorial & Summary Chips — 1B to 3B Parameters)**:
    - `llama3.2:3b` / `llama3.2:1b`: Instant loft scene recap chips, roommate dynamic badges, and card summaries (<2.2 GB VRAM).
    - `gemma2:2b`: Compact model for rapid apartment zone activity tagging.
  - **Tier 2 (Roommate Chemistry & Loft Narrative Synopses — 7B to 14B Parameters)**:
    - `llama3.1:8b-instruct`: Primary model for roommate timeline recaps, recurring girl-next-door character arcs, and multi-girl loft chemistry analysis.
    - `mistral:7b-instruct` / `mistral-nemo:12b`: Casual, playful, voyeuristic narrative synopses capturing the candid reality of shared loft living.
    - `qwen2.5:7b-instruct`: Multilingual bios and international cast translation for European visiting roommates.
    - `gemma2:9b-instruct`: Nuanced slice-of-life storytelling for apartment morning and sunlit balcony scenes.
  - **Tier 3 (Vision-Language Multimodal Analysis — 8B to 13B Parameters)**:
    - `llama3.2-vision:11b` & `llava:7b`: Visual verification of loft zones (kitchen counter, shared living room sofa, master loft bed, sunlit balcony) and casual loungewear/lingerie.
  - **Tier 4 (Vector Embeddings & Semantic Search)**:
    - `nomic-embed-text` & `bge-m3`: Natural language search across apartment situations (e.g., *"morning coffee kitchen counter lingerie surprise"*).
  - **WeLiveTogether Loft Reality Persona Preset**:
    - Casual, intimate, voyeuristic girl-next-door narrative voice emphasizing authentic roommate camaraderie and spontaneous passion (`temperature: 0.70`, `num_predict: 200`).
