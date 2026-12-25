/**
 * StudioSites Shared Dynamic Profile Pictures Service
 * Provides:
 *  - GET /api/performers/:slug/portraits?source=all|local|covers&limit=all|<n>
 *  - GET /css/dynamic_portraits.css
 *  - GET /js/dynamic_portraits.js
 *
 * Works across all 9 StudioSites vaults using built-in node:sqlite (read-only)
 * plus cached official catalog metadata when available.
 */

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const ALLOWED_LOCAL_PREFIXES = [
  '/media/',
  '/cache/',
  '/api/',
  '/assets/',
  '/thumbs/',
  '/covers/',
  '/images/',
  '/photos/'
];

const catalogCacheByPath = new Map();

function slugifyName(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Validates and normalizes candidate portrait URLs.
 * Allows safe same-origin media/API paths or strict https:// URLs.
 * Rejects javascript:, data:, vbscript:, protocol-relative //, and traversal segments.
 */
function sanitizePortraitUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('//')
  ) {
    return null;
  }

  if (trimmed.startsWith('/')) {
    // Reject path traversal
    const pathOnly = trimmed.split(/[?#]/)[0];
    if (pathOnly.includes('..') || pathOnly.includes('\\')) return null;
    const hasAllowedPrefix = ALLOWED_LOCAL_PREFIXES.some((prefix) => lower.startsWith(prefix));
    if (!hasAllowedPrefix) return null;
    return trimmed;
  }

  if (lower.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' || !parsed.hostname) return null;
      if (parsed.username || parsed.password) return null;
      return parsed.href;
    } catch (_) {
      return null;
    }
  }

  return null;
}

function isPlaceholderUrl(url) {
  if (!url) return true;
  const lower = url.toLowerCase();
  return (
    lower.includes('default.webp') ||
    lower.includes('default.svg') ||
    lower.includes('placeholder')
  );
}

function getTableColumns(db, tableName) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tableName)) return new Set();
  try {
    const rows = db.prepare(`PRAGMA table_info(${tableName})`).all();
    return new Set(rows.map((r) => r.name));
  } catch (_) {
    return new Set();
  }
}

function getExistingTables(db) {
  try {
    const rows = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    return new Set(rows.map((r) => r.name));
  } catch (_) {
    return new Set();
  }
}

function readJsonCached(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const stat = fs.statSync(filePath);
    const cached = catalogCacheByPath.get(filePath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
      return cached.data;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(raw);
    catalogCacheByPath.set(filePath, { mtimeMs: stat.mtimeMs, data });
    return data;
  } catch (_) {
    return null;
  }
}

function findVaultDbPath(studioDir) {
  if (process.env.DB_PATH && fs.existsSync(process.env.DB_PATH)) return process.env.DB_PATH;
  const dataDir = process.env.DATA_DIR || path.join(studioDir, 'data');
  if (!fs.existsSync(dataDir)) return null;
  const preferred = [
    'library.sqlite',
    'vault.sqlite',
    'archive.sqlite',
    'studio.sqlite',
    'database.sqlite',
    'itc.sqlite',
    'cinema.sqlite',
    'penthouse.sqlite'
  ];
  for (const name of preferred) {
    const full = path.join(dataDir, name);
    if (fs.existsSync(full)) return full;
  }
  try {
    const files = fs.readdirSync(dataDir);
    const sqliteFile = files.find((f) => f.endsWith('.sqlite') || f.endsWith('.db'));
    if (sqliteFile) return path.join(dataDir, sqliteFile);
  } catch (_) {}
  return null;
}

function collectCatalogFrames(studioDir, folder, slug, sourceMode, addFrame) {
  if (sourceMode !== 'all' && sourceMode !== 'covers') return;

  const targetSlug = slugifyName(slug);
  if (!targetSlug) return;

  // AdultSite official catalog metadata cache (itc_models.json + collections.json)
  const metadataDir = path.join(studioDir, 'cache', 'metadata');
  const collectionsPath = path.join(metadataDir, 'collections.json');
  const parsed = readJsonCached(collectionsPath);
  const collections = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.collections)
      ? parsed.collections
      : Array.isArray(parsed?.items)
        ? parsed.items
        : [];

  if (collections.length > 0 && folder === 'AdultSite') {
    const itcModelsPath = path.join(metadataDir, 'itc_models.json');
    const parsedModels = readJsonCached(itcModelsPath);
    const itcModels = Array.isArray(parsedModels)
      ? parsedModels
      : Array.isArray(parsedModels?.models)
        ? parsedModels.models
        : [];

    const matchedModelIds = new Set();
    for (const m of itcModels) {
      if (!m || m.id == null) continue;
      if (
        slugifyName(m.name) === targetSlug ||
        String(m.id) === targetSlug ||
        `itc-model-${m.id}` === targetSlug
      ) {
        matchedModelIds.add(Number(m.id));
      }
    }

    const matches = [];
    for (const c of collections) {
      if (!c) continue;
      let isMatch = false;

      if (Array.isArray(c.models)) {
        for (const m of c.models) {
          if (typeof m === 'string' && slugifyName(m) === targetSlug) {
            isMatch = true;
            break;
          } else if (m && typeof m === 'object') {
            if (m.id != null && matchedModelIds.has(Number(m.id))) {
              isMatch = true;
              break;
            }
            if ((m.slug && slugifyName(m.slug) === targetSlug) || (m.name && slugifyName(m.name) === targetSlug)) {
              isMatch = true;
              break;
            }
          }
        }
      }

      if (!isMatch) {
        const directNames = [c.model, c.performer, c.model_slug].filter((v) => typeof v === 'string');
        if (directNames.some((n) => slugifyName(n) === targetSlug)) {
          isMatch = true;
        }
      }

      if (!isMatch) continue;
      const setNum = Number(c.id || c.set_number || 0);
      if (setNum > 0) {
        matches.push({
          setNum,
          title: c.title || `Set #${setNum}`,
          date: c.releaseDate || c.date || c.release_date || c.shootDate || ''
        });
      }
    }

    matches.sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.setNum - a.setNum);

    for (const m of matches) {
      if (sourceMode === 'all') {
        addFrame({
          url: `/api/itc/portrait/${m.setNum}`,
          source: 'catalog',
          aspect: 'portrait',
          label: `${m.title} — Portrait`,
          set_number: m.setNum
        });
      } else {
        addFrame({
          url: `/api/itc/cover/${m.setNum}`,
          source: 'catalog',
          aspect: 'landscape',
          label: m.title,
          set_number: m.setNum
        });
      }
    }
  }
}

/**
 * Resolves a deduplicated, sanitized dynamic portrait pool for a performer.
 */
function resolvePerformerPortraits({
  folder = 'AdultSite',
  studio = null,
  dbPath = null,
  studioSitesRoot = path.resolve(__dirname, '..'),
  slug = '',
  sourceMode = 'all',
  limit = 'all'
} = {}) {
  const normalizedMode = ['all', 'local', 'covers'].includes(String(sourceMode || '').toLowerCase())
    ? String(sourceMode).toLowerCase()
    : 'all';
  const rawLimit = String(limit ?? '').trim().toLowerCase();
  const maxFrames = (!rawLimit || rawLimit === 'all' || rawLimit === '0')
    ? 200
    : Math.max(1, Math.min(200, Number.parseInt(rawLimit, 10) || 200));
  const cleanSlug = String(slug || '').trim();
  const studioDir = path.join(studioSitesRoot, folder);

  const frames = [];
  const seen = new Set();
  const fallbackPlaceholders = [];

  const addFrame = (entry) => {
    if (!entry || !entry.url) return;
    const safeUrl = sanitizePortraitUrl(entry.url);
    if (!safeUrl || seen.has(safeUrl)) return;
    seen.add(safeUrl);

    const frame = {
      url: safeUrl,
      source: entry.source || 'cover',
      aspect: entry.aspect || 'portrait',
      label: String(entry.label || '').trim().slice(0, 140) || 'Portrait',
      ...(entry.set_number ? { set_number: Number(entry.set_number) } : {})
    };

    if (isPlaceholderUrl(safeUrl)) {
      fallbackPlaceholders.push(frame);
      return;
    }
    frames.push(frame);
  };

  if (!cleanSlug) {
    return {
      slug: '',
      vault: studio?.id || folder,
      sourceMode: normalizedMode,
      total: 0,
      frames: []
    };
  }

  const resolvedDbPath = dbPath || findVaultDbPath(studioDir);
  const performerTable = studio?.performerTable || 'models';
  const releaseTable = studio?.releaseTable || 'sets';

  if (resolvedDbPath && fs.existsSync(resolvedDbPath)) {
    let db = null;
    try {
      db = new DatabaseSync(resolvedDbPath, { readOnly: true });
      const tables = getExistingTables(db);

      if (tables.has(performerTable)) {
        const pCols = getTableColumns(db, performerTable);
        const whereParts = [];
        const params = [];
        if (pCols.has('slug')) {
          whereParts.push('LOWER(slug) = LOWER(?)');
          params.push(cleanSlug);
        }
        if (pCols.has('name')) {
          whereParts.push('LOWER(name) = LOWER(?)');
          params.push(cleanSlug.replace(/-/g, ' '));
        }
        if (pCols.has('id')) {
          whereParts.push('CAST(id AS TEXT) = ?');
          params.push(cleanSlug);
        }

        let performer = null;
        if (whereParts.length > 0) {
          performer = db
            .prepare(`SELECT * FROM ${performerTable} WHERE ${whereParts.join(' OR ')} LIMIT 1`)
            .get(...params);
        }

        if (performer) {
          // 1. Primary portrait/avatar anchor
          if (performer.portrait_url) {
            addFrame({
              url: performer.portrait_url,
              source: 'avatar',
              aspect: 'portrait',
              label: `${performer.name || cleanSlug} — Primary Portrait`
            });
          }
          if (performer.avatar_url) {
            addFrame({
              url: performer.avatar_url,
              source: 'avatar',
              aspect: 'portrait',
              label: `${performer.name || cleanSlug} — Profile`
            });
          }

          // 2. Local portrait stills (when mode allows stills)
          if (normalizedMode === 'all' || normalizedMode === 'local') {
            if (tables.has('media_items') && tables.has('set_models')) {
              const miCols = getTableColumns(db, 'media_items');
              const orderCols = [];
              if (miCols.has('height') && miCols.has('width')) {
                orderCols.push('CASE WHEN mi.height > mi.width THEN 0 ELSE 1 END');
              }
              if (miCols.has('order_index')) orderCols.push('mi.order_index ASC');
              const orderSql = orderCols.length ? `ORDER BY ${orderCols.join(', ')}` : '';
              const titleJoin = tables.has('sets') ? 'LEFT JOIN sets s ON s.id = mi.set_id' : '';
              const titleSelect = tables.has('sets') ? ', s.title AS set_title, s.set_number AS set_number' : '';
              const urlExpr = miCols.has('thumb_path') && miCols.has('relative_path')
                ? 'COALESCE(NULLIF(mi.relative_path, \'\'), mi.thumb_path) AS url'
                : miCols.has('relative_path')
                  ? 'mi.relative_path AS url'
                  : 'mi.thumb_path AS url';
              const dimSelect = miCols.has('width') && miCols.has('height') ? ', mi.width, mi.height' : '';

              try {
                const stillRows = db.prepare(`
                  SELECT ${urlExpr}${dimSelect}${titleSelect}
                  FROM media_items mi
                  JOIN set_models sm ON mi.set_id = sm.set_id
                  ${titleJoin}
                  WHERE sm.model_id = ? AND mi.type = 'photo'
                  ${orderSql}
                  LIMIT 16
                `).all(performer.id);

                for (const row of stillRows) {
                  const isPortrait = row.height && row.width ? Number(row.height) >= Number(row.width) : true;
                  addFrame({
                    url: row.url,
                    source: 'still',
                    aspect: isPortrait ? 'portrait' : 'landscape',
                    label: row.set_title ? `${row.set_title} — Still` : 'Local Still',
                    set_number: row.set_number
                  });
                }
              } catch (_) {}
            } else if (tables.has('photos')) {
              const phCols = getTableColumns(db, 'photos');
              const urlCol = phCols.has('relative_path')
                ? 'p.relative_path'
                : phCols.has('url')
                  ? 'p.url'
                  : phCols.has('thumb_path')
                    ? 'p.thumb_path'
                    : null;
              if (urlCol) {
                try {
                  let photoRows = [];
                  if (tables.has('scene_roommates') && phCols.has('scene_id')) {
                    photoRows = db.prepare(`
                      SELECT ${urlCol} AS url FROM photos p
                      JOIN scene_roommates sr ON p.scene_id = sr.scene_id
                      WHERE sr.roommate_id = ? LIMIT 14
                    `).all(performer.id);
                  } else if (tables.has('photosets') && phCols.has('photoset_id')) {
                    const psCols = getTableColumns(db, 'photosets');
                    if (psCols.has('pet_id')) {
                      photoRows = db.prepare(`
                        SELECT ${urlCol} AS url FROM photos p
                        JOIN photosets ps ON p.photoset_id = ps.id
                        WHERE ps.pet_id = ? LIMIT 14
                      `).all(performer.id);
                    }
                  }
                  for (const row of photoRows) {
                    addFrame({
                      url: row.url,
                      source: 'still',
                      aspect: 'portrait',
                      label: `${performer.name || cleanSlug} — Still`
                    });
                  }
                } catch (_) {}
              }
            }
          }

          // 3. Local release covers across vault schemas
          if (tables.has(releaseTable)) {
            const rCols = getTableColumns(db, releaseTable);
            const coverCol = rCols.has('cover_image')
              ? 'r.cover_image'
              : rCols.has('poster_url')
                ? 'r.poster_url'
                : rCols.has('cover_url')
                  ? 'r.cover_url'
                  : null;
            const titleCol = rCols.has('title') ? 'r.title' : "''";
            const numCol = rCols.has('set_number') ? 'r.set_number' : 'NULL';
            const orderCol = rCols.has('release_date') ? 'r.release_date DESC, r.id DESC' : 'r.id DESC';

            if (coverCol) {
              let releaseRows = [];
              try {
                if (releaseTable === 'sets' && tables.has('set_models')) {
                  releaseRows = db.prepare(`
                    SELECT ${coverCol} AS cover, ${titleCol} AS title, ${numCol} AS set_number
                    FROM sets r
                    JOIN set_models sm ON r.id = sm.set_id
                    WHERE sm.model_id = ?
                    ORDER BY ${orderCol}
                    LIMIT 200
                  `).all(performer.id);
                } else if (releaseTable === 'movies' && tables.has('movie_performers')) {
                  releaseRows = db.prepare(`
                    SELECT ${coverCol} AS cover, ${titleCol} AS title, NULL AS set_number
                    FROM movies r
                    JOIN movie_performers mp ON r.id = mp.movie_id
                    WHERE mp.performer_id = ?
                    ORDER BY ${orderCol}
                    LIMIT 200
                  `).all(performer.id);
                } else if (releaseTable === 'scenes' && tables.has('scene_roommates')) {
                  releaseRows = db.prepare(`
                    SELECT ${coverCol} AS cover, ${titleCol} AS title, NULL AS set_number
                    FROM scenes r
                    JOIN scene_roommates sr ON r.id = sr.scene_id
                    WHERE sr.roommate_id = ?
                    ORDER BY ${orderCol}
                    LIMIT 200
                  `).all(performer.id);
                } else if (releaseTable === 'photosets' && rCols.has('pet_id')) {
                  releaseRows = db.prepare(`
                    SELECT ${coverCol} AS cover, ${titleCol} AS title, NULL AS set_number
                    FROM photosets r
                    WHERE r.pet_id = ?
                    ORDER BY ${orderCol}
                    LIMIT 200
                  `).all(performer.id);
                }
              } catch (_) {}

              for (const row of releaseRows) {
                if (row.cover) {
                  addFrame({
                    url: row.cover,
                    source: 'cover',
                    aspect: 'landscape',
                    label: row.title || 'Release Cover',
                    set_number: row.set_number
                  });
                }
                if (folder === 'AdultSite' && row.set_number && Number(row.set_number) > 0 && normalizedMode === 'all') {
                  addFrame({
                    url: `/api/itc/portrait/${row.set_number}`,
                    source: 'catalog',
                    aspect: 'portrait',
                    label: row.title ? `${row.title} — Portrait` : `Set #${row.set_number}`,
                    set_number: row.set_number
                  });
                }
              }
            }
          }

          if (performer.banner_url) {
            addFrame({
              url: performer.banner_url,
              source: 'avatar',
              aspect: 'landscape',
              label: `${performer.name || cleanSlug} — Banner`
            });
          }
        }
      }
    } catch (_) {
      // Fail gracefully into catalog fallback
    } finally {
      try {
        if (db) db.close();
      } catch (_) {}
    }
  }

  // 4. Official catalog previews (local cache JSON)
  collectCatalogFrames(studioDir, folder, cleanSlug, normalizedMode, addFrame);

  const finalFrames = frames.length > 0
    ? frames.slice(0, maxFrames)
    : fallbackPlaceholders.slice(0, 1);

  return {
    slug: cleanSlug,
    vault: studio?.id || folder,
    sourceMode: normalizedMode,
    total: finalFrames.length,
    frames: finalFrames
  };
}

function attachDynamicPortraitsRoutes(app, { folder, studio, studioSitesRoot }) {
  app.get('/css/dynamic_portraits.css', (_req, res) => {
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
    res.sendFile(path.join(__dirname, 'dynamic_portraits.css'));
  });

  app.get('/js/dynamic_portraits.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.sendFile(path.join(__dirname, 'dynamic_portraits.js'));
  });

  app.get('/api/performers/:slug/portraits', (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!slug || slug.length > 160) {
      return res.status(400).json({ error: 'Invalid performer slug' });
    }
    const sourceMode = String(req.query.source || 'all').toLowerCase();
    const limit = req.query.limit !== undefined ? String(req.query.limit) : 'all';

    try {
      const payload = resolvePerformerPortraits({
        folder,
        studio,
        studioSitesRoot,
        slug,
        sourceMode,
        limit
      });
      res.set('Cache-Control', 'private, max-age=120');
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to resolve performer portraits' });
    }
  });
}

module.exports = {
  sanitizePortraitUrl,
  resolvePerformerPortraits,
  attachDynamicPortraitsRoutes,
  slugifyName
};
