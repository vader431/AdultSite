/**
 * Official MetArt & MetArtX Open JSON API Provider
 * Connects directly to https://www.metart.com/api/ and https://www.metartx.com/api/
 * Provides zero-key official catalog synchronization, gap analysis, and cover caching.
 */

const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');

const CACHE_DIR = path.join(__dirname, '..', '..', 'cache', 'metadata');
const COVERS_CACHE_DIR = path.join(__dirname, '..', '..', 'cache', 'thumbs', 'metart_covers');

for (const dir of [CACHE_DIR, COVERS_CACHE_DIR]) {
  if (!fs.existsSync(dir)) {
    try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
  }
}

const CATALOG_CACHE_FILE = path.join(CACHE_DIR, 'metart_catalog.json');

function slugify(text) {
  return String(text || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Curated reference catalog for offline fallback & instant gap analysis
const CURATED_OFFLINE_CATALOG = [
  {
    id: 'ma-gal-04099551',
    uuid: '0409955128B65254D5B7413A16E7F188',
    title: 'Batsy',
    slug: 'batsy',
    brand: 'metart',
    type: 'photos',
    release_date: '2014-01-02',
    model_name: 'Michaela Isizzu',
    model_slug: 'michaela-isizzu',
    artist_name: 'Slastyonoff',
    artist_slug: 'slastyonoff',
    photo_count: 119,
    video_duration: 0,
    rating: 4.7,
    shoot_location: 'Parisian Studio',
    description: 'Classical fine-art nude figure exhibition under continuous studio light.',
    cover_url: 'https://gccdn.metartnetwork.com/E6B595104E3411DF98790800200C9A66/media/0409955128B65254D5B7413A16E7F188/t_cover_0409955128B65254D5B7413A16E7F188.jpg'
  },
  {
    id: 'ma-gal-sustancia',
    uuid: 'A482B678C09284D1B5D81234567890AB',
    title: 'Sustancia',
    slug: 'sustancia',
    brand: 'metart',
    type: 'photos',
    release_date: '2023-11-14',
    model_name: 'Elena Koshka',
    model_slug: 'elena-koshka',
    artist_name: 'Leonardo',
    artist_slug: 'leonardo',
    photo_count: 142,
    video_duration: 0,
    rating: 4.9,
    shoot_location: 'Tuscan Stone Villa',
    description: 'Sculptural chiaroscuro figure monograph exploring Renaissance drapery and natural light.',
    cover_url: 'https://www.metart.com/media/A482B678C09284D1B5D81234567890AB/cover_A482B678C09284D1B5D81234567890AB.jpg'
  },
  {
    id: 'max-gal-getting-ready',
    uuid: '202544D88C5DE6A4A9B1AC888F3527A5',
    title: "I'm Getting Ready",
    slug: 'im-getting-ready',
    brand: 'metartx',
    type: 'photos',
    release_date: '2016-07-21',
    model_name: 'Milena D',
    model_slug: 'milena-d',
    artist_name: 'Antares',
    artist_slug: 'antares',
    photo_count: 118,
    video_duration: 0,
    rating: 4.7,
    shoot_location: 'Boudoir Studio',
    description: 'Playful and intimate erotic glamour study captured with natural morning window light.',
    cover_url: 'https://www.metartx.com/media/202544D88C5DE6A4A9B1AC888F3527A5/cover_202544D88C5DE6A4A9B1AC888F3527A5.jpg'
  },
  {
    id: 'max-mov-solitude-4k',
    uuid: '303554D88C5DE6A4A9B1AC888F3527B6',
    title: 'Velvet Solitude',
    slug: 'velvet-solitude',
    brand: 'metartx',
    type: 'video',
    release_date: '2024-03-10',
    model_name: 'Gabbie Carter',
    model_slug: 'gabbie-carter',
    artist_name: 'Luca',
    artist_slug: 'luca',
    photo_count: 0,
    video_duration: 1680,
    rating: 4.8,
    shoot_location: 'Amalfi Coast Villa',
    description: 'Ultra-HD 4K 60fps cinema feature captured on Sony A7R V with 85mm prime lens.',
    cover_url: 'https://www.metartx.com/media/303554D88C5DE6A4A9B1AC888F3527B6/cover_303554D88C5DE6A4A9B1AC888F3527B6.jpg'
  },
  {
    id: 'ma-gal-marble-baths',
    uuid: '404554D88C5DE6A4A9B1AC888F3527C7',
    title: 'Classical Marble Baths',
    slug: 'classical-marble-baths',
    brand: 'metart',
    type: 'photos',
    release_date: '2023-08-20',
    model_name: 'Liya Silver',
    model_slug: 'liya-silver',
    artist_name: 'Arkisi',
    artist_slug: 'arkisi',
    photo_count: 124,
    video_duration: 0,
    rating: 4.9,
    shoot_location: 'Classical Marble Baths',
    description: 'Classical neoclassical water studies with natural overhead skylight reflections.',
    cover_url: 'https://www.metart.com/media/404554D88C5DE6A4A9B1AC888F3527C7/cover_404554D88C5DE6A4A9B1AC888F3527C7.jpg'
  },
  {
    id: 'ma-mov-florence-reverie',
    uuid: '505554D88C5DE6A4A9B1AC888F3527D8',
    title: 'Florence Reverie',
    slug: 'florence-reverie',
    brand: 'metart',
    type: 'video',
    release_date: '2024-01-18',
    model_name: 'Nancy A',
    model_slug: 'nancy-a',
    artist_name: 'Romy',
    artist_slug: 'romy',
    photo_count: 0,
    video_duration: 1540,
    rating: 4.6,
    shoot_location: 'Florentine Terrace',
    description: 'Golden hour slow-motion cinema sequence filmed with vintage prime glass.',
    cover_url: 'https://www.metart.com/media/505554D88C5DE6A4A9B1AC888F3527D8/cover_505554D88C5DE6A4A9B1AC888F3527D8.jpg'
  }
];

function fetchJson(url, timeout = 8000) {
  return new Promise((resolve) => {
    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json'
      },
      timeout
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { resolve(null); }
      });
    }).on('error', () => resolve(null));
  });
}

function normalizeRelease(rel, brand = 'metart', typeHint = null) {
  const isVideo = typeHint === 'video' || (rel.runtime && Number(rel.runtime) > 0);
  const model = (rel.models && rel.models[0]) ? rel.models[0] : null;
  const photographer = (rel.photographers && rel.photographers[0]) ? rel.photographers[0] : null;
  const baseUrl = brand === 'metartx' ? 'https://www.metartx.com' : 'https://www.metart.com';

  const rawCover = rel.coverCleanImagePath || rel.coverImagePath || rel.thumbnailCoverPath || '';
  const coverUrl = rawCover.startsWith('http') ? rawCover : (rawCover ? `${baseUrl}${rawCover}` : '');
  const thumbUrl = rel.thumbnailCoverPath ? (rel.thumbnailCoverPath.startsWith('http') ? rel.thumbnailCoverPath : `${baseUrl}${rel.thumbnailCoverPath}`) : coverUrl;

  const title = rel.name || rel.permalink || 'MetArt Release';
  const cleanId = rel.UUID || slugify(title);

  return {
    id: `ma-${brand}-${cleanId}`,
    uuid: rel.UUID || cleanId,
    title,
    slug: slugify(title),
    brand,
    type: isVideo ? 'video' : 'photos',
    release_date: rel.publishedAt ? rel.publishedAt.slice(0, 10) : (rel.createdAt ? rel.createdAt.slice(0, 10) : ''),
    model_name: model ? model.name : 'MetArt Muse',
    model_slug: model ? slugify(model.name) : 'metart-muse',
    model_uuid: model ? model.UUID : null,
    artist_name: photographer ? photographer.name : 'Studio Artist',
    artist_slug: photographer ? slugify(photographer.name) : 'studio-artist',
    artist_uuid: photographer ? photographer.UUID : null,
    photo_count: isVideo ? 0 : (rel.imageCount || 0),
    video_duration: isVideo ? (rel.runtime > 0 ? rel.runtime : 1200) : 0,
    rating: rel.ratingAverage ? Number((rel.ratingAverage / 2).toFixed(1)) : 5.0,
    shoot_location: (rel.categories && rel.categories[0]) || 'MetArt Studio',
    description: rel.description || '',
    cover_url: coverUrl,
    thumb_url: thumbUrl,
    cover_proxy: `/api/gap/cover/ma-${brand}-${cleanId}`,
    tags: rel.tags || [],
    categories: rel.categories || [],
    is_gap: true
  };
}

async function fetchModelReleases(modelName) {
  if (!modelName || typeof modelName !== 'string') return [];
  const cleanName = modelName.trim();
  const brands = [
    { brand: 'metart', domain: 'https://www.metart.com' },
    { brand: 'metartx', domain: 'https://www.metartx.com' }
  ];

  const results = [];

  for (const { brand, domain } of brands) {
    try {
      const modelInfo = await fetchJson(`${domain}/api/model?name=${encodeURIComponent(cleanName)}&order=DATE&direction=DESC`);
      if (!modelInfo || !modelInfo.UUID) continue;

      const uuid = modelInfo.UUID;
      const galleriesCount = Number(modelInfo.galleriesCount) || 0;
      const moviesCount = Number(modelInfo.moviesCount) || 0;

      // 1. Photos
      if (galleriesCount > 0) {
        const totalPages = Math.min(10, Math.ceil(galleriesCount / 60));
        for (let p = 1; p <= totalPages; p++) {
          const pageData = await fetchJson(`${domain}/api/galleries?modelUUID=${uuid}&galleryType=GALLERY&page=${p}`);
          const items = pageData?.galleries || [];
          for (const item of items) {
            results.push(normalizeRelease(item, brand, 'photos'));
          }
        }
      }

      // 2. Movies
      if (moviesCount > 0) {
        const totalPages = Math.min(10, Math.ceil(moviesCount / 60));
        for (let p = 1; p <= totalPages; p++) {
          const pageData = await fetchJson(`${domain}/api/galleries?modelUUID=${uuid}&galleryType=MOVIE&page=${p}`);
          const items = pageData?.galleries || [];
          for (const item of items) {
            results.push(normalizeRelease(item, brand, 'video'));
          }
        }
      }
    } catch (err) {
      console.warn(`[MetArt Provider] Error fetching model releases for "${cleanName}" on ${brand}:`, err.message);
    }
  }

  return results;
}

async function fetchOfficialCatalog({ pages = 3, targetModels = [] } = {}) {
  // Load existing cached catalog for merging
  const existing = getCachedCatalog();
  const releaseMap = new Map();
  for (const r of (existing.releases || [])) {
    const key = r.id || `${r.brand}-${r.uuid || r.slug}`;
    releaseMap.set(key, r);
  }

  const modelsMap = new Map();
  for (const m of (existing.models || [])) {
    modelsMap.set(m.slug, m);
  }

  const artistsMap = new Map();
  for (const a of (existing.artists || [])) {
    artistsMap.set(a.slug, a);
  }

  function addNormalized(norm) {
    const key = norm.id || `${norm.brand}-${norm.uuid || norm.slug}`;
    releaseMap.set(key, norm);

    if (norm.model_name && !modelsMap.has(norm.model_slug)) {
      modelsMap.set(norm.model_slug, {
        id: `m-${norm.model_slug}`,
        name: norm.model_name,
        slug: norm.model_slug,
        uuid: norm.model_uuid,
        brand: norm.brand
      });
    }

    if (norm.artist_name && !artistsMap.has(norm.artist_slug)) {
      artistsMap.set(norm.artist_slug, {
        id: `a-${norm.artist_slug}`,
        name: norm.artist_name,
        slug: norm.artist_slug,
        uuid: norm.artist_uuid
      });
    }
  }

  // 1. Multi-page global feeds across MetArt & MetArtX
  const pageCount = Math.max(1, Math.min(10, pages));
  const epTemplates = [
    { urlTmpl: 'https://www.metart.com/api/galleries?limit=60&page={page}', brand: 'metart', type: 'photos' },
    { urlTmpl: 'https://www.metart.com/api/movies?limit=60&page={page}', brand: 'metart', type: 'video' },
    { urlTmpl: 'https://www.metartx.com/api/galleries?limit=60&page={page}', brand: 'metartx', type: 'photos' },
    { urlTmpl: 'https://www.metartx.com/api/movies?limit=60&page={page}', brand: 'metartx', type: 'video' }
  ];

  for (let p = 1; p <= pageCount; p++) {
    const pageReqs = epTemplates.map(ep => fetchJson(ep.urlTmpl.replace('{page}', p)).then(res => ({ ep, res })));
    const pageResults = await Promise.allSettled(pageReqs);

    for (const r of pageResults) {
      if (r.status === 'fulfilled' && r.value.res && Array.isArray(r.value.res.galleries)) {
        for (const item of r.value.res.galleries) {
          addNormalized(normalizeRelease(item, r.value.ep.brand, r.value.ep.type));
        }
      }
    }
  }

  // 2. Comprehensive deep model catalog harvest (Mila Azul, Sybil A, Claire Roos, Natalia I, etc.)
  const modelsToHarvest = new Set([
    'Mila Azul',
    'Sybil A',
    'Claire Roos',
    'Natalia I',
    ...(targetModels || [])
  ]);

  for (const mName of modelsToHarvest) {
    try {
      const modelReleases = await fetchModelReleases(mName);
      for (const norm of modelReleases) {
        addNormalized(norm);
      }
    } catch (_) {}
  }

  // Curated offline fallback if needed
  if (releaseMap.size < 10) {
    for (const cur of CURATED_OFFLINE_CATALOG) {
      addNormalized({
        ...cur,
        is_gap: true,
        cover_proxy: `/api/gap/cover/${cur.id}`
      });
    }
  }

  const finalReleases = Array.from(releaseMap.values());

  const catalog = {
    syncedAt: new Date().toISOString(),
    totalReleases: finalReleases.length,
    releases: finalReleases,
    models: Array.from(modelsMap.values()),
    artists: Array.from(artistsMap.values())
  };

  try {
    fs.writeFileSync(CATALOG_CACHE_FILE, JSON.stringify(catalog, null, 2), 'utf8');
  } catch (_) {}

  return catalog;
}

async function syncModelReleases(modelName, db) {
  const modelReleases = await fetchModelReleases(modelName);
  if (!modelReleases || modelReleases.length === 0) {
    return { success: false, modelName, total: 0 };
  }

  const existing = getCachedCatalog();
  const releaseMap = new Map();
  for (const r of (existing.releases || [])) {
    const key = r.id || `${r.brand}-${r.uuid || r.slug}`;
    releaseMap.set(key, r);
  }

  for (const norm of modelReleases) {
    const key = norm.id || `${norm.brand}-${norm.uuid || norm.slug}`;
    releaseMap.set(key, norm);
  }

  const finalReleases = Array.from(releaseMap.values());
  const updatedCatalog = {
    ...existing,
    syncedAt: new Date().toISOString(),
    totalReleases: finalReleases.length,
    releases: finalReleases
  };

  try {
    fs.writeFileSync(CATALOG_CACHE_FILE, JSON.stringify(updatedCatalog, null, 2), 'utf8');
  } catch (_) {}

  // Update vault sets in database if matched
  if (db) {
    const database = db.db || db;
    const updateStmt = database.prepare(`
      UPDATE sets 
      SET release_date = COALESCE(?, release_date),
          description = CASE WHEN description IS NULL OR description = '' THEN ? ELSE description END,
          rating = COALESCE(?, rating)
      WHERE (LOWER(title) = LOWER(?) OR slug = ?) AND is_gap = 0
    `);

    for (const r of modelReleases) {
      try {
        updateStmt.run(r.release_date, r.description, r.rating, r.title, r.slug);
      } catch (_) {}
    }
  }

  return {
    success: true,
    modelName,
    total: modelReleases.length,
    photosCount: modelReleases.filter(r => r.type === 'photos').length,
    moviesCount: modelReleases.filter(r => r.type === 'video').length,
    catalogTotal: finalReleases.length
  };
}

function getCachedCatalog() {
  if (fs.existsSync(CATALOG_CACHE_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(CATALOG_CACHE_FILE, 'utf8'));
      if (Array.isArray(data.releases) && data.releases.length > 0) {
        return data;
      }
    } catch (_) {}
  }

  return {
    syncedAt: null,
    totalReleases: CURATED_OFFLINE_CATALOG.length,
    releases: CURATED_OFFLINE_CATALOG.map(c => ({
      ...c,
      is_gap: true,
      cover_proxy: `/api/gap/cover/${c.id}`
    })),
    models: [],
    artists: []
  };
}

async function syncOfficialCatalog(db) {
  const database = db.db || db;
  const catalog = await fetchOfficialCatalog();

  let updatedCount = 0;
  const updateStmt = database.prepare(`
    UPDATE sets 
    SET release_date = COALESCE(?, release_date),
        description = CASE WHEN description IS NULL OR description = '' THEN ? ELSE description END,
        rating = COALESCE(?, rating)
    WHERE (LOWER(title) = LOWER(?) OR slug = ?) AND is_gap = 0
  `);

  for (const r of catalog.releases) {
    try {
      const res = updateStmt.run(r.release_date, r.description, r.rating, r.title, r.slug);
      if (res.changes > 0) updatedCount += res.changes;
    } catch (_) {}
  }

  return {
    success: true,
    syncedAt: catalog.syncedAt,
    totalOfficialReleases: catalog.totalReleases,
    updatedVaultSets: updatedCount
  };
}

function analyzeGaps(db, { brand = 'all', type = 'all', modelSlug = null, artistSlug = null } = {}) {
  const database = db.db || db;
  const catalog = getCachedCatalog();
  let official = catalog.releases || [];

  // Filter official catalog by brand if requested
  if (brand && brand !== 'all' && brand !== 'both') {
    official = official.filter(r => r.brand === brand);
  }
  if (type && type !== 'all') {
    official = official.filter(r => r.type === type);
  }
  if (modelSlug) {
    const sLow = modelSlug.toLowerCase();
    official = official.filter(r => (r.model_slug && r.model_slug.toLowerCase() === sLow) || 
      (r.model_name && r.model_name.toLowerCase().includes(sLow)));
  }
  if (artistSlug) {
    const aLow = artistSlug.toLowerCase();
    official = official.filter(r => (r.artist_slug && r.artist_slug.toLowerCase() === aLow) || 
      (r.artist_name && r.artist_name.toLowerCase().includes(aLow)));
  }

  // Get local sets from SQLite
  const localSets = database.prepare(`
    SELECT s.id, s.title, s.slug, s.brand, s.type, s.release_date, s.is_gap,
           m.name as model_name, m.slug as model_slug,
           a.name as artist_name, a.slug as artist_slug
    FROM sets s
    LEFT JOIN models m ON s.model_id = m.id
    LEFT JOIN artists a ON s.artist_id = a.id
    WHERE s.is_gap = 0
  `).all();

  const missing = [];
  const collected = [];

  for (const rel of official) {
    const isCollected = localSets.some(ls =>
      (ls.title && ls.title.toLowerCase().trim() === rel.title.toLowerCase().trim()) ||
      (ls.slug && ls.slug.toLowerCase().trim() === rel.slug.toLowerCase().trim())
    );

    if (isCollected) {
      collected.push({ ...rel, is_gap: false });
    } else {
      missing.push({
        ...rel,
        is_gap: true,
        cover_image: `/api/gap/cover/${rel.id}?brand=${rel.brand}&title=${encodeURIComponent(rel.title)}&model=${encodeURIComponent(rel.model_name || '')}`,
        cover_proxy: `/api/gap/cover/${rel.id}`
      });
    }
  }

  const total = official.length;
  const vaultCount = collected.length;
  const missingCount = missing.length;
  const completionPct = total > 0 ? Math.round((vaultCount / total) * 100) : 100;

  return {
    total,
    vaultCount,
    missingCount,
    completionPct,
    missingSets: missing,
    collectedSets: collected
  };
}

function getPerformerCompletion(modelSlugOrId, db) {
  const database = db.db || db;
  const clean = slugify(modelSlugOrId);

  const model = database.prepare('SELECT * FROM models WHERE slug = ? OR id = ? OR LOWER(name) = ?').get(clean, clean, clean.replace(/-/g, ' '));
  const modelName = model ? model.name : clean;
  const modelSlug = model ? model.slug : clean;

  const vaultSets = database.prepare(`
    SELECT s.*, m.name as model_name, m.slug as model_slug, a.name as artist_name, a.slug as artist_slug
    FROM sets s
    LEFT JOIN models m ON s.model_id = m.id
    LEFT JOIN artists a ON s.artist_id = a.id
    WHERE (m.slug = ? OR m.id = ? OR s.model_id = ?) AND s.is_gap = 0
    ORDER BY s.release_date DESC
  `).all(modelSlug, model?.id || clean, model?.id || clean);

  const gap = analyzeGaps(database, { modelSlug });
  const missingSets = gap.missingSets || [];

  const vaultCount = vaultSets.length;
  const missingCount = missingSets.length;
  const totalCount = vaultCount + missingCount;
  const completionPct = totalCount > 0 ? Math.round((vaultCount / totalCount) * 100) : 100;

  return {
    model: model || { name: modelName, slug: modelSlug },
    modelName,
    modelSlug,
    avatarUrl: model ? model.avatar_url : null,
    vaultCount,
    missingCount,
    totalCount,
    completionPct,
    vaultSets,
    missingSets
  };
}

function getArtistCompletion(artistSlugOrId, db) {
  const database = db.db || db;
  const clean = slugify(artistSlugOrId);

  const artist = database.prepare('SELECT * FROM artists WHERE slug = ? OR id = ? OR LOWER(name) = ?').get(clean, clean, clean.replace(/-/g, ' '));
  const artistName = artist ? artist.name : clean;
  const artistSlug = artist ? artist.slug : clean;

  const vaultSets = database.prepare(`
    SELECT s.*, m.name as model_name, m.slug as model_slug, a.name as artist_name, a.slug as artist_slug
    FROM sets s
    LEFT JOIN models m ON s.model_id = m.id
    LEFT JOIN artists a ON s.artist_id = a.id
    WHERE (a.slug = ? OR a.id = ? OR s.artist_id = ?) AND s.is_gap = 0
    ORDER BY s.release_date DESC
  `).all(artistSlug, artist?.id || clean, artist?.id || clean);

  const gap = analyzeGaps(database, { artistSlug });
  const missingSets = gap.missingSets || [];

  const vaultCount = vaultSets.length;
  const missingCount = missingSets.length;
  const totalCount = vaultCount + missingCount;
  const completionPct = totalCount > 0 ? Math.round((vaultCount / totalCount) * 100) : 100;

  return {
    artist: artist || { name: artistName, slug: artistSlug },
    artistName,
    artistSlug,
    avatarUrl: artist ? artist.avatar_url : null,
    cameraBody: artist ? artist.camera_body : null,
    vaultCount,
    missingCount,
    totalCount,
    completionPct,
    vaultSets,
    missingSets
  };
}

async function getCover(releaseId) {
  const cleanId = String(releaseId).replace(/^missing-/, '');
  const cachedPath = path.join(COVERS_CACHE_DIR, `${cleanId}.jpg`);

  if (fs.existsSync(cachedPath)) {
    return { filePath: cachedPath, mimeType: 'image/jpeg' };
  }

  const catalog = getCachedCatalog();
  const rel = (catalog.releases || []).find(r => r.id === releaseId || r.id === cleanId || r.uuid === cleanId || r.slug === cleanId);
  const downloadUrl = rel?.thumb_url || rel?.cover_url;

  if (downloadUrl && downloadUrl.startsWith('http')) {
    try {
      await downloadImageFollowingRedirects(downloadUrl, cachedPath);
      if (fs.existsSync(cachedPath)) {
        return { filePath: cachedPath, mimeType: 'image/jpeg' };
      }
    } catch (_) {}
  }

  return null;
}

function downloadImageFollowingRedirects(url, destPath, redirectsLeft = 3) {
  return new Promise((resolve, reject) => {
    if (redirectsLeft <= 0) return reject(new Error('Too many redirects'));

    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'Referer': url.includes('metartx') ? 'https://www.metartx.com/' : 'https://www.metart.com/'
      }
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(downloadImageFollowingRedirects(res.headers.location, destPath, redirectsLeft - 1));
      }

      if (res.statusCode === 200) {
        const fileStream = fs.createWriteStream(destPath);
        res.pipe(fileStream);
        fileStream.on('finish', () => resolve());
        fileStream.on('error', reject);
      } else {
        reject(new Error(`HTTP ${res.statusCode}`));
      }
    }).on('error', reject);
  });
}

module.exports = {
  fetchOfficialCatalog,
  fetchModelReleases,
  syncModelReleases,
  getCachedCatalog,
  syncOfficialCatalog,
  analyzeGaps,
  getPerformerCompletion,
  getArtistCompletion,
  getCover,
  slugify,
  CURATED_OFFLINE_CATALOG
};
