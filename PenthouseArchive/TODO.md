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
- [x] **Official Penthouse WordPress REST API Provider (`server/providers/penthouse.js`)**:
  - Direct integration with Penthouse's open REST API (`https://penthouse.com/wp-json/wp/v2/pets` & `/posts` — verified live `200 OK`, 348KB payload).
  - Synchronizes authentic Pet of the Month and Pet of the Year awards, full model biographies, high-resolution pictorial cover spreads, and publication dates without requiring API keys.



---

## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [ ] **Pet Awards & Magazine Spread Filtering (`server/db.js` & `client/js/app.js`)**:
  - Filter by award honors: *Pet of the Year*, *Pet of the Month*, and official cover features.
  - Pictorial spread layout filter: Solo Studio pictorials vs Magazine Centerspreads.
  - High-res plate density filter (`<30`, `30–60`, `60+` plates per pictorial).
- [ ] **Penthouse Gold Filter Drawer UI & Active Filter Chips Bar**:
  - Metallic gold and velvet noir slide-out drawer with real-time pictorial counts.
  - Active filter chips bar and URL hash synchronization (`#/sets?award=poty&spread=centerspread`).


---

## 💃 Models Measurements Silhouette Visualizer

- [x] **Penthouse Pet Golden Silhouette Visualizer**:
  - Metallic gold and velvet noir silhouette model for Pet of the Month and Pet of the Year portfolio profiles.
  - Centerspread dimension overlay and Pet of the Year medallion laurels.

---

## 🤖 Supported Local LLM & Vision Models Matrix (Ollama / Local OpenAI Endpoint)

- [ ] **Standardized Local Model Support & Studio Integration (`server/ai/` & `#settingsModal`)**:
  - **Tier 1 (Ultra-Fast Lightweight Editorial & Summary Chips — 1B to 4B Parameters)**:
    - `llama3.2:3b` / `llama3.2:1b`: Primary low-latency models (<2.2 GB VRAM, 80+ tok/s real-time generation on CPU/DirectML/CUDA for gallery card synopses, quick tags, and instant query parsing).
    - `qwen2.5:3b` / `qwen2.5:1.5b`: High-density edge multilingual models for international performer alias resolution and foreign title translation.
    - `phi3.5:3.8b`: Compact high-reasoning instruction model with strict JSON formatting compliance for metadata synthesis in memory-constrained environments.
  - **Tier 2 (Flagship Editorial Prose, Deep Biographies & Reasoning — 7B to 14B Parameters)**:
    - `llama3.1:8b-instruct`: Flagship workhorse for deep performer biographies, career retrospectives, co-star chemistry commentary, and awards contextualization.
    - `qwen3.5:9b`: Next-generation native multimodal & multilingual reasoning workhorse with 262k context for deep career filmography analysis and European muse retrospectives.
    - `phi4:14b`: Advanced synthetic-data reasoning model (14B) delivering elevated editorial prose, classical atelier critiques, and deep narrative retrospectives.
    - `mistral:7b-instruct` / `mistral-nemo:12b`: High-coherence reasoning for long-form narrative arcs, cinema scene progression breakdowns, and sensual tone-tagged editorial copy.
    - `qwen2.5:7b-instruct` / `qwen2.5:14b-instruct`: Proven multilingual engines for translating European, Czech, Hungarian, and Japanese muse profiles and production notes.
    - `deepseek-r1:8b` / `deepseek-r1:14b`: Chain-of-thought reasoning model for complex co-star relationship graphs, multi-model chemistry analysis, and catalog anomaly audits.
  - **Tier 3 (Multimodal Vision-Language Models — Direct Keyframe & Cover Inspection)**:
    - `llama3.2-vision:11b`: Flagship multimodal model for direct inspection of release covers and video keyframes (detecting lingerie fabrics, architectural interior settings, lighting styles, and pose geometry without external taggers).
    - `qwen3-vl:8b` / `qwen3-vl:4b`: High-resolution spatial comprehension, fine-grained contact sheet inspection, and edge-friendly (<4 GB VRAM for 4B) pose, attire, and studio setting recognition.
    - `minicpm-v:8b`: High-efficiency multimodal model with superior OCR, watermark detection, and spatial detail recognition.
    - `llava:7b` / `llava:13b`: Classical open vision-language baseline for zero-shot pose and scene description.
  - **Tier 4 (Vector Embedding Models for Semantic Catalog Search)**:
    - `nomic-embed-text`: Matryoshka 768/512/256-dim embeddings for natural language semantic search across set descriptions, performer bios, and tags.
    - `bge-m3`: Dense multilingual embeddings for cross-studio federated semantic retrieval.
    - `all-minilm-l6-v2`: Ultra-compact 384-dim embeddings for instant CPU-only vector similarity search.
  - **Penthouse Heritage Gold Persona Preset**:
    - Classic luxury magazine editorial prose honoring Pet of the Month pictorial heritage, centerspread aesthetics, and golden era glamour (`temperature: 0.65`, `num_predict: 200`).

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
    - Serialized verification payload stored under key `studio_age_verified`: `{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "Penthouse" }`.
    - Configurable Expiration TTL (Default 30 Days; selectable options for *Session-Only*, *24 Hours*, *7 Days*, *30 Days*, *90 Days*, or *Permanent / Device Remembered*).
    - Proactive expiration check on application boot: compares `Date.now() > record.expiresAt`; automatically wipes expired consent and re-activates the modal gate.
  - **Zero-Flicker Instant Blocking Pipeline**: Synchronous inline head-script check executed prior to first DOM paint to prevent momentary flash of adult thumbnails or video clips during initial page load.
  - **Settings Modal Integration (Display & Vault Preferences Tab)**:
    - Master toggle to enable/disable the Age-Verification Gate (for private offline single-user vaults vs shared LAN environments).
    - Expiration duration selector dropdown to adjust consent TTL.
    - 1-Click `Reset Verification Status` button to instantly revoke stored consent and test/preview the gate modal.
  - **Cross-Studio Shared Standard**: Reusable modular component deployable identically across all 9 studio vaults and the central StudioGateway portal hub.

---

## Cross-Vault Updates (PWA, Map Themes, Responsive, Assistant & Runtimes)

- [x] **PWA Manifest, Icons & Offline Shell SW:** Rolled out `manifest.webmanifest`, `any` + padded `maskable` icons, favicons, OG card, `apple-touch-icon.png`, `js/pwa.js`, `sw.js`, and `/` Quick Search shortcut.
- [x] **Responsive Layout Pass:** Standardized widescreen, tablet, phone, and compact phone (`<= 420px`) layouts with safe-area insets and `44px` touch targets (`styles.css?v=5.3`).
- [x] **Dual-Mode Archive Assistant Drawer (`Ctrl+J` / `⌘J`):** Deployed `Gemini AI` | `Offline Catalog` toggle backed by 6 read-only catalog tools, starter prompts, clickable result cards, `localStorage` history, and explicit `GEMINI_API_KEY` setup/fallback guidance.
- [x] **Exact Runtimes, Photo Sets-Only Stills & History Mode Routing (`app.js?v=5.5`):** Preserved exact per-clip `hh:mm:ss` / `mm:ss` runtimes, restored hero showcase runtime badge, scoped stills counts strictly to `/sets?type=photo`, exposed `window.state = state`, cleared stale `state.setTypeFilter`, and preserved `window.location.search` in History Mode routing.
