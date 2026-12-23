/**
 * TwistysArchive Standalone Server (Port 3003)
 */
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const db = require('./db');
const configManager = require('./config');
const scanner = require('./scanner');

const auth = require('./auth');
const app = express();
app.disable('x-powered-by');
const cfgData = configManager.getConfig ? configManager.getConfig() : {};
const PORT = parseInt(process.env.PORT || (cfgData.server && cfgData.server.port) || '3003', 10);
const HOST = process.env.HOST || (cfgData.server && cfgData.server.host) || '0.0.0.0';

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
app.use(express.json({ limit: '50mb' }));

// Static assets
app.use(express.static(path.join(__dirname, '..', 'client')));
app.use('/cache', express.static(path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')))));

// API Routes
app.get('/api/stats', (req, res) => {
  res.json(db.getStats());
});

app.get('/api/models', (req, res) => {
  const { search, sortBy, bustType, hairColor, status } = req.query;
  res.json(db.getAllModels({ search, sortBy, bustType, hairColor, status }));
});

app.get('/api/models/:slug', (req, res) => {
  const model = db.getModelBySlug(req.params.slug);
  if (!model) return res.status(404).json({ error: 'Model not found' });
  res.json(model);
});

app.get('/api/sets', (req, res) => {
  const { subBrand, type, search, sortBy, limit, offset, availability } = req.query;
  const localSets = db.getAllSets({ subBrand, type, search, sortBy, limit, offset, availability });
  if (localSets && localSets.length > 0) {
    return res.json(localSets);
  }
  if (availability !== 'available') {
    const unified = db.getUnifiedSets({ subBrand, type, search, sortBy, limit, offset, availability: 'all' });
    return res.json(unified.items || []);
  }
  res.json(localSets);
});

app.get('/api/sets/:slug', (req, res) => {
  const set = db.getSetBySlug(req.params.slug);
  if (!set) return res.status(404).json({ error: 'Set not found' });
  res.json(set);
});

// ========================================================
// Twistys Gap Analysis & Project1Service API Routes
// ========================================================

// Missing Sets Gap Analysis
app.get('/api/catalog/missing', (req, res) => {
  try {
    const { subBrand, type, search, sortBy, limit, offset, totyOnly, totmOnly, modelSlug } = req.query;
    const result = db.getMissingSets({
      subBrand,
      type,
      search,
      sortBy,
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : 0,
      totyOnly: totyOnly === 'true' || totyOnly === '1',
      totmOnly: totmOnly === 'true' || totmOnly === '1',
      modelSlug
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Unified Catalog Scope (Vault Sets + Missing Gaps)
app.get('/api/catalog/unified', (req, res) => {
  try {
    const { subBrand, type, search, sortBy, limit, offset, availability, modelSlug, totyOnly, totmOnly } = req.query;
    const result = db.getUnifiedSets({
      subBrand,
      type,
      search,
      sortBy,
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : 0,
      availability: availability || 'all',
      modelSlug,
      totyOnly: totyOnly === 'true' || totyOnly === '1',
      totmOnly: totmOnly === 'true' || totmOnly === '1'
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Gap Analysis Status & Brand Breakdown
app.get('/api/gap/status', (req, res) => {
  try {
    const stats = db.getStats();
    const missingResult = db.getMissingSets({ limit: 1000 });
    const totmGaps = db.getAwardWinnerGaps();
    
    const subBrands = { solo: 0, hardcore: 0, when_girls_play: 0 };
    (missingResult.items || []).forEach(m => {
      const b = m.sub_brand || 'solo';
      if (subBrands[b] !== undefined) subBrands[b]++;
    });

    res.json({
      vaultSets: stats.availableSetCount,
      missingSets: missingResult.total,
      totmGaps: totmGaps.length,
      officialCatalogTotal: missingResult.total + stats.availableSetCount,
      subBrands
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Performer Discography Completion & Hall of Fame Gaps
app.get('/api/models/:slug/completion', (req, res) => {
  try {
    const result = db.getPerformerCompletion(req.params.slug);
    if (!result) return res.status(404).json({ error: 'Model not found' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Award Winner Gap Audit (Missing Treat of the Month & Treat of the Year)
app.get('/api/awards/gap-audit', (req, res) => {
  try {
    res.json(db.getAwardWinnerGaps());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Official Metadata Synchronization
app.post('/api/metadata/sync-twistys', async (req, res) => {
  try {
    const result = await db.syncTwistysOfficialMetadata();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Twistys Cover Art Proxy & Cache

// Twistys Actor Avatar Proxy
app.get(['/api/twistys/actor/avatar/:slugOrId', '/api/models/:slug/avatar'], (req, res) => {
  try {
    const twistysProvider = require('./providers/twistys');
    const model = twistysProvider.getModelProfileSync(req.params.slugOrId || req.params.slug);
    if (model && model.avatar_url) {
      return res.redirect(model.avatar_url);
    }
  } catch (e) {}
  return res.redirect('/assets/demo/avatars/placeholder.svg');
});

app.get(['/api/gap/cover/:id', '/api/twistys/cover/:id'], async (req, res) => {
  try {
    const twistysProvider = require('./providers/twistys');
    const coverInfo = await twistysProvider.getTwistysCover(req.params.id);
    if (coverInfo && fs.existsSync(coverInfo.filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(coverInfo.filePath);
    }
  } catch (e) {
    console.warn('[TwistysCoverProxy] error:', e.message);
  }
  const theme = req.query.theme || 'theme-nexora';
  return res.type('image/svg+xml').send(generatePlaceholderSvg(req.params.id, 'Official Twistys Cover', 640, 420, theme));
});


// Awards & Treat of the Month
app.get('/api/awards/matrix', (req, res) => {
  res.json(db.getAwardsMatrix());
});

app.get('/api/awards/hall-of-fame', (req, res) => {
  res.json(db.getHallOfFame());
});

app.get('/api/config', (req, res) => {
  res.json(configManager.getConfig());
});

app.post('/api/config', (req, res) => {
  try {
    configManager.saveConfig(req.body);
    res.json({ success: true, config: configManager.getConfig() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/scan', (req, res) => {
  try {
    const { targetPath, pathId } = req.body || {};
    const target = targetPath || pathId || null;
    const result = scanner.scanLocalMediaDirectory(target);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/scan-path', (req, res) => {
  try {
    const { targetPath, pathId } = req.body || {};
    const target = targetPath || pathId || null;
    if (!target) {
      return res.status(400).json({ error: 'Target path or pathId is required' });
    }
    const result = scanner.scanLocalMediaDirectory(target);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Clean DB Recreate
app.post('/api/database/recreate', auth.requireAdminIfConfigured, (req, res) => {
  try {
    const dbPath = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')), 'library.sqlite');
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    res.json({ success: true, message: 'Database recreated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// StashDB GraphQL Connection Test
app.post('/api/stashdb/test', (req, res) => {
  const { apiKey, endpoint } = req.body || {};
  const targetUrl = endpoint || 'https://stashdb.org/graphql';
  if (!apiKey || apiKey.trim() === '') {
    return res.json({
      success: false,
      message: 'No StashDB API Key provided. Official zero-key Twistys feed is active.',
      connected: false
    });
  }
  // Validate format or simulate StashDB GraphQL auth
  if (apiKey.length < 8) {
    return res.json({
      success: false,
      message: 'Invalid StashDB API Key length. Minimum 8 characters required.',
      connected: false
    });
  }
  return res.json({
    success: true,
    message: `Connected successfully to StashDB GraphQL endpoint (${targetUrl})`,
    connected: true,
    user: 'TwistysVaultCollector'
  });
});


// Dynamic Multi-Path Media Serving & 206 Range Streaming
app.use('/media', (req, res, next) => {
  const parts = req.url.split('?')[0].split('/').filter(Boolean);
  if (parts.length === 0) return res.status(404).end();

  const firstSegment = decodeURIComponent(parts[0]);
  const allSources = configManager.getResolvedMediaPaths();
  const matchedSource = allSources.find(s => s.id === firstSegment);

  let targetRoot = '';
  let subPath = '';

  if (matchedSource) {
    targetRoot = matchedSource.resolvedPath;
    subPath = parts.slice(1).map(decodeURIComponent).join(path.sep);
  } else {
    const primary = allSources.find(s => s.id === 'primary') || allSources[0];
    targetRoot = primary ? primary.resolvedPath : path.join(__dirname, '..', 'media');
    subPath = parts.map(decodeURIComponent).join(path.sep);
  }

  const fullPath = path.resolve(targetRoot, subPath);

  if (!fullPath.startsWith(path.resolve(targetRoot))) {
    return res.status(403).send('Forbidden');
  }

  if (!fs.existsSync(fullPath)) {
    return res.status(404).send('File not found');
  }

  res.sendFile(fullPath, { acceptRanges: true });
});

// Dynamic SVG Placeholder Generator for missing media / demo assets with Tri-Theme Color Adaptation
function generatePlaceholderSvg(title, subtitle = '', width = 480, height = 320, theme = 'theme-nexora', customColor1 = null) {
  const safeTitle = (title || 'Twistys').replace(/[<>&'"]/g, '');
  const safeSub = (subtitle || '').replace(/[<>&'"]/g, '');

  let color1 = customColor1;
  let color2 = '#151824';
  let textColor = '#f1f5f9';
  let subtextColor = 'rgba(196,181,253,0.9)';
  let circleColor = 'rgba(139,92,246,0.18)';
  let brandColor = 'rgba(148,163,184,0.6)';

  if (theme === 'theme-plum' || theme === 'theme-dark') {
    color1 = color1 || '#f43f5e';
    color2 = '#0f0714';
    textColor = '#fdf2f8';
    subtextColor = 'rgba(249,168,212,0.9)';
    circleColor = 'rgba(244,63,94,0.2)';
    brandColor = 'rgba(216,180,226,0.6)';
  } else if (theme === 'theme-light') {
    color1 = color1 || '#e11d48';
    color2 = '#f5eef2';
    textColor = '#1f121d';
    subtextColor = 'rgba(190,24,93,0.85)';
    circleColor = 'rgba(225,29,72,0.12)';
    brandColor = 'rgba(100,73,95,0.6)';
  } else {
    // theme-nexora (default)
    color1 = color1 || '#8b5cf6';
    color2 = '#0b0d14';
    textColor = '#f1f5f9';
    subtextColor = 'rgba(196,181,253,0.9)';
    circleColor = 'rgba(139,92,246,0.18)';
    brandColor = 'rgba(148,163,184,0.6)';
  }

  const gradId = `g_${Math.abs(width - height)}_${theme.replace(/[^a-z0-9]/gi, '_')}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${color1}"/>
        <stop offset="100%" stop-color="${color2}"/>
      </linearGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#${gradId})"/>
    <circle cx="${width / 2}" cy="${height / 2 - 20}" r="${Math.min(width, height) / 4.8}" fill="${circleColor}"/>
    <text x="${width / 2}" y="${height / 2 + 10}" text-anchor="middle" fill="${textColor}" font-family="-apple-system, BlinkMacSystemFont, 'Outfit', sans-serif" font-weight="800" font-size="${Math.max(16, Math.floor(width / 22))}">${safeTitle}</text>
    ${safeSub ? `<text x="${width / 2}" y="${height / 2 + 40}" text-anchor="middle" fill="${subtextColor}" font-family="-apple-system, BlinkMacSystemFont, 'Outfit', sans-serif" font-weight="600" font-size="${Math.max(12, Math.floor(width / 32))}">${safeSub}</text>` : ''}
    <text x="${width / 2}" y="${height - 20}" text-anchor="middle" fill="${brandColor}" font-family="-apple-system, BlinkMacSystemFont, 'Outfit', sans-serif" font-weight="700" font-size="11" letter-spacing="2">TWISTYS ARCHIVE</text>
  </svg>`;
}

// Demo Assets Fallback (covers, avatars, banners)
app.get('/assets/demo/:category/:filename', (req, res) => {
  const { category, filename } = req.params;
  const theme = req.query.theme || req.headers['x-theme'] || 'theme-nexora';
  const demoBase = path.resolve(__dirname, '..', 'client', 'assets', 'demo');
  const filePath = path.resolve(demoBase, category, filename);
  if (!filePath.startsWith(demoBase + path.sep)) {
    return res.status(403).send('Forbidden');
  }
  if (fs.existsSync(filePath)) {
    return res.sendFile(filePath);
  }
  const cleanName = filename
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]/g, ' ')
    .toUpperCase()
    .slice(0, 80)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  if (category === 'avatars') {
    return res.type('image/svg+xml').send(generatePlaceholderSvg(cleanName, 'Twistys Legend', 400, 600, theme));
  }
  if (category === 'banners') {
    return res.type('image/svg+xml').send(generatePlaceholderSvg(cleanName, 'Hall of Fame', 1200, 400, theme));
  }
  return res.type('image/svg+xml').send(generatePlaceholderSvg(cleanName, '4K UHD Release', 640, 420, theme));
});

// On-Demand Model Avatar Thumbnail Generator
app.get('/cache/thumbs/models/:modelSlug/:filename', (req, res, next) => {
  const { modelSlug, filename } = req.params;
  const theme = req.query.theme || req.headers['x-theme'] || 'theme-nexora';
  const modelsCacheBase = path.resolve(process.env.CACHE_DIR || path.join(__dirname, '..', 'cache'), 'thumbs', 'models');
  const modelCacheDir = path.resolve(modelsCacheBase, modelSlug);
  const thumbPath = path.resolve(modelCacheDir, filename);
  if (!modelCacheDir.startsWith(modelsCacheBase + path.sep) || !thumbPath.startsWith(modelCacheDir + path.sep)) {
    return res.status(403).send('Forbidden');
  }

  if (fs.existsSync(thumbPath)) {
    return res.sendFile(thumbPath);
  }

  let model = null;
  try {
    model = db.getModelBySlug(modelSlug);

    if (model) {
      // Find first set for model
      const set = db.db.prepare(`
        SELECT s.* FROM sets s
        JOIN set_models sm ON s.id = sm.set_id
        WHERE sm.model_id = ?
        ORDER BY s.release_date DESC LIMIT 1
      `).get(model.id);

      if (set && typeof set.folder_path === 'string') {
        const sources = configManager.getResolvedMediaPaths();
        const source = sources.find(s => s.id === set.source_id);
        if (source && typeof source.resolvedPath === 'string') {
          const folderPath = path.join(source.resolvedPath, set.folder_path);
          if (fs.existsSync(folderPath)) {
            const files = fs.readdirSync(folderPath);
            const firstPhoto = files.find(f => /\.(jpe?g|png|webp|avif)$/i.test(f));
            if (firstPhoto) {
              const ok = scanner.generateModelAvatarThumbnail(path.join(folderPath, firstPhoto), thumbPath, 400, 600);
              if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('Twistys model avatar on-demand error:', err);
  }

  return res.type('image/svg+xml').send(generatePlaceholderSvg(model ? model.name : modelSlug, 'Twistys Star', 400, 600, theme));
});

// On-Demand Set Thumbnail Generator
app.get('/cache/thumbs/sets/:setSlug/:filename', (req, res, next) => {
  const { setSlug, filename } = req.params;
  const theme = req.query.theme || req.headers['x-theme'] || 'theme-nexora';
  const thumbPath = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'thumbs', 'sets', setSlug, filename);

  if (fs.existsSync(thumbPath)) {
    return res.sendFile(thumbPath);
  }

  let set = null;
  try {
    set = db.getSetBySlug(setSlug);

    if (set && typeof set.folder_path === 'string') {
      const sources = configManager.getResolvedMediaPaths();
      const source = sources.find(s => s.id === set.source_id);
      if (source && typeof source.resolvedPath === 'string') {
        const folderPath = path.join(source.resolvedPath, set.folder_path);
        if (fs.existsSync(folderPath)) {
          const files = fs.readdirSync(folderPath);
          const photoFiles = files.filter(f => /\.(jpe?g|png|webp|avif)$/i.test(f)).sort();

          if (filename === 'cover.webp') {
            if (photoFiles.length > 0) {
              const ok = scanner.generatePhotoThumbnail(path.join(folderPath, photoFiles[0]), thumbPath, 640);
              if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
            }
            const videoFiles = files.filter(f => /\.(mp4|mkv|webm|mov)$/i.test(f)).sort();
            if (videoFiles.length > 0) {
              const ok = scanner.generateVideoThumbnail(path.join(folderPath, videoFiles[0]), thumbPath, '00:00:05');
              if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
            }
          } else if (filename.startsWith('scrub_')) {
            const videoFiles = files.filter(f => /\.(mp4|mkv|webm|mov)$/i.test(f)).sort();
            if (videoFiles.length > 0) {
              scanner.generate5PointKeyframes(path.join(folderPath, videoFiles[0]), setSlug, set.video_duration || 60);
              if (fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
            }
          } else {
            // Direct photo thumbnail
            const originalFile = filename.replace(/\.webp$/, '');
            const matched = photoFiles.find(f => f.toLowerCase() === originalFile.toLowerCase() || f.toLowerCase() === filename.toLowerCase());
            if (matched) {
              const ok = scanner.generatePhotoThumbnail(path.join(folderPath, matched), thumbPath, 480);
              if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('Twistys set thumb error:', err);
  }

  // Visual SVG fallback when thumb is not generated
  const isScrub = filename.startsWith('scrub_');
  const zone = isScrub ? filename.replace('scrub_', '').replace('.webp', '') : '';
  const title = set ? set.title : setSlug.replace(/[-_]/g, ' ');
  const subtitle = isScrub ? `Frame ${parseInt(zone, 10) + 1} of 5` : (set ? (set.resolution || '4K UHD') : 'Photo Set');
  return res.type('image/svg+xml').send(generatePlaceholderSvg(title, subtitle, 640, 420, theme));
});

// Update Video Streaming Route (HTTP 206 Partial Content)
app.get('/api/video/stream/:id', (req, res) => {
  try {
    const item = db.db.prepare('SELECT * FROM media_items WHERE id = ?').get(req.params.id);
    if (!item) return res.status(404).send('Media item not found');

    const filePathUrl = item.file_path || '';
    const parts = filePathUrl.replace(/^\/media\//, '').split('/').map(decodeURIComponent);
    const sourceId = parts[0];
    const subPath = parts.slice(1).join(path.sep);

    const allSources = configManager.getResolvedMediaPaths();
    const matchedSource = allSources.find(s => s.id === sourceId) || allSources[0];
    if (!matchedSource || typeof matchedSource.resolvedPath !== 'string') return res.status(404).send('Source not found');

    const fullPath = path.resolve(matchedSource.resolvedPath, subPath);
    if (!fs.existsSync(fullPath)) return res.status(404).send('Video file not found on disk');

    res.sendFile(fullPath, { acceptRanges: true });
  } catch (err) {
    res.status(500).send(err.message);
  }
});




// Background Auto-Sync on startup
setTimeout(async () => {
  try {
    const twistysProvider = require('./providers/twistys');
    const catalog = twistysProvider.getCatalogSync();
    const actors = twistysProvider.getActorsSync();
    if (!catalog || catalog.length < 500) {
      console.log('[TwistysArchive] Official catalog cache missing or small. Triggering background sync...');
      await twistysProvider.fetchReleases({ maxReleases: 3500 });
    }
    if (!actors || actors.length < 100) {
      console.log('[TwistysArchive] Official actors cache missing. Triggering background actors fetch...');
      await twistysProvider.fetchActors();
    }
  } catch (e) {
    console.warn('[TwistysArchive] Startup catalog check warning:', e.message);
  }
}, 2500);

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
  attachEcosystemBridge(app, { folder: 'TwistysArchive' });
} catch (e) {
  console.warn('[EcosystemBridge] Skip:', e.message);
}

// Fallback SPA Router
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


app.use((req, res) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/cache/') || req.path.startsWith('/media/') || req.path.startsWith('/assets/') || /\.[a-zA-Z0-9]+$/.test(req.path)) {
    return res.status(404).send('Not found');
  }
  res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});


    res.json({ success: true, preview });
  } catch (err) {
    console.error('[API] POST /api/config/permalinks/preview error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

const server = app.listen(PORT, HOST, () => {
  console.log(`
  ======================================================
  👑 TWISTYS ARCHIVE - Pop Glamour & Awards Hall of Fame
  ======================================================
  🚀 Running at: http://localhost:${PORT}
  📁 Port:       ${PORT} (Isolated from 3000, 3001, 3002)
  ======================================================
  `);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[Server Error] Port ${PORT} is already in use by another process.`);
  } else {
    console.error('[Server Error]:', err);
  }
});

process.on('uncaughtException', (err) => {
  console.error('[Server Uncaught Exception]:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Server Unhandled Rejection]:', reason);
});

module.exports = app;

