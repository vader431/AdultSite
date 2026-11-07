/**
 * Scaffold Frontend for TwistysArchive (Port 3003)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('c:/Users/User/Desktop/TwistysArchive');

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
  <title>TWISTYS ARCHIVE — Pop Glamour & Awards Hall of Fame</title>
  <meta name="description" content="Private local 4K video cinema and ultra-high-definition photo gallery for Twistys, Treat of the Month, and Hall of Fame stars.">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700;800;900&family=Outfit:wght@300;400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/styles.css">
  <script>
    (function() {
      var saved = localStorage.getItem('twistys_theme') || 'theme-light';
      document.documentElement.className = saved;
    })();
  </script>
</head>
<body class="theme-light">
  <!-- Top Navigation Header -->
  <header class="app-header" id="appHeader">
    <div class="header-inner">
      <div class="brand-group">
        <a href="#/" class="brand-logo" id="brandLogo">
          <span class="logo-accent">TWISTYS</span><span class="logo-light">VAULT</span>
          <span class="logo-badge">PORT 3003</span>
        </a>
      </div>

      <nav class="nav-links">
        <a href="#/" class="nav-item active" data-nav="home">Home</a>
        <a href="#/awards/matrix" class="nav-item" data-nav="matrix">👑 TOTM Matrix</a>
        <a href="#/hall-of-fame" class="nav-item" data-nav="hof">🏆 Hall of Fame</a>
        <a href="#/sets?subBrand=solo" class="nav-item" data-nav="solo">🌸 Solo</a>
        <a href="#/sets?subBrand=hardcore" class="nav-item" data-nav="hardcore">💥 Hardcore</a>
        <a href="#/sets?subBrand=when_girls_play" class="nav-item" data-nav="wgp">💋 When Girls Play</a>
        <a href="#/models" class="nav-item" data-nav="models">Models</a>
        <a href="#/tier-list" class="nav-item" data-nav="tierlist">⭐ Tier List</a>
        <a href="#/favorites" class="nav-item" data-nav="favorites">★ Favorites</a>
      </nav>

      <div class="header-actions">
        <div class="search-box">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="searchInput" placeholder="Search models, awards, sets..." autocomplete="off">
          <button id="searchClearBtn" class="search-clear-btn" style="display:none;">&times;</button>
        </div>

        <button id="themeToggleBtn" class="btn-action btn-theme-toggle" title="Switch between Signature Light Pop and Midnight Plum">
          <span id="themeToggleIcon">🌙</span>
          <span id="themeToggleText">Dark</span>
        </button>

        <button id="scanBtn" class="btn-action" title="Scan local media directory">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="spin-icon">
            <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
          </svg>
          <span>Scan</span>
        </button>

        <button id="settingsBtn" class="btn-action" title="Storage & Media Paths Settings">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
          <span>Settings</span>
        </button>
      </div>
    </div>
  </header>

  <!-- Main View Container -->
  <main class="app-main" id="appMain">
    <div class="loader-container">
      <div class="spinner"></div>
      <p>Loading Twistys Archive...</p>
    </div>
  </main>

  <!-- Photo Lightbox Modal -->
  <div id="lightboxModal" class="lightbox-modal" style="display: none;">
    <div class="lightbox-overlay" id="lightboxOverlay"></div>
    <div class="lightbox-header">
      <div class="lightbox-meta">
        <span id="lbSetTitle" class="lb-title"></span>
        <span id="lbCounter" class="lb-counter">1 / 1</span>
      </div>
      <div class="lightbox-actions">
        <button id="lbSlideshowBtn" class="lb-btn" title="Toggle Slideshow (Space)">▶ Play</button>
        <button id="lbZoomInBtn" class="lb-btn" title="Zoom In (+)">🔍+</button>
        <button id="lbZoomOutBtn" class="lb-btn" title="Zoom Out (-)">🔍-</button>
        <button id="lbFullscreenBtn" class="lb-btn" title="Fullscreen (F)">⛶</button>
        <button id="lbCloseBtn" class="lb-btn lb-btn-close" title="Close (Esc)">&times;</button>
      </div>
    </div>
    <div class="lightbox-stage" id="lightboxStage">
      <button id="lbPrevBtn" class="lb-nav-btn lb-prev">&#10094;</button>
      <div class="lightbox-image-wrapper" id="lbImageWrapper">
        <img id="lbMainImage" src="" alt="Twistys Photo Preview">
      </div>
      <button id="lbNextBtn" class="lb-nav-btn lb-next">&#10095;</button>
    </div>
    <div class="lightbox-filmstrip-tray">
      <div class="filmstrip-scroll" id="lbFilmstrip"></div>
    </div>
  </div>

  <!-- Settings Modal -->
  <div id="settingsModal" class="settings-modal" style="display: none;">
    <div class="settings-overlay" id="settingsOverlay"></div>
    <div class="settings-dialog">
      <div class="settings-dialog-header">
        <div style="display:flex; align-items:center; gap:10px;">
          <h2 style="font-size:20px; font-weight:800; color:var(--text-main);">⚙ Storage & Media Folders</h2>
          <span class="logo-badge">PORT 3003</span>
        </div>
        <button id="settingsCloseBtn" class="lb-btn lb-btn-close">&times;</button>
      </div>
      <div class="settings-dialog-body">
        <p style="color:var(--text-muted); font-size:13px; margin-bottom:16px;">
          Configure local hard drive directories or external SSD paths to scan for Twistys Solo, Hardcore, and When Girls Play releases.
        </p>

        <div style="margin-bottom:18px;">
          <label style="font-size:12px; font-weight:700; color:var(--text-main); display:block; margin-bottom:6px;">Mounted Storage Locations:</label>
          <div id="settingsMediaPathsList" style="display:flex; flex-direction:column; gap:8px; margin-bottom:12px;"></div>
          <div style="display:flex; gap:8px;">
            <input type="text" id="newMediaPathInput" placeholder="C:\\Media\\Twistys or D:\\Releases" style="flex:1; background:var(--bg-tertiary); border:1px solid var(--border-light); padding:8px 12px; border-radius:6px; color:var(--text-main); font-size:13px; outline:none;">
            <button id="addMediaPathBtn" class="btn-action" style="background:var(--accent-ruby); color:#fff; border:none;">+ Add Path</button>
          </div>
        </div>

        <div style="border-top:1px solid var(--border-light); padding-top:16px; margin-top:20px;">
          <div style="font-size:13px; font-weight:800; color:var(--text-main); margin-bottom:4px;">Clean Database Recreation</div>
          <p style="color:var(--text-muted); font-size:12px; margin-bottom:12px;">
            Wipe the database clean and re-index all mounted paths from scratch.
          </p>
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <button onclick="recreateDatabase()" class="btn-action" style="background:#ef4444; color:#fff; border:none; padding:8px 14px;">⚠️ Recreate Database</button>
            <button id="saveSettingsBtn" class="btn-primary" style="padding:8px 20px;">Save Settings</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div id="toastNotification" class="toast-notification"></div>

  <script src="/js/countries.js"></script>
  <script src="/js/api.js"></script>
  <script src="/js/lightbox.js"></script>
  <script src="/js/app.js"></script>
</body>
</html>
`);

// 2. client/js/api.js
writeFile('client/js/api.js', `/**
 * TwistysArchive API Client Interface (Port 3003)
 */
const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    return res.json();
  },

  async getConfig() {
    const res = await fetch('/api/config');
    return res.json();
  },

  async saveConfig(cfg) {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfg)
    });
    return res.json();
  },

  async triggerScan() {
    const res = await fetch('/api/scan', { method: 'POST' });
    return res.json();
  },

  async getModels({ search, sortBy, bustType, hairColor } = {}) {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (sortBy) params.append('sortBy', sortBy);
    if (bustType && bustType !== 'all') params.append('bustType', bustType);
    if (hairColor && hairColor !== 'all') params.append('hairColor', hairColor);
    const res = await fetch(\`/api/models?\${params.toString()}\`);
    return res.json();
  },

  async getModelBySlug(slug) {
    const res = await fetch(\`/api/models/\${encodeURIComponent(slug)}\`);
    if (!res.ok) throw new Error('Model not found');
    return res.json();
  },

  async getSets({ subBrand, type, search, sortBy, limit, offset } = {}) {
    const params = new URLSearchParams();
    if (subBrand && subBrand !== 'all') params.append('subBrand', subBrand);
    if (type && type !== 'all') params.append('type', type);
    if (search) params.append('search', search);
    if (sortBy) params.append('sortBy', sortBy);
    if (limit) params.append('limit', limit);
    if (offset) params.append('offset', offset);
    const res = await fetch(\`/api/sets?\${params.toString()}\`);
    return res.json();
  },

  async getSetBySlug(slug) {
    const res = await fetch(\`/api/sets/\${encodeURIComponent(slug)}\`);
    if (!res.ok) throw new Error('Set not found');
    return res.json();
  },

  async getAwardsMatrix() {
    const res = await fetch('/api/awards/matrix');
    return res.json();
  },

  async getHallOfFame() {
    const res = await fetch('/api/awards/hall-of-fame');
    return res.json();
  },

  async recreateDatabase() {
    const res = await fetch('/api/database/recreate', { method: 'POST' });
    return res.json();
  }
};
`);

// 3. client/js/countries.js
writeFile('client/js/countries.js', `/**
 * Country definitions with emoji flags
 */
const COUNTRY_FLAGS = {
  'US': { name: 'United States', flag: '🇺🇸' },
  'CA': { name: 'Canada', flag: '🇨🇦' },
  'GB': { name: 'United Kingdom', flag: '🇬🇧' },
  'CZ': { name: 'Czech Republic', flag: '🇨🇿' },
  'HU': { name: 'Hungary', flag: '🇭🇺' },
  'RU': { name: 'Russia', flag: '🇷🇺' },
  'UA': { name: 'Ukraine', flag: '🇺🇦' },
  'LV': { name: 'Latvia', flag: '🇱🇻' },
  'DE': { name: 'Germany', flag: '🇩🇪' },
  'FR': { name: 'France', flag: '🇫🇷' },
  'ES': { name: 'Spain', flag: '🇪🇸' },
  'IT': { name: 'Italy', flag: '🇮🇹' }
};
`);

// 4. client/js/lightbox.js
writeFile('client/js/lightbox.js', `/**
 * Twistys Lightbox & Slideshow Viewer
 */
class LightboxViewer {
  constructor() {
    this.modal = document.getElementById('lightboxModal');
    this.img = document.getElementById('lbMainImage');
    this.title = document.getElementById('lbSetTitle');
    this.counter = document.getElementById('lbCounter');
    this.filmstrip = document.getElementById('lbFilmstrip');
    this.items = [];
    this.currentIndex = 0;
    this.zoomLevel = 1;
    this.slideshowTimer = null;
    this.initEvents();
  }

  initEvents() {
    const closeBtn = document.getElementById('lbCloseBtn');
    const prevBtn = document.getElementById('lbPrevBtn');
    const nextBtn = document.getElementById('lbNextBtn');
    const overlay = document.getElementById('lightboxOverlay');
    const zoomIn = document.getElementById('lbZoomInBtn');
    const zoomOut = document.getElementById('lbZoomOutBtn');
    const slideshowBtn = document.getElementById('lbSlideshowBtn');

    if (closeBtn) closeBtn.onclick = () => this.close();
    if (overlay) overlay.onclick = () => this.close();
    if (prevBtn) prevBtn.onclick = () => this.prev();
    if (nextBtn) nextBtn.onclick = () => this.next();
    if (zoomIn) zoomIn.onclick = () => this.zoom(0.25);
    if (zoomOut) zoomOut.onclick = () => this.zoom(-0.25);
    if (slideshowBtn) slideshowBtn.onclick = () => this.toggleSlideshow();

    window.addEventListener('keydown', (e) => {
      if (this.modal.style.display === 'none') return;
      if (e.key === 'Escape') this.close();
      if (e.key === 'ArrowLeft') this.prev();
      if (e.key === 'ArrowRight') this.next();
      if (e.key === ' ') {
        e.preventDefault();
        this.toggleSlideshow();
      }
    });
  }

  open(items, startIndex = 0, title = '') {
    if (!items || items.length === 0) return;
    this.items = items;
    this.currentIndex = startIndex;
    if (this.title) this.title.textContent = title;
    this.modal.style.display = 'flex';
    this.updateImage();
  }

  close() {
    this.modal.style.display = 'none';
    if (this.slideshowTimer) clearInterval(this.slideshowTimer);
    this.slideshowTimer = null;
  }

  updateImage() {
    const item = this.items[this.currentIndex];
    if (!item) return;
    this.img.src = item.url || item.thumb_path || item.file_path;
    if (this.counter) this.counter.textContent = \`\${this.currentIndex + 1} / \${this.items.length}\`;
    this.zoomLevel = 1;
    this.img.style.transform = 'scale(1)';
  }

  next() {
    this.currentIndex = (this.currentIndex + 1) % this.items.length;
    this.updateImage();
  }

  prev() {
    this.currentIndex = (this.currentIndex - 1 + this.items.length) % this.items.length;
    this.updateImage();
  }

  zoom(delta) {
    this.zoomLevel = Math.max(0.5, Math.min(3.5, this.zoomLevel + delta));
    this.img.style.transform = \`scale(\${this.zoomLevel})\`;
  }

  toggleSlideshow() {
    const btn = document.getElementById('lbSlideshowBtn');
    if (this.slideshowTimer) {
      clearInterval(this.slideshowTimer);
      this.slideshowTimer = null;
      if (btn) btn.textContent = '▶ Play';
    } else {
      this.slideshowTimer = setInterval(() => this.next(), 3000);
      if (btn) btn.textContent = '⏸ Pause';
    }
  }
}

window.lightbox = new LightboxViewer();
`);

console.log('[Scaffold] Frontend HTML and support scripts created.');
