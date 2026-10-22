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

const CACHE_DIR = path.join(__dirname, '..', 'cache', 'upcoming');
const THUMBS_DIR = path.join(CACHE_DIR, 'thumbs');
const CACHE_FILE = path.join(CACHE_DIR, 'upcoming.json');

// Ensure directories exist
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}
if (!fs.existsSync(THUMBS_DIR)) {
  fs.mkdirSync(THUMBS_DIR, { recursive: true });
}

// Fallback seed data in case network is offline
const FALLBACK_RELEASES = [
  { id: 2084, title: 'Rebecca Volpetti', releaseDate: '2026-10-21' },
  { id: 2085, title: 'Penelope Snaps', releaseDate: '2026-10-26' },
  { id: 2086, title: 'Kimmy Kimm', releaseDate: '2026-10-31' },
  { id: 2087, title: 'Layla Scarlett', releaseDate: '2026-11-05' },
  { id: 2088, title: 'Helina Dream', releaseDate: '2026-11-10' },
  { id: 2089, title: 'Sona Bella', releaseDate: '2026-11-15' }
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
  const localFile = path.join(THUMBS_DIR, `${id}.jpg`);
  if (fs.existsSync(localFile) && fs.statSync(localFile).size > 1000) {
    return localFile;
  }
  const remoteUrl = `https://api.inthecrack.com/FileStore/images/coming_soon/${id}.jpg`;
  try {
    const buffer = await httpsGet(remoteUrl, 8000);
    fs.writeFileSync(localFile, buffer);
    return localFile;
  } catch (err) {
    return fs.existsSync(localFile) ? localFile : null;
  }
}

/**
 * Calculate countdown and days remaining
 */
function calculateCountdown(releaseDateStr) {
  if (!releaseDateStr) return { days: null, countdownText: 'Coming Soon', isToday: false, isPast: false };

  const parts = releaseDateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  let target;
  if (parts) {
    target = new Date(parseInt(parts[1], 10), parseInt(parts[2], 10) - 1, parseInt(parts[3], 10));
  } else {
    target = new Date(releaseDateStr);
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return { days: 0, countdownText: 'Releasing Today', isToday: true, isPast: false };
  } else if (diffDays === 1) {
    return { days: 1, countdownText: 'Tomorrow', isToday: false, isPast: false };
  } else if (diffDays > 1) {
    return { days: diffDays, countdownText: `In ${diffDays} days`, isToday: false, isPast: false };
  } else {
    return { days: diffDays, countdownText: 'Released', isToday: false, isPast: true };
  }
}

/**
 * Enrich raw coming soon release with local database performer information
 */
function enrichRelease(item) {
  const countdown = calculateCountdown(item.releaseDate);
  const cleanTitle = (item.title || '').trim();

  let localModel = null;
  try {
    const candidates = db.getAllModels({ search: cleanTitle });
    if (candidates && candidates.length > 0) {
      const norm = cleanTitle.toLowerCase();
      localModel = candidates.find(c =>
        c.name.toLowerCase() === norm ||
        c.slug.toLowerCase() === norm.replace(/\s+/g, '-') ||
        (c.aliases && c.aliases.toLowerCase().includes(norm))
      ) || candidates[0];
    }
  } catch (err) {
    // Non-fatal if DB query fails
  }

  return {
    id: item.id,
    set_number: item.id,
    title: cleanTitle,
    releaseDate: item.releaseDate,
    imageUrl: `/api/upcoming/image/${item.id}`,
    remoteImageUrl: `https://api.inthecrack.com/FileStore/images/coming_soon/${item.id}.jpg`,
    daysRemaining: countdown.days,
    countdownText: countdown.countdownText,
    isToday: countdown.isToday,
    isPast: countdown.isPast,
    in_archive: !!localModel,
    model_name: localModel ? localModel.name : cleanTitle,
    model_slug: localModel ? localModel.slug : null,
    model_sets: localModel ? (localModel.set_count || 0) : 0,
    model_country: localModel ? localModel.country_name : null,
    model_country_flag: localModel ? localModel.country_flag : null
  };
}

/**
 * Fetch upcoming releases from InTheCrack or cache, applying limit, filters, and refresh config
 */
async function getUpcomingReleases(forceRefresh = false, overrides = {}) {
  const fullConfig = configManager.getConfig();
  const upConfig = {
    ...fullConfig.upcoming,
    ...overrides
  };

  const limit = overrides.limit !== undefined ? parseInt(overrides.limit, 10) : (upConfig.limit !== undefined ? parseInt(upConfig.limit, 10) : 12);
  const vaultOnly = overrides.showOnlyVaultPerformers !== undefined ? Boolean(overrides.showOnlyVaultPerformers) : Boolean(upConfig.showOnlyVaultPerformers);
  const autoRefreshHours = overrides.autoRefreshHours !== undefined ? parseFloat(overrides.autoRefreshHours) : parseFloat(upConfig.autoRefreshHours || 1);
  const cacheTtlMs = Math.max(0.1, autoRefreshHours) * 3600 * 1000;

  const now = Date.now();
  if (!forceRefresh && memoryCache && (now - lastFetchTime < cacheTtlMs)) {
    let enriched = memoryCache.raw.map(enrichRelease);
    if (vaultOnly) {
      enriched = enriched.filter(r => r.in_archive);
    }
    const sliced = limit > 0 ? enriched.slice(0, limit) : enriched;
    return {
      releases: sliced,
      totalScraped: memoryCache.raw.length,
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
      if (fileAge < cacheTtlMs && Array.isArray(fileContent.releases)) {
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
      const buffer = await httpsGet('https://api.inthecrack.com/Home/coming_soon', 5000);
      const parsed = JSON.parse(buffer.toString('utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        rawData = parsed;
        lastFetchTime = now;
        source = 'live';

        fs.writeFileSync(CACHE_FILE, JSON.stringify({
          timestamp: now,
          releases: rawData
        }, null, 2), 'utf8');

        // Background pre-cache images
        Promise.all(rawData.map(r => cacheTeaserImage(r.id))).catch(() => {});
      }
    } catch (err) {
      console.warn('[Upcoming] Failed to fetch live InTheCrack releases:', err.message);
      if (fs.existsSync(CACHE_FILE)) {
        try {
          const fileContent = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
          rawData = fileContent.releases;
          source = 'disk_fallback';
        } catch (e) {}
      }
      if (!rawData || rawData.length === 0) {
        rawData = FALLBACK_RELEASES;
        source = 'seed_fallback';
      }
    }
  }

  memoryCache = {
    raw: rawData,
    timestamp: lastFetchTime || now
  };

  let enriched = rawData.map(enrichRelease);
  if (vaultOnly) {
    enriched = enriched.filter(r => r.in_archive);
  }
  const sliced = limit > 0 ? enriched.slice(0, limit) : enriched;

  return {
    releases: sliced,
    totalScraped: rawData.length,
    config: upConfig,
    lastUpdated: new Date(memoryCache.timestamp).toISOString(),
    source
  };
}

/**
 * Get image buffer or file path for a specific upcoming release
 */
async function getUpcomingImage(id) {
  const localFile = path.join(THUMBS_DIR, `${id}.jpg`);
  if (fs.existsSync(localFile) && fs.statSync(localFile).size > 1000) {
    return fs.readFileSync(localFile);
  }

  // Download on demand
  try {
    const remoteUrl = `https://api.inthecrack.com/FileStore/images/coming_soon/${id}.jpg`;
    const buffer = await httpsGet(remoteUrl, 6000);
    fs.writeFileSync(localFile, buffer);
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
