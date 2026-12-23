/**
 * Upcoming Releases Manager
 * Fetches and caches scheduled releases from InTheCrack (api.inthecrack.com/Home/coming_soon),
 * enriches entries with local archive performer data, and manages teaser thumbnail caches.
 */

const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');
const configManager = require('./config');
const { writeFileAtomic } = require('./atomic_fs');

const CACHE_DIR = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'upcoming');
const THUMBS_DIR = path.join(CACHE_DIR, 'thumbs');
const CACHE_FILE = path.join(CACHE_DIR, 'upcoming.json');

// Ensure directories exist
function ensureUpcomingDirs() {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
    if (!fs.existsSync(THUMBS_DIR)) {
      fs.mkdirSync(THUMBS_DIR, { recursive: true });
    }
  } catch (e) {}
}
ensureUpcomingDirs();

// Fallback seed data in case network is offline
const FALLBACK_RELEASES = [
  { id: 2085, title: 'Penelope Snaps', releaseDate: '2026-10-26' },
  { id: 2086, title: 'Kimmy Kimm', releaseDate: '2026-10-31' },
  { id: 2087, title: 'Layla Scarlett', releaseDate: '2026-11-05' },
  { id: 2088, title: 'Helina Dream', releaseDate: '2026-11-10' },
  { id: 2089, title: 'Sona Bella', releaseDate: '2026-11-15' },
  { id: 2090, title: 'Ara Mix', releaseDate: '2026-11-20' }
];

let memoryCache = null;
let lastFetchTime = 0;

/**
 * Perform HTTPS GET request with User-Agent and timeout
 */
function httpsGet(url, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': '*/*'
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
 * Pre-cache teaser image from InTheCrack CDN
 */
async function cacheTeaserImage(id) {
  ensureUpcomingDirs();
  const localFile = path.join(THUMBS_DIR, `${id}.jpg`);
  if (fs.existsSync(localFile) && fs.statSync(localFile).size > 1000) {
    return localFile;
  }
  const remoteUrl = `https://api.inthecrack.com/FileStore/images/coming_soon/${id}.jpg`;
  try {
    const buffer = await httpsGet(remoteUrl, 8000);
    if (buffer && buffer.length > 1000) {
      writeFileAtomic(localFile, buffer);
      return localFile;
    }
    return null;
  } catch (err) {
    return fs.existsSync(localFile) ? localFile : null;
  }
}

/**
 * Calculate countdown and target timestamp by pairing the scraped releaseDate (YYYY-MM-DD)
 * with the studio drop hour (default 00:00:00 UTC / midnight studio time, or configurable dropHourUtc)
 */
function calculateCountdown(releaseDateStr, upConfig = {}) {
  if (!releaseDateStr) {
    return {
      days: null,
      countdownText: 'Coming Soon',
      isToday: false,
      isPast: false,
      targetTimestamp: null,
      targetIso: null,
      dropHourUtc: 0,
      dropTimezoneMode: 'utc'
    };
  }

  const rawHour = upConfig && upConfig.dropHourUtc !== undefined ? parseInt(upConfig.dropHourUtc, 10) : 0;
  const dropHourUtc = !isNaN(rawHour) && rawHour >= 0 && rawHour <= 23 ? rawHour : 0;
  const dropTimezoneMode = (upConfig && upConfig.dropTimezoneMode === 'local') ? 'local' : 'utc';
  const paddedHour = String(dropHourUtc).padStart(2, '0');

  const parts = String(releaseDateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  let targetTimestamp = null;
  let targetIso = null;
  let target;
  if (parts) {
    const yr = parseInt(parts[1], 10);
    const mo = parseInt(parts[2], 10) - 1;
    const dy = parseInt(parts[3], 10);
    if (dropTimezoneMode === 'local') {
      const localTarget = new Date(yr, mo, dy, dropHourUtc, 0, 0, 0);
      targetTimestamp = localTarget.getTime();
      targetIso = localTarget.toISOString();
    } else {
      targetIso = `${parts[1]}-${parts[2]}-${parts[3]}T${paddedHour}:00:00Z`;
      targetTimestamp = Date.parse(targetIso);
    }
    target = new Date(yr, mo, dy);
  } else {
    target = new Date(releaseDateStr);
    targetTimestamp = isNaN(target.getTime()) ? null : target.getTime();
    targetIso = targetTimestamp ? new Date(targetTimestamp).toISOString() : null;
  }

  if (isNaN(target.getTime())) {
    return {
      days: null,
      countdownText: 'Coming Soon',
      isToday: false,
      isPast: false,
      targetTimestamp: null,
      targetIso: null,
      dropHourUtc,
      dropTimezoneMode
    };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffCalendarMs = target.getTime() - today.getTime();
  const diffDays = Math.round(diffCalendarMs / (1000 * 60 * 60 * 24));
  const remainingMs = targetTimestamp ? (targetTimestamp - Date.now()) : diffCalendarMs;

  if (diffDays === 0 || (remainingMs <= 0 && remainingMs > -86400000)) {
    return {
      days: 0,
      countdownText: remainingMs <= 0 ? 'Releasing Now' : 'Releasing Today',
      isToday: true,
      isPast: false,
      targetTimestamp,
      targetIso,
      dropHourUtc,
      dropTimezoneMode
    };
  } else if (diffDays === 1) {
    return {
      days: 1,
      countdownText: 'Tomorrow',
      isToday: false,
      isPast: false,
      targetTimestamp,
      targetIso,
      dropHourUtc,
      dropTimezoneMode
    };
  } else if (diffDays > 1) {
    return {
      days: diffDays,
      countdownText: `In ${diffDays} days`,
      isToday: false,
      isPast: false,
      targetTimestamp,
      targetIso,
      dropHourUtc,
      dropTimezoneMode
    };
  } else if (diffDays === -1) {
    return {
      days: diffDays,
      countdownText: 'Released Yesterday',
      isToday: false,
      isPast: true,
      targetTimestamp,
      targetIso,
      dropHourUtc,
      dropTimezoneMode
    };
  } else {
    return {
      days: diffDays,
      countdownText: 'Recently Released',
      isToday: false,
      isPast: true,
      targetTimestamp,
      targetIso,
      dropHourUtc,
      dropTimezoneMode
    };
  }
}

/**
 * Match a single performer name against the local SQLite models table
 */
function findLocalPerformer(performerName, allModelsCache) {
  if (!performerName) return null;
  const norm = performerName.trim().toLowerCase();
  const slugNorm = norm.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  if (!norm) return null;

  const list = Array.isArray(allModelsCache) ? allModelsCache : [];
  return list.find(c => {
    const cName = (c.name || '').trim().toLowerCase();
    const cSlug = (c.slug || '').trim().toLowerCase();
    if (cName === norm || cSlug === slugNorm) return true;
    if (c.aliases) {
      const aliasList = String(c.aliases)
        .split(',')
        .map(a => a.trim().toLowerCase())
        .filter(Boolean);
      if (aliasList.includes(norm)) return true;
    }
    return false;
  }) || null;
}

/**
 * Enrich raw coming soon release with local database performer information
 */
function enrichRelease(item, allModelsCache = null, upConfig = {}) {
  if (!item || typeof item !== 'object') {
    item = { id: 0, title: 'Upcoming Release', releaseDate: null };
  }
  const countdown = calculateCountdown(item.releaseDate, upConfig);
  const cleanTitle = (item.title || '').replace(/^#\d+\s*/, '').trim();

  let modelsList = allModelsCache;
  if (!modelsList) {
    try {
      modelsList = db.getAllModels();
    } catch (e) {
      modelsList = [];
    }
  }

  const performerNames = typeof db.parsePerformerNames === 'function'
    ? db.parsePerformerNames(cleanTitle)
    : [cleanTitle];

  const matchedModels = [];
  for (const name of performerNames) {
    const found = findLocalPerformer(name, modelsList);
    if (found && !matchedModels.some(m => m.id === found.id)) {
      matchedModels.push({
        id: found.id,
        name: found.name,
        slug: found.slug,
        set_count: found.set_count || 0,
        country: found.country && found.country !== 'International' ? found.country : null,
        avatar_url: found.avatar_url || null,
        itc_rating: found.itc_rating || null
      });
    }
  }

  const localModel = matchedModels[0] || null;
  const totalModelSets = matchedModels.reduce((sum, m) => sum + (m.set_count || 0), 0);

  let existingSet = null;
  try {
    if (item.id && db.db) {
      existingSet = db.db.prepare('SELECT id, slug, title FROM sets WHERE set_number = ? LIMIT 1').get(Number(item.id));
    }
  } catch (e) {}

  return {
    id: item.id || 0,
    set_number: item.id || 0,
    title: cleanTitle || `Release #${item.id || 0}`,
    releaseDate: item.releaseDate || null,
    targetTimestamp: countdown.targetTimestamp,
    targetIso: countdown.targetIso,
    dropHourUtc: countdown.dropHourUtc,
    dropTimezoneMode: countdown.dropTimezoneMode,
    imageUrl: `/api/upcoming/image/${item.id || 0}`,
    remoteImageUrl: `https://api.inthecrack.com/FileStore/images/coming_soon/${item.id || 0}.jpg`,
    daysRemaining: countdown.days,
    countdownText: countdown.countdownText,
    isToday: countdown.isToday,
    isPast: countdown.isPast,
    in_archive: matchedModels.length > 0,
    set_in_vault: Boolean(existingSet),
    set_slug: existingSet ? existingSet.slug : null,
    model_name: localModel ? localModel.name : cleanTitle,
    model_slug: localModel ? localModel.slug : null,
    model_sets: localModel ? totalModelSets : 0,
    model_country: localModel ? localModel.country : null,
    model_avatar: localModel ? localModel.avatar_url : null,
    model_rating: localModel ? localModel.itc_rating : null,
    models: matchedModels
  };
}

/**
 * Fetch upcoming releases from InTheCrack or cache, applying limit, filters, and refresh config
 */
async function getUpcomingReleases(forceRefresh = false, overrides = {}) {
  const fullConfig = configManager.getConfig();
  const upConfig = {
    ...fullConfig.upcoming,
    ...Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined))
  };

  const limit = overrides.limit !== undefined ? parseInt(overrides.limit, 10) : (upConfig.limit !== undefined ? parseInt(upConfig.limit, 10) : 12);
  const vaultOnly = overrides.showOnlyVaultPerformers !== undefined ? Boolean(overrides.showOnlyVaultPerformers) : Boolean(upConfig.showOnlyVaultPerformers);
  const autoRefreshHours = overrides.autoRefreshHours !== undefined ? parseFloat(overrides.autoRefreshHours) : parseFloat(upConfig.autoRefreshHours || 1);
  const cacheTtlMs = Math.max(0.1, autoRefreshHours) * 3600 * 1000;

  let allModelsCache = [];
  try {
    allModelsCache = db.getAllModels();
  } catch (e) {
    allModelsCache = [];
  }

  const now = Date.now();
  if (!forceRefresh && memoryCache && (now - lastFetchTime < cacheTtlMs)) {
    const allEnriched = memoryCache.raw.map(item => enrichRelease(item, allModelsCache, upConfig));
    const vaultMatchCount = allEnriched.filter(r => r.in_archive).length;
    const filtered = vaultOnly ? allEnriched.filter(r => r.in_archive) : allEnriched;
    const sliced = limit > 0 ? filtered.slice(0, limit) : filtered;
    return {
      releases: sliced,
      totalScraped: memoryCache.raw.length,
      vaultMatchCount,
      config: upConfig,
      lastUpdated: new Date(lastFetchTime).toISOString(),
      source: 'memory'
    };
  }

  let rawData = null;
  let source = 'live';

  if (!forceRefresh && fs.existsSync(CACHE_FILE)) {
    try {
      const fileContent = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      const fileAge = now - (fileContent.timestamp || 0);
      if (fileAge < cacheTtlMs && Array.isArray(fileContent.releases) && fileContent.releases.length > 0) {
        rawData = fileContent.releases;
        lastFetchTime = fileContent.timestamp;
        source = 'disk_cache';
      }
    } catch (e) {
      // Parse error, proceed to fetch live
    }
  }

  if (!rawData || forceRefresh) {
    try {
      const buffer = await httpsGet('https://api.inthecrack.com/Home/coming_soon', 6000);
      const parsed = JSON.parse(buffer.toString('utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        rawData = parsed;
        lastFetchTime = now;
        source = 'live';

        ensureUpcomingDirs();
        try {
          writeFileAtomic(CACHE_FILE, JSON.stringify({
            timestamp: now,
            releases: rawData
          }, null, 2), { encoding: 'utf8' });
        } catch (writeErr) {
          console.warn('[Upcoming] Failed to write upcoming.json cache file:', writeErr.message);
        }

        // Background pre-cache images
        Promise.all(rawData.map(r => cacheTeaserImage(r.id))).catch(() => {});
      }
    } catch (err) {
      console.warn('[Upcoming] Failed to fetch live InTheCrack releases:', err.message);
      if (fs.existsSync(CACHE_FILE)) {
        try {
          const fileContent = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
          if (Array.isArray(fileContent.releases) && fileContent.releases.length > 0) {
            rawData = fileContent.releases;
            source = 'disk_fallback';
          }
        } catch (e) {}
      }
    }
  }

  if (!Array.isArray(rawData) || rawData.length === 0) {
    rawData = FALLBACK_RELEASES;
    source = 'seed_fallback';
  }

  memoryCache = {
    raw: rawData,
    timestamp: lastFetchTime || now
  };

  const allEnriched = rawData.map(item => enrichRelease(item, allModelsCache, upConfig));
  const vaultMatchCount = allEnriched.filter(r => r.in_archive).length;
  const filtered = vaultOnly ? allEnriched.filter(r => r.in_archive) : allEnriched;
  const sliced = limit > 0 ? filtered.slice(0, limit) : filtered;

  return {
    releases: sliced,
    totalScraped: rawData.length,
    vaultMatchCount,
    config: upConfig,
    lastUpdated: new Date(memoryCache.timestamp).toISOString(),
    source
  };
}

/**
 * Get image buffer or file path for a specific upcoming release
 */
async function getUpcomingImage(id) {
  ensureUpcomingDirs();
  const localFile = path.join(THUMBS_DIR, `${id}.jpg`);
  if (fs.existsSync(localFile) && fs.statSync(localFile).size > 1000) {
    return fs.readFileSync(localFile);
  }

  // Download on demand
  try {
    const remoteUrl = `https://api.inthecrack.com/FileStore/images/coming_soon/${id}.jpg`;
    const buffer = await httpsGet(remoteUrl, 6000);
    writeFileAtomic(localFile, buffer);
    return buffer;
  } catch (err) {
    // If download fails and local file exists, return it
    if (fs.existsSync(localFile)) {
      return fs.readFileSync(localFile);
    }
    return null;
  }
}

module.exports = {
  getUpcomingReleases,
  getUpcomingImage,
  cacheTeaserImage
};
