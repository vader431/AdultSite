/**
 * GiveMePink Cinema Server (Port 3000)
 */
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const { db } = require('./db');
const { scanAllMedia, seedInitialCinemaSets, getScanStatus } = require('./scanner');
const configManager = require('./config');

const auth = require('./auth');
const app = express();
app.disable('x-powered-by');
const initialConfig = configManager.getConfig();
const PORT = process.env.PORT && process.env.PORT !== '8080' ? parseInt(process.env.PORT, 10) : (initialConfig.server?.port || 3004);
const HOST = process.env.HOST || initialConfig.server?.host || '0.0.0.0';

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

function loadConfig() {
  return configManager.getConfig();
}

app.use(express.static(path.join(__dirname, '..', 'client')));

// Dynamic stylized SVG fallback for video thumbnails & scrubbers
app.get('/cache/thumbs/*thumbPath', (req, res, next) => {
  const filePath = path.join(__dirname, '..', req.path);
  if (fs.existsSync(filePath)) {
    return res.sendFile(filePath);
  }
  const parts = req.path.split('/');
  const setIndex = parts.indexOf('sets');
  const setSlug = (setIndex > -1 && parts[setIndex + 1]) ? parts[setIndex + 1] : 'Solo Cinema';
  const filename = path.basename(req.path);
  const scrubMatch = filename.match(/scrub_(\d+)/);
  const subtitle = scrubMatch ? `Scrub Preview • ${scrubMatch[1]}%` : setSlug.toUpperCase();

  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="338" viewBox="0 0 600 338">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#120c1f"/>
        <stop offset="50%" stop-color="#1c0f2a"/>
        <stop offset="100%" stop-color="#08090d"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ff2a85" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="#ff2a85" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="600" height="338" fill="url(#bg)"/>
    <circle cx="300" cy="155" r="130" fill="url(#glow)"/>
    <circle cx="300" cy="145" r="44" fill="#120c1f" stroke="#ff2a85" stroke-width="2.5"/>
    <polygon points="293,130 318,145 293,160" fill="#ff2a85"/>
    <text x="300" y="225" fill="#ff2a85" font-family="'Outfit', sans-serif" font-size="14" font-weight="800" text-anchor="middle" letter-spacing="3">GIVEMEPINK CINEMA 4K</text>
    <text x="300" y="250" fill="#94a3b8" font-family="'Outfit', sans-serif" font-size="12" text-anchor="middle">${subtitle}</text>
  </svg>`);
});

app.use('/cache', express.static(path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')))));

// Seekable HTTP 206 video range streaming
app.get('/media/:sourceId/*path', (req, res) => {
  const config = loadConfig();
  const mp = (config.mediaPaths || []).find(p => p.id === req.params.sourceId);
  if (!mp || !fs.existsSync(mp.path)) return res.status(404).send('Source path not found');

  const rawPath = req.params.path;
  const rel = Array.isArray(rawPath) ? rawPath.join(path.sep) : (rawPath || '');
  const fullPath = path.join(mp.path, rel);
  if (!fs.existsSync(fullPath)) return res.status(404).send('Video not found');

  const stat = fs.statSync(fullPath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = (end - start) + 1;
    const file = fs.createReadStream(fullPath, { start, end });
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': fullPath.endsWith('.mp4') ? 'video/mp4' : 'video/x-ms-wmv',
    });
    file.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': fullPath.endsWith('.mp4') ? 'video/mp4' : 'video/x-ms-wmv',
    });
    fs.createReadStream(fullPath).pipe(res);
  }
});

app.get('/api/stats', (req, res) => {
  const totalSets = db.prepare("SELECT count(1) as c FROM sets").get()?.c || 0;
  const totalModels = db.prepare("SELECT count(1) as c FROM models").get()?.c || 0;
  res.json({
    name: 'GiveMePink Cinema',
    port: PORT,
    totalSets,
    totalModels,
    status: 'online'
  });
});

app.get('/api/sets', (req, res) => {
  const search = req.query.search;
  let sql = `
    SELECT s.*, m.name as model_name, m.country as model_country
    FROM sets s
    LEFT JOIN models m ON s.model_id = m.id
    WHERE 1=1
  `;
  const params = [];
  if (search) {
    sql += " AND (s.title LIKE ? OR m.name LIKE ? OR s.episode_code LIKE ?)";
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  sql += " ORDER BY s.release_date DESC";
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/models', (req, res) => {
  res.json(db.prepare("SELECT * FROM models ORDER BY set_count DESC, name ASC").all());
});

app.get('/api/scan/status', (req, res) => {
  res.json(typeof getScanStatus === 'function' ? getScanStatus() : { scanning: false });
});

app.post('/api/scan', (req, res) => {
  try {
    scanAllMedia();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// Config & Multi-Path Endpoints
app.get("/api/config", (req, res) => {
  res.json(configManager.getConfig ? configManager.getConfig() : {});
});

app.post("/api/config", (req, res) => {
  try {
    const updated = configManager.updateConfig(req.body);
    res.json({ success: true, config: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/config/paths", (req, res) => {
  try {
    const { name, path: customPath, watch } = req.body || {};
    if (!customPath) return res.status(400).json({ error: "Path is required" });
    const entry = configManager.addMediaPath(name, customPath, watch);
    res.json({ success: true, entry, config: configManager.getConfig() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/config/paths/:id", (req, res) => {
  try {
    const removed = configManager.removeMediaPath(req.params.id);
    if (!removed) return res.status(404).json({ error: "Path not found" });
    res.json({ success: true, removed, config: configManager.getConfig() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/config/stashdb", (req, res) => {
  try {
    const { apiKey, endpoint } = req.body || {};
    const updated = configManager.updateStashDbConfig ? configManager.updateStashDbConfig({ apiKey, endpoint }) : {};
    res.json({ success: true, config: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/database/recreate", (req, res) => {
  try {
    db.exec("DELETE FROM media_items; DELETE FROM sets; DELETE FROM models;");
    if (typeof scanAllMedia === "function") scanAllMedia();
    res.json({ success: true, message: "Database recreated and rescanned successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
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
  attachEcosystemBridge(app, { folder: 'GiveMePink' });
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

app.listen(PORT, HOST, () => {
  console.log(`[GiveMePink] Cinema server listening on http://${HOST}:${PORT}`);
  const count = db.prepare("SELECT count(1) as c FROM sets").get()?.c || 0;
  if (count === 0) {
    try {
      seedInitialCinemaSets();
      scanAllMedia();
    } catch (e) {
      console.warn('Initial scan/seed warning:', e);
    }
  }
});

