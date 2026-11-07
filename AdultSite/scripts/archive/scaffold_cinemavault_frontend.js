/**
 * CinemaVault Scaffolder — Step 4: Theatrical Frontend Client
 * Target: C:\Users\User\Desktop\CinemaVault (Port 3006)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/CinemaVault');

function writeFile(relPath, content) {
  const p = path.join(TARGET_DIR, relPath);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
  console.log(`  + Created ${relPath}`);
}

// 1. client/index.html
writeFile('client/index.html', `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CINEMAVAULT — Feature Films & Multi-Scene Theatrical Archive</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700;800;900&family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/styles.css">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🎬</text></svg>">
</head>
<body class="theme-gold">
  <div id="app">
    <!-- Theatrical Header -->
    <header class="vault-header">
      <div class="header-inner">
        <a href="#/" class="vault-brand">
          <span class="brand-crest">CV</span>
          <div class="brand-text">
            <span class="brand-title">CINEMAVAULT</span>
            <span class="brand-subtitle">THEATRICAL ARCHIVE</span>
          </div>
        </a>

        <nav class="vault-nav">
          <a href="#/" class="nav-item active" data-route="home">Premiers</a>
          <a href="#/movies" class="nav-item" data-route="movies">Feature Films</a>
          <a href="#/cast" class="nav-item" data-route="cast">Cast & Stars</a>
          <a href="#/directors" class="nav-item" data-route="directors">Auteurs & Directors</a>
          <a href="#/studios" class="nav-item" data-route="studios">Studios</a>
          <a href="#/favorites" class="nav-item" data-route="favorites">★ Watchlist</a>
        </nav>

        <div class="header-actions">
          <div class="search-box">
            <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="globalSearch" placeholder="Search films, actors, directors..." autocomplete="off">
          </div>
          <button class="icon-btn" id="openSettingsBtn" title="Cinema Settings">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </button>
        </div>
      </div>
    </header>

    <!-- Main Theatrical Container -->
    <main id="mainContent" class="vault-main">
      <div id="viewContainer" class="view-container">
        <!-- Rendered dynamically by app.js router -->
      </div>
    </main>

    <!-- Theatrical Movie Player & Chapter Drawer Modal -->
    <div id="cinemaModal" class="modal-overlay hidden">
      <div class="modal-card cinema-card">
        <button class="modal-close" id="closeCinemaBtn">&times;</button>
        
        <div class="cinema-player-wrapper">
          <video id="cinemaVideo" controls preload="metadata"></video>
        </div>

        <!-- Segmented Chapter Bar -->
        <div class="chapter-bar-container" id="chapterBar"></div>

        <div class="cinema-info-bar">
          <div class="cinema-meta">
            <span class="badge-gold" id="cinemaResBadge">4K UHD</span>
            <span class="cinema-year" id="cinemaYearBadge">2024</span>
            <h2 id="cinemaTitle" class="cinema-title"></h2>
            <div id="cinemaCredits" class="cinema-credits"></div>
          </div>
          <div class="cinema-controls-extra">
            <button id="toggleChaptersBtn" class="btn btn-secondary">📑 Chapters (<span id="chapterCountDisplay">6</span>)</button>
            <button id="cinemaFavBtn" class="btn btn-secondary">★ Watchlist</button>
          </div>
        </div>

        <!-- Slide-out Chapter Drawer -->
        <div id="chapterDrawer" class="chapter-drawer hidden">
          <div class="drawer-header">
            <h3>Theatrical Chapters & Scenes</h3>
            <span class="drawer-close" id="closeDrawerBtn">&times;</span>
          </div>
          <div id="drawerScenesList" class="drawer-scenes-grid"></div>
        </div>
      </div>
    </div>

    <!-- 3D Box-Art Flip Modal -->
    <div id="boxArtModal" class="modal-overlay hidden">
      <div class="modal-card box-art-card">
        <button class="modal-close" id="closeBoxArtBtn">&times;</button>
        <div class="box-art-header">
          <h2 id="boxArtTitle">Theatrical Presentation</h2>
          <div class="box-view-switcher">
            <button class="box-tab active" data-side="front">Front Poster</button>
            <button class="box-tab" data-side="back">Back Box Art</button>
            <button class="box-tab" data-side="wrap">Full Jacket</button>
          </div>
        </div>

        <div class="box-3d-scene">
          <div class="box-3d-flipper" id="boxFlipper">
            <!-- Front Face -->
            <div class="box-face box-face-front">
              <img id="boxFrontImg" src="" alt="Front Poster">
            </div>
            <!-- Back Face -->
            <div class="box-face box-face-back">
              <div class="back-card-content">
                <h3 id="backBoxMovieTitle"></h3>
                <div class="back-specs">
                  <span id="backBoxRating"></span>
                  <span id="backBoxRuntime"></span>
                  <span id="backBoxStudio"></span>
                </div>
                <p id="backBoxSynopsis" class="back-synopsis"></p>
                <div class="back-cast-list">
                  <strong>Starring:</strong> <span id="backBoxCast"></span>
                </div>
                <div class="back-chapters-list" id="backBoxChapters"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="box-art-footer">
          <button id="boxPlayNowBtn" class="btn btn-primary">▶ Stream Feature Film</button>
        </div>
      </div>
    </div>

    <!-- 4-Tab Settings Modal -->
    <div id="settingsModal" class="modal-overlay hidden">
      <div class="modal-card settings-card">
        <div class="settings-header">
          <div class="settings-title-group">
            <h3>CinemaVault Configuration & System Settings</h3>
            <p>Customize storage paths, NFO rules, theatrical themes, and chapter segmentation.</p>
          </div>
          <button class="modal-close" id="closeSettingsBtn">&times;</button>
        </div>

        <div class="settings-tabs">
          <button class="tab-btn active" data-tab="tab-storage">Storage & Clean Database</button>
          <button class="tab-btn" data-tab="tab-metadata">Official Metadata & Dates</button>
          <button class="tab-btn" data-tab="tab-display">Display Preferences</button>
          <button class="tab-btn" data-tab="tab-ai">AI Preferences</button>
        </div>

        <div class="settings-body">
          <!-- Tab 1: Storage & Clean Database -->
          <div class="tab-panel active" id="tab-storage">
            <div class="form-group">
              <label>Configured Feature Film Storage Folders</label>
              <div id="storagePathsList" class="paths-list"></div>
              <small class="form-help">Scans MKV/MP4 files in D:\\FILMY and ./media with automatic chapter parsing.</small>
            </div>
            <div class="form-actions-split">
              <div>
                <button id="triggerScanBtn" class="btn btn-primary">Scan Movie Folders Now</button>
                <span id="scanStatusIndicator" class="status-indicator"></span>
              </div>
              <div>
                <button id="recreateDbBtn" class="btn btn-danger">Recreate Clean Database</button>
              </div>
            </div>
          </div>

          <!-- Tab 2: Official Metadata & Dates -->
          <div class="tab-panel" id="tab-metadata">
            <div class="form-group">
              <label>Kodi / tinyMediaManager NFO Ingestion</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingParseNfo" checked>
                Auto-parse &lt;title&gt;, &lt;plot&gt;, &lt;actor&gt;, and &lt;rating&gt; from local .nfo files
              </label>
            </div>
            <div class="form-group">
              <label>Automatic Chapter Generation</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingAutoChapters" checked>
                Auto-generate discrete chapter scenes across feature runtime if internal markers missing
              </label>
            </div>
          </div>

          <!-- Tab 3: Display Preferences -->
          <div class="tab-panel" id="tab-display">
            <div class="form-group">
              <label>Theatrical Theme Atmosphere</label>
              <select id="settingTheme" class="form-control">
                <option value="theme-gold" selected>Golden Age Theatrical & Cinema Gold (Default)</option>
                <option value="theme-burgundy">Velvet Burgundy & Royal Drama</option>
                <option value="theme-obsidian">IMAX Obsidian & Platinum Noir</option>
              </select>
            </div>
            <div class="form-group">
              <label>Interactive 5-Point Hover Scrubber</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingHoverScrubber" checked>
                Enable 5-point frame scrubbing when hovering over vertical movie posters
              </label>
            </div>
          </div>

          <!-- Tab 4: AI Preferences -->
          <div class="tab-panel" id="tab-ai">
            <div class="form-group">
              <label>Scene-Level Cast Recognition</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingAiCast" checked>
                Identify principal cast appearing in discrete movie scenes
              </label>
            </div>
          </div>
        </div>

        <div class="settings-footer">
          <button id="saveSettingsBtn" class="btn btn-primary">Save Settings</button>
        </div>
      </div>
    </div>

    <!-- Notification Toast -->
    <div id="toast" class="toast hidden"></div>
  </div>

  <script src="js/api.js"></script>
  <script src="js/app.js"></script>
</body>
</html>
`);

// 2. client/css/styles.css
writeFile('client/css/styles.css', `/**
 * CINEMAVAULT — Golden Age Theatrical Design System
 */
:root {
  --bg-dark: #08090c;
  --bg-surface: #11131a;
  --bg-card: #161922;
  --bg-card-hover: #1f2330;
  --border-color: #262a38;
  --border-gold: rgba(245, 158, 11, 0.35);

  --accent-gold: #f59e0b;
  --accent-gold-bright: #fbbf24;
  --accent-burgundy: #881337;
  --accent-burgundy-light: #9f1239;
  --accent-platinum: #e2e8f0;

  --text-main: #f8fafc;
  --text-muted: #94a3b8;
  --text-dim: #64748b;

  --shadow-gold: 0 0 25px rgba(245, 158, 11, 0.25);
  --shadow-dramatic: 0 15px 35px rgba(0, 0, 0, 0.8);
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 14px;
  --radius-full: 9999px;

  --font-title: 'Cinzel', serif;
  --font-body: 'Outfit', system-ui, -apple-system, sans-serif;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family: var(--font-body);
  line-height: 1.5;
  min-height: 100vh;
  overflow-x: hidden;
  background-image: radial-gradient(circle at 50% 0%, rgba(245, 158, 11, 0.06) 0%, transparent 60%),
                    radial-gradient(circle at 90% 90%, rgba(136, 19, 55, 0.08) 0%, transparent 50%);
  background-attachment: fixed;
}

a {
  color: inherit;
  text-decoration: none;
}

/* Header */
.vault-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(8, 9, 12, 0.9);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border-color);
  padding: 0.75rem 2rem;
}

.header-inner {
  max-width: 1680px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
}

.vault-brand {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}

.brand-crest {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  background: linear-gradient(135deg, var(--accent-gold), var(--accent-burgundy));
  border-radius: var(--radius-sm);
  font-family: var(--font-title);
  font-weight: 800;
  font-size: 1.25rem;
  color: #fff;
  box-shadow: var(--shadow-gold);
  border: 1px solid rgba(251, 191, 36, 0.4);
}

.brand-title {
  display: block;
  font-family: var(--font-title);
  font-size: 1.3rem;
  font-weight: 800;
  letter-spacing: 0.2em;
  background: linear-gradient(90deg, #fff, var(--accent-gold-bright));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.brand-subtitle {
  display: block;
  font-size: 0.65rem;
  letter-spacing: 0.25em;
  color: var(--accent-gold);
  text-transform: uppercase;
  font-weight: 600;
}

.vault-nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.nav-item {
  padding: 0.5rem 1rem;
  border-radius: var(--radius-sm);
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--text-muted);
  transition: all 0.2s ease;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.nav-item:hover, .nav-item.active {
  color: #fff;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid var(--border-gold);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 0.85rem;
  width: 16px;
  height: 16px;
  color: var(--text-dim);
  pointer-events: none;
}

.search-box input {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full);
  padding: 0.5rem 1rem 0.5rem 2.4rem;
  color: var(--text-main);
  font-size: 0.85rem;
  width: 240px;
  transition: all 0.2s ease;
}

.search-box input:focus {
  outline: none;
  border-color: var(--accent-gold);
  box-shadow: 0 0 15px rgba(245, 158, 11, 0.3);
  width: 320px;
}

.icon-btn {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  color: var(--text-muted);
  border-radius: var(--radius-full);
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}

.icon-btn svg {
  width: 18px;
  height: 18px;
}

.icon-btn:hover {
  color: #fff;
  border-color: var(--accent-gold);
}

/* Main */
.vault-main {
  max-width: 1680px;
  margin: 0 auto;
  padding: 2rem;
}

/* Theatrical Hero Premiere Banner */
.theatrical-hero {
  position: relative;
  border-radius: var(--radius-lg);
  overflow: hidden;
  margin-bottom: 3rem;
  background-size: cover;
  background-position: center 20%;
  border: 1px solid var(--border-color);
  padding: 5rem 3.5rem;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 480px;
  box-shadow: var(--shadow-dramatic);
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(8, 9, 12, 0.2) 0%, rgba(8, 9, 12, 0.85) 60%, rgba(8, 9, 12, 0.98) 100%);
  pointer-events: none;
}

.hero-content {
  position: relative;
  z-index: 2;
  max-width: 900px;
}

.hero-marquee-tag {
  color: var(--accent-gold-bright);
  text-transform: uppercase;
  letter-spacing: 0.25em;
  font-size: 0.85rem;
  font-weight: 700;
  margin-bottom: 0.75rem;
}

.hero-title {
  font-family: var(--font-title);
  font-size: 3.5rem;
  font-weight: 900;
  line-height: 1.1;
  margin-bottom: 0.75rem;
  color: #fff;
  text-shadow: 0 4px 15px rgba(0, 0, 0, 0.8);
}

.hero-tagline {
  font-style: italic;
  font-size: 1.1rem;
  color: var(--accent-platinum);
  margin-bottom: 1.25rem;
}

.hero-meta {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  color: var(--text-muted);
  font-size: 0.95rem;
  margin-bottom: 1.75rem;
}

.hero-actions {
  display: flex;
  gap: 1rem;
}

/* Buttons */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.7rem 1.6rem;
  border-radius: var(--radius-sm);
  font-size: 0.9rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
  border: none;
  transition: all 0.2s ease;
}

.btn-primary {
  background: linear-gradient(135deg, var(--accent-gold), #d97706);
  color: #08090c;
  box-shadow: 0 4px 15px rgba(245, 158, 11, 0.4);
}

.btn-primary:hover {
  background: linear-gradient(135deg, var(--accent-gold-bright), var(--accent-gold));
  box-shadow: 0 6px 25px rgba(245, 158, 11, 0.6);
  transform: translateY(-2px);
}

.btn-secondary {
  background: rgba(22, 25, 34, 0.8);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  backdrop-filter: blur(8px);
}

.btn-secondary:hover {
  border-color: var(--accent-gold);
  background: var(--bg-card-hover);
}

.btn-danger {
  background: linear-gradient(135deg, #e11d48, #9f1239);
  color: #fff;
}

/* Section Header */
.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 1.5rem;
}

.section-title {
  font-family: var(--font-title);
  font-size: 1.85rem;
  font-weight: 800;
  letter-spacing: 0.05em;
}

.section-link {
  color: var(--accent-gold);
  font-size: 0.9rem;
  font-weight: 600;
}

.section-link:hover {
  text-decoration: underline;
}

/* Movie Posters Grid (Vertical 2:3 One-Sheet Framing) */
.movies-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1.75rem;
  margin-bottom: 3.5rem;
}

.movie-poster-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  overflow: hidden;
  transition: all 0.25s ease;
  position: relative;
  display: flex;
  flex-direction: column;
  cursor: pointer;
}

.movie-poster-card:hover {
  border-color: var(--accent-gold);
  transform: translateY(-6px);
  box-shadow: var(--shadow-dramatic), var(--shadow-gold);
}

.poster-wrapper {
  position: relative;
  width: 100%;
  aspect-ratio: 2 / 3;
  background: #0d0f15;
  overflow: hidden;
}

.poster-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease, opacity 0.15s ease;
}

.movie-poster-card:hover .poster-img {
  transform: scale(1.03);
}

/* 5-Point Scrubber Track */
.scrubber-track {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 4px;
  display: flex;
  background: rgba(0, 0, 0, 0.4);
  opacity: 0;
  transition: opacity 0.2s;
  z-index: 5;
}

.movie-poster-card:hover .scrubber-track {
  opacity: 1;
}

.scrubber-segment {
  flex: 1;
  height: 100%;
  margin: 0 1px;
  background: rgba(255, 255, 255, 0.3);
}

.scrubber-segment.active {
  background: var(--accent-gold);
  box-shadow: 0 0 6px var(--accent-gold);
}

.badge-gold {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  background: rgba(8, 9, 12, 0.85);
  border: 1px solid var(--border-gold);
  backdrop-filter: blur(8px);
  padding: 0.25rem 0.5rem;
  border-radius: var(--radius-sm);
  font-size: 0.7rem;
  font-weight: 800;
  color: var(--accent-gold-bright);
  z-index: 4;
}

.box-flip-btn-mini {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
  background: rgba(8, 9, 12, 0.85);
  border: 1px solid var(--border-color);
  color: #fff;
  border-radius: var(--radius-sm);
  font-size: 0.7rem;
  padding: 0.25rem 0.5rem;
  z-index: 4;
  opacity: 0;
  transition: opacity 0.2s;
}

.movie-poster-card:hover .box-flip-btn-mini {
  opacity: 1;
}

.movie-card-body {
  padding: 1.1rem;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.movie-title {
  font-family: var(--font-title);
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.3;
  margin-bottom: 0.35rem;
  color: #fff;
}

.movie-genre-list {
  font-size: 0.75rem;
  color: var(--accent-gold);
  font-weight: 600;
  margin-bottom: 0.5rem;
  text-transform: uppercase;
}

.movie-card-footer {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 0.65rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 0.8rem;
  color: var(--text-dim);
}

/* Modals */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(4, 5, 8, 0.9);
  backdrop-filter: blur(14px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
}

.modal-overlay.hidden {
  display: none;
}

.modal-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  max-width: 900px;
  width: 100%;
  position: relative;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.9);
  overflow: hidden;
}

.cinema-card {
  max-width: 1280px;
  background: #050608;
  border-color: rgba(245, 158, 11, 0.2);
}

.modal-close {
  position: absolute;
  top: 1rem;
  right: 1.25rem;
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 2rem;
  line-height: 1;
  cursor: pointer;
  z-index: 20;
  transition: color 0.2s;
}

.modal-close:hover {
  color: var(--accent-gold);
}

.cinema-player-wrapper {
  width: 100%;
  background: #000;
  aspect-ratio: 16 / 9;
}

.cinema-player-wrapper video {
  width: 100%;
  height: 100%;
  outline: none;
}

/* Segmented Chapter Bar */
.chapter-bar-container {
  display: flex;
  gap: 2px;
  background: #0d0f15;
  padding: 4px 6px;
  border-bottom: 1px solid var(--border-color);
}

.chapter-segment {
  flex: 1;
  height: 8px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 2px;
  cursor: pointer;
  position: relative;
  transition: all 0.2s;
}

.chapter-segment:hover {
  background: var(--accent-gold);
  transform: scaleY(1.4);
}

.chapter-segment.active {
  background: var(--accent-gold);
}

.cinema-info-bar {
  padding: 1.5rem 2rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-color);
}

.cinema-title {
  font-family: var(--font-title);
  font-size: 1.7rem;
  margin-top: 0.35rem;
  margin-bottom: 0.25rem;
}

.cinema-year {
  color: var(--accent-gold);
  font-weight: 700;
  font-size: 0.85rem;
  margin-left: 0.5rem;
}

/* Slide-out Chapter Drawer */
.chapter-drawer {
  padding: 1.5rem 2rem;
  background: var(--bg-card);
  max-height: 240px;
  overflow-y: auto;
}

.chapter-drawer.hidden {
  display: none;
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1rem;
}

.drawer-header h3 {
  font-family: var(--font-title);
  font-size: 1.1rem;
}

.drawer-close {
  cursor: pointer;
  font-size: 1.5rem;
  color: var(--text-dim);
}

.drawer-scenes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 1rem;
}

.scene-tile {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 0.75rem;
  cursor: pointer;
  transition: all 0.2s;
}

.scene-tile:hover {
  border-color: var(--accent-gold);
  background: var(--bg-card-hover);
}

.scene-tile-num {
  font-size: 0.7rem;
  color: var(--accent-gold);
  font-weight: 700;
  text-transform: uppercase;
}

.scene-tile-title {
  font-size: 0.85rem;
  font-weight: 600;
  margin: 0.25rem 0;
}

.scene-tile-time {
  font-size: 0.75rem;
  color: var(--text-dim);
}

/* 3D Box-Art Flip Modal */
.box-art-card {
  max-width: 650px;
  padding: 2rem;
}

.box-art-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.5rem;
}

.box-art-header h2 {
  font-family: var(--font-title);
  font-size: 1.3rem;
}

.box-view-switcher {
  display: flex;
  gap: 0.35rem;
  background: var(--bg-card);
  padding: 0.25rem;
  border-radius: var(--radius-sm);
}

.box-tab {
  padding: 0.35rem 0.75rem;
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  border-radius: var(--radius-sm);
  text-transform: uppercase;
}

.box-tab.active {
  background: var(--accent-gold);
  color: #08090c;
}

.box-3d-scene {
  perspective: 1200px;
  width: 100%;
  aspect-ratio: 2 / 3;
  margin: 0 auto 1.5rem auto;
  max-width: 380px;
}

.box-3d-flipper {
  width: 100%;
  height: 100%;
  position: relative;
  transform-style: preserve-3d;
  transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.box-3d-flipper.flipped {
  transform: rotateY(180deg);
}

.box-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  border-radius: var(--radius-md);
  overflow: hidden;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.8);
  border: 1px solid var(--border-color);
}

.box-face-front img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.box-face-back {
  background: #12141c;
  transform: rotateY(180deg);
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
}

.back-card-content h3 {
  font-family: var(--font-title);
  font-size: 1.25rem;
  margin-bottom: 0.5rem;
}

.back-specs {
  display: flex;
  gap: 1rem;
  font-size: 0.8rem;
  color: var(--accent-gold);
  font-weight: 700;
  margin-bottom: 1rem;
}

.back-synopsis {
  font-size: 0.85rem;
  color: var(--text-muted);
  line-height: 1.5;
  margin-bottom: 1rem;
  max-height: 140px;
  overflow-y: auto;
}

.back-cast-list {
  font-size: 0.8rem;
  color: var(--text-dim);
  margin-top: auto;
}

/* Settings Modal */
.settings-card {
  max-width: 780px;
}

.settings-header {
  padding: 1.5rem 2rem;
  border-bottom: 1px solid var(--border-color);
}

.settings-title-group h3 {
  font-family: var(--font-title);
  font-size: 1.35rem;
  margin-bottom: 0.25rem;
}

.settings-title-group p {
  color: var(--text-muted);
  font-size: 0.85rem;
}

.settings-tabs {
  display: flex;
  border-bottom: 1px solid var(--border-color);
  background: var(--bg-card);
}

.tab-btn {
  flex: 1;
  padding: 0.85rem 1rem;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  color: var(--text-muted);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.tab-btn.active {
  color: #fff;
  border-bottom-color: var(--accent-gold);
  background: var(--bg-surface);
}

.settings-body {
  padding: 2rem;
  min-height: 280px;
}

.tab-panel {
  display: none;
}

.tab-panel.active {
  display: block;
}

.form-group {
  margin-bottom: 1.5rem;
}

.form-group label {
  display: block;
  font-size: 0.9rem;
  font-weight: 600;
  margin-bottom: 0.5rem;
}

.form-control {
  width: 100%;
  background: var(--bg-dark);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 0.65rem 1rem;
  color: var(--text-main);
  font-family: var(--font-body);
  font-size: 0.9rem;
}

.form-control:focus {
  outline: none;
  border-color: var(--accent-gold);
}

.form-help {
  display: block;
  font-size: 0.8rem;
  color: var(--text-dim);
  margin-top: 0.35rem;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  cursor: pointer;
  font-weight: 400 !important;
  color: var(--text-muted);
}

.paths-list {
  background: var(--bg-dark);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 0.75rem;
  margin-bottom: 0.5rem;
}

.path-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.4rem 0.5rem;
  font-family: monospace;
  font-size: 0.85rem;
  color: var(--accent-gold);
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.path-item:last-child {
  border-bottom: none;
}

.form-actions-split {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 2rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-color);
}

.settings-footer {
  padding: 1.25rem 2rem;
  background: var(--bg-card);
  border-top: 1px solid var(--border-color);
  display: flex;
  justify-content: flex-end;
}

/* Toast */
.toast {
  position: fixed;
  bottom: 2rem;
  right: 2rem;
  z-index: 300;
  background: var(--bg-card);
  border: 1px solid var(--accent-gold);
  color: #fff;
  padding: 0.85rem 1.5rem;
  border-radius: var(--radius-sm);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.8), var(--shadow-gold);
  font-size: 0.9rem;
}

.toast.hidden {
  display: none;
}
`);

// 3. client/js/api.js
writeFile('client/js/api.js', `/**
 * CinemaVault API Client
 */
const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    return res.json();
  },

  async getMovies(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(\`/api/movies?\${query}\`);
    return res.json();
  },

  async getMovieBySlug(slug) {
    const res = await fetch(\`/api/movies/\${slug}\`);
    if (!res.ok) return null;
    return res.json();
  },

  async getCast(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(\`/api/cast?\${query}\`);
    return res.json();
  },

  async getCastBySlug(slug) {
    const res = await fetch(\`/api/cast/\${slug}\`);
    if (!res.ok) return null;
    return res.json();
  },

  async getDirectors() {
    const res = await fetch('/api/directors');
    return res.json();
  },

  async getStudios() {
    const res = await fetch('/api/studios');
    return res.json();
  },

  async getGenres() {
    const res = await fetch('/api/genres');
    return res.json();
  },

  async getConfig() {
    const res = await fetch('/api/config');
    return res.json();
  },

  async saveConfig(config) {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });
    return res.json();
  },

  async triggerScan(options = {}) {
    const res = await fetch('/api/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    return res.json();
  },

  async recreateDatabase() {
    const res = await fetch('/api/database/recreate', {
      method: 'POST'
    });
    return res.json();
  }
};
`);

// 4. client/js/app.js
writeFile('client/js/app.js', `/**
 * CinemaVault Application & Theatrical Router
 */

const state = {
  route: 'home',
  currentSlug: null,
  searchQuery: '',
  watchlist: JSON.parse(localStorage.getItem('cv_watchlist') || '[]'),
  currentMovie: null
};

// DOM References
const viewContainer = document.getElementById('viewContainer');
const globalSearch = document.getElementById('globalSearch');
const cinemaModal = document.getElementById('cinemaModal');
const cinemaVideo = document.getElementById('cinemaVideo');
const cinemaTitle = document.getElementById('cinemaTitle');
const cinemaCredits = document.getElementById('cinemaCredits');
const cinemaResBadge = document.getElementById('cinemaResBadge');
const cinemaYearBadge = document.getElementById('cinemaYearBadge');
const cinemaFavBtn = document.getElementById('cinemaFavBtn');
const closeCinemaBtn = document.getElementById('closeCinemaBtn');
const chapterBar = document.getElementById('chapterBar');
const chapterDrawer = document.getElementById('chapterDrawer');
const drawerScenesList = document.getElementById('drawerScenesList');
const toggleChaptersBtn = document.getElementById('toggleChaptersBtn');
const closeDrawerBtn = document.getElementById('closeDrawerBtn');
const chapterCountDisplay = document.getElementById('chapterCountDisplay');

// 3D Box Modal References
const boxArtModal = document.getElementById('boxArtModal');
const closeBoxArtBtn = document.getElementById('closeBoxArtBtn');
const boxFlipper = document.getElementById('boxFlipper');
const boxFrontImg = document.getElementById('boxFrontImg');
const boxArtTitle = document.getElementById('boxArtTitle');
const backBoxMovieTitle = document.getElementById('backBoxMovieTitle');
const backBoxRating = document.getElementById('backBoxRating');
const backBoxRuntime = document.getElementById('backBoxRuntime');
const backBoxStudio = document.getElementById('backBoxStudio');
const backBoxSynopsis = document.getElementById('backBoxSynopsis');
const backBoxCast = document.getElementById('backBoxCast');
const backBoxChapters = document.getElementById('backBoxChapters');
const boxPlayNowBtn = document.getElementById('boxPlayNowBtn');

// Settings Modal References
const settingsModal = document.getElementById('settingsModal');
const openSettingsBtn = document.getElementById('openSettingsBtn');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const triggerScanBtn = document.getElementById('triggerScanBtn');
const recreateDbBtn = document.getElementById('recreateDbBtn');
const storagePathsList = document.getElementById('storagePathsList');
const toastEl = document.getElementById('toast');

function showToast(msg, duration = 3000) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  setTimeout(() => toastEl.classList.add('hidden'), duration);
}

// Router
function parseRoute() {
  const hash = window.location.hash.slice(1) || '/';
  const parts = hash.split('/').filter(Boolean);

  if (parts.length === 0) return { route: 'home', param: null };
  if (parts[0] === 'movies') return { route: 'movies', param: parts[1] || null };
  if (parts[0] === 'cast') return { route: 'cast', param: parts[1] || null };
  if (parts[0] === 'directors') return { route: 'directors', param: parts[1] || null };
  if (parts[0] === 'studios') return { route: 'studios', param: parts[1] || null };
  if (parts[0] === 'favorites') return { route: 'favorites', param: null };
  return { route: 'home', param: null };
}

async function renderRoute() {
  const { route, param } = parseRoute();
  state.route = route;
  state.currentSlug = param;

  document.querySelectorAll('.vault-nav .nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.route === route);
  });

  if (route === 'home') await renderHome();
  else if (route === 'movies') {
    if (param) await renderMovieDetail(param);
    else await renderMoviesList();
  } else if (route === 'cast') {
    if (param) await renderCastDetail(param);
    else await renderCastList();
  } else if (route === 'directors') await renderDirectors();
  else if (route === 'studios') await renderStudios();
  else if (route === 'favorites') await renderFavorites();
}

// Views
async function renderHome() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading Theatrical Marquee...</div>';
  const [moviesData, stats] = await Promise.all([
    API.getMovies({ limit: 12 }),
    API.getStats()
  ]);

  const featured = moviesData.movies[0] || null;
  let heroHtml = '';
  if (featured) {
    heroHtml = \`
      <div class="theatrical-hero" style="background-image: url('\${featured.backdrop_image || featured.poster_image}')">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <div class="hero-marquee-tag">★ PREMIERE SELECTION • \${featured.resolution || '1080p Full HD'}</div>
          <h1 class="hero-title">\${featured.title}</h1>
          <div class="hero-tagline">\${featured.tagline ? \`"\${featured.tagline}"\` : ''}</div>
          <div class="hero-meta">
            <span>\${featured.release_year || '2020'}</span>
            <span>•</span>
            <span>\${Math.floor((featured.duration || 6600) / 60)} min</span>
            <span>•</span>
            <span>Directed by \${featured.director || 'Cinema Feature'}</span>
            <span>•</span>
            <span>★ \${featured.rating || 8.5} / 10</span>
          </div>
          <div class="hero-actions">
            <button class="btn btn-primary" onclick="app.playMovie('\${featured.slug}')">▶ Watch Feature Film</button>
            <button class="btn btn-secondary" onclick="app.openBoxArt('\${featured.slug}')">📦 3D Box Art</button>
            <a href="#/movies/\${featured.slug}" class="btn btn-secondary">Scene Breakdown</a>
          </div>
        </div>
      </div>
    \`;
  }

  const moviesHtml = moviesData.movies.map(m => renderMovieCard(m)).join('');

  viewContainer.innerHTML = \`
    \${heroHtml}
    <div class="section-header">
      <h2 class="section-title">Theatrical Features (\${stats.movieCount || 0})</h2>
      <a href="#/movies" class="section-link">View Complete Catalog &rarr;</a>
    </div>
    <div class="movies-grid">\${moviesHtml}</div>
  \`;

  initHoverScrubbers();
}

async function renderMoviesList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading feature films...</div>';
  const data = await API.getMovies({ search: state.searchQuery, limit: 100 });

  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Feature Films (\${data.total})</h2>
    </div>
    <div class="movies-grid">\${data.movies.map(m => renderMovieCard(m)).join('')}</div>
  \`;

  initHoverScrubbers();
}

async function renderMovieDetail(slug) {
  const movie = await API.getMovieBySlug(slug);
  if (!movie) {
    viewContainer.innerHTML = '<p>Movie not found.</p>';
    return;
  }

  viewContainer.innerHTML = \`
    <div class="theatrical-hero" style="background-image: url('\${movie.backdrop_image || movie.poster_image}')">
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <div class="hero-marquee-tag">THEATRICAL FEATURE • \${movie.studio || 'Cinema Vault'}</div>
        <h1 class="hero-title">\${movie.title}</h1>
        <div class="hero-tagline">\${movie.tagline ? \`"\${movie.tagline}"\` : ''}</div>
        <div class="hero-meta">
          <span>\${movie.release_year || '2020'}</span>
          <span>•</span>
          <span>\${Math.floor((movie.duration || 6600) / 60)} min</span>
          <span>•</span>
          <span>Directed by \${movie.director || 'Cinema Feature'}</span>
          <span>•</span>
          <span>★ \${movie.rating || 8.5} / 10</span>
        </div>
        <div class="hero-actions">
          <button class="btn btn-primary" onclick="app.playMovie('\${movie.slug}')">▶ Stream Film</button>
          <button class="btn btn-secondary" onclick="app.openBoxArt('\${movie.slug}')">📦 3D Box Art</button>
          <button class="btn btn-secondary" onclick="app.toggleWatchlist('\${movie.id}')">★ \${state.watchlist.includes(movie.id) ? 'Saved' : 'Add to Watchlist'}</button>
        </div>
      </div>
    </div>

    <div style="margin-top: 2.5rem;">
      <h3 style="font-family: var(--font-title); font-size: 1.4rem; margin-bottom: 0.75rem;">Synopsis</h3>
      <p style="color: var(--text-muted); max-width: 900px; line-height: 1.7; margin-bottom: 2.5rem;">\${movie.synopsis || 'Theatrical feature presentation.'}</p>

      <h3 style="font-family: var(--font-title); font-size: 1.4rem; margin-bottom: 1rem;">Chapters & Scenes (\${(movie.scenes || []).length})</h3>
      <div class="drawer-scenes-grid" style="margin-bottom: 3rem;">
        \${(movie.scenes || []).map(sc => \`
          <div class="scene-tile" onclick="app.playMovie('\${movie.slug}', \${sc.start_time})">
            <div class="scene-tile-num">Chapter \${sc.scene_number}</div>
            <div class="scene-tile-title">\${sc.title}</div>
            <div class="scene-tile-time">\${Math.floor(sc.start_time / 60)}m - \${Math.floor(sc.end_time / 60)}m</div>
          </div>
        \`).join('')}
      </div>

      <h3 style="font-family: var(--font-title); font-size: 1.4rem; margin-bottom: 1rem;">Principal Cast</h3>
      <div style="display: flex; flex-wrap: wrap; gap: 1rem; margin-bottom: 3rem;">
        \${(movie.cast || []).map(p => \`
          <a href="#/cast/\${p.slug}" style="display: flex; align-items: center; gap: 0.75rem; background: var(--bg-surface); padding: 0.6rem 1.2rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
            <span style="font-weight: 700;">\${p.name}</span>
            <span style="color: var(--text-dim); font-size: 0.8rem;">(\${p.role_name || 'Cast'})</span>
          </a>
        \`).join('')}
      </div>
    </div>
  \`;
}

async function renderCastList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading cast...</div>';
  const data = await API.getCast({ limit: 100 });

  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Cast & Stars (\${data.total})</h2>
    </div>
    <div class="movies-grid">
      \${data.performers.map(p => \`
        <a href="#/cast/\${p.slug}" class="movie-poster-card" style="text-align: center; padding: 2rem 1rem;">
          <div style="width: 90px; height: 90px; border-radius: 50%; background: var(--bg-card); margin: 0 auto 1rem auto; display: flex; align-items: center; justify-content: center; font-size: 2rem; font-family: var(--font-title); color: var(--accent-gold); border: 2px solid var(--border-gold);">
            \${p.name.charAt(0)}
          </div>
          <h3 class="movie-title" style="margin-bottom: 0.25rem;">\${p.name}</h3>
          <span style="color: var(--accent-gold); font-size: 0.8rem; font-weight: 700;">\${p.movie_count || 1} Feature Films</span>
        </a>
      \`).join('')}
    </div>
  \`;
}

async function renderCastDetail(slug) {
  const performer = await API.getCastBySlug(slug);
  if (!performer) {
    viewContainer.innerHTML = '<p>Performer not found.</p>';
    return;
  }

  viewContainer.innerHTML = \`
    <div class="theatrical-hero" style="min-height: 280px;">
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <div class="hero-marquee-tag">PERFORMER FILMOGRAPHY</div>
        <h1 class="hero-title">\${performer.name}</h1>
        <div class="hero-meta">
          <span>\${performer.movies.length} Starring Features</span>
          <span>•</span>
          <span>Rating: ★ \${performer.rating || 9.0}</span>
        </div>
      </div>
    </div>
    <div class="section-header" style="margin-top: 2rem;">
      <h2 class="section-title">Starring Filmography</h2>
    </div>
    <div class="movies-grid">\${performer.movies.map(m => renderMovieCard(m)).join('')}</div>
  \`;

  initHoverScrubbers();
}

async function renderDirectors() {
  const directors = await API.getDirectors();
  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Auteurs & Directors (\${directors.length})</h2>
    </div>
    <div class="movies-grid">
      \${directors.map(d => \`
        <a href="#/movies?director=\${encodeURIComponent(d.director)}" class="movie-poster-card" style="padding: 1.5rem; text-align: center;">
          <h3 class="movie-title">\${d.director}</h3>
          <span style="color: var(--accent-gold); font-size: 0.85rem; font-weight: 700;">\${d.movie_count} Feature Films</span>
        </a>
      \`).join('')}
    </div>
  \`;
}

async function renderStudios() {
  const studios = await API.getStudios();
  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Studio Imprints (\${studios.length})</h2>
    </div>
    <div class="movies-grid">
      \${studios.map(s => \`
        <a href="#/movies?studio=\${encodeURIComponent(s.studio)}" class="movie-poster-card" style="padding: 1.5rem; text-align: center;">
          <h3 class="movie-title">\${s.studio}</h3>
          <span style="color: var(--accent-gold); font-size: 0.85rem; font-weight: 700;">\${s.movie_count} Feature Films</span>
        </a>
      \`).join('')}
    </div>
  \`;
}

async function renderFavorites() {
  if (state.watchlist.length === 0) {
    viewContainer.innerHTML = \`
      <div style="text-align: center; padding: 5rem 2rem;">
        <h2 style="font-family: var(--font-title); margin-bottom: 0.5rem;">Your Watchlist is Empty</h2>
        <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Save theatrical movies to your watchlist to stream them anytime.</p>
        <a href="#/movies" class="btn btn-primary">Browse Feature Films</a>
      </div>
    \`;
    return;
  }

  const all = await API.getMovies({ limit: 200 });
  const favs = all.movies.filter(m => state.watchlist.includes(m.id));

  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">My Watchlist (\${favs.length})</h2>
    </div>
    <div class="movies-grid">\${favs.map(m => renderMovieCard(m)).join('')}</div>
  \`;

  initHoverScrubbers();
}

// Components
function renderMovieCard(m) {
  const is4k = m.resolution && /4k|2160p/i.test(m.resolution);
  return \`
    <div class="movie-poster-card" data-slug="\${m.slug}" onclick="app.playMovie('\${m.slug}')">
      <div class="poster-wrapper">
        <img class="poster-img" src="\${m.poster_image || ''}" alt="\${m.title}" loading="lazy" data-default="\${m.poster_image || ''}">
        <div class="badge-gold">\${is4k ? '4K UHD' : '1080p'}</div>
        <button class="box-flip-btn-mini" onclick="event.stopPropagation(); app.openBoxArt('\${m.slug}')">3D Box</button>
        <div class="scrubber-track">
          <div class="scrubber-segment" data-idx="0"></div>
          <div class="scrubber-segment" data-idx="1"></div>
          <div class="scrubber-segment" data-idx="2"></div>
          <div class="scrubber-segment" data-idx="3"></div>
          <div class="scrubber-segment" data-idx="4"></div>
        </div>
      </div>
      <div class="movie-card-body">
        <div class="movie-genre-list">\${(m.genres || []).map(g => g.name).slice(0, 2).join(' • ') || 'FEATURE FILM'}</div>
        <h3 class="movie-title">\${m.title}</h3>
        <div class="movie-card-footer">
          <span>★ \${m.rating || 8.5}</span>
          <span>\${m.release_year || '2020'}</span>
        </div>
      </div>
    </div>
  \`;
}

// 5-Point Hover Scrubber Controller
function initHoverScrubbers() {
  document.querySelectorAll('.movie-poster-card').forEach(card => {
    const wrapper = card.querySelector('.poster-wrapper');
    const poster = card.querySelector('.poster-img');
    const segments = card.querySelectorAll('.scrubber-segment');
    const slug = card.dataset.slug;
    if (!wrapper || !poster || !slug) return;

    let activeZone = -1;

    wrapper.addEventListener('mousemove', (e) => {
      const rect = wrapper.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const zone = Math.max(0, Math.min(4, Math.floor((x / rect.width) * 5)));

      if (zone !== activeZone) {
        activeZone = zone;
        segments.forEach((seg, i) => seg.classList.toggle('active', i === zone));
        poster.src = \`/cache/thumbs/movies/\${slug}/scrub_\${zone}.webp\`;
      }
    });

    wrapper.addEventListener('mouseleave', () => {
      activeZone = -1;
      segments.forEach(seg => seg.classList.remove('active'));
      poster.src = poster.dataset.default || poster.src;
    });
  });
}

// VOD Progressive Player & Chapters
async function playMovie(slug, seekSeconds = 0) {
  const movie = await API.getMovieBySlug(slug);
  if (!movie) {
    showToast('Movie file not found on disk.');
    return;
  }

  state.currentMovie = movie;
  cinemaVideo.src = \`/video/\${movie.id}\`;
  cinemaTitle.textContent = movie.title;
  cinemaResBadge.textContent = movie.resolution || '1080p Full HD';
  cinemaYearBadge.textContent = movie.release_year ? \`• \${movie.release_year}\` : '';
  cinemaCredits.textContent = \`Directed by \${movie.director || 'Cinema Feature'} • \${movie.studio || 'Studio'}\`;

  chapterCountDisplay.textContent = (movie.scenes || []).length;
  renderChapterBar(movie.scenes || [], movie.duration || 6600);
  renderChapterDrawer(movie.scenes || []);

  cinemaFavBtn.textContent = state.watchlist.includes(movie.id) ? '★ Watchlisted' : '★ Add to Watchlist';
  cinemaFavBtn.onclick = () => {
    toggleWatchlist(movie.id);
    cinemaFavBtn.textContent = state.watchlist.includes(movie.id) ? '★ Watchlisted' : '★ Add to Watchlist';
  };

  cinemaModal.classList.remove('hidden');

  if (seekSeconds > 0) {
    cinemaVideo.addEventListener('loadedmetadata', () => {
      cinemaVideo.currentTime = seekSeconds;
    }, { once: true });
  }

  cinemaVideo.play().catch(() => {});
}

function renderChapterBar(scenes, totalDur) {
  chapterBar.innerHTML = '';
  if (scenes.length === 0) return;

  scenes.forEach(sc => {
    const seg = document.createElement('div');
    seg.className = 'chapter-segment';
    seg.title = \`\${sc.title} (\${Math.floor(sc.start_time / 60)}m)\`;
    seg.onclick = () => {
      cinemaVideo.currentTime = sc.start_time;
    };
    chapterBar.appendChild(seg);
  });
}

function renderChapterDrawer(scenes) {
  drawerScenesList.innerHTML = scenes.map(sc => \`
    <div class="scene-tile" onclick="cinemaVideo.currentTime = \${sc.start_time}">
      <div class="scene-tile-num">Chapter \${sc.scene_number}</div>
      <div class="scene-tile-title">\${sc.title}</div>
      <div class="scene-tile-time">\${Math.floor(sc.start_time / 60)}m - \${Math.floor(sc.end_time / 60)}m</div>
    </div>
  \`).join('');
}

function closePlayer() {
  cinemaVideo.pause();
  cinemaVideo.src = '';
  cinemaModal.classList.add('hidden');
  chapterDrawer.classList.add('hidden');
}

// 3D Box-Art Controller
async function openBoxArt(slug) {
  const movie = await API.getMovieBySlug(slug);
  if (!movie) return;

  boxArtTitle.textContent = movie.title;
  boxFrontImg.src = movie.poster_image || '';
  backBoxMovieTitle.textContent = movie.title;
  backBoxRating.textContent = \`★ \${movie.rating || 8.5}/10\`;
  backBoxRuntime.textContent = \`\${Math.floor((movie.duration || 6600) / 60)} min\`;
  backBoxStudio.textContent = movie.studio || 'Theatrical Feature';
  backBoxSynopsis.textContent = movie.synopsis || 'Feature film presentation.';
  backBoxCast.textContent = (movie.cast || []).map(p => p.name).join(', ') || 'Ensemble Cast';

  boxPlayNowBtn.onclick = () => {
    boxArtModal.classList.add('hidden');
    playMovie(movie.slug);
  };

  boxFlipper.classList.remove('flipped');
  document.querySelectorAll('.box-tab').forEach(b => b.classList.toggle('active', b.dataset.side === 'front'));
  boxArtModal.classList.remove('hidden');
}

function toggleWatchlist(id) {
  const idx = state.watchlist.indexOf(id);
  if (idx > -1) {
    state.watchlist.splice(idx, 1);
    showToast('Removed from Watchlist');
  } else {
    state.watchlist.push(id);
    showToast('Added to Watchlist ★');
  }
  localStorage.setItem('cv_watchlist', JSON.stringify(state.watchlist));
}

// Settings
async function openSettings() {
  try {
    const config = await API.getConfig();
    storagePathsList.innerHTML = (config.mediaPaths || []).map(p => \`
      <div class="path-item">
        <span>\${p.name} (\${p.path})</span>
        <span style="color: \${p.enabled ? '#f59e0b' : '#ef4444'}">\${p.enabled ? 'ACTIVE' : 'DISABLED'}</span>
      </div>
    \`).join('');
  } catch (err) {}
  settingsModal.classList.remove('hidden');
}

window.app = {
  playMovie,
  openBoxArt,
  toggleWatchlist
};

window.addEventListener('hashchange', renderRoute);
window.addEventListener('DOMContentLoaded', () => {
  renderRoute();

  // Search
  globalSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim();
    if (state.route === 'movies' || state.route === 'cast') renderRoute();
  });
  globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') window.location.hash = '#/movies';
  });

  // Modal close handlers
  closeCinemaBtn.addEventListener('click', closePlayer);
  cinemaModal.addEventListener('click', (e) => {
    if (e.target === cinemaModal) closePlayer();
  });

  toggleChaptersBtn.addEventListener('click', () => {
    chapterDrawer.classList.toggle('hidden');
  });
  closeDrawerBtn.addEventListener('click', () => {
    chapterDrawer.classList.add('hidden');
  });

  closeBoxArtBtn.addEventListener('click', () => boxArtModal.classList.add('hidden'));
  boxArtModal.addEventListener('click', (e) => {
    if (e.target === boxArtModal) boxArtModal.classList.add('hidden');
  });

  // 3D Box Flipper Tabs
  document.querySelectorAll('.box-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.box-tab').forEach(b => b.classList.remove('active'));
      tab.classList.add('active');
      const side = tab.dataset.side;
      if (side === 'back') boxFlipper.classList.add('flipped');
      else boxFlipper.classList.remove('flipped');
    });
  });

  openSettingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', () => settingsModal.classList.add('hidden'));
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) settingsModal.classList.add('hidden');
  });

  // Settings tabs
  document.querySelectorAll('.settings-tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.settings-tabs .tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });

  // Scan Triggers
  triggerScanBtn.addEventListener('click', async () => {
    showToast('Starting feature films scanner...');
    triggerScanBtn.disabled = true;
    const res = await API.triggerScan();
    triggerScanBtn.disabled = false;
    showToast(\`Scan completed: added \${res.totalAdded || 0} movies.\`);
    renderRoute();
  });

  recreateDbBtn.addEventListener('click', async () => {
    if (!confirm('Recreate clean database? All cached indexes will be refreshed from disk.')) return;
    showToast('Recreating database...');
    recreateDbBtn.disabled = true;
    const res = await API.recreateDatabase();
    recreateDbBtn.disabled = false;
    showToast('Clean database recreated successfully.');
    renderRoute();
  });
});
`);

console.log('[Scaffold] Step 4 complete. Theatrical client frontend created.');

