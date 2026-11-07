/**
 * WeLiveTogether (Reality Kings) Official API & Asset Provider
 * Direct zero-key connection via auto-negotiated instance_token JWT cookie.
 * Multi-batch crawling of all official releases across We Live Together loft history.
 */

const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');

const CACHE_DIR = path.join(__dirname, '..', '..', 'cache', 'metadata');
const RELEASES_CACHE = path.join(CACHE_DIR, 'wlt_releases.json');
const COVERS_DIR = path.join(__dirname, '..', '..', 'cache', 'thumbs', 'gap_covers');

if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
if (!fs.existsSync(COVERS_DIR)) fs.mkdirSync(COVERS_DIR, { recursive: true });

let cachedToken = null;
let tokenExpiresAt = 0;

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function httpsGet(url, options = {}) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      ...options,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        ...(options.headers || {})
      },
      timeout: options.timeout || 15000
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(httpsGet(res.headers.location, options));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject).on('timeout', () => reject(new Error('Request timed out')));
  });
}

async function getWltInstanceToken(force = false) {
  const now = Date.now();
  if (!force && cachedToken && now < tokenExpiresAt) {
    return cachedToken;
  }

  try {
    const res = await httpsGet('https://www.welivetogether.com');
    const cookies = res.headers['set-cookie'] || [];
    const tokenCookie = cookies.find(c => c.startsWith('instance_token='));
    if (tokenCookie) {
      cachedToken = tokenCookie.split(';')[0].split('=')[1];
      tokenExpiresAt = now + (23 * 3600 * 1000); // 23h
      return cachedToken;
    }
  } catch (err) {
    console.warn('[WltProvider] Failed to negotiate instance_token:', err.message);
  }
  return cachedToken;
}

function getCachedCatalog() {
  if (fs.existsSync(RELEASES_CACHE)) {
    try {
      const data = JSON.parse(fs.readFileSync(RELEASES_CACHE, 'utf8'));
      if (Array.isArray(data) && data.length > 0) return data;
    } catch (_) {}
  }
  return [];
}

async function fetchReleases(options = {}, force = false) {
  const maxReleases = options.maxReleases || 1000;
  if (!force) {
    const cached = getCachedCatalog();
    if (cached.length >= 100) return cached;
  }

  const token = await getWltInstanceToken(force);
  if (!token) {
    console.warn('[WltProvider] No instance token available, falling back to cache');
    return getCachedCatalog();
  }

  try {
    console.log('[WltProvider] Starting multi-batch catalog crawl from site-api.project1service.com...');
    const firstUrl = 'https://site-api.project1service.com/v2/releases?limit=100&offset=0';
    const firstRes = await httpsGet(firstUrl, {
      headers: {
        'Instance': token,
        'Origin': 'https://www.welivetogether.com',
        'Referer': 'https://www.welivetogether.com/'
      }
    });

    if (firstRes.statusCode !== 200) {
      console.warn(`[WltProvider] Initial fetch failed with status ${firstRes.statusCode}`);
      return getCachedCatalog();
    }

    const firstJson = JSON.parse(firstRes.body.toString('utf8'));
    const total = Math.min(firstJson.meta?.total || 658, maxReleases);
    console.log(`[WltProvider] Project1Service reports ${total} total official WeLiveTogether releases`);

    const allReleases = [...(firstJson.result || [])];
    const offsets = [];
    for (let o = 100; o < total; o += 100) {
      offsets.push(o);
    }

    // Parallel chunked requests
    const CHUNK_SIZE = 4;
    for (let i = 0; i < offsets.length; i += CHUNK_SIZE) {
      const chunk = offsets.slice(i, i + CHUNK_SIZE);
      const chunkResults = await Promise.all(chunk.map(async offset => {
        try {
          const url = `https://site-api.project1service.com/v2/releases?limit=100&offset=${offset}`;
          const res = await httpsGet(url, {
            headers: {
              'Instance': token,
              'Origin': 'https://www.welivetogether.com',
              'Referer': 'https://www.welivetogether.com/'
            }
          });
          if (res.statusCode === 200) {
            const j = JSON.parse(res.body.toString('utf8'));
            return j.result || [];
          }
        } catch (e) {
          console.warn(`[WltProvider] Chunk offset ${offset} failed:`, e.message);
        }
        return [];
      }));

      for (const batch of chunkResults) {
        allReleases.push(...batch);
      }
    }

    const deduplicated = new Map();
    for (const r of allReleases) {
      if (r && r.id) deduplicated.set(r.id, r);
    }

    const finalList = Array.from(deduplicated.values());
    console.log(`[WltProvider] Successfully crawled ${finalList.length} unique official WeLiveTogether releases`);
    fs.writeFileSync(RELEASES_CACHE, JSON.stringify(finalList, null, 2), 'utf8');
    return finalList;
  } catch (err) {
    console.error('[WltProvider] Fetch releases error:', err.message);
    return getCachedCatalog();
  }
}

function inferRoomLocation(title = '', desc = '', tags = []) {
  const text = `${title} ${desc} ${(tags || []).join(' ')}`.toLowerCase();
  if (/pool|sun lounger|sunbed|patio|swimming|tanning|bikini/i.test(text)) {
    return 'Pool Deck & Sun Loungers';
  }
  if (/kitchen|breakfast|counter|coffee|snack|fridge|cooking/i.test(text)) {
    return 'Kitchen Counter & Breakfast Bar';
  }
  if (/bed|bedroom|sheets|pillows|mattress|sleeping|wake up/i.test(text)) {
    return 'Master Suite & Bed';
  }
  if (/bath|shower|tub|jacuzzi|spa|soap|towel|mirror/i.test(text)) {
    return 'Spa Bathroom & Jacuzzi';
  }
  if (/balcony|terrace|skyline|city view|sunlit balcony/i.test(text)) {
    return 'Sunlit Balcony & Terrace';
  }
  if (/couch|sofa|living room|carpet|rug|tv|coffee table/i.test(text)) {
    return 'Living Room Couch';
  }
  return 'Loft Living Room';
}

function inferEra(releaseDate = '') {
  const year = parseInt((releaseDate || '').slice(0, 4), 10);
  if (!year || year < 2013) return 'Classic Era (2010–2013)';
  if (year >= 2013 && year <= 2016) return 'Golden Loft Era (2013–2016)';
  if (year >= 2017 && year <= 2020) return 'Modern 1080p Era (2016–2020)';
  return 'Contemporary Era';
}

function normalizeOfficialRelease(rel) {
  const actors = Array.isArray(rel.actors) ? rel.actors : [];
  const roommateList = actors.map((a, idx) => ({
    id: slugify(a.name),
    name: a.name,
    slug: slugify(a.name),
    is_primary: idx === 0,
    avatar_url: a.images?.avatar?.[0]?.url || null
  }));

  const title = rel.title || 'Loft Encounter';
  const desc = rel.description || rel.synopsis || 'Official We Live Together reality loft encounter.';
  const releaseDate = (rel.dateReleased || '').slice(0, 10);
  const room = inferRoomLocation(title, desc, (rel.tags || []).map(t => t.name || t));
  const era = inferEra(releaseDate);

  // Extract cover image
  const posterObj = rel.images?.card_main_rect || rel.images?.poster || {};
  let coverUrl = null;
  if (posterObj['0']) {
    coverUrl = posterObj['0'].xl?.url || posterObj['0'].lg?.url || posterObj['0'].md?.url || posterObj['0'].sm?.url;
  }
  if (!coverUrl && rel.images?.poster?.[0]?.url) {
    coverUrl = rel.images.poster[0].url;
  }

  // Extract scrub preview frames
  const scrubUrls = [];
  if (rel.images?.poster) {
    for (let f = 0; f <= 5; f++) {
      const frame = rel.images.poster[String(f)];
      if (frame) {
        const u = frame.lg?.url || frame.md?.url || frame.sm?.url || frame.xs?.url;
        if (u) scrubUrls.push(u);
      }
    }
  }

  return {
    id: `wlt-gap-${rel.id}`,
    release_id: rel.id,
    title,
    slug: rel.slug || slugify(title),
    release_date: releaseDate,
    duration: rel.duration || 1800,
    resolution: '1080p Full HD',
    description: desc,
    room_location: room,
    era,
    rating: 9.5,
    views: 0,
    in_vault: false,
    is_gap: true,
    is_missing: true,
    cover_image: `/api/gap/cover/${rel.id}`,
    cover_url: coverUrl,
    scrub_images: scrubUrls,
    roommates: roommateList,
    tags: (rel.tags || []).map(t => (typeof t === 'string' ? t : (t.name || t.slug))).filter(Boolean)
  };
}

function analyzeGaps(db) {
  const database = db.db || db;
  const official = getCachedCatalog();

  const localRows = database.prepare(`
    SELECT s.id, s.title, s.slug, s.release_date
    FROM scenes s
  `).all();

  const localDates = new Set(localRows.map(r => (r.release_date || '').slice(0, 10)).filter(Boolean));
  const localTitles = new Set(localRows.map(r => slugify(r.title)).filter(Boolean));
  const localSlugs = new Set(localRows.map(r => slugify(r.slug)).filter(Boolean));

  const collected = [];
  const missing = [];

  for (const rel of official) {
    const relDate = (rel.dateReleased || '').slice(0, 10);
    const relSlug = slugify(rel.title || '');

    const isMatch = (relDate && localDates.has(relDate)) ||
                    (relSlug && (localTitles.has(relSlug) || localSlugs.has(relSlug)));

    if (isMatch) {
      collected.push({ ...rel, is_gap: false });
    } else {
      missing.push(normalizeOfficialRelease(rel));
    }
  }

  const total = official.length;
  const vaultCount = localRows.length;
  const missingCount = missing.length;
  const completionPct = total > 0 ? Math.round((collected.length / total) * 100) : 100;

  return {
    total,
    vaultCount,
    missingCount,
    completionPct,
    collectedCount: collected.length,
    missingScenes: missing
  };
}

module.exports = {
  getWltInstanceToken,
  fetchReleases,
  analyzeGaps,
  getCachedCatalog,
  normalizeOfficialRelease,
  COVERS_DIR
};
