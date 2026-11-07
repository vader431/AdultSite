/**
 * PenthouseArchive Scaffolder — Step 4: Theatrical Client Frontend
 * Target: C:\Users\User\Desktop\PenthouseArchive (Port 3010)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/PenthouseArchive');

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
  <title>PENTHOUSE GOLD — Legacy Pet of the Year & Editorial Atelier Archive</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,700;0,900;1,400&family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/styles.css">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>👑</text></svg>">
</head>
<body class="theme-penthouse-gold">
  <div id="app">
    <!-- Header -->
    <header class="vault-header">
      <div class="header-inner">
        <a href="#/" class="vault-brand">
          <span class="brand-crest">P</span>
          <div class="brand-text">
            <span class="brand-title">PENTHOUSE GOLD</span>
            <span class="brand-subtitle">EDITORIAL ATELIER</span>
          </div>
        </a>

        <nav class="vault-nav">
          <a href="#/" class="nav-item active" data-route="home">Home</a>
          <a href="#/sets" class="nav-item" data-route="sets">Pictorials</a>
          <a href="#/pets" class="nav-item" data-route="pets">Pets of the Year</a>
          <a href="#/calendar" class="nav-item" data-route="calendar">Calendar Archive</a>
          <a href="#/favorites" class="nav-item" data-route="favorites">★ Favorites</a>
        </nav>

        <div class="header-actions">
          <div class="search-box">
            <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="globalSearch" placeholder="Search Pets, pictorials, years..." autocomplete="off">
          </div>
          <button class="icon-btn" id="openSettingsBtn" title="Archive Settings">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </button>
        </div>
      </div>
    </header>

    <!-- Main Content -->
    <main id="mainContent" class="vault-main">
      <div id="viewContainer" class="view-container"></div>
    </main>

    <!-- Double-Page Magazine / Centerfold Reader Modal -->
    <div id="magazineModal" class="modal-overlay hidden">
      <div class="modal-card magazine-card">
        <div class="magazine-bar">
          <div class="mag-meta">
            <h3 id="magTitle">Penthouse Pictorial</h3>
            <span id="magPageIndicator">Page 1 / 40</span>
          </div>
          <div class="mag-controls">
            <button id="toggleDoublePageBtn" class="btn btn-secondary">📖 Double Page</button>
            <button id="magPrevBtn" class="btn btn-secondary">&larr; Previous</button>
            <button id="magNextBtn" class="btn btn-primary">Next &rarr;</button>
            <button class="modal-close-mag" id="closeMagBtn">&times;</button>
          </div>
        </div>

        <div class="magazine-viewport" id="magViewport">
          <div class="magazine-spread" id="magSpread">
            <img id="magPageLeft" class="spread-page" src="" alt="Left Page">
            <img id="magPageRight" class="spread-page" src="" alt="Right Page">
          </div>
        </div>
      </div>
    </div>

    <!-- 4-Tab Settings Modal -->
    <div id="settingsModal" class="modal-overlay hidden">
      <div class="modal-card settings-card">
        <div class="settings-header">
          <div class="settings-title-group">
            <h3>Penthouse Gold Atelier Settings</h3>
            <p>Customize storage paths, magazine reader mode, and clean database recreation.</p>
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
              <small class="form-help">Scans high-res photosets in F:\\Penthouse.com and F:\\Nikki Benz.</small>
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
              <label>Pet of the Year Categorization</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingPoty" checked>
                Auto-assign Penthouse Pet laurels and awards
              </label>
            </div>
          </div>

          <!-- Tab 3: Display Preferences -->
          <div class="tab-panel" id="tab-display">
            <div class="form-group">
              <label>Magazine Reader Layout</label>
              <select id="settingReaderView" class="form-control">
                <option value="double" selected>Double-Page Centerfold Spread</option>
                <option value="single">Single High-Res Page</option>
              </select>
            </div>
          </div>

          <!-- Tab 4: AI Preferences -->
          <div class="tab-panel" id="tab-ai">
            <div class="form-group">
              <label>Face Identification</label>
              <label class="checkbox-label">
                <input type="checkbox" id="settingAiFace" checked>
                Enable high-accuracy Pet facial vector indexing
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
 * PENTHOUSE GOLD — Luxury Editorial Design System
 */
:root {
  --bg-dark: #08080a;
  --bg-surface: #121217;
  --bg-card: #181820;
  --bg-card-hover: #22222d;
  --border-color: #2a2a38;

  --accent-gold: #d4af37;
  --accent-gold-bright: #fde047;
  --accent-gold-glow: rgba(212, 175, 55, 0.35);

  --text-main: #f8fafc;
  --text-muted: #94a3b8;
  --text-dim: #64748b;

  --shadow-gold: 0 0 25px rgba(212, 175, 55, 0.25);
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 14px;
  --radius-full: 9999px;

  --font-serif: 'Playfair Display', Georgia, serif;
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
  background-image: radial-gradient(circle at 50% 0%, rgba(212, 175, 55, 0.08) 0%, transparent 60%);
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
  background: rgba(8, 8, 10, 0.92);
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
  gap: 0.85rem;
}

.brand-crest {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  background: linear-gradient(135deg, var(--accent-gold), #997b1a);
  border-radius: var(--radius-sm);
  font-family: var(--font-serif);
  font-weight: 900;
  font-size: 1.3rem;
  color: #08080a;
  box-shadow: var(--shadow-gold);
}

.brand-title {
  display: block;
  font-family: var(--font-serif);
  font-size: 1.35rem;
  font-weight: 900;
  letter-spacing: 0.15em;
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
  font-weight: 700;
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
  background: rgba(212, 175, 55, 0.15);
  border: 1px solid rgba(212, 175, 55, 0.4);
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
  box-shadow: 0 0 12px rgba(212, 175, 55, 0.35);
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
  border-color: var(--accent-gold);
}

/* Main */
.vault-main {
  max-width: 1600px;
  margin: 0 auto;
  padding: 2rem;
}

/* Hero */
.editorial-hero {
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
  min-height: 420px;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(8, 8, 10, 0.2) 0%, rgba(8, 8, 10, 0.85) 60%, rgba(8, 8, 10, 0.98) 100%);
  pointer-events: none;
}

.hero-content {
  position: relative;
  z-index: 2;
  max-width: 800px;
}

.hero-laurel-tag {
  color: var(--accent-gold-bright);
  text-transform: uppercase;
  letter-spacing: 0.25em;
  font-size: 0.85rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
}

.hero-title {
  font-family: var(--font-serif);
  font-size: 3.2rem;
  font-weight: 900;
  line-height: 1.15;
  margin-bottom: 1rem;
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
  border-radius: var(--radius-sm);
  font-size: 0.88rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
  border: none;
  transition: all 0.2s ease;
}

.btn-primary {
  background: linear-gradient(135deg, var(--accent-gold), #997b1a);
  color: #08080a;
  box-shadow: 0 4px 15px rgba(212, 175, 55, 0.4);
}

.btn-primary:hover {
  background: linear-gradient(135deg, var(--accent-gold-bright), var(--accent-gold));
  transform: translateY(-1px);
}

.btn-secondary {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  color: var(--text-main);
}

.btn-secondary:hover {
  border-color: var(--accent-gold);
  background: var(--bg-card);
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
  font-family: var(--font-serif);
  font-size: 1.8rem;
  font-weight: 800;
}

.section-link {
  color: var(--accent-gold);
  font-size: 0.9rem;
  font-weight: 600;
}

.section-link:hover {
  text-decoration: underline;
}

/* Grid */
.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 1.75rem;
  margin-bottom: 3.5rem;
}

/* Photoset Card */
.photoset-card {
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

.photoset-card:hover {
  border-color: var(--accent-gold);
  transform: translateY(-4px);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), var(--shadow-gold);
}

.card-poster-wrapper {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  background: #0f0f14;
  overflow: hidden;
}

.card-poster {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
}

.photoset-card:hover .card-poster {
  transform: scale(1.03);
}

.badge-gold {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  background: rgba(8, 8, 10, 0.88);
  border: 1px solid var(--accent-gold);
  color: var(--accent-gold-bright);
  padding: 0.25rem 0.55rem;
  border-radius: var(--radius-sm);
  font-size: 0.7rem;
  font-weight: 800;
  z-index: 4;
}

.card-content {
  padding: 1.25rem;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.card-pet-name {
  font-size: 0.8rem;
  color: var(--accent-gold);
  font-weight: 700;
  text-transform: uppercase;
  margin-bottom: 0.25rem;
}

.card-title {
  font-family: var(--font-serif);
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1.35;
  margin-bottom: 0.5rem;
  color: #fff;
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

/* Double-Page Magazine Modal */
.magazine-card {
  max-width: 95vw;
  width: 1400px;
  height: 90vh;
  display: flex;
  flex-direction: column;
  background: #060608;
}

.magazine-bar {
  padding: 0.85rem 1.5rem;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.mag-meta h3 {
  font-family: var(--font-serif);
  font-size: 1.25rem;
  color: #fff;
}

.mag-meta span {
  font-size: 0.8rem;
  color: var(--accent-gold);
}

.mag-controls {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.modal-close-mag {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 1.8rem;
  cursor: pointer;
  margin-left: 1rem;
}

.modal-close-mag:hover {
  color: #fff;
}

.magazine-viewport {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 1rem;
  background: #0a0a0e;
}

.magazine-spread {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  max-height: 80vh;
  gap: 4px;
}

.spread-page {
  height: 100%;
  max-height: 80vh;
  object-fit: contain;
  box-shadow: 0 15px 40px rgba(0, 0, 0, 0.9);
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.spread-page.hidden {
  display: none;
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
  font-family: var(--font-serif);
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
  font-family: var(--font-ui);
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
 * PenthouseArchive API Client
 */
const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    return res.json();
  },

  async getPhotosets(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(\`/api/photosets?\${query}\`);
    return res.json();
  },

  async getPhotosetBySlug(slug) {
    const res = await fetch(\`/api/photosets/\${slug}\`);
    if (!res.ok) return null;
    return res.json();
  },

  async getPets(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(\`/api/pets?\${query}\`);
    return res.json();
  },

  async getPetBySlug(slug) {
    const res = await fetch(\`/api/pets/\${slug}\`);
    if (!res.ok) return null;
    return res.json();
  },

  async getCalendar() {
    const res = await fetch('/api/calendar');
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
 * PenthouseArchive Application & Reader
 */

const state = {
  route: 'home',
  currentSlug: null,
  searchQuery: '',
  favorites: JSON.parse(localStorage.getItem('ph_favs') || '[]'),
  currentSet: null,
  currentPageIndex: 0,
  isDoublePage: true
};

// DOM References
const viewContainer = document.getElementById('viewContainer');
const globalSearch = document.getElementById('globalSearch');

const magazineModal = document.getElementById('magazineModal');
const closeMagBtn = document.getElementById('closeMagBtn');
const magTitle = document.getElementById('magTitle');
const magPageIndicator = document.getElementById('magPageIndicator');
const magPageLeft = document.getElementById('magPageLeft');
const magPageRight = document.getElementById('magPageRight');
const magPrevBtn = document.getElementById('magPrevBtn');
const magNextBtn = document.getElementById('magNextBtn');
const toggleDoublePageBtn = document.getElementById('toggleDoublePageBtn');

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
  if (parts[0] === 'sets') return { route: 'sets', param: parts[1] || null };
  if (parts[0] === 'pets') return { route: 'pets', param: parts[1] || null };
  if (parts[0] === 'calendar') return { route: 'calendar', param: null };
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
  else if (route === 'sets') {
    if (param) await renderSetDetail(param);
    else await renderSetsList();
  } else if (route === 'pets') {
    if (param) await renderPetDetail(param);
    else await renderPetsList();
  } else if (route === 'calendar') await renderCalendar();
  else if (route === 'favorites') await renderFavorites();
}

// Views
async function renderHome() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading Penthouse Gold Atelier...</div>';
  const [setsData, stats] = await Promise.all([
    API.getPhotosets({ limit: 12 }),
    API.getStats()
  ]);

  const featured = setsData.photosets[0] || null;
  let heroHtml = '';
  if (featured) {
    heroHtml = \`
      <div class="editorial-hero" style="background-image: url('\${featured.cover_image || ''}')">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <div class="hero-laurel-tag">👑 FEATURED PET OF THE MONTH PICTORIAL</div>
          <h1 class="hero-title">\${featured.title}</h1>
          <div class="hero-meta">
            <span>Starring \${featured.pet_name}</span>
            <span>•</span>
            <span>\${featured.photo_count} High-Res Pages</span>
            <span>•</span>
            <span>★ \${featured.rating} / 10</span>
          </div>
          <div class="hero-actions">
            <button class="btn btn-primary" onclick="app.openReader('\${featured.slug}')">📖 Open Centerfold Reader</button>
            <a href="#/sets/\${featured.slug}" class="btn btn-secondary">Pictorial Details</a>
          </div>
        </div>
      </div>
    \`;
  }

  const setsHtml = setsData.photosets.map(s => renderPhotosetCard(s)).join('');

  viewContainer.innerHTML = \`
    \${heroHtml}
    <div class="section-header">
      <h2 class="section-title">Latest Pictorials & Centerfolds (\${stats.setCount || 0})</h2>
      <a href="#/sets" class="section-link">View Complete Archive &rarr;</a>
    </div>
    <div class="cards-grid">\${setsHtml}</div>
  \`;
}

async function renderSetsList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading pictorials...</div>';
  const data = await API.getPhotosets({ search: state.searchQuery, limit: 100 });

  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Penthouse Pictorials (\${data.total})</h2>
    </div>
    <div class="cards-grid">\${data.photosets.map(s => renderPhotosetCard(s)).join('')}</div>
  \`;
}

async function renderSetDetail(slug) {
  const set = await API.getPhotosetBySlug(slug);
  if (!set) {
    viewContainer.innerHTML = '<p>Photo set not found.</p>';
    return;
  }

  viewContainer.innerHTML = \`
    <div class="editorial-hero" style="background-image: url('\${set.cover_image || ''}')">
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <div class="hero-laurel-tag">PENTHOUSE PET • \${set.pet_name}</div>
        <h1 class="hero-title">\${set.title}</h1>
        <div class="hero-meta">
          <span>Release: \${set.release_date}</span>
          <span>•</span>
          <span>\${set.photo_count} Pages</span>
          <span>•</span>
          <span>★ \${set.rating} / 10</span>
        </div>
        <div class="hero-actions">
          <button class="btn btn-primary" onclick="app.openReader('\${set.slug}')">📖 Open Centerfold Reader</button>
          <button class="btn btn-secondary" onclick="app.toggleFavorite('\${set.id}')">★ \${state.favorites.includes(set.id) ? 'Favorited' : 'Add to Favorites'}</button>
        </div>
      </div>
    </div>

    <div class="section-header" style="margin-top: 2rem;">
      <h2 class="section-title">Pictorial Gallery (\${(set.photos || []).length} Plates)</h2>
    </div>
    <div class="cards-grid">
      \${(set.photos || []).map((p, idx) => \`
        <div class="photoset-card" onclick="app.openReader('\${set.slug}', \${idx})">
          <div class="card-poster-wrapper">
            <img class="card-poster" src="/media/photo/\${p.id}" loading="lazy" alt="Plate \${idx + 1}">
          </div>
          <div class="card-content" style="padding: 0.75rem 1rem;">
            <span style="font-size: 0.75rem; color: var(--accent-gold); font-weight: 700;">Plate \${idx + 1}</span>
          </div>
        </div>
      \`).join('')}
    </div>
  \`;
}

async function renderPetsList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading Pets...</div>';
  const data = await API.getPets({ limit: 100 });

  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Penthouse Pets of the Year (\${data.total})</h2>
    </div>
    <div class="cards-grid">
      \${data.pets.map(p => \`
        <a href="#/pets/\${p.slug}" class="photoset-card" style="text-align: center; padding: 2.5rem 1.5rem;">
          <div style="width: 100px; height: 100px; border-radius: 50%; background: var(--bg-card); margin: 0 auto 1rem auto; display: flex; align-items: center; justify-content: center; font-size: 2.2rem; font-family: var(--font-serif); color: var(--accent-gold); border: 2px solid var(--accent-gold);">
            \${p.name.charAt(0)}
          </div>
          <h3 class="card-title" style="margin-bottom: 0.25rem;">\${p.name}</h3>
          <span style="color: var(--accent-gold); font-size: 0.85rem; font-weight: 700;">\${p.title_award || 'Penthouse Pet'}</span>
          <div style="font-size: 0.8rem; color: var(--text-dim); margin-top: 0.5rem;">\${p.set_count || 1} Pictorials • \${p.total_photos || 0} Photos</div>
        </a>
      \`).join('')}
    </div>
  \`;
}

async function renderPetDetail(slug) {
  const pet = await API.getPetBySlug(slug);
  if (!pet) {
    viewContainer.innerHTML = '<p>Pet not found.</p>';
    return;
  }

  viewContainer.innerHTML = \`
    <div class="editorial-hero" style="min-height: 280px;">
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <div class="hero-laurel-tag">\${pet.title_award || 'PENTHOUSE PET'}</div>
        <h1 class="hero-title">\${pet.name}</h1>
        <div class="hero-meta">
          <span>\${pet.photosets.length} Pictorials</span>
          <span>•</span>
          <span>Rating: ★ \${pet.rating || 9.6}</span>
        </div>
      </div>
    </div>
    <div class="section-header" style="margin-top: 2rem;">
      <h2 class="section-title">Pictorial Archive</h2>
    </div>
    <div class="cards-grid">\${pet.photosets.map(s => renderPhotosetCard(s)).join('')}</div>
  \`;
}

async function renderCalendar() {
  const years = await API.getCalendar();
  viewContainer.innerHTML = \`
    <div class="section-header">
      <div>
        <h2 class="section-title">Annual Pictorial Calendar</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Browse Penthouse Pet centerfolds chronologically by publication year.</p>
      </div>
    </div>
    <div class="cards-grid">
      \${years.map(y => \`
        <a href="#/sets?year=\${y.year}" class="photoset-card" style="padding: 2rem; text-align: center;">
          <h3 style="font-family: var(--font-serif); font-size: 2.2rem; margin-bottom: 0.5rem; color: var(--accent-gold);">\${y.year}</h3>
          <span style="font-weight: 700; font-size: 0.9rem;">\${y.set_count} Pictorial Editions</span>
          <div style="font-size: 0.8rem; color: var(--text-dim); margin-top: 0.5rem;">\${y.total_photos} Centerfold Plates</div>
        </a>
      \`).join('')}
    </div>
  \`;
}

async function renderFavorites() {
  if (state.favorites.length === 0) {
    viewContainer.innerHTML = \`
      <div style="text-align: center; padding: 5rem 2rem;">
        <h2 style="font-family: var(--font-serif); margin-bottom: 0.5rem;">No Favorites Saved Yet</h2>
        <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Bookmark your favorite Penthouse pictorials to view them anytime.</p>
        <a href="#/sets" class="btn btn-primary">Browse Pictorials</a>
      </div>
    \`;
    return;
  }

  const all = await API.getPhotosets({ limit: 200 });
  const favs = all.photosets.filter(s => state.favorites.includes(s.id));

  viewContainer.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">My Favorite Pictorials (\${favs.length})</h2>
    </div>
    <div class="cards-grid">\${favs.map(s => renderPhotosetCard(s)).join('')}</div>
  \`;
}

// Components
function renderPhotosetCard(s) {
  return \`
    <div class="photoset-card" data-slug="\${s.slug}" onclick="app.openReader('\${s.slug}')">
      <div class="card-poster-wrapper">
        <img class="card-poster" src="\${s.cover_image || ''}" alt="\${s.title}" loading="lazy">
        <div class="badge-gold">\${s.photo_count} Plates</div>
      </div>
      <div class="card-content">
        <div class="card-pet-name">\${s.pet_name}</div>
        <h3 class="card-title">\${s.title}</h3>
        <div class="card-footer">
          <span>★ \${s.rating || 9.6}</span>
          <span>\${s.release_date}</span>
        </div>
      </div>
    </div>
  \`;
}

// Double-Page Centerfold Reader
async function openReader(slug, startIdx = 0) {
  const set = await API.getPhotosetBySlug(slug);
  if (!set || !set.photos || set.photos.length === 0) {
    showToast('Pictorial plates not ready.');
    return;
  }

  state.currentSet = set;
  state.currentPageIndex = startIdx;
  magTitle.textContent = \`\${set.title} — \${set.pet_name}\`;

  updateSpreadView();
  magazineModal.classList.remove('hidden');
}

function updateSpreadView() {
  const photos = state.currentSet?.photos || [];
  const idx = state.currentPageIndex;

  if (state.isDoublePage) {
    const leftPhoto = photos[idx];
    const rightPhoto = photos[idx + 1] || null;

    if (leftPhoto) {
      magPageLeft.src = \`/media/photo/\${leftPhoto.id}\`;
      magPageLeft.classList.remove('hidden');
    } else {
      magPageLeft.classList.add('hidden');
    }

    if (rightPhoto) {
      magPageRight.src = \`/media/photo/\${rightPhoto.id}\`;
      magPageRight.classList.remove('hidden');
    } else {
      magPageRight.classList.add('hidden');
    }

    magPageIndicator.textContent = \`Pages \${idx + 1}\${rightPhoto ? '-' + (idx + 2) : ''} of \${photos.length}\`;
  } else {
    const current = photos[idx];
    if (current) {
      magPageLeft.src = \`/media/photo/\${current.id}\`;
      magPageLeft.classList.remove('hidden');
      magPageRight.classList.add('hidden');
    }
    magPageIndicator.textContent = \`Page \${idx + 1} of \${photos.length}\`;
  }
}

function nextPages() {
  const photos = state.currentSet?.photos || [];
  const step = state.isDoublePage ? 2 : 1;
  if (state.currentPageIndex + step < photos.length) {
    state.currentPageIndex += step;
    updateSpreadView();
  }
}

function prevPages() {
  const step = state.isDoublePage ? 2 : 1;
  if (state.currentPageIndex - step >= 0) {
    state.currentPageIndex -= step;
    updateSpreadView();
  }
}

function closeReader() {
  magazineModal.classList.add('hidden');
  state.currentSet = null;
}

function toggleFavorite(id) {
  const idx = state.favorites.indexOf(id);
  if (idx > -1) {
    state.favorites.splice(idx, 1);
    showToast('Removed from favorites');
  } else {
    state.favorites.push(id);
    showToast('Added to favorites 👑');
  }
  localStorage.setItem('ph_favs', JSON.stringify(state.favorites));
}

// Settings
async function openSettings() {
  try {
    const config = await API.getConfig();
    storagePathsList.innerHTML = (config.mediaPaths || []).map(p => \`
      <div class="path-item">
        <span>\${p.name} (\${p.path})</span>
        <span style="color: \${p.enabled ? '#d4af37' : '#ef4444'}">\${p.enabled ? 'ACTIVE' : 'DISABLED'}</span>
      </div>
    \`).join('');
  } catch (err) {}
  settingsModal.classList.remove('hidden');
}

window.app = {
  openReader,
  toggleFavorite
};

window.addEventListener('hashchange', renderRoute);
window.addEventListener('DOMContentLoaded', () => {
  renderRoute();

  globalSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim();
    if (state.route === 'sets' || state.route === 'pets') renderRoute();
  });
  globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') window.location.hash = '#/sets';
  });

  // Reader Controls
  closeMagBtn.addEventListener('click', closeReader);
  magNextBtn.addEventListener('click', nextPages);
  magPrevBtn.addEventListener('click', prevPages);

  toggleDoublePageBtn.addEventListener('click', () => {
    state.isDoublePage = !state.isDoublePage;
    toggleDoublePageBtn.textContent = state.isDoublePage ? '📖 Double Page' : '📄 Single Page';
    updateSpreadView();
  });

  window.addEventListener('keydown', (e) => {
    if (!magazineModal.classList.contains('hidden')) {
      if (e.key === 'ArrowRight') nextPages();
      else if (e.key === 'ArrowLeft') prevPages();
      else if (e.key === 'Escape') closeReader();
    }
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
    showToast(\`Scan completed: added \${res.totalAdded || 0} photo sets.\`);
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

