# StudioGateway & Master Portal — Roadmap & TODO

Dedicated tracking document for completed milestones, active features, and planned future enhancements for the **StudioGateway Reverse Proxy & Master Studio Orchestrator** (Port 80/443).

- **Local Path**: `c:\Users\User\Desktop\StudioGateway`
- **Port**: `80 / 443` (`http://localhost` / `https://localhost`)
- **DNS Standard**: RFC 6761 `*.localhost` virtual host loopback routing
- **Master Index**: [TODO.md](file:///c:/Users/User/Desktop/AdultSite/TODO.md)

---

## 🚀 Completed Milestones

### Master Gateway Architecture & Multi-Studio Orchestration
- [x] **Master Nginx Reverse Proxy Engine (Port 80 / 443)**:
  - High-performance, zero-buffering HTTP 206 byte-range streaming proxy (`nginx/nginx.conf`).
  - Standardized RFC 6761 `*.localhost` domain routing requiring zero manual `/etc/hosts` changes.
  - Dedicated virtual host configurations for all 9 studio vaults:
    1. `inthecrack.conf`: `inthecrack.localhost`, `itc.localhost` → Port 3000 (`upstream_itc`)
    2. `digitaldesire.conf`: `digitaldesire.localhost`, `dd.localhost` → Port 3001 (`upstream_dd`)
    3. `metart.conf`: `metart.localhost`, `metartx.localhost` → Port 3002 (`upstream_metart`)
    4. `twistys.conf`: `twistys.localhost`, `tw.localhost` → Port 3003 (`upstream_tw`)
    5. `givemepink.conf`: `givemepink.localhost`, `gmp.localhost` → Port 3004 (`upstream_gmp`)
    6. `girlsway.conf`: `girlsway.localhost`, `gw.localhost` → Port 3005 (`upstream_gw`)
    7. `cinemavault.conf`: `cinemavault.localhost`, `movies.localhost`, `cv.localhost` → Port 3006 (`upstream_cv`)
    8. `welivetogether.conf`: `welivetogether.localhost`, `wlt.localhost` → Port 3007 (`upstream_wlt`)
    9. `penthouse.conf`: `penthouse.localhost`, `ph.localhost` → Port 3010 (`upstream_penthouse`)
- [x] **Fault-Tolerant Health & Telemetry Probes (`default.conf`)**:
  - Live aggregate telemetry endpoints `/api/status/{itc,dd,metart,tw,gmp,gw,cv,wlt,penthouse}`.
  - Graceful `@offline_json` fallback returning status JSON when a target studio vault is offline.
  - Gateway self-health check at `/api/gateway/health`.
- [x] **Studio Hub Portal Launchpad (`html/index.html`)**:
  - Central dark-mode launchpad displaying live status cards for all active studio vaults with one-click navigation pills, port labels, and real-time responsiveness.
- [x] **One-Click Lifecycle Scripts**:
  - `launch_proxy_only.bat`: Starts Nginx reverse proxy routing to native Node.js instances.
  - `launch_ecosystem.bat` / `launch_all_docker.bat`: Starts complete Docker stack + Nginx reverse proxy.
  - `stop_all_docker.bat`: Cleanly terminates all gateway containers.

### Decoupled Standalone Desktop App (StudioPortalDesktop)
- [x] **Separation of Desktop App from Gateway Container**:
  - Standalone desktop repository at `c:\Users\User\Desktop\StudioPortalDesktop` ([StudioPortalDesktop/TODO.md](file:///c:/Users/User/Desktop/StudioPortalDesktop/TODO.md)).
  - Clean separation allowing `StudioGateway` to remain 100% focused on Docker Nginx reverse proxy and web gateway.
- [x] **Rust Desktop Command Center (`StudioPortalDesktop/src-tauri/`)**:
  - Native Windows desktop application compiled via Rust (`rustc 1.99.1` MSVC) and Tauri v2 (`studioportal.exe`).
  - Ultra-lightweight footprint (~17MB binary, <25MB RAM idle) utilizing native Windows Edge WebView2.
- [x] **Process Lifecycle & Service Spawner (`src-tauri/src/lib.rs`)**:
  - Asynchronous background process manager spawning Node.js daemons (`node server.js` / `server/app.js`) across all 9 studio directories with PID tracking and graceful termination.
  - Master `[ 🚀 Launch All Vaults ]` and `[ ⏹️ Stop All Vaults ]` batch controls.
- [x] **High-Speed Non-Blocking Health Probes (`reqwest` + `tokio`)**:
  - Real-time HTTP checks across `:3000` to `:3010` reporting live latency in milliseconds (`12ms`).
  - Active Ollama LLM integration check reporting running local models (`llama3.2`, `mistral:7b`, etc.).
- [x] **Windows System Tray & Quick-Jump Context Menu**:
  - System Tray resident icon with quick jump links to all 9 studios and start/stop controls.
- [x] **Embedded Multi-Vault In-App Browser & Desktop Launchers**:
  - Fullscreen embedded viewer allowing seamless browsing across studios without external browser chrome.
  - Convenient 1-click launchers (`StudioPortalDesktop/Launch_StudioVault.bat` & `Desktop/StudioVault.bat`).

---

## 📌 Upcoming Enhancements

- [ ] **Universal Top Navigation Quick-Switcher Bar**:
  - Injected persistent top bar across all 9 web apps allowing immediate 1-click switching with live status pings.
- [ ] **Single Sign-On (SSO) & Master Vault Password**:
  - Optional central session authentication proxy guarding all 9 vaults.
- [ ] **Cross-Studio Global Search Engine**:
  - Federated search query endpoint broadcasting across all 9 studio APIs and aggregating results.



---

## 🔍 Advanced Multi-Facet Filtering & Discovery Systems

- [ ] **Cross-Studio Federated Search & Filter Hub (`server/federated.js` & `html/index.html`)**:
  - Asynchronous fan-out query dispatcher querying all 9 studio APIs concurrently:
    - InTheCrack (`:3000`), DigitalDesire (`:3001`), MetArt (`:3002`), Twistys (`:3003`), GiveMePink (`:3004`), Girlsway (`:3005`), CinemaVault (`:3006`), WeLiveTogether (`:3007`), Penthouse (`:3010`).
  - Search by performer name, studio brand, tag, or release date with normalized cross-studio result cards.
  - Direct deep-link navigation pills launching into the exact release page on each studio's virtual host domain.
- [ ] **Universal Studio Quick-Switcher Floating Filter Bar**:
  - Persistent global top filter component with live studio ping telemetry and 1-click vault jumping.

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
  - **StudioGateway Universal Orchestrator Preset**:
    - Objective, federated, cross-referencing knowledge synthesis mapping performer career crossovers and studio production eras (`temperature: 0.30`, `num_predict: 200`).

---

## 🛡️ Age-Verification & Compliance Gateway Architecture

- [x] **Universal 18+ Adult Age-Verification Gate Modal with Persistent Expiration Storage (`html/js/age_gate.js` & `#ageGateModal`)**:
  - **Unified Reverse Proxy Gating Overlay**: Gateway-wide luxury dark glassmorphism modal intercepting visitors across `localhost` and RFC 6761 `*.localhost` virtual hosts.
  - **Dual-Action Controls**: Affirmative `[ I AM 18 OR OLDER — ENTER ARCHIVE ]` vs neutral search engine redirect `[ EXIT / LEAVE ]`.
  - **Persistent Expiration Storage Architecture**: Shared root-domain cookie and `localStorage` caching consent timestamp across all 9 reverse-proxied studio vaults with configurable TTL (default 30 days).
  - **Settings & Master Portal Deck Integration**: Master toggle and consent revocation controls on the Studio Gateway launchpad dashboard.
