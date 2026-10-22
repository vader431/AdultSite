/**
 * WeLiveTogether Scaffolder — Step 4: Theatrical Client Frontend
 * Target: C:\Users\User\Desktop\WeLiveTogether (Port 3007)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/WeLiveTogether');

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
  <title>WE LIVE TOGETHER — Miami Reality Loft Archive</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/styles.css">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🌴</text></svg>">
</head>
<body class="theme-cyan-coral">
  <div id="app">
    <!-- Header -->
    <header class="vault-header">
      <div class="header-inner">
        <a href="#/" class="vault-brand">
          <span class="brand-crest">WLT</span>
          <div class="brand-text">
            <span class="brand-title">WE LIVE TOGETHER</span>
            <span class="brand-subtitle">MIAMI REALITY LOFT</span>
          </div>
        </a>

        <nav class="vault-nav">
          <a href="#/" class="nav-item active" data-route="home">Home</a>
          <a href="#/scenes" class="nav-item" data-route="scenes">Encounters</a>
          <a href="#/loft" class="nav-item" data-route="loft">Loft Floorplan</a>
          <a href="#/pairings" class="nav-item" data-route="pairings">Roommate Matrix</a>
          <a href="#/eras" class="nav-item" data-route="eras">Eras & Timeline</a>
          <a href="#/roommates" class="nav-item" data-route="roommates">Roommates</a>
          <a href="#/favorites" class="nav-item" data-route="favorites">★ Favorites</a>
        </nav>

        <div class="header-actions">
          <div class="search-box">
            <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="globalSearch" placeholder="Search roommates, rooms, dates..." autocomplete="off">
          </div>
          <button class="icon-btn" id="openSettingsBtn" title="Loft Settings">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </button>
        </div>
      </div>
    </header>

    <!-- Main Container -->
    <main id="mainContent" class="vault-main">
      <div id="viewContainer" class="view-container">
        <!-- Rendered dynamically -->
      </div>
    </main>

    <!-- Cinema Video Player Modal -->
    <div id="cinemaModal" class="modal-overlay hidden">
      <div class="modal-card cinema-card">
        <button class="modal-close" id="closeCinemaBtn">&times;</button>
        <div class="cinema-player-wrapper">
          <video id="cinemaVideo" controls preload="metadata"></video>
        </div>
        <div class="cinema-info">
          <div class="cinema-meta">
            <span class="badge-cyan" id="cinemaResBadge">1080p HD</span>
            <span class="cinema-room-tag" id="cinemaRoomBadge">Master Suite</span>
            <h2 id="cinemaTitle" class="cinema-title"></h2>
            <div id="cinemaRoommates" class="cinema-cast"></div>
          </div>
          <div class="cinema-controls-extra">
            <button id="cinemaFavBtn" class="btn btn-secondary">★ Favorite</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 4-Tab Settings Modal -->
    <div id="settingsModal" class="modal-overlay hidden">
      <div class="modal-card settings-card">
        <div class="settings-header">
          <div class="settings-title-group">
            <h3>We Live Together Vault Settings</h3>
            <p>Configure media directories, scan options, theme accents, and database maintenance.</p>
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
              <label>Configured Media Storage Directories</label>
              <div id="storagePathsList" class="paths-list"></div>
              <small class="form-help">Scans 1080p MP4 releases in D:\\WeLiveTogether.com and ./media.</small>
            </div>
            <div class="form-actions-split">
              <div>
                <button id="triggerScanBtn" class="btn btn-primary">Scan Media Folders Now</button>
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
              <label>Date Extraction</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingParseDates" checked>
                Auto-extract YYYY-MM-DD release dates from video filenames
              </label>
            </div>
            <div class="form-group">
              <label>Loft Floorplan Room Inference</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingLoftRooms" checked>
                Distribute and map encounters to Miami penthouse loft floorplan areas
              </label>
            </div>
          </div>

          <!-- Tab 3: Display Preferences -->
          <div class="tab-panel" id="tab-display">
            <div class="form-group">
              <label>Loft Atmosphere Theme</label>
              <select id="settingTheme" class="form-control">
                <option value="theme-cyan-coral" selected>Miami Sun Cyan & Coral Rose (Default)</option>
                <option value="theme-night-pool">Night Pool & Neon Turquoise</option>
                <option value="theme-sunset-gold">South Beach Sunset & Gold</option>
              </select>
            </div>
            <div class="form-group">
              <label>Interactive 5-Point Hover Scrubber</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingHoverScrubber" checked>
                Enable 5-point frame scrubbing when hovering over scene cards
              </label>
            </div>
          </div>

          <!-- Tab 4: AI Preferences -->
          <div class="tab-panel" id="tab-ai">
            <div class="form-group">
              <label>Roommate Chemistry Pairing Threshold</label>
              <input type="number" id="settingMinPairings" class="form-control" value="1" min="1" max="10">
              <small class="form-help">Minimum shared loft shoots to rank in Roommate Matrix.</small>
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
 * WE LIVE TOGETHER — Miami Reality Loft Design System
 */
:root {
  --bg-dark: #0c1017;
  --bg-surface: #131924;
  --bg-card: #18202e;
  --bg-card-hover: #222c3e;
  --border-color: #263346;

  --accent-cyan: #06b6d4;
  --accent-cyan-light: #22d3ee;
  --accent-coral: #f43f5e;
  --accent-gold: #fbbf24;

  --text-main: #f1f5f9;
  --text-muted: #94a3b8;
  --text-dim: #64748b;

  --shadow-cyan: 0 0 25px rgba(6, 182, 212, 0.25);
  --shadow-coral: 0 0 25px rgba(244, 63, 94, 0.25);
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-full: 9999px;

  --font-brand: 'Montserrat', system-ui, sans-serif;
  --font-ui: 'Outfit', system-ui, sans-serif;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family: var(--font-ui);
  line-height: 1.5;
  min-height: 100vh;
  overflow-x: hidden;
  background-image: radial-gradient(circle at 10% 10%, rgba(6, 182, 212, 0.08) 0%, transparent 45%),
                    radial-gradient(circle at 90% 90%, rgba(244, 63, 94, 0.07) 0%, transparent 45%);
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
  background: rgba(12, 16, 23, 0.88);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border-color);
  padding: 0.75rem 2rem;
}

.header-inner {
  max-width: 1600px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
}

.vault-brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.brand-crest {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  background: linear-gradient(135deg, var(--accent-cyan), var(--accent-coral));
  border-radius: var(--radius-md);
  font-family: var(--font-brand);
  font-weight: 900;
  font-size: 1.15rem;
  color: #fff;
  box-shadow: var(--shadow-cyan);
}

.brand-title {
  display: block;
  font-family: var(--font-brand);
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  background: linear-gradient(90deg, #fff, var(--accent-cyan-light));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.brand-subtitle {
  display: block;
  font-size: 0.65rem;
  letter-spacing: 0.25em;
  color: var(--accent-coral);
  text-transform: uppercase;
  font-weight: 700;
}

.vault-nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.nav-item {
  padding: 0.5rem 1rem;
  border-radius: var(--radius-full);
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--text-muted);
  transition: all 0.2s ease;
}

.nav-item:hover, .nav-item.active {
  color: #fff;
  background: rgba(6, 182, 212, 0.15);
  border: 1px solid rgba(6, 182, 212, 0.35);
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
  border-color: var(--accent-cyan);
  box-shadow: 0 0 12px rgba(6, 182, 212, 0.35);
  width: 300px;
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

.icon-btn:hover {
  color: #fff;
  border-color: var(--accent-cyan);
}

/* Main */
.vault-main {
  max-width: 1600px;
  margin: 0 auto;
  padding: 2rem;
}

/* Hero */
.loft-hero {
  position: relative;
  border-radius: var(--radius-lg);
  overflow: hidden;
  margin-bottom: 2.5rem;
  background: linear-gradient(180deg, rgba(19, 25, 36, 0.4) 0%, rgba(12, 16, 23, 0.95) 100%);
  background-size: cover;
  background-position: center;
  border: 1px solid var(--border-color);
  padding: 4rem 3rem;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 380px;
}

.hero-tagline {
  color: var(--accent-cyan);
  text-transform: uppercase;
  letter-spacing: 0.2em;
  font-size: 0.8rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
}

.hero-title {
  font-family: var(--font-brand);
  font-size: 2.75rem;
  font-weight: 900;
  line-height: 1.15;
  margin-bottom: 1rem;
  max-width: 850px;
  color: #fff;
}

.hero-meta {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  color: var(--text-muted);
  font-size: 0.95rem;
  margin-bottom: 1.5rem;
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
  padding: 0.65rem 1.4rem;
  border-radius: var(--radius-full);
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  border: none;
  transition: all 0.2s ease;
}

.btn-primary {
  background: linear-gradient(135deg, var(--accent-cyan), #0284c7);
  color: #fff;
  box-shadow: 0 4px 15px rgba(6, 182, 212, 0.4);
}

.btn-primary:hover {
  background: linear-gradient(135deg, var(--accent-cyan-light), var(--accent-cyan));
  transform: translateY(-1px);
}

.btn-secondary {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  color: var(--text-main);
}

.btn-secondary:hover {
  border-color: var(--accent-cyan);
  background: var(--bg-card);
}

.btn-danger {
  background: linear-gradient(135deg, #e11d48, #be123c);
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
  font-family: var(--font-brand);
  font-size: 1.7rem;
  font-weight: 800;
}

.section-link {
  color: var(--accent-cyan);
  font-size: 0.9rem;
  font-weight: 600;
}

.section-link:hover {
  text-decoration: underline;
}

/* Grid */
.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.5rem;
  margin-bottom: 3rem;
}

/* Scene Cards */
.scene-card {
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

.scene-card:hover {
  border-color: var(--accent-cyan);
  transform: translateY(-4px);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), var(--shadow-cyan);
}

.card-poster-wrapper {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #0f141d;
  overflow: hidden;
}

.card-poster {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
}

.scene-card:hover .card-poster {
  transform: scale(1.03);
}

/* Scrubber */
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

.scene-card:hover .scrubber-track {
  opacity: 1;
}

.scrubber-segment {
  flex: 1;
  height: 100%;
  margin: 0 1px;
  background: rgba(255, 255, 255, 0.3);
}

.scrubber-segment.active {
  background: var(--accent-coral);
  box-shadow: 0 0 6px var(--accent-coral);
}

.badge-cyan {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  background: rgba(12, 16, 23, 0.85);
  border: 1px solid var(--accent-cyan);
  color: var(--accent-cyan);
  padding: 0.2rem 0.5rem;
  border-radius: var(--radius-sm);
  font-size: 0.7rem;
  font-weight: 700;
  z-index: 4;
}

.badge-room {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
  background: rgba(12, 16, 23, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.15);
  padding: 0.2rem 0.5rem;
  border-radius: var(--radius-sm);
  font-size: 0.7rem;
  color: #fff;
  z-index: 4;
}

.card-content {
  padding: 1.25rem;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.card-room-tag {
  font-size: 0.75rem;
  color: var(--accent-cyan);
  font-weight: 700;
  text-transform: uppercase;
  margin-bottom: 0.25rem;
}

.card-title {
  font-family: var(--font-brand);
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.35;
  margin-bottom: 0.5rem;
  color: #fff;
}

.card-roommates {
  font-size: 0.85rem;
  color: var(--text-muted);
  margin-bottom: 0.75rem;
}

.card-footer {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 0.75rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 0.8rem;
  color: var(--text-dim);
}

/* Roommate Chemistry Cards */
.pairing-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  transition: all 0.25s ease;
}

.pairing-card:hover {
  border-color: var(--accent-coral);
  transform: translateY(-4px);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), var(--shadow-coral);
}

.avatar-circle {
  width: 70px;
  height: 70px;
  border-radius: var(--radius-full);
  border: 3px solid var(--bg-surface);
  background: #1c2738;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-brand);
  font-weight: 700;
  font-size: 1.4rem;
  color: var(--accent-cyan);
}

.avatar-circle:nth-child(2) {
  margin-left: -18px;
  border-color: var(--accent-coral);
}

.pairing-heart {
  position: absolute;
  bottom: -4px;
  background: var(--accent-coral);
  width: 26px;
  height: 26px;
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  color: #fff;
}

/* Loft Room Card */
.room-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1.75rem;
  transition: all 0.2s;
  cursor: pointer;
}

.room-card:hover {
  border-color: var(--accent-cyan);
  background: var(--bg-card);
  transform: translateY(-3px);
}

.room-icon {
  font-size: 2.2rem;
  margin-bottom: 0.75rem;
}

.room-title {
  font-family: var(--font-brand);
  font-size: 1.25rem;
  font-weight: 800;
  margin-bottom: 0.35rem;
}

.room-count {
  font-size: 0.85rem;
  color: var(--accent-cyan);
  font-weight: 700;
  margin-bottom: 0.5rem;
}

/* Modals */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(6, 9, 14, 0.9);
  backdrop-filter: blur(12px);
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
  box-shadow: 0 25px 60px rgba(0, 0, 0, 0.8);
  overflow: hidden;
}

.cinema-card {
  max-width: 1200px;
  background: #090d14;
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
  z-index: 10;
  transition: color 0.2s;
}

.modal-close:hover {
  color: #fff;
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

.cinema-info {
  padding: 1.5rem 2rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.cinema-title {
  font-family: var(--font-brand);
  font-size: 1.5rem;
  margin-top: 0.25rem;
}

.cinema-room-tag {
  color: var(--accent-cyan);
  font-weight: 700;
  font-size: 0.85rem;
  margin-left: 0.5rem;
}

/* Settings Modal */
.settings-card {
  max-width: 760px;
}

.settings-header {
  padding: 1.5rem 2rem;
  border-bottom: 1px solid var(--border-color);
}

.settings-title-group h3 {
  font-family: var(--font-brand);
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
  border-bottom-color: var(--accent-cyan);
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
  font-family: var(--font-ui);
  font-size: 0.9rem;
}

.form-control:focus {
  outline: none;
  border-color: var(--accent-cyan);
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
  color: var(--accent-cyan);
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
  border: 1px solid var(--accent-cyan);
  color: #fff;
  padding: 0.85rem 1.5rem;
  border-radius: var(--radius-md);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.8), var(--shadow-cyan);
  font-size: 0.9rem;
}

.toast.hidden {
  display: none;
}
`);

// 3. client/js/api.js
writeFile('client/js/api.js', `/**
 * WeLiveTogether API Client
 */
const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    return res.json();
  },

  async getScenes(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(\`/api/scenes?\${query}\`);
    return res.json();
  },

  async getSceneBySlug(slug) {
    const res = await fetch(\`/api/scenes/\${slug}\`);
    if (!res.ok) return null;
    return res.json();
  },

  async getRoommates(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(\`/api/roommates?\${query}\`);
    return res.json();
  },

  async getRoommateBySlug(slug) {
    const res = await fetch(\`/api/roommates/\${slug}\`);
    if (!res.ok) return null;
    return res.json();
  },

  async getPairings() {
    const res = await fetch('/api/pairings');
    return res.json();
  },

  async getRooms() {
    const res = await fetch('/api/rooms');
    return res.json();
  },

  async getEras() {
    const res = await fetch('/api/eras');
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
 * WeLiveTogether Application & Loft Router
 */

const state = {
  route: 'home',
  currentSlug: null,
  searchQuery: '',
  favorites: JSON.parse(localStorage.getItem('wlt_favs') || '[]')
};

// DOM References
const viewContainer = document.getElementById('viewContainer');
const globalSearch = document.getElementById('globalSearch');
const cinemaModal = document.getElementById('cinemaModal');
const cinemaVideo = document.getElementById('cinemaVideo');
const cinemaTitle = document.getElementById('cinemaTitle');
const cinemaRoommates = document.getElementById('cinemaRoommates');
const cinemaResBadge = document.getElementById('cinemaResBadge');
const cinemaRoomBadge = document.getElementById('cinemaRoomBadge');
const cinemaFavBtn = document.getElementById('cinemaFavBtn');
const closeCinemaBtn = document.getElementById('closeCinemaBtn');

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
  if (parts[0] === 'scenes') return { route: 'scenes', param: parts[1] || null };
  if (parts[0] === 'loft') return { route: 'loft', param: parts[1] || null };
  if (parts[0] === 'pairings') return { route: 'pairings', param: null };
  if (parts[0] === 'eras') return { route: 'eras', param: parts[1] || null };
  if (parts[0] === 'roommates') return { route: 'roommates', param: parts[1] || null };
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
  else if (route === 'scenes') {
    if (param) await renderSceneDetail(param);
    else await renderScenesList();
  } else if (route === 'loft') await renderLoft();
  else if (route === 'pairings') await renderPairings();
  else if (route === 'eras') await renderEras();
  else if (route === 'roommates') {
    if (param) await renderRoommateDetail(param);
    else await renderRoommatesList();
  } else if (route === 'favorites') await renderFavorites();
}

// Views
async function renderHome() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading Miami Penthouse Loft...</div>';
  const [scenesData, pairings, rooms] = await Promise.all([
    API.getScenes({ limit: 12 }),
    API.getPairings(),
    API.getRooms()
  ]);

  const featured = scenesData.scenes[0] || null;
  let heroHtml = '';
  if (featured) {
    heroHtml = \`
      <div class="loft-hero" style="background-image: linear-gradient(180deg, rgba(19, 25, 36, 0.4) 0%, rgba(12, 16, 23, 0.95) 100%), url('\${featured.cover_image || ''}')">
        <div class="hero-tagline">🌴 FEATURED LOFT ENCOUNTER • \${featured.room_location}</div>
        <h1 class="hero-title">\${featured.title}</h1>
        <div class="hero-meta">
          <span>Released: \${featured.release_date}</span>
          <span>•</span>
          <span>\${featured.era}</span>
          <span>•</span>
          <span>★ \${featured.rating} / 10</span>
        </div>
        <div class="hero-actions">
          <button class="btn btn-primary" onclick="app.playScene('\${featured.slug}')">▶ Watch Encounter</button>
          <a href="#/scenes/\${featured.slug}" class="btn btn-secondary">Encounter Details</a>
        </div>
      </div>
    \`;
  }

  const scenesHtml = scenesData.scenes.map(s => renderSceneCard(s)).join('');
  const pairingsHtml = pairings.slice(0, 4).map(p => renderPairingCard(p)).join('');
  const roomsHtml = rooms.map(r => renderRoomCard(r)).join('');

  viewContainer.innerHTML = \`
    \${heroHtml}

    <div class="section-header">
      <h2 class="section-title">Latest Loft Encounters</h2>
      <a href="#/scenes" class="section-link">View All Encounters &rarr;</a>
    </div>
    <div class="cards-grid">\${scenesHtml}</div>

    <div class="section-header">
      <h2 class="section-title">Loft Floorplan Explorer</h2>
      <a href="#/loft" class="section-link">All Rooms &rarr;</a>
    </div>
    <div class="cards-grid">\${roomsHtml}</div>

    <div class="section-header">
      <h2 class="section-title">Top Roommate Chemistry Pairings</h2>
      <a href="#/pairings" class="section-link">Full Matrix &rarr;</a>
    </div>
    <div class="cards-grid">\${pairingsHtml}</div>
  \`;

  initHoverScrubbers();
}

async function renderScenesList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading encounters...</div>';
  const data = await API.getScenes({ search: state.searchQuery, limit: 100 });

  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Loft Encounters (\${data.total})</h2>
    </div>
    <div class="cards-grid">\${data.scenes.map(s => renderSceneCard(s)).join('')}</div>
  \`;

  initHoverScrubbers();
}

async function renderSceneDetail(slug) {
  const scene = await API.getSceneBySlug(slug);
  if (!scene) {
    viewContainer.innerHTML = '<p>Scene not found.</p>';
    return;
  }

  viewContainer.innerHTML = \`
    <div class="loft-hero" style="background-image: linear-gradient(180deg, rgba(19, 25, 36, 0.4) 0%, rgba(12, 16, 23, 0.95) 100%), url('\${scene.cover_image || ''}')">
      <div class="hero-tagline">\${scene.room_location} • \${scene.era}</div>
      <h1 class="hero-title">\${scene.title}</h1>
      <div class="hero-meta">
        <span>\${scene.release_date}</span>
        <span>•</span>
        <span>\${scene.resolution}</span>
        <span>•</span>
        <span>★ \${scene.rating} / 10</span>
      </div>
      <div class="hero-actions">
        <button class="btn btn-primary" onclick="app.playScene('\${scene.slug}')">▶ Stream Video</button>
        <button class="btn btn-secondary" onclick="app.toggleFavorite('\${scene.id}')">★ \${state.favorites.includes(scene.id) ? 'Favorited' : 'Add to Favorites'}</button>
      </div>
    </div>

    <div style="margin-top: 2rem;">
      <h3 style="font-family: var(--font-brand); margin-bottom: 0.75rem;">Roommates in this Shoot</h3>
      <div style="display: flex; gap: 1rem; margin-bottom: 2rem;">
        \${(scene.roommates || []).map(r => \`
          <a href="#/roommates/\${r.slug}" style="display: flex; align-items: center; gap: 0.75rem; background: var(--bg-surface); padding: 0.5rem 1rem; border-radius: var(--radius-full); border: 1px solid var(--border-color);">
            <span style="font-weight: 700;">\${r.name}</span>
          </a>
        \`).join('')}
      </div>

      <h3 style="font-family: var(--font-brand); margin-bottom: 0.5rem;">Loft Storyline</h3>
      <p style="color: var(--text-muted); max-width: 800px; line-height: 1.6;">\${scene.description || 'Miami penthouse encounter.'}</p>
    </div>
  \`;
}

async function renderLoft() {
  const rooms = await API.getRooms();
  viewContainer.innerHTML = \`
    <div class="section-header">
      <div>
        <h2 class="section-title">Miami Penthouse Loft Floorplan</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Browse reality encounters by their shoot locations in the luxury penthouse.</p>
      </div>
    </div>
    <div class="cards-grid">\${rooms.map(r => renderRoomCard(r)).join('')}</div>
  \`;
}

async function renderPairings() {
  const pairings = await API.getPairings();
  viewContainer.innerHTML = \`
    <div class="section-header">
      <div>
        <h2 class="section-title">Roommate Chemistry Matrix</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Duo roommate connections ranked by mutual encounters and chemistry ratings.</p>
      </div>
    </div>
    <div class="cards-grid">\${pairings.map(p => renderPairingCard(p)).join('')}</div>
  \`;
}

async function renderEras() {
  const eras = await API.getEras();
  viewContainer.innerHTML = \`
    <div class="section-header">
      <div>
        <h2 class="section-title">Timeline & Era Archive</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Chronological milestones of We Live Together across a decade of 1080p reality media.</p>
      </div>
    </div>
    <div class="cards-grid">
      \${eras.map(e => \`
        <a href="#/scenes?era=\${encodeURIComponent(e.era)}" class="room-card">
          <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">📅</div>
          <h3 class="room-title">\${e.era}</h3>
          <span class="room-count">\${e.scene_count} Full Encounters</span>
        </a>
      \`).join('')}
    </div>
  \`;
}

async function renderRoommatesList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading roommates...</div>';
  const data = await API.getRoommates({ search: state.searchQuery, limit: 100 });

  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Penthouse Roommates (\${data.total})</h2>
    </div>
    <div class="cards-grid">
      \${data.roommates.map(r => \`
        <a href="#/roommates/\${r.slug}" class="scene-card" style="text-align: center; padding: 2rem 1.5rem;">
          <div class="avatar-circle" style="width: 90px; height: 90px; margin: 0 auto 1rem auto; font-size: 1.8rem;">
            \${r.name.charAt(0)}
          </div>
          <h3 class="card-title" style="margin-bottom: 0.25rem;">\${r.name}</h3>
          <span style="color: var(--accent-cyan); font-size: 0.85rem; font-weight: 700;">\${r.scene_count || 1} Encounters</span>
        </a>
      \`).join('')}
    </div>
  \`;
}

async function renderRoommateDetail(slug) {
  const roommate = await API.getRoommateBySlug(slug);
  if (!roommate) {
    viewContainer.innerHTML = '<p>Roommate not found.</p>';
    return;
  }

  viewContainer.innerHTML = \`
    <div class="loft-hero" style="min-height: 260px;">
      <div class="hero-tagline">RESIDENT ROOMMATE PROFILE</div>
      <h1 class="hero-title">\${roommate.name}</h1>
      <div class="hero-meta">
        <span>\${roommate.scenes.length} Encounters</span>
        <span>•</span>
        <span>Rating: ★ \${roommate.rating || 9.5}</span>
      </div>
    </div>
    <div class="section-header" style="margin-top: 2rem;">
      <h2 class="section-title">Loft Shoots</h2>
    </div>
    <div class="cards-grid">\${roommate.scenes.map(s => renderSceneCard(s)).join('')}</div>
  \`;

  initHoverScrubbers();
}

async function renderFavorites() {
  if (state.favorites.length === 0) {
    viewContainer.innerHTML = \`
      <div style="text-align: center; padding: 5rem 2rem;">
        <h2 style="font-family: var(--font-brand); margin-bottom: 0.5rem;">No Favorites Saved</h2>
        <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Save your favorite reality encounters to easily stream them later.</p>
        <a href="#/scenes" class="btn btn-primary">Browse Encounters</a>
      </div>
    \`;
    return;
  }

  const all = await API.getScenes({ limit: 200 });
  const favs = all.scenes.filter(s => state.favorites.includes(s.id));

  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">My Favorite Encounters (\${favs.length})</h2>
    </div>
    <div class="cards-grid">\${favs.map(s => renderSceneCard(s)).join('')}</div>
  \`;

  initHoverScrubbers();
}

// Components
function renderSceneCard(s) {
  return \`
    <div class="scene-card" data-slug="\${s.slug}" onclick="app.playScene('\${s.slug}')">
      <div class="card-poster-wrapper">
        <img class="card-poster" src="\${s.cover_image || ''}" alt="\${s.title}" loading="lazy" data-default="\${s.cover_image || ''}">
        <div class="badge-cyan">1080p HD</div>
        <div class="badge-room">\${s.room_location}</div>
        <div class="scrubber-track">
          <div class="scrubber-segment" data-idx="0"></div>
          <div class="scrubber-segment" data-idx="1"></div>
          <div class="scrubber-segment" data-idx="2"></div>
          <div class="scrubber-segment" data-idx="3"></div>
          <div class="scrubber-segment" data-idx="4"></div>
        </div>
      </div>
      <div class="card-content">
        <div class="card-room-tag">\${s.room_location}</div>
        <h3 class="card-title">\${s.title}</h3>
        <div class="card-roommates">\${(s.roommates || []).map(r => r.name).join(' & ') || 'Roommates Encounter'}</div>
        <div class="card-footer">
          <span>★ \${s.rating || 9.5}</span>
          <span>\${s.release_date}</span>
        </div>
      </div>
    </div>
  \`;
}

function renderPairingCard(p) {
  return \`
    <a href="#/scenes?search=\${encodeURIComponent(p.model_a_name + ' ' + p.model_b_name)}" class="pairing-card">
      <div style="display: flex; align-items: center; justify-content: center; margin-bottom: 1rem; position: relative;">
        <div class="avatar-circle">\${p.model_a_name.charAt(0)}</div>
        <div class="avatar-circle">\${p.model_b_name.charAt(0)}</div>
        <div class="pairing-heart">♥</div>
      </div>
      <div style="font-family: var(--font-brand); font-weight: 800; margin-bottom: 0.25rem;">\${p.model_a_name} & \${p.model_b_name}</div>
      <div style="font-size: 0.85rem; color: var(--accent-cyan); font-weight: 700;">\${p.shared_count} Co-Star \${p.shared_count === 1 ? 'Shoot' : 'Shoots'}</div>
    </a>
  \`;
}

function renderRoomCard(r) {
  return \`
    <a href="#/scenes?room=\${encodeURIComponent(r.name)}" class="room-card">
      <div class="room-icon">\${r.icon || '🚪'}</div>
      <h3 class="room-title">\${r.name}</h3>
      <div class="room-count">\${r.scene_count || 0} Shoots</div>
      <p style="font-size: 0.85rem; color: var(--text-muted);">\${r.description || 'Loft floorplan room.'}</p>
    </a>
  \`;
}

// 5-Point Hover Scrubber Controller
function initHoverScrubbers() {
  document.querySelectorAll('.scene-card').forEach(card => {
    const wrapper = card.querySelector('.card-poster-wrapper');
    const poster = card.querySelector('.card-poster');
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
        poster.src = \`/cache/thumbs/scenes/\${slug}/scrub_\${zone}.webp\`;
      }
    });

    wrapper.addEventListener('mouseleave', () => {
      activeZone = -1;
      segments.forEach(seg => seg.classList.remove('active'));
      poster.src = poster.dataset.default || poster.src;
    });
  });
}

// Player
async function playScene(slug) {
  const scene = await API.getSceneBySlug(slug);
  if (!scene) return;

  cinemaVideo.src = \`/video/\${scene.id}\`;
  cinemaTitle.textContent = scene.title;
  cinemaRoomBadge.textContent = scene.room_location;
  cinemaResBadge.textContent = scene.resolution || '1080p HD';
  cinemaRoommates.textContent = (scene.roommates || []).map(r => r.name).join(' & ');

  cinemaFavBtn.textContent = state.favorites.includes(scene.id) ? '★ Favorited' : '★ Add Favorite';
  cinemaFavBtn.onclick = () => {
    toggleFavorite(scene.id);
    cinemaFavBtn.textContent = state.favorites.includes(scene.id) ? '★ Favorited' : '★ Add Favorite';
  };

  cinemaModal.classList.remove('hidden');
  cinemaVideo.play().catch(() => {});
}

function closePlayer() {
  cinemaVideo.pause();
  cinemaVideo.src = '';
  cinemaModal.classList.add('hidden');
}

function toggleFavorite(id) {
  const idx = state.favorites.indexOf(id);
  if (idx > -1) {
    state.favorites.splice(idx, 1);
    showToast('Removed from favorites');
  } else {
    state.favorites.push(id);
    showToast('Added to favorites ♥');
  }
  localStorage.setItem('wlt_favs', JSON.stringify(state.favorites));
}

// Settings
async function openSettings() {
  try {
    const config = await API.getConfig();
    storagePathsList.innerHTML = (config.mediaPaths || []).map(p => \`
      <div class="path-item">
        <span>\${p.name} (\${p.path})</span>
        <span style="color: \${p.enabled ? '#06b6d4' : '#ef4444'}">\${p.enabled ? 'ACTIVE' : 'DISABLED'}</span>
      </div>
    \`).join('');
  } catch (err) {}
  settingsModal.classList.remove('hidden');
}

window.app = {
  playScene,
  toggleFavorite
};

window.addEventListener('hashchange', renderRoute);
window.addEventListener('DOMContentLoaded', () => {
  renderRoute();

  globalSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim();
    if (state.route === 'scenes' || state.route === 'roommates') renderRoute();
  });
  globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') window.location.hash = '#/scenes';
  });

  closeCinemaBtn.addEventListener('click', closePlayer);
  cinemaModal.addEventListener('click', (e) => {
    if (e.target === cinemaModal) closePlayer();
  });

  openSettingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', () => settingsModal.classList.add('hidden'));
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) settingsModal.classList.add('hidden');
  });

  document.querySelectorAll('.settings-tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.settings-tabs .tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });

  triggerScanBtn.addEventListener('click', async () => {
    showToast('Starting media scanner in background...');
    triggerScanBtn.disabled = true;
    const res = await API.triggerScan();
    triggerScanBtn.disabled = false;
    showToast(\`Scan completed: added \${res.totalAdded || 0} encounters.\`);
    renderRoute();
  });

  recreateDbBtn.addEventListener('click', async () => {
    if (!confirm('Recreate clean database? All cached indexes will be refreshed from disk.')) return;
    showToast('Recreating database...');
    recreateDbBtn.disabled = true;
    const res = await API.recreateDatabase();
    recreateDbBtn.disabled = false;
    showToast('Database wiped and re-indexed successfully.');
    renderRoute();
  });
});
`);

console.log('[Scaffold] Step 4 complete. Client frontend created.');

