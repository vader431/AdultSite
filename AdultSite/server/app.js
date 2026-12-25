const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const db = require('./db');
const locEngine = require('./locations');
const configManager = require('./config');
const { seedDemoDataIfEmpty, removeDemoShowcaseData, scanLocalMediaDirectory, rescanSingleSet, getScanStatus } = require('./scanner');
const { startMediaWatcher } = require('./watcher');
const taggerQueue = require('./ai/queue');
const tagger = require('./ai/tagger');
const describer = require('./ai/describer');
const faceAi = require('./ai/face');
const onnxConfig = require('./ai/onnxConfig');
const upcomingManager = require('./upcoming');
const metadataSync = require('./metadata_sync');
const providers = require('./providers');
const metadataStore = require('./metadata_store');
const storage = require('./storage');
const licenseManager = require('./license');
const auth = require('./auth');
const { writeFileAtomic } = require('./atomic_fs');
const apiV1Router = require('./routes/api_v1');

const app = express();
app.disable('x-powered-by');

// Dev server port with environment override support
const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';

// Restricted CORS (allows same-origin, localhost/*.localhost, and configured ALLOWED_ORIGINS)
const configuredOrigins = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean)
);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    const parsed = new URL(origin);
    const reqHost = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const isSameOrigin = reqHost && parsed.host === reqHost;
    const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1' || parsed.hostname.endsWith('.localhost');
    if (isSameOrigin || isLocalHost || configuredOrigins.has(origin)) {
      return cors({ origin, credentials: true })(req, res, next);
    }
  } catch (_) {}
  return next();
});

// Lightweight security headers (iframe-compatible for desktop/preview hosting)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self' data: blob: http://127.0.0.1:* http://localhost:* http://*.localhost:* https:; " +
    "script-src 'self' 'unsafe-inline'; " +
    "style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob: http://127.0.0.1:* http://localhost:* http://*.localhost:* https:; " +
    "media-src 'self' data: blob: http://127.0.0.1:* http://localhost:* http://*.localhost:* https:; " +
    "font-src 'self' data:; " +
    "object-src 'none'; " +
    "base-uri 'self'; " +
    "frame-ancestors 'self' https: http://localhost:* http://127.0.0.1:*;"
  );
  next();
});

app.use(express.json({ limit: '50mb' }));
app.use('/api', auth.requireAdminOnMutations);

// Lightweight unauthenticated liveness/readiness endpoint
app.get('/healthz', (req, res) => {
  try {
    db.db.prepare('SELECT 1').get();
    res.status(200).json({ status: 'ok', uptime: Math.round(process.uptime()), db: 'ok' });
  } catch (err) {
    res.status(503).json({ status: 'error', db: 'error', error: err.message });
  }
});

// REST API v1 Suite Mount
app.use('/api/v1', apiV1Router);

// Seed demo catalog only if enabled in setup/config, restore user ratings from metadata.json, start live watcher
const bootConfig = configManager.getConfig();
if (bootConfig.enableDemoData === true) {
  seedDemoDataIfEmpty();
}
metadataStore.restoreUserRatingsOnStartup(db);
startMediaWatcher();
metadataSync.initAutoSyncScheduler();

// 1. API Routes
app.get('/api/stats', (req, res) => {
  res.json(db.getStats());
});

// Vault Health Dashboard & Gap Analysis API
app.get('/api/stats/vault-health', async (req, res) => {
  try {
    const catalog = await metadataSync.fetchCatalog();
    const localSets = db.db.prepare('SELECT id, set_number, title, slug, release_date, type, photo_count, video_duration FROM sets').all();

    const localSetMap = new Map();
    localSets.forEach(s => {
      if (s.set_number) localSetMap.set(s.set_number, s);
    });

    const hasLocalVideo = (s) => Boolean(s && (s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0)));
    const hasLocalPhotos = (s) => Boolean(s && (s.type === 'photo' || s.type === 'hybrid' || (s.photo_count && s.photo_count > 0)));

    const officialCatalogCount = (catalog && catalog.length) ? catalog.length : 2083;
    const vaultSetsCount = localSetMap.size;
    const coveragePct = Math.round((vaultSetsCount / officialCatalogCount) * 1000) / 10;

    let unarchivedCount = 0;
    let videoGapsCount = 0;
    let photoGapsCount = 0;
    const missingSets = [];

    (catalog || []).forEach(item => {
      const setNum = item.id || item.set_number;
      if (!setNum) return;
      const local = localSetMap.get(setNum);

      if (!local) {
        unarchivedCount++;
        missingSets.push({
          set_number: setNum,
          title: item.title || `Set #${setNum}`,
          model_name: item.model_name || (Array.isArray(item.models) && item.models[0] ? item.models[0].name : 'InTheCrack Performer'),
          release_date: item.release_date || item.releaseDate || '',
          cover_image: item.cover_image || `/api/itc/cover/${setNum}`,
          official_url: `https://inthecrack.com/collection/${setNum}`,
          gap_type: 'unarchived',
          gap_label: 'Unarchived Release',
          photo_count: item.photo_count || 0,
          video_duration: metadataSync.getCachedExactDurationSeconds(setNum) || item.video_duration || ((item.clipMinutesTotal || 0) * 60)
        });
      } else {
        const videoOk = hasLocalVideo(local);
        const photoOk = hasLocalPhotos(local);

        if (!videoOk && photoOk) {
          videoGapsCount++;
          missingSets.push({
            set_number: setNum,
            title: local.title || item.title || `Set #${setNum}`,
            model_name: item.model_name || (Array.isArray(item.models) && item.models[0] ? item.models[0].name : 'InTheCrack Performer'),
            release_date: local.release_date || item.release_date || '',
            cover_image: `/api/itc/cover/${setNum}`,
            official_url: `https://inthecrack.com/collection/${setNum}`,
            gap_type: 'video_gap',
            gap_label: 'Missing Video Media',
            photo_count: local.photo_count || item.photo_count || 0,
            video_duration: metadataSync.getCachedExactDurationSeconds(setNum) || item.video_duration || ((item.clipMinutesTotal || 0) * 60)
          });
        } else if (videoOk && !photoOk) {
          photoGapsCount++;
          missingSets.push({
            set_number: setNum,
            title: local.title || item.title || `Set #${setNum}`,
            model_name: item.model_name || (Array.isArray(item.models) && item.models[0] ? item.models[0].name : 'InTheCrack Performer'),
            release_date: local.release_date || item.release_date || '',
            cover_image: `/api/itc/cover/${setNum}`,
            official_url: `https://inthecrack.com/collection/${setNum}`,
            gap_type: 'photo_gap',
            gap_label: 'Missing Photo Set',
            photo_count: item.photo_count || 0,
            video_duration: local.video_duration || 0
          });
        }
      }
    });

    res.json({
      success: true,
      officialCatalogCount,
      vaultSetsCount,
      coveragePct,
      unarchivedCount,
      videoGapsCount,
      photoGapsCount,
      totalGapsCount: missingSets.length,
      missingSets
    });
  } catch (err) {
    console.error('[API] /api/stats/vault-health error:', err);
    res.status(500).json({ success: false, error: 'Failed to generate vault health report: ' + err.message });
  }
});

// Single Set Scraper API
app.post('/api/itc/scrape/:id', async (req, res) => {
  try {
    const setId = parseInt(req.params.id, 10);
    if (isNaN(setId)) return res.status(400).json({ success: false, error: 'Invalid set ID' });

    const detail = await metadataSync.fetchCollectionDetail(setId, true);
    await metadataSync.syncSetEditorialSynopses({ setId, forceRefresh: true });

    res.json({
      success: true,
      set_number: setId,
      message: `Successfully scraped official metadata for Set #${setId}`,
      detail
    });
  } catch (err) {
    console.error(`[API] /api/itc/scrape/${req.params.id} error:`, err);
    res.status(500).json({ success: false, error: 'Failed to scrape set metadata: ' + err.message });
  }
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

// Scrape and Index Official InTheCrack Release File Sizes
app.post('/api/catalog/scrape-sizes', async (req, res) => {
  try {
    const limit = req.body?.limit ? parseInt(req.body.limit, 10) : 30;
    const result = await storage.scrapeCatalogSizes(limit);
    res.json(result);
  } catch (err) {
    console.error('[API] /api/catalog/scrape-sizes error:', err);
    res.status(500).json({ success: false, error: 'Failed to scrape catalog sizes: ' + err.message });
  }
});

// InTheCrack Upcoming Drops & Scheduled Sets
app.get('/api/upcoming', async (req, res) => {
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    const limit = req.query.limit !== undefined ? parseInt(req.query.limit, 10) : undefined;
    const vaultOnly = req.query.vaultOnly !== undefined ? (req.query.vaultOnly === '1' || req.query.vaultOnly === 'true') : undefined;
    const data = await upcomingManager.getUpcomingReleases(force, {
      limit,
      showOnlyVaultPerformers: vaultOnly
    });
    res.json(data);
  } catch (err) {
    console.error('[API] /api/upcoming error:', err);
    res.status(500).json({ error: 'Failed to fetch upcoming releases' });
  }
});

app.all('/api/upcoming/refresh', async (req, res) => {
  try {
    const data = await upcomingManager.getUpcomingReleases(true);
    res.json({ success: true, ...data });
  } catch (err) {
    console.error('[API] /api/upcoming/refresh error:', err);
    res.status(500).json({ success: false, error: 'Failed to refresh upcoming releases: ' + err.message, releases: [] });
  }
});

app.post('/api/config/upcoming', (req, res) => {
  try {
    const updated = configManager.updateUpcomingConfig(req.body || {});
    res.json({ success: true, upcoming: updated, config: configManager.getConfig() });
  } catch (err) {
    console.error('[API] /api/config/upcoming error:', err);
    res.status(500).json({ error: 'Failed to update upcoming config: ' + err.message });
  }
});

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

app.get('/api/upcoming/image/:id', async (req, res) => {
  try {
    const buffer = await upcomingManager.getUpcomingImage(req.params.id);
    if (!buffer) {
      return res.status(404).send('Image not found');
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.send(buffer);
  } catch (err) {
    console.error('[API] /api/upcoming/image/:id error:', err);
    res.status(500).send('Failed to serve upcoming image');
  }
});

// Zero-State Countdown Transition: Trigger automatic background scan of local media directories
// to check if a newly released set (#id) has been detected on disk
app.post('/api/upcoming/check-release/:id', async (req, res) => {
  try {
    const setNum = parseInt(req.params.id, 10);
    const rawTitle = (req.body && req.body.title) ? String(req.body.title).trim() : '';

    // 1. Trigger incremental scan of all configured local media directories
    let scanResult = null;
    try {
      scanResult = scanLocalMediaDirectory({ forceRescan: false });
      const aiCfg = configManager.getConfig().ai;
      if (aiCfg && aiCfg.enabled && aiCfg.autoTagOnScan && scanResult && scanResult.addedSets > 0) {
        taggerQueue.enqueueAllUntagged();
      }
    } catch (scanErr) {
      console.warn('[Upcoming] Background media directory scan warning:', scanErr.message);
    }

    // 2. Query SQLite to see if the new set has been detected in local media directories
    let detectedSet = null;
    if (!isNaN(setNum) && setNum > 0 && db.db) {
      detectedSet = db.db.prepare(`
        SELECT id, set_number, slug, title, type, photo_count, video_duration, cover_image, release_date, folder_path
        FROM sets
        WHERE set_number = ?
           OR title LIKE ?
           OR folder_path LIKE ?
        LIMIT 1
      `).get(setNum, `#${setNum}%`, `%${setNum}%`);
    }

    if (!detectedSet && rawTitle && db.db) {
      detectedSet = db.db.prepare(`
        SELECT id, set_number, slug, title, type, photo_count, video_duration, cover_image, release_date, folder_path
        FROM sets
        WHERE LOWER(title) = LOWER(?) OR LOWER(title) LIKE LOWER(?)
        LIMIT 1
      `).get(rawTitle, `%#${setNum}%`);
    }

    // 3. Refresh enriched upcoming releases state so set_in_vault is updated
    const upcomingData = await upcomingManager.getUpcomingReleases(false);
    const matchedRelease = Array.isArray(upcomingData.releases)
      ? upcomingData.releases.find(r => Number(r.id) === setNum)
      : null;

    res.json({
      success: true,
      scanned: true,
      setNumber: setNum,
      detected: Boolean(detectedSet),
      set: detectedSet || null,
      release: matchedRelease || null,
      scanSummary: scanResult ? {
        scannedFolders: scanResult.scannedFolders || 0,
        addedSets: scanResult.addedSets || 0,
        updatedSets: scanResult.updatedSets || 0
      } : null
    });
  } catch (err) {
    console.error('[API] /api/upcoming/check-release error:', err);
    res.status(500).json({
      success: false,
      scanned: false,
      detected: false,
      error: 'Failed to scan local media directories: ' + err.message
    });
  }
});

// InTheCrack Missing Releases & Gap Analysis API
app.get('/api/catalog/missing', async (req, res) => {
  try {
    const data = await metadataSync.getMissingSets(req.query);
    res.json(data);
  } catch (err) {
    console.error('[API] /api/catalog/missing error:', err);
    res.status(500).json({ error: 'Failed to retrieve missing sets' });
  }
});

// InTheCrack Unified Releases Catalog (Vault + Missing) API
app.get('/api/catalog/unified', async (req, res) => {
  try {
    const data = await metadataSync.getUnifiedSets(req.query);
    res.json(data);
  } catch (err) {
    console.error('[API] /api/catalog/unified error:', err);
    res.status(500).json({ error: 'Failed to retrieve unified sets: ' + err.message });
  }
});

// Resolve exact second-level video durations (cache-first, max 24 IDs per request)
app.post('/api/catalog/exact-durations', async (req, res) => {
  try {
    const rawIds = req.body && Array.isArray(req.body.setNumbers) ? req.body.setNumbers : [];
    const durations = await metadataSync.resolveExactDurationsBatch(rawIds);
    res.json({ ok: true, durations });
  } catch (err) {
    console.error('[API] /api/catalog/exact-durations error:', err);
    res.status(500).json({ ok: false, error: 'Failed to resolve exact durations' });
  }
});

// Official InTheCrack Poster Cover Proxy & Local Disk Cache
app.get('/api/itc/cover/:setNumber', async (req, res) => {
  try {
    const buffer = await metadataSync.getItcCover(req.params.setNumber);
    if (buffer) {
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      return res.send(buffer);
    }
    // Fallback: check if local set exists with a generated thumbnail
    const set = db.db.prepare('SELECT id FROM sets WHERE set_number = ?').get(req.params.setNumber);
    if (set) {
      const item = db.db.prepare('SELECT thumb_path FROM media_items WHERE set_id = ? ORDER BY order_index ASC LIMIT 1').get(set.id);
      if (item && item.thumb_path) {
        return res.redirect(item.thumb_path);
      }
    }
    return res.status(404).send('Cover image not found');
  } catch (err) {
    console.error('[API] /api/itc/cover/:setNumber error:', err);
    res.status(500).send('Failed to serve cover image');
  }
});

// Official InTheCrack Video Contact Sheet Proxy & Scrubber Cache
const handleContactSheet = async (req, res) => {
  try {
    const { setNumber, clipNumber = 1 } = req.params;
    const buffer = await metadataSync.getItcContactSheet(setNumber, clipNumber);
    if (buffer) {
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      return res.send(buffer);
    }
    return res.status(404).json({ error: 'Contact sheet not found for this release' });
  } catch (err) {
    console.error('[API] /api/itc/contactsheet error:', err);
    res.status(500).json({ error: 'Failed to serve contact sheet: ' + err.message });
  }
};
app.get('/api/itc/contactsheet/:setNumber', handleContactSheet);
app.get('/api/itc/contactsheet/:setNumber/:clipNumber', handleContactSheet);
app.get('/api/itc/contact-sheet/:setNumber', handleContactSheet);
app.get('/api/itc/contact-sheet/:setNumber/:clipNumber', handleContactSheet);

// Official InTheCrack Clip Preview Thumbnail Proxy & Disk Cache (1-based active clip index)
app.get('/api/itc/clip-thumb/:setNumber/:clipIndex', async (req, res) => {
  const rawSet = String(req.params.setNumber || '').trim();
  const rawIdx = String(req.params.clipIndex || '').trim();
  if (!/^\d{1,6}$/.test(rawSet) || !/^\d{1,3}$/.test(rawIdx)) {
    return res.status(400).json({ error: 'Invalid set number or clip index' });
  }
  const setNum = Number.parseInt(rawSet, 10);
  const clipIdx = Number.parseInt(rawIdx, 10);
  if (setNum <= 0 || clipIdx < 1 || clipIdx > 100) {
    return res.status(400).json({ error: 'Set number or clip index out of range' });
  }
  try {
    const result = await metadataSync.getItcClipThumb(setNum, clipIdx);
    if (result && result.buffer) {
      res.setHeader('Content-Type', result.contentType || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      return res.send(result.buffer);
    }
    return res.status(404).send('Clip thumbnail not found');
  } catch (err) {
    console.error('[API] /api/itc/clip-thumb error:', err);
    res.status(500).send('Failed to serve clip thumbnail');
  }
});

// Official InTheCrack Gallery Sample Preview Stills Manifest (15 Photos)
app.get('/api/itc/samples/:setNumber', async (req, res) => {
  try {
    const data = await metadataSync.getItcSampleList(req.params.setNumber);
    res.json(data);
  } catch (err) {
    console.error('[API] /api/itc/samples error:', err);
    res.status(500).json({ error: 'Failed to retrieve sample stills: ' + err.message });
  }
});

// Official InTheCrack Sample Still Image Proxy & Cache
app.get('/api/itc/sample/:setNumber/:index', async (req, res) => {
  try {
    const { setNumber, index } = req.params;
    const buffer = await metadataSync.getItcSampleStill(setNumber, index);
    if (buffer) {
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      return res.send(buffer);
    }
    return res.status(404).send('Sample still not found');
  } catch (err) {
    console.error('[API] /api/itc/sample error:', err);
    res.status(500).send('Failed to serve sample still: ' + err.message);
  }
});

// Official InTheCrack Vertical Portrait Still Proxy & Cache (selects first vertical height > width photo)
app.get('/api/itc/portrait/:setNumber', async (req, res) => {
  try {
    const { setNumber } = req.params;
    const buffer = await metadataSync.getItcVerticalSampleStill(setNumber);
    if (buffer) {
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      return res.send(buffer);
    }
    return res.redirect(`/api/itc/cover/${encodeURIComponent(setNumber)}`);
  } catch (err) {
    console.error('[API] /api/itc/portrait error:', err);
    res.redirect(`/api/itc/cover/${encodeURIComponent(req.params.setNumber)}`);
  }
});

// Official InTheCrack Scene Chapters & Breakdown Timeline
app.get('/api/itc/chapters/:setNumber', async (req, res) => {
  try {
    const chapters = await metadataSync.getItcChapters(req.params.setNumber);
    if (chapters) {
      res.json(chapters);
    } else {
      res.status(404).json({ error: 'No official scene breakdown found for collection #' + req.params.setNumber });
    }
  } catch (err) {
    console.error('[API] /api/itc/chapters error:', err);
    res.status(500).json({ error: 'Failed to retrieve scene chapters: ' + err.message });
  }
});

// Upgrade Vault Covers to 1400w Ultra HD Master Posters
app.post('/api/itc/upgrade-covers', async (req, res) => {
  try {
    const { forceRefresh = true, syncMetadataFiles = true, limit = null } = req.body || {};
    const results = await metadataSync.upgradeLibraryCoversTo1400w({ forceRefresh, syncMetadataFiles, limit });
    res.json(results);
  } catch (err) {
    console.error('[API] /api/itc/upgrade-covers error:', err);
    res.status(500).json({ error: 'Failed to upgrade covers: ' + err.message });
  }
});

// InTheCrack Official Metadata & Release Date Sync
app.get('/api/metadata/status', async (req, res) => {
  try {
    const status = await metadataSync.getStatus();
    const studios = db.getAllStudios();
    const stashConfig = configManager.getConfig().stashdb || {};
    res.json({
      ...status,
      studios,
      stashdb: {
        hasApiKey: !!stashConfig.apiKey,
        endpoint: stashConfig.endpoint || 'https://stashdb.org/graphql'
      }
    });
  } catch (err) {
    console.error('[API] /api/metadata/status error:', err);
    res.status(500).json({ error: 'Failed to retrieve metadata status' });
  }
});

app.get('/api/studios', (req, res) => {
  res.json(db.getAllStudios());
});

app.get('/api/stashdb/test', async (req, res) => {
  try {
    const result = await providers.stashdb.testConnection();
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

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
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/metadata/sync-dates', async (req, res) => {
  try {
    const { forceRefresh = false, dryRun = false } = req.body || {};
    const results = await metadataSync.syncSetReleaseDates({ forceRefresh, dryRun });
    res.json(results);
  } catch (err) {
    console.error('[API] /api/metadata/sync-dates error:', err);
    res.status(500).json({ error: 'Failed to synchronize release dates: ' + err.message });
  }
});

app.post('/api/metadata/sync-covers', async (req, res) => {
  try {
    const { forceRefresh = false, syncMetadataFiles = true } = req.body || {};
    const results = await metadataSync.syncOfficialCovers({ forceRefresh, syncMetadataFiles });
    res.json(results);
  } catch (err) {
    console.error('[API] /api/metadata/sync-covers error:', err);
    res.status(500).json({ error: 'Failed to synchronize official covers: ' + err.message });
  }
});

app.post('/api/metadata/sync-performers', async (req, res) => {
  try {
    const { forceRefresh = false } = req.body || {};
    const results = await metadataSync.syncPerformerBios({ forceRefresh });
    res.json(results);
  } catch (err) {
    console.error('[API] /api/metadata/sync-performers error:', err);
    res.status(500).json({ error: 'Failed to sync performer physical stats: ' + err.message });
  }
});

app.post('/api/metadata/sync-synopses', async (req, res) => {
  try {
    const { forceRefresh = false, syncMetadataFiles = true } = req.body || {};
    const results = await metadataSync.syncSetEditorialSynopses({ forceRefresh, syncMetadataFiles });
    res.json(results);
  } catch (err) {
    console.error('[API] /api/metadata/sync-synopses error:', err);
    res.status(500).json({ error: 'Failed to sync editorial synopses: ' + err.message });
  }
});

// Interactive Global Map Locations & Geographic Catalog API
app.get('/api/map/locations', (req, res) => {
  try {
    const locations = locEngine.getLocationsWithStats(db);
    res.json(locations);
  } catch (err) {
    console.error('[API] /api/map/locations error:', err);
    res.status(500).json({ error: 'Failed to retrieve map locations' });
  }
});

app.get('/api/locations', (req, res) => {
  try {
    const locations = locEngine.getLocationsWithStats(db);
    res.json(locations);
  } catch (err) {
    console.error('[API] /api/locations error:', err);
    res.status(500).json({ error: 'Failed to retrieve locations' });
  }
});

app.get('/api/regions', async (req, res) => {
  try {
    const regions = await metadataSync.getRegionsData();
    res.json(regions);
  } catch (err) {
    console.error('[API] /api/regions error:', err);
    res.status(500).json({ error: 'Failed to retrieve filming regions: ' + err.message });
  }
});

app.post('/api/metadata/refresh-catalog', async (req, res) => {
  try {
    const catalog = await metadataSync.fetchCatalog(true);
    res.json({ success: true, count: catalog.length });
  } catch (err) {
    console.error('[API] /api/metadata/refresh-catalog error:', err);
    res.status(500).json({ error: 'Failed to refresh catalog: ' + err.message });
  }
});

app.get('/api/config', (req, res) => {
  res.json(configManager.getConfig());
});

app.post('/api/config/paths', auth.requireAdminIfConfigured, (req, res) => {
  const { name, path: customPath, watch, enabled } = req.body;
  if (!customPath) return res.status(400).json({ error: 'Path is required' });
  const entry = configManager.addMediaPath(name, customPath, watch, enabled);
  startMediaWatcher(); // Refresh watchers
  setTimeout(() => scanLocalMediaDirectory(), 50); // Scan new path in background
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

// Performer Metadata Lookup (StashDB + Wikidata)
app.get('/api/performers/lookup', async (req, res) => {
  try {
    const { name, apiKey } = req.query;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Name parameter is required' });
    }
    const performer = await providers.performers.lookupPerformer(name, { apiKey });
    if (!performer) {
      return res.status(404).json({ success: false, message: `No metadata found for "${name}"` });
    }
    res.json({ success: true, performer });
  } catch (err) {
    console.error('[API] /api/performers/lookup error:', err);
    res.status(500).json({ error: 'Failed to lookup performer: ' + err.message });
  }
});

// Batch Enrich Missing Model Metadata
app.post('/api/performers/enrich-all', async (req, res) => {
  try {
    const { overwrite = false } = req.body || {};
    const models = db.getAllModels();
    const enriched = [];
    const skipped = [];
    const errors = [];

    for (const m of models) {
      const hasBirthdate = m.birthdate && m.birthdate.trim().length > 0;
      const hasMeasurements = m.measurements && m.measurements.trim().length > 0;
      const hasCountry = m.country && m.country.trim().length > 0 && m.country !== 'International';

      if (!overwrite && hasBirthdate && hasMeasurements && hasCountry) {
        skipped.push({ name: m.name, reason: 'Already complete' });
        continue;
      }

      try {
        const metadata = await providers.performers.lookupPerformer(m.name);
        if (metadata) {
          if (metadata.gender && (metadata.gender.toLowerCase() === 'male' || metadata.gender.toLowerCase() === 'transgender_male')) {
            skipped.push({ name: m.name, reason: 'Skipped non-female performer' });
            continue;
          }
          const updates = {};
          if (!m.gender || m.gender !== 'female') updates.gender = 'female';
          if ((overwrite || !hasBirthdate) && metadata.birthdate) updates.birthdate = metadata.birthdate;
          if ((overwrite || !m.deathdate) && metadata.deathdate) updates.deathdate = metadata.deathdate;
          if ((overwrite || !hasMeasurements) && metadata.measurements) updates.measurements = metadata.measurements;
          if ((overwrite || !hasCountry) && (metadata.countryName || metadata.country)) updates.country = metadata.countryName || metadata.country;
          if ((overwrite || !m.aliases) && metadata.aliases && metadata.aliases.length > 0) updates.aliases = metadata.aliases.join(', ');

          if (Object.keys(updates).length > 0) {
            db.updateModel(m.id, updates);
            enriched.push({ name: m.name, updates, source: metadata.source });
          } else {
            skipped.push({ name: m.name, reason: 'No new fields found' });
          }
        } else {
          skipped.push({ name: m.name, reason: 'Not found in providers' });
        }
      } catch (performerErr) {
        errors.push({ name: m.name, error: performerErr.message });
      }
    }

    res.json({
      success: true,
      totalModels: models.length,
      enrichedCount: enriched.length,
      skippedCount: skipped.length,
      errorCount: errors.length,
      enriched,
      skipped,
      errors
    });
  } catch (err) {
    console.error('[API] /api/performers/enrich-all error:', err);
    res.status(500).json({ error: 'Failed to enrich models: ' + err.message });
  }
});

app.get('/api/models', async (req, res) => {
  try {
    const { search, sortBy, country, limit, offset } = req.query;
    const localModels = db.getAllModels({ search, sortBy, country });
    if (localModels && localModels.length > 0) {
      return res.json(localModels);
    }
    const catalogModels = await metadataSync.getUnifiedModels({ search, sortBy, country, limit, offset });
    res.json(catalogModels);
  } catch (err) {
    console.error('[API] /api/models error:', err);
    res.status(500).json({ error: 'Failed to retrieve performers: ' + err.message });
  }
});

app.get('/api/countries', async (req, res) => {
  try {
    const localCountries = db.getPerformerCountries();
    if (localCountries && localCountries.length > 0) {
      return res.json(localCountries);
    }
    const catalogCountries = await metadataSync.getUnifiedCountries();
    res.json(catalogCountries);
  } catch (err) {
    console.error('[API] /api/countries error:', err);
    res.json([]);
  }
});

app.get('/api/models/:slug', async (req, res) => {
  try {
    const model = db.getModelBySlug(req.params.slug);
    if (model) return res.json(model);

    const catalogModel = await metadataSync.getUnifiedModelBySlug(req.params.slug);
    if (catalogModel) {
      return res.json(catalogModel);
    }
    res.status(404).json({ error: 'Model not found' });
  } catch (err) {
    console.error('[API] /api/models/:slug error:', err);
    res.status(500).json({ error: 'Failed to retrieve performer: ' + err.message });
  }
});

app.post('/api/models/:id/sync-itc', async (req, res) => {
  try {
    const results = await metadataSync.syncPerformerBios({ modelId: req.params.id, forceRefresh: true });
    if (results.updatedCount > 0) {
      const updated = db.getModelBySlug(req.params.id);
      res.json({ success: true, model: updated });
    } else {
      res.status(404).json({ success: false, error: 'Performer not matched in official studio roster' });
    }
  } catch (err) {
    console.error('[API] /api/models/:id/sync-itc error:', err);
    res.status(500).json({ error: 'Failed to sync performer stats: ' + err.message });
  }
});

app.patch('/api/models/:id', (req, res) => {
  try {
    const model = db.getModelBySlug(req.params.id);
    if (!model) {
      return res.status(404).json({ error: 'Performer not found' });
    }
    db.updateModel(model.id, req.body || {});

    // Also persist updates to profile.json if dedicated model folder exists
    try {
      const primarySource = configManager.getResolvedMediaPaths(false).find(s => s.id === 'primary') || configManager.getResolvedMediaPaths(false)[0];
      const targetBase = primarySource ? primarySource.resolvedPath : path.join(__dirname, '..', 'media');
      const modelDir = path.join(targetBase, 'models', model.slug);
      if (fs.existsSync(modelDir)) {
        const profilePath = path.join(modelDir, 'profile.json');
        let profile = {};
        if (fs.existsSync(profilePath)) {
          try { profile = JSON.parse(fs.readFileSync(profilePath, 'utf8')); } catch (e) {}
        }
        Object.assign(profile, req.body || {});
        writeFileAtomic(profilePath, JSON.stringify(profile, null, 2), { encoding: 'utf8', backup: true });
      }
    } catch (fsErr) {
      console.warn('[Model Update] Could not persist profile.json:', fsErr.message);
    }

    const updated = db.getModelBySlug(model.id);
    res.json({ success: true, model: updated });
  } catch (err) {
    console.error('[API] Error updating model:', err);
    res.status(500).json({ error: err.message || 'Failed to update performer profile' });
  }
});

app.post('/api/models/:id/upload', (req, res) => {
  try {
    const { type, image, filename } = req.body;
    if (!type || !['avatar', 'banner'].includes(type)) {
      return res.status(400).json({ error: 'Type must be "avatar" or "banner"' });
    }
    if (!image) {
      return res.status(400).json({ error: 'Image data is required' });
    }

    const model = db.getModelBySlug(req.params.id);
    if (!model) {
      return res.status(404).json({ error: 'Model not found' });
    }

    const primarySource = configManager.getResolvedMediaPaths(false).find(s => s.id === 'primary') || configManager.getResolvedMediaPaths(false)[0];
    const targetBase = primarySource ? primarySource.resolvedPath : path.join(__dirname, '..', 'media');
    const modelDir = path.join(targetBase, 'models', model.slug);

    if (!fs.existsSync(modelDir)) {
      fs.mkdirSync(modelDir, { recursive: true });
    }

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
    writeFileAtomic(targetFile, buffer, { backup: false });

    const relativeUrl = `/media/${encodeURIComponent(primarySource ? primarySource.id : 'primary')}/models/${encodeURIComponent(model.slug)}/${type}.${ext}?t=${Date.now()}`;
    const updateField = type === 'avatar' ? 'avatar_url' : 'banner_url';

    db.updateModel(model.id, { [updateField]: relativeUrl });
    const updated = db.getModelBySlug(model.id);

    res.json({ success: true, url: relativeUrl, model: updated });
  } catch (err) {
    console.error('Model image upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/years', (req, res) => {
  try {
    const { type, tag, lesbian, scope = 'all' } = req.query;
    const localYears = db.getReleaseYears({ type, tag, lesbian });
    const catalogYears = metadataSync.getCatalogYears ? metadataSync.getCatalogYears({ type, tag, lesbian }) : [];

    if (scope === 'vault' && localYears && localYears.length > 0) {
      return res.json(localYears);
    }

    const mergedMap = new Map();
    for (const cy of catalogYears) {
      mergedMap.set(cy.year, { year: cy.year, count: 0, catalog_count: cy.count });
    }
    for (const ly of localYears) {
      if (mergedMap.has(ly.year)) {
        mergedMap.get(ly.year).count = ly.count;
      } else {
        mergedMap.set(ly.year, { year: ly.year, count: ly.count, catalog_count: ly.count });
      }
    }

    const hasLocal = localYears.some(ly => ly.count > 0);
    const result = Array.from(mergedMap.values()).map(item => ({
      year: item.year,
      count: hasLocal ? item.count : item.catalog_count,
      catalog_count: item.catalog_count
    })).sort((a, b) => b.year.localeCompare(a.year));

    res.json(result);
  } catch (err) {
    console.error('[API] /api/years error:', err);
    res.json([]);
  }
});

// Dynamic Facet Counting Engine for Discovery Sliders, Range Selectors & Filter Drawer
app.get('/api/facets', async (req, res) => {
  try {
    const { scope = 'vault', ...filterParams } = req.query;
    if (scope === 'missing') {
      const missingResult = await metadataSync.getMissingSets({ ...filterParams, limit: 'all' });
      const mSets = missingResult.sets || [];
      const total = mSets.length;
      return res.json({
        total,
        cast: {
          solo: mSets.filter(s => (s.models?.length || 1) <= 1 && !s.is_lesbian).length,
          duo: mSets.filter(s => s.models?.length === 2 || s.is_lesbian).length,
          group: mSets.filter(s => (s.models?.length || 0) >= 3).length
        },
        resolution: {
          video_4k: mSets.filter(s => s.set_number >= 955 && (s.video_duration > 0 || s.type !== 'photo')).length,
          video_1080p: mSets.filter(s => s.set_number >= 114 && s.set_number < 955 && (s.video_duration > 0 || s.type !== 'photo')).length,
          photos: mSets.filter(s => s.photo_count > 0).length
        },
        ratings: { r96_plus: 0, r94_plus: 0, r90_plus: 0, rated_count: 0 },
        age: { age18_21: 0, age22_24: 0, age25_28: 0, age29_plus: 0, known_age_count: 0 },
        countries: []
      });
    }

    const facets = db.getFacets(filterParams);
    res.json(facets);
  } catch (err) {
    console.error('[API] /api/facets error:', err);
    res.status(500).json({ error: 'Failed to compute facets: ' + err.message });
  }
});

app.get('/api/sets', (req, res) => {
  const {
    type,
    modelId,
    tag,
    tags,
    tagMode,
    search,
    year,
    minYear,
    maxYear,
    sortBy,
    limit,
    offset,
    includeTotal,
    country,
    studio,
    minRating,
    maxRating,
    minAge,
    maxAge,
    cast,
    regionId,
    location,
    shootLocation,
    resolution
  } = req.query;
  const parsedLimit = limit === 'all' ? -1 : (limit !== undefined ? parseInt(limit) : 48);
  const parsedOffset = offset ? parseInt(offset) : 0;

  const filterOpts = {
    type,
    modelId,
    tag,
    tags,
    tagMode,
    search,
    year,
    minYear,
    maxYear,
    sortBy,
    country,
    studio,
    minRating,
    maxRating,
    minAge,
    maxAge,
    cast,
    regionId,
    location,
    shootLocation,
    resolution,
    limit: parsedLimit,
    offset: parsedOffset
  };

  const sets = db.getSets(filterOpts);
  const total = db.getSetsCount(filterOpts);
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
  if (!success && !Array.isArray(req.body?.tags)) {
    return res.status(404).json({ error: 'Set not found or no changes made' });
  }

  const updated = metadataStore.saveSetMetadata(db, req.params.id, req.body || {}) || db.getSetBySlug(req.params.id);
  res.json({ success: true, set: updated });
});

// Unified Set Metadata & Tag Classifications endpoint persisting into metadata.json
const handleSaveSetMetadata = (req, res) => {
  try {
    const updated = metadataStore.saveSetMetadata(db, req.params.id, req.body || {});
    if (!updated) {
      return res.status(404).json({ error: 'Set not found' });
    }
    res.json({
      success: true,
      set: updated,
      persisted: true,
      files: ['metadata.json', 'data/metadata.json']
    });
  } catch (err) {
    console.error('[API] /api/sets/:id/metadata error:', err);
    res.status(500).json({ error: 'Failed to save set metadata: ' + err.message });
  }
};
app.post('/api/sets/:id/metadata', handleSaveSetMetadata);
app.put('/api/sets/:id/metadata', handleSaveSetMetadata);

// User-based Star Rating endpoint persisting into metadata.json
app.post('/api/sets/:id/rating', (req, res) => {
  try {
    const { rating } = req.body || {};
    const updated = metadataStore.saveSetUserRating(db, req.params.id, rating);
    if (!updated) {
      return res.status(404).json({ error: 'Set not found' });
    }
    res.json({ success: true, user_rating: updated.user_rating, set: updated });
  } catch (err) {
    console.error('[API] /api/sets/:id/rating error:', err);
    res.status(500).json({ error: 'Failed to save star rating: ' + err.message });
  }
});

app.get('/api/metadata/ratings', (req, res) => {
  res.json(metadataStore.loadGlobalMetadata());
});

app.post('/api/sets/:id/rescan', (req, res) => {
  try {
    const result = rescanSingleSet(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/sets/:id/sync-cover', async (req, res) => {
  try {
    const { forceRefresh = true, syncMetadataFiles = true } = req.body || {};
    const results = await metadataSync.syncOfficialCovers({
      setId: req.params.id,
      forceRefresh,
      syncMetadataFiles
    });
    if (results.updatedCount > 0 || results.alreadyCurrentCount > 0) {
      res.json({ success: true, ...results });
    } else {
      res.status(404).json({ success: false, error: 'No official studio cover found for this release' });
    }
  } catch (err) {
    console.error('[API] /api/sets/:id/sync-cover error:', err);
    res.status(500).json({ error: 'Failed to sync set cover: ' + err.message });
  }
});

app.post('/api/sets/:id/sync-scenes', async (req, res) => {
  try {
    const results = await metadataSync.syncSetEditorialSynopses({ setId: req.params.id, forceRefresh: true });
    if (results.updatedCount > 0) {
      const updated = db.getSetBySlug(req.params.id);
      res.json({ success: true, set: updated });
    } else {
      res.status(404).json({ success: false, error: 'No official scenes or synopsis found for this release' });
    }
  } catch (err) {
    console.error('[API] /api/sets/:id/sync-scenes error:', err);
    res.status(500).json({ error: 'Failed to sync set scenes: ' + err.message });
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
  metadataStore.syncSetToMetadataFiles(db, req.params.id);
  res.json({ success: true, tag });
});

app.delete('/api/sets/:id/tags/:tagId', (req, res) => {
  const result = db.removeTagFromSet(req.params.id, parseInt(req.params.tagId, 10));
  metadataStore.syncSetToMetadataFiles(db, req.params.id);
  res.json({ success: true, changes: result.changes });
});

// AI Tagger & Description Endpoints
app.get('/api/tagger/status', async (req, res) => {
  const status = taggerQueue.getStatus();
  const aiConfig = configManager.getConfig().ai || {};
  const ollamaCheck = await describer.checkOllamaHealth(aiConfig.ollamaUrl || 'http://localhost:11434');
  res.json({
    ...status,
    ollama: ollamaCheck,
    config: aiConfig
  });
});

app.post('/api/sets/:id/tag', (req, res) => {
  try {
    const result = taggerQueue.enqueue(req.params.id, req.body || {});
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/tagger/batch', (req, res) => {
  const result = taggerQueue.enqueueAllUntagged();
  res.json({ success: true, ...result });
});

app.post('/api/sets/:id/describe', async (req, res) => {
  try {
    const set = db.getSetBySlug(req.params.id) || db.db.prepare('SELECT * FROM sets WHERE id = ?').get(req.params.id);
    if (!set) return res.status(404).json({ error: 'Set not found' });
    
    const tags = set.tags || db.db.prepare(`
      SELECT t.name, t.slug, COALESCE(t.category, 'general') as category 
      FROM tags t JOIN set_tags st ON t.id = st.tag_id WHERE st.set_id = ?
    `).all(set.id);

    const desc = await describer.generateDescription({
      set,
      performerName: set.model_name || 'Featured Performer',
      tags,
      videoDuration: set.video_duration,
      resolution: set.resolution,
      config: configManager.getConfig().ai
    });

    db.db.prepare('UPDATE sets SET description = ? WHERE id = ?').run(desc, set.id);
    res.json({ success: true, description: desc });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// AI Face Recognition & Performer Identification Endpoints
app.get('/api/ai/face/status', async (req, res) => {
  try {
    const stats = db.getEnrolledFaceStats();
    res.json({
      success: true,
      ready: true,
      ...stats
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/face/enroll/:modelId', async (req, res) => {
  try {
    const result = await faceAi.enrollPerformer(req.params.modelId);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/face/enroll-all', async (req, res) => {
  try {
    const force = Boolean(req.body && req.body.force);
    const result = await faceAi.enrollAllPerformers(force);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sets/:id/identify-performers', async (req, res) => {
  try {
    const sampleLimit = parseInt(req.query.samples || (req.body && req.body.samples) || '8', 10);
    const result = await faceAi.identifySetPerformers(req.params.id, sampleLimit);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sets/:id/add-performer', (req, res) => {
  try {
    const { modelId, isPrimary } = req.body || {};
    if (!modelId) return res.status(400).json({ error: 'modelId is required' });
    const result = db.addSetModel(req.params.id, modelId, isPrimary ? 1 : 0);
    if (!result) return res.status(404).json({ error: 'Set or Performer not found' });
    const updated = db.getSetBySlug(req.params.id);
    res.json({ success: true, set: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/sets/:id/performers/:modelId', (req, res) => {
  try {
    const result = db.removeSetModel(req.params.id, req.params.modelId);
    if (!result) return res.status(404).json({ error: 'Set not found' });
    const updated = db.getSetBySlug(req.params.id);
    res.json({ success: true, set: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/config/ai', async (req, res) => {
  const ai = configManager.getConfig().ai || {};
  const ollamaCheck = await describer.checkOllamaHealth(ai.ollamaUrl || 'http://localhost:11434');
  const hardware = onnxConfig.getHardwareStatus(ai.executionProvider || 'auto');
  res.json({ ...ai, ollama: ollamaCheck, hardware });
});

app.get('/api/config/ai/ollama-models', async (req, res) => {
  try {
    const ai = configManager.getConfig().ai || {};
    const { validateLocalLlmUrl } = require('../../scripts/llm_vision_engine');
    const rawUrl = (req.query.url && String(req.query.url).trim()) || ai.ollamaUrl || 'http://localhost:11434';
    const targetUrl = validateLocalLlmUrl(rawUrl);
    if (!targetUrl) {
      return res.status(400).json({
        success: false,
        online: false,
        models: [],
        modelDetails: [],
        error: 'Invalid endpoint URL: only local Ollama/LM Studio hosts are permitted'
      });
    }
    const ollamaCheck = await describer.checkOllamaHealth(targetUrl);
    res.json({
      success: true,
      url: targetUrl,
      currentModel: ai.ollamaModel || 'llama3.2-vision:11b',
      modelTiers: describer.MODEL_TIERS,
      personaPreset: describer.INTHECRACK_PERSONA_PRESET,
      ...ollamaCheck
    });
  } catch (err) {
    res.status(500).json({ success: false, online: false, models: [], modelDetails: [], error: err.message });
  }
});

app.patch('/api/config/metadata', (req, res) => {
  try {
    const updated = configManager.updateMetadataConfig(req.body || {});
    metadataSync.reconfigureAutoSync();
    res.json({ success: true, metadata: updated, config: configManager.getConfig() });
  } catch (err) {
    console.error('[API] /api/config/metadata error:', err);
    res.status(500).json({ error: 'Failed to update metadata config: ' + err.message });
  }
});

app.post('/api/metadata/autosync/run', async (req, res) => {
  try {
    const result = await metadataSync.runAutoSync('manual_ui');
    res.json(result);
  } catch (err) {
    console.error('[API] /api/metadata/autosync/run error:', err);
    res.status(500).json({ error: 'Failed to execute auto-sync: ' + err.message });
  }
});

app.patch('/api/config/ai', (req, res) => {
  const prevConfig = configManager.getConfig().ai || {};
  const updated = configManager.updateAiConfig(req.body);
  if (req.body.executionProvider && req.body.executionProvider !== prevConfig.executionProvider) {
    onnxConfig.resetAllSessions();
  }
  const hardware = onnxConfig.getHardwareStatus(updated.executionProvider || 'auto');
  res.json({ success: true, ai: updated, hardware });
});

app.post('/api/config/ai/benchmark', async (req, res) => {
  try {
    const result = await onnxConfig.benchmarkInference();
    res.json({ success: true, benchmark: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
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

// --- Cryptographic Vault Licensing & Activation Gate Endpoints ---
app.get('/api/license/status', (req, res) => {
  try {
    const isDesktop = req.query.client === 'desktop' || req.query.platform === 'desktop' || req.headers['x-studiosites-client'] === 'desktop';
    const status = licenseManager.getLicenseStatus({ isDesktop });
    res.json(status);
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

// --- Database Snapshot & Disaster Recovery Endpoints ---
app.get('/api/database/backup', auth.requireAdminIfConfigured, (req, res) => {
  try {
    const tempDir = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')), 'backups');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
    const filename = `inthecrack-vault-backup-${timestamp}.sqlite`;
    const tempFile = path.join(tempDir, filename);

    const snap = db.createSnapshot(tempFile);
    res.download(tempFile, filename, (err) => {
      if (err) {
        console.error('[DatabaseBackup] Download error:', err);
      }
    });
  } catch (err) {
    console.error('[DatabaseBackup] Backup generation failed:', err);
    res.status(500).json({ error: 'Failed to generate database backup: ' + err.message });
  }
});

app.get('/api/database/snapshots', auth.requireAdminIfConfigured, (req, res) => {
  try {
    const snapshots = db.listSnapshots();
    res.json({ success: true, snapshots });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list snapshots: ' + err.message });
  }
});

app.post('/api/database/snapshot', auth.requireAdminIfConfigured, (req, res) => {
  try {
    const { name } = req.body || {};
    let targetPath = null;
    if (name) {
      const safeName = name.replace(/[^a-zA-Z0-9_-]/g, '_');
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      targetPath = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')), 'backups', `inthecrack-vault-${safeName}-${timestamp}.sqlite`);
    }
    const result = db.createSnapshot(targetPath);
    res.json({ success: true, snapshot: result });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create snapshot: ' + err.message });
  }
});

app.post('/api/database/snapshot/restore', auth.requireAdminIfConfigured, (req, res) => {
  try {
    const { filename } = req.body || {};
    if (!filename) return res.status(400).json({ error: 'Filename is required' });
    const fullPath = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')), 'backups', path.basename(filename));
    const result = db.restoreFromSnapshot(fullPath);
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('[DatabaseRestore] Error restoring snapshot:', err);
    res.status(500).json({ error: 'Restore failed: ' + err.message });
  }
});

app.delete('/api/database/snapshot/:filename', auth.requireAdminIfConfigured, (req, res) => {
  try {
    const filename = path.basename(req.params.filename);
    const result = db.deleteSnapshot(filename);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/database/restore', auth.requireAdminIfConfigured, (req, res) => {
  const backupsDir = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')), 'backups');
  if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });
  const tempRestoreFile = path.join(backupsDir, `temp-restore-${Date.now()}.sqlite`);
  const writeStream = fs.createWriteStream(tempRestoreFile);

  req.pipe(writeStream);

  writeStream.on('finish', () => {
    try {
      const result = db.restoreFromSnapshot(tempRestoreFile);
      try { fs.unlinkSync(tempRestoreFile); } catch (_) {}
      res.json({
        success: true,
        message: 'Database successfully restored and verified.',
        ...result
      });
    } catch (err) {
      try { fs.unlinkSync(tempRestoreFile); } catch (_) {}
      console.error('[DatabaseRestore] Restore stream failed:', err);
      res.status(400).json({ error: 'Database restore failed: ' + err.message });
    }
  });

  writeStream.on('error', (err) => {
    try { fs.unlinkSync(tempRestoreFile); } catch (_) {}
    console.error('[DatabaseRestore] Stream error:', err);
    res.status(500).json({ error: 'Upload stream failed: ' + err.message });
  });
});

app.get('/api/scan/status', (req, res) => {
  res.json(getScanStatus());
});

app.post('/api/scan', (req, res) => {
  const forceRescan = Boolean((req.body && req.body.forceRescan) || req.query.force === '1');
  const result = scanLocalMediaDirectory({ forceRescan });
  const cfg = configManager.getConfig().ai;
  if (cfg && cfg.enabled && cfg.autoTagOnScan) {
    taggerQueue.enqueueAllUntagged();
  }
  res.json(result);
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
    console.error('Error removing demo showcase data:', err);
    res.status(500).json({ error: err.message });
  }
});

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 2. High-performance Dynamic Visual Asset Generator (for demo sets, avatars & banners)
// Generates sleek dark-theme studio visual cards if real assets aren't yet placed on disk
app.use('/assets/demo', (req, res) => {
  const subPath = req.url || '';
  const filename = path.basename(subPath.split('?')[0]);
  const title = filename.replace(/\.(webp|jpg|png|mp4|svg)$/, '').replace(/[-_]/g, ' ').slice(0, 80);

  // Return crisp SVG graphic with studio aesthetic (vertical 400x600 portrait for avatars)
  const isAvatar = subPath.includes('avatar') || subPath.includes('portrait');
  const isBanner = subPath.includes('banner');
  const isCover = subPath.includes('cover');
  const isPhoto = subPath.includes('img_') || subPath.includes('thumb_');

  const width = isAvatar ? 400 : isBanner ? 1600 : isPhoto ? 1200 : 800;
  const height = isAvatar ? 600 : isBanner ? 500 : isPhoto ? 800 : 1000;

  // Curated elegant color gradients
  const gradients = [
    ['#1a101f', '#2a1b38', '#df236a'],
    ['#0b1626', '#142848', '#00d2ff'],
    ['#1e140d', '#3a2718', '#f39c12'],
    ['#161616', '#252528', '#8e44ad']
  ];
  const charCodeSum = title.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const [c1, c2, accent] = gradients[charCodeSum % gradients.length];

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${c1}" />
          <stop offset="60%" stop-color="${c2}" />
          <stop offset="100%" stop-color="#0a0a0c" />
        </linearGradient>
        <radialGradient id="glow" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.35" />
          <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
        </radialGradient>
        <filter id="blur">
          <feGaussianBlur stdDeviation="30" />
        </filter>
      </defs>

      <rect width="100%" height="100%" fill="url(#bg)" />
      <circle cx="${width / 2}" cy="${height / 2}" r="${Math.min(width, height) * 0.4}" fill="url(#glow)" filter="url(#blur)" />

      <!-- Minimalist Frame Lines -->
      <rect x="24" y="24" width="${width - 48}" height="${height - 48}" rx="12" fill="none" stroke="${accent}" stroke-opacity="0.25" stroke-width="1.5" />

      <!-- Watermark Badge -->
      <g transform="translate(${width - 120}, 45)">
        <rect width="85" height="26" rx="13" fill="#000" fill-opacity="0.6" stroke="${accent}" stroke-width="1"/>
        <text x="42.5" y="17" fill="#fff" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="11" font-weight="700" text-anchor="middle" letter-spacing="1">4K UHD</text>
      </g>

      <!-- Center Typography -->
      <text x="${width / 2}" y="${height / 2 - 10}" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="${isAvatar ? 32 : 28}" font-weight="700" text-anchor="middle" letter-spacing="1.5" text-transform="uppercase">
        ${escapeXml(isAvatar ? title.split(' ')[0] : title)}
      </text>

      <text x="${width / 2}" y="${height / 2 + 25}" fill="${accent}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" font-weight="600" text-anchor="middle" letter-spacing="3">
        STUDIO EXCLUSIVE ARCHIVE
      </text>

      <line x1="${width / 2 - 40}" y1="${height / 2 + 45}" x2="${width / 2 + 40}" y2="${height / 2 + 45}" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `.trim();

  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(svg);
});

// 3. Dynamic Multi-Path Media Serving & Video Streaming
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
    // Backward compatibility: assume primary source
    const primary = allSources.find(s => s.id === 'primary') || allSources[0];
    targetRoot = primary ? primary.resolvedPath : path.join(__dirname, '..', 'media');
    subPath = parts.map(decodeURIComponent).join(path.sep);
  }

  const resolvedRoot = path.resolve(targetRoot);
  const fullPath = path.resolve(resolvedRoot, subPath);

  // Security: prevent path traversal attacks (including sibling-prefix bypass)
  if (!fullPath.startsWith(resolvedRoot + path.sep)) {
    return res.status(403).send('Forbidden');
  }

  if (!fs.existsSync(fullPath)) {
    return res.status(404).send('File not found');
  }

  // sendFile automatically handles Range headers (HTTP 206 Partial Content) for streaming!
  res.sendFile(fullPath);
});

// Helper: resolve a /media/<sourceId>/<folder>/<file> relative_path to an absolute path on disk
function resolveMediaRelativePath(relativePath) {
  if (!relativePath || !relativePath.startsWith('/media/')) return null;
  const parts = relativePath.split('?')[0].split('/').filter(Boolean);
  if (parts.length < 3) return null;
  const sourceId = decodeURIComponent(parts[1]);
  const allSources = configManager.getResolvedMediaPaths(false);
  const matchedSource = allSources.find(s => s.id === sourceId);
  if (!matchedSource || !matchedSource.resolvedPath) return null;
  const resolvedRoot = path.resolve(matchedSource.resolvedPath);
  const subPath = parts.slice(2).map(decodeURIComponent).join(path.sep);
  const fullPath = path.resolve(resolvedRoot, subPath);
  if (!fullPath.startsWith(resolvedRoot + path.sep)) return null;
  return fs.existsSync(fullPath) ? fullPath : null;
}

// On-Demand 5-Point Hover Video Scrubber Keyframe Generator
app.get('/cache/thumbs/sets/:slug/:filename', (req, res, next) => {
  const { slug, filename } = req.params;
  const cacheBase = path.resolve(process.env.CACHE_DIR || path.join(__dirname, '..', 'cache'), 'thumbs', 'sets');
  const targetDir = path.resolve(cacheBase, slug);
  const thumbPath = path.resolve(targetDir, filename);
  if (!targetDir.startsWith(cacheBase + path.sep) || !thumbPath.startsWith(targetDir + path.sep)) {
    return res.status(403).send('Forbidden');
  }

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

      const rawDb = db.db || db;
      const set = rawDb.prepare('SELECT * FROM sets WHERE slug = ? OR id = ?').get(slug, slug);
      if (set) {
        let videoPath = null;
        let clipDuration = set.video_duration || 60;

        // 1. Check media_items for the first video clip (handles hybrid sets where video is in a second source)
        const firstVideoItem = rawDb.prepare(`
          SELECT relative_path, duration FROM media_items
          WHERE set_id = ? AND type = 'video'
          ORDER BY order_index ASC, filename ASC LIMIT 1
        `).get(set.id);

        if (firstVideoItem && firstVideoItem.relative_path) {
          videoPath = resolveMediaRelativePath(firstVideoItem.relative_path);
          if (firstVideoItem.duration && firstVideoItem.duration > 0) {
            clipDuration = firstVideoItem.duration;
          }
        }

        // 2. Fallback: scan all enabled sources for set.folder_path
        if (!videoPath && set.folder_path) {
          const sources = configManager.getResolvedMediaPaths(true);
          for (const src of sources) {
            const folderPath = path.join(src.resolvedPath, set.folder_path);
            if (fs.existsSync(folderPath)) {
              const files = fs.readdirSync(folderPath);
              const videoFiles = files.filter(f => /\.(mp4|mkv|webm|mov|wmv)$/i.test(f)).sort();
              if (videoFiles.length > 0) {
                videoPath = path.join(folderPath, videoFiles[0]);
                break;
              }
            }
          }
        }

        if (videoPath && fs.existsSync(videoPath)) {
          const timeSec = Math.max(1, Math.floor(clipDuration * pct));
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
        }
      }
    } catch (err) {
      console.error('[AdultSite] On-demand scrub generation error:', err);
    }
  }

  next();
});

// On-Demand Clip & Photo Thumbnail Generator (/cache/thumbs/:setId/:filename)
app.get('/cache/thumbs/:setId/:filename', (req, res, next) => {
  const { setId, filename } = req.params;
  if (setId === 'sets' || setId === 'itc_covers') return next();

  const targetDir = path.join(process.env.CACHE_DIR || path.join(__dirname, '..', 'cache'), 'thumbs', setId);
  const thumbPath = path.join(targetDir, filename);

  if (fs.existsSync(thumbPath)) {
    return res.sendFile(thumbPath);
  }

  try {
    const rawDb = db.db || db;
    const expectedThumbRel = `/cache/thumbs/${setId}/${filename}`;
    const item = rawDb.prepare(`
      SELECT * FROM media_items WHERE set_id = ? AND thumb_path = ? LIMIT 1
    `).get(setId, expectedThumbRel);

    if (item && item.relative_path) {
      const diskMediaPath = resolveMediaRelativePath(item.relative_path);
      if (diskMediaPath && fs.existsSync(diskMediaPath)) {
        fs.mkdirSync(targetDir, { recursive: true });
        const { generatePhotoThumbnail, generateVideoThumbnail } = require('./scanner');

        if (item.type === 'video') {
          // Check if a sidecar image (.jpg/.png/.webp) exists next to the video file
          const dir = path.dirname(diskMediaPath);
          const vBase = path.parse(diskMediaPath).name.toLowerCase();
          let sidecarPath = null;
          try {
            const siblings = fs.readdirSync(dir);
            const match = siblings.find(f => {
              if (!/\.(jpe?g|png|webp)$/i.test(f)) return false;
              const iBase = path.parse(f).name.toLowerCase();
              return iBase === vBase || iBase === `${vBase}-thumb` || iBase === `${vBase}-poster`;
            });
            if (match) sidecarPath = path.join(dir, match);
          } catch (_) {}

          if (sidecarPath && fs.existsSync(sidecarPath)) {
            generatePhotoThumbnail(sidecarPath, thumbPath, 640);
          } else {
            generateVideoThumbnail(diskMediaPath, thumbPath, '00:00:05');
          }
        } else {
          generatePhotoThumbnail(diskMediaPath, thumbPath, 600);
        }

        if (fs.existsSync(thumbPath)) {
          return res.sendFile(thumbPath);
        }
      }
    }
  } catch (err) {
    console.error('[AdultSite] On-demand clip thumb error:', err.message);
  }

  next();
});

app.use('/cache', express.static(process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')));

// 4. Client Static App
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

// StudioSites Universal Ecosystem Bridge
try {
  const { attachEcosystemBridge } = require(path.join(__dirname, '..', '..', 'scripts', 'ecosystem_bridge'));
  attachEcosystemBridge(app, { folder: 'AdultSite' });
} catch (e) {
  console.warn('[EcosystemBridge] Skip:', e.message);
}

// Explicit 404 handler for API routes to prevent returning HTML index.html to JSON callers
app.use('/api', (req, res) => {
  const { sendApiError } = require(path.join(__dirname, '..', '..', 'scripts', 'rfc9457'));
  return sendApiError(req, res, {
    status: 404,
    title: 'Not Found',
    detail: `API route not found: ${req.method} ${req.originalUrl}`
  });
});


// Catch-all to SPA index.html
app.use((req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});

// Start Server
const { createLogger } = require(path.join(__dirname, '..', '..', 'scripts', 'logger'));
const hubLog = createLogger('Hub');
const server = app.listen(PORT, HOST, () => {
  const displayHost = HOST === '0.0.0.0' ? 'localhost' : HOST;
  hubLog.ok(`StudioSites Hub listening at http://${displayHost}:${PORT} | Media: ${process.env.MEDIA_DIR || path.join(__dirname, '..', 'media')} | DB: ${process.env.DB_PATH || path.join(__dirname, '..', 'data', 'library.sqlite')}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    hubLog.error(`Port ${PORT} is already in use by another process.`);
  } else {
    hubLog.error(err.message || String(err));
  }
});

// Graceful container shutdown
function gracefulShutdown(signal) {
  hubLog.info(`Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    try {
      db.closeDatabase();
    } catch (err) {
      hubLog.error(`Error during database shutdown: ${err.message}`);
    }
    hubLog.info('HTTP server and database closed. Exiting.');
    process.exit(0);
  });

  setTimeout(() => {
    hubLog.error('Forcefully terminating after timeout.');
    process.exit(1);
  }, 5000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('uncaughtException', (err) => {
  console.error('[Server Uncaught Exception]:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[Server Unhandled Rejection]:', reason);
});

module.exports = app;
