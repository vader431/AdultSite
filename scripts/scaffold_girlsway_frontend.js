/**
 * Scaffold Frontend for Girlsway (Port 3005)
 * Creates client/index.html, client/css/styles.css, client/js/api.js, and client/js/app.js
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/Girlsway');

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
  <title>GIRLSWAY — Narrative Romance & Cinema Vault</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,700;1,400&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/styles.css">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>💋</text></svg>">
</head>
<body class="theme-mauve">
  <div id="app">
    <!-- Navigation Header -->
    <header class="vault-header">
      <div class="header-inner">
        <a href="#/" class="vault-brand">
          <span class="brand-crest">G</span>
          <div class="brand-text">
            <span class="brand-title">GIRLSWAY</span>
            <span class="brand-subtitle">CINEMA VAULT</span>
          </div>
        </a>

        <nav class="vault-nav">
          <a href="#/" class="nav-item active" data-route="home">Home</a>
          <a href="#/sets" class="nav-item" data-route="sets">Releases</a>
          <a href="#/pairings" class="nav-item" data-route="pairings">Chemistry Matrix</a>
          <a href="#/series" class="nav-item" data-route="series">Series & Arcs</a>
          <a href="#/models" class="nav-item" data-route="models">Starlets</a>
          <a href="#/favorites" class="nav-item" data-route="favorites">★ Favorites</a>
        </nav>

        <div class="header-actions">
          <div class="search-box">
            <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="globalSearch" placeholder="Search stars, films, stories..." autocomplete="off">
          </div>
          <button class="icon-btn" id="openSettingsBtn" title="Vault Settings">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </button>
        </div>
      </div>
    </header>

    <!-- Main Content Area -->
    <main id="mainContent" class="vault-main">
      <div id="viewContainer" class="view-container">
        <!-- Rendered dynamically by app.js router -->
      </div>
    </main>

    <!-- Cinema Video Player & Binge Mode Modal -->
    <div id="cinemaModal" class="modal-overlay hidden">
      <div class="modal-card cinema-card">
        <button class="modal-close" id="closeCinemaBtn">&times;</button>
        <div class="cinema-player-wrapper">
          <video id="cinemaVideo" controls preload="metadata"></video>
        </div>
        <div class="cinema-info">
          <div class="cinema-meta">
            <span class="cinema-badge" id="cinemaResBadge">4K UHD</span>
            <span class="cinema-series" id="cinemaSeriesBadge"></span>
            <h2 id="cinemaTitle" class="cinema-title"></h2>
            <div id="cinemaCast" class="cinema-cast"></div>
          </div>
          <div class="cinema-controls-extra">
            <button id="cinemaFavBtn" class="btn btn-secondary">★ Favorite</button>
            <button id="cinemaNextEpisodeBtn" class="btn btn-primary hidden">Next Episode &rarr;</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 4-Tab Settings Modal -->
    <div id="settingsModal" class="modal-overlay hidden">
      <div class="modal-card settings-card">
        <div class="settings-header">
          <div class="settings-title-group">
            <h3>Vault Configuration & System Settings</h3>
            <p>Customize storage paths, scanner rules, aesthetics, and chemistry metrics.</p>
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
              <label>Configured Media Root Paths</label>
              <div id="storagePathsList" class="paths-list"></div>
              <small class="form-help">Scans 4K/1080p MP4 files in GirlsWay & Sweetheart Video collections.</small>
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
              <label>Default Studio Auteur / Director</label>
              <input type="text" id="settingDirector" class="form-control" value="Bree Mills">
              <small class="form-help">Default director attribution assigned to cinematic romance stories.</small>
            </div>
            <div class="form-group">
              <label>Release Date Extraction</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingParseDates" checked>
                Auto-extract YYYY.MM.DD or DD.MM.YYYY dates from release filenames
              </label>
            </div>
            <div class="form-group">
              <label>Resolution Tagging</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingTag4k" checked>
                Auto-tag 2160p / 4K Ultra HD badges
              </label>
            </div>
          </div>

          <!-- Tab 3: Display Preferences -->
          <div class="tab-panel" id="tab-display">
            <div class="form-group">
              <label>Accent Atmosphere</label>
              <select id="settingTheme" class="form-control">
                <option value="theme-mauve">Twilight Mauve & Velvet Rose (Default)</option>
                <option value="theme-midnight">Midnight Violet & Amethyst</option>
                <option value="theme-noir">Pure Cinema Noir & Champagne</option>
              </select>
            </div>
            <div class="form-group">
              <label>Interactive 5-Point Hover Scrubber</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingHoverScrubber" checked>
                Enable 5-point frame scrubbing when hovering over movie posters
              </label>
            </div>
            <div class="form-group">
              <label>Card Grid Density</label>
              <select id="settingGridDensity" class="form-control">
                <option value="compact">Compact (Dense Grid)</option>
                <option value="comfortable" selected>Comfortable (Cinema Posters)</option>
                <option value="spacious">Spacious (Cinematographic)</option>
              </select>
            </div>
          </div>

          <!-- Tab 4: AI Preferences -->
          <div class="tab-panel" id="tab-ai">
            <div class="form-group">
              <label>Duo Chemistry Matrix Minimum Co-Stars</label>
              <input type="number" id="settingMinPairings" class="form-control" value="1" min="1" max="10">
              <small class="form-help">Minimum number of scenes shared together to rank in Chemistry Matrix.</small>
            </div>
            <div class="form-group">
              <label>Story Arc & Performer Suggestions</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingAiSuggestions" checked>
                Suggest next romantic scene based on shared performers and director arcs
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
 * GIRLSWAY VAULT — Twilight Mauve & Velvet Romance Design System
 */
:root {
  --bg-dark: #0a0812;
  --bg-surface: #130f24;
  --bg-card: #18132d;
  --bg-card-hover: #221a3e;
  --border-color: #2b2246;
  --border-light: #3f3165;
  
  --accent-mauve: #9333ea;
  --accent-lavender: #c084fc;
  --accent-rose: #fb7185;
  --accent-gold: #f59e0b;
  
  --text-main: #f3e8ff;
  --text-muted: #9ca3af;
  --text-dim: #6b7280;
  
  --shadow-glow: 0 0 25px rgba(147, 51, 234, 0.25);
  --shadow-rose: 0 0 25px rgba(251, 113, 133, 0.25);
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-full: 9999px;
  
  --font-editorial: 'Playfair Display', Georgia, serif;
  --font-sans: 'Outfit', system-ui, -apple-system, sans-serif;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family: var(--font-sans);
  line-height: 1.5;
  min-height: 100vh;
  overflow-x: hidden;
  background-image: radial-gradient(circle at 15% 10%, rgba(147, 51, 234, 0.08) 0%, transparent 40%),
                    radial-gradient(circle at 85% 85%, rgba(251, 113, 133, 0.06) 0%, transparent 50%);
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
  background: rgba(10, 8, 18, 0.85);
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
  width: 40px;
  height: 40px;
  background: linear-gradient(135deg, var(--accent-mauve), var(--accent-rose));
  border-radius: var(--radius-md);
  font-family: var(--font-editorial);
  font-weight: 700;
  font-size: 1.3rem;
  color: #fff;
  box-shadow: var(--shadow-glow);
}

.brand-title {
  display: block;
  font-family: var(--font-editorial);
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: 0.15em;
  background: linear-gradient(90deg, #fff, var(--accent-lavender));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.brand-subtitle {
  display: block;
  font-size: 0.65rem;
  letter-spacing: 0.25em;
  color: var(--accent-rose);
  text-transform: uppercase;
}

.vault-nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.nav-item {
  padding: 0.5rem 1rem;
  border-radius: var(--radius-full);
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--text-muted);
  transition: all 0.2s ease;
}

.nav-item:hover, .nav-item.active {
  color: #fff;
  background: rgba(147, 51, 234, 0.15);
  border: 1px solid rgba(147, 51, 234, 0.3);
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
  border-color: var(--accent-mauve);
  box-shadow: 0 0 12px rgba(147, 51, 234, 0.3);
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

.icon-btn svg {
  width: 18px;
  height: 18px;
}

.icon-btn:hover {
  color: #fff;
  border-color: var(--accent-mauve);
  transform: rotate(20deg);
}

/* Main Container */
.vault-main {
  max-width: 1600px;
  margin: 0 auto;
  padding: 2rem;
}

/* Hero Section */
.hero-banner {
  position: relative;
  border-radius: var(--radius-lg);
  overflow: hidden;
  margin-bottom: 2.5rem;
  background: linear-gradient(180deg, rgba(24, 19, 45, 0.4) 0%, rgba(10, 8, 18, 0.95) 100%),
              url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect fill="%23130f24" width="100" height="100"/></svg>');
  background-size: cover;
  background-position: center;
  border: 1px solid var(--border-color);
  padding: 4rem 3rem;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 360px;
}

.hero-tagline {
  color: var(--accent-rose);
  text-transform: uppercase;
  letter-spacing: 0.2em;
  font-size: 0.8rem;
  font-weight: 600;
  margin-bottom: 0.5rem;
}

.hero-title {
  font-family: var(--font-editorial);
  font-size: 3rem;
  font-weight: 700;
  max-width: 800px;
  line-height: 1.15;
  margin-bottom: 1rem;
  background: linear-gradient(90deg, #fff, #f3e8ff, var(--accent-lavender));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.hero-meta {
  display: flex;
  align-items: center;
  gap: 1.5rem;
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
  font-weight: 600;
  cursor: pointer;
  border: none;
  transition: all 0.2s ease;
}

.btn-primary {
  background: linear-gradient(135deg, var(--accent-mauve), #7e22ce);
  color: #fff;
  box-shadow: 0 4px 15px rgba(147, 51, 234, 0.4);
}

.btn-primary:hover {
  background: linear-gradient(135deg, #a855f7, var(--accent-mauve));
  box-shadow: 0 6px 20px rgba(147, 51, 234, 0.6);
  transform: translateY(-1px);
}

.btn-secondary {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  color: var(--text-main);
}

.btn-secondary:hover {
  background: var(--bg-card);
  border-color: var(--accent-mauve);
}

.btn-danger {
  background: linear-gradient(135deg, #e11d48, #be123c);
  color: #fff;
}

.btn-danger:hover {
  background: #f43f5e;
}

/* Section Header */
.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 1.5rem;
}

.section-title {
  font-family: var(--font-editorial);
  font-size: 1.75rem;
  font-weight: 700;
}

.section-link {
  color: var(--accent-lavender);
  font-size: 0.9rem;
  font-weight: 500;
}

.section-link:hover {
  text-decoration: underline;
}

/* Grids */
.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.5rem;
  margin-bottom: 3rem;
}

/* Media Card with 5-Point Hover Scrubber */
.media-card {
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

.media-card:hover {
  border-color: var(--accent-mauve);
  transform: translateY(-4px);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), var(--shadow-glow);
}

.card-poster-wrapper {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #110e1e;
  overflow: hidden;
}

.card-poster {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: opacity 0.15s ease, transform 0.3s ease;
}

.media-card:hover .card-poster {
  transform: scale(1.02);
}

/* 5-point scrubber indicator segments */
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

.media-card:hover .scrubber-track {
  opacity: 1;
}

.scrubber-segment {
  flex: 1;
  height: 100%;
  margin: 0 1px;
  background: rgba(255, 255, 255, 0.3);
  transition: background 0.1s;
}

.scrubber-segment.active {
  background: var(--accent-rose);
  box-shadow: 0 0 6px var(--accent-rose);
}

.badge-res {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  background: rgba(10, 8, 18, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(8px);
  padding: 0.2rem 0.5rem;
  border-radius: var(--radius-sm);
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--accent-lavender);
  z-index: 4;
}

.badge-res.badge-4k {
  border-color: var(--accent-rose);
  color: #fff;
  background: linear-gradient(135deg, rgba(251, 113, 133, 0.85), rgba(147, 51, 234, 0.85));
}

.card-content {
  padding: 1.25rem;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.card-series-tag {
  font-size: 0.75rem;
  color: var(--accent-rose);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-bottom: 0.25rem;
}

.card-title {
  font-family: var(--font-editorial);
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1.3;
  margin-bottom: 0.5rem;
  color: #fff;
}

.card-performers {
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

/* Chemistry Matrix Cards */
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
  position: relative;
}

.pairing-card:hover {
  border-color: var(--accent-rose);
  transform: translateY(-4px);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), var(--shadow-rose);
}

.pairing-avatars {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1rem;
  position: relative;
}

.avatar-circle {
  width: 72px;
  height: 72px;
  border-radius: var(--radius-full);
  border: 3px solid var(--bg-surface);
  background: #251b3e;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-editorial);
  font-weight: 700;
  font-size: 1.4rem;
  color: var(--accent-lavender);
}

.avatar-circle:nth-child(2) {
  margin-left: -20px;
  border-color: var(--accent-rose);
}

.avatar-circle img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pairing-heart {
  position: absolute;
  bottom: -4px;
  background: var(--accent-rose);
  width: 26px;
  height: 26px;
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  color: #fff;
  box-shadow: 0 0 10px rgba(251, 113, 133, 0.8);
}

.pairing-names {
  font-family: var(--font-editorial);
  font-size: 1.15rem;
  font-weight: 700;
  margin-bottom: 0.25rem;
}

.pairing-scenes-count {
  font-size: 0.85rem;
  color: var(--accent-lavender);
  font-weight: 600;
  margin-bottom: 0.75rem;
}

.chemistry-meter {
  width: 100%;
  height: 6px;
  background: var(--border-color);
  border-radius: var(--radius-full);
  overflow: hidden;
  margin-bottom: 1rem;
}

.chemistry-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--accent-mauve), var(--accent-rose));
  border-radius: var(--radius-full);
}

/* Episodic Series Card */
.series-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  overflow: hidden;
  transition: all 0.25s ease;
  display: flex;
  flex-direction: column;
}

.series-card:hover {
  border-color: var(--accent-mauve);
  transform: translateY(-4px);
  box-shadow: var(--shadow-glow);
}

.series-cover {
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #19142f;
  object-fit: cover;
}

.series-body {
  padding: 1.25rem;
  flex: 1;
}

.series-title {
  font-family: var(--font-editorial);
  font-size: 1.25rem;
  font-weight: 700;
  margin-bottom: 0.25rem;
}

.series-meta {
  font-size: 0.85rem;
  color: var(--accent-rose);
  font-weight: 600;
  margin-bottom: 0.75rem;
}

/* Modals */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(5, 4, 10, 0.88);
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
  background: #0d0a18;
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
  font-family: var(--font-editorial);
  font-size: 1.6rem;
  margin-top: 0.25rem;
  margin-bottom: 0.25rem;
}

.cinema-badge {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.2rem 0.6rem;
  border-radius: var(--radius-sm);
  background: var(--accent-rose);
  color: #fff;
}

.cinema-series {
  font-size: 0.85rem;
  color: var(--accent-lavender);
  font-weight: 600;
  margin-left: 0.5rem;
}

/* Settings Modal */
.settings-card {
  max-width: 760px;
  display: flex;
  flex-direction: column;
}

.settings-header {
  padding: 1.5rem 2rem;
  border-bottom: 1px solid var(--border-color);
}

.settings-title-group h3 {
  font-family: var(--font-editorial);
  font-size: 1.4rem;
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

.tab-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.02);
}

.tab-btn.active {
  color: #fff;
  border-bottom-color: var(--accent-mauve);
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
  font-family: var(--font-sans);
  font-size: 0.9rem;
}

.form-control:focus {
  outline: none;
  border-color: var(--accent-mauve);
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
  color: var(--accent-lavender);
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
  border: 1px solid var(--accent-mauve);
  color: #fff;
  padding: 0.85rem 1.5rem;
  border-radius: var(--radius-md);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.8), var(--shadow-glow);
  font-size: 0.9rem;
  animation: slideUp 0.3s ease;
}

.toast.hidden {
  display: none;
}

@keyframes slideUp {
  from { transform: translateY(20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
`);

// 3. client/js/api.js
writeFile('client/js/api.js', `/**
 * Girlsway API Client
 */
const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    return res.json();
  },

  async getSets(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(\`/api/sets?\${query}\`);
    return res.json();
  },

  async getSetBySlug(slug) {
    const res = await fetch(\`/api/sets/\${slug}\`);
    if (!res.ok) return null;
    return res.json();
  },

  async getModels(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(\`/api/models?\${query}\`);
    return res.json();
  },

  async getModelBySlug(slug) {
    const res = await fetch(\`/api/models/\${slug}\`);
    if (!res.ok) return null;
    return res.json();
  },

  async getPairings(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(\`/api/pairings?\${query}\`);
    return res.json();
  },

  async getSeries() {
    const res = await fetch('/api/series');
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
 * Girlsway Cinema Vault Application & Router
 */

// State
const state = {
  route: 'home',
  currentSlug: null,
  searchQuery: '',
  favorites: JSON.parse(localStorage.getItem('girlsway_favs') || '[]'),
  currentVideoQueue: [],
  currentVideoIdx: -1
};

// DOM Elements
const viewContainer = document.getElementById('viewContainer');
const globalSearch = document.getElementById('globalSearch');
const cinemaModal = document.getElementById('cinemaModal');
const cinemaVideo = document.getElementById('cinemaVideo');
const cinemaTitle = document.getElementById('cinemaTitle');
const cinemaCast = document.getElementById('cinemaCast');
const cinemaResBadge = document.getElementById('cinemaResBadge');
const cinemaSeriesBadge = document.getElementById('cinemaSeriesBadge');
const cinemaNextBtn = document.getElementById('cinemaNextEpisodeBtn');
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

// Toast helper
function showToast(msg, duration = 3000) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  setTimeout(() => toastEl.classList.add('hidden'), duration);
}

// Router
function parseRoute() {
  const hash = window.location.hash.slice(1) || '/';
  const parts = hash.split('/').filter(Boolean);
  
  if (parts.length === 0) {
    return { route: 'home', param: null };
  }
  if (parts[0] === 'sets') {
    return { route: 'sets', param: parts[1] || null };
  }
  if (parts[0] === 'pairings') {
    return { route: 'pairings', param: parts[1] || null };
  }
  if (parts[0] === 'series') {
    return { route: 'series', param: parts[1] || null };
  }
  if (parts[0] === 'models') {
    return { route: 'models', param: parts[1] || null };
  }
  if (parts[0] === 'favorites') {
    return { route: 'favorites', param: null };
  }
  return { route: 'home', param: null };
}

async function renderRoute() {
  const { route, param } = parseRoute();
  state.route = route;
  state.currentSlug = param;

  // Update header nav active state
  document.querySelectorAll('.vault-nav .nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.route === route);
  });

  if (route === 'home') {
    await renderHome();
  } else if (route === 'sets') {
    if (param) await renderSetDetail(param);
    else await renderSetsList();
  } else if (route === 'pairings') {
    await renderPairings();
  } else if (route === 'series') {
    await renderSeries();
  } else if (route === 'models') {
    if (param) await renderModelDetail(param);
    else await renderModelsList();
  } else if (route === 'favorites') {
    await renderFavorites();
  }
}

// Views
async function renderHome() {
  viewContainer.innerHTML = '<div class="loading">Loading cinema archive...</div>';
  const [setsData, pairingsData, seriesData] = await Promise.all([
    API.getSets({ limit: 12 }),
    API.getPairings({ limit: 6 }),
    API.getSeries()
  ]);

  const featured = setsData.sets[0] || null;
  let heroHtml = '';
  if (featured) {
    heroHtml = \`
      <div class="hero-banner" style="background-image: linear-gradient(180deg, rgba(19, 15, 36, 0.4) 0%, rgba(10, 8, 18, 0.95) 100%), url('\${featured.cover_image || ''}')">
        <div class="hero-tagline">✨ FEATURED CINEMATIC RELEASE</div>
        <h1 class="hero-title">\${featured.title}</h1>
        <div class="hero-meta">
          <span>Directed by \${featured.director || 'Bree Mills'}</span>
          <span>•</span>
          <span>\${featured.resolution || '1080p Full HD'}</span>
          <span>•</span>
          <span>★ \${featured.rating || 9.5} / 10</span>
        </div>
        <div class="hero-actions">
          <button class="btn btn-primary" onclick="app.playSet('\${featured.slug}')">▶ Watch Film</button>
          <a href="#/sets/\${featured.slug}" class="btn btn-secondary">Scene Details</a>
        </div>
      </div>
    \`;
  }

  const recentSetsHtml = setsData.sets.map(s => renderMediaCard(s)).join('');
  const pairingsHtml = pairingsData.map(p => renderPairingCard(p)).join('');
  const seriesHtml = seriesData.slice(0, 4).map(sr => renderSeriesCard(sr)).join('');

  viewContainer.innerHTML = \`
    \${heroHtml}
    
    <div class="section-header">
      <h2 class="section-title">Latest Romantic Releases</h2>
      <a href="#/sets" class="section-link">View All Releases &rarr;</a>
    </div>
    <div class="cards-grid">\${recentSetsHtml}</div>

    <div class="section-header">
      <h2 class="section-title">Duo & Co-Star Chemistry Matrix</h2>
      <a href="#/pairings" class="section-link">Full Matrix &rarr;</a>
    </div>
    <div class="cards-grid">\${pairingsHtml}</div>

    \${seriesData.length > 0 ? \`
      <div class="section-header">
        <h2 class="section-title">Episodic Series & Story Arcs</h2>
        <a href="#/series" class="section-link">All Series &rarr;</a>
      </div>
      <div class="cards-grid">\${seriesHtml}</div>
    \` : ''}
  \`;

  initHoverScrubbers();
}

async function renderSetsList() {
  viewContainer.innerHTML = '<div class="loading">Loading films...</div>';
  const data = await API.getSets({ search: state.searchQuery, limit: 100 });
  
  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Cinema Releases (\${data.total})</h2>
    </div>
    <div class="cards-grid">
      \${data.sets.map(s => renderMediaCard(s)).join('')}
    </div>
  \`;

  initHoverScrubbers();
}

async function renderSetDetail(slug) {
  const set = await API.getSetBySlug(slug);
  if (!set) {
    viewContainer.innerHTML = '<p>Film not found.</p>';
    return;
  }

  viewContainer.innerHTML = \`
    <div class="hero-banner" style="background-image: linear-gradient(180deg, rgba(19, 15, 36, 0.4) 0%, rgba(10, 8, 18, 0.95) 100%), url('\${set.cover_image || ''}')">
      <div class="hero-tagline">\${set.series_title ? \`SERIES: \${set.series_title} (Ep \${set.episode_number || 1})\` : 'ROMANTIC CINEMA'}</div>
      <h1 class="hero-title">\${set.title}</h1>
      <div class="hero-meta">
        <span>Directed by \${set.director || 'Bree Mills'}</span>
        <span>•</span>
        <span>\${set.resolution || '1080p Full HD'}</span>
        <span>•</span>
        <span>Release: \${set.release_date || 'N/A'}</span>
      </div>
      <div class="hero-actions">
        <button class="btn btn-primary" onclick="app.playSet('\${set.slug}')">▶ Stream Video</button>
        <button class="btn btn-secondary" onclick="app.toggleFavorite('\${set.id}')">★ \${state.favorites.includes(set.id) ? 'Favorited' : 'Add to Favorites'}</button>
      </div>
    </div>

    <div style="margin-top: 2rem;">
      <h3 style="font-family: var(--font-editorial); margin-bottom: 0.5rem;">Performers</h3>
      <div style="display: flex; gap: 1rem; margin-bottom: 2rem;">
        \${(set.models || []).map(m => \`
          <a href="#/models/\${m.slug}" style="display: flex; align-items: center; gap: 0.75rem; background: var(--bg-surface); padding: 0.5rem 1rem; border-radius: var(--radius-full); border: 1px solid var(--border-color);">
            <span style="font-weight: 600;">\${m.name}</span>
          </a>
        \`).join('')}
      </div>

      <h3 style="font-family: var(--font-editorial); margin-bottom: 0.5rem;">Synopsis</h3>
      <p style="color: var(--text-muted); max-width: 800px; line-height: 1.6;">\${set.description || 'No description provided.'}</p>
    </div>
  \`;
}

async function renderPairings() {
  viewContainer.innerHTML = '<div class="loading">Loading chemistry matrix...</div>';
  const pairings = await API.getPairings({ limit: 60 });
  
  viewContainer.innerHTML = \`
    <div class="section-header">
      <div>
        <h2 class="section-title">Duo & Co-Star Chemistry Matrix</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Performer pairings ranked by shared scene volume and romantic on-screen synergy.</p>
      </div>
    </div>
    <div class="cards-grid">
      \${pairings.map(p => renderPairingCard(p)).join('')}
    </div>
  \`;
}

async function renderSeries() {
  viewContainer.innerHTML = '<div class="loading">Loading series...</div>';
  const series = await API.getSeries();
  
  viewContainer.innerHTML = \`
    <div class="section-header">
      <div>
        <h2 class="section-title">Episodic Series & Story Arcs</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Multi-part romantic narratives and episodic collections.</p>
      </div>
    </div>
    <div class="cards-grid">
      \${series.map(sr => renderSeriesCard(sr)).join('')}
    </div>
  \`;
}

async function renderModelsList() {
  viewContainer.innerHTML = '<div class="loading">Loading starlets...</div>';
  const data = await API.getModels({ search: state.searchQuery, limit: 100 });
  
  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Featured Starlets (\${data.total})</h2>
    </div>
    <div class="cards-grid">
      \${data.models.map(m => \`
        <a href="#/models/\${m.slug}" class="media-card" style="text-align: center; padding: 2rem 1.5rem;">
          <div class="avatar-circle" style="width: 100px; height: 100px; margin: 0 auto 1rem auto; font-size: 2rem;">
            \${m.name.charAt(0)}
          </div>
          <h3 style="font-family: var(--font-editorial); font-size: 1.25rem; margin-bottom: 0.25rem;">\${m.name}</h3>
          <span style="color: var(--accent-rose); font-size: 0.85rem; font-weight: 600;">\${m.set_count || 0} Releases</span>
        </a>
      \`).join('')}
    </div>
  \`;
}

async function renderModelDetail(slug) {
  const model = await API.getModelBySlug(slug);
  if (!model) {
    viewContainer.innerHTML = '<p>Performer not found.</p>';
    return;
  }

  viewContainer.innerHTML = \`
    <div class="hero-banner" style="min-height: 260px;">
      <div class="hero-tagline">PERFORMER PROFILE</div>
      <h1 class="hero-title">\${model.name}</h1>
      <div class="hero-meta">
        <span>\${model.sets.length} Releases</span>
        <span>•</span>
        <span>Rating: ★ \${model.rating || 9.4}</span>
      </div>
    </div>

    <div class="section-header" style="margin-top: 2rem;">
      <h2 class="section-title">Featured Scenes</h2>
    </div>
    <div class="cards-grid">
      \${model.sets.map(s => renderMediaCard(s)).join('')}
    </div>
  \`;

  initHoverScrubbers();
}

async function renderFavorites() {
  if (state.favorites.length === 0) {
    viewContainer.innerHTML = \`
      <div style="text-align: center; padding: 5rem 2rem;">
        <h2 style="font-family: var(--font-editorial); margin-bottom: 0.5rem;">No Favorites Saved Yet</h2>
        <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Add romantic scenes to your favorites list to easily watch them later.</p>
        <a href="#/sets" class="btn btn-primary">Browse Releases</a>
      </div>
    \`;
    return;
  }

  const allSets = await API.getSets({ limit: 300 });
  const favSets = allSets.sets.filter(s => state.favorites.includes(s.id));

  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">My Favorite Films (\${favSets.length})</h2>
    </div>
    <div class="cards-grid">
      \${favSets.map(s => renderMediaCard(s)).join('')}
    </div>
  \`;

  initHoverScrubbers();
}

// Components
function renderMediaCard(s) {
  const is4k = s.resolution && /4k|2160p/i.test(s.resolution);
  return \`
    <div class="media-card" data-slug="\${s.slug}" onclick="app.playSet('\${s.slug}')">
      <div class="card-poster-wrapper">
        <img class="card-poster" src="\${s.cover_image || ''}" alt="\${s.title}" loading="lazy" data-default="\${s.cover_image || ''}">
        <div class="badge-res \${is4k ? 'badge-4k' : ''}">\${is4k ? '4K UHD' : '1080p HD'}</div>
        <div class="scrubber-track">
          <div class="scrubber-segment" data-idx="0"></div>
          <div class="scrubber-segment" data-idx="1"></div>
          <div class="scrubber-segment" data-idx="2"></div>
          <div class="scrubber-segment" data-idx="3"></div>
          <div class="scrubber-segment" data-idx="4"></div>
        </div>
      </div>
      <div class="card-content">
        \${s.series_title ? \`<div class="card-series-tag">\${s.series_title} \${s.episode_number ? \`#\${s.episode_number}\` : ''}</div>\` : ''}
        <h3 class="card-title">\${s.title}</h3>
        <div class="card-performers">\${(s.models || []).map(m => m.name).join(' & ') || 'Romantic Feature'}</div>
        <div class="card-footer">
          <span>★ \${s.rating || 9.5}</span>
          <span>\${s.release_date || '2025'}</span>
        </div>
      </div>
    </div>
  \`;
}

function renderPairingCard(p) {
  const pct = Math.min(100, Math.round((p.scene_count / 8) * 100));
  return \`
    <a href="#/sets?q=\${encodeURIComponent(p.model1_name + ' ' + p.model2_name)}" class="pairing-card">
      <div class="pairing-avatars">
        <div class="avatar-circle">\${p.model1_name.charAt(0)}</div>
        <div class="avatar-circle">\${p.model2_name.charAt(0)}</div>
        <div class="pairing-heart">♥</div>
      </div>
      <div class="pairing-names">\${p.model1_name} & \${p.model2_name}</div>
      <div class="pairing-scenes-count">\${p.scene_count} Co-Star \${p.scene_count === 1 ? 'Scene' : 'Scenes'}</div>
      <div class="chemistry-meter">
        <div class="chemistry-bar" style="width: \${pct}%"></div>
      </div>
      <span style="font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.1em;">Synergy Score \${p.synergy_score || 9.5}</span>
    </a>
  \`;
}

function renderSeriesCard(sr) {
  return \`
    <a href="#/sets?series=\${encodeURIComponent(sr.slug)}" class="series-card">
      <div class="series-body">
        <h3 class="series-title">\${sr.title}</h3>
        <div class="series-meta">\${sr.episode_count || 1} Episodes • Directed by \${sr.director || 'Bree Mills'}</div>
        <p style="font-size: 0.85rem; color: var(--text-muted);">\${sr.description || 'Episodic story arc release.'}</p>
      </div>
    </a>
  \`;
}

// 5-Point Hover Scrubber Controller
function initHoverScrubbers() {
  document.querySelectorAll('.media-card').forEach(card => {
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
        poster.src = \`/cache/thumbs/sets/\${slug}/scrub_\${zone}.webp\`;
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
async function playSet(slug) {
  const set = await API.getSetBySlug(slug);
  if (!set || !set.media || set.media.length === 0) {
    showToast('Media stream not ready for this set.');
    return;
  }

  const mediaItem = set.media[0];
  cinemaVideo.src = \`/video/\${mediaItem.id}\`;
  cinemaTitle.textContent = set.title;
  cinemaResBadge.textContent = set.resolution || '1080p Full HD';
  cinemaCast.textContent = (set.models || []).map(m => m.name).join(' & ');

  if (set.series_title) {
    cinemaSeriesBadge.textContent = \`• \${set.series_title} (Ep \${set.episode_number || 1})\`;
  } else {
    cinemaSeriesBadge.textContent = '';
  }

  cinemaFavBtn.textContent = state.favorites.includes(set.id) ? '★ Favorited' : '★ Add Favorite';
  cinemaFavBtn.onclick = () => {
    toggleFavorite(set.id);
    cinemaFavBtn.textContent = state.favorites.includes(set.id) ? '★ Favorited' : '★ Add Favorite';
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
  localStorage.setItem('girlsway_favs', JSON.stringify(state.favorites));
}

// Settings Modal Controller
async function openSettings() {
  try {
    const config = await API.getConfig();
    renderStoragePaths(config.mediaPaths || []);
    if (config.gallery?.theme) document.getElementById('settingTheme').value = config.gallery.theme;
  } catch (err) {
    console.error('Failed to load settings:', err);
  }
  settingsModal.classList.remove('hidden');
}

function closeSettings() {
  settingsModal.classList.add('hidden');
}

function renderStoragePaths(paths) {
  storagePathsList.innerHTML = paths.map(p => \`
    <div class="path-item">
      <span>\${p.name} (\${p.path})</span>
      <span style="color: \${p.enabled ? '#34d399' : '#f87171'}">\${p.enabled ? 'ACTIVE' : 'DISABLED'}</span>
    </div>
  \`).join('');
}

// Global App Object
window.app = {
  playSet,
  toggleFavorite
};

// Event Listeners
window.addEventListener('hashchange', renderRoute);
window.addEventListener('DOMContentLoaded', () => {
  renderRoute();

  // Search
  globalSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim();
    if (state.route === 'sets' || state.route === 'models') {
      renderRoute();
    }
  });

  globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      window.location.hash = '#/sets';
    }
  });

  // Modal controls
  closeCinemaBtn.addEventListener('click', closePlayer);
  cinemaModal.addEventListener('click', (e) => {
    if (e.target === cinemaModal) closePlayer();
  });

  openSettingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', closeSettings);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettings();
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

  // Scan triggers
  triggerScanBtn.addEventListener('click', async () => {
    showToast('Starting media scanner in background...');
    triggerScanBtn.disabled = true;
    const res = await API.triggerScan();
    triggerScanBtn.disabled = false;
    showToast(\`Scan finished: added \${res.totalAdded || 0} films.\`);
    renderRoute();
  });

  recreateDbBtn.addEventListener('click', async () => {
    if (!confirm('Are you sure you want to clean and recreate the entire database? All cached indexes will be re-built from scratch.')) return;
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

