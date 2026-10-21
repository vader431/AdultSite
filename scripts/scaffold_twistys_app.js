/**
 * Scaffold Twistys Styles & Main Application Logic
 * Featuring the Signature Glossy Light Pop Design System (Default) + Midnight Plum Theme Toggle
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

// 1. client/css/styles.css
writeFile('client/css/styles.css', `/* ==========================================================================
   TWISTYS ARCHIVE — SIGNATURE GLOSSY LIGHT POP DESIGN SYSTEM (Official Default)
   ========================================================================== */

:root,
body.theme-light {
  --bg-primary: #f8fafc;
  --bg-secondary: #ffffff;
  --bg-tertiary: #f1f5f9;
  --bg-surface: #ffffff;
  --bg-glass: rgba(255, 255, 255, 0.88);
  --bg-glass-card: rgba(255, 255, 255, 0.95);

  --accent-ruby: #e11d48;          /* Twistys signature hot raspberry pink */
  --accent-ruby-glow: rgba(225, 29, 72, 0.25);
  --accent-fuchsia: #db2777;       /* Candy pop pink */
  --accent-fuchsia-glow: rgba(219, 39, 119, 0.22);
  --accent-gold: #d97706;          /* Rich gold for laurels and crowns */
  --accent-gold-glow: rgba(217, 119, 6, 0.28);
  --accent-cyan: #0284c7;

  --text-main: #0f172a;            /* Crisp slate-900 */
  --text-muted: #475569;           /* Slate-600 */
  --text-dim: #94a3b8;             /* Slate-400 */

  --border-light: rgba(0, 0, 0, 0.08);
  --border-accent: rgba(225, 29, 72, 0.25);
  --border-gold: rgba(217, 119, 6, 0.35);

  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 18px;
  --radius-full: 9999px;

  --shadow-card: 0 4px 14px rgba(0, 0, 0, 0.05), 0 1px 3px rgba(0, 0, 0, 0.04);
  --shadow-card-hover: 0 18px 32px -4px rgba(225, 29, 72, 0.14), 0 8px 16px -4px rgba(0, 0, 0, 0.06);
  --shadow-glow: 0 4px 20px var(--accent-ruby-glow);
  --transition-fast: 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  --transition-smooth: 0.35s cubic-bezier(0.16, 1, 0.3, 1);
}

/* Midnight Plum Dark Theme (Alternate) */
body.theme-plum,
body.theme-dark {
  --bg-primary: #0e0a14;
  --bg-secondary: #161220;
  --bg-tertiary: #1f182c;
  --bg-surface: #281f38;
  --bg-glass: rgba(22, 18, 32, 0.85);
  --bg-glass-card: rgba(31, 24, 44, 0.75);

  --accent-ruby: #f43f5e;
  --accent-ruby-glow: rgba(244, 63, 94, 0.4);
  --accent-fuchsia: #d946ef;
  --accent-fuchsia-glow: rgba(217, 70, 239, 0.35);
  --accent-gold: #fbbf24;
  --accent-gold-glow: rgba(251, 191, 36, 0.45);
  --accent-cyan: #06b6d4;

  --text-main: #ffffff;
  --text-muted: #cbd5e1;
  --text-dim: #7e8b9b;

  --border-light: rgba(255, 255, 255, 0.08);
  --border-accent: rgba(244, 63, 94, 0.35);
  --border-gold: rgba(251, 191, 36, 0.4);

  --shadow-card: 0 10px 28px rgba(0, 0, 0, 0.55);
  --shadow-card-hover: 0 18px 36px rgba(244, 63, 94, 0.25);
  --shadow-glow: 0 0 25px var(--accent-ruby-glow);
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
  background-color: var(--bg-primary);
  color: var(--text-main);
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  transition: background-color var(--transition-smooth), color var(--transition-smooth);
}

/* Header */
.app-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: var(--bg-glass);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border-light);
  padding: 0 24px;
  height: 68px;
  display: flex;
  align-items: center;
  transition: background var(--transition-smooth), border-color var(--transition-smooth);
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  max-width: 1720px;
  margin: 0 auto;
  gap: 16px;
}

.brand-group { display: flex; align-items: center; gap: 12px; }

.brand-logo {
  text-decoration: none;
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-family: 'Montserrat', sans-serif;
  font-weight: 900;
  letter-spacing: -0.5px;
  font-size: 21px;
}

.logo-accent {
  background: linear-gradient(135deg, var(--accent-ruby) 0%, var(--accent-fuchsia) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.logo-light {
  color: var(--text-main);
  transition: color var(--transition-fast);
}

.logo-badge {
  font-size: 9px;
  font-weight: 800;
  background: rgba(217, 119, 6, 0.12);
  color: var(--accent-gold);
  border: 1px solid var(--border-gold);
  padding: 2px 7px;
  border-radius: var(--radius-full);
  letter-spacing: 1px;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 4px;
}

.nav-item {
  color: var(--text-muted);
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  transition: var(--transition-fast);
  white-space: nowrap;
}

.nav-item:hover {
  color: var(--accent-ruby);
  background: rgba(225, 29, 72, 0.08);
}

.nav-item.active {
  color: #fff;
  background: linear-gradient(135deg, var(--accent-ruby) 0%, var(--accent-fuchsia) 100%);
  border: 1px solid transparent;
  box-shadow: 0 4px 12px var(--accent-ruby-glow);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 12px;
  width: 15px;
  height: 15px;
  color: var(--text-dim);
  pointer-events: none;
}

.search-box input {
  background: var(--bg-tertiary);
  border: 1px solid var(--border-light);
  color: var(--text-main);
  padding: 8px 32px 8px 34px;
  border-radius: var(--radius-full);
  font-size: 13px;
  width: 220px;
  transition: var(--transition-fast);
  outline: none;
}

.search-box input:focus {
  background: var(--bg-secondary);
  border-color: var(--accent-ruby);
  width: 280px;
  box-shadow: 0 0 0 3px var(--accent-ruby-glow);
}

.search-clear-btn {
  position: absolute;
  right: 10px;
  background: none;
  border: none;
  color: var(--text-dim);
  font-size: 16px;
  cursor: pointer;
}

.btn-action {
  background: var(--bg-secondary);
  border: 1px solid var(--border-light);
  color: var(--text-main);
  padding: 7px 12px;
  border-radius: var(--radius-sm);
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: var(--transition-fast);
  box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}

.btn-action:hover {
  border-color: var(--accent-ruby);
  color: var(--accent-ruby);
  background: rgba(225, 29, 72, 0.06);
}

.btn-action svg { width: 15px; height: 15px; }

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.btn-theme-toggle {
  font-size: 13px;
  font-weight: 700;
  padding: 7px 14px;
}

/* Main Container */
.app-main {
  flex: 1;
  max-width: 1720px;
  width: 100%;
  margin: 0 auto;
  padding: 28px 24px 60px;
}

/* Hero Section */
.hero-banner {
  position: relative;
  border-radius: var(--radius-lg);
  overflow: hidden;
  margin-bottom: 36px;
  background: #0f172a;
  border: 1px solid var(--border-light);
  min-height: 420px;
  display: flex;
  align-items: flex-end;
  box-shadow: var(--shadow-card);
}

.hero-backdrop {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.65;
  filter: saturate(1.15);
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.15) 0%, rgba(15, 23, 42, 0.88) 100%);
}

.hero-content {
  position: relative;
  z-index: 2;
  padding: 40px;
  max-width: 850px;
}

.hero-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(135deg, var(--accent-ruby) 0%, var(--accent-fuchsia) 100%);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: var(--radius-sm);
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-bottom: 12px;
}

.hero-title {
  font-size: 34px;
  font-weight: 800;
  color: #fff;
  margin-bottom: 12px;
  line-height: 1.2;
}

.hero-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.85);
  margin-bottom: 16px;
}

.hero-actions { display: flex; gap: 12px; }

.btn-primary {
  background: linear-gradient(135deg, var(--accent-ruby) 0%, var(--accent-fuchsia) 100%);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  padding: 10px 22px;
  border-radius: var(--radius-sm);
  text-decoration: none;
  cursor: pointer;
  border: none;
  transition: var(--transition-fast);
  box-shadow: 0 4px 16px var(--accent-ruby-glow);
}

.btn-primary:hover {
  filter: brightness(1.1);
  transform: translateY(-2px);
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  padding: 10px 18px;
  border-radius: var(--radius-sm);
  text-decoration: none;
  cursor: pointer;
  transition: var(--transition-fast);
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.3);
}

/* Sections & Grids */
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
  margin-top: 36px;
}

.section-title {
  font-size: 22px;
  font-weight: 800;
  display: flex;
  align-items: baseline;
  gap: 10px;
  color: var(--text-main);
}

.section-count {
  font-size: 13px;
  color: var(--text-dim);
  font-weight: 500;
}

.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 22px;
}

/* Set Cards */
.set-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
  position: relative;
  text-decoration: none;
  color: inherit;
  box-shadow: var(--shadow-card);
}

.set-card:hover {
  transform: translateY(-5px);
  border-color: var(--accent-ruby);
  box-shadow: var(--shadow-card-hover);
}

.set-card-thumb-wrap {
  position: relative;
  aspect-ratio: 16 / 10;
  background: #0f172a;
  overflow: hidden;
}

.set-card-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s ease;
}

.set-card:hover .set-card-thumb { transform: scale(1.04); }

/* 5-Point Hover Video Scrubber */
.si-indicator {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 4px;
  display: flex;
  gap: 2px;
  background: rgba(0, 0, 0, 0.6);
  opacity: 0;
  transition: opacity 0.2s ease;
  z-index: 3;
}

.set-card:hover .si-indicator { opacity: 1; }

.si-segment {
  flex: 1;
  background: rgba(255, 255, 255, 0.25);
  border-radius: 2px;
  transition: background 0.15s ease;
}

.si-segment.active {
  background: var(--accent-gold);
  box-shadow: 0 0 8px var(--accent-gold-glow);
}

.totm-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid var(--accent-gold);
  color: #b45309;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: var(--radius-sm);
  backdrop-filter: blur(8px);
  box-shadow: 0 2px 8px rgba(0,0,0,0.12);
  z-index: 2;
}

.brand-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(0, 0, 0, 0.08);
  color: var(--accent-ruby);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  text-transform: uppercase;
  box-shadow: 0 2px 8px rgba(0,0,0,0.12);
  z-index: 2;
}

.set-card-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.set-card-title {
  color: var(--text-main);
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.set-card-meta {
  font-size: 12px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Treat of the Month Calendar Matrix View */
.matrix-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 22px;
}

.matrix-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-gold);
  border-radius: var(--radius-md);
  overflow: hidden;
  padding: 18px;
  box-shadow: var(--shadow-card);
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
}

.matrix-card:hover {
  transform: translateY(-4px);
  border-color: var(--accent-gold);
  box-shadow: var(--shadow-card-hover);
}

.matrix-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.matrix-date {
  font-size: 16px;
  font-weight: 800;
  color: var(--accent-gold);
}

.matrix-avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid var(--accent-gold);
  box-shadow: 0 0 10px var(--accent-gold-glow);
}

/* Models Directory */
.models-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 20px;
}

.model-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  overflow: hidden;
  text-decoration: none;
  color: inherit;
  box-shadow: var(--shadow-card);
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
  display: flex;
  flex-direction: column;
}

.model-card:hover {
  transform: translateY(-5px);
  border-color: var(--accent-ruby);
  box-shadow: var(--shadow-card-hover);
}

.model-avatar-wrap {
  aspect-ratio: 1 / 1;
  background: var(--bg-tertiary);
  overflow: hidden;
  position: relative;
}

.model-avatar-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s ease;
}

.model-card:hover .model-avatar-wrap img { transform: scale(1.05); }

.model-card-body {
  padding: 14px;
  display: flex;
  flex-direction: column;
}

.model-card-name {
  font-size: 16px;
  font-weight: 800;
  color: var(--text-main);
  margin-bottom: 4px;
}

.model-card-specs {
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.4;
}

/* S/A/B/C/D Tier List Builder */
.tier-row {
  display: flex;
  background: var(--bg-secondary);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  margin-bottom: 12px;
  min-height: 90px;
  overflow: hidden;
  box-shadow: var(--shadow-card);
}

.tier-label {
  width: 90px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  font-weight: 900;
  color: #fff;
  flex-shrink: 0;
}

.tier-s { background: #e11d48; }
.tier-a { background: #f97316; }
.tier-b { background: #eab308; }
.tier-c { background: #10b981; }
.tier-d { background: #3b82f6; }

.tier-dropzone {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  flex-wrap: wrap;
  background: var(--bg-tertiary);
}

/* Modals */
.lightbox-modal,
.settings-modal {
  position: fixed;
  inset: 0;
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
}

.lightbox-overlay,
.settings-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.88);
  backdrop-filter: blur(8px);
}

.settings-dialog {
  position: relative;
  z-index: 2;
  background: var(--bg-secondary);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  max-width: 600px;
  width: 90%;
  padding: 26px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  color: var(--text-main);
}

.settings-dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.lb-btn-close {
  background: none;
  border: none;
  color: var(--text-dim);
  font-size: 24px;
  cursor: pointer;
}

.lb-btn-close:hover { color: var(--text-main); }

.toast-notification {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background: var(--bg-secondary);
  border: 1px solid var(--accent-ruby);
  color: var(--text-main);
  padding: 12px 20px;
  border-radius: var(--radius-md);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
  opacity: 0;
  transform: translateY(20px);
  transition: opacity 0.3s ease, transform 0.3s ease;
  pointer-events: none;
  z-index: 1000;
}

.toast-notification.show {
  opacity: 1;
  transform: translateY(0);
}
`);

// 2. client/js/app.js
writeFile('client/js/app.js', `/**
 * TwistysArchive Main Application Controller
 * Supports Signature Glossy Light Pop (Default) & Midnight Plum (Dark)
 */

function showToast(msg) {
  let t = document.getElementById('toastNotification');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toastNotification';
    t.className = 'toast-notification';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

// Theme Switcher Logic
function initTheme() {
  const saved = localStorage.getItem('twistys_theme') || 'theme-light';
  applyTheme(saved);

  const toggleBtn = document.getElementById('themeToggleBtn');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const isLight = document.body.classList.contains('theme-light');
      const next = isLight ? 'theme-plum' : 'theme-light';
      applyTheme(next);
      showToast(\`Switched to \${next === 'theme-light' ? 'Signature Light Pop' : 'Midnight Plum'} theme\`);
    });
  }
}

function applyTheme(theme) {
  document.body.classList.remove('theme-light', 'theme-plum', 'theme-dark');
  document.body.classList.add(theme);
  document.documentElement.className = theme;
  localStorage.setItem('twistys_theme', theme);

  const icon = document.getElementById('themeToggleIcon');
  const text = document.getElementById('themeToggleText');
  if (icon && text) {
    if (theme === 'theme-light') {
      icon.textContent = '🌙';
      text.textContent = 'Dark';
    } else {
      icon.textContent = '☀️';
      text.textContent = 'Light';
    }
  }
}

// Router
async function handleRoute() {
  const hash = window.location.hash.slice(1) || '/';
  const [pathPart, qs] = hash.split('?');
  const params = new URLSearchParams(qs || '');
  const main = document.getElementById('appMain');

  // Highlight navigation
  document.querySelectorAll('.nav-item').forEach(el => {
    const nav = el.dataset.nav;
    if (pathPart === '/' && nav === 'home') el.classList.add('active');
    else if (pathPart === '/awards/matrix' && nav === 'matrix') el.classList.add('active');
    else if (pathPart === '/hall-of-fame' && nav === 'hof') el.classList.add('active');
    else if (params.get('subBrand') === 'solo' && nav === 'solo') el.classList.add('active');
    else if (params.get('subBrand') === 'hardcore' && nav === 'hardcore') el.classList.add('active');
    else if (params.get('subBrand') === 'when_girls_play' && nav === 'wgp') el.classList.add('active');
    else if (pathPart === '/models' && nav === 'models') el.classList.add('active');
    else if (pathPart === '/tier-list' && nav === 'tierlist') el.classList.add('active');
    else if (pathPart === '/favorites' && nav === 'favorites') el.classList.add('active');
    else el.classList.remove('active');
  });

  try {
    if (pathPart === '/' || pathPart === '') {
      await renderHome(main);
    } else if (pathPart === '/awards/matrix') {
      await renderAwardsMatrix(main);
    } else if (pathPart === '/hall-of-fame') {
      await renderHallOfFame(main);
    } else if (pathPart === '/sets') {
      await renderSets(main, params.get('subBrand'), params.get('type'), params.get('search'));
    } else if (pathPart.startsWith('/sets/')) {
      const slug = pathPart.replace('/sets/', '');
      await renderSetDetail(main, slug);
    } else if (pathPart === '/models') {
      await renderModels(main, params.get('bustType'), params.get('search'));
    } else if (pathPart.startsWith('/models/')) {
      const slug = pathPart.replace('/models/', '');
      await renderModelDetail(main, slug);
    } else if (pathPart === '/tier-list') {
      await renderTierList(main);
    } else if (pathPart === '/favorites') {
      await renderFavorites(main);
    } else {
      await renderHome(main);
    }
  } catch (err) {
    console.error('Route error:', err);
    main.innerHTML = \`<div class="loader-container"><h2>Error Loading Page</h2><p>\${err.message}</p></div>\`;
  }
}

// 1. Home View
async function renderHome(container) {
  const [stats, sets, awards] = await Promise.all([
    API.getStats(),
    API.getSets({ limit: 12 }),
    API.getAwardsMatrix()
  ]);

  const featured = sets[0] || {};
  const totmSets = sets.filter(s => s.is_totm);

  container.innerHTML = \`
    <!-- Hero Banner -->
    <section class="hero-banner">
      <img src="\${featured.cover_image || '/assets/demo/covers/tori_101.webp'}" alt="\${featured.title}" class="hero-backdrop">
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <span class="hero-tag">👑 Featured Twistys Release</span>
        <h1 class="hero-title">\${featured.title || 'Tori Black - Crowned Treat of the Year'}</h1>
        <div class="hero-meta">
          <span>By \${featured.model_name || 'Tori Black'}</span>
          <span>•</span>
          <span>\${featured.resolution || '4K UHD'}</span>
          <span>•</span>
          <span>\${featured.release_date || '2025-10-15'}</span>
        </div>
        <div class="hero-actions">
          <a href="#/sets/\${featured.slug}" class="btn-primary">▶ Watch Release</a>
          <a href="#/awards/matrix" class="btn-secondary">👑 View TOTM Calendar Matrix</a>
        </div>
      </div>
    </section>

    <!-- Treat of the Month Spotlight -->
    <section>
      <div class="section-header">
        <h2 class="section-title">Treat of the Month Winners <span class="section-count">Historical Champions</span></h2>
        <a href="#/awards/matrix" style="color:var(--accent-gold); font-size:13px; font-weight:700; text-decoration:none;">View Full 2000–2026 Matrix &rarr;</a>
      </div>
      <div class="media-grid">
        \${totmSets.map(s => createSetCardHtml(s)).join('')}
      </div>
    </section>

    <!-- Latest Studio Drops with 5-Point Hover Scrubber -->
    <section>
      <div class="section-header">
        <h2 class="section-title">Latest Studio Drops <span class="section-count">4K Cinema & Stills</span></h2>
        <a href="#/sets" style="color:var(--accent-ruby); font-size:13px; font-weight:700; text-decoration:none;">Explore All Releases &rarr;</a>
      </div>
      <div class="media-grid">
        \${sets.map(s => createSetCardHtml(s)).join('')}
      </div>
    </section>
  \`;

  attachScrubberEvents();
}

// 2. Treat of the Month Matrix View
async function renderAwardsMatrix(container) {
  const awards = await API.getAwardsMatrix();
  container.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">👑 Treat of the Month & Year Calendar Matrix</h2>
      <span class="section-count">Historical Archive: 2000–2026</span>
    </div>
    <p style="color:var(--text-muted); font-size:14px; margin-bottom:24px;">
      Explore crowned monthly award winners and Treat of the Year queens across Twistys illustrious archive.
    </p>
    <div class="matrix-grid">
      \${awards.map(a => \`
        <div class="matrix-card">
          <div class="matrix-header">
            <span class="matrix-date">\${a.year}\${a.month ? ' - ' + String(a.month).padStart(2, '0') : ' (TOTY)'}</span>
            <span style="font-size:20px;">\${a.type === 'toty' ? '🏆' : '👑'}</span>
          </div>
          <div style="display:flex; align-items:center; gap:14px; margin-bottom:12px;">
            <img src="\${a.model_avatar || '/assets/demo/avatars/tori-black.webp'}" alt="\${a.model_name}" class="matrix-avatar">
            <div>
              <a href="#/models/\${a.model_slug}" style="color:var(--text-main); font-weight:800; font-size:16px; text-decoration:none;">\${a.model_name}</a>
              <div style="color:var(--accent-gold); font-size:12px; font-weight:700;">\${a.title}</div>
            </div>
          </div>
          \${a.set_slug ? \`
            <a href="#/sets/\${a.set_slug}" style="display:block; font-size:12px; color:var(--accent-ruby); font-weight:600; text-decoration:none; margin-top:8px;">
              🎬 Watch Winning Shoot &rarr;
            </a>
          \` : ''}
        </div>
      \`).join('')}
    </div>
  \`;
}

// 3. Hall of Fame Showcase View
async function renderHallOfFame(container) {
  const legends = await API.getHallOfFame();
  container.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">🏆 Twistys Hall of Fame Royalty</h2>
      <span class="section-count">\${legends.length} Crowned Legends</span>
    </div>
    <p style="color:var(--text-muted); font-size:14px; margin-bottom:24px;">
      Permanent tribute to the most iconic, multi-award-winning stars who defined Twistys glamour.
    </p>
    <div class="media-grid">
      \${legends.map(m => \`
        <div class="set-card" style="padding:22px; border-color:var(--border-gold);">
          <div style="display:flex; align-items:center; gap:16px; margin-bottom:14px;">
            <img src="\${m.avatar_url || '/assets/demo/avatars/tori-black.webp'}" style="width:72px; height:72px; border-radius:50%; border:2px solid var(--accent-gold); object-fit:cover;">
            <div>
              <h3 style="font-size:18px; font-weight:800; color:var(--text-main);">\${m.name} \${m.country_flag || ''}</h3>
              <div style="color:var(--accent-gold); font-size:12px; font-weight:700;">
                👑 \${m.totm_count}x TOTM \${m.is_toty_winner ? '• 🏆 TOTY' : ''}
              </div>
            </div>
          </div>
          <p style="color:var(--text-muted); font-size:13px; line-height:1.5; margin-bottom:14px;">\${m.bio || ''}</p>
          <div style="font-size:12px; color:var(--text-dim); margin-bottom:16px;">
            Bust: \${m.bust_size || 'N/A'} (\${m.bust_type || ''}) • Debut: \${m.debut_year || 'N/A'}
          </div>
          <a href="#/models/\${m.slug}" class="btn-primary" style="text-align:center; display:block;">View VIP Profile</a>
        </div>
      \`).join('')}
    </div>
  \`;
}

// 4. Sets Catalog View
async function renderSets(container, subBrand, type, search) {
  const sets = await API.getSets({ subBrand, type, search });
  const title = subBrand ? \`Twistys \${subBrand.replace(/_/g, ' ').toUpperCase()}\` : 'Twistys Catalog';

  container.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">\${title} <span class="section-count">\${sets.length} Releases</span></h2>
    </div>
    <div class="media-grid">
      \${sets.map(s => createSetCardHtml(s)).join('')}
    </div>
  \`;
  attachScrubberEvents();
}

// 5. Set Detail Page
async function renderSetDetail(container, slug) {
  const s = await API.getSetBySlug(slug);
  container.innerHTML = \`
    <div style="max-width:1100px; margin:0 auto;">
      <a href="#/sets" style="color:var(--accent-ruby); text-decoration:none; font-weight:700; font-size:13px; display:inline-block; margin-bottom:18px;">&larr; Back to Releases</a>
      
      <div style="position:relative; aspect-ratio:16/9; background:#0f172a; border-radius:var(--radius-lg); overflow:hidden; margin-bottom:24px; box-shadow:var(--shadow-card);">
        <img src="\${s.cover_image || '/assets/demo/covers/tori_101.webp'}" style="width:100%; height:100%; object-fit:cover;">
        <div style="position:absolute; inset:0; background:rgba(0,0,0,0.3); display:flex; align-items:center; justify-content:center;">
          <button onclick="showToast('Playing full 4K UHD video stream...')" class="btn-primary" style="font-size:16px; padding:14px 28px;">
            ▶ Play Full Feature (\${s.resolution || '4K UHD'})
          </button>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:20px; gap:20px; flex-wrap:wrap;">
        <div>
          <h1 style="font-size:28px; font-weight:800; color:var(--text-main); margin-bottom:8px;">\${s.title}</h1>
          <div style="display:flex; gap:12px; color:var(--text-muted); font-size:14px; align-items:center;">
            <span>By <a href="#/models/\${s.model_slug}" style="color:var(--accent-ruby); font-weight:700; text-decoration:none;">\${s.model_name}</a></span>
            <span>•</span>
            <span>\${s.release_date || '2025'}</span>
            <span>•</span>
            <span>\${s.resolution || '4K UHD'}</span>
            \${s.is_totm ? '<span style="color:var(--accent-gold); font-weight:700;">👑 TOTM Winner</span>' : ''}
          </div>
        </div>
        <button onclick="toggleFavorite('\${s.slug}')" class="btn-action">★ Add to Favorites</button>
      </div>

      <p style="color:var(--text-muted); font-size:15px; line-height:1.6; margin-bottom:30px;">
        \${s.description || 'High-definition glamour production from Twistys studio vault.'}
      </p>

      <div class="section-header">
        <h3 class="section-title">Co-Stars & Performers</h3>
      </div>
      <div style="display:flex; gap:14px; margin-bottom:30px; flex-wrap:wrap;">
        \${(s.models || []).map(m => \`
          <a href="#/models/\${m.slug}" style="display:flex; align-items:center; gap:10px; background:var(--bg-secondary); border:1px solid var(--border-light); padding:8px 16px; border-radius:var(--radius-full); text-decoration:none; color:var(--text-main); font-weight:700; box-shadow:var(--shadow-card);">
            <span>\${m.country_flag || '👑'}</span>
            <span>\${m.name}</span>
          </a>
        \`).join('')}
      </div>
    </div>
  \`;
}

// 6. Models Directory View
async function renderModels(container, bustType, search) {
  const models = await API.getModels({ bustType, search });
  container.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">Twistys Models & Queens <span class="section-count">\${models.length} Beauties</span></h2>
    </div>

    <!-- Filter Pills -->
    <div style="display:flex; gap:10px; margin-bottom:24px; flex-wrap:wrap;">
      <a href="#/models" class="btn-action" style="\${!bustType ? 'border-color:var(--accent-ruby); color:var(--accent-ruby);' : ''}">All Babes</a>
      <a href="#/models?bustType=Natural" class="btn-action" style="\${bustType === 'Natural' ? 'border-color:var(--accent-ruby); color:var(--accent-ruby);' : ''}">🌸 Natural</a>
      <a href="#/models?bustType=Enhanced" class="btn-action" style="\${bustType === 'Enhanced' ? 'border-color:var(--accent-ruby); color:var(--accent-ruby);' : ''}">💥 Enhanced</a>
    </div>

    <div class="models-grid">
      \${models.map(m => \`
        <a href="#/models/\${m.slug}" class="model-card">
          <div class="model-avatar-wrap">
            <img src="\${m.avatar_url || '/assets/demo/avatars/tori-black.webp'}" alt="\${m.name}">
            \${m.is_toty_winner ? '<span class="totm-badge" style="top:10px; right:10px;">🏆 TOTY</span>' : (m.totm_count ? \`<span class="totm-badge" style="top:10px; right:10px;">👑 \${m.totm_count}x</span>\` : '')}
          </div>
          <div class="model-card-body">
            <h3 class="model-card-name">\${m.name} \${m.country_flag || ''}</h3>
            <div class="model-card-specs">
              Bust: \${m.bust_size || 'N/A'} (\${m.bust_type || ''})<br>
              Hair: \${m.hair_color || 'N/A'} • Debut: \${m.debut_year || 'N/A'}
            </div>
          </div>
        </a>
      \`).join('')}
    </div>
  \`;
}

// 7. Model Detail Profile Page
async function renderModelDetail(container, slug) {
  const m = await API.getModelBySlug(slug);
  container.innerHTML = \`
    <div style="max-width:1100px; margin:0 auto;">
      <a href="#/models" style="color:var(--accent-ruby); text-decoration:none; font-weight:700; font-size:13px; display:inline-block; margin-bottom:18px;">&larr; Back to Models</a>

      <div style="display:flex; gap:24px; background:var(--bg-secondary); border:1px solid var(--border-light); padding:28px; border-radius:var(--radius-lg); margin-bottom:30px; box-shadow:var(--shadow-card); flex-wrap:wrap;">
        <img src="\${m.avatar_url || '/assets/demo/avatars/tori-black.webp'}" style="width:140px; height:140px; border-radius:50%; object-fit:cover; border:3px solid var(--accent-gold);">
        <div style="flex:1;">
          <h1 style="font-size:30px; font-weight:800; color:var(--text-main); margin-bottom:6px;">\${m.name} \${m.country_flag || ''}</h1>
          <div style="color:var(--accent-gold); font-size:14px; font-weight:700; margin-bottom:12px;">
            👑 \${m.totm_count || 0}x Treat of the Month Winner \${m.is_toty_winner ? '• 🏆 Crowned Treat of the Year' : ''}
          </div>
          <p style="color:var(--text-muted); font-size:14px; line-height:1.5; margin-bottom:16px;">\${m.bio || ''}</p>
          <div style="display:flex; gap:18px; font-size:13px; color:var(--text-dim); flex-wrap:wrap;">
            <span>Bust: <strong style="color:var(--text-main);">\${m.bust_size || 'N/A'} (\${m.bust_type || ''})</strong></span>
            <span>Hair: <strong style="color:var(--text-main);">\${m.hair_color || 'N/A'}</strong></span>
            <span>Eyes: <strong style="color:var(--text-main);">\${m.eye_color || 'N/A'}</strong></span>
            <span>Height: <strong style="color:var(--text-main);">\${m.height || 'N/A'}</strong></span>
            <span>Debut: <strong style="color:var(--text-main);">\${m.debut_year || 'N/A'}</strong></span>
          </div>
        </div>
      </div>

      <div class="section-header">
        <h3 class="section-title">Releases by \${m.name} <span class="section-count">\${(m.recent_sets || []).length} Sets</span></h3>
      </div>
      <div class="media-grid">
        \${(m.recent_sets || []).map(s => createSetCardHtml(s)).join('')}
      </div>
    </div>
  \`;
  attachScrubberEvents();
}

// 8. Tier List Builder View
async function renderTierList(container) {
  const models = await API.getModels({});
  container.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">⭐ Twistys Royalty Tier List</h2>
      <button onclick="showToast('Tier list state saved locally!')" class="btn-primary">Save Tier List</button>
    </div>
    <p style="color:var(--text-muted); font-size:14px; margin-bottom:20px;">
      Drag and drop performers from the pool into custom tiers (S, A, B, C, D) to rank your personal favorites.
    </p>
    <div style="margin-bottom:24px;">
      <div class="tier-row"><div class="tier-label tier-s">S</div><div class="tier-dropzone" id="tier-s"></div></div>
      <div class="tier-row"><div class="tier-label tier-a">A</div><div class="tier-dropzone" id="tier-a"></div></div>
      <div class="tier-row"><div class="tier-label tier-b">B</div><div class="tier-dropzone" id="tier-b"></div></div>
      <div class="tier-row"><div class="tier-label tier-c">C</div><div class="tier-dropzone" id="tier-c"></div></div>
      <div class="tier-row"><div class="tier-label tier-d">D</div><div class="tier-dropzone" id="tier-d"></div></div>
    </div>
    <h3 style="font-size:18px; margin-bottom:12px; color:var(--text-main);">Performers Pool:</h3>
    <div style="display:flex; gap:10px; flex-wrap:wrap; padding:16px; background:var(--bg-secondary); border-radius:var(--radius-md); border:1px solid var(--border-light); box-shadow:var(--shadow-card);">
      \${models.map(m => \`
        <div draggable="true" ondragstart="event.dataTransfer.setData('text/plain', '\${m.name}')" style="cursor:grab; background:var(--bg-tertiary); padding:6px 14px; border-radius:6px; font-weight:700; font-size:13px; color:var(--text-main); border:1px solid var(--border-light);">
          \${m.name}
        </div>
      \`).join('')}
    </div>
  \`;
}

// 9. Favorites View
async function renderFavorites(container) {
  const sets = await API.getSets({ limit: 6 });
  container.innerHTML = \`
    <div class="section-header">
      <h2 class="section-title">★ Your Twistys Favorites</h2>
      <span class="section-count">\${sets.length} Releases</span>
    </div>
    <div class="media-grid">
      \${sets.map(s => createSetCardHtml(s)).join('')}
    </div>
  \`;
  attachScrubberEvents();
}

// Helper for Set Card with 5-Point Hover Scrubber
function createSetCardHtml(s) {
  return \`
    <a href="#/sets/\${s.slug}" class="set-card" data-slug="\${s.slug}">
      <div class="set-card-thumb-wrap">
        <img src="\${s.cover_image || '/assets/demo/covers/tori_101.webp'}" alt="\${s.title}" class="set-card-thumb">
        \${s.is_totm ? '<span class="totm-badge">👑 TOTM</span>' : ''}
        <span class="brand-badge">\${s.sub_brand || 'solo'}</span>
        <!-- 5-Point Indicator -->
        <div class="si-indicator">
          <div class="si-segment active"></div>
          <div class="si-segment"></div>
          <div class="si-segment"></div>
          <div class="si-segment"></div>
          <div class="si-segment"></div>
        </div>
      </div>
      <div class="set-card-body">
        <h4 class="set-card-title">\${s.title}</h4>
        <div class="set-card-meta">
          <span>By \${s.model_name || 'Performer'}</span>
          <span>•</span>
          <span>★ \${s.rating || '5.0'}</span>
        </div>
      </div>
    </a>
  \`;
}

// 5-Point Scrubber Hover Logic
function attachScrubberEvents() {
  document.querySelectorAll('.set-card').forEach(card => {
    const wrap = card.querySelector('.set-card-thumb-wrap');
    const img = card.querySelector('.set-card-thumb');
    const segments = card.querySelectorAll('.si-segment');
    if (!wrap || !img) return;

    const originalSrc = img.src;

    wrap.addEventListener('mousemove', (e) => {
      const rect = wrap.getBoundingClientRect();
      const pct = (e.clientX - rect.left) / rect.width;
      const zone = Math.min(4, Math.max(0, Math.floor(pct * 5)));
      segments.forEach((seg, idx) => seg.classList.toggle('active', idx === zone));
    });

    wrap.addEventListener('mouseleave', () => {
      img.src = originalSrc;
      segments.forEach((seg, idx) => seg.classList.toggle('active', idx === 0));
    });
  });
}

// Settings Modal Logic
function initSettings() {
  const modal = document.getElementById('settingsModal');
  const closeBtn = document.getElementById('settingsCloseBtn');
  const overlay = document.getElementById('settingsOverlay');
  const settingsBtn = document.getElementById('settingsBtn');
  const listEl = document.getElementById('settingsMediaPathsList');
  const addBtn = document.getElementById('addMediaPathBtn');
  const inputEl = document.getElementById('newMediaPathInput');
  const saveBtn = document.getElementById('saveSettingsBtn');
  if (!modal || !settingsBtn) return;

  let currentConfig = null;

  async function openSettings() {
    try {
      currentConfig = await API.getConfig();
      renderPathsList();
      modal.style.display = 'flex';
    } catch (err) {
      showToast('Error loading configuration: ' + err.message);
    }
  }

  function closeSettings() {
    modal.style.display = 'none';
  }

  function renderPathsList() {
    if (!listEl || !currentConfig) return;
    const paths = currentConfig.mediaPaths || [];
    if (paths.length === 0) {
      listEl.innerHTML = '<div style="color:var(--text-dim); font-size:12px; font-style:italic;">No media folders configured yet.</div>';
      return;
    }
    listEl.innerHTML = paths.map((p, idx) => \`
      <div style="display:flex; align-items:center; justify-content:space-between; background:var(--bg-tertiary); padding:8px 12px; border-radius:6px; font-size:13px; border:1px solid var(--border-light);">
        <div style="display:flex; align-items:center; gap:8px; overflow:hidden;">
          <span>📁</span>
          <span style="font-weight:600; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="\${p.path}">\${p.path}</span>
          <span style="font-size:11px; color:var(--text-dim);">(\${p.name || 'Folder'})</span>
        </div>
        <button data-idx="\${idx}" class="remove-path-btn" style="background:none; border:none; color:#ef4444; font-size:16px; cursor:pointer; padding:2px 6px;" title="Remove Folder">&times;</button>
      </div>
    \`).join('');

    listEl.querySelectorAll('.remove-path-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(e.currentTarget.dataset.idx, 10);
        currentConfig.mediaPaths.splice(idx, 1);
        renderPathsList();
      });
    });
  }

  if (addBtn && inputEl) {
    addBtn.addEventListener('click', () => {
      const val = inputEl.value.trim();
      if (!val) return;
      if (!currentConfig) currentConfig = { mediaPaths: [] };
      if (!currentConfig.mediaPaths) currentConfig.mediaPaths = [];
      currentConfig.mediaPaths.push({
        id: 'path-' + Date.now(),
        name: 'Media Folder ' + (currentConfig.mediaPaths.length + 1),
        path: val,
        watch: true,
        enabled: true
      });
      inputEl.value = '';
      renderPathsList();
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      try {
        await API.saveConfig(currentConfig);
        showToast('Settings saved successfully!');
        closeSettings();
      } catch (err) {
        showToast('Error saving settings: ' + err.message);
      }
    });
  }

  settingsBtn.addEventListener('click', openSettings);
  if (closeBtn) closeBtn.addEventListener('click', closeSettings);
  if (overlay) overlay.addEventListener('click', closeSettings);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.style.display === 'flex') closeSettings();
  });
}

// Media Scanner Logic
function initScan() {
  const scanBtn = document.getElementById('scanBtn');
  if (!scanBtn) return;
  scanBtn.addEventListener('click', async () => {
    const icon = scanBtn.querySelector('.spin-icon');
    if (icon) icon.style.animation = 'spin 1s linear infinite';
    showToast('Scanning mounted media folders for Twistys releases...');
    try {
      const res = await API.triggerScan();
      showToast('Scan complete! ' + (res.paths || 0) + ' path(s) indexed.');
      handleRoute();
    } catch (err) {
      showToast('Scan finished: ' + err.message);
    } finally {
      if (icon) icon.style.animation = '';
    }
  });
}

// Search Logic
function initSearch() {
  const input = document.getElementById('searchInput');
  const clearBtn = document.getElementById('searchClearBtn');
  if (!input) return;

  input.addEventListener('input', () => {
    if (clearBtn) clearBtn.style.display = input.value ? 'block' : 'none';
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = input.value.trim();
      if (q) window.location.hash = \`#/sets?search=\${encodeURIComponent(q)}\`;
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      clearBtn.style.display = 'none';
      input.focus();
    });
  }
}

window.toggleFavorite = (slug) => {
  showToast('Saved to your favorites!');
};

window.recreateDatabase = async () => {
  if (!confirm('Are you sure you want to recreate the database clean?')) return;
  const res = await API.recreateDatabase();
  showToast(res.message || 'Database recreated');
  setTimeout(() => window.location.reload(), 1000);
};

window.addEventListener('hashchange', handleRoute);
window.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initSettings();
  initScan();
  initSearch();
  handleRoute();
});
`);

console.log('[Scaffold] Frontend CSS (Light Pop default + Dark toggle) and main app.js generated successfully.');
