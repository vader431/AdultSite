const welivetogetherProvider = require('./providers/welivetogether');
/**
 * WeLiveTogether Loft Server — Port 3007
 */
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');

const db = require('./db');
const configManager = require('./config');
const scanner = require('./scanner');

const auth = require('./auth');
const app = express();
app.disable('x-powered-by');
const config = configManager.getConfig();
const PORT = parseInt(process.env.PORT || config?.server?.port || '3007', 10);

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

// SVG Poster generator for instant preview and fallback
function generatePlaceholderPoster(title, room, filename) {
  const safeTitle = (title || 'Miami Loft Encounter').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeRoom = (room || 'Master Suite & Bed').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const isScrub = filename && filename.startsWith('scrub_');
  const frameText = isScrub ? `FRAME ${filename.replace(/[^0-4]/g, '')}` : '1080P HD';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="50%" stop-color="#18202e"/>
        <stop offset="100%" stop-color="#0c1017"/>
      </linearGradient>
      <linearGradient id="glow" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#06b6d4"/>
        <stop offset="100%" stop-color="#f43f5e"/>
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#bg)"/>
    <circle cx="560" cy="70" r="140" fill="#06b6d4" opacity="0.12"/>
    <circle cx="80" cy="290" r="150" fill="#f43f5e" opacity="0.12"/>
    <g transform="translate(30, 28)">
      <rect width="100" height="26" rx="13" fill="#06b6d4" fill-opacity="0.2" stroke="#06b6d4" stroke-width="1"/>
      <text x="50" y="17" font-family="system-ui, sans-serif" font-size="10" font-weight="bold" fill="#22d3ee" text-anchor="middle">${frameText}</text>
      <rect x="110" width="170" height="26" rx="13" fill="#ffffff" fill-opacity="0.08"/>
      <text x="195" y="17" font-family="system-ui, sans-serif" font-size="10" font-weight="600" fill="#cbd5e1" text-anchor="middle">${safeRoom}</text>
    </g>
    <text x="320" y="160" font-family="system-ui, -apple-system, sans-serif" font-size="28" font-weight="900" fill="#ffffff" text-anchor="middle" letter-spacing="2">🌴 WE LIVE TOGETHER</text>
    <text x="320" y="200" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="700" fill="url(#glow)" text-anchor="middle">${safeTitle}</text>
    <text x="320" y="235" font-family="system-ui, sans-serif" font-size="12" font-weight="500" fill="#64748b" text-anchor="middle">Miami Penthouse Reality Loft Archive</text>
  </svg>`;
}

// Static Client Files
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

// Dynamic Thumbnail & 5-Point Scrubber Route with Instant SVG Fallback
app.get('/cache/thumbs/scenes/:sceneId/:filename', (req, res, next) => {
  const { sceneId, filename } = req.params;
  const targetDir = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'thumbs', 'scenes', sceneId);
  const targetFile = path.join(targetDir, filename);

  if (fs.existsSync(targetFile)) return res.sendFile(targetFile);

  const scene = db.getSceneBySlug(sceneId);
  const title = scene?.title || sceneId.replace(/^scene-/, '').replace(/-/g, ' ');
  const room = scene?.room_location || 'Miami Penthouse';

  const match = filename.match(/^scrub_([0-4])\.webp$/);
  if (match && scene && scene.folder_path && fs.existsSync(scene.folder_path)) {
    const frameIdx = parseInt(match[1], 10);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

    const offsets = ['00:01:00', '00:06:00', '00:14:00', '00:22:00', '00:30:00'];
    const ffmpeg = spawn('ffmpeg', [
      '-ss', offsets[frameIdx] || '00:05:00',
      '-i', scene.folder_path,
      '-vframes', '1',
      '-vf', 'scale=500:-1',
      '-c:v', 'webp',
      '-quality', '80',
      '-y', targetFile
    ], { stdio: 'ignore' });

    ffmpeg.on('close', (code) => {
      if (code === 0 && fs.existsSync(targetFile)) return res.sendFile(targetFile);
      res.setHeader('Content-Type', 'image/svg+xml');
      return res.send(generatePlaceholderPoster(title, room, filename));
    });
    ffmpeg.on('error', () => {
      res.setHeader('Content-Type', 'image/svg+xml');
      return res.send(generatePlaceholderPoster(title, room, filename));
    });
    return;
  }

  // Fallback SVG response
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.send(generatePlaceholderPoster(title, room, filename));
});

// Dynamic Photo Scrubber Route
app.get('/cache/thumbs/photos/:photoId/:filename', (req, res) => {
  const { photoId, filename } = req.params;
  const targetDir = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'thumbs', 'photos', photoId);
  const targetFile = path.join(targetDir, filename);

  if (fs.existsSync(targetFile)) return res.sendFile(targetFile);

  const title = photoId.replace(/^photo-/, '').replace(/-/g, ' ');
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.send(generatePlaceholderPoster(title, 'Photo Vault Stills', filename));
});

// Video Streaming Route (HTTP 206 Partial Content)
app.get('/video/:id', (req, res) => {
  const scene = db.db.prepare('SELECT * FROM scenes WHERE id = ? OR slug = ?').get(req.params.id, req.params.id);
  if (!scene) return res.status(404).send('Scene not found');

  const filePath = scene.folder_path;
  if (!filePath || !fs.existsSync(filePath)) return res.status(404).send('File missing on disk');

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
});

// REST API
app.get('/api/stats', (req, res) => res.json(db.getStats()));
app.get('/api/scenes', (req, res) => res.json(db.getScenes(req.query)));
app.get('/api/scenes/:slug', (req, res) => {
  const scene = db.getSceneBySlug(req.params.slug);
  if (!scene) return res.status(404).json({ error: 'Scene not found' });
  res.json(scene);
});
app.get('/api/photos', (req, res) => res.json(db.getPhotos(req.query)));
app.get('/api/roommates', (req, res) => res.json(db.getRoommates(req.query)));
app.get('/api/roommates/:slug', (req, res) => {
  const roommate = db.getRoommateBySlug(req.params.slug);
  if (!roommate) return res.status(404).json({ error: 'Roommate not found' });
  res.json(roommate);
});
app.get('/api/pairings', (req, res) => res.json(db.getPairings(req.query)));
app.get('/api/rooms', (req, res) => res.json(db.getRooms()));
app.get('/api/eras', (req, res) => res.json(db.getEras()));

// ========================================================
// WeLiveTogether Gap Analysis & Official Catalog APIs
// ========================================================

// 1. Missing Encounters Gap Analysis
app.get('/api/catalog/missing', (req, res) => {
  try {
    const result = db.getMissingScenes(req.query);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Unified Encounters Catalog (Vault Encounters + Missing Gaps)
app.get('/api/catalog/unified', (req, res) => {
  try {
    const result = db.getUnifiedScenes(req.query);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Gap Analysis Overall Status
app.get('/api/gap/status', (req, res) => {
  try {
    const status = db.getGapStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Roommate Career Archive Completion
app.get('/api/roommates/:slug/completion', (req, res) => {
  try {
    const result = db.getRoommateCompletion(req.params.slug);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Official Poster Cover Proxy with Disk Cache
app.get('/api/gap/cover/:id', async (req, res) => {
  const { id } = req.params;
  const coversDir = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'thumbs', 'gap_covers');
  if (!fs.existsSync(coversDir)) fs.mkdirSync(coversDir, { recursive: true });

  const cachedFile = path.join(coversDir, `${id}.jpg`);
  if (fs.existsSync(cachedFile)) {
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    return res.sendFile(cachedFile);
  }

  const catalog = welivetogetherProvider.getCachedCatalog();
  const rel = catalog.find(r => String(r.id) === String(id) || `wlt-gap-${r.id}` === String(id));
  if (!rel) {
    res.setHeader('Content-Type', 'image/svg+xml');
    return res.send(generatePlaceholderPoster('Missing Release', 'WeLiveTogether Gap', 'gap_cover.svg'));
  }

  const norm = welivetogetherProvider.normalizeOfficialRelease(rel);
  if (!norm.cover_url) {
    res.setHeader('Content-Type', 'image/svg+xml');
    return res.send(generatePlaceholderPoster(norm.title, norm.room_location, 'gap_cover.svg'));
  }

  try {
    const https = require('node:https');
    https.get(norm.cover_url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'Referer': 'https://www.welivetogether.com/'
      },
      timeout: 10000
    }, cdnRes => {
      if (cdnRes.statusCode === 200) {
        const fileStream = fs.createWriteStream(cachedFile);
        cdnRes.pipe(fileStream);
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
        cdnRes.pipe(res);
      } else {
        res.redirect(norm.cover_url);
      }
    }).on('error', () => {
      res.redirect(norm.cover_url);
    });
  } catch (_) {
    res.redirect(norm.cover_url);
  }
});

// 6. 1-Click Sync Official Catalog
app.post('/api/metadata/sync-welivetogether', async (req, res) => {
  try {
    const releases = await welivetogetherProvider.fetchReleases({ maxReleases: 1000 }, true);
    const gap = db.getGapStatus();
    res.json({
      success: true,
      message: `Successfully synchronized ${releases.length} official WeLiveTogether releases`,
      catalogTotal: releases.length,
      gapStatus: gap
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Provider Releases Endpoint
app.get('/api/provider/welivetogether', async (req, res) => {
  try {
    const provider = require('./providers/welivetogether');
    const releases = await provider.fetchReleases(50);
    res.json({ success: true, count: releases.length, releases });
  } catch (err) {
    res.json({ success: false, error: err.message, releases: [] });
  }
});

app.get('/api/config', (req, res) => res.json(configManager.getConfig()));
app.post('/api/config', (req, res) => {
  configManager.save(req.body);
  res.json({ success: true, config: configManager.getConfig() });
});

app.post('/api/scan', (req, res) => {
  const result = scanner.scanAllMedia(req.body);
  res.json(result);
});
app.get('/api/scan/status', (req, res) => res.json(scanner.getScanStatus()));

app.post('/api/database/recreate', auth.requireAdminIfConfigured, (req, res) => {
  db.db.exec('DELETE FROM pairings; DELETE FROM scene_roommates; DELETE FROM scenes; DELETE FROM roommates;');
  const result = scanner.scanAllMedia({ force: true });
  if (db.getStats().sceneCount === 0) {
    db.seedInitialArchiveIfEmpty();
  }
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
  attachEcosystemBridge(app, { folder: 'WeLiveTogether' });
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
  console.log(`  WE LIVE TOGETHER — Miami Reality Loft Server           `);
  console.log(`  Port: ${PORT} | http://localhost:${PORT}              `);
  console.log(`========================================================`);
});
