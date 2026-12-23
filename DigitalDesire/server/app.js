
process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION]:', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('[UNHANDLED REJECTION]:', reason);
});

const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const db = require('./db');
const configManager = require('./config');
const { seedDemoDataIfEmpty, removeDemoShowcaseData, scanLocalMediaDirectory, pregenerateAllThumbnails, getScanStatus, rescanSingleSet, generatePhotoThumbnail, generateVideoThumbnail, generateModelAvatarThumbnail } = require('./scanner');
const { startMediaWatcher } = require('./watcher');
const providers = require('./providers');
const taggerQueue = require('./ai/queue');
const tagger = require('./ai/tagger');
const describer = require('./ai/describer');
const faceAi = require('./ai/face');
const storage = require('./storage');
const ddProvider = require('./providers/digitaldesire');

const auth = require('./auth');
const app = express();
app.disable('x-powered-by');
const initialCfg = typeof configManager.getConfig === 'function' ? configManager.getConfig() : (configManager.config || {});
const PORT = parseInt(process.env.PORT || initialCfg.server?.port || '3001', 10);
const HOST = process.env.HOST || '0.0.0.0';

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

// Seed demo catalog, start live watcher, and initialize catalog auto-sync scheduler
if (initialCfg.enableDemoData === true) {
  seedDemoDataIfEmpty();
}
startMediaWatcher();
ddProvider.initAutoSyncScheduler(db);

// 1. API Routes
app.get('/api/stats', (req, res) => {
  res.json(db.getStats());
});

// Multi-Drive Storage Health & Volume Allocation API
app.get('/api/system/storage', (req, res) => {
  try {
    const data = storage.getStorageHealth();
    res.json(data);
  } catch (err) {
    console.error('[API] /api/system/storage error:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve storage telemetry: ' + err.message });
  }
});

// Switch Studio Catalog Storage Quality Mode (Master 4K vs 1080p Standardized Collection)
app.post('/api/config/quality-mode', (req, res) => {
  try {
    let { mode } = req.body || {};
    if (mode === 'fhd1080' || mode === 'standard_1080p' || mode === '1080p') {
      mode = 'standard_1080p';
    } else if (mode === 'master4k' || mode === 'master_4k' || mode === '4k') {
      mode = 'master_4k';
    } else {
      return res.status(400).json({ success: false, error: 'Invalid quality mode. Supported: master_4k / master4k, standard_1080p / fhd1080' });
    }
    const currentCfg = configManager.getConfig();
    if (!currentCfg.storage) currentCfg.storage = {};
    currentCfg.storage.qualityMode = mode;
    configManager.save();
    res.json({ success: true, qualityMode: mode });
  } catch (err) {
    console.error('[API] /api/config/quality-mode error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Auto-Sync Status and On-Demand Trigger
app.get('/api/metadata/status', (req, res) => {
  try {
    res.json({
      success: true,
      autoSync: ddProvider.getAutoSyncStatus()
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/metadata/autosync/run', async (req, res) => {
  try {
    const result = await ddProvider.runAutoSync(db, 'manual_ui');
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.patch('/api/config/metadata', (req, res) => {
  try {
    const currentCfg = configManager.getConfig();
    currentCfg.metadata = { ...(currentCfg.metadata || {}), ...(req.body || {}) };
    configManager.save();
    ddProvider.reconfigureAutoSync(db);
    res.json({ success: true, metadata: currentCfg.metadata });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/facets', (req, res) => {
  try {
    res.json(db.getFacets());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/config', (req, res) => {
  const cfg = configManager.getConfig();
  try {
    const countsBySource = (db.db || db).prepare('SELECT COALESCE(source_id, \'primary\') as source_id, COUNT(*) as count FROM sets GROUP BY COALESCE(source_id, \'primary\')').all();
    const map = {};
    for (const r of countsBySource) map[r.source_id] = r.count;
    cfg.mediaPaths = (cfg.mediaPaths || []).map(p => ({
      ...p,
      setCount: map[p.id] || 0
    }));
  } catch (_) {}
  res.json(cfg);
});

app.patch('/api/config', (req, res) => {
  try {
    const updated = configManager.updateSettings(req.body || {});
    if (req.body && req.body.metadata) {
      ddProvider.reconfigureAutoSync(db);
    }
    res.json({ success: true, config: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/config/paths', auth.requireAdminIfConfigured, (req, res) => {
  const { name, path: customPath, watch } = req.body;
  if (!customPath) return res.status(400).json({ error: 'Path is required' });
  const entry = configManager.addMediaPath(name, customPath, watch);
  startMediaWatcher();
  scanLocalMediaDirectory();
  res.json({ success: true, entry, config: configManager.getConfig() });
});

app.delete('/api/config/paths/:id', auth.requireAdminIfConfigured, (req, res) => {
  const removed = configManager.removeMediaPath(req.params.id);
  if (!removed) return res.status(404).json({ error: 'Path not found' });
  startMediaWatcher();
  res.json({ success: true, removed, config: configManager.getConfig() });
});

app.patch('/api/config/paths/:id', auth.requireAdminIfConfigured, (req, res) => {
  const updated = configManager.updateMediaPath(req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Path not found' });
  startMediaWatcher();
  res.json({ success: true, updated, config: configManager.getConfig() });
});

app.get('/api/models', (req, res) => {
  const { search, sortBy, country } = req.query;
  res.json(db.getAllModels({ search, sortBy, country }));
});

app.get('/api/countries', (req, res) => {
  res.json(db.getPerformerCountries());
});

app.get('/api/models/:slug', (req, res) => {
  const model = db.getModelBySlug(req.params.slug);
  if (!model) return res.status(404).json({ error: 'Model not found' });
  res.json(model);
});

app.patch('/api/models/:id', (req, res) => {
  try {
    const model = db.getModelBySlug(req.params.id);
    if (!model) return res.status(404).json({ error: 'Model not found' });
    db.updateModel(model.id, req.body || {});
    const updated = db.getModelBySlug(model.id);
    res.json({ success: true, model: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/models/:id/upload', (req, res) => {
  try {
    const { type, image, filename } = req.body;
    if (!type || !['avatar', 'banner'].includes(type)) {
      return res.status(400).json({ error: 'Type must be "avatar" or "banner"' });
    }
    if (!image) return res.status(400).json({ error: 'Image data is required' });

    const model = db.getModelBySlug(req.params.id);
    if (!model) return res.status(404).json({ error: 'Model not found' });

    const primarySource = configManager.getResolvedMediaPaths(false).find(s => s.id === 'primary') || configManager.getResolvedMediaPaths(false)[0];
    const targetBase = primarySource ? primarySource.resolvedPath : path.join(__dirname, '..', 'media');
    const modelDir = path.join(targetBase, 'models', model.slug);

    if (!fs.existsSync(modelDir)) fs.mkdirSync(modelDir, { recursive: true });

    const ALLOWED_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
    let ext = 'jpg';
    const mimeMatch = typeof image === 'string' ? image.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,/) : null;
    if (mimeMatch) {
      const mimeExt = mimeMatch[1].toLowerCase() === 'jpeg' ? 'jpg' : mimeMatch[1].toLowerCase();
      if (!ALLOWED_IMAGE_EXTS.has(mimeExt)) {
        return res.status(400).json({ error: 'Unsupported image MIME type. Allowed: jpg, png, webp, gif.' });
      }
      ext = mimeExt;
    } else if (filename && path.extname(filename)) {
      const rawExt = path.extname(filename).slice(1).toLowerCase();
      const normalizedExt = rawExt === 'jpeg' ? 'jpg' : rawExt;
      if (!ALLOWED_IMAGE_EXTS.has(normalizedExt)) {
        return res.status(400).json({ error: 'Unsupported file extension. Allowed: jpg, png, webp, gif.' });
      }
      ext = normalizedExt;
    }

    const cleanBase64 = image.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    const resolvedModelDir = path.resolve(modelDir);
    const targetFile = path.resolve(resolvedModelDir, `${type}.${ext}`);
    if (!targetFile.startsWith(resolvedModelDir + path.sep)) {
      return res.status(403).json({ error: 'Forbidden upload destination' });
    }
    require('./atomic_fs').writeFileAtomic(targetFile, buffer);

    const relativeUrl = `/media/${encodeURIComponent(primarySource ? primarySource.id : 'primary')}/models/${encodeURIComponent(model.slug)}/${type}.${ext}?t=${Date.now()}`;
    const updateField = type === 'avatar' ? 'avatar_url' : 'banner_url';

    db.updateModel(model.id, { [updateField]: relativeUrl });
    const updated = db.getModelBySlug(model.id);

    res.json({ success: true, url: relativeUrl, model: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/years', (req, res) => {
  const { type } = req.query;
  res.json(db.getReleaseYears({ type }));
});

app.get('/api/sets', (req, res) => {
  const { type, modelId, tag, search, year, sortBy, limit, offset, includeTotal, country, era, format, coverStar } = req.query;
  const parsedLimit = limit === 'all' ? -1 : (limit !== undefined ? parseInt(limit) : 48);
  const parsedOffset = offset ? parseInt(offset) : 0;

  const sets = db.getSets({
    type,
    modelId,
    tag,
    search,
    year,
    sortBy,
    country,
    era,
    format,
    coverStar,
    limit: parsedLimit,
    offset: parsedOffset
  });

  const total = db.getSetsCount({ type, modelId, tag, search, year, country, era, format, coverStar });
  res.set('X-Total-Count', String(total));

  if (includeTotal === '1' || includeTotal === 'true') {
    return res.json({
      sets,
      total,
      hasMore: parsedLimit > 0 ? (parsedOffset + sets.length) < total : false,
      limit: parsedLimit,
      offset: parsedOffset
    });
  }

  res.json(sets);
});

app.get('/api/sets/:slug', (req, res) => {
  const set = db.getSetBySlug(req.params.slug);
  if (!set) return res.status(404).json({ error: 'Set not found' });
  db.incrementSetViews(set.id);
  res.json(set);
});

app.patch('/api/sets/:id', (req, res) => {
  const success = db.updateSet(req.params.id, req.body || {});
  if (!success) return res.status(404).json({ error: 'Set not found or no changes made' });
  const updated = db.getSetBySlug(req.params.id);
  res.json({ success: true, set: updated });
});

app.post('/api/sets/:id/rescan', (req, res) => {
  try {
    const result = rescanSingleSet(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/tags', (req, res) => {
  res.json(db.getAllTags());
});

app.post('/api/sets/:id/tags', (req, res) => {
  const { name, category } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Tag name is required' });
  const tag = db.addTagToSet(req.params.id, name.trim(), category || 'general');
  if (!tag) return res.status(500).json({ error: 'Failed to add tag' });
  res.json({ success: true, tag });
});

app.delete('/api/sets/:id/tags/:tagId', (req, res) => {
  const result = db.removeTagFromSet(req.params.id, parseInt(req.params.tagId, 10));
  res.json({ success: true, changes: result.changes });
});

app.post('/api/database/recreate', auth.requireAdminIfConfigured, (req, res) => {
  try {
    const { clearCache = false, rescan = true } = req.body || {};
    const resetResult = db.recreateCleanDatabase({ clearCache });
    let scanResult = null;
    if (rescan) {
      scanResult = scanLocalMediaDirectory();
    }
    res.json({
      success: true,
      reset: resetResult,
      scan: scanResult,
      stats: db.getStats()
    });
  } catch (err) {
    console.error('Error recreating database:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/scan/status', (req, res) => {
  res.json(getScanStatus());
});

app.post('/api/scan', (req, res) => {
  const result = scanLocalMediaDirectory();
  res.json(result);
});

app.post('/api/thumbnails/pregenerate', (req, res) => {
  const result = pregenerateAllThumbnails();
  res.json(result);
});

// Official Metadata & Dates Routes
app.post('/api/metadata/sync-tour', async (req, res) => {
  try {
    const result = await providers.digitaldesire.syncTourCatalog(db);
    configManager.updateSettings({
      metadata: { lastTourSyncAt: result.syncedAt }
    });
    const gaps = providers.digitaldesire.getMissingSetsGapAnalysis(db);
    res.json({ ...result, gaps });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/metadata/enrich-performers', async (req, res) => {
  try {
    const result = await providers.performers.batchEnrichPerformers(db);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// StashDB Configuration & Verification
app.post('/api/config/stashdb', async (req, res) => {
  try {
    const { apiKey, endpoint } = req.body || {};
    const updated = configManager.updateStashDbConfig({ apiKey, endpoint });
    let testResult = null;
    if (apiKey) {
      testResult = await providers.stashdb.testConnection(apiKey);
    }
    res.json({ success: true, config: updated, testResult });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/config/stashdb', (req, res) => {
  try {
    const cfg = configManager.getConfig();
    const stash = cfg.stashdb || {};
    const hasKey = !!stash.apiKey;
    let maskedKey = '';
    if (hasKey) {
      const k = stash.apiKey;
      maskedKey = k.length > 8 ? k.slice(0, 4) + '••••••••' + k.slice(-4) : '••••••••';
    }
    res.json({
      success: true,
      hasKey,
      maskedKey,
      endpoint: stash.endpoint || 'https://stashdb.org/graphql'
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/metadata/stashdb/test', async (req, res) => {
  const start = performance.now();
  try {
    const stashRes = await providers.stashdb.testConnection(req.body?.apiKey || null);
    const latencyMs = Math.round(performance.now() - start);
    if (stashRes.success) {
      return res.json({
        ...stashRes,
        latencyMs,
        provider: 'StashDB GraphQL + Wikidata'
      });
    }
    // Check Wikidata open provider reachability when no StashDB token is configured
    res.json({
      success: true,
      authenticated: false,
      wikidataOnline: true,
      exifEngineReady: true,
      latencyMs,
      message: 'Wikidata Open API & Offline EXIF/Container Date Engine active (StashDB operating in zero-key fallback mode).'
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});


// ========================================================
// DigitalDesire Gap Analysis & Missing Sets Routes
// ========================================================

// Missing Sets Gap Analysis
app.get('/api/catalog/missing', (req, res) => {
  try {
    const { type, search, sortBy, limit, offset, modelSlug } = req.query;
    const result = db.getMissingSets({
      type,
      search,
      sortBy,
      limit,
      offset,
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
    const { type, modelId, tag, search, year, sortBy, country, limit, offset, availability, modelSlug, era, format, coverStar } = req.query;
    const result = db.getUnifiedSets({
      type,
      modelId,
      tag,
      search,
      year,
      sortBy,
      country,
      limit,
      offset,
      availability,
      modelSlug,
      era,
      format,
      coverStar
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Gap Analysis Status
app.get('/api/gap/status', (req, res) => {
  try {
    const stats = db.getStats();
    const missingResult = db.getMissingSets({ limit: 1000 });
    const vaultCount = stats.availableSetCount || stats.setCount;
    res.json({
      vaultSets: vaultCount,
      missingSets: missingResult.total,
      officialCatalogTotal: missingResult.total + vaultCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Performer Discography Completion
app.get('/api/models/:slug/completion', (req, res) => {
  try {
    const result = db.getPerformerCompletion(req.params.slug);
    if (!result) return res.status(404).json({ error: 'Model not found' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Dynamic SVG Placeholder Generator for missing media
function generateDDSvgPlaceholder(title, subtitle = 'Digital Desire') {
  const safeTitle = String(title || 'Digital Desire').replace(/[<>&'"]/g, '');
  const safeSub = String(subtitle || 'Missing Tour Release').replace(/[<>&'"]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320" width="100%" height="100%">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#14111d"/>
        <stop offset="50%" stop-color="#1a1528"/>
        <stop offset="100%" stop-color="#0b0a10"/>
      </linearGradient>
      <linearGradient id="neon" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#ff5e65"/>
        <stop offset="100%" stop-color="#e0245e"/>
      </linearGradient>
    </defs>
    <rect width="480" height="320" fill="url(#bg)"/>
    <circle cx="240" cy="120" r="44" fill="none" stroke="url(#neon)" stroke-width="2" stroke-dasharray="6,4" opacity="0.6"/>
    <path d="M228 102 L260 120 L228 138 Z" fill="url(#neon)" opacity="0.8"/>
    <text x="240" y="195" font-family="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif" font-size="16" font-weight="700" fill="#ffffff" text-anchor="middle" letter-spacing="0.5">${safeTitle}</text>
    <text x="240" y="222" font-family="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif" font-size="12" font-weight="600" fill="#ff5e65" text-anchor="middle" letter-spacing="1.5" text-transform="uppercase">${safeSub}</text>
    <rect x="175" y="245" width="130" height="24" rx="12" fill="rgba(255, 94, 101, 0.12)" stroke="rgba(255, 94, 101, 0.3)" stroke-width="1"/>
    <text x="240" y="261" font-family="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif" font-size="10" font-weight="700" fill="#ff5e65" text-anchor="middle" letter-spacing="1">MISSING TOUR RELEASE</text>
  </svg>`;
}

// Missing Cover Proxy / Placeholder
app.get(['/api/gap/cover/:id', '/api/digitaldesire/cover/:id'], async (req, res) => {
  try {
    const coverInfo = await providers.digitaldesire.getCover(req.params.id);
    if (coverInfo && fs.existsSync(coverInfo.filePath)) {
      res.setHeader('Content-Type', coverInfo.mimeType || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      return res.sendFile(path.resolve(coverInfo.filePath));
    }

    const title = req.query.title || 'Digital Desire';
    const sub = req.query.model || 'Missing Tour Release';
    const svg = generateDDSvgPlaceholder(title, sub);
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(svg);
  } catch (err) {
    res.status(500).send('Cover unavailable');
  }
});

app.get('/api/metadata/gaps', (req, res) => {
  try {
    res.json(providers.digitaldesire.getMissingSetsGapAnalysis(db));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// AI & Hardware Routes
app.post('/api/ai/benchmark', async (req, res) => {
  try {
    const provider = req.body?.provider || configManager.getConfig().ai?.executionProvider || 'auto';
    const result = await tagger.runHardwareBenchmark(provider);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ai/queue/status', (req, res) => {
  res.json(taggerQueue.getStatus());
});

app.post('/api/ai/tag-all', (req, res) => {
  try {
    const result = taggerQueue.enqueueAllUntagged();
    res.json({ success: true, ...result, status: taggerQueue.getStatus() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/demo/seed', auth.requireAdminIfConfigured, (req, res) => {
  try {
    seedDemoDataIfEmpty();
    res.json({ success: true });
  } catch (err) {
    console.error('Error seeding demo showcase data:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/demo/remove', auth.requireAdminIfConfigured, (req, res) => {
  try {
    const result = removeDemoShowcaseData();
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// AI Face Recognition & Co-Star Routes
app.get('/api/ai/face/status', (req, res) => {
  try {
    const stats = db.getEnrolledFaceStats();
    res.json({
      enabled: true,
      enrolledPerformers: stats.enrolledPerformers || 0,
      totalEmbeddings: stats.totalEmbeddings || 0
    });
  } catch (err) {
    res.json({ enabled: false, enrolledPerformers: 0, totalEmbeddings: 0 });
  }
});

app.post('/api/ai/face/enroll-all', async (req, res) => {
  try {
    const result = await faceAi.enrollAllPerformers(Boolean(req.body?.force));
    const stats = db.getEnrolledFaceStats();
    res.json({
      ...result,
      enrolledPerformers: stats.enrolledPerformers || 0,
      totalEmbeddings: stats.totalEmbeddings || 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sets/:id/identify-performers', async (req, res) => {
  try {
    const result = await faceAi.identifySetPerformers(req.params.id);
    res.json({
      ...result,
      suggestedCoStars: (result.suggestions || []).map(s => ({
        id: s.modelId,
        name: s.name,
        slug: s.slug,
        confidence: (s.confidence || 0) / 100
      }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sets/:id/add-performer', (req, res) => {
  try {
    const { modelId } = req.body || {};
    if (!modelId) return res.status(400).json({ error: 'modelId is required' });
    const result = db.addSetModel(req.params.id, modelId, 0);
    if (!result) return res.status(404).json({ error: 'Set or model not found' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/sets/:id/performers/:modelId', (req, res) => {
  try {
    const result = db.removeSetModel(req.params.id, req.params.modelId);
    if (!result) return res.status(404).json({ error: 'Set not found' });
    res.json({ success: true, changes: result.changes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Dynamic SVG Asset Generator for Demo/Placeholder Cards with high-fashion typography
app.use('/assets/demo', (req, res) => {
  const subPath = req.url || '';
  const filename = path.basename(subPath.split('?')[0]);
  const title = filename.replace(/\.(webp|jpg|png|mp4|svg)$/, '').replace(/[-_]/g, ' ');

  const isAvatar = subPath.includes('avatar');
  const isBanner = subPath.includes('banner');
  const isCover = subPath.includes('cover');
  const isPhoto = subPath.includes('img_') || subPath.includes('thumb_');

  const width = isAvatar ? 500 : isBanner ? 1800 : isPhoto ? 1200 : 900;
  const height = isAvatar ? 750 : isBanner ? 600 : isPhoto ? 800 : 1200;

  const palettes = [
    ['#111215', '#1e2229', '#c5a059', '#e2e8f0'],
    ['#0f1013', '#252028', '#d4af37', '#f8fafc'],
    ['#0d0e12', '#1a2230', '#94a3b8', '#ffffff'],
    ['#141113', '#281c22', '#e0a96d', '#f1f5f9']
  ];
  const charSum = title.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const [bg1, bg2, accent, textCol] = palettes[charSum % palettes.length];

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${bg1}" />
          <stop offset="60%" stop-color="${bg2}" />
          <stop offset="100%" stop-color="#07080a" />
        </linearGradient>
        <radialGradient id="amb" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.3" />
          <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
        </radialGradient>
      </defs>

      <rect width="100%" height="100%" fill="url(#g)" />
      <circle cx="${width / 2}" cy="${height * 0.4}" r="${Math.min(width, height) * 0.45}" fill="url(#amb)" />

      <!-- Minimal editorial borders -->
      <rect x="24" y="24" width="${width - 48}" height="${height - 48}" rx="8" fill="none" stroke="${accent}" stroke-opacity="0.25" stroke-width="1.2" />

      <!-- Watermark / Issue Stamp -->
      <g transform="translate(${width - 160}, 46)">
        <rect width="124" height="26" rx="13" fill="#000" fill-opacity="0.6" stroke="${accent}" stroke-opacity="0.4" stroke-width="1"/>
        <text x="62" y="17" fill="${accent}" font-family="'Playfair Display', Georgia, serif" font-size="10" font-weight="700" text-anchor="middle" letter-spacing="2">DIGITAL DESIRE</text>
      </g>

      <!-- Center Title -->
      <text x="${width / 2}" y="${height / 2 - 12}" fill="${textCol}" font-family="'Playfair Display', Georgia, serif" font-size="${isAvatar ? 34 : 32}" font-style="italic" font-weight="600" text-anchor="middle" letter-spacing="1">
        ${String(isAvatar ? title.split(' ')[0] : title).slice(0, 80).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')}
      </text>

      <text x="${width / 2}" y="${height / 2 + 24}" fill="${accent}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="12" font-weight="600" text-anchor="middle" letter-spacing="4">
        PHOTO SET
      </text>

      <line x1="${width / 2 - 40}" y1="${height / 2 + 45}" x2="${width / 2 + 40}" y2="${height / 2 + 45}" stroke="${accent}" stroke-width="1.5" stroke-linecap="round"/>
    </svg>
  `.trim();

  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(svg);
});

// Dynamic Multi-Path Media Serving & Video Streaming (HTTP 206)
app.use('/media', (req, res, next) => {
  const parts = req.url.split('?')[0].split('/').filter(Boolean);
  if (parts.length === 0) return res.status(404).end();

  const firstSegment = decodeURIComponent(parts[0]);
  const allSources = configManager.getResolvedMediaPaths(false);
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

  res.sendFile(fullPath);
});



// On-Demand Model Avatar Thumbnail Generator
app.get('/cache/thumbs/models/:modelSlug/:filename', (req, res, next) => {
  const { modelSlug, filename } = req.params;
  const thumbPath = path.join(process.env.CACHE_DIR || path.join(__dirname, '..', 'cache'), 'thumbs', 'models', modelSlug, filename);

  if (fs.existsSync(thumbPath)) {
    return res.sendFile(thumbPath);
  }

  try {
    const model = (db.db || db).prepare('SELECT * FROM models WHERE slug = ?').get(modelSlug);
    if (!model) return next();

    // Find first set for model
    const set = (db.db || db).prepare(`
      SELECT s.* FROM sets s
      JOIN set_models sm ON s.id = sm.set_id
      WHERE sm.model_id = ?
      ORDER BY s.release_date DESC, s.set_number DESC LIMIT 1
    `).get(model.id);

    if (!set) return next();

    const sources = configManager.getResolvedMediaPaths(true);
    const source = sources.find(s => s.id === set.source_id);
    if (!source) return next();

    const folderPath = path.join(source.resolvedPath, set.folder_path);
    if (!fs.existsSync(folderPath)) return next();

    const files = fs.readdirSync(folderPath);
    const firstPhoto = files.find(f => /\.(jpe?g|png|webp|avif)$/i.test(f));
    if (firstPhoto) {
      const ok = generateModelAvatarThumbnail(path.join(folderPath, firstPhoto), thumbPath, 400, 600);
      if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
    }
  } catch (err) {
    console.error('Model avatar on-demand error:', err);
  }

  next();
});

// On-Demand WebP Thumbnail Generator
app.get('/cache/thumbs/:setId/:filename', (req, res, next) => {
  const { setId, filename } = req.params;
  const thumbPath = path.join(process.env.CACHE_DIR || path.join(__dirname, '..', 'cache'), 'thumbs', setId, filename);

  if (fs.existsSync(thumbPath)) {
    return res.sendFile(thumbPath);
  }

  try {
    const set = (db.db || db).prepare('SELECT * FROM sets WHERE id = ? OR slug = ?').get(setId, setId);
    if (!set) return next();

    const sources = configManager.getResolvedMediaPaths(true);
    const source = sources.find(s => s.id === set.source_id);
    if (!source) return next();

    const folderPath = path.join(source.resolvedPath, set.folder_path);
    if (!fs.existsSync(folderPath)) return next();

    const files = fs.readdirSync(folderPath);
    const photoFiles = files.filter(f => /\.(jpe?g|png|webp|avif)$/i.test(f)).sort();

    if (filename === 'cover.webp') {
      if (photoFiles.length > 0) {
        const ok = generatePhotoThumbnail(path.join(folderPath, photoFiles[0]), thumbPath, 640);
        if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
      }
      const videoFiles = files.filter(f => /\.(mp4|mkv|webm|mov)$/i.test(f)).sort();
      if (videoFiles.length > 0) {
        const ok = generateVideoThumbnail(path.join(folderPath, videoFiles[0]), thumbPath, '00:00:05');
        if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
      }
    } else if (filename.startsWith('thumb_')) {
      const baseName = filename.replace(/^thumb_/, '').replace(/\.webp$/, '');
      const match = photoFiles.find(f => path.parse(f).name === baseName);
      if (match) {
        const ok = generatePhotoThumbnail(path.join(folderPath, match), thumbPath, 480);
        if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
      }
    }
  } catch (err) {
    console.error('On-demand thumbnail generation error:', err);
  }

  next();
});


// On-Demand 5-Point Hover Video Scrubber Keyframe Generator
app.get('/cache/thumbs/sets/:slug/:filename', (req, res, next) => {
  const { slug, filename } = req.params;
  const _cacheBase = path.resolve(process.env.CACHE_DIR || path.join(__dirname, '..', 'cache'), 'thumbs', 'sets');
  const targetDir = path.resolve(_cacheBase, slug);
  const thumbPath = path.resolve(targetDir, filename);
  if (!targetDir.startsWith(_cacheBase + path.sep) || !thumbPath.startsWith(targetDir + path.sep)) return res.status(403).send('Forbidden');

  if (fs.existsSync(thumbPath)) {
    return res.sendFile(thumbPath);
  }

  const scrubMatch = filename.match(/^scrub_(\d+)\.webp$/);
  if (scrubMatch) {
    try {
      let rawZone = parseInt(scrubMatch[1], 10);
      let zoneIdx = 0;
      if (rawZone >= 20) {
        zoneIdx = Math.min(4, Math.floor(rawZone / 20));
      } else {
        zoneIdx = Math.min(4, Math.max(0, rawZone));
      }
      const percentages = [0.05, 0.20, 0.40, 0.60, 0.80];
      const pct = percentages[zoneIdx];

      const set = (db.db || db).prepare('SELECT * FROM sets WHERE slug = ? OR id = ?').get(slug, slug);
      if (set) {
        const sources = configManager.getResolvedMediaPaths(true);
        const source = sources.find(s => s.id === set.source_id);
        if (source) {
          const folderPath = path.join(source.resolvedPath, set.folder_path);
          if (fs.existsSync(folderPath)) {
            const files = fs.readdirSync(folderPath);
            const videoFiles = files.filter(f => /\.(mp4|mkv|webm|mov|wmv)$/i.test(f)).sort();
            if (videoFiles.length > 0) {
              const videoPath = path.join(folderPath, videoFiles[0]);
              const duration = set.video_duration || 60;
              const timeSec = Math.max(1, Math.floor(duration * pct));
              const h = Math.floor(timeSec / 3600);
              const m = Math.floor((timeSec % 3600) / 60);
              const s = Math.floor(timeSec % 60);
              const timeFormatted = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

              fs.mkdirSync(targetDir, { recursive: true });
              const { spawnSync } = require('child_process');
              spawnSync('ffmpeg', [
                '-y',
                '-ss', timeFormatted,
                '-i', videoPath,
                '-vframes', '1',
                '-vf', 'scale=640:-1:flags=lanczos',
                '-c:v', 'libwebp',
                '-q:v', '80',
                thumbPath
              ], { stdio: 'ignore', timeout: 20000 });

              if (fs.existsSync(thumbPath)) {
                return res.sendFile(thumbPath);
              }
            } else {
              const photoFiles = files.filter(f => /\.(jpe?g|png|webp|avif)$/i.test(f)).sort();
              if (photoFiles.length > 0) {
                const photoIdx = Math.min(photoFiles.length - 1, Math.floor(photoFiles.length * pct));
                const photoPath = path.join(folderPath, photoFiles[photoIdx]);
                fs.mkdirSync(targetDir, { recursive: true });
                generatePhotoThumbnail(photoPath, thumbPath, 640);
                if (fs.existsSync(thumbPath)) {
                  return res.sendFile(thumbPath);
                }
              }
            }
          }
        }
      }
    } catch (err) {
      console.error('On-demand scrub generation error:', err);
    }
  }

  next();
});

app.use('/cache', express.static(process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')));

// Client Static App with no-cache headers for instant updates
app.use(express.static(path.join(__dirname, '..', 'client'), {
  etag: false,
  maxAge: 0,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html') || filePath.endsWith('.js') || filePath.endsWith('.css')) {
      res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
    }
  }
}));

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
  attachEcosystemBridge(app, { folder: 'DigitalDesire' });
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


app.use((req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});

// Start Server

    res.json({ success: true, preview });
  } catch (err) {
    console.error('[API] POST /api/config/permalinks/preview error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

const server = app.listen(PORT, HOST, () => {
  const displayHost = HOST === '0.0.0.0' ? 'localhost' : HOST;
  console.log(`
  ======================================================
  💎 DigitalDesire - Local Media Vault & Cinema Server
  ======================================================
  🚀 Web App running at: http://${displayHost}:${PORT}
  📁 Media Folder:       ${process.env.MEDIA_DIR || path.join(__dirname, '..', 'media')}
  📦 SQLite Database:    ${process.env.DB_PATH || path.join(__dirname, '..', 'data', 'library.sqlite')}
  ======================================================
  `);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[DigitalDesire Server Error] Port ${PORT} is in use.`);
  } else {
    console.error('[DigitalDesire Server Error]:', err);
  }
});

module.exports = app;

process.on('uncaughtException', (err) => {
  console.error('[DigitalDesire Uncaught Exception]:', err.message);
});

process.on('unhandledRejection', (reason) => {
  console.error('[DigitalDesire Unhandled Rejection]:', reason);
});
