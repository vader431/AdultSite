/**
 * StudioSites Shared Studio-Only Performer Age Progression Timeline Service
 * Provides:
 *  - GET /api/performers/:slug/age-timeline
 *  - GET /css/age_timeline.css
 *  - GET /js/age_timeline.js
 *
 * Strictly enforces studio-only media paths (never public external web images).
 * Groups releases by exact age at shoot time, falling back to chronological
 * career years when birthdate / shoot-age metadata is unavailable.
 */

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const ALLOWED_STUDIO_PREFIXES = [
  '/media/',
  '/cache/',
  '/api/',
  '/thumbs/',
  '/covers/',
  '/photos/',
  '/images/'
];

const jsonCacheByPath = new Map();

function slugifyName(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Strict studio-only image sanitizer.
 * Only permits same-origin studio media/API paths.
 * Explicitly rejects external http/https public web URLs, data:, javascript:, //, and traversal.
 */
function sanitizeStudioOnlyUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('//') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return null;
  }

  if (!trimmed.startsWith('/')) return null;

  const pathOnly = trimmed.split(/[?#]/)[0];
  if (pathOnly.includes('..') || pathOnly.includes('\\')) return null;

  // Reject default demo placeholder artwork so real studio frames or clean CSS monograms take priority
  if (
    lower.includes('default.webp') ||
    lower.includes('default.svg') ||
    lower.includes('placeholder')
  ) {
    return null;
  }

  const allowed = ALLOWED_STUDIO_PREFIXES.some((prefix) => lower.startsWith(prefix));
  return allowed ? trimmed : null;
}

function parseIsoDateParts(dateStr) {
  if (!dateStr) return null;
  const match = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1920 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

function extractYear(dateStr) {
  if (!dateStr) return null;
  const match = String(dateStr).trim().match(/^(\d{4})/);
  if (!match) return null;
  const y = Number(match[1]);
  return y >= 1970 && y <= 2100 ? y : null;
}

function calculateExactAge(birthdateStr, eventDateStr) {
  const birth = parseIsoDateParts(birthdateStr);
  const ev = parseIsoDateParts(eventDateStr);
  if (!birth || !ev) return null;
  let age = ev.y - birth.y;
  if (ev.m < birth.m || (ev.m === birth.m && ev.d < birth.d)) {
    age -= 1;
  }
  if (!Number.isFinite(age) || age < 18 || age > 99) return null;
  return age;
}

function readJsonCached(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const stat = fs.statSync(filePath);
    const cached = jsonCacheByPath.get(filePath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
      return cached.data;
    }
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    jsonCacheByPath.set(filePath, { mtimeMs: stat.mtimeMs, data });
    return data;
  } catch (_) {
    return null;
  }
}

function getExistingTables(db) {
  try {
    return new Set(
      db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name)
    );
  } catch (_) {
    return new Set();
  }
}

function getTableColumns(db, tableName) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tableName)) return new Set();
  try {
    return new Set(db.prepare(`PRAGMA table_info(${tableName})`).all().map((r) => r.name));
  } catch (_) {
    return new Set();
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

/**
 * Resolves chronological age (or career-year fallback) milestones with studio-only portraits.
 */
function resolvePerformerAgeTimeline({
  folder = 'AdultSite',
  studio = null,
  dbPath = null,
  studioSitesRoot = path.resolve(__dirname, '..'),
  slug = ''
} = {}) {
  const cleanSlug = String(slug || '').trim();
  const targetSlug = slugifyName(cleanSlug);
  const studioDir = path.join(studioSitesRoot, folder);

  if (!cleanSlug || !targetSlug) {
    return {
      slug: '',
      vault: studio?.id || folder,
      mode: 'age',
      birthdate: null,
      totalReleases: 0,
      milestones: []
    };
  }

  let birthdate = null;
  const releasesByKey = new Map();

  const upsertRelease = (item) => {
    const key = item.setNumber && Number(item.setNumber) > 0
      ? `num:${Number(item.setNumber)}`
      : `id:${String(item.id || item.title || Math.random())}`;

    const existing = releasesByKey.get(key);
    const safePortrait = sanitizeStudioOnlyUrl(item.portraitUrl);
    const safeCover = sanitizeStudioOnlyUrl(item.coverUrl);

    if (!existing) {
      releasesByKey.set(key, {
        id: item.id != null ? String(item.id) : null,
        setNumber: item.setNumber && Number(item.setNumber) > 0 ? Number(item.setNumber) : null,
        title: String(item.title || '').trim() || 'Studio Release',
        shootDate: item.shootDate || null,
        releaseDate: item.releaseDate || null,
        explicitAge: Number.isInteger(item.explicitAge) && item.explicitAge >= 18 && item.explicitAge <= 99
          ? item.explicitAge
          : null,
        portraitUrl: safePortrait,
        coverUrl: safeCover,
        isLocal: Boolean(item.isLocal)
      });
      return;
    }

    // Merge richer fields (prefer local vertical portrait & explicit shoot age/date)
    if (!existing.id && item.id != null) existing.id = String(item.id);
    if (!existing.shootDate && item.shootDate) existing.shootDate = item.shootDate;
    if (!existing.releaseDate && item.releaseDate) existing.releaseDate = item.releaseDate;
    if (existing.explicitAge == null && Number.isInteger(item.explicitAge) && item.explicitAge >= 18 && item.explicitAge <= 99) {
      existing.explicitAge = item.explicitAge;
    }
    if (item.isLocal && safePortrait) {
      existing.portraitUrl = safePortrait;
      existing.isLocal = true;
    } else if (!existing.portraitUrl && safePortrait) {
      existing.portraitUrl = safePortrait;
    }
    if (item.isLocal && safeCover) {
      existing.coverUrl = safeCover;
    } else if (!existing.coverUrl && safeCover) {
      existing.coverUrl = safeCover;
    }
  };

  // 1. Query local vault SQLite (read-only) across all 4 studio table dialects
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

        const performer = whereParts.length
          ? db.prepare(`SELECT * FROM ${performerTable} WHERE ${whereParts.join(' OR ')} LIMIT 1`).get(...params)
          : null;

        if (performer) {
          if (performer.birthdate) birthdate = String(performer.birthdate).trim();

          // Map vertical studio stills by release ID if media_items or photos exist
          const verticalStillByReleaseId = new Map();
          if (tables.has('media_items') && tables.has('set_models')) {
            const miCols = getTableColumns(db, 'media_items');
            const urlExpr = miCols.has('relative_path') && miCols.has('thumb_path')
              ? "COALESCE(NULLIF(mi.relative_path, ''), mi.thumb_path) AS url"
              : miCols.has('relative_path')
                ? 'mi.relative_path AS url'
                : 'mi.thumb_path AS url';
            const orderParts = [];
            if (miCols.has('height') && miCols.has('width')) {
              orderParts.push('CASE WHEN mi.height > mi.width THEN 0 ELSE 1 END');
            }
            if (miCols.has('order_index')) orderParts.push('mi.order_index ASC');
            const orderSql = orderParts.length ? `ORDER BY ${orderParts.join(', ')}` : '';
            try {
              const rows = db.prepare(`
                SELECT mi.set_id AS release_id, ${urlExpr}
                FROM media_items mi
                JOIN set_models sm ON mi.set_id = sm.set_id
                WHERE sm.model_id = ? AND mi.type = 'photo'
                ${orderSql}
              `).all(performer.id);
              for (const row of rows) {
                const key = String(row.release_id);
                if (!verticalStillByReleaseId.has(key)) {
                  const safe = sanitizeStudioOnlyUrl(row.url);
                  if (safe) verticalStillByReleaseId.set(key, safe);
                }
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
                let rows = [];
                if (tables.has('scene_roommates') && phCols.has('scene_id')) {
                  rows = db.prepare(`
                    SELECT p.scene_id AS release_id, ${urlCol} AS url
                    FROM photos p
                    JOIN scene_roommates sr ON p.scene_id = sr.scene_id
                    WHERE sr.roommate_id = ?
                  `).all(performer.id);
                } else if (tables.has('photosets') && phCols.has('photoset_id')) {
                  const psCols = getTableColumns(db, 'photosets');
                  if (psCols.has('pet_id')) {
                    rows = db.prepare(`
                      SELECT p.photoset_id AS release_id, ${urlCol} AS url
                      FROM photos p
                      JOIN photosets ps ON p.photoset_id = ps.id
                      WHERE ps.pet_id = ?
                    `).all(performer.id);
                  }
                }
                for (const row of rows) {
                  const key = String(row.release_id);
                  if (!verticalStillByReleaseId.has(key)) {
                    const safe = sanitizeStudioOnlyUrl(row.url);
                    if (safe) verticalStillByReleaseId.set(key, safe);
                  }
                }
              } catch (_) {}
            }
          }

          if (tables.has(releaseTable)) {
            const rCols = getTableColumns(db, releaseTable);
            const coverCol = rCols.has('cover_image')
              ? 'r.cover_image'
              : rCols.has('poster_url')
                ? 'r.poster_url'
                : rCols.has('cover_url')
                  ? 'r.cover_url'
                  : 'NULL';
            const shootCol = rCols.has('shoot_date') ? 'r.shoot_date' : 'NULL';
            const relCol = rCols.has('release_date') ? 'r.release_date' : 'NULL';
            const numCol = rCols.has('set_number') ? 'r.set_number' : 'NULL';
            const titleCol = rCols.has('title') ? 'r.title' : "''";

            let releaseRows = [];
            try {
              if (releaseTable === 'sets' && tables.has('set_models')) {
                releaseRows = db.prepare(`
                  SELECT r.id, ${numCol} AS set_number, ${titleCol} AS title,
                         ${shootCol} AS shoot_date, ${relCol} AS release_date, ${coverCol} AS cover_url
                  FROM sets r
                  JOIN set_models sm ON r.id = sm.set_id
                  WHERE sm.model_id = ?
                `).all(performer.id);
              } else if (releaseTable === 'movies' && tables.has('movie_performers')) {
                releaseRows = db.prepare(`
                  SELECT r.id, NULL AS set_number, ${titleCol} AS title,
                         ${shootCol} AS shoot_date, ${relCol} AS release_date, ${coverCol} AS cover_url
                  FROM movies r
                  JOIN movie_performers mp ON r.id = mp.movie_id
                  WHERE mp.performer_id = ?
                `).all(performer.id);
              } else if (releaseTable === 'scenes' && tables.has('scene_roommates')) {
                releaseRows = db.prepare(`
                  SELECT r.id, NULL AS set_number, ${titleCol} AS title,
                         ${shootCol} AS shoot_date, ${relCol} AS release_date, ${coverCol} AS cover_url
                  FROM scenes r
                  JOIN scene_roommates sr ON r.id = sr.scene_id
                  WHERE sr.roommate_id = ?
                `).all(performer.id);
              } else if (releaseTable === 'photosets' && rCols.has('pet_id')) {
                releaseRows = db.prepare(`
                  SELECT r.id, NULL AS set_number, ${titleCol} AS title,
                         ${shootCol} AS shoot_date, ${relCol} AS release_date, ${coverCol} AS cover_url
                  FROM photosets r
                  WHERE r.pet_id = ?
                `).all(performer.id);
              }
            } catch (_) {}

            for (const row of releaseRows) {
              const localStill = verticalStillByReleaseId.get(String(row.id)) || null;
              const catalogPortrait = (folder === 'AdultSite' && row.set_number && Number(row.set_number) > 0)
                ? `/api/itc/portrait/${row.set_number}`
                : null;
              upsertRelease({
                id: row.id,
                setNumber: row.set_number,
                title: row.title,
                shootDate: row.shoot_date,
                releaseDate: row.release_date,
                portraitUrl: localStill || catalogPortrait || row.cover_url,
                coverUrl: row.cover_url,
                isLocal: true
              });
            }
          }
        }
      }
    } catch (_) {
      // Fall through cleanly to catalog metadata cache
    } finally {
      try {
        if (db) db.close();
      } catch (_) {}
    }
  }

  // 2. Merge AdultSite studio catalog metadata (itc_models.json + collections.json)
  if (folder === 'AdultSite') {
    const metadataDir = path.join(studioDir, 'cache', 'metadata');
    const collectionsParsed = readJsonCached(path.join(metadataDir, 'collections.json'));
    const collections = Array.isArray(collectionsParsed)
      ? collectionsParsed
      : Array.isArray(collectionsParsed?.collections)
        ? collectionsParsed.collections
        : [];

    if (collections.length > 0) {
      const modelsParsed = readJsonCached(path.join(metadataDir, 'itc_models.json'));
      const itcModels = Array.isArray(modelsParsed)
        ? modelsParsed
        : Array.isArray(modelsParsed?.models)
          ? modelsParsed.models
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
          if (!birthdate && m.birthdate) birthdate = String(m.birthdate).trim();
        }
      }

      for (const c of collections) {
        if (!c || !Array.isArray(c.models)) continue;
        let matchedEntry = null;
        for (const cm of c.models) {
          if (cm && typeof cm === 'object') {
            if (cm.id != null && matchedModelIds.has(Number(cm.id))) {
              matchedEntry = cm;
              break;
            }
            if ((cm.slug && slugifyName(cm.slug) === targetSlug) || (cm.name && slugifyName(cm.name) === targetSlug)) {
              matchedEntry = cm;
              break;
            }
          } else if (typeof cm === 'string' && slugifyName(cm) === targetSlug) {
            matchedEntry = {};
            break;
          }
        }
        if (!matchedEntry) continue;
        const setNum = Number(c.id || c.set_number || 0);
        if (setNum <= 0) continue;

        const recordedAge = matchedEntry.age != null ? Number.parseInt(matchedEntry.age, 10) : null;
        upsertRelease({
          id: `itc-missing-${setNum}`,
          setNumber: setNum,
          title: c.title ? `#${setNum} ${c.title}` : `Set #${setNum}`,
          shootDate: c.shootDate || c.shoot_date || null,
          releaseDate: c.releaseDate || c.release_date || c.date || null,
          explicitAge: Number.isInteger(recordedAge) ? recordedAge : null,
          portraitUrl: `/api/itc/portrait/${setNum}`,
          coverUrl: `/api/itc/cover/${setNum}`,
          isLocal: false
        });
      }
    }
  }

  // 3. Compute age / year buckets
  const allReleases = Array.from(releasesByKey.values());
  const enriched = allReleases.map((r) => {
    const effectiveDate = r.shootDate || r.releaseDate || '';
    const computedAge = r.explicitAge != null
      ? r.explicitAge
      : calculateExactAge(birthdate, effectiveDate);
    const year = extractYear(effectiveDate);
    return { ...r, effectiveDate, age: computedAge, year };
  });

  const hasAnyAge = enriched.some((r) => r.age != null);
  const mode = hasAnyAge ? 'age' : 'year';

  const bucketMap = new Map();
  for (const r of enriched) {
    const bucketVal = mode === 'age' ? r.age : r.year;
    if (bucketVal == null) continue;
    const key = mode === 'age' ? `age:${bucketVal}` : `year:${bucketVal}`;
    if (!bucketMap.has(key)) {
      bucketMap.set(key, {
        key,
        mode,
        sortValue: bucketVal,
        age: mode === 'age' ? bucketVal : null,
        year: mode === 'year' ? bucketVal : null,
        label: mode === 'age' ? `Age ${bucketVal}` : String(bucketVal),
        releases: []
      });
    }
    bucketMap.get(key).releases.push(r);
  }

  const sortedBuckets = Array.from(bucketMap.values()).sort((a, b) => a.sortValue - b.sortValue);

  const milestones = sortedBuckets.map((b, idx) => {
    // Order releases within bucket: prefer local studio still first, then newest date
    const sortedRel = [...b.releases].sort((a, b2) => {
      if (a.isLocal !== b2.isLocal) return a.isLocal ? -1 : 1;
      return String(b2.effectiveDate || '').localeCompare(String(a.effectiveDate || '')) ||
        (b2.setNumber || 0) - (a.setNumber || 0);
    });

    const primaryWithPortrait = sortedRel.find((r) => r.portraitUrl) || sortedRel[0];
    const primaryWithCover = sortedRel.find((r) => r.coverUrl) || primaryWithPortrait;

    const years = Array.from(new Set(b.releases.map((r) => r.year).filter(Boolean))).sort((x, y) => x - y);
    const yearRange = years.length === 0
      ? ''
      : years.length === 1
        ? String(years[0])
        : `${years[0]}–${years[years.length - 1]}`;

    return {
      key: b.key,
      mode,
      label: b.label,
      age: b.age,
      year: b.year,
      yearRange,
      releaseCount: b.releases.length,
      setIds: b.releases.map((r) => r.id).filter(Boolean),
      setNumbers: b.releases.map((r) => r.setNumber).filter((n) => n != null),
      portraitUrl: primaryWithPortrait?.portraitUrl || primaryWithCover?.coverUrl || null,
      fallbackCoverUrl: primaryWithCover?.coverUrl || null,
      sampleTitle: primaryWithPortrait?.title || '',
      isDebut: idx === 0,
      isLatest: idx === sortedBuckets.length - 1
    };
  });

  return {
    slug: cleanSlug,
    vault: studio?.id || folder,
    mode,
    birthdate: birthdate || null,
    totalReleases: enriched.length,
    milestones
  };
}

function attachAgeTimelineRoutes(app, { folder, studio, studioSitesRoot }) {
  app.get('/css/age_timeline.css', (_req, res) => {
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
    res.sendFile(path.join(__dirname, 'age_timeline.css'));
  });

  app.get('/js/age_timeline.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.sendFile(path.join(__dirname, 'age_timeline.js'));
  });

  app.get('/api/performers/:slug/age-timeline', (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!slug || slug.length > 160) {
      return res.status(400).json({ error: 'Invalid performer slug' });
    }
    try {
      const payload = resolvePerformerAgeTimeline({
        folder,
        studio,
        studioSitesRoot,
        slug
      });
      res.set('Cache-Control', 'private, max-age=180');
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to resolve performer age timeline' });
    }
  });
}

module.exports = {
  sanitizeStudioOnlyUrl,
  calculateExactAge,
  resolvePerformerAgeTimeline,
  attachAgeTimelineRoutes,
  slugifyName
};
