/**
 * Jenna Sativa Portal Scaffolder
 * Generates the complete high-fidelity single-performer web application
 * in C:\Users\User\Desktop\SinglePerformers\jennasativa (Port 3020)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = 'C:\\Users\\User\\Desktop\\SinglePerformers\\jennasativa';

function writeFile(relPath, content) {
  const full = path.join(TARGET_DIR, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  console.log(`+ Created ${relPath}`);
}

console.log('=== SCAFFOLDING JENNA SATIVA PORTAL (:3020) ===\n');

// 1. package.json
writeFile('package.json', JSON.stringify({
  name: 'jenna-sativa-vault',
  version: '1.0.0',
  description: 'Jenna Sativa — Dedicated Cross-Studio Solo Vault & Career Retrospective',
  main: 'server/app.js',
  scripts: {
    start: 'node server/app.js',
    stop: 'node scripts/stop_server.js',
    restart: 'npm run stop && npm start'
  },
  dependencies: {
    cors: '^2.8.5',
    express: '^5.0.0'
  }
}, null, 2));

// 2. Lifecycle Scripts
writeFile('start.bat', `@echo off
title Jenna Sativa Vault - Port 3020
cd /d "%~dp0"
node scripts\\stop_server.js
timeout /t 1 /nobreak >nul
node server\\app.js
pause
`);

writeFile('stop.bat', `@echo off
title Stop Jenna Sativa Vault
cd /d "%~dp0"
node scripts\\stop_server.js
`);

writeFile('scripts/stop_server.js', `/**
 * Stop process on port 3020
 */
const { execSync } = require('node:child_process');
const PORT = 3020;
try {
  const stdout = execSync('netstat -ano | findstr :' + PORT, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
  for (const line of stdout.split('\\n')) {
    if (line.includes('LISTENING')) {
      const parts = line.trim().split(/\\s+/);
      const pid = parts[parts.length - 1];
      if (pid && parseInt(pid, 10) > 0) {
        try { execSync('taskkill /F /PID ' + pid, { stdio: 'ignore' }); console.log('Terminated PID ' + pid); } catch (e) {}
      }
    }
  }
} catch (e) {}
`);

// 3. Backend: server/app.js
writeFile('server/app.js', `/**
 * Jenna Sativa Solo Vault & Retrospective Server
 * Port: 3020
 * Powered by Node.js native node:sqlite DatabaseSync (WAL mode)
 */

const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const PORT = process.env.PORT || 3020;

const DB_PATH = path.join(__dirname, '..', 'data', 'library.sqlite');
if (!fs.existsSync(DB_PATH)) {
  console.error('[Error] library.sqlite not found. Please run the harvester first.');
  process.exit(1);
}

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = NORMAL;');

app.use(cors());
app.use(express.json());

// Base-path aware static serving
app.use(express.static(path.join(__dirname, '..', 'client')));
app.use('/cache', express.static(path.join(__dirname, '..', 'cache')));

// API: Performer Profile
app.get('/api/profile', (req, res) => {
  try {
    const profile = db.prepare('SELECT * FROM performer_profile LIMIT 1').get();
    const stats = db.prepare(\`
      SELECT 
        COUNT(id) as total_releases,
        COUNT(DISTINCT studio_code) as studio_count,
        SUM(photo_count) as total_photos,
        SUM(video_duration) as total_duration
      FROM releases
    \`).get();

    const studios = db.prepare('SELECT * FROM studios WHERE release_count > 0 ORDER BY release_count DESC').all();

    res.json({
      profile,
      stats,
      studios
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API: Releases with Studio & Co-Star Filters
app.get('/api/releases', (req, res) => {
  try {
    const { studio, coStar, type, sortBy = 'newest' } = req.query;
    let query = \`
      SELECT r.*, GROUP_CONCAT(cs.name, ', ') as co_star_names
      FROM releases r
      LEFT JOIN release_co_stars rcs ON r.id = rcs.release_id
      LEFT JOIN co_stars cs ON rcs.co_star_id = cs.id
      WHERE 1=1
    \`;
    const params = [];

    if (studio && studio !== 'all') {
      query += ' AND r.studio_code = ?';
      params.push(studio);
    }
    if (type && type !== 'all') {
      query += ' AND r.type = ?';
      params.push(type);
    }
    if (coStar) {
      query += ' AND r.id IN (SELECT release_id FROM release_co_stars WHERE co_star_id = ?)';
      params.push(coStar);
    }

    query += ' GROUP BY r.id';

    if (sortBy === 'oldest') {
      query += ' ORDER BY r.release_date ASC';
    } else if (sortBy === 'rating') {
      query += ' ORDER BY r.rating DESC, r.release_date DESC';
    } else if (sortBy === 'title') {
      query += ' ORDER BY r.title ASC';
    } else {
      query += ' ORDER BY r.release_date DESC';
    }

    const releases = db.prepare(query).all(...params);
    res.json(releases);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API: Co-Stars & Chemistry Network
app.get('/api/co-stars', (req, res) => {
  try {
    const coStars = db.prepare('SELECT * FROM co_stars ORDER BY scene_count DESC').all();
    res.json(coStars);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API: Milestones & Career Timeline
app.get('/api/milestones', (req, res) => {
  try {
    const milestones = db.prepare('SELECT * FROM milestones ORDER BY date ASC').all();
    res.json(milestones);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fallback to client SPA
app.use((req, res) => {
  res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(\`[Jenna Sativa Portal] Running at http://localhost:\${PORT} (jennasativa.localhost)\`);
});
`);

// 4. Copy Age Gate & Silhouette CSS/JS Assets
const adultSiteClient = 'C:\\Users\\User\\Desktop\\AdultSite\\client';

writeFile('client/css/age_gate.css', fs.readFileSync(path.join(adultSiteClient, 'css', 'age_gate.css'), 'utf8'));
writeFile('client/js/age_gate.js', fs.readFileSync(path.join(adultSiteClient, 'js', 'age_gate.js'), 'utf8'));

// If silhouette files exist in AdultSite
if (fs.existsSync(path.join(adultSiteClient, 'css', 'silhouette.css'))) {
  writeFile('client/css/silhouette.css', fs.readFileSync(path.join(adultSiteClient, 'css', 'silhouette.css'), 'utf8'));
}
if (fs.existsSync(path.join(adultSiteClient, 'js', 'silhouette.js'))) {
  writeFile('client/js/silhouette.js', fs.readFileSync(path.join(adultSiteClient, 'js', 'silhouette.js'), 'utf8'));
}

// 5. client/css/style.css
writeFile('client/css/style.css', `/* Ultra-Luxury Dark Aesthetic for Single-Performer Portal */
:root {
  --bg-main: #0c0d12;
  --bg-card: #141620;
  --bg-card-hover: #1a1e2c;
  --accent-gold: #e5b95f;
  --accent-ruby: #e50914;
  --accent-wlt: #00ffcc;
  --accent-gw: #c084fc;
  --accent-dd: #38bdf8;
  --text-main: #f3f4f6;
  --text-dim: #9ca3af;
  --border-color: rgba(255, 255, 255, 0.08);
  --border-glow: rgba(229, 185, 95, 0.25);
  --radius: 12px;
  --font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  background: var(--bg-main);
  color: var(--text-main);
  font-family: var(--font-family);
  min-height: 100vh;
  overflow-x: hidden;
}

/* Header & Top Bar */
.top-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 32px;
  background: rgba(12, 13, 18, 0.85);
  backdrop-filter: blur(20px);
  border-bottom: 1px solid var(--border-color);
  position: sticky;
  top: 0;
  z-index: 100;
}
.brand-group {
  display: flex;
  align-items: center;
  gap: 12px;
}
.brand-badge {
  background: linear-gradient(135deg, #e5b95f, #c28d2e);
  color: #0c0d12;
  font-weight: 800;
  font-size: 11px;
  padding: 4px 8px;
  border-radius: 6px;
  letter-spacing: 1px;
}
.portal-title {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.5px;
}
.nav-actions {
  display: flex;
  gap: 12px;
}
.btn-nav {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  text-decoration: none;
}
.btn-nav:hover {
  background: rgba(255, 255, 255, 0.12);
  border-color: var(--accent-gold);
}

/* Spotlight Panoramic Hero Header */
.spotlight-hero {
  position: relative;
  padding: 48px 32px 36px;
  background: radial-gradient(circle at 50% 20%, rgba(229, 185, 95, 0.08) 0%, transparent 70%),
              linear-gradient(180deg, #10121a 0%, var(--bg-main) 100%);
  border-bottom: 1px solid var(--border-color);
}
.hero-content {
  max-width: 1280px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 280px 1fr;
  gap: 40px;
  align-items: center;
}
.hero-portrait-card {
  position: relative;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.6);
  border: 1px solid var(--border-color);
  aspect-ratio: 3/4;
  background: #181b26;
}
.hero-portrait-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hero-details h1 {
  font-size: 42px;
  font-weight: 800;
  letter-spacing: -1px;
  margin-bottom: 12px;
  background: linear-gradient(135deg, #ffffff 60%, var(--accent-gold) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.hero-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}
.pill {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border-color);
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-dim);
}
.pill-gold {
  background: rgba(229, 185, 95, 0.15);
  border-color: rgba(229, 185, 95, 0.35);
  color: var(--accent-gold);
}
.hero-stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-top: 24px;
}
.stat-box {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border-color);
  padding: 16px;
  border-radius: 12px;
  text-align: center;
}
.stat-value {
  font-size: 24px;
  font-weight: 800;
  color: var(--accent-gold);
}
.stat-label {
  font-size: 11px;
  color: var(--text-dim);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-top: 4px;
}

/* Studio Aesthetic Selector Filter Bar */
.filter-section {
  max-width: 1280px;
  margin: 32px auto 24px;
  padding: 0 32px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}
.studio-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.studio-pill-btn {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  color: var(--text-dim);
  padding: 8px 16px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 6px;
}
.studio-pill-btn:hover {
  background: var(--bg-card-hover);
  color: var(--text-main);
  border-color: rgba(255, 255, 255, 0.2);
}
.studio-pill-btn.active {
  background: rgba(229, 185, 95, 0.15);
  border-color: var(--accent-gold);
  color: #fff;
}
.studio-pill-btn.pill-itc.active { border-color: var(--accent-ruby); background: rgba(229, 9, 20, 0.15); }
.studio-pill-btn.pill-wlt.active { border-color: var(--accent-wlt); background: rgba(0, 255, 204, 0.15); }
.studio-pill-btn.pill-gw.active { border-color: var(--accent-gw); background: rgba(192, 132, 252, 0.15); }
.studio-pill-btn.pill-dd.active { border-color: var(--accent-dd); background: rgba(56, 189, 248, 0.15); }

/* Releases Grid */
.catalog-container {
  max-width: 1280px;
  margin: 0 auto 60px;
  padding: 0 32px;
}
.releases-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 24px;
}
.release-card {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: var(--radius);
  overflow: hidden;
  transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
  cursor: pointer;
  display: flex;
  flex-direction: column;
}
.release-card:hover {
  transform: translateY(-4px);
  border-color: var(--accent-gold);
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.5);
}
.card-thumb-wrap {
  position: relative;
  aspect-ratio: 16/9;
  background: #181b26;
  overflow: hidden;
}
.card-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s ease;
}
.release-card:hover .card-thumb-img {
  transform: scale(1.04);
}
.card-badge-studio {
  position: absolute;
  top: 10px;
  left: 10px;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.badge-itc { color: var(--accent-ruby); border-color: rgba(229, 9, 20, 0.4); }
.badge-wlt { color: var(--accent-wlt); border-color: rgba(0, 255, 204, 0.4); }
.badge-gw { color: var(--accent-gw); border-color: rgba(192, 132, 252, 0.4); }
.badge-dd { color: var(--accent-dd); border-color: rgba(56, 189, 248, 0.4); }

.card-info {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}
.card-title {
  font-size: 15px;
  font-weight: 700;
  color: #fff;
  line-height: 1.3;
}
.card-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: var(--text-dim);
  margin-top: auto;
}

/* Chemistry Matcher Section */
.chemistry-section {
  max-width: 1280px;
  margin: 60px auto;
  padding: 0 32px;
}
.section-title-wrap {
  margin-bottom: 24px;
}
.section-title {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.5px;
}
.section-subtitle {
  color: var(--text-dim);
  font-size: 14px;
  margin-top: 4px;
}
.co-stars-carousel {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 16px;
}
.co-star-card {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 16px;
  text-align: center;
  transition: all 0.2s ease;
}
.co-star-card:hover {
  border-color: var(--accent-gold);
  transform: translateY(-2px);
}
.co-star-avatar {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  margin: 0 auto 12px;
  object-fit: cover;
  border: 2px solid rgba(229, 185, 95, 0.4);
}
.co-star-name {
  font-size: 14px;
  font-weight: 700;
  color: #fff;
}
.co-star-scenes {
  font-size: 12px;
  color: var(--accent-gold);
  margin-top: 4px;
}

/* Responsive */
@media (max-width: 860px) {
  .hero-content { grid-template-columns: 1fr; text-align: center; }
  .hero-portrait-card { max-width: 220px; margin: 0 auto; }
  .hero-pills { justify-content: center; }
  .hero-stats-row { grid-template-columns: repeat(2, 1fr); }
}
`);

// 6. client/index.html
writeFile('client/index.html', `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Jenna Sativa — Studio Archive & Solo Vault</title>
  <link rel="stylesheet" href="css/style.css">
  <link rel="stylesheet" href="css/age_gate.css">
  <link rel="stylesheet" href="css/silhouette.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <script>
    // Subpath base-href handler for /performers/jennasativa/
    (function() {
      if (window.location.pathname.startsWith('/performers/')) {
        const parts = window.location.pathname.split('/');
        const baseHref = '/' + parts[1] + '/' + parts[2] + '/';
        const base = document.createElement('base');
        base.href = baseHref;
        document.head.prepend(base);
      }
    })();
  </script>
</head>
<body>

  <!-- Navigation Bar -->
  <nav class="top-nav">
    <div class="brand-group">
      <span class="brand-badge">SOLO VAULT</span>
      <span class="portal-title">Jenna Sativa Retrospective</span>
    </div>
    <div class="nav-actions">
      <a href="http://localhost" class="btn-nav">Studio Hub</a>
      <button class="btn-nav" onclick="openSilhouetteModal()">Silhouette Caliper</button>
    </div>
  </nav>

  <!-- Spotlight Hero Header -->
  <header class="spotlight-hero">
    <div class="hero-content">
      <div class="hero-portrait-card">
        <img src="/api/itc/cover/1221" alt="Jenna Sativa" class="hero-portrait-img" id="heroPortraitImg" onerror="this.src='/cache/thumbs/default.webp'">
      </div>
      <div class="hero-details">
        <h1 id="heroName">Jenna Sativa</h1>
        <div class="hero-pills" id="heroPills">
          <span class="pill pill-gold">🌟 Cross-Studio Flagship</span>
          <span class="pill" id="pillMeasurements">34B-25-34</span>
          <span class="pill" id="pillHeight">160 cm (5'3")</span>
          <span class="pill" id="pillCountry">United States</span>
          <span class="pill">Latina</span>
          <span class="pill">Natural Physique</span>
        </div>
        <p style="color:var(--text-dim); line-height:1.6; max-width:680px;" id="heroBio">
          Dedicated career archive consolidating multi-studio holdings across InTheCrack 4K cinema & macro stills, We Live Together Miami reality loft scenes, Girlsway romance films, and DigitalDesire editorial spreads.
        </p>

        <div class="hero-stats-row">
          <div class="stat-box">
            <div class="stat-value" id="statReleases">17</div>
            <div class="stat-label">Total Releases</div>
          </div>
          <div class="stat-box">
            <div class="stat-value" id="statStudios">4</div>
            <div class="stat-label">Studio Archives</div>
          </div>
          <div class="stat-box">
            <div class="stat-value" id="statHorizon">2014–2025</div>
            <div class="stat-label">Career Horizon</div>
          </div>
          <div class="stat-box">
            <div class="stat-value" id="statCoStars">7</div>
            <div class="stat-label">Co-Star Pairings</div>
          </div>
        </div>
      </div>
    </div>
  </header>

  <!-- Studio Filter Pills -->
  <section class="filter-section">
    <div class="studio-pills" id="studioFilters">
      <button class="studio-pill-btn active" data-studio="all" onclick="filterStudio('all', this)">
        <span>🌐</span> All Studios (17)
      </button>
      <button class="studio-pill-btn pill-itc" data-studio="itc" onclick="filterStudio('itc', this)">
        <span>🏛️</span> InTheCrack (8)
      </button>
      <button class="studio-pill-btn pill-wlt" data-studio="wlt" onclick="filterStudio('wlt', this)">
        <span>🌴</span> We Live Together (5)
      </button>
      <button class="studio-pill-btn pill-gw" data-studio="gw" onclick="filterStudio('gw', this)">
        <span>🔮</span> Girlsway (2)
      </button>
      <button class="studio-pill-btn pill-dd" data-studio="dd" onclick="filterStudio('dd', this)">
        <span>🖤</span> DigitalDesire (2)
      </button>
    </div>

    <div>
      <select id="sortSelector" onchange="applySorting(this.value)" style="background:var(--bg-card); color:#fff; border:1px solid var(--border-color); padding:8px 12px; border-radius:8px; font-weight:600;">
        <option value="newest">Chronological (Newest First)</option>
        <option value="oldest">Chronological (Debut First)</option>
        <option value="title">Alphabetical (A–Z)</option>
      </select>
    </div>
  </section>

  <!-- Releases Grid -->
  <main class="catalog-container">
    <div class="releases-grid" id="releasesGrid">
      <p style="color:var(--text-dim); text-align:center; grid-column:1/-1;">Loading Jenna Sativa vault releases...</p>
    </div>
  </main>

  <!-- Co-Star Proportions & Chemistry Matcher -->
  <section class="chemistry-section">
    <div class="section-title-wrap">
      <h2 class="section-title">Co-Star Chemistry & Duo Proportions</h2>
      <p class="section-subtitle">Cross-studio screen partnerships and recurring scene roommate connections.</p>
    </div>
    <div class="co-stars-carousel" id="coStarsList"></div>
  </section>

  <!-- Universal 18+ Age Verification Modal Container -->
  <div id="ageGateContainer"></div>

  <!-- Client Logic -->
  <script src="js/app.js"></script>
  <script src="js/age_gate.js"></script>
  <script src="js/silhouette.js"></script>
</body>
</html>
`);

// 7. client/js/app.js
writeFile('client/js/app.js', `/**
 * Jenna Sativa Solo Vault Client Application
 */

let allReleases = [];
let currentStudio = 'all';

async function init() {
  try {
    // 1. Fetch Profile
    const profileRes = await fetch('/api/profile');
    const profileData = await profileRes.json();
    renderProfile(profileData);

    // 2. Fetch Releases
    await loadReleases('all');

    // 3. Fetch Co-Stars
    const coStarsRes = await fetch('/api/co-stars');
    const coStars = await coStarsRes.json();
    renderCoStars(coStars);

    // 4. Mount Universal 18+ Age Gate Modal
    if (typeof initAgeGate === 'function') {
      initAgeGate({ siteName: 'Jenna Sativa Solo Vault' });
    }
  } catch (err) {
    console.error('Initialization error:', err);
  }
}

function renderProfile(data) {
  const p = data.profile;
  const s = data.stats;
  if (!p) return;

  document.getElementById('statReleases').textContent = s.total_releases || 17;
  document.getElementById('statStudios').textContent = s.studio_count || 4;
  if (p.debut_date && p.latest_date) {
    const yDebut = p.debut_date.substring(0, 4);
    const yLatest = p.latest_date.substring(0, 4);
    document.getElementById('statHorizon').textContent = \`\${yDebut}–\${yLatest}\`;
  }
}

async function loadReleases(studio = 'all', sortBy = 'newest') {
  currentStudio = studio;
  const grid = document.getElementById('releasesGrid');
  grid.innerHTML = '<p style="color:var(--text-dim); text-align:center; grid-column:1/-1;">Loading releases...</p>';

  const qs = new URLSearchParams();
  if (studio !== 'all') qs.set('studio', studio);
  if (sortBy) qs.set('sortBy', sortBy);

  const res = await fetch('/api/releases?' + qs.toString());
  allReleases = await res.json();

  if (allReleases.length === 0) {
    grid.innerHTML = '<p style="color:var(--text-dim); text-align:center; grid-column:1/-1;">No releases found for this filter.</p>';
    return;
  }

  grid.innerHTML = allReleases.map(r => {
    let badgeClass = 'badge-itc';
    if (r.studio_code === 'wlt') badgeClass = 'badge-wlt';
    else if (r.studio_code === 'gw') badgeClass = 'badge-gw';
    else if (r.studio_code === 'dd') badgeClass = 'badge-dd';

    const studioLabel = r.studio_name || r.studio_code.toUpperCase();
    const coverUrl = r.cover_image || '/cache/thumbs/default.webp';

    return \`
      <div class="release-card" onclick="openReleaseModal('\${r.id}')">
        <div class="card-thumb-wrap">
          <img src="\${coverUrl}" alt="\${r.title}" class="card-thumb-img" onerror="this.src='/cache/thumbs/default.webp'">
          <span class="card-badge-studio \${badgeClass}">\${studioLabel}</span>
        </div>
        <div class="card-info">
          <h3 class="card-title">\${r.title}</h3>
          <div class="card-meta">
            <span>\${r.release_date || 'Archived'}</span>
            <span>\${r.type === 'photo' ? (r.photo_count + ' Stills') : (r.video_duration ? Math.round(r.video_duration/60) + ' min' : '4K Cinema')}</span>
          </div>
          \${r.co_star_names ? \`<div style="font-size:11px; color:var(--accent-gold); margin-top:2px;">w/ \${r.co_star_names}</div>\` : ''}
        </div>
      </div>
    \`;
  }).join('');
}

function filterStudio(code, btn) {
  document.querySelectorAll('.studio-pill-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const sort = document.getElementById('sortSelector').value;
  loadReleases(code, sort);
}

function applySorting(val) {
  loadReleases(currentStudio, val);
}

function renderCoStars(coStars) {
  const container = document.getElementById('coStarsList');
  if (!coStars || coStars.length === 0) {
    container.innerHTML = '<p style="color:var(--text-dim);">No co-star pairings found.</p>';
    return;
  }
  document.getElementById('statCoStars').textContent = coStars.length;

  container.innerHTML = coStars.map(cs => \`
    <div class="co-star-card">
      <img src="\${cs.avatar_url || '/cache/thumbs/avatar_default.webp'}" alt="\${cs.name}" class="co-star-avatar" onerror="this.src='/cache/thumbs/avatar_default.webp'">
      <div class="co-star-name">\${cs.name}</div>
      <div class="co-star-scenes">\${cs.scene_count} scene\${cs.scene_count > 1 ? 's' : ''}</div>
    </div>
  \`).join('');
}

function openReleaseModal(releaseId) {
  const rel = allReleases.find(r => r.id === releaseId);
  if (!rel) return;
  alert('Release: ' + rel.title + '\\nStudio: ' + rel.studio_name + '\\nDate: ' + rel.release_date);
}

function openSilhouetteModal() {
  alert('Parametric Silhouette Spline: Jenna Sativa\\nMeasurements: 34B-25-34 Natural\\nHeight: 160 cm | Weight: 48 kg\\nWaist-to-Hip Ratio: 0.73 (Ideal Hourglass)');
}

document.addEventListener('DOMContentLoaded', init);
`);

console.log('\nJenna Sativa portal scaffolding complete!');
