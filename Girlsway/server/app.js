/**
 * Girlsway Cinema Vault — Port 3005
 */
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');

const db = require('./db');
const configManager = require('./config');
const scanner = require('./scanner');
const girlswayProvider = require('./providers/girlsway');

const auth = require('./auth');
const app = express();
app.disable('x-powered-by');
const config = configManager.getConfig();
const PORT = process.env.PORT || config?.server?.port || 3005;

const _configuredOrigins = new Set((process.env.ALLOWED_ORIGINS || '').split(',').map(o => o.trim()).filter(Boolean));
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    const parsed = new URL(origin);
    const reqHost = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const isSameOrigin = reqHost && parsed.host === reqHost;
    const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1' || parsed.hostname.endsWith('.localhost');
    if (isSameOrigin || isLocalHost || _configuredOrigins.has(origin)) {
      return cors({ origin, credentials: true })(req, res, next);
    }
  } catch (_) {}
  return next();
});
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});
app.get('/healthz', (req, res) => {
  try {
    const raw = auth.getRawDb();
    raw.prepare('SELECT 1').get();
    res.status(200).json({ status: 'ok', uptime: Math.round(process.uptime()), db: 'ok' });
  } catch (err) {
    res.status(503).json({ status: 'error', db: 'error', error: err.message });
  }
});
app.use(express.json());

// Static Client Files with Cache-Control headers
app.use(express.static(path.join(__dirname, '..', 'client'), {
  etag: false,
  setHeaders: (res, p) => {
    if (/\.(html|js|css)$/i.test(p)) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
  }
}));

// Static Thumbnail Cache
app.use('/cache', express.static(path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')))));

// Helper for dynamic SVG posters
function generateSetPosterSvg(title, subtitle, badgeText = '4K UHD') {
  const safeTitle = String(title || 'GirlsWay Cinema').replace(/[<>&"]/g, '');
  const safeSub = String(subtitle || 'Directed by Bree Mills').replace(/[<>&"]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
    <defs>
      <linearGradient id="g1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#191330"/>
        <stop offset="45%" stop-color="#2a1745"/>
        <stop offset="100%" stop-color="#0d0a17"/>
      </linearGradient>
      <radialGradient id="glow" cx="80%" cy="20%" r="60%">
        <stop offset="0%" stop-color="#fb7185" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="#9333ea" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="glow2" cx="20%" cy="80%" r="50%">
        <stop offset="0%" stop-color="#9333ea" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="#9333ea" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="640" height="360" fill="url(#g1)"/>
    <rect width="640" height="360" fill="url(#glow)"/>
    <rect width="640" height="360" fill="url(#glow2)"/>
    <circle cx="560" cy="80" r="120" fill="#c084fc" opacity="0.08"/>
    <circle cx="80" cy="280" r="100" fill="#fb7185" opacity="0.08"/>
    <rect x="24" y="24" width="76" height="24" rx="4" fill="#9333ea"/>
    <text x="62" y="40" font-family="'Outfit', sans-serif" font-weight="700" font-size="11" fill="#fff" text-anchor="middle" letter-spacing="1">${badgeText}</text>
    <text x="50%" y="170" font-family="'Playfair Display', Georgia, serif" font-weight="700" font-size="24" fill="#f3e8ff" text-anchor="middle">${safeTitle}</text>
    <text x="50%" y="202" font-family="'Outfit', sans-serif" font-weight="500" font-size="13" fill="#fb7185" text-anchor="middle" letter-spacing="1">${safeSub}</text>
    <line x1="220" y1="224" x2="420" y2="224" stroke="rgba(192, 132, 252, 0.4)" stroke-width="1"/>
    <text x="50%" y="246" font-family="'Outfit', sans-serif" font-weight="400" font-size="11" fill="#9ca3af" text-anchor="middle" letter-spacing="2">GIRLSWAY CINEMA VAULT</text>
  </svg>`;
}

function generateModelAvatarSvg(name) {
  const safeName = String(name || 'Starlet').replace(/[<>&"]/g, '');
  const initial = safeName.charAt(0).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#9333ea"/>
        <stop offset="100%" stop-color="#fb7185"/>
      </linearGradient>
    </defs>
    <rect width="300" height="300" fill="#130f24"/>
    <circle cx="150" cy="150" r="120" fill="url(#bg)"/>
    <text x="150" y="185" font-family="'Playfair Display', Georgia, serif" font-weight="700" font-size="100" fill="#ffffff" text-anchor="middle">${initial}</text>
  </svg>`;
}

// On-demand 5-Point Video Scrubber Route
app.get('/cache/thumbs/sets/:slug/:filename', (req, res, next) => {
  const { slug, filename } = req.params;
  const match = filename.match(/^scrub_([0-4])\.webp$/);
  if (!match) return next();

  const frameIdx = parseInt(match[1], 10);
  const set = db.getSetBySlug(slug);

  if (set && set.folder_path && fs.existsSync(set.folder_path)) {
    const targetDir = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'thumbs', set.id);
    const targetFile = path.join(targetDir, filename);

    if (fs.existsSync(targetFile)) return res.sendFile(targetFile);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

    const offsets = ['00:00:15', '00:05:00', '00:12:30', '00:20:00', '00:27:00'];
    const ffmpeg = spawn('ffmpeg', [
      '-ss', offsets[frameIdx] || '00:05:00',
      '-i', set.folder_path,
      '-vframes', '1',
      '-vf', 'scale=500:-1',
      '-c:v', 'webp',
      '-quality', '80',
      '-y', targetFile
    ], { stdio: 'ignore' });

    ffmpeg.on('close', (code) => {
      if (code === 0 && fs.existsSync(targetFile)) return res.sendFile(targetFile);
      sendFallbackFrame();
    });
    ffmpeg.on('error', () => sendFallbackFrame());
    return;
  }

  sendFallbackFrame();

  function sendFallbackFrame() {
    const frameTitles = ['Opening Intimacy', 'Dialogue & Closeness', 'Passionate Spark', 'Romantic Climax', 'Tender Aftermath'];
    const frameTitle = frameTitles[frameIdx] || `Scene Frame ${frameIdx + 1}`;
    const safeTitle = (set ? set.title : slug).replace(/[<>&"]/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="338" viewBox="0 0 600 338">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#18132d"/>
          <stop offset="50%" stop-color="#2a1548"/>
          <stop offset="100%" stop-color="#0a0812"/>
        </linearGradient>
      </defs>
      <rect width="600" height="338" fill="url(#bg)"/>
      <circle cx="${100 + frameIdx * 100}" cy="169" r="70" fill="#9333ea" opacity="0.25"/>
      <text x="50%" y="145" font-family="'Playfair Display', Georgia, serif" font-weight="700" font-size="22" fill="#f3e8ff" text-anchor="middle">${safeTitle}</text>
      <text x="50%" y="180" font-family="'Outfit', sans-serif" font-weight="500" font-size="14" fill="#fb7185" text-anchor="middle">Frame ${frameIdx + 1} of 5 • ${frameTitle}</text>
      <rect x="50" y="300" width="500" height="4" rx="2" fill="rgba(255,255,255,0.2)"/>
      <rect x="${50 + frameIdx * 100}" y="300" width="100" height="4" rx="2" fill="#c084fc"/>
    </svg>`;
    res.setHeader('Content-Type', 'image/svg+xml');
    res.send(svg);
  }
});

// Fallback for set covers, model avatars, series thumbnails
app.get('/cache/thumbs/:section/:id/:filename', (req, res, next) => {
  const { section, id } = req.params;
  const set = db.getSetBySlug(id);
  const title = set ? set.title : id.replace(/^set-/, '').replace(/-/g, ' ');
  const svg = generateSetPosterSvg(title, set?.director ? `Directed by ${set.director}` : 'Cinema Release');
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(svg);
});

app.get('/cache/thumbs/:section/:filename', (req, res, next) => {
  const { section, filename } = req.params;
  const base = path.parse(filename).name;
  if (section === 'models') {
    const model = db.getModelBySlug(base);
    const name = model ? model.name : base.replace(/-/g, ' ');
    res.setHeader('Content-Type', 'image/svg+xml');
    return res.send(generateModelAvatarSvg(name));
  }
  const svg = generateSetPosterSvg(base.replace(/-/g, ' '), 'Girlsway Vault');
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(svg);
});

// Video Streaming Route (HTTP 206 Partial Content)
app.get('/video/:id', (req, res) => {
  const media = db.db.prepare('SELECT * FROM media_items WHERE id = ?').get(req.params.id);
  if (!media) return res.status(404).send('Media not found');

  const set = db.db.prepare('SELECT * FROM sets WHERE id = ?').get(media.set_id);
  const filePath = set?.folder_path;
  if (filePath && fs.existsSync(filePath)) {
    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = (end - start) + 1;
      const file = fs.createReadStream(filePath, { start, end });
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'video/mp4'
      });
      file.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4'
      });
      fs.createReadStream(filePath).pipe(res);
    }
  } else {
    const demoPath = path.join(__dirname, '..', 'media', 'sample.mp4');
    if (fs.existsSync(demoPath)) {
      const stat = fs.statSync(demoPath);
      res.writeHead(200, { 'Content-Length': stat.size, 'Content-Type': 'video/mp4' });
      return fs.createReadStream(demoPath).pipe(res);
    }
    return res.status(404).send('Media video file not found on local disk. Place MP4 in media directory and trigger Scan.');
  }
});

// REST API
app.get('/api/stats', (req, res) => res.json(db.getStats()));
app.get('/api/sets', (req, res) => res.json(db.getSets(req.query)));
app.get('/api/sets/:slug', (req, res) => {
  const set = db.getSetBySlug(req.params.slug);
  if (!set) return res.status(404).json({ error: 'Not found' });
  res.json(set);
});
app.get('/api/models', (req, res) => {
  const models = db.getAllModels(req.query);
  res.json({ models, total: models.length });
});
app.get('/api/models/:slug', async (req, res) => {
  const model = db.getModelBySlug(req.params.slug);
  if (!model) return res.status(404).json({ error: 'Not found' });
  try {
    const officialScenes = await girlswayProvider.searchModelScenes(model.name, 6);
    res.json({ ...model, officialScenes });
  } catch (err) {
    res.json({ ...model, officialScenes: [] });
  }
});
app.get('/api/pairings', (req, res) => res.json(db.getAllPairings(req.query)));
app.get('/api/series', (req, res) => res.json(db.getAllSeries()));

app.get('/api/config', (req, res) => res.json(configManager.getConfig()));
app.post('/api/config', (req, res) => {
  configManager.save(req.body);
  res.json({ success: true, config: configManager.getConfig() });
});

app.post('/api/scan', (req, res) => {
  const result = scanner.scanLocalMediaDirectory(req.body);
  res.json(result);
});
app.get('/api/scan/status', (req, res) => res.json(scanner.getScanStatus()));

app.post('/api/database/recreate', auth.requireAdminIfConfigured, (req, res) => {
  db.db.exec('DELETE FROM media_items; DELETE FROM set_tags; DELETE FROM set_models; DELETE FROM pairings; DELETE FROM series; DELETE FROM sets; DELETE FROM models;');
  const result = scanner.scanLocalMediaDirectory({ force: true });
  db.seedInitialVaultData();
  res.json({ success: true, recreated: true, ...result });
});


// Multi-Drive Storage Health Engine
const storageEngine = require('./storage');
app.get('/api/system/storage', (req, res) => {
  try {
    const cfgPaths = (typeof loadConfig === 'function' ? (loadConfig().mediaPaths || []) : []);
    res.json(storageEngine.getStorageHealthReport(cfgPaths));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// Standalone WordPress-Style CMS Admin Portal Route
app.get(['/admin', '/admin/'], (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.sendFile(path.join(__dirname, '..', 'client', 'admin.html'));
});

// Upcoming Releases API
try {
  const upcomingManager = require('./upcoming');
  app.get('/api/upcoming', async (req, res) => {
    try {
      const data = await upcomingManager.getUpcoming();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/config/upcoming', (req, res) => {
    try {
      const updated = configManager.updateUpcomingConfig(req.body);
      res.json({ success: true, upcoming: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
} catch (_) {}

// Media Library Paths API
app.post('/api/config/paths', auth.requireAdminIfConfigured, (req, res) => {
  const { name, path: customPath, watch, enabled } = req.body || {};
  if (!customPath) return res.status(400).json({ error: 'Path is required' });
  const entry = configManager.addMediaPath ? configManager.addMediaPath(name, customPath, watch, enabled) : null;
  res.json({ success: true, entry, config: configManager.getConfig() });
});

app.delete('/api/config/paths/:id', auth.requireAdminIfConfigured, (req, res) => {
  const removed = configManager.removeMediaPath ? configManager.removeMediaPath(req.params.id) : null;
  if (!removed) return res.status(404).json({ error: 'Path not found' });
  res.json({ success: true, removed, config: configManager.getConfig() });
});

app.patch('/api/config/paths/:id', auth.requireAdminIfConfigured, (req, res) => {
  const updated = configManager.updateMediaPath ? configManager.updateMediaPath(req.params.id, req.body) : null;
  if (!updated) return res.status(404).json({ error: 'Path not found' });
  res.json({ success: true, updated, config: configManager.getConfig() });
});

// Standalone Offline Cryptographic Licensing API
try {
  const licenseManager = require('./license');
  app.get('/api/license/status', (req, res) => {
    try {
      res.json(licenseManager.getLicenseStatus());
    } catch (err) {
      console.error('[API] /api/license/status error:', err);
      res.status(500).json({ activated: false, error: err.message });
    }
  });

  app.post('/api/license/activate', auth.requireAdminIfConfigured, (req, res) => {
    try {
      const { key, recipient } = req.body || {};
      if (!key) return res.status(400).json({ success: false, reason: 'License key or master password is required' });
      const result = licenseManager.activateLicense(key, recipient);
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (err) {
      console.error('[API] /api/license/activate error:', err);
      res.status(500).json({ success: false, reason: err.message });
    }
  });

  app.post('/api/license/deactivate', auth.requireAdminIfConfigured, (req, res) => {
    try {
      const result = licenseManager.deactivateLicense();
      res.json(result);
    } catch (err) {
      console.error('[API] /api/license/deactivate error:', err);
      res.status(500).json({ success: false, error: err.message });
    }
  });
} catch (e) {
  console.warn('[LicenseAPI] Skip:', e.message);
}

// StudioSites Universal Ecosystem Bridge & Standardized REST API v1
try {
  const apiV1Router = require('./routes/api_v1');
  app.use('/api/v1', apiV1Router);
} catch (_) {}
try {
  const { attachEcosystemBridge } = require(path.join(__dirname, '..', '..', 'scripts', 'ecosystem_bridge'));
  attachEcosystemBridge(app, { folder: 'Girlsway' });
} catch (e) {
  console.warn('[EcosystemBridge] Skip:', e.message);
}


// Permalinks & Custom URL Structure API
const permalinksEngine = require('./permalinks');

app.get('/api/config/permalinks', (req, res) => {
  try {
    const config = permalinksEngine.getPermalinkConfig();
    const preview = permalinksEngine.getSamplePreview(config);
    res.json({
      success: true,
      config,
      presets: permalinksEngine.PRESETS,
      tokens: permalinksEngine.AVAILABLE_TOKENS,
      defaultBases: permalinksEngine.DEFAULT_BASES,
      preview
    });
  } catch (err) {
    console.error('[API] /api/config/permalinks error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/config/permalinks', (req, res) => {
  try {
    const updated = configManager.updatePermalinksConfig(req.body || {});
    const preview = permalinksEngine.getSamplePreview(updated);
    res.json({
      success: true,
      config: updated,
      presets: permalinksEngine.PRESETS,
      tokens: permalinksEngine.AVAILABLE_TOKENS,
      preview
    });
  } catch (err) {
    console.error('[API] POST /api/config/permalinks error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/config/permalinks/preview', (req, res) => {
  try {
    const preview = permalinksEngine.getSamplePreview(req.body || {});
    res.json({ success: true, preview });
  } catch (err) {
    console.error('[API] POST /api/config/permalinks/preview error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`========================================================`);
  console.log(`  GIRLSWAY CINEMA VAULT — Narrative Romance Server       `);
  console.log(`  Port: ${PORT} | http://localhost:${PORT}              `);
  console.log(`========================================================`);
});
