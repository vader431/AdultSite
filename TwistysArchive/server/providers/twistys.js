/**
 * Twistys Official Project1Service API & Asset Provider
 * Direct zero-key connection via auto-negotiated instance_token JWT cookie.
 * Ingests official release dates, Treat of the Month awards, descriptions, and 4K posters.
 */

const https = require('node:https');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const CACHE_METADATA_DIR = path.join(__dirname, '..', '..', 'cache', 'metadata');
const CACHE_COVERS_DIR = path.join(__dirname, '..', '..', 'cache', 'thumbs', 'twistys_covers');
const RELEASES_CACHE = path.join(CACHE_METADATA_DIR, 'twistys_catalog.json');
const ACTORS_CACHE = path.join(CACHE_METADATA_DIR, 'twistys_actors.json');
const TOKEN_CACHE = path.join(CACHE_METADATA_DIR, 'twistys_token.json');

if (!fs.existsSync(CACHE_METADATA_DIR)) fs.mkdirSync(CACHE_METADATA_DIR, { recursive: true });
if (!fs.existsSync(CACHE_COVERS_DIR)) fs.mkdirSync(CACHE_COVERS_DIR, { recursive: true });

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
  const lib = url.startsWith('http://') ? http : https;
  return new Promise((resolve, reject) => {
    lib.get(url, {
      ...options,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        ...(options.headers || {})
      },
      timeout: options.timeout || 15000
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        let redirectUrl = res.headers.location;
        if (!redirectUrl.startsWith('http')) {
          const u = new URL(url);
          redirectUrl = `${u.protocol}//${u.host}${redirectUrl.startsWith('/') ? '' : '/'}${redirectUrl}`;
        }
        return resolve(httpsGet(redirectUrl, options));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject).on('timeout', () => reject(new Error('Request timed out')));
  });
}

/**
 * Auto-negotiate guest instance_token JWT from twistys.com
 */
async function getTwistysInstanceToken(force = false) {
  const now = Date.now();
  if (!force && cachedToken && now < tokenExpiresAt) {
    return cachedToken;
  }

  // Check disk cache
  if (!force && fs.existsSync(TOKEN_CACHE)) {
    try {
      const disk = JSON.parse(fs.readFileSync(TOKEN_CACHE, 'utf8'));
      if (disk.token && disk.expiresAt > now + 60000) {
        cachedToken = disk.token;
        tokenExpiresAt = disk.expiresAt;
        return cachedToken;
      }
    } catch (_) {}
  }

  try {
    const res = await httpsGet('https://www.twistys.com');
    const cookies = res.headers['set-cookie'] || [];
    const tokenCookie = cookies.find(c => c.startsWith('instance_token='));
    if (tokenCookie) {
      cachedToken = tokenCookie.split(';')[0].split('=')[1];
      tokenExpiresAt = now + (23 * 3600 * 1000); // 23h
      try {
        fs.writeFileSync(TOKEN_CACHE, JSON.stringify({ token: cachedToken, expiresAt: tokenExpiresAt }), 'utf8');
      } catch (_) {}
      return cachedToken;
    }
  } catch (err) {
    console.warn('[TwistysProvider] Failed to negotiate instance_token:', err.message);
  }
  return cachedToken;
}

/**
 * Determine sub-brand network from groups array
 */
function parseSubBrand(groups = []) {
  if (!Array.isArray(groups)) return 'solo';
  const groupNames = groups.map(g => (g.name || g.displayName || '').toLowerCase());
  
  if (groupNames.some(n => n.includes('when girls play') || n.includes('lezdom') || n.includes('lesbian'))) {
    return 'when_girls_play';
  }
  if (groupNames.some(n => n.includes('hardcore') || n.includes('hck') || n.includes('hardcorekingz'))) {
    return 'hardcore';
  }
  return 'solo';
}

/**
 * Determine Treat of the Month / Treat of the Year awards from title, description and tags
 */
function parseAwardStatus(title = '', description = '', tags = []) {
  const fullText = `${title} ${description} ${(tags || []).map(t => (typeof t === 'string' ? t : t.name || '')).join(' ')}`.toLowerCase();
  
  const isToty = fullText.includes('treat of the year') || fullText.includes('toty');
  const isTotm = isToty || fullText.includes('treat of the month') || fullText.includes('totm') || /^totm\s*[-–]/i.test(title);
  
  let totyYear = null;
  if (isToty) {
    const matchYear = fullText.match(/treat of the year[^\d]*(\d{4})/i) || fullText.match(/toty[^\d]*(\d{4})/i);
    if (matchYear) totyYear = parseInt(matchYear[1], 10);
  }

  let totmDate = null;
  if (isTotm) {
    const matchMonthYear = fullText.match(/(january|february|march|april|may|june|july|august|september|october|november|december)[^\d]*(\d{4})/i);
    if (matchMonthYear) {
      const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
      const mIdx = months.indexOf(matchMonthYear[1].toLowerCase()) + 1;
      const mStr = String(mIdx).padStart(2, '0');
      totmDate = `${matchMonthYear[2]}-${mStr}`;
    }
  }

  return { isTotm: isTotm ? 1 : 0, totmDate, isToty: isToty ? 1 : 0, totyYear };
}

/**
 * Normalize raw Project1Service release object into standard Twistys release schema
 */
function normalizeRelease(r) {
  if (!r) return null;
  const rawId = String(r.id || '');
  const title = String(r.title || 'Untitled Release').trim();
  const dateStr = r.dateReleased ? String(r.dateReleased).split('T')[0] : null;
  
  // Extract models/actors (scrape only female performers)
  const models = (r.actors || [])
    .filter(a => {
      if (typeof a === 'object' && a !== null) {
        if (a.gender && String(a.gender).toLowerCase() !== 'female') return false;
      }
      return true;
    })
    .map(a => {
      if (typeof a === 'string') {
        return { id: `m-${slugify(a)}`, name: a, slug: slugify(a), gender: 'female' };
      }
      const name = a.name || 'Unknown Model';
      return {
        id: a.id ? String(a.id) : `m-${slugify(name)}`,
        name,
        slug: slugify(name),
        gender: 'female'
      };
    });

  const subBrand = parseSubBrand(r.groups);
  const awardInfo = parseAwardStatus(title, r.description || '', r.tags);

  // Extract cover image CDN URL
  let coverUrl = null;
  if (r.images && r.images.poster && r.images.poster['0']) {
    const p0 = r.images.poster['0'];
    coverUrl = p0.xl?.urls?.default || p0.lg?.urls?.default || p0.md?.urls?.default || p0.xl?.url || null;
  }
  if (!coverUrl && r.images && r.images.card_main_rect && r.images.card_main_rect['0']) {
    const c0 = r.images.card_main_rect['0'];
    coverUrl = c0.xl?.urls?.default || c0.lg?.urls?.default || c0.md?.urls?.default || null;
  }

  const teaserUrl = r.videos?.mediabook?.files?.['720p']?.urls?.view || r.videos?.mediabook?.files?.['320p']?.urls?.view || null;

  return {
    id: `p1-${rawId}`,
    source_id: `p1-${rawId}`,
    original_id: rawId,
    title,
    slug: slugify(title) || `twistys-${rawId}`,
    type: 'hybrid', // Twistys official releases include both 4K video scenes and high-res glamour picture sets
    release_date: dateStr,
    description: (r.description || '').trim(),
    sub_brand: subBrand,
    is_totm: awardInfo.isTotm,
    totm_award_date: awardInfo.totmDate || (dateStr ? dateStr.substring(0, 7) : null),
    is_toty: awardInfo.isToty,
    toty_award_year: awardInfo.totyYear || (dateStr ? parseInt(dateStr.substring(0, 4), 10) : null),
    models,
    model_name: models.length > 0 ? models.map(m => m.name).join(', ') : 'Twistys Treat',
    model_slug: models.length > 0 ? models[0].slug : 'twistys',
    cover_image: coverUrl || `/assets/demo/covers/placeholder.svg?title=${encodeURIComponent(title)}`,
    cover_url: coverUrl,
    cover_proxy: `/api/gap/cover/p1-${rawId}`,
    teaser_video_url: teaserUrl,
    tags: (r.tags || []).map(t => (typeof t === 'string' ? t : t.name || '')).filter(Boolean),
    is_missing: 1,
    views: r.stats?.viewsCount || 0,
    rating: r.stats?.rating || 4.90,
    resolution: r.videos?.mediabook ? '4K UHD' : '1080p FHD'
  };
}

/**
 * Fetch releases from Project1Service API and maintain local JSON catalog
 * Performs multi-batch offset pagination to ingest full catalog (up to 3,500 releases)
 */
async function fetchReleases(options = {}, force = false) {
  let targetLimit = 3500;
  let forceSync = force;
  if (typeof options === 'number') {
    targetLimit = options;
  } else if (typeof options === 'object' && options !== null) {
    if (options.maxReleases) targetLimit = options.maxReleases;
    else if (options.limit) targetLimit = options.limit;
    if (options.force !== undefined) forceSync = Boolean(options.force);
  }

  // If fresh cache exists with full catalog and not forced, return cached catalog
  if (!forceSync && fs.existsSync(RELEASES_CACHE)) {
    try {
      const stats = fs.statSync(RELEASES_CACHE);
      if (Date.now() - stats.mtimeMs < 24 * 3600 * 1000) {
        const list = JSON.parse(fs.readFileSync(RELEASES_CACHE, 'utf8'));
        if (Array.isArray(list) && list.length > 500) return list;
      }
    } catch (_) {}
  }

  const token = await getTwistysInstanceToken();
  if (!token) {
    if (fs.existsSync(RELEASES_CACHE)) {
      try { return JSON.parse(fs.readFileSync(RELEASES_CACHE, 'utf8')); } catch (_) {}
    }
    return [];
  }

  const catalogMap = new Map();

  // Load existing items into map first to prevent loss
  if (fs.existsSync(RELEASES_CACHE)) {
    try {
      const prev = JSON.parse(fs.readFileSync(RELEASES_CACHE, 'utf8'));
      if (Array.isArray(prev)) {
        prev.forEach(item => catalogMap.set(String(item.original_id || item.id), item));
      }
    } catch (_) {}
  }

  // 1. Fetch first batch of 100 to discover total count
  let totalApiReleases = targetLimit;
  try {
    const url = `https://site-api.project1service.com/v2/releases?limit=100&offset=0`;
    const res = await httpsGet(url, {
      headers: {
        'Instance': token,
        'Cookie': `instance_token=${token}`,
        'Origin': 'https://www.twistys.com',
        'Referer': 'https://www.twistys.com/'
      }
    });

    if (res.statusCode === 200) {
      const json = JSON.parse(res.body.toString('utf8'));
      const rawList = json.result || [];
      rawList.forEach(r => {
        const norm = normalizeRelease(r);
        if (norm) catalogMap.set(String(norm.original_id), norm);
      });
      if (json.meta && json.meta.total) {
        totalApiReleases = Math.min(targetLimit, json.meta.total);
      }
    }
  } catch (err) {
    console.warn('[TwistysProvider] Fetch releases batch 1 error:', err.message);
  }

  // 2. Fetch all subsequent batches with parallel chunks of 5 requests
  const offsets = [];
  for (let o = 100; o < totalApiReleases; o += 100) {
    offsets.push(o);
  }

  const chunkSize = 5;
  for (let i = 0; i < offsets.length; i += chunkSize) {
    const chunk = offsets.slice(i, i + chunkSize);
    const chunkReqs = chunk.map(offset => {
      const u = `https://site-api.project1service.com/v2/releases?limit=100&offset=${offset}`;
      return httpsGet(u, {
        headers: {
          'Instance': token,
          'Cookie': `instance_token=${token}`,
          'Origin': 'https://www.twistys.com',
          'Referer': 'https://www.twistys.com/'
        }
      });
    });

    const chunkResults = await Promise.allSettled(chunkReqs);
    for (const r of chunkResults) {
      if (r.status === 'fulfilled' && r.value && r.value.statusCode === 200) {
        try {
          const json = JSON.parse(r.value.body.toString('utf8'));
          (json.result || []).forEach(item => {
            const norm = normalizeRelease(item);
            if (norm) catalogMap.set(String(norm.original_id), norm);
          });
        } catch (_) {}
      }
    }
  }

  // 3. Ingest performer releases for top resident performers (Tori Black, Lexi Belle, Riley Reid, Ashlynn Brooke, Jesse Jane, etc.)
  const featuredActorIds = [2937, 3073, 1137, 414351, 415671, 3514];
  for (const aId of featuredActorIds) {
    try {
      const aUrl = `https://site-api.project1service.com/v2/releases?actorId=${aId}&limit=50`;
      const aRes = await httpsGet(aUrl, {
        headers: {
          'Instance': token,
          'Cookie': `instance_token=${token}`,
          'Origin': 'https://www.twistys.com',
          'Referer': 'https://www.twistys.com/'
        }
      });
      if (aRes.statusCode === 200) {
        const aJson = JSON.parse(aRes.body.toString('utf8'));
        (aJson.result || []).forEach(r => {
          const norm = normalizeRelease(r);
          if (norm) catalogMap.set(String(norm.original_id), norm);
        });
      }
    } catch (_) {}
  }

  const catalog = Array.from(catalogMap.values()).sort((a, b) => {
    return new Date(b.release_date || 0) - new Date(a.release_date || 0);
  });

  if (catalog.length > 0) {
    try {
      fs.writeFileSync(RELEASES_CACHE, JSON.stringify(catalog, null, 2), 'utf8');
      console.log(`[TwistysProvider] Saved ${catalog.length} official releases to catalog cache.`);
    } catch (_) {}
  }

  return catalog;
}

/**
 * Fetch actors from Project1Service /v1/actors
 */
async function fetchActors(force = false) {
  if (!force && fs.existsSync(ACTORS_CACHE)) {
    try {
      const stats = fs.statSync(ACTORS_CACHE);
      if (Date.now() - stats.mtimeMs < 24 * 3600 * 1000) {
        const cached = JSON.parse(fs.readFileSync(ACTORS_CACHE, 'utf8'));
        if (Array.isArray(cached) && cached.length > 500) {
          memoryActors = cached;
          return cached;
        }
      }
    } catch (_) {}
  }

  const token = await getTwistysInstanceToken();
  if (!token) {
    if (fs.existsSync(ACTORS_CACHE)) {
      try { return JSON.parse(fs.readFileSync(ACTORS_CACHE, 'utf8')); } catch (_) {}
    }
    return [];
  }

  const actorsMap = new Map();
  try {
    const res1 = await httpsGet('https://site-api.project1service.com/v1/actors?limit=100&offset=0', {
      headers: {
        'Instance': token,
        'Cookie': 'instance_token=' + token,
        'Origin': 'https://www.twistys.com',
        'Referer': 'https://www.twistys.com/'
      }
    });

    if (res1.statusCode === 200) {
      const json1 = JSON.parse(res1.body.toString('utf8'));
      const total = json1.meta?.total || 1050;

      const processList = (list) => {
        (list || []).forEach(a => {
          // Scrape only female models - discard male performers
          if (a.gender && String(a.gender).toLowerCase() !== 'female') {
            return;
          }
          const p0 = a.images?.profile?.['0'] || a.images?.card_main_rect?.['0'] || a.images?.master_profile?.['0'];
          const avatarUrl = p0?.md?.urls?.default || p0?.sm?.urls?.default || p0?.lg?.urls?.default || p0?.xs?.urls?.default || p0?.md?.url || p0?.url || null;
          actorsMap.set(String(a.id), {
            id: a.id,
            name: a.name,
            slug: slugify(a.name),
            gender: 'female',
            bio: (a.bio || '').trim(),
            avatar_url: avatarUrl,
            rank: a.rank || 0,
            scene_count: (a.scenesPerBrand || []).find(b => b.shortName === 'TW')?.sceneCount || 0
          });
        });
      };

      processList(json1.result);

      const offsets = [];
      for (let o = 100; o < total; o += 100) offsets.push(o);

      const chunkSize = 5;
      for (let i = 0; i < offsets.length; i += chunkSize) {
        const chunk = offsets.slice(i, i + chunkSize);
        const reqs = chunk.map(offset => httpsGet('https://site-api.project1service.com/v1/actors?limit=100&offset=' + offset, {
          headers: {
            'Instance': token,
            'Cookie': 'instance_token=' + token,
            'Origin': 'https://www.twistys.com',
            'Referer': 'https://www.twistys.com/'
          }
        }));
        const results = await Promise.allSettled(reqs);
        for (const r of results) {
          if (r.status === 'fulfilled' && r.value && r.value.statusCode === 200) {
            try {
              const j = JSON.parse(r.value.body.toString('utf8'));
              processList(j.result);
            } catch (_) {}
          }
        }
      }

      const allActors = Array.from(actorsMap.values());
      if (allActors.length > 0) {
        fs.writeFileSync(ACTORS_CACHE, JSON.stringify(allActors, null, 2), 'utf8');
        memoryActors = allActors;
        console.log('[TwistysProvider] Saved ' + allActors.length + ' official performers to actors cache.');
        return allActors;
      }
    }
  } catch (err) {
    console.warn('[TwistysProvider] Fetch actors error:', err.message);
  }

  if (fs.existsSync(ACTORS_CACHE)) {
    try {
      memoryActors = JSON.parse(fs.readFileSync(ACTORS_CACHE, 'utf8'));
      return memoryActors;
    } catch (_) {}
  }
  return [];
}

async function getTwistysCover(releaseId, cdnUrl = null) {
  const cleanId = String(releaseId).replace(/^p1-/, '');
  const cachedFilePath = path.join(CACHE_COVERS_DIR, `${cleanId}.jpg`);

  if (fs.existsSync(cachedFilePath)) {
    return { filePath: cachedFilePath, mimeType: 'image/jpeg' };
  }

  let downloadUrl = cdnUrl;
  if (!downloadUrl && fs.existsSync(RELEASES_CACHE)) {
    try {
      const catalog = JSON.parse(fs.readFileSync(RELEASES_CACHE, 'utf8'));
      const item = catalog.find(r => String(r.original_id) === cleanId || r.id === releaseId);
      if (item && item.cover_url) downloadUrl = item.cover_url;
    } catch (_) {}
  }

  if (!downloadUrl) return null;

  try {
    const res = await httpsGet(downloadUrl);
    if (res.statusCode === 200 && res.body && res.body.length > 500) {
      fs.writeFileSync(cachedFilePath, res.body);
      return { filePath: cachedFilePath, mimeType: 'image/jpeg' };
    }
  } catch (err) {
    console.warn(`[TwistysProvider] Cover download failed for ${cleanId}:`, err.message);
  }
  return null;
}

/**
 * Clean string for fuzzy title comparison
 */
function normalizeTitleForMatch(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/^#?\d+[\s_-]*/, '') // remove set number prefix like #101
    .replace(/^(tw|twistys)[\s_-]*/i, '') // remove studio prefix
    .replace(/[^\w\s]/g, '') // remove punctuation
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Gap Analysis: cross-reference local SQLite sets against official Project1Service catalog
 */
function analyzeGaps(localSets = [], catalog = []) {
  if (!Array.isArray(catalog) || catalog.length === 0) {
    if (fs.existsSync(RELEASES_CACHE)) {
      try { catalog = JSON.parse(fs.readFileSync(RELEASES_CACHE, 'utf8')); } catch (_) {}
    }
  }

  const localTitleSet = new Set();
  const localSlugSet = new Set();
  const localSourceIdSet = new Set();

  (localSets || []).forEach(s => {
    if (s.title) localTitleSet.add(normalizeTitleForMatch(s.title));
    if (s.slug) localSlugSet.add(s.slug);
    if (s.source_id) localSourceIdSet.add(s.source_id);
  });

  const missingSets = [];
  const matchedSets = [];
  const totmGaps = [];

  for (const official of (catalog || [])) {
    const normTitle = normalizeTitleForMatch(official.title);
    const isMatched = localSourceIdSet.has(official.id) ||
                      localTitleSet.has(normTitle) ||
                      localSlugSet.has(official.slug);

    if (isMatched) {
      matchedSets.push(official);
    } else {
      missingSets.push(official);
      if (official.is_totm || official.is_toty) {
        totmGaps.push(official);
      }
    }
  }

  return {
    officialTotal: catalog.length,
    vaultTotal: localSets.length,
    matchedTotal: matchedSets.length,
    missingTotal: missingSets.length,
    totmGapsTotal: totmGaps.length,
    missingSets,
    totmGaps
  };
}


let memoryCatalog = null;
let memoryActors = null;

function getCatalogSync() {
  if (memoryCatalog && Array.isArray(memoryCatalog) && memoryCatalog.length > 0) return memoryCatalog;
  if (fs.existsSync(RELEASES_CACHE)) {
    try {
      memoryCatalog = JSON.parse(fs.readFileSync(RELEASES_CACHE, 'utf8'));
      if (Array.isArray(memoryCatalog) && memoryCatalog.length > 0) return memoryCatalog;
    } catch (_) {}
  }
  return [];
}

function getActorsSync() {
  if (memoryActors && Array.isArray(memoryActors) && memoryActors.length > 0) {
    return memoryActors.filter(a => !a.gender || String(a.gender).toLowerCase() === 'female');
  }
  if (fs.existsSync(ACTORS_CACHE)) {
    try {
      const all = JSON.parse(fs.readFileSync(ACTORS_CACHE, 'utf8'));
      memoryActors = (Array.isArray(all) ? all : []).filter(a => !a.gender || String(a.gender).toLowerCase() === 'female');
      if (memoryActors.length > 0) return memoryActors;
    } catch (_) {}
  }
  return [];
}

function getUnifiedModelsSync(options = {}) {
  const { search, sortBy = 'sets', bustType, hairColor, status } = options;
  const catalog = getCatalogSync();
  const actors = getActorsSync();
  const actorMap = new Map();
  actors.forEach(a => actorMap.set(a.slug, a));

  const modelMap = new Map();

  actors.forEach(a => {
    modelMap.set(a.slug, {
      id: 'm-' + a.slug,
      actor_id: a.id,
      name: a.name,
      slug: a.slug,
      avatar_url: a.avatar_url,
      banner_url: a.avatar_url,
      bio: a.bio || '',
      country_code: 'US',
      country_name: 'United States',
      country_flag: '👑',
      birthdate: null,
      deathdate: null,
      aliases: '',
      bust_size: '34D',
      bust_type: 'Natural',
      hair_color: 'Brunette',
      eye_color: 'Brown',
      status: a.scene_count > 0 ? 'Active' : 'Alumni',
      is_toty_winner: 0,
      totm_count: 0,
      set_count: 0,
      real_set_count: 0,
      is_missing: 1
    });
  });

  catalog.forEach(release => {
    (release.models || []).forEach(m => {
      if (!m || !m.name) return;
      if (m.gender && String(m.gender).toLowerCase() !== 'female') return;
      const slug = m.slug || slugify(m.name);
      const actorMatch = actorMap.get(slug);
      if (actorMatch && actorMatch.gender && String(actorMatch.gender).toLowerCase() !== 'female') return;
      if (!modelMap.has(slug)) {
        modelMap.set(slug, {
          id: 'm-' + slug,
          actor_id: m.id || null,
          name: m.name,
          slug,
          avatar_url: null,
          banner_url: null,
          bio: '',
          country_code: 'US',
          country_name: 'United States',
          country_flag: '👑',
          birthdate: null,
          deathdate: null,
          aliases: '',
          bust_size: '34C',
          bust_type: 'Natural',
          hair_color: 'Blonde',
          eye_color: 'Hazel',
          status: 'Active',
          is_toty_winner: 0,
          totm_count: 0,
          set_count: 0,
          real_set_count: 0,
          is_missing: 1
        });
      }
      const item = modelMap.get(slug);
      item.set_count++;
      if (release.is_totm) item.totm_count++;
      if (release.is_toty) item.is_toty_winner = 1;
    });
  });

  let list = Array.from(modelMap.values());
  list = list.filter(m => m.set_count > 0 || (m.actor_id && m.status === 'Active'));

  if (search) {
    const q = search.toLowerCase().trim();
    list = list.filter(m => (m.name && m.name.toLowerCase().includes(q)) || (m.bio && m.bio.toLowerCase().includes(q)));
  }
  if (bustType && bustType !== 'all') {
    list = list.filter(m => m.bust_type === bustType);
  }
  if (hairColor && hairColor !== 'all') {
    list = list.filter(m => m.hair_color === hairColor);
  }
  if (status && status !== 'all') {
    list = list.filter(m => (m.status || 'Active').toLowerCase() === status.toLowerCase());
  }

  if (sortBy === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortBy === 'awards') {
    list.sort((a, b) => (b.totm_count + (b.is_toty_winner ? 10 : 0)) - (a.totm_count + (a.is_toty_winner ? 10 : 0)) || b.set_count - a.set_count);
  } else {
    list.sort((a, b) => b.set_count - a.set_count || b.totm_count - a.totm_count);
  }

  return list;
}

function getModelProfileSync(slugOrId) {
  if (!slugOrId) return null;
  const clean = String(slugOrId).toLowerCase().trim();
  const models = getUnifiedModelsSync();
  const model = models.find(m => m.slug === clean || String(m.id) === clean || String(m.actor_id) === clean);
  if (!model) return null;

  const catalog = getCatalogSync();
  const releases = catalog.filter(r => (r.models || []).some(m => m.slug === model.slug || m.name.toLowerCase() === model.name.toLowerCase()));

  const awards = [];
  releases.forEach(r => {
    if (r.is_totm || r.is_toty) {
      awards.push({
        id: 'award-' + r.id,
        type: r.is_toty ? 'toty' : 'totm',
        year: r.toty_award_year || (r.release_date ? parseInt(r.release_date.slice(0, 4), 10) : 2025),
        month: r.totm_award_date ? parseInt(r.totm_award_date.split('-')[1], 10) : (r.release_date ? parseInt(r.release_date.split('-')[1], 10) : null),
        title: r.title,
        set_id: r.id,
        set_slug: r.slug,
        model_id: model.id
      });
    }
  });

  return {
    ...model,
    awards,
    recent_sets: releases
  };
}

function getCatalogReleaseSync(slugOrId) {
  if (!slugOrId) return null;
  const clean = String(slugOrId).toLowerCase().trim();
  const catalog = getCatalogSync();
  return catalog.find(r => r.slug === clean || String(r.id) === clean || String(r.original_id) === clean) || null;
}

function getAwardsMatrixSync() {
  const catalog = getCatalogSync();
  const actors = getActorsSync();
  const actorMap = new Map();
  actors.forEach(a => actorMap.set(a.slug, a));

  const awards = [];
  catalog.forEach(item => {
    if (item.is_totm || item.is_toty) {
      const actor = actorMap.get(item.model_slug) || {};
      awards.push({
        id: 'award-' + item.id,
        type: item.is_toty ? 'toty' : 'totm',
        year: item.toty_award_year || (item.release_date ? parseInt(item.release_date.slice(0, 4), 10) : 2025),
        month: item.totm_award_date ? parseInt(item.totm_award_date.split('-')[1], 10) : (item.release_date ? parseInt(item.release_date.split('-')[1], 10) : null),
        model_name: item.model_name,
        model_slug: item.model_slug,
        model_avatar: actor.avatar_url || null,
        title: item.title,
        set_slug: item.slug,
        set_cover: item.cover_image,
        cover_image: item.cover_image,
        is_missing: 1
      });
    }
  });

  awards.sort((a, b) => (b.year - a.year) || ((b.month || 0) - (a.month || 0)));
  return awards;
}

function getHallOfFameSync() {
  const models = getUnifiedModelsSync({ sortBy: 'awards' });
  return models.filter(m => m.is_toty_winner === 1 || m.totm_count >= 2);
}

module.exports = {
  getTwistysInstanceToken,
  fetchReleases,
  fetchActors,
  getCatalogSync,
  getActorsSync,
  getUnifiedModelsSync,
  getModelProfileSync,
  getCatalogReleaseSync,
  getAwardsMatrixSync,
  getHallOfFameSync,
  getTwistysCover,
  analyzeGaps,
  normalizeRelease,
  normalizeTitleForMatch,
  slugify
};

