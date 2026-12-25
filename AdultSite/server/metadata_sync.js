/**
 * InTheCrack Official Metadata & Release Date Synchronizer
 * Connects to InTheCrack's Collection API (api.inthecrack.com/Collection),
 * caches official release dates, shoot dates, locations, and performer ages,
 * and synchronizes local SQLite archive records and meta.json files.
 */

const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const { writeFileAtomic } = require('./atomic_fs');
const db = require('./db');
const configManager = require('./config');
const metadataStore = require('./metadata_store');

const CACHE_DIR = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'metadata');
const CACHE_FILE = path.join(CACHE_DIR, 'collections.json');
const CACHE_MODELS_FILE = path.join(CACHE_DIR, 'itc_models.json');
const CACHE_REGIONS_FILE = path.join(CACHE_DIR, 'itc_regions.json');
const CACHE_DETAILS_DIR = path.join(CACHE_DIR, 'collection_details');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}
if (!fs.existsSync(CACHE_DETAILS_DIR)) {
  fs.mkdirSync(CACHE_DETAILS_DIR, { recursive: true });
}

let memoryCatalog = null;
let memoryModels = null;
let memoryRegions = null;
let lastFetchTime = 0;

/**
 * Perform HTTPS GET request with User-Agent and timeout
 */
function httpsGet(url, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*'
      },
      timeout: timeoutMs
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(httpsGet(res.headers.location, timeoutMs));
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP status ${res.statusCode}`));
      }
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timed out'));
    });
    req.on('error', reject);
  });
}

/**
 * Fetch all InTheCrack collections catalog (cached or live)
 */
async function fetchCatalog(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && memoryCatalog && (now - lastFetchTime < CACHE_TTL_MS)) {
    return memoryCatalog;
  }

  // Check disk cache
  if (!forceRefresh && fs.existsSync(CACHE_FILE)) {
    try {
      const stats = fs.statSync(CACHE_FILE);
      if (now - stats.mtimeMs < CACHE_TTL_MS) {
        const fileContent = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
        if (Array.isArray(fileContent) && fileContent.length > 0) {
          memoryCatalog = fileContent;
          lastFetchTime = stats.mtimeMs;
          return memoryCatalog;
        }
      }
    } catch (err) {
      console.warn('[MetadataSync] Failed to read disk cache:', err.message);
    }
  }

  // Fetch live
  try {
    console.log('[MetadataSync] Fetching latest InTheCrack catalog from api.inthecrack.com/Collection...');
    const buffer = await httpsGet('https://api.inthecrack.com/Collection', 15000);
    const parsed = JSON.parse(buffer.toString('utf8'));
    if (Array.isArray(parsed) && parsed.length > 0) {
      memoryCatalog = parsed;
      lastFetchTime = now;
      try {
        writeFileAtomic(CACHE_FILE, JSON.stringify(parsed, null, 2), { encoding: 'utf8' });
        configManager.updateMetadataConfig({ lastSuccessfulSyncTime: new Date().toISOString() });
      } catch (e) {
        console.warn('[MetadataSync] Could not write cache file:', e.message);
      }
      console.log(`[MetadataSync] Successfully loaded ${parsed.length} official InTheCrack collections.`);
      return memoryCatalog;
    }
  } catch (err) {
    console.warn('[MetadataSync] Live fetch failed:', err.message);
    // Fallback to expired disk cache if available
    if (fs.existsSync(CACHE_FILE)) {
      try {
        const fallback = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
        if (Array.isArray(fallback) && fallback.length > 0) {
          memoryCatalog = fallback;
          return memoryCatalog;
        }
      } catch (e) {}
    }
    throw err;
  }

  return memoryCatalog || [];
}

/**
 * Synchronous lookup in already-cached catalog
 */
function getCatalogSync() {
  if (memoryCatalog && Array.isArray(memoryCatalog) && memoryCatalog.length > 0) return memoryCatalog;
  if (fs.existsSync(CACHE_FILE)) {
    try {
      memoryCatalog = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      return Array.isArray(memoryCatalog) ? memoryCatalog : [];
    } catch (_) {}
  }
  return [];
}

function getCatalogReleaseSync(setNumber) {
  if (!setNumber) return null;
  const num = parseInt(setNumber, 10);
  if (isNaN(num)) return null;

  if (!memoryCatalog && fs.existsSync(CACHE_FILE)) {
    try {
      memoryCatalog = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    } catch (e) {}
  }

  if (Array.isArray(memoryCatalog)) {
    return memoryCatalog.find(c => c.id === num) || null;
  }
  return null;
}

function getItcModelsSync() {
  if (memoryModels && memoryModels.length > 0) return memoryModels;
  if (fs.existsSync(CACHE_MODELS_FILE)) {
    try {
      memoryModels = JSON.parse(fs.readFileSync(CACHE_MODELS_FILE, 'utf8'));
      return memoryModels;
    } catch (_) {}
  }
  return [];
}

function getCatalogPerformersSync(setNumber) {
  const release = getCatalogReleaseSync(setNumber);
  if (!release) return [];
  const models = getItcModelsSync();
  const map = new Map();
  models.forEach(m => map.set(m.id, m.name));
  if (Array.isArray(release.models) && release.models.length > 0) {
    const names = release.models.map(cm => map.get(cm.id)).filter(Boolean);
    if (names.length > 0) return names;
  }
  return db.parsePerformerNames ? db.parsePerformerNames(release.title || '') : [release.title];
}

function getCatalogYears(options = {}) {
  const { type = null, tag = null, lesbian = false } = options;
  const catalog = getCatalogSync();
  const isMulti = item => (Array.isArray(item.models) && item.models.length > 1) || /(\s&\s|\sand\s|\s\+\s|,)/i.test(item.title || '');
  const filterLesbian = Boolean(
    lesbian === true || lesbian === '1' || lesbian === 'true' ||
    (tag && ['lesbian', 'duo', 'trio'].includes(String(tag).toLowerCase().trim()))
  );

  const counts = {};
  for (const c of catalog) {
    if (!c.releaseDate || c.releaseDate.length < 4) continue;
    if (filterLesbian && !isMulti(c)) continue;
    if (type === 'photo' && !(c.picTotal > 0)) continue;
    if (type === 'video' && !(c.clipTotal > 0 || c.clipMinutesTotal > 0)) continue;
    const y = c.releaseDate.slice(0, 4);
    counts[y] = (counts[y] || 0) + 1;
  }

  return Object.entries(counts)
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => b.year.localeCompare(a.year));
}

/**
 * Extract numerical set number from set attributes
 */
function extractSetNumber(set) {
  if (set.set_number && !isNaN(parseInt(set.set_number, 10)) && parseInt(set.set_number, 10) > 0) {
    return parseInt(set.set_number, 10);
  }

  // Try title e.g. "#1058 Carmen Caliente" or "Set 1058"
  if (set.title) {
    const titleMatch = set.title.match(/(?:#|set\s*|collection\s*)(\d+)/i);
    if (titleMatch) return parseInt(titleMatch[1], 10);
  }

  // Try ID e.g. "set-1058-carmen-caliente"
  if (set.id) {
    const idMatch = set.id.match(/(?:set[-_]|collection[-_])(\d+)/i);
    if (idMatch) return parseInt(idMatch[1], 10);
  }

  // Try slug
  if (set.slug) {
    const slugMatch = set.slug.match(/(?:set[-_]|collection[-_])(\d+)/i);
    if (slugMatch) return parseInt(slugMatch[1], 10);
  }

  // Try folder path
  if (set.folder_path) {
    const folderBase = path.basename(set.folder_path);
    const folderMatch = folderBase.match(/^(\d+)[-_]/) || folderBase.match(/(?:set[-_])(\d+)/i);
    if (folderMatch) return parseInt(folderMatch[1], 10);
  }

  return null;
}

/**
 * Synchronize all vault sets with official InTheCrack release dates & shoot details
 */
async function syncSetReleaseDates(options = {}) {
  const {
    dryRun = false,
    forceRefresh = false,
    syncMetadataFiles = true
  } = options;

  const [catalog, regions] = await Promise.all([
    fetchCatalog(forceRefresh),
    fetchItcRegions(false).catch(() => [])
  ]);

  const regionNameById = new Map();
  if (Array.isArray(regions)) {
    for (const reg of regions) {
      if (reg && reg.id && reg.name) {
        regionNameById.set(Number(reg.id), String(reg.name).trim());
      }
    }
  }

  const catalogMap = new Map();
  const catalogByTitle = new Map();

  for (const item of catalog) {
    if (item.id) {
      catalogMap.set(item.id, item);
    }
    if (item.title) {
      catalogByTitle.set(item.title.trim().toLowerCase(), item);
    }
  }

  // Query all sets from local SQLite DB
  const rawSets = db.db.prepare(`
    SELECT id, set_number, title, slug, release_date, shoot_date, shoot_location, region_id, folder_path 
    FROM sets
  `).all();

  const results = {
    totalCatalogEntries: catalog.length,
    totalVaultSets: rawSets.length,
    updated: [],
    alreadyCurrent: [],
    unmatched: [],
    metadataJsonSyncedCount: 0
  };

  const updateStmt = dryRun ? null : db.db.prepare(`
    UPDATE sets 
    SET release_date = ?,
        shoot_date = COALESCE(?, shoot_date),
        shoot_location = COALESCE(?, shoot_location),
        region_id = COALESCE(?, region_id)
    WHERE id = ?
  `);

  for (const set of rawSets) {
    const setNum = extractSetNumber(set);
    let match = setNum ? catalogMap.get(setNum) : null;

    if (!match && set.title) {
      const cleanTitle = set.title.replace(/^#?\d+\s*[-:]?\s*/, '').trim().toLowerCase();
      match = catalogByTitle.get(cleanTitle);
    }

    if (match && match.releaseDate) {
      const oldDate = set.release_date;
      const newDate = match.releaseDate;
      let shootDate = match.shootDate || null;
      let regionId = match.regionId ? Number(match.regionId) : (set.region_id ? Number(set.region_id) : null);
      let shootLocation = match.shootLocation || (regionId ? regionNameById.get(regionId) : null) || null;

      // If location or regionId is still missing on local set, check detail endpoint/cache
      if ((!shootLocation || !regionId) && !set.shoot_location && (setNum || match.id)) {
        try {
          const detail = await fetchCollectionDetail(setNum || match.id, false);
          if (detail) {
            if (!regionId && detail.regionId) {
              regionId = Number(detail.regionId);
            }
            if (!shootLocation) {
              shootLocation = detail.shootLocation || detail.location || (regionId ? regionNameById.get(regionId) : null) || null;
            }
            if (!shootDate && detail.shootDate) {
              shootDate = detail.shootDate;
            }
          }
        } catch (_) {}
      }

      const needsDateUpdate = oldDate !== newDate;
      const needsLocationUpdate = Boolean(shootLocation && set.shoot_location !== shootLocation);
      const needsRegionUpdate = Boolean(regionId && set.region_id !== regionId);
      const needsShootDateUpdate = Boolean(shootDate && set.shoot_date !== shootDate);

      if (needsDateUpdate || needsLocationUpdate || needsRegionUpdate || needsShootDateUpdate) {
        if (!dryRun) {
          updateStmt.run(newDate, shootDate, shootLocation, regionId, set.id);

          // Update local meta.json if it exists and option enabled
          if (syncMetadataFiles && set.folder_path && fs.existsSync(set.folder_path)) {
            try {
              const metaFile = path.join(set.folder_path, 'meta.json');
              let metaObj = {};
              if (fs.existsSync(metaFile)) {
                try {
                  metaObj = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
                } catch (e) {}
              }
              metaObj.release_date = newDate;
              if (shootDate) metaObj.shoot_date = shootDate;
              if (shootLocation) metaObj.shoot_location = shootLocation;
              if (regionId) metaObj.region_id = regionId;
              if (match.picTotal) metaObj.pic_total = match.picTotal;
              if (match.clipMinutesTotal) metaObj.clip_minutes_total = match.clipMinutesTotal;
              writeFileAtomic(metaFile, JSON.stringify(metaObj, null, 2), { encoding: 'utf8' });
            } catch (err) {
              console.warn(`[MetadataSync] Failed to update meta.json for set ${set.id}:`, err.message);
            }
          }
        }

        results.updated.push({
          id: set.id,
          setNumber: setNum || match.id,
          title: set.title,
          oldDate,
          newDate,
          shootDate: shootDate || set.shoot_date || null,
          shootLocation: shootLocation || set.shoot_location || null,
          regionId: regionId || set.region_id || null
        });
      } else {
        results.alreadyCurrent.push({
          id: set.id,
          setNumber: setNum || match.id,
          title: set.title,
          releaseDate: newDate,
          shootDate: set.shoot_date || shootDate || null,
          shootLocation: set.shoot_location || shootLocation || null,
          regionId: set.region_id || regionId || null
        });
      }
    } else {
      results.unmatched.push({
        id: set.id,
        setNumber: setNum,
        title: set.title,
        currentDate: set.release_date
      });
    }
  }

  // Automatically persist all synchronized release dates, shoot dates, and locations to local metadata.json
  if (!dryRun && syncMetadataFiles) {
    try {
      const batchSync = metadataStore.syncAllSetsToMetadataJson(db);
      results.metadataJsonSyncedCount = batchSync.syncedSets || 0;
    } catch (err) {
      console.warn('[MetadataSync] Could not batch sync metadata.json:', err.message);
    }
  }

  if (!dryRun) {
    configManager.updateMetadataConfig({ lastSuccessfulSyncTime: new Date().toISOString() });
  }

  return {
    success: true,
    dryRun,
    totalCatalogEntries: results.totalCatalogEntries,
    totalVaultSets: results.totalVaultSets,
    updatedCount: results.updated.length,
    alreadyCurrentCount: results.alreadyCurrent.length,
    unmatchedCount: results.unmatched.length,
    metadataJsonSyncedCount: results.metadataJsonSyncedCount,
    updated: results.updated,
    alreadyCurrent: results.alreadyCurrent,
    unmatched: results.unmatched
  };
}

/**
 * Get catalog and vault status
 */
let autoSyncTimer = null;
let isSyncInProgress = false;
let lastAutoSyncResult = null;
let nextScheduledSyncTime = null;

/**
 * Execute automatic metadata synchronization
 * - Fetches latest live InTheCrack collection catalog
 * - Updates latest models and filming regions
 * - Automatically syncs dates & locations into vault sets and local metadata.json
 */
async function runAutoSync(triggerSource = 'startup') {
  if (isSyncInProgress) {
    console.log(`[MetadataSync] Auto-sync already in progress. Skipping trigger (${triggerSource}).`);
    return { success: false, inProgress: true };
  }

  isSyncInProgress = true;
  console.log(`[MetadataSync] 🔄 Starting background auto-sync (Trigger: ${triggerSource})...`);
  const startTime = Date.now();

  try {
    const metaConfig = configManager.getConfig().metadata || {};

    // 1. Live refresh of official collections catalog
    const catalog = await fetchCatalog(true);
    console.log(`[MetadataSync] Live catalog refreshed: ${catalog.length} official releases.`);

    // 2. Refresh models and regions
    try {
      await fetchItcModels(true);
    } catch (e) {
      console.warn('[MetadataSync] Auto-sync models refresh warning:', e.message);
    }
    try {
      await fetchItcRegions(true);
    } catch (e) {
      console.warn('[MetadataSync] Auto-sync regions refresh warning:', e.message);
    }

    // 3. Sync release dates, shoot dates & filming locations into local sets and metadata.json
    let datesUpdated = 0;
    let metadataJsonSyncedCount = 0;
    if (metaConfig.autoSyncDatesAndLocations !== false) {
      try {
        const syncRes = await syncSetReleaseDates({ dryRun: false, forceRefresh: false, syncMetadataFiles: true });
        datesUpdated = (syncRes && syncRes.updated) ? syncRes.updated.length : 0;
        metadataJsonSyncedCount = syncRes?.metadataJsonSyncedCount || 0;
        if (datesUpdated > 0 || metadataJsonSyncedCount > 0) {
          console.log(`[MetadataSync] Auto-synced dates/locations (${datesUpdated} DB updates, ${metadataJsonSyncedCount} sets persisted to metadata.json).`);
        }
      } catch (err) {
        console.warn('[MetadataSync] Auto-sync date matching warning:', err.message);
      }
    } else {
      // Even if remote date overwrite is toggled off, ensure metadata.json stays in sync with DB
      try {
        const batchSync = metadataStore.syncAllSetsToMetadataJson(db);
        metadataJsonSyncedCount = batchSync.syncedSets || 0;
      } catch (_) {}
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    const nowIso = new Date().toISOString();
    configManager.updateMetadataConfig({ lastAutoSyncTime: nowIso });

    lastAutoSyncResult = {
      success: true,
      timestamp: nowIso,
      trigger: triggerSource,
      catalogCount: catalog.length,
      datesUpdated,
      metadataJsonSyncedCount,
      elapsedSeconds: parseFloat(elapsed)
    };

    console.log(`[MetadataSync] ✅ Background auto-sync finished in ${elapsed}s (Trigger: ${triggerSource}).`);
    return lastAutoSyncResult;
  } catch (err) {
    console.error(`[MetadataSync] ❌ Background auto-sync error (${triggerSource}):`, err.message);
    lastAutoSyncResult = {
      success: false,
      timestamp: new Date().toISOString(),
      trigger: triggerSource,
      error: err.message
    };
    return lastAutoSyncResult;
  } finally {
    isSyncInProgress = false;
  }
}

/**
 * Schedule periodic auto-sync timer based on config
 */
function schedulePeriodicSync() {
  if (autoSyncTimer) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
    nextScheduledSyncTime = null;
  }

  const metaConfig = configManager.getConfig().metadata || {};
  const hours = metaConfig.autoSyncIntervalHours !== undefined ? parseFloat(metaConfig.autoSyncIntervalHours) : 6;

  if (hours > 0) {
    const intervalMs = Math.max(0.1, hours) * 3600 * 1000;
    nextScheduledSyncTime = new Date(Date.now() + intervalMs).toISOString();
    console.log(`[MetadataSync] Scheduled background auto-sync timer every ${hours} hours (Next run: ${nextScheduledSyncTime}).`);

    autoSyncTimer = setInterval(() => {
      runAutoSync('interval');
      const nextMs = Math.max(0.1, hours) * 3600 * 1000;
      nextScheduledSyncTime = new Date(Date.now() + nextMs).toISOString();
    }, intervalMs);

    autoSyncTimer.unref();
  } else {
    console.log('[MetadataSync] Periodic background auto-sync is disabled (Manual only).');
  }
}

/**
 * Initialize auto-sync scheduler on server startup
 */
function initAutoSyncScheduler() {
  const metaConfig = configManager.getConfig().metadata || {};

  // 1. Run on startup if enabled
  if (metaConfig.autoSyncOnStartup !== false) {
    console.log('[MetadataSync] Auto-sync on startup is enabled. Triggering background sync in 3s...');
    setTimeout(() => {
      runAutoSync('startup');
    }, 3000).unref();
  }

  // 2. Setup periodic interval timer
  schedulePeriodicSync();
}

/**
 * Reconfigure auto-sync when settings are updated from UI
 */
function reconfigureAutoSync() {
  schedulePeriodicSync();
}

async function getStatus() {
  const hasCache = fs.existsSync(CACHE_FILE);
  let catalogCount = 0;
  let cacheDate = null;

  if (hasCache) {
    try {
      const stats = fs.statSync(CACHE_FILE);
      cacheDate = stats.mtime;
      if (memoryCatalog) {
        catalogCount = memoryCatalog.length;
      } else {
        const fileContent = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
        catalogCount = Array.isArray(fileContent) ? fileContent.length : 0;
      }
    } catch (e) {}
  }

  const vaultStats = db.db.prepare(`
    SELECT 
      COUNT(*) as total_sets,
      SUM(CASE WHEN shoot_location IS NOT NULL AND shoot_location != '' THEN 1 ELSE 0 END) as with_location,
      SUM(CASE WHEN release_date IS NOT NULL AND release_date NOT LIKE '2026-10-%' THEN 1 ELSE 0 END) as with_historical_dates
    FROM sets
  `).get();

  const metaConfig = configManager.getConfig().metadata || {};
  const lastSuccessfulSync = metaConfig.lastSuccessfulSyncTime || metaConfig.lastAutoSyncTime || (cacheDate ? cacheDate.toISOString() : null) || (lastAutoSyncResult ? lastAutoSyncResult.timestamp : null);

  return {
    hasCache,
    cacheLastUpdated: cacheDate ? cacheDate.toISOString() : null,
    lastSuccessfulSync,
    catalogTotalReleases: catalogCount,
    vaultTotalSets: vaultStats.total_sets || 0,
    vaultSetsWithLocation: vaultStats.with_location || 0,
    vaultSetsWithHistoricalDates: vaultStats.with_historical_dates || 0,
    autoSync: {
      onStartup: metaConfig.autoSyncOnStartup !== false,
      intervalHours: metaConfig.autoSyncIntervalHours !== undefined ? parseFloat(metaConfig.autoSyncIntervalHours) : 6,
      syncDates: metaConfig.autoSyncDatesAndLocations !== false,
      lastSync: lastSuccessfulSync,
      nextSync: nextScheduledSyncTime,
      isSyncing: isSyncInProgress,
      lastResult: lastAutoSyncResult
    }
  };
}

const ITC_COVERS_DIR = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'thumbs', 'itc_covers');
const ITC_ASSETS_DIR = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'metadata', 'itc_assets');
const ITC_CONTACT_SHEETS_DIR = path.join(ITC_ASSETS_DIR, 'contact_sheets');
const ITC_SAMPLES_DIR = path.join(ITC_ASSETS_DIR, 'samples');
const ITC_CLIP_THUMBS_DIR = path.join(ITC_ASSETS_DIR, 'clip_thumbs');

if (!fs.existsSync(ITC_COVERS_DIR)) {
  try {
    fs.mkdirSync(ITC_COVERS_DIR, { recursive: true });
  } catch (e) {}
}
if (!fs.existsSync(ITC_CONTACT_SHEETS_DIR)) {
  try {
    fs.mkdirSync(ITC_CONTACT_SHEETS_DIR, { recursive: true });
  } catch (e) {}
}
if (!fs.existsSync(ITC_SAMPLES_DIR)) {
  try {
    fs.mkdirSync(ITC_SAMPLES_DIR, { recursive: true });
  } catch (e) {}
}
if (!fs.existsSync(ITC_CLIP_THUMBS_DIR)) {
  try {
    fs.mkdirSync(ITC_CLIP_THUMBS_DIR, { recursive: true });
  } catch (e) {}
}

function slugify(text) {
  if (!text) return '';
  return text.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/**
 * Fetch and cache official InTheCrack collection poster cover art (1400w Ultra HD default)
 */
async function getItcCover(setNumber, width = 1400) {
  if (!setNumber) return null;
  const num = parseInt(setNumber, 10);
  if (isNaN(num)) return null;
  const padded = String(num).padStart(3, '0');
  const localFile = path.join(ITC_COVERS_DIR, `${padded}.jpg`);

  if (fs.existsSync(localFile) && fs.statSync(localFile).size > 1000) {
    return fs.readFileSync(localFile);
  }

  // Fetch live from InTheCrack CDN (high-res 1400w studio poster)
  const remoteUrl = `https://api.inthecrack.com/image/resize/images/posters/collections/${padded}.jpg?w=${width}`;
  try {
    const buffer = await httpsGet(remoteUrl, 12000);
    if (buffer && buffer.length > 500) {
      try {
        writeFileAtomic(localFile, buffer);
      } catch (_) {}
      return buffer;
    }
  } catch (err) {
    // Fallback to lower resolution poster if 1400w is unavailable
    if (width > 600) {
      try {
        const fallbackUrl = `https://api.inthecrack.com/image/resize/images/posters/collections/${padded}.jpg?w=600`;
        const fallbackBuffer = await httpsGet(fallbackUrl, 10000);
        if (fallbackBuffer && fallbackBuffer.length > 500) {
          try {
            writeFileAtomic(localFile, fallbackBuffer);
          } catch (_) {}
          return fallbackBuffer;
        }
      } catch (_) {}
    }
  }

  if (fs.existsSync(localFile)) {
    try {
      return fs.readFileSync(localFile);
    } catch (_) {}
  }
  return null;
}

/**
 * Fast binary header reader for JPEG, PNG, and WebP dimensions.
 */
function parseImageBufferDimensions(buf) {
  if (!buf || buf.length < 24) return null;

  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width > 0 && height > 0) return { width, height };
  }

  // WebP
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    const chunkType = buf.toString('ascii', 12, 16);
    if (chunkType === 'VP8 ' && buf.length >= 30) {
      const width = buf.readUInt16LE(26) & 0x3fff;
      const height = buf.readUInt16LE(28) & 0x3fff;
      if (width > 0 && height > 0) return { width, height };
    } else if (chunkType === 'VP8L' && buf.length >= 25) {
      const b0 = buf[21];
      const b1 = buf[22];
      const b2 = buf[23];
      const b3 = buf[24];
      const width = 1 + (((b1 & 0x3f) << 8) | b0);
      const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      if (width > 0 && height > 0) return { width, height };
    } else if (chunkType === 'VP8X' && buf.length >= 30) {
      const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      if (width > 0 && height > 0) return { width, height };
    }
  }

  // JPEG SOF markers
  if (buf[0] === 0xFF && buf[1] === 0xD8) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xFF) {
        offset++;
        continue;
      }
      while (offset < buf.length && buf[offset] === 0xFF) offset++;
      if (offset >= buf.length) break;
      const marker = buf[offset];
      offset++;

      if (marker === 0xD8 || marker === 0xD9 || (marker >= 0xD0 && marker <= 0xD7) || marker === 0x01) {
        continue;
      }
      if (offset + 2 > buf.length) break;
      const segLen = buf.readUInt16BE(offset);
      if (segLen < 2) break;

      if (
        (marker >= 0xC0 && marker <= 0xC3) ||
        (marker >= 0xC5 && marker <= 0xC7) ||
        (marker >= 0xC9 && marker <= 0xCB) ||
        (marker >= 0xCD && marker <= 0xCF)
      ) {
        if (offset + 7 <= buf.length) {
          const height = buf.readUInt16BE(offset + 3);
          const width = buf.readUInt16BE(offset + 5);
          if (width > 0 && height > 0) return { width, height };
        }
        break;
      }
      offset += segLen;
    }
  }

  return null;
}

/**
 * Fetch and cache official InTheCrack video contact sheet scrubber image
 */
async function getItcContactSheet(setNumber, clipNumber = 1) {
  const num = parseInt(setNumber, 10);
  const clip = Math.max(1, parseInt(clipNumber, 10) || 1);
  if (isNaN(num) || num <= 0) return null;

  const padded = String(num).padStart(3, '0');
  const localFile = path.join(ITC_CONTACT_SHEETS_DIR, `${padded}_${clip}.jpg`);
  if (fs.existsSync(localFile) && fs.statSync(localFile).size > 500) {
    return fs.readFileSync(localFile);
  }

  const candidateUrls = [
    `https://api.inthecrack.com/FileStore/images/contactsheets/${padded}_${clip}.jpg`,
    `https://api.inthecrack.com/FileStore/images/contactsheets/${num}_${clip}.jpg`,
    `https://api.inthecrack.com/FileStore/images/contact_sheets/${padded}_${clip}.jpg`
  ];
  for (const remoteUrl of candidateUrls) {
    try {
      const buffer = await httpsGet(remoteUrl, 10000);
      if (buffer && buffer.length > 500) {
        try {
          writeFileAtomic(localFile, buffer);
        } catch (_) {}
        return buffer;
      }
    } catch (_) {}
  }

  return null;
}

const CLIP_THUMB_EXT_MIME = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp'
};

/**
 * Derive a strictly validated alphanumeric filename stem from a clip's video entry
 * (e.g. "2096_01_higheranassskort1280x720.mp4" -> "2096_01_higheranassskort")
 */
function extractClipThumbStem(clip) {
  const videos = Array.isArray(clip?.videos) ? clip.videos : [];
  const rawFn = videos.map((v) => (v && typeof v.filename === 'string' ? v.filename.trim() : '')).find(Boolean) || '';
  if (!rawFn) return '';
  const stem = rawFn
    .replace(/\.(mp4|mkv|webm|mov|avi)$/i, '')
    .replace(/\d{3,4}x\d{3,4}$/i, '')
    .replace(/[_-]+$/, '');
  return /^[A-Za-z0-9_-]{1,120}$/.test(stem) ? stem : '';
}

function normalizeClipThumbExt(clip) {
  const raw = String(clip?.thumbnail || '').trim().toLowerCase().replace(/^\./, '');
  return Object.prototype.hasOwnProperty.call(CLIP_THUMB_EXT_MIME, raw) ? raw : 'jpg';
}

function resolveSafeClipThumbPath(fileName) {
  const baseDir = path.resolve(ITC_CLIP_THUMBS_DIR);
  const fullPath = path.resolve(baseDir, path.basename(fileName));
  if (!fullPath.startsWith(baseDir + path.sep)) return null;
  return fullPath;
}

/**
 * Fetch and cache an official InTheCrack clip preview thumbnail (1-based index of active clips).
 * Uses the resized ?w=400 poster (~25 KB) with full-size poster fallback.
 */
async function getItcClipThumb(setNumber, clipIndex = 1) {
  const num = Number.parseInt(String(setNumber), 10);
  const idx = Number.parseInt(String(clipIndex), 10);
  if (!Number.isInteger(num) || num <= 0 || num > 999999) return null;
  if (!Number.isInteger(idx) || idx < 1 || idx > 100) return null;

  const padded = String(num).padStart(3, '0');
  for (const ext of Object.keys(CLIP_THUMB_EXT_MIME)) {
    const cached = resolveSafeClipThumbPath(`${padded}_${idx}.${ext}`);
    if (cached && fs.existsSync(cached)) {
      try {
        if (fs.statSync(cached).size > 500) {
          return {
            buffer: fs.readFileSync(cached),
            contentType: CLIP_THUMB_EXT_MIME[ext]
          };
        }
      } catch (_) {}
    }
  }

  const detail = await fetchCollectionDetail(num, false);
  const activeClips = Array.isArray(detail?.clips)
    ? detail.clips.filter((c) => c && c.active !== false)
    : [];
  const targetClip = activeClips[idx - 1];
  if (!targetClip) return null;

  const stem = extractClipThumbStem(targetClip);
  if (!stem) return null;
  const ext = normalizeClipThumbExt(targetClip);
  const contentType = CLIP_THUMB_EXT_MIME[ext] || 'image/jpeg';
  const localFile = resolveSafeClipThumbPath(`${padded}_${idx}.${ext}`);

  const candidateUrls = [
    `https://api.inthecrack.com/image/resize/images/posters/clips/${stem}.${ext}?w=400`,
    `https://api.inthecrack.com/FileStore/images/posters/clips/${stem}.${ext}`
  ];

  for (const remoteUrl of candidateUrls) {
    try {
      const buffer = await httpsGet(remoteUrl, 10000);
      if (buffer && buffer.length > 500) {
        if (localFile) {
          try {
            writeFileAtomic(localFile, buffer);
          } catch (_) {}
        }
        return { buffer, contentType };
      }
    } catch (_) {}
  }

  return null;
}

/**
 * Fetch and cache an official InTheCrack gallery sample still (1-based index)
 */
async function getItcSampleStill(setNumber, index = 1) {
  const num = parseInt(setNumber, 10);
  const idx = parseInt(index, 10);
  if (isNaN(num) || num <= 0 || isNaN(idx) || idx < 1 || idx > 50) return null;

  const padded = String(num).padStart(3, '0');
  const idxPad = String(idx).padStart(2, '0');
  const setSamplesDir = path.join(ITC_SAMPLES_DIR, padded);
  const localFile = path.join(setSamplesDir, `${idxPad}.jpg`);

  if (fs.existsSync(localFile) && fs.statSync(localFile).size > 500) {
    return fs.readFileSync(localFile);
  }

  const candidateUrls = [
    `https://api.inthecrack.com/FileStore/images/samples/${padded}/${idxPad}.jpg`,
    `https://api.inthecrack.com/FileStore/images/samples/${padded}/${idx}.jpg`,
    `https://api.inthecrack.com/image/resize/images/samples/${padded}/${idxPad}.jpg?w=1200`
  ];

  for (const remoteUrl of candidateUrls) {
    try {
      const buffer = await httpsGet(remoteUrl, 10000);
      if (buffer && buffer.length > 500) {
        try {
          if (!fs.existsSync(setSamplesDir)) fs.mkdirSync(setSamplesDir, { recursive: true });
          writeFileAtomic(localFile, buffer);
        } catch (_) {}
        return buffer;
      }
    } catch (_) {}
  }

  return null;
}

/**
 * Return manifest of official studio preview sample stills for a collection
 */
async function getItcSampleList(setNumber) {
  const num = parseInt(setNumber, 10);
  if (isNaN(num) || num <= 0) {
    return { setNumber: null, samples: [] };
  }

  const padded = String(num).padStart(3, '0');
  const maxSamples = 15;
  const samples = [];
  for (let i = 1; i <= maxSamples; i++) {
    const idxPad = String(i).padStart(2, '0');
    samples.push({
      index: i,
      url: `/api/itc/sample/${num}/${i}`,
      cdnUrl: `https://api.inthecrack.com/FileStore/images/samples/${padded}/${idxPad}.jpg`
    });
  }

  return {
    setNumber: num,
    count: samples.length,
    samples
  };
}

/**
 * Return the first vertical (height > width) official sample still for portrait cards
 */
async function getItcVerticalSampleStill(setNumber) {
  const num = parseInt(setNumber, 10);
  if (isNaN(num) || num <= 0) return null;

  const padded = String(num).padStart(3, '0');
  const portraitCacheFile = path.join(ITC_SAMPLES_DIR, `${padded}_portrait.jpg`);
  if (fs.existsSync(portraitCacheFile) && fs.statSync(portraitCacheFile).size > 500) {
    return fs.readFileSync(portraitCacheFile);
  }

  for (let i = 1; i <= 10; i++) {
    const buf = await getItcSampleStill(num, i);
    if (!buf) continue;
    const dims = parseImageBufferDimensions(buf);
    if (dims && dims.height > dims.width) {
      try {
        writeFileAtomic(portraitCacheFile, buf);
      } catch (_) {}
      return buf;
    }
  }

  return null;
}

/**
 * Return official scene chapter breakdown and cumulative timeline timestamps
 */
async function getItcChapters(setNumber) {
  const num = parseInt(setNumber, 10);
  if (isNaN(num) || num <= 0) return null;

  const detail = await fetchCollectionDetail(num, false);
  const rawClips = detail && Array.isArray(detail.clips) ? detail.clips : [];
  if (rawClips.length === 0) return null;

  let cursor = 0;
  const clips = rawClips.map((c, idx) => {
    const duration = Number(c.length) || 0;
    const startSeconds = cursor;
    cursor += duration;
    const clipIndex = idx + 1;
    return {
      scene: c.scene || 1,
      clip: clipIndex,
      clipNumber: clipIndex,
      title: (c.title || '').trim() || `Scene ${c.scene || 1} Clip ${clipIndex}`,
      description: (c.description || '').trim(),
      duration,
      startSeconds,
      releaseDate: c.releaseDate || null,
      contactSheetUrl: `/api/itc/contactsheet/${num}/${clipIndex}`
    };
  });

  return {
    setNumber: num,
    title: detail.title || `Set #${num}`,
    totalDuration: cursor,
    clips
  };
}

/**
 * Upgrade cached library posters to 1400w ultra-HD studio covers
 */
async function upgradeLibraryCoversTo1400w(options = {}) {
  const { forceRefresh = true, syncMetadataFiles = true, limit = null } = options;
  let query = 'SELECT id, set_number, title, slug, cover_image, folder_path FROM sets WHERE set_number IS NOT NULL ORDER BY set_number DESC';
  if (limit && Number(limit) > 0) {
    query += ` LIMIT ${parseInt(limit, 10)}`;
  }

  const sets = db.db.prepare(query).all();
  const updateStmt = db.db.prepare('UPDATE sets SET cover_image = ? WHERE id = ?');

  const results = {
    total: sets.length,
    upgradedCount: 0,
    alreadyHighResCount: 0,
    failedCount: 0,
    details: []
  };

  for (const set of sets) {
    const num = extractSetNumber(set) || set.set_number;
    if (!num) {
      results.failedCount++;
      continue;
    }

    const padded = String(parseInt(num, 10)).padStart(3, '0');
    const localFile = path.join(ITC_COVERS_DIR, `${padded}.jpg`);

    try {
      if (!forceRefresh && fs.existsSync(localFile)) {
        const existingBuf = fs.readFileSync(localFile);
        const dims = parseImageBufferDimensions(existingBuf);
        if (dims && dims.width >= 1200) {
          results.alreadyHighResCount++;
          results.details.push({ id: set.id, setNumber: num, title: set.title, status: 'already_high_res', width: dims.width });
          continue;
        }
      }

      const remoteUrl = `https://api.inthecrack.com/image/resize/images/posters/collections/${padded}.jpg?w=1400`;
      const buffer = await httpsGet(remoteUrl, 12000);
      if (buffer && buffer.length > 500) {
        writeFileAtomic(localFile, buffer);
        const dims = parseImageBufferDimensions(buffer);
        const officialCoverUrl = `/api/itc/cover/${num}`;
        updateStmt.run(officialCoverUrl, set.id);

        if (syncMetadataFiles && set.folder_path && fs.existsSync(set.folder_path)) {
          try {
            const folderCover = path.join(set.folder_path, 'cover.jpg');
            writeFileAtomic(folderCover, buffer);
          } catch (_) {}
          try {
            const metaPath = path.join(set.folder_path, 'meta.json');
            if (fs.existsSync(metaPath)) {
              const metaContent = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
              metaContent.cover_image = officialCoverUrl;
              writeFileAtomic(metaPath, JSON.stringify(metaContent, null, 2), { encoding: 'utf8' });
            }
          } catch (_) {}
        }

        results.upgradedCount++;
        results.details.push({ id: set.id, setNumber: num, title: set.title, status: 'upgraded', width: dims?.width || null });
      } else {
        results.failedCount++;
        results.details.push({ id: set.id, setNumber: num, title: set.title, status: 'cover_not_found' });
      }
    } catch (err) {
      results.failedCount++;
      results.details.push({ id: set.id, setNumber: num, title: set.title, status: 'error', error: err.message });
    }
  }

  return results;
}

/**
 * Synchronize local vault sets with official studio poster covers
 */
async function syncOfficialCovers(options = {}) {
  const { setId = null, forceRefresh = false, syncMetadataFiles = true } = options;

  let query = 'SELECT id, set_number, title, slug, cover_image, folder_path FROM sets WHERE 1=1';
  const params = [];
  if (setId) {
    query += ' AND id = ?';
    params.push(setId);
  } else {
    query += ' AND set_number IS NOT NULL';
  }

  const sets = db.db.prepare(query).all(...params);
  const updateStmt = db.db.prepare('UPDATE sets SET cover_image = ? WHERE id = ?');

  const results = {
    total: sets.length,
    updatedCount: 0,
    alreadyCurrentCount: 0,
    failedCount: 0,
    updated: [],
    details: []
  };

  for (const set of sets) {
    const num = extractSetNumber(set) || set.set_number;
    if (!num) {
      results.failedCount++;
      continue;
    }

    const officialCoverUrl = `/api/itc/cover/${num}`;
    const padded = String(parseInt(num, 10)).padStart(3, '0');
    const localFile = path.join(ITC_COVERS_DIR, `${padded}.jpg`);

    if (!forceRefresh && set.cover_image === officialCoverUrl && fs.existsSync(localFile) && fs.statSync(localFile).size > 1000) {
      results.alreadyCurrentCount++;
      results.details.push({ id: set.id, setNumber: num, title: set.title, status: 'already_current' });
      continue;
    }

    try {
      const buffer = await getItcCover(num, 1400);
      if (buffer && buffer.length > 500) {
        const oldCover = set.cover_image || '';
        updateStmt.run(officialCoverUrl, set.id);
        results.updatedCount++;
        results.updated.push({ id: set.id, setNumber: num, title: set.title, oldCover, newCover: officialCoverUrl });
        results.details.push({ id: set.id, setNumber: num, title: set.title, status: 'updated' });

        if (syncMetadataFiles && set.folder_path) {
          try {
            const metaPath = path.join(set.folder_path, 'meta.json');
            if (fs.existsSync(metaPath)) {
              const metaContent = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
              metaContent.cover_image = officialCoverUrl;
              writeFileAtomic(metaPath, JSON.stringify(metaContent, null, 2), { encoding: 'utf8' });
            }
          } catch (_) {}
        }
      } else {
        results.failedCount++;
        results.details.push({ id: set.id, setNumber: num, title: set.title, status: 'cover_not_found' });
      }
    } catch (err) {
      results.failedCount++;
      results.details.push({ id: set.id, setNumber: num, title: set.title, status: 'error', error: err.message });
    }
  }

  return results;
}

/**
 * Identify all releases in the 2,083 InTheCrack collection catalog not present in local vault
 */
async function getMissingSets(options = {}) {
  const {
    type = null,
    model = null,
    search = '',
    tag = null,
    tags = null,
    tagMode = 'and',
    lesbian = false,
    year = null,
    minYear = null,
    maxYear = null,
    minRating = null,
    maxRating = null,
    minAge = null,
    maxAge = null,
    cast = null,
    regionId = null,
    country = null,
    resolution = null,
    sortBy = 'newest',
    limit = 36,
    offset = 0
  } = options;

  const isMultiPerformerItem = (c) => {
    if (Array.isArray(c.models) && c.models.length > 1) return true;
    return /(\s&\s|\sand\s|\s\+\s|,)/i.test(c.title || '');
  };

  const catalog = await fetchCatalog();
  const localSets = db.db.prepare('SELECT id, set_number, title, slug, release_date, type, photo_count, video_duration FROM sets').all();

  const hasLocalVideo = (s) => Boolean(s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0));
  const hasLocalPhotos = (s) => Boolean(s.type === 'photo' || s.type === 'hybrid' || (s.photo_count && s.photo_count > 0));

  const localVideoSetNumbers = new Set(localSets.filter(hasLocalVideo).map(s => s.set_number).filter(Boolean));
  const localPhotoSetNumbers = new Set(localSets.filter(hasLocalPhotos).map(s => s.set_number).filter(Boolean));
  const localSetNumbers = new Set(localSets.map(s => s.set_number).filter(Boolean));
  const localSetByNum = new Map();
  localSets.forEach(s => {
    if (s.set_number && !localSetByNum.has(s.set_number)) {
      localSetByNum.set(s.set_number, s);
    }
  });

  const searchClean = (search && typeof search === 'string') ? search.replace('#', '').trim() : '';
  const searchNum = searchClean && !isNaN(Number(searchClean)) ? parseInt(searchClean, 10) : null;

  // Find missing releases depending on requested media type
  let missing;
  if (type === 'video') {
    // Official releases with videos that are not archived as video in local vault (e.g. photo-only sets missing their video)
    missing = catalog.filter(c => !localVideoSetNumbers.has(c.id) || (searchNum && c.id === searchNum));
  } else if (type === 'photo') {
    // Official releases that are not archived as photos in local vault (encompasses all 2,084 releases, including historical video shoots)
    missing = catalog.filter(c => !localPhotoSetNumbers.has(c.id) || (searchNum && c.id === searchNum));
  } else {
    // General missing: completely unarchived releases, or a targeted search by set number
    if (searchNum) {
      missing = catalog.filter(c => c.id === searchNum || !localSetNumbers.has(c.id));
    } else {
      missing = catalog.filter(c => !localSetNumbers.has(c.id));
    }
  }

  // Filter by Lesbian / Multi-Performer collection (#7) if requested
  const filterLesbian = Boolean(
    lesbian === true ||
    lesbian === '1' ||
    lesbian === 'true' ||
    (tag && ['lesbian', 'duo', 'trio'].includes(String(tag).toLowerCase().trim()))
  );
  if (filterLesbian) {
    missing = missing.filter(isMultiPerformerItem);
  }

  // Filter by model if requested (strict official performer ID and word boundary matching)
  if (model) {
    const modelClean = String(model).toLowerCase().trim();
    const modelSlug = slugify(modelClean);
    const numId = parseInt(modelClean.replace(/^itc-model-|^m-/, ''), 10);

    let targetModelId = null;
    let targetModelName = modelClean;

    const itcModels = await fetchItcModels();
    if (Array.isArray(itcModels)) {
      const found = itcModels.find(m =>
        (!isNaN(numId) && numId > 0 && m.id === numId) ||
        slugify(m.name) === modelSlug ||
        m.name.toLowerCase().trim() === modelClean
      );
      if (found) {
        targetModelId = found.id;
        targetModelName = found.name.toLowerCase().trim();
      }
    }

    const escapedName = targetModelName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const wordBoundaryRegex = new RegExp('(?:^|[^a-zA-Z0-9])' + escapedName + '(?:$|[^a-zA-Z0-9])', 'i');

    missing = missing.filter(c => {
      // 1. Direct official InTheCrack model ID match in collection models array
      if (targetModelId && Array.isArray(c.models) && c.models.some(cm => cm.id === targetModelId)) {
        return true;
      }

      // 2. Exact match against parsed performer names from collection title
      const pNames = db.parsePerformerNames ? db.parsePerformerNames(c.title || '') : [(c.title || '')];
      if (pNames.some(p => {
        const pClean = p.toLowerCase().trim();
        return pClean === targetModelName || slugify(pClean) === modelSlug;
      })) {
        return true;
      }

      // 3. Strict token / punctuation boundary match (never substring match like 'lexa' inside 'alexa')
      return wordBoundaryRegex.test(c.title || '');
    });
  }

  // Filter by search query (token / word boundary matching for performer names)
  if (search && search.trim()) {
    const q = search.toLowerCase().trim();
    const exactMatches = missing.filter(c => {
      const titleLower = (c.title || '').toLowerCase();
      const num = String(c.id);
      const loc = (c.shootLocation || '').toLowerCase();
      if (num === q || `#${num}` === q || loc.includes(q)) return true;

      const words = titleLower.split(/[^a-z0-9]+/);
      if (q.includes(' ') || q.includes('&') || q.includes('+')) {
        const qWords = q.split(/[^a-z0-9]+/).filter(Boolean);
        return qWords.length > 0 && qWords.every(qw => words.some(w => w === qw));
      }
      return words.some(w => w === q);
    });

    if (exactMatches.length > 0) {
      missing = exactMatches;
    } else {
      missing = missing.filter(c => {
        const titleLower = (c.title || '').toLowerCase();
        const num = String(c.id);
        const loc = (c.shootLocation || '').toLowerCase();
        if (num === q || `#${num}` === q || loc.includes(q)) return true;

        const words = titleLower.split(/[^a-z0-9]+/);
        if (q.includes(' ') || q.includes('&') || q.includes('+')) {
          const qWords = q.split(/[^a-z0-9]+/).filter(Boolean);
          return qWords.length > 0 && qWords.every(qw => words.some(w => w === qw || (qw.length >= 3 && w.startsWith(qw))));
        }
        return words.some(w => w === q || (q.length >= 3 && w.startsWith(q)));
      });
    }
  }

  // Filter by year
  if (year && year !== 'all') {
    const yearStr = String(year);
    missing = missing.filter(c => {
      return (c.releaseDate || '').startsWith(yearStr);
    });
  }

  // Filter by year range
  if (minYear !== undefined && minYear !== null && minYear !== '' && !isNaN(Number(minYear))) {
    const minY = parseInt(minYear, 10);
    missing = missing.filter(c => {
      const y = parseInt((c.releaseDate || '').slice(0, 4), 10);
      return !isNaN(y) && y >= minY;
    });
  }
  if (maxYear !== undefined && maxYear !== null && maxYear !== '' && !isNaN(Number(maxYear))) {
    const maxY = parseInt(maxYear, 10);
    missing = missing.filter(c => {
      const y = parseInt((c.releaseDate || '').slice(0, 4), 10);
      return !isNaN(y) && y <= maxY;
    });
  }

  // Filter by Cast Composition (solo, duo/lesbian, group)
  if (cast && cast !== 'all') {
    const castMode = String(cast).toLowerCase();
    if (castMode === 'solo') {
      missing = missing.filter(c => (c.models?.length || 1) <= 1 && !isMultiPerformerItem(c));
    } else if (castMode === 'duo' || castMode === 'lesbian') {
      missing = missing.filter(c => (c.models?.length === 2) || isMultiPerformerItem(c));
    } else if (castMode === 'group') {
      missing = missing.filter(c => (c.models?.length || 0) >= 3);
    }
  }

  // Filter by Performer Age at Shoot
  if (minAge !== undefined && minAge !== null && minAge !== '' && !isNaN(Number(minAge))) {
    const minA = parseInt(minAge, 10);
    missing = missing.filter(c => {
      const age = c.models?.[0]?.age;
      return typeof age === 'number' && age >= minA;
    });
  }
  if (maxAge !== undefined && maxAge !== null && maxAge !== '' && !isNaN(Number(maxAge))) {
    const maxA = parseInt(maxAge, 10);
    missing = missing.filter(c => {
      const age = c.models?.[0]?.age;
      return typeof age === 'number' && age <= maxA;
    });
  }

  // Filter by Region
  if (regionId && regionId !== 'all') {
    const rId = parseInt(regionId, 10);
    missing = missing.filter(c => c.regionId === rId);
  }

  // Filter by Country
  if (country && country !== 'all') {
    const cClean = country.toLowerCase().trim();
    missing = missing.filter(c => (c.shootLocation || '').toLowerCase().includes(cClean));
  }

  // Filter by Resolution & Era
  if (resolution && resolution !== 'all') {
    const res = String(resolution).toLowerCase();
    if (res === '4k') {
      missing = missing.filter(c => c.id >= 955 && (c.clipTotal > 0 || c.clipMinutesTotal > 0));
    } else if (res === '1080p') {
      missing = missing.filter(c => c.id >= 114 && c.id < 955 && (c.clipTotal > 0 || c.clipMinutesTotal > 0));
    } else if (res === '720p') {
      missing = missing.filter(c => c.id < 114 && (c.clipTotal > 0 || c.clipMinutesTotal > 0));
    } else if (res === 'photo' || res === 'photos') {
      missing = missing.filter(c => (c.picTotal || 0) > 0);
    }
  }

  // Sort
  missing.sort((a, b) => {
    if (sortBy === 'oldest') {
      const dateA = a.releaseDate || '';
      const dateB = b.releaseDate || '';
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      return a.id - b.id;
    } else if (sortBy === 'setNumberAsc' || sortBy === 'set-asc') {
      return a.id - b.id;
    } else if (sortBy === 'setNumberDesc' || sortBy === 'set-desc') {
      return b.id - a.id;
    } else if (sortBy === 'title') {
      return (a.title || '').localeCompare(b.title || '');
    } else {
      // Default: newest
      const dateA = a.releaseDate || '';
      const dateB = b.releaseDate || '';
      if (dateA !== dateB) return dateB.localeCompare(dateA);
      return b.id - a.id;
    }
  });

  const total = missing.length;
  const parsedLimit = limit === 'all' || limit === -1 ? total : (parseInt(limit, 10) || 36);
  const parsedOffset = parseInt(offset, 10) || 0;
  const paged = parsedLimit > 0 ? missing.slice(parsedOffset, parsedOffset + parsedLimit) : missing;

  const itcModels = await fetchItcModels();
  const itcModelMap = new Map();
  if (Array.isArray(itcModels)) itcModels.forEach(m => itcModelMap.set(m.id, m));

  const sets = paged.map(item => {
    let officialPerformerNames = [];
    if (Array.isArray(item.models) && item.models.length > 0) {
      officialPerformerNames = item.models
        .map(cm => itcModelMap.get(cm.id)?.name)
        .filter(Boolean);
    }

    let parsedModels = [];
    let modelName = item.title || 'InTheCrack Performer';

    if (officialPerformerNames.length > 0) {
      parsedModels = officialPerformerNames.map((n, idx) => ({
        name: n,
        slug: slugify(n),
        is_primary: idx === 0
      }));
      const titleNames = db.parsePerformerNames ? db.parsePerformerNames(item.title || '') : [];
      if (titleNames.length !== officialPerformerNames.length || officialPerformerNames.length > 1) {
        modelName = officialPerformerNames.join(' & ');
      }
    } else {
      const individualNames = db.parsePerformerNames ? db.parsePerformerNames(modelName) : [modelName];
      parsedModels = individualNames.map((n, idx) => ({
        name: n,
        slug: slugify(n),
        is_primary: idx === 0
      }));
    }

    const title = item.title ? `#${item.id} ${item.title}` : `#${item.id} ${modelName}`;
    const modelSlug = slugify(modelName);
    const photoCount = item.picTotal || 0;
    const clipMinutes = item.clipMinutesTotal || 0;
    const clipTotal = item.clipTotal || 0;
    const exactSeconds = getCachedExactDurationSeconds(item.id);
    const hasExactDuration = exactSeconds !== null && exactSeconds > 0;
    const videoDuration = hasExactDuration ? Math.round(exactSeconds) : clipMinutes * 60;

    let type = 'photo';
    if (photoCount > 0 && clipTotal > 0) type = 'hybrid';
    else if (clipTotal > 0) type = 'video';

    const localMatch = localSetByNum.get(item.id);
    const hasLocalPhotos = localPhotoSetNumbers.has(item.id);
    const hasLocalVideo = localVideoSetNumbers.has(item.id);

    return {
      id: `itc-missing-${item.id}`,
      set_number: item.id,
      title,
      slug: `itc-missing-${item.id}`,
      model_name: modelName,
      model_slug: modelSlug,
      release_date: item.releaseDate || null,
      shoot_date: item.shootDate || null,
      shoot_location: item.shootLocation || null,
      region_id: item.regionId || null,
      photo_count: photoCount,
      video_duration: videoDuration,
      duration_is_exact: hasExactDuration,
      type,
      is_missing: true,
      has_local_photos: hasLocalPhotos,
      has_local_video: hasLocalVideo,
      local_set_id: localMatch ? localMatch.id : null,
      local_set_slug: localMatch ? localMatch.slug : null,
      is_lesbian: isMultiPerformerItem(item),
      in_vault: false,
      studio: 'InTheCrack',
      cover_image: `/api/itc/cover/${item.id}`,
      official_url: `https://inthecrack.com/collection/${item.id}`,
      models: parsedModels
    };
  });

  const localCount = type === 'video'
    ? localVideoSetNumbers.size
    : (type === 'photo' ? localPhotoSetNumbers.size : localSets.length);

  const missingTotal = type === 'video'
    ? catalog.filter(c => !localVideoSetNumbers.has(c.id)).length
    : (type === 'photo'
      ? catalog.filter(c => !localPhotoSetNumbers.has(c.id)).length
      : catalog.length - localSetNumbers.size);

  return {
    total,
    sets,
    hasMore: parsedLimit > 0 ? (parsedOffset + sets.length) < total : false,
    limit: parsedLimit,
    offset: parsedOffset,
    localSetsCount: localCount,
    catalogTotalReleases: catalog.length,
    missingTotalReleases: missingTotal
  };
}

/**
 * Retrieve unified official archive catalog (local vault archived sets + missing catalog releases)
 * merged and sorted seamlessly with full pagination support.
 */
async function getUnifiedSets(options = {}) {
  const {
    type = null,
    modelId = null,
    model = null,
    search = '',
    tag = null,
    tags = null,
    tagMode = 'and',
    lesbian = false,
    year = null,
    minYear = null,
    maxYear = null,
    minRating = null,
    maxRating = null,
    minAge = null,
    maxAge = null,
    cast = null,
    regionId = null,
    country = 'all',
    studio = 'all',
    resolution = null,
    sortBy = 'newest',
    limit = 36,
    offset = 0
  } = options;

  // 1. Fetch all local sets matching filters
  const localSets = db.getSets({
    type,
    modelId,
    tag,
    tags,
    tagMode,
    search,
    year,
    minYear,
    maxYear,
    country,
    studio,
    minRating,
    maxRating,
    minAge,
    maxAge,
    cast,
    regionId,
    resolution,
    limit: -1,
    offset: 0
  });

  localSets.forEach(s => {
    s.in_vault = true;
    s.is_missing = false;
  });

  // 2. Fetch all missing sets matching filters
  let resolvedModel = model;
  if (!resolvedModel && modelId) {
    const mRow = db.db.prepare('SELECT name FROM models WHERE id = ?').get(modelId);
    if (mRow) resolvedModel = mRow.name;
  }

  const missingResult = await getMissingSets({
    type,
    model: resolvedModel,
    search,
    tag,
    tags,
    tagMode,
    lesbian,
    year,
    minYear,
    maxYear,
    minRating,
    maxRating,
    minAge,
    maxAge,
    cast,
    regionId,
    country,
    resolution,
    sortBy,
    limit: 'all',
    offset: 0
  });

  let missingSets = missingResult.sets || [];
  if (studio && studio !== 'all' && studio.toLowerCase() !== 'inthecrack') {
    missingSets = [];
  }

  // 3. Deduplicate (if a set is already in localSets, e.g. for general/photo views, prevent duplicate cards)
  const localSetNumbersSet = new Set(localSets.map(s => s.set_number).filter(Boolean));
  const filteredMissingSets = missingSets.filter(ms => !localSetNumbersSet.has(ms.set_number));

  // Merge
  const merged = [...localSets, ...filteredMissingSets];

  // 4. Sort unified array
  merged.sort((a, b) => {
    if (sortBy === 'oldest') {
      const dateA = a.release_date || '';
      const dateB = b.release_date || '';
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      return (a.set_number || 0) - (b.set_number || 0);
    } else if (sortBy === 'setNumberAsc' || sortBy === 'set-asc') {
      return (a.set_number || 0) - (b.set_number || 0);
    } else if (sortBy === 'setNumberDesc' || sortBy === 'set-desc') {
      return (b.set_number || 0) - (a.set_number || 0);
    } else if (sortBy === 'title') {
      return (a.title || '').localeCompare(b.title || '');
    } else if (sortBy === 'user_rating' || sortBy === 'userRating') {
      const rA = (a.user_rating != null && a.user_rating > 0) ? a.user_rating : -1;
      const rB = (b.user_rating != null && b.user_rating > 0) ? b.user_rating : -1;
      if (rB !== rA) return rB - rA;
      return (b.rating || 0) - (a.rating || 0) || (b.release_date || '').localeCompare(a.release_date || '');
    } else if (sortBy === 'rating') {
      return (b.rating || 0) - (a.rating || 0) || (b.release_date || '').localeCompare(a.release_date || '');
    } else if (sortBy === 'views') {
      return (b.views || 0) - (a.views || 0) || (b.release_date || '').localeCompare(a.release_date || '');
    } else if (sortBy === 'photos') {
      return (b.photo_count || 0) - (a.photo_count || 0) || (b.release_date || '').localeCompare(a.release_date || '');
    } else if (sortBy === 'country' || sortBy === 'nationality') {
      const cA = (a.models && a.models[0] && a.models[0].country) || a.shoot_location || '';
      const cB = (b.models && b.models[0] && b.models[0].country) || b.shoot_location || '';
      if (cA !== cB) return cA.localeCompare(cB);
      return (b.release_date || '').localeCompare(a.release_date || '');
    } else {
      // Default: newest
      const dateA = a.release_date || '';
      const dateB = b.release_date || '';
      if (dateA !== dateB) return dateB.localeCompare(dateA);
      return (b.set_number || 0) - (a.set_number || 0);
    }
  });

  const total = merged.length;
  const parsedLimit = limit === 'all' || limit === -1 ? total : (parseInt(limit, 10) || 36);
  const parsedOffset = parseInt(offset, 10) || 0;
  const paged = parsedLimit > 0 ? merged.slice(parsedOffset, parsedOffset + parsedLimit) : merged;

  return {
    sets: paged,
    total,
    hasMore: parsedLimit > 0 ? (parsedOffset + paged.length) < total : false,
    limit: parsedLimit,
    offset: parsedOffset,
    localCount: localSets.length,
    missingCount: missingSets.length
  };
}

/**
 * Fetch all InTheCrack models catalog (678 official studio models)
 */
async function fetchItcModels(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && memoryModels) return memoryModels;

  if (!forceRefresh && fs.existsSync(CACHE_MODELS_FILE)) {
    try {
      const stats = fs.statSync(CACHE_MODELS_FILE);
      if (now - stats.mtimeMs < CACHE_TTL_MS) {
        const fileContent = JSON.parse(fs.readFileSync(CACHE_MODELS_FILE, 'utf8'));
        if (Array.isArray(fileContent) && fileContent.length > 0) {
          memoryModels = fileContent;
          return memoryModels;
        }
      }
    } catch (_) {}
  }

  try {
    console.log('[MetadataSync] Fetching official InTheCrack models from api.inthecrack.com/Model...');
    const buffer = await httpsGet('https://api.inthecrack.com/Model', 15000);
    const parsed = JSON.parse(buffer.toString('utf8'));
    if (Array.isArray(parsed) && parsed.length > 0) {
      memoryModels = parsed;
      try {
        writeFileAtomic(CACHE_MODELS_FILE, JSON.stringify(parsed, null, 2), { encoding: 'utf8' });
      } catch (_) {}
      console.log(`[MetadataSync] Successfully loaded ${parsed.length} official InTheCrack performers.`);
      return memoryModels;
    }
  } catch (err) {
    console.warn('[MetadataSync] Models live fetch failed:', err.message);
    if (fs.existsSync(CACHE_MODELS_FILE)) {
      try {
        memoryModels = JSON.parse(fs.readFileSync(CACHE_MODELS_FILE, 'utf8'));
        return memoryModels;
      } catch (_) {}
    }
  }

  return memoryModels || [];
}

/**
 * Fetch detailed ratings and rankings for a single model
 */
async function fetchItcModelDetail(modelId) {
  if (!modelId) return null;
  try {
    const buffer = await httpsGet(`https://api.inthecrack.com/Model/${modelId}`, 10000);
    return JSON.parse(buffer.toString('utf8'));
  } catch (_) {
    return null;
  }
}

/**
 * Synchronize local performers with authentic studio physical stats (height, weight, ethnicity, birthdate, ratings)
 */
async function syncPerformerBios(options = {}) {
  const {
    modelId = null,
    forceRefresh = false
  } = options;

  const itcModels = await fetchItcModels(forceRefresh);
  const itcModelMap = new Map();

  for (const m of itcModels) {
    if (m.name) {
      itcModelMap.set(m.name.trim().toLowerCase(), m);
      itcModelMap.set(slugify(m.name), m);
    }
  }

  let query = 'SELECT id, name, slug, country, birthdate, deathdate, height, weight, ethnicity, itc_model_id, itc_rating FROM models WHERE 1=1';
  const params = [];
  if (modelId) {
    query += ' AND (id = ? OR slug = ?)';
    params.push(modelId, modelId);
  }

  const localModels = db.db.prepare(query).all(...params);
  const updateStmt = db.db.prepare(`
    UPDATE models SET
      height = COALESCE(?, height),
      weight = COALESCE(?, weight),
      ethnicity = COALESCE(?, ethnicity),
      birthdate = CASE WHEN (birthdate IS NULL OR birthdate = '') THEN ? ELSE birthdate END,
      country = CASE WHEN (country IS NULL OR country = '' OR country = 'International') THEN ? ELSE country END,
      itc_model_id = COALESCE(?, itc_model_id),
      itc_rating = COALESCE(?, itc_rating)
    WHERE id = ?
  `);

  const results = {
    total: localModels.length,
    updatedCount: 0,
    alreadyCurrentCount: 0,
    unmatchedCount: 0,
    updated: []
  };

  for (const m of localModels) {
    const cleanName = (m.name || '').trim().toLowerCase();
    const cleanSlug = slugify(m.name || m.slug || '');
    const match = itcModelMap.get(cleanName) || itcModelMap.get(cleanSlug);

    if (!match) {
      results.unmatchedCount++;
      continue;
    }

    const height = match.height && match.height > 0 ? match.height : null;
    const weight = match.weight && match.weight > 0 ? match.weight : null;
    let ethnicity = null;
    if (typeof match.ethnicity === 'string' && match.ethnicity.toLowerCase() !== 'none') {
      ethnicity = match.ethnicity;
    } else if (match.ethnicity && typeof match.ethnicity.title === 'string' && match.ethnicity.title.toLowerCase() !== 'none') {
      ethnicity = match.ethnicity.title;
    }

    const birthdate = match.birthdate || null;
    let country = null;
    if (Array.isArray(match.countries) && match.countries.length > 0) {
      const cObj = match.countries[0];
      const rawCountryName = typeof cObj === 'string' ? cObj : (cObj.name || '');
      if (rawCountryName) {
        country = rawCountryName.split(' ')
          .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(' ');
      }
    }

    let itcRating = m.itc_rating || null;
    try {
      const detail = await fetchItcModelDetail(match.id);
      if (detail && Array.isArray(detail.ratings) && detail.ratings.length > 0) {
        const sum = detail.ratings.reduce((acc, r) => acc + (r.val || 0), 0);
        itcRating = Number((sum / detail.ratings.length).toFixed(2));
      }
    } catch (_) {}

    updateStmt.run(height, weight, ethnicity, birthdate, country, match.id, itcRating, m.id);
    results.updatedCount++;
    results.updated.push({
      id: m.id,
      name: m.name,
      height,
      weight,
      ethnicity,
      country,
      birthdate,
      itcRating
    });
  }

  if (typeof db.syncSetStudioRatings === 'function') {
    db.syncSetStudioRatings();
  }

  return results;
}

const _exactDurationCache = new Map();

function sumExactClipSeconds(detail) {
  if (!detail || !Array.isArray(detail.clips) || detail.clips.length === 0) return null;
  const total = detail.clips.reduce((sum, c) => sum + (Number(c.length) || 0), 0);
  return total > 0 ? Math.round(total) : null;
}

function getCachedExactDurationSeconds(setNumber) {
  const num = parseInt(setNumber, 10);
  if (!Number.isFinite(num) || num <= 0) return null;
  const cacheFile = path.join(CACHE_DETAILS_DIR, `${num}.json`);
  if (!fs.existsSync(cacheFile)) return null;
  try {
    const stat = fs.statSync(cacheFile);
    const hit = _exactDurationCache.get(num);
    if (hit && hit.mtimeMs === stat.mtimeMs) {
      return hit.seconds;
    }
    const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    const seconds = sumExactClipSeconds(parsed);
    _exactDurationCache.set(num, { mtimeMs: stat.mtimeMs, seconds });
    return seconds;
  } catch (_) {
    return null;
  }
}

async function resolveExactDurationsBatch(setNumbers = []) {
  const uniqueIds = Array.from(new Set(
    (Array.isArray(setNumbers) ? setNumbers : [])
      .map(v => parseInt(v, 10))
      .filter(n => Number.isFinite(n) && n > 0)
  )).slice(0, 24);

  const durations = {};
  const toFetch = [];

  for (const id of uniqueIds) {
    const cached = getCachedExactDurationSeconds(id);
    if (cached !== null && cached > 0) {
      durations[id] = cached;
    } else {
      toFetch.push(id);
    }
  }

  const concurrency = 3;
  let idx = 0;
  async function worker() {
    while (idx < toFetch.length) {
      const id = toFetch[idx++];
      try {
        const detail = await fetchCollectionDetail(id, false);
        const exact = sumExactClipSeconds(detail);
        if (exact !== null && exact > 0) {
          durations[id] = exact;
        }
      } catch (_) {}
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, toFetch.length) }, worker));

  return durations;
}

/**
 * Fetch detailed collection information including scenes, clips, and narrative
 */
async function fetchCollectionDetail(setNumber, forceRefresh = false) {
  if (!setNumber) return null;
  const num = parseInt(setNumber, 10);
  if (isNaN(num)) return null;

  const cacheFile = path.join(CACHE_DETAILS_DIR, `${num}.json`);
  if (!forceRefresh && fs.existsSync(cacheFile)) {
    try {
      const stat = fs.statSync(cacheFile);
      const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      if (cached && (cached.id === num || cached.title)) {
        _exactDurationCache.set(num, { mtimeMs: stat.mtimeMs, seconds: sumExactClipSeconds(cached) });
        return cached;
      }
    } catch (_) {}
  }

  try {
    const buffer = await httpsGet(`https://api.inthecrack.com/Collection/${num}`, 12000);
    const parsed = JSON.parse(buffer.toString('utf8'));
    if (parsed) {
      try {
        writeFileAtomic(cacheFile, JSON.stringify(parsed, null, 2), { encoding: 'utf8' });
        const stat = fs.statSync(cacheFile);
        _exactDurationCache.set(num, { mtimeMs: stat.mtimeMs, seconds: sumExactClipSeconds(parsed) });
      } catch (_) {}
      return parsed;
    }
  } catch (err) {
    if (fs.existsSync(cacheFile)) {
      try {
        const fallback = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        const stat = fs.statSync(cacheFile);
        _exactDurationCache.set(num, { mtimeMs: stat.mtimeMs, seconds: sumExactClipSeconds(fallback) });
        return fallback;
      } catch (_) {}
    }
  }

  return null;
}

/**
 * Synchronize local releases with authentic studio editorial synopses & scene breakdowns
 */
async function syncSetEditorialSynopses(options = {}) {
  const {
    setId = null,
    setNumber = null,
    forceRefresh = false,
    syncMetadataFiles = true
  } = options;

  let query = 'SELECT id, set_number, title, slug, description, scenes, region_id, folder_path FROM sets WHERE 1=1';
  const params = [];
  if (setId) {
    query += ' AND id = ?';
    params.push(setId);
  } else if (setNumber) {
    query += ' AND set_number = ?';
    params.push(parseInt(setNumber, 10));
  } else {
    query += ' AND set_number IS NOT NULL';
  }

  const sets = db.db.prepare(query).all(...params);
  const updateStmt = db.db.prepare(`
    UPDATE sets SET
      description = COALESCE(?, description),
      scenes = ?,
      region_id = COALESCE(?, region_id)
    WHERE id = ?
  `);

  const results = {
    total: sets.length,
    updatedCount: 0,
    alreadyCurrentCount: 0,
    failedCount: 0,
    updated: []
  };

  for (const set of sets) {
    const num = extractSetNumber(set) || set.set_number;
    if (!num) {
      results.alreadyCurrentCount++;
      continue;
    }

    try {
      const detail = await fetchCollectionDetail(num, forceRefresh);
      if (!detail) {
        results.failedCount++;
        continue;
      }

      const clips = Array.isArray(detail.clips) ? detail.clips : [];

      // Compute total clips per scene and 1-based index within scene
      const sceneClipCounts = {};
      clips.forEach(c => {
        const s = c.scene || 1;
        sceneClipCounts[s] = (sceneClipCounts[s] || 0) + 1;
      });

      const sceneClipIndices = {};
      const scenes = clips.map((clip, idx) => {
        const sceneNum = clip.scene || 1;
        sceneClipIndices[sceneNum] = (sceneClipIndices[sceneNum] || 0) + 1;
        const clipInScene = sceneClipIndices[sceneNum];
        const totalInScene = sceneClipCounts[sceneNum] || 1;

        let sceneLabel = `Scene ${sceneNum}`;
        if (totalInScene > 1 || clips.length > 1) {
          sceneLabel = `Scene ${sceneNum} Clip ${clipInScene}`;
        }

        const rawTitle = (clip.title || '').trim();
        const strippedTitle = rawTitle
          .replace(/^Scene\s+\d+(?:\s*(?:•|\.|)\s*(?:Clip|Part)\s*#?\d+)?\s*[-:•–—]?\s*/i, '')
          .replace(/^(?:Clip|Part|Chapter)\s*#?\d+\s*[-:•–—]?\s*/i, '')
          .trim();
        const cleanTitle = strippedTitle && !/^(?:scene|clip|part|chapter)\s*#?\d+(?:\s*(?:clip|part)\s*#?\d+)?$/i.test(strippedTitle)
          ? strippedTitle
          : '';
        const fullTitle = cleanTitle ? `${sceneLabel} ${cleanTitle}` : sceneLabel;

        return {
          scene: sceneNum,
          clip: clipInScene,
          clipNumber: clipInScene,
          clipIndex: idx + 1,
          totalInScene,
          sceneLabel,
          title: fullTitle,
          rawTitle: rawTitle || sceneLabel,
          length: clip.length || 0,
          description: clip.description || '',
          releaseDate: clip.releaseDate || null
        };
      });

      // Combine editorial narrative
      const clipDescs = clips.map(c => (c.description || '').trim()).filter(Boolean);
      let combinedSynopsis = detail.description ? detail.description.trim() : '';
      if (!combinedSynopsis && clipDescs.length > 0) {
        combinedSynopsis = clipDescs.join('\n\n');
      }

      const isCurrentGeneric = !set.description || 
        set.description.startsWith('Studio exclusive') || 
        set.description.startsWith('Studio release featuring');

      let newDesc = null;
      if (combinedSynopsis && (isCurrentGeneric || forceRefresh)) {
        newDesc = combinedSynopsis;
      }

      const scenesJson = scenes.length > 0 ? JSON.stringify(scenes) : null;
      const regionId = detail.regionId || null;

      updateStmt.run(newDesc, scenesJson, regionId, set.id);
      results.updatedCount++;
      results.updated.push({
        id: set.id,
        setNumber: num,
        title: set.title,
        scenesCount: scenes.length,
        hasSynopsis: Boolean(combinedSynopsis)
      });

      // Update local meta.json if present
      if (syncMetadataFiles && set.folder_path) {
        try {
          const metaPath = path.join(set.folder_path, 'meta.json');
          if (fs.existsSync(metaPath)) {
            const metaContent = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
            if (combinedSynopsis) metaContent.description = combinedSynopsis;
            if (scenes.length > 0) metaContent.scenes = scenes;
            if (regionId) metaContent.region_id = regionId;
            writeFileAtomic(metaPath, JSON.stringify(metaContent, null, 2), { encoding: 'utf8' });
          }
        } catch (_) {}
      }
    } catch (err) {
      results.failedCount++;
    }
  }

  return results;
}

/**
 * Fetch all 24 official InTheCrack filming regions
 */
async function fetchItcRegions(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && memoryRegions) return memoryRegions;

  if (!forceRefresh && fs.existsSync(CACHE_REGIONS_FILE)) {
    try {
      const stats = fs.statSync(CACHE_REGIONS_FILE);
      if (now - stats.mtimeMs < CACHE_TTL_MS) {
        const fileContent = JSON.parse(fs.readFileSync(CACHE_REGIONS_FILE, 'utf8'));
        if (Array.isArray(fileContent) && fileContent.length > 0) {
          memoryRegions = fileContent;
          return memoryRegions;
        }
      }
    } catch (_) {}
  }

  try {
    console.log('[MetadataSync] Fetching official InTheCrack regions from api.inthecrack.com/Region...');
    const buffer = await httpsGet('https://api.inthecrack.com/Region', 15000);
    const parsed = JSON.parse(buffer.toString('utf8'));
    if (Array.isArray(parsed) && parsed.length > 0) {
      memoryRegions = parsed;
      try {
        writeFileAtomic(CACHE_REGIONS_FILE, JSON.stringify(parsed, null, 2), { encoding: 'utf8' });
      } catch (_) {}
      return memoryRegions;
    }
  } catch (err) {
    if (fs.existsSync(CACHE_REGIONS_FILE)) {
      try {
        memoryRegions = JSON.parse(fs.readFileSync(CACHE_REGIONS_FILE, 'utf8'));
        return memoryRegions;
      } catch (_) {}
    }
  }

  return memoryRegions || [];
}

/**
 * Aggregate comprehensive destination data combining regions, catalog stats, and vault presence
 */
async function getRegionsData() {
  const regions = await fetchItcRegions();
  const catalog = await fetchCatalog();
  const localSets = db.db.prepare(`
    SELECT s.id, s.set_number, s.title, s.slug, s.cover_image, s.shoot_location, s.region_id, s.release_date,
           m.name as model_name, m.slug as model_slug
    FROM sets s
    JOIN models m ON s.model_id = m.id
  `).all();

  // Pre-calculate catalog counts per region
  const catalogCounts = {};
  for (const item of catalog) {
    if (item.regionId) {
      catalogCounts[item.regionId] = (catalogCounts[item.regionId] || 0) + 1;
    }
  }

  return regions.map(reg => {
    const regNameLower = reg.name.toLowerCase();
    const regKeyword = regNameLower.split(',')[0].trim();

    const matchingSets = localSets.filter(s => {
      if (s.region_id === reg.id) return true;
      if (s.shoot_location) {
        const locLower = s.shoot_location.toLowerCase();
        return locLower.includes(regNameLower) || locLower.includes(regKeyword);
      }
      return false;
    });

    const performers = [...new Set(matchingSets.map(s => s.model_name).filter(Boolean))];
    const coverImage = matchingSets.length > 0 ? matchingSets[0].cover_image : null;

    return {
      id: reg.id,
      name: reg.name,
      keyword: regKeyword,
      catalogCount: catalogCounts[reg.id] || 0,
      vaultCount: matchingSets.length,
      coverImage,
      performers,
      sampleSets: matchingSets.slice(0, 4).map(s => ({
        id: s.id,
        title: s.title,
        slug: s.slug,
        cover_image: s.cover_image,
        release_date: s.release_date
      }))
    };
  }).sort((a, b) => b.vaultCount - a.vaultCount || b.catalogCount - a.catalogCount);
}


function titleCaseCountry(str) {
  if (!str) return 'International';
  const special = {
    'UNITED STATES': 'United States',
    'CZECH REPUBLIC': 'Czech Republic',
    'RUSSIAN FEDERATION': 'Russia',
    'UNITED KINGDOM': 'United Kingdom',
    'FRENCH POLYNESIA': 'French Polynesia',
    'NEW ZEALAND': 'New Zealand',
    'FAROE ISLANDS': 'Faroe Islands',
    'SOUTH KOREA': 'South Korea'
  };
  if (special[str.toUpperCase()]) return special[str.toUpperCase()];
  return str.toLowerCase().replace(/(?:^|\s|-)\S/g, c => c.toUpperCase());
}

let unifiedModelsCache = null;
let unifiedModelsCacheTime = 0;

async function buildUnifiedModelsList() {
  const now = Date.now();
  if (unifiedModelsCache && (now - unifiedModelsCacheTime < 300000)) {
    return unifiedModelsCache;
  }

  const [itcModels, catalog] = await Promise.all([
    fetchItcModels(),
    fetchCatalog()
  ]);

  const modelMap = new Map();
  itcModels.forEach(m => {
    const cName = m.countries?.[0]?.name ? titleCaseCountry(m.countries[0].name) : 'International';
    modelMap.set(m.id, {
      id: 'itc-model-' + m.id,
      itc_model_id: m.id,
      name: m.name,
      slug: slugify(m.name),
      country: cName,
      birthdate: m.birthdate || null,
      deathdate: m.deathdate || null,
      height: m.height || null,
      weight: m.weight || null,
      ethnicity: m.ethnicity || null,
      bio: 'Official InTheCrack resident studio performer.',
      set_count: 0,
      total_photos: 0,
      total_video_duration: 0,
      total_views: 0,
      itc_rating: null,
      recent_sets: [],
      latest_set_number: null,
      is_missing: true,
      in_vault: false
    });
  });

  catalog.forEach(c => {
    if (Array.isArray(c.models)) {
      c.models.forEach(cm => {
        const entry = modelMap.get(cm.id);
        if (entry) {
          entry.set_count++;
          entry.total_photos += (c.picTotal || 0);
          const exactSec = getCachedExactDurationSeconds(c.id);
          entry.total_video_duration += (exactSec !== null && exactSec > 0 ? Math.round(exactSec) : (c.clipMinutesTotal || 0) * 60);
          if (!entry.latest_set_number) {
            entry.latest_set_number = c.id;
          }
          if (entry.recent_sets.length < 4) {
            entry.recent_sets.push({
              id: 'itc-missing-' + c.id,
              set_number: c.id,
              title: '#' + c.id + ' ' + (c.title || entry.name),
              slug: 'itc-missing-' + c.id,
              cover_image: '/api/itc/cover/' + c.id,
              type: 'hybrid',
              is_missing: true
            });
          }
        }
      });
    }
  });

  const list = Array.from(modelMap.values()).map(m => {
    const av = m.latest_set_number ? '/api/itc/cover/' + m.latest_set_number : '/assets/demo/avatars/default.webp';
    return {
      ...m,
      avatar_url: av,
      banner_url: av
    };
  });

  unifiedModelsCache = list;
  unifiedModelsCacheTime = now;
  return list;
}

async function getUnifiedModels(options = {}) {
  const {
    search = '',
    sortBy = 'sets',
    country = 'all',
    letter = 'all',
    limit,
    offset
  } = options;

  let list = [...await buildUnifiedModelsList()];

  if (search) {
    const q = search.toLowerCase().trim();
    const qSlug = slugify(q);

    const exactMatches = list.filter(m => {
      const nameLower = (m.name || '').toLowerCase().trim();
      const nameSlug = slugify(nameLower);
      if (nameLower === q || nameSlug === qSlug) return true;
      const words = nameLower.split(/[^a-z0-9]+/);
      if (q.includes(' ')) {
        const qWords = q.split(/[^a-z0-9]+/).filter(Boolean);
        return qWords.length > 0 && qWords.every(qw => words.some(w => w === qw));
      }
      return words.some(w => w === q);
    });

    if (exactMatches.length > 0) {
      list = exactMatches;
    } else {
      list = list.filter(m => {
        const nameLower = (m.name || '').toLowerCase().trim();
        const words = nameLower.split(/[^a-z0-9]+/);
        if (q.includes(' ')) {
          const qWords = q.split(/[^a-z0-9]+/).filter(Boolean);
          if (qWords.length > 0 && qWords.every(qw => words.some(w => w === qw || (qw.length >= 3 && w.startsWith(qw))))) {
            return true;
          }
        } else if (words.some(w => w === q || (q.length >= 3 && w.startsWith(q)))) {
          return true;
        }

        return (m.country || '').toLowerCase().includes(q) || (m.bio || '').toLowerCase().includes(q);
      });
    }
  }

  if (country && country !== 'all') {
    const cTarget = country.toLowerCase().trim();
    list = list.filter(m => (m.country || 'international').toLowerCase().trim() === cTarget);
  }

  if (letter && letter !== 'all') {
    const l = letter.toUpperCase();
    list = list.filter(m => (m.name || '')[0]?.toUpperCase() === l);
  }

  // Sort
  if (sortBy === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortBy === 'rating') {
    list.sort((a, b) => (b.itc_rating || 0) - (a.itc_rating || 0) || b.set_count - a.set_count);
  } else if (sortBy === 'country' || sortBy === 'nationality') {
    list.sort((a, b) => (a.country || '').localeCompare(b.country || '') || a.name.localeCompare(b.name));
  } else if (sortBy === 'age' || sortBy === 'youngest') {
    list.sort((a, b) => (b.birthdate || '').localeCompare(a.birthdate || '') || a.name.localeCompare(b.name));
  } else if (sortBy === 'age_desc' || sortBy === 'oldest') {
    list.sort((a, b) => (a.birthdate || '').localeCompare(b.birthdate || '') || a.name.localeCompare(b.name));
  } else if (sortBy === 'photos') {
    list.sort((a, b) => b.total_photos - a.total_photos || a.name.localeCompare(b.name));
  } else {
    // Default: 'sets' (most releases)
    list.sort((a, b) => b.set_count - a.set_count || a.name.localeCompare(b.name));
  }

  if (limit !== undefined && limit !== 'all') {
    const lim = parseInt(limit, 10);
    const off = offset ? parseInt(offset, 10) : 0;
    return list.slice(off, off + lim);
  }

  return list;
}

async function getUnifiedModelBySlug(slug) {
  if (!slug) return null;
  const list = await buildUnifiedModelsList();
  const s = String(slug).toLowerCase().trim();
  const found = list.find(m =>
    m.slug === s ||
    m.id === s ||
    String(m.itc_model_id) === s ||
    m.name.toLowerCase() === s
  );
  if (!found) return null;
  return {
    ...found,
    sets: []
  };
}

async function getUnifiedCountries() {
  const list = await buildUnifiedModelsList();
  const counts = {};
  list.forEach(m => {
    const c = m.country || 'International';
    counts[c] = (counts[c] || 0) + 1;
  });
  return Object.entries(counts)
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count);
}

module.exports = {
  fetchCatalog,
  getCatalogSync,
  getCatalogReleaseSync,
  getItcModelsSync,
  getCatalogPerformersSync,
  getCatalogYears,
  syncSetReleaseDates,
  syncOfficialCovers,
  fetchItcModels,
  fetchItcModelDetail,
  syncPerformerBios,
  fetchCollectionDetail,
  getCachedExactDurationSeconds,
  resolveExactDurationsBatch,
  syncSetEditorialSynopses,
  fetchItcRegions,
  getRegionsData,
  getStatus,
  extractSetNumber,
  getMissingSets,
  getUnifiedSets,
  getItcCover,
  getItcContactSheet,
  extractClipThumbStem,
  normalizeClipThumbExt,
  getItcClipThumb,
  getItcSampleStill,
  getItcVerticalSampleStill,
  parseImageBufferDimensions,
  getItcSampleList,
  getItcChapters,
  upgradeLibraryCoversTo1400w,
  runAutoSync,
  initAutoSyncScheduler,
  reconfigureAutoSync,
  slugify,
  getUnifiedModels,
  getUnifiedModelBySlug,
  getUnifiedCountries
};

