# Girlsway Romance & Cinema Vault — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for the **Girlsway Narrative Romance & Cinema Vault** (Port 3005).

- **Local Path**: `c:\Users\User\Desktop\Girlsway`
- **Port**: `3005` (`http://localhost:3005` / `girlsway.localhost`)
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 📌 Architecture & Design Milestones

### Core Lifecycle & Twilight Mauve Design System
- [x] **Collision-Free Server Architecture (Port 3005)**:
  - Independent native SQLite WAL database (`data/library.sqlite`) and Express 206 video streaming server on port 3005.
  - Dedicated lifecycle scripts (`start.bat`, `stop.bat`, `restart.bat`, `scripts/start_server.js`, `scripts/stop_server.js`).
  - Desktop shortcuts (`Start Girlsway.lnk`, `Stop Girlsway.lnk`).
  - Multi-path storage configuration in `config.json`.
- [x] **Containerization & Docker Deployment (Port 3005)**:
  - Production `Dockerfile` and `docker-compose.yml` deploying the romantic cinema vault on port 3005.
  - Volume mounting for episodic video libraries, series metadata, and persistent SQLite database (`/data/library.sqlite`).
  - Containerized ffmpeg keyframe ingestion worker.
- [x] **Twilight Mauve & Velvet Design System**:
  - Deep carbon violet `#0a0812` with twilight mauve `#9333ea`, luminous orchid, and blush rose `#fb7185` accents.
  - Romantic editorial typography (*Playfair Display* + *Outfit*).
  - Cinematic widescreen cards with episode badges and storyline tags.

---

## 📌 Narrative Cinema, Chemistry Matrix & Series Engine

- [x] **Comprehensive 4-Tab Settings Modal (`#settingsModal` & `server/config.js`)**:
  - Implement the unified 4-tab Settings Modal from day one:
    - **📁 Storage Paths & Database**: Multi-path storage mounting for *Girlsway*, *Sweetheart Video*, *Girlfriends Films*, and *We Like Girls* libraries, live async `ffmpeg` thumbnail & 5-point scrubber worker telemetry (`GET /api/scan/status`), and 1-click **Recreate Clean Database** (`POST /api/database/recreate`).
    - **🌐 Official Metadata & Dates**: 1-click **Sync Official Girlsway Algolia API** (`TSMKFA364Q-dsn.algolia.net` for 70,617+ scenes, series arcs, director credits, co-star pairings, and official ratings), Wikidata + StashDB GraphQL fallback settings, and local container timestamp fallback.
    - **🎨 Display Preferences**: Twilight Mauve theme palette selector (*Twilight Mauve*, *Blush Rose*, *Velvet Orchid*, *Daylight Romance*), configurable Date Format selector, **Show Missing Series Episodes (Gap Analysis)** toggle, continuous binge-player auto-advance countdown settings, and **Zero-Crop Hero & Duo VIP Backdrop** mode selectors.
    - **🤖 AI & Hardware Preferences**: DirectML/CUDA/CPU ONNX execution provider selector, live GPU benchmark, automatic duo/co-star face recognition (`Identify Co-Stars`), and batch Performer Face Enrollment.
- [x] **Duo & Co-Star Chemistry Matrix (`#/pairings`)**:
  - Relational co-star pairing grid calculating mutual screen time, shared releases, and duo ratings for favorite pairings (e.g. *Charlotte Stokely & Kenna James*, *Abigail Mac & Riley Reid*, *Bree Daniels & Dana DeArmond*).
  - 1-click filter for shoots featuring specific performer pairings with duo chemistry badges.
- [x] **Episodic Mini-Series & Story Arc Explorer (`#/series`)**:
  - Automatic grouping of multi-part narrative episodes (*The Real Me*, *Vampires*, *First Love*, *Besties*, *Girls In White*, *Sweet Sin*) with story synopsis cards, season/episode ordering, and continuous binge player.
  - Dedicated series landing pages with storyline summaries and chronological watch order.
- [x] **Director & Auteur Spotlight**:
  - Profiling female-centric directorial vision (Bree Mills) and tone tagging (*Passionate, Romantic Drama, Playful, Slow-Burn, Fantasy, Emotional*).
  - Filter catalog by director or emotional tone.
- [x] **Continuous Binge Player & Story Player Mode**:
  - Auto-play next episode in sequence upon video completion with customizable countdown.
  - Integrated episodic chapter navigation bar inside the video player.
- [ ] **Official Girlsway / Gamma Algolia API Provider (`server/providers/girlsway.js`)**:
  - Auto-extracts the embedded Algolia `applicationID` (`TSMKFA364Q`) and signed `apiKey` from `window.env` on `https://www.girlsway.com/` (verified live `200 OK`, returning 70,622 records across `all_scenes_latest_desc`, `all_actors`, and `all_photosets`).
  - Syncs official Girlsway & sub-studio (*Sweetheart Video*, *Girlfriends Films*, *We Like Girls*) scenes, episodic series arcs, director credits (Bree Mills, etc.), co-star pairings, and high-res widescreen posters without requiring an external API key.
- [ ] **Girlsway Missing Episodes & Romance Series Gap Analysis Engine (Grayscale Covers & Toggle)**:
  - Cross-references local SQLite archive against official Girlsway catalog via Algolia (`TSMKFA364Q-dsn.algolia.net` filtered by `sitename:girlsway` and sister imprints, with StashDB fallback).
  - **Series Episode Gap Detection**: Automatically detects missing episodes in multi-part series (e.g. *Women Seeking Women Vol. X*, *Vampires: Episode 3*), showing missing installments in grayscale directly in the series timeline.
  - **Enable / Disable Toggle**: 1-click pill button in catalog toolbar (`Missing Sets: ON / OFF`) and Settings switch (*Display Preferences*) with `localStorage` persistence.
  - **Grayscale Cover Presentation**: Missing releases displayed with authentic cover art cached via local proxy (`/api/gap/cover/:id`), styled with twilight mauve grayscale filter (`filter: grayscale(100%) opacity(0.62)`).
  - **3-Way Scope Switcher**: `[ 🏛️ Vault Sets ]`, `[ 🌫️ Missing Gaps ]`, and `[ 🌐 Unified Catalog ]`.
  - **Performer & Pairing Completion**: Profiles and Chemistry Matrix feature archive completion progress bars and pairing gap tracking.
  - **Missing Release Details Modal**: Shows release date, credited cast, storyline summary, copy title shortcut, and official Girlsway / StashDB link.


---

## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [ ] **Narrative Story Arc & Emotional Tone Filtering (`server/db.js` & `client/js/app.js`)**:
  - Filter releases by narrative emotional tone (*Passionate, Romantic Drama, Playful, Slow-Burn, Fantasy, Emotional*).
  - Dedicated series filter isolating standalone episodes vs multi-part episodic arcs (*The Real Me, Vampires, First Love, Besties*).
- [ ] **Director & Co-Star Chemistry Matrix Filtering**:
  - Filter by female-centric directorial vision (Bree Mills, etc.).
  - Co-star pairing selector filtering shoots with specific performer chemistry ratings.
- [ ] **Girlsway Filter Drawer UI & Active Filter Chips Bar**:
  - Twilight mauve slide-out filter panel with dynamic facet count badges.
  - Active filter chips bar and URL hash synchronization (`#/episodes?tone=romantic&series=vampires&director=bree-mills`).


---

## 💃 Models Measurements Silhouette Visualizer

- [ ] **Romance Duo Chemistry Silhouette Matcher**:
  - Side-by-side co-star visualizer in twilight mauve and velvet orchid displaying relative heights and physical symmetry.
  - Linked to the Co-Star Chemistry Matrix (`#/pairings`) with WHR and height delta calipers.

---

## 🤖 Supported Local LLM & Vision Models Matrix (Ollama / Local OpenAI Endpoint)

- [ ] **Standardized Local Model Support & Studio Integration (`server/ai/` & `#settingsModal`)**:
  - **Tier 1 (Ultra-Fast Lightweight Editorial & Summary Chips — 1B to 3B Parameters)**:
    - `llama3.2:3b` / `llama3.2:1b`: Instant episodic narrative chips, romance blurb generation, and series recap cards (<2.2 GB VRAM).
    - `gemma2:2b`: Ultra-fast model for series arc and cast summary extraction.
  - **Tier 2 (Cinematic Romance Narrative & Chemistry Analysis — 7B to 14B Parameters)**:
    - `llama3.1:8b-instruct`: Deep episodic story summaries, recurring character arcs, and multi-part series synopses across Girlsway anthology lines.
    - `mistral:7b-instruct` / `mistral-nemo:12b`: Passionate, emotionally resonant storytelling and chemistry matrix analysis between resident starlets.
    - `qwen2.5:7b-instruct` / `qwen2.5:14b-instruct`: Multilingual translation of international performer filmographies and foreign subtitle parsing.
    - `gemma2:9b-instruct`: Literary, evocative narrative prose for romantic cinema releases.
  - **Tier 3 (Vision-Language Multimodal Analysis — 8B to 13B Parameters)**:
    - `llama3.2-vision:11b` & `llava:7b`: Visual recognition of romantic mood, candlelit bedroom mise-en-scène, lingerie aesthetics, and intimate duo framing.
  - **Tier 4 (Vector Embeddings & Semantic Search)**:
    - `nomic-embed-text` & `bge-m3`: Semantic retrieval for narrative tropes (e.g., *"rival roommates slow burn intimate massage romance"*).
  - **Girlsway Sapphic Cinema Persona Preset**:
    - Romantic, emotionally compelling, narrative-focused editorial voice emphasizing mutual tenderness, dramatic tension, and authentic chemistry (`temperature: 0.75`, `num_predict: 220`).

---

## 🛡️ Age-Verification & Compliance Architecture

- [x] **Universal 18+ Adult Age-Verification Gate Modal with Persistent Expiration Storage (`client/js/age_gate.js` & `#ageGateModal`)**:
  - **Dynamic Site & Theme-Adaptive Styling**: Modal styling dynamically inherits and adapts to the host site's branding, color palettes (Nexora violet, Atelier gold, Theatrical gold, Velvet romance mauve, Miami cyan, Neon pink, Couture magenta, Penthouse heritage gold), typography, and active theme classes (with live MutationObserver syncing when switching themes in Settings).
  - **Aesthetic Glassmorphism Gating Overlay**: High-impact luxury dark backdrop (`backdrop-filter: blur(20px)`, `rgba(0,0,0,0.88)`) preventing background page interaction, disabling document scrolling, trapping keyboard focus (<kbd>Tab</kbd>, <kbd>Enter</kbd>), and shielding explicit media thumbnails/posters prior to positive consent.
  - **Dual-Action Compliance Controls**:
    - **Affirmative Entry**: Primary action `[ I AM 18 OR OLDER — ENTER ARCHIVE ]` confirming majority age and consent to view adult content.
    - **Safe Exit Redirect**: Secondary action `[ EXIT / LEAVE ]` immediately redirecting window location to a safe neutral search destination (e.g., `https://www.google.com` or `https://duckduckgo.com`).
    - **Optional Age Verification Picker**: Configurable Date-of-Birth / Year-of-Birth picker mode for jurisdictions or preferences requiring explicit age verification.
  - **Persistent Expiration Storage Architecture (`localStorage` + Fallback Cookie)**:
    - Serialized verification payload stored under key `studio_age_verified`: `{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "Girlsway" }`.
    - Configurable Expiration TTL (Default 30 Days; selectable options for *Session-Only*, *24 Hours*, *7 Days*, *30 Days*, *90 Days*, or *Permanent / Device Remembered*).
    - Proactive expiration check on application boot: compares `Date.now() > record.expiresAt`; automatically wipes expired consent and re-activates the modal gate.
  - **Zero-Flicker Instant Blocking Pipeline**: Synchronous inline head-script check executed prior to first DOM paint to prevent momentary flash of adult thumbnails or video clips during initial page load.
  - **Settings Modal Integration (Display & Vault Preferences Tab)**:
    - Master toggle to enable/disable the Age-Verification Gate (for private offline single-user vaults vs shared LAN environments).
    - Expiration duration selector dropdown to adjust consent TTL.
    - 1-Click `Reset Verification Status` button to instantly revoke stored consent and test/preview the gate modal.
  - **Cross-Studio Shared Standard**: Reusable modular component deployable identically across all 9 studio vaults and the central StudioGateway portal hub.
