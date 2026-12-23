/**
 * MetArt & MetArtX Atelier Express Server (Port 3002)
 */
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const { db, seedIfEmpty } = require('./db');
const { scanAllMedia, getScanStatus } = require('./scanner');
const providers = require('./providers');

const auth = require('./auth');
const app = express();
app.disable('x-powered-by');
const cfgModule = require('./config');
const cfgData = cfgModule.getConfig ? cfgModule.getConfig() : {};
const PORT = parseInt(process.env.PORT || (cfgData.server && cfgData.server.port) || '3002', 10);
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
app.use(express.json());

// Serve client static files
app.use(express.static(path.join(__dirname, '..', 'client')));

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
      const percentages = [0.1, 0.25, 0.5, 0.75, 0.9];
      const pct = percentages[zoneIdx];

      const set = db.prepare('SELECT * FROM sets WHERE slug = ?').get(slug);
      if (set && set.file_path && fs.existsSync(set.file_path)) {
        const duration = set.video_duration || 300;
        const frameTime = Math.max(1, Math.floor(duration * pct));
        fs.mkdirSync(targetDir, { recursive: true });
        const { spawnSync } = require('child_process');
        spawnSync('ffmpeg', [
          '-y',
          '-ss', String(frameTime),
          '-i', set.file_path,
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
    } catch (err) {
      console.error('[MetArtArchive] On-demand scrub error:', err);
    }
  }

  next();
});

app.use('/cache', express.static(path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')))));

// Streaming media route with HTTP 206 Partial Content
app.get('/media/:sourceId/*path', (req, res) => {
  const configPath = path.join(__dirname, '..', 'config.json');
  if (!fs.existsSync(configPath)) return res.status(404).send('Config not found');
  
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const mp = (config.mediaPaths || []).find(p => p.id === req.params.sourceId);
  if (!mp || !fs.existsSync(mp.path)) return res.status(404).send('Media path not found');

  const rawPath = req.params.path;
  const rel = Array.isArray(rawPath) ? rawPath.join(path.sep) : (rawPath || '');
  const fullPath = path.join(mp.path, rel);
  if (!fs.existsSync(fullPath)) return res.status(404).send('File not found');

  const stat = fs.statSync(fullPath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = (end - start) + 1;
    const file = fs.createReadStream(fullPath, { start, end });
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': fullPath.endsWith('.mp4') ? 'video/mp4' : 'application/octet-stream',
    });
    file.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': fullPath.endsWith('.mp4') ? 'video/mp4' : 'application/octet-stream',
    });
    fs.createReadStream(fullPath).pipe(res);
  }
});


// ========================================================
// MetArt & MetArtX Dual-Brand Gap Analysis & Missing Sets
// ========================================================

function generateMetArtSvgPlaceholder(title, brand = 'metart', modelName = 'Muse') {
  const safeTitle = String(title || 'MetArt Exhibition').replace(/[<>&'"]/g, '');
  const safeBrand = brand === 'metartx' ? 'METARTX EXPLICIT CINEMA' : 'METART CLASSICAL FIGURE';
  const safeModel = String(modelName || 'Resident Muse').replace(/[<>&'"]/g, '');
  const accentColor = brand === 'metartx' ? '#a855f7' : '#d4af37';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320" width="100%" height="100%">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#14110e"/>
        <stop offset="50%" stop-color="#1a1510"/>
        <stop offset="100%" stop-color="#0a0806"/>
      </linearGradient>
      <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${accentColor}"/>
        <stop offset="100%" stop-color="#f59e0b"/>
      </linearGradient>
    </defs>
    <rect width="480" height="320" fill="url(#bg)"/>
    <rect x="20" y="20" width="440" height="280" fill="none" stroke="${accentColor}" stroke-width="1" opacity="0.25"/>
    <circle cx="240" cy="115" r="42" fill="none" stroke="url(#gold)" stroke-width="1.5" stroke-dasharray="4,4" opacity="0.6"/>
    <text x="240" y="122" font-family="'Cinzel', serif" font-size="20" font-weight="700" fill="${accentColor}" text-anchor="middle" letter-spacing="2">MA</text>
    <text x="240" y="190" font-family="'Cinzel', serif" font-size="16" font-weight="700" fill="#ffffff" text-anchor="middle" letter-spacing="1">${safeTitle}</text>
    <text x="240" y="218" font-family="system-ui, sans-serif" font-size="12" font-weight="600" fill="#9ca3af" text-anchor="middle" letter-spacing="1">${safeModel}</text>
    <rect x="155" y="242" width="170" height="24" rx="4" fill="rgba(212, 175, 55, 0.12)" stroke="${accentColor}" stroke-width="1" opacity="0.8"/>
    <text x="240" y="258" font-family="system-ui, sans-serif" font-size="10" font-weight="700" fill="${accentColor}" text-anchor="middle" letter-spacing="1">${safeBrand}</text>
  </svg>`;
}

// Missing Sets Gap Analysis endpoint
app.get('/api/catalog/missing', (req, res) => {
  try {
    const { brand, type, model, artist, limit, offset, search } = req.query;
    const gapResult = providers.metart.analyzeGaps(db, {
      brand: brand || 'all',
      type: type || 'all',
      modelSlug: model || null,
      artistSlug: artist || null
    });

    let items = gapResult.missingSets || [];
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(s =>
        (s.title && s.title.toLowerCase().includes(q)) ||
        (s.model_name && s.model_name.toLowerCase().includes(q)) ||
        (s.artist_name && s.artist_name.toLowerCase().includes(q))
      );
    }

    const total = items.length;
    const pLimit = limit === 'all' ? total : (limit ? parseInt(limit, 10) : 60);
    const pOffset = offset ? parseInt(offset, 10) : 0;

    res.json({
      total,
      vaultCount: gapResult.vaultCount,
      missingCount: gapResult.missingCount,
      completionPct: gapResult.completionPct,
      items: items.slice(pOffset, pOffset + pLimit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Unified Catalog Scope (Vault Sets + Missing Gaps)
app.get('/api/catalog/unified', (req, res) => {
  try {
    const { brand, type, search, sortBy, limit, offset, availability, model, modelSlug, artist, artistSlug } = req.query;
    const activeModel = model || modelSlug || null;
    const activeArtist = artist || artistSlug || null;
    const activeAvailability = availability || 'all';

    let vaultWhere = " WHERE s.is_gap = 0";
    const vaultParams = [];
    if (brand && brand !== 'all' && brand !== 'both') {
      vaultWhere += " AND s.brand = ?";
      vaultParams.push(brand);
    }
    if (type && type !== 'all') {
      vaultWhere += " AND s.type = ?";
      vaultParams.push(type);
    }
    if (activeModel) {
      vaultWhere += " AND (m.slug = ? OR m.id = ?)";
      vaultParams.push(activeModel, activeModel);
    }
    if (activeArtist) {
      vaultWhere += " AND (s.artist_id = ? OR LOWER(s.artist_name) = LOWER(?))";
      vaultParams.push(activeArtist, activeArtist);
    }
    if (search) {
      vaultWhere += " AND (s.title LIKE ? OR m.name LIKE ? OR s.artist_name LIKE ? OR s.shoot_location LIKE ?)";
      vaultParams.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const vaultSets = (activeAvailability === 'missing' || activeAvailability === 'gaps') ? [] : db.prepare(`
      SELECT s.*, m.name as model_name, m.country as model_country, m.slug as model_slug,
             a.name as artist_name, a.slug as artist_slug
      FROM sets s
      LEFT JOIN models m ON s.model_id = m.id
      LEFT JOIN artists a ON s.artist_id = a.id
      ${vaultWhere}
    `).all(...vaultParams);

    vaultSets.forEach(s => {
      s.in_vault = true;
      s.is_gap = 0;
    });

    const gapResult = providers.metart ? providers.metart.analyzeGaps(db, {
      brand: brand || 'all',
      type: type || 'all',
      modelSlug: activeModel,
      artistSlug: activeArtist
    }) : { missingSets: [], vaultCount: 0, missingCount: 0, total: 0 };

    let gapItems = (activeAvailability === 'vault' || activeAvailability === 'available') ? [] : (gapResult.missingSets || []);
    if (search) {
      const q = search.toLowerCase();
      gapItems = gapItems.filter(s =>
        (s.title && s.title.toLowerCase().includes(q)) ||
        (s.model_name && s.model_name.toLowerCase().includes(q)) ||
        (s.artist_name && s.artist_name.toLowerCase().includes(q)) ||
        (s.shoot_location && s.shoot_location.toLowerCase().includes(q))
      );
    }

    const merged = [...vaultSets, ...gapItems];

    // Sorting
    merged.sort((a, b) => {
      if (sortBy === 'oldest') {
        return (a.release_date || '').localeCompare(b.release_date || '');
      } else if (sortBy === 'shoot_date') {
        return (b.shoot_date || b.release_date || '').localeCompare(a.shoot_date || a.release_date || '');
      } else if (sortBy === 'shoot_date_asc') {
        return (a.shoot_date || a.release_date || '').localeCompare(b.shoot_date || b.release_date || '');
      } else if (sortBy === 'title') {
        return (a.title || '').localeCompare(b.title || '');
      } else if (sortBy === 'views') {
        return (b.views || 0) - (a.views || 0);
      } else if (sortBy === 'rating') {
        return (b.rating || 0) - (a.rating || 0);
      } else {
        // Default: newest
        return (b.release_date || '').localeCompare(a.release_date || '');
      }
    });

    const total = merged.length;
    const pLimit = limit === 'all' || limit === -1 ? total : (limit ? parseInt(limit, 10) : total);
    const pOffset = offset ? parseInt(offset, 10) : 0;
    const paginated = pLimit > 0 ? merged.slice(pOffset, pOffset + pLimit) : merged;

    res.json({
      total,
      vaultCount: gapResult.vaultCount,
      missingCount: gapResult.missingCount,
      completionPct: gapResult.completionPct,
      items: paginated,
      sets: paginated
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Gap Analysis Status & Dual-Brand Breakdown
app.get('/api/gap/status', (req, res) => {
  try {
    const brand = req.query.brand || 'all';
    const gap = providers.metart.analyzeGaps(db, { brand });
    const metartGap = providers.metart.analyzeGaps(db, { brand: 'metart' });
    const metartxGap = providers.metart.analyzeGaps(db, { brand: 'metartx' });

    res.json({
      total: gap.total,
      vaultCount: gap.vaultCount,
      vaultSets: gap.vaultCount,
      missingCount: gap.missingCount,
      missingSets: gap.missingCount,
      completionPct: gap.completionPct,
      metartGaps: metartGap.missingCount,
      metartxGaps: metartxGap.missingCount,
      officialCatalogTotal: gap.total,
      metart: { vaultSets: metartGap.vaultCount, missingSets: metartGap.missingCount },
      metartx: { vaultSets: metartxGap.vaultCount, missingSets: metartxGap.missingCount }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Official Catalog Sync (MetArt & MetArtX Open API)
app.post('/api/metadata/sync-official', async (req, res) => {
  try {
    const syncRes = await providers.metart.syncOfficialCatalog(db);
    res.json(syncRes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Performer Discography Completion
app.get('/api/models/:id/completion', (req, res) => {
  try {
    const comp = providers.metart.getPerformerCompletion(req.params.id, db);
    if (!comp) return res.status(404).json({ error: 'Resident muse not found' });
    res.json(comp);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Artist / Photographer Shoot Completion
app.get('/api/artists/:id/completion', (req, res) => {
  try {
    const comp = providers.metart.getArtistCompletion(req.params.id, db);
    if (!comp) return res.status(404).json({ error: 'Artist/photographer not found' });
    res.json(comp);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Missing Cover Proxy / Placeholder
app.get(['/api/gap/cover/:id', '/api/metart/cover/:id'], async (req, res) => {
  try {
    const coverInfo = await providers.metart.getCover(req.params.id);
    if (coverInfo && fs.existsSync(coverInfo.filePath)) {
      res.setHeader('Content-Type', coverInfo.mimeType || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      return res.sendFile(path.resolve(coverInfo.filePath));
    }

    const title = req.query.title || 'MetArt Masterwork';
    const brand = req.query.brand || 'metart';
    const model = req.query.model || 'Atelier Muse';
    const svg = generateMetArtSvgPlaceholder(title, brand, model);
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(svg);
  } catch (err) {
    res.status(500).send('Cover unavailable');
  }
});

// Stats endpoint for healthchecks & dashboard
app.get('/api/stats', (req, res) => {
  const totalSets = db.prepare("SELECT count(1) as c FROM sets WHERE is_gap = 0").get().c;
  const totalModels = db.prepare("SELECT count(1) as c FROM models").get().c;
  const totalArtists = db.prepare("SELECT count(1) as c FROM artists").get().c;
  const metartSets = db.prepare("SELECT count(1) as c FROM sets WHERE brand = 'metart' AND is_gap = 0").get().c;
  const metartxSets = db.prepare("SELECT count(1) as c FROM sets WHERE brand = 'metartx' AND is_gap = 0").get().c;
  const totalGaps = db.prepare("SELECT count(1) as c FROM sets WHERE is_gap = 1").get().c;
  
  res.json({
    name: 'MetArt & MetArtX Atelier',
    port: PORT,
    totalSets,
    totalModels,
    totalArtists,
    metartSets,
    metartxSets,
    totalGaps,
    status: 'online'
  });
});

// Sets catalog endpoint with brand, type, search, gap, model, and artist filtering, plus pagination
app.get('/api/sets', (req, res) => {
  const { brand, type, search, scope, model, artist, limit, offset, page } = req.query;
  const activeScope = scope || 'vault';
  const limitNum = Math.max(1, parseInt(limit, 10) || 12);
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const offsetNum = offset !== undefined ? Math.max(0, parseInt(offset, 10) || 0) : (pageNum - 1) * limitNum;

  // 1. GAP-ONLY SCOPE: Return official catalog missing releases
  if (activeScope === 'gaps') {
    const gapResult = providers.metart ? providers.metart.analyzeGaps(db, {
      brand: brand || 'all',
      type: type || 'all',
      modelSlug: model || null,
      artistSlug: artist || null
    }) : { missingSets: [] };

    let items = gapResult.missingSets || [];
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(s =>
        (s.title && s.title.toLowerCase().includes(q)) ||
        (s.model_name && s.model_name.toLowerCase().includes(q)) ||
        (s.artist_name && s.artist_name.toLowerCase().includes(q)) ||
        (s.shoot_location && s.shoot_location.toLowerCase().includes(q))
      );
    }
    const total = items.length;
    const paginated = items.slice(offsetNum, offsetNum + limitNum);
    return res.json({
      sets: paginated,
      total,
      page: pageNum,
      pageSize: limitNum,
      offset: offsetNum,
      hasMore: offsetNum + paginated.length < total
    });
  }

  // 2. UNIFIED SCOPE: Return vault sets + missing gaps combined
  if (activeScope === 'all') {
    let whereSql = " WHERE 1=1";
    const params = [];
    if (brand && brand !== 'both') {
      whereSql += " AND s.brand = ?";
      params.push(brand);
    }
    if (type) {
      whereSql += " AND s.type = ?";
      params.push(type);
    }
    if (model) {
      whereSql += " AND (m.slug = ? OR m.id = ?)";
      params.push(model, model);
    }
    if (artist) {
      whereSql += " AND (s.artist_id = ? OR LOWER(s.artist_name) = LOWER(?))";
      params.push(artist, artist);
    }
    if (search) {
      whereSql += " AND (s.title LIKE ? OR m.name LIKE ? OR s.artist_name LIKE ? OR s.shoot_location LIKE ?)";
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const vaultSets = db.prepare(`
      SELECT s.*, m.name as model_name, m.country as model_country, m.slug as model_slug
      FROM sets s
      LEFT JOIN models m ON s.model_id = m.id
      ${whereSql}
    `).all(...params);

    const gapResult = providers.metart ? providers.metart.analyzeGaps(db, {
      brand: brand || 'all',
      type: type || 'all',
      modelSlug: model || null,
      artistSlug: artist || null
    }) : { missingSets: [] };

    let gapItems = gapResult.missingSets || [];
    if (search) {
      const q = search.toLowerCase();
      gapItems = gapItems.filter(s =>
        (s.title && s.title.toLowerCase().includes(q)) ||
        (s.model_name && s.model_name.toLowerCase().includes(q)) ||
        (s.artist_name && s.artist_name.toLowerCase().includes(q)) ||
        (s.shoot_location && s.shoot_location.toLowerCase().includes(q))
      );
    }

    const merged = [...vaultSets, ...gapItems];
    merged.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));

    const total = merged.length;
    const paginated = merged.slice(offsetNum, offsetNum + limitNum);

    return res.json({
      sets: paginated,
      total,
      page: pageNum,
      pageSize: limitNum,
      offset: offsetNum,
      hasMore: offsetNum + paginated.length < total
    });
  }

  // 3. VAULT-ONLY SCOPE (Default): Query SQLite archive directly
  let whereSql = " WHERE s.is_gap = 0";
  const params = [];

  if (brand && brand !== 'both') {
    whereSql += " AND s.brand = ?";
    params.push(brand);
  }
  if (type) {
    whereSql += " AND s.type = ?";
    params.push(type);
  }
  if (model) {
    whereSql += " AND (m.slug = ? OR m.id = ?)";
    params.push(model, model);
  }
  if (artist) {
    whereSql += " AND (s.artist_id = ? OR LOWER(s.artist_name) = LOWER(?))";
    params.push(artist, artist);
  }
  if (search) {
    whereSql += " AND (s.title LIKE ? OR m.name LIKE ? OR s.artist_name LIKE ? OR s.shoot_location LIKE ?)";
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }

  const countSql = `
    SELECT count(1) as total
    FROM sets s
    LEFT JOIN models m ON s.model_id = m.id
    ${whereSql}
  `;
  const total = db.prepare(countSql).get(...params).total;

  let querySql = `
    SELECT s.*, m.name as model_name, m.country as model_country, m.slug as model_slug
    FROM sets s
    LEFT JOIN models m ON s.model_id = m.id
    ${whereSql}
    ORDER BY s.release_date DESC
  `;

  if (limit) {
    querySql += " LIMIT ? OFFSET ?";
    const sets = db.prepare(querySql).all(...params, limitNum, offsetNum);
    return res.json({
      sets,
      total,
      page: pageNum,
      pageSize: limitNum,
      offset: offsetNum,
      hasMore: offsetNum + sets.length < total
    });
  }

  const sets = db.prepare(querySql).all(...params);
  res.json(sets);
});

// Single Set Details endpoint

app.get('/api/sets/:id', (req, res) => {
  const set = db.prepare(`
    SELECT s.*, m.name as model_name, m.country as model_country, m.birthdate as model_birthdate, m.slug as model_slug,
           a.camera_body as default_camera, a.lens_spec as default_lens, a.slug as artist_slug
    FROM sets s
    LEFT JOIN models m ON s.model_id = m.id
    LEFT JOIN artists a ON s.artist_id = a.id
    WHERE s.id = ? OR s.slug = ?
  `).get(req.params.id, req.params.id);
  if (!set) return res.status(404).json({ error: 'Exhibition set not found' });

  // Get media items
  const items = db.prepare("SELECT * FROM media_items WHERE set_id = ? ORDER BY sort_order ASC").all(set.id);
  
  // Get other sets featuring the same muse
  const relatedSets = set.model_id ? db.prepare(`
    SELECT id, title, slug, brand, cover_image, release_date, type, photo_count, video_duration
    FROM sets
    WHERE model_id = ? AND id != ?
    ORDER BY release_date DESC
    LIMIT 6
  `).all(set.model_id, set.id) : [];

  res.json({ ...set, items, relatedSets });
});

// Models directory endpoints
app.get('/api/models', (req, res) => {
  const search = req.query.search;
  let sql = `
    SELECT m.*,
      (SELECT COUNT(1) FROM sets s WHERE s.model_id = m.id AND s.is_gap = 0) as vault_count,
      (SELECT COUNT(1) FROM sets s WHERE s.model_id = m.id AND s.is_gap = 1) as gap_count,
      (SELECT COUNT(1) FROM sets s WHERE s.model_id = m.id) as total_shoots
    FROM models m
  `;
  const params = [];
  if (search) {
    sql += " WHERE m.name LIKE ? OR m.country LIKE ? OR m.bio LIKE ? OR m.aliases LIKE ?";
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  sql += " ORDER BY m.favorite DESC, m.set_count DESC, m.name ASC";
  const models = db.prepare(sql).all(...params);
  res.json(models);
});

function buildModelDossierResponse(modelIdOrSlug) {
  const model = db.prepare("SELECT * FROM models WHERE id = ? OR slug = ?").get(modelIdOrSlug, modelIdOrSlug);
  if (!model) return null;

  const vaultSets = db.prepare(`
    SELECT s.*, m.name as model_name, m.slug as model_slug,
           a.name as artist_name_ref, a.slug as artist_slug, a.camera_body as artist_camera, a.lens_spec as artist_lens
    FROM sets s
    LEFT JOIN models m ON s.model_id = m.id
    LEFT JOIN artists a ON s.artist_id = a.id
    WHERE s.model_id = ?
    ORDER BY s.release_date DESC
  `).all(model.id);

  let comp = null;
  if (providers.metart) {
    try {
      comp = providers.metart.getPerformerCompletion(model.slug || model.name, db);
    } catch (_) {}
  }

  const missingSets = (comp && comp.missingSets) ? comp.missingSets : [];
  const sets = [...vaultSets, ...missingSets];
  sets.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));

  const collaborators = db.prepare(`
    SELECT a.id, a.name, a.slug, a.camera_body, a.lens_spec, COUNT(s.id) as shoot_count
    FROM sets s
    JOIN artists a ON s.artist_id = a.id
    WHERE s.model_id = ?
    GROUP BY a.id
    ORDER BY shoot_count DESC, a.name ASC
  `).all(model.id);

  const vaultCount = comp ? comp.vaultCount : vaultSets.length;
  const gapCount = comp ? comp.missingCount : missingSets.length;
  const totalShoots = comp ? comp.totalCount : sets.length;
  const completionPct = comp ? comp.completionPct : (totalShoots > 0 ? Math.round((vaultCount / totalShoots) * 100) : 100);

  const metartCount = sets.filter(s => s.brand === 'metart').length;
  const metartxCount = sets.filter(s => s.brand === 'metartx').length;
  const photoSetCount = sets.filter(s => s.type === 'photos').length;
  const videoCount = sets.filter(s => s.type === 'video').length;
  const totalPhotos = sets.reduce((acc, s) => acc + (s.photo_count || 0), 0);
  const totalVideoDuration = sets.reduce((acc, s) => acc + (s.video_duration || 0), 0);

  const ratedSets = sets.filter(s => typeof s.rating === 'number' && s.rating > 0);
  const avgRating = ratedSets.length > 0
    ? Number((ratedSets.reduce((acc, s) => acc + s.rating, 0) / ratedSets.length).toFixed(2))
    : 5.0;

  const releaseDates = sets.map(s => s.release_date).filter(Boolean).sort();
  const debutDate = releaseDates.length > 0 ? releaseDates[0] : null;
  const latestDate = releaseDates.length > 0 ? releaseDates[releaseDates.length - 1] : null;
  const locations = [...new Set(sets.map(s => s.shoot_location).filter(Boolean))];

  return {
    ...model,
    vaultCount,
    gapCount,
    totalShoots,
    completionPct,
    stats: {
      vaultCount,
      gapCount,
      totalShoots,
      completionPct,
      metartCount,
      metartxCount,
      photoSetCount,
      videoCount,
      totalPhotos,
      totalVideoDuration,
      avgRating,
      debutDate,
      latestDate,
      locations
    },
    collaborators,
    sets
  };
}

app.get('/api/models/:id', (req, res) => {
  const dossier = buildModelDossierResponse(req.params.id);
  if (!dossier) return res.status(404).json({ error: 'Resident muse not found' });
  res.json(dossier);
});

app.put('/api/models/:id', (req, res) => {
  const model = db.prepare("SELECT * FROM models WHERE id = ? OR slug = ?").get(req.params.id, req.params.id);
  if (!model) return res.status(404).json({ error: 'Resident muse not found' });

  const {
    country,
    birthdate,
    measurements,
    height,
    hair_color,
    eye_color,
    aliases,
    bio,
    favorite
  } = req.body || {};

  db.prepare(`
    UPDATE models
    SET country = COALESCE(?, country),
        birthdate = COALESCE(?, birthdate),
        measurements = COALESCE(?, measurements),
        height = COALESCE(?, height),
        hair_color = COALESCE(?, hair_color),
        eye_color = COALESCE(?, eye_color),
        aliases = COALESCE(?, aliases),
        bio = COALESCE(?, bio),
        favorite = COALESCE(?, favorite)
    WHERE id = ?
  `).run(
    country !== undefined ? country : null,
    birthdate !== undefined ? birthdate : null,
    measurements !== undefined ? measurements : null,
    height !== undefined ? height : null,
    hair_color !== undefined ? hair_color : null,
    eye_color !== undefined ? eye_color : null,
    aliases !== undefined ? aliases : null,
    bio !== undefined ? bio : null,
    favorite !== undefined ? (favorite ? 1 : 0) : null,
    model.id
  );

  const updated = buildModelDossierResponse(model.id);
  res.json({ status: 'updated', model: updated });
});

app.post('/api/models/:id/sync', async (req, res) => {
  const model = db.prepare("SELECT * FROM models WHERE id = ? OR slug = ?").get(req.params.id, req.params.id);
  if (!model) return res.status(404).json({ error: 'Resident muse not found' });

  try {
    const { lookupPerformer } = require('./providers/performers');
    const external = await lookupPerformer(model.name);

    const countryMap = {
      FR: 'France',
      UA: 'Ukraine',
      CZ: 'Czech Republic',
      IT: 'Italy',
      SK: 'Slovakia',
      DE: 'Germany',
      RU: 'Russia',
      US: 'United States',
      GB: 'United Kingdom'
    };

    const resolvedCountry = external
      ? (countryMap[external.country] || external.country || model.country)
      : model.country;

    const resolvedAliases = external && Array.isArray(external.aliases) && external.aliases.length > 0
      ? external.aliases.join(', ')
      : model.aliases;

    const resolvedHeight = external && external.height
      ? (String(external.height).includes('cm') ? String(external.height) : `${external.height} cm`)
      : (model.height || '170 cm (5\'7")');

    db.prepare(`
      UPDATE models
      SET country = COALESCE(NULLIF(?, ''), country),
          birthdate = COALESCE(NULLIF(?, ''), birthdate),
          measurements = COALESCE(NULLIF(?, ''), measurements),
          height = COALESCE(NULLIF(?, ''), height),
          hair_color = COALESCE(NULLIF(?, ''), hair_color),
          eye_color = COALESCE(NULLIF(?, ''), eye_color),
          aliases = COALESCE(NULLIF(?, ''), aliases)
      WHERE id = ?
    `).run(
      resolvedCountry || '',
      (external && external.birthdate) || '',
      (external && external.measurements) || '',
      resolvedHeight || '',
      (external && external.hair_color) || '',
      (external && external.eye_color) || '',
      resolvedAliases || '',
      model.id
    );

    if (providers.metart && typeof providers.metart.syncModelReleases === 'function') {
      try {
        await providers.metart.syncModelReleases(model.name, db);
      } catch (e) {
        console.warn('[Sync Muse] Catalog sync error:', e.message);
      }
    }

    const updated = buildModelDossierResponse(model.id);
    res.json({
      status: 'synced',
      source: (external && external.source) || 'Atelier Curatorial Index',
      model: updated
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Artists directory endpoints
app.get('/api/artists', (req, res) => {
  const search = req.query.search;
  let sql = "SELECT * FROM artists";
  const params = [];
  if (search) {
    sql += " WHERE name LIKE ? OR camera_body LIKE ? OR bio LIKE ?";
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  sql += " ORDER BY shoot_count DESC, name ASC";
  const artists = db.prepare(sql).all(...params);
  res.json(artists);
});

app.get('/api/artists/:id', (req, res) => {
  const artist = db.prepare("SELECT * FROM artists WHERE id = ? OR slug = ?").get(req.params.id, req.params.id);
  if (!artist) return res.status(404).json({ error: 'Artist/photographer not found' });

  const sets = db.prepare(`
    SELECT s.*, m.name as model_name, m.slug as model_slug
    FROM sets s
    LEFT JOIN models m ON s.model_id = m.id
    WHERE s.artist_id = ? OR LOWER(s.artist_name) = LOWER(?)
    ORDER BY s.release_date DESC
  `).all(artist.id, artist.name);

  res.json({
    ...artist,
    sets
  });
});

// Settings & Config API
app.get('/api/config', (req, res) => {
  const configPath = path.join(__dirname, '..', 'config.json');
  if (fs.existsSync(configPath)) {
    try {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return res.json(config);
    } catch (e) {}
  }
  res.json({
    server: { port: PORT, host: HOST },
    mediaPaths: [
      { id: 'metart-photos', name: 'MetArt Fine-Art Photo Sets', path: './media/metart', enabled: true, watch: true },
      { id: 'metartx-cinema', name: 'MetArtX 4K Cinema Releases', path: './media/metartx', enabled: true, watch: true }
    ],
    gallery: { name: 'METART ATELIER', tagline: 'Fine-Art figure studies & erotic cinema archive', defaultBrand: 'both', theme: 'metart-bronze' }
  });
});

app.post('/api/config', (req, res) => {
  const configPath = path.join(__dirname, '..', 'config.json');
  try {
    fs.writeFileSync(configPath, JSON.stringify(req.body, null, 2), 'utf8');
    res.json({ success: true, message: 'Settings saved successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Database recreate API
app.post('/api/database/recreate', auth.requireAdminIfConfigured, (req, res) => {
  try {
    db.exec("DELETE FROM media_items; DELETE FROM set_models; DELETE FROM sets; DELETE FROM models; DELETE FROM artists;");
    seedIfEmpty();
    scanAllMedia();
    res.json({ success: true, message: 'Database recreated and refreshed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Manual trigger scan
app.get('/api/scan/status', (req, res) => {
  res.json(typeof getScanStatus === 'function' ? getScanStatus() : { isScanRunning: false });
});

app.post('/api/scan', (req, res) => {
  try {
    scanAllMedia();
    res.json({ success: true, message: 'Library scan finished successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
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
  attachEcosystemBridge(app, { folder: 'MetArtArchive' });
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

app.listen(PORT, HOST, () => {
  console.log(`[MetArt] Atelier server listening on http://${HOST}:${PORT}`);
  seedIfEmpty();
});
