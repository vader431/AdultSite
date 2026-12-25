/**
 * StudioSites Shared Collection & Performer Context Linking Service (All 9 Vaults)
 * Provides:
 *  - GET /api/collections/:identifier/context
 *  - GET /css/collection_linking.css
 *  - GET /js/collection_linking.js
 *
 * Resolves both locally mounted releases (across all 4 studio SQLite schemas)
 * and official studio catalog releases into one unified context payload containing:
 *  - release metadata (including cached chapters & exact runtime)
 *  - featured performers[] (with studio portrait, shoot age, release count)
 *  - primary performer chronological discography (index, total, prev, next)
 *  - moreByPerformer[] adjacent studio releases
 */

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { calculateExactAge, slugifyName } = require('./age_timeline_service');

const ALLOWED_LOCAL_PREFIXES = [
  '/media/',
  '/cache/',
  '/api/',
  '/assets/',
  '/thumbs/',
  '/covers/',
  '/photos/',
  '/images/'
];

const jsonCacheByPath = new Map();

function sanitizeStudioUrl(rawUrl) {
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
  return ALLOWED_LOCAL_PREFIXES.some((p) => lower.startsWith(p)) ? trimmed : null;
}

function parseSetNumberFromIdentifier(identifier) {
  let raw = String(identifier || '').trim();
  try {
    raw = decodeURIComponent(raw).trim();
  } catch (_) {}
  raw = raw.replace(/\/+$/, '');
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return Number.parseInt(raw, 10);
  const missingMatch = raw.match(/(?:^|-)itc-missing-(\d+)$/i);
  if (missingMatch) return Number.parseInt(missingMatch[1], 10);
  const leadingMatch = raw.match(/^(\d+)-/);
  if (leadingMatch) return Number.parseInt(leadingMatch[1], 10);
  return null;
}

function readJsonCached(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const stat = fs.statSync(filePath);
    const cached = jsonCacheByPath.get(filePath);
    if (cached && cached.mtimeMs === stat.mtimeMs) return cached.data;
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

function formatReleaseSummary(r) {
  return {
    id: r.id != null ? String(r.id) : null,
    slug: r.slug || (r.set_number ? `itc-missing-${r.set_number}` : slugifyName(r.title || 'release')),
    set_number: r.set_number ? Number(r.set_number) : null,
    title: r.title || (r.set_number ? `Set #${r.set_number}` : 'Studio Release'),
    type: r.type || 'hybrid',
    release_date: r.release_date || null,
    shoot_date: r.shoot_date || null,
    cover_image: sanitizeStudioUrl(r.cover_image) || (r.set_number ? `/api/itc/cover/${r.set_number}` : null),
    photo_count: Number(r.photo_count) || 0,
    video_duration: Number(r.video_duration) || 0,
    is_missing: Boolean(r.is_missing)
  };
}

function loadAdultSiteCatalogData(studioDir) {
  const metadataDir = path.join(studioDir, 'cache', 'metadata');
  const colParsed = readJsonCached(path.join(metadataDir, 'collections.json'));
  const collections = Array.isArray(colParsed)
    ? colParsed
    : Array.isArray(colParsed?.collections)
      ? colParsed.collections
      : [];

  const modParsed = readJsonCached(path.join(metadataDir, 'itc_models.json'));
  const models = Array.isArray(modParsed)
    ? modParsed
    : Array.isArray(modParsed?.models)
      ? modParsed.models
      : [];

  const modelsById = new Map();
  const modelsBySlug = new Map();
  for (const m of models) {
    if (!m || m.id == null) continue;
    const slug = slugifyName(m.name);
    const country = Array.isArray(m.countries) && m.countries[0]?.name
      ? m.countries[0].name
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : null;
    const normalized = {
      id: `itc-model-${m.id}`,
      itc_model_id: Number(m.id),
      name: m.name || `Model #${m.id}`,
      slug,
      birthdate: m.birthdate || null,
      country
    };
    modelsById.set(Number(m.id), normalized);
    if (slug) modelsBySlug.set(slug, normalized);
  }

  return { metadataDir, collections, modelsById, modelsBySlug };
}

function loadCatalogCollectionDetail(metadataDir, setNumber) {
  if (!metadataDir || !setNumber) return null;
  return readJsonCached(path.join(metadataDir, 'collection_details', `${setNumber}.json`));
}

/**
 * Resolves unified collection context for both owned and catalog releases.
 */
function resolveCollectionContext({
  folder = 'AdultSite',
  studio = null,
  dbPath = null,
  studioSitesRoot = path.resolve(__dirname, '..'),
  identifier = ''
} = {}) {
  const rawId = String(identifier || '').trim();
  if (!rawId) return null;

  const studioDir = path.join(studioSitesRoot, folder);
  const parsedSetNum = parseSetNumberFromIdentifier(rawId);
  const resolvedDbPath = dbPath || findVaultDbPath(studioDir);
  const performerTable = studio?.performerTable || 'models';
  const releaseTable = studio?.releaseTable || 'sets';

  let localRelease = null;
  let localPerformers = [];
  let localPrimaryDiscography = [];
  let localAllReleases = [];

  // 1. Check local SQLite vault across all 4 table dialects
  if (resolvedDbPath && fs.existsSync(resolvedDbPath)) {
    let db = null;
    try {
      db = new DatabaseSync(resolvedDbPath, { readOnly: true });
      const tables = getExistingTables(db);

      if (tables.has(releaseTable)) {
        const rCols = getTableColumns(db, releaseTable);
        const whereParts = [];
        const params = [];

        if (rCols.has('slug')) {
          whereParts.push('LOWER(slug) = LOWER(?)');
          params.push(rawId);
        }
        if (rCols.has('id')) {
          whereParts.push('CAST(id AS TEXT) = ?');
          params.push(rawId);
        }
        if (parsedSetNum && rCols.has('set_number')) {
          whereParts.push('set_number = ?');
          params.push(parsedSetNum);
        }

        const row = whereParts.length
          ? db.prepare(`SELECT * FROM ${releaseTable} WHERE ${whereParts.join(' OR ')} LIMIT 1`).get(...params)
          : null;

        if (row) {
          const cover = row.cover_image || row.poster_url || row.cover_url || null;
          localRelease = {
            id: String(row.id),
            slug: row.slug || rawId,
            set_number: row.set_number ? Number(row.set_number) : null,
            title: row.title || `Release #${row.id}`,
            type: row.type || (releaseTable === 'movies' ? 'video' : releaseTable === 'photosets' ? 'photo' : 'hybrid'),
            release_date: row.release_date || null,
            shoot_date: row.shoot_date || null,
            shoot_location: row.shoot_location || null,
            description: row.description || '',
            cover_image: sanitizeStudioUrl(cover),
            photo_count: Number(row.photo_count) || 0,
            video_duration: Number(row.video_duration) || 0,
            duration_is_exact: Boolean(row.video_duration),
            is_missing: false
          };

          // Load linked performers
          if (tables.has(performerTable)) {
            let pRows = [];
            try {
              if (releaseTable === 'sets' && tables.has('set_models')) {
                pRows = db.prepare(`
                  SELECT p.* FROM models p
                  JOIN set_models sm ON p.id = sm.model_id
                  WHERE sm.set_id = ?
                `).all(row.id);
              } else if (releaseTable === 'movies' && tables.has('movie_performers')) {
                pRows = db.prepare(`
                  SELECT p.* FROM performers p
                  JOIN movie_performers mp ON p.id = mp.performer_id
                  WHERE mp.movie_id = ?
                `).all(row.id);
              } else if (releaseTable === 'scenes' && tables.has('scene_roommates')) {
                pRows = db.prepare(`
                  SELECT p.* FROM roommates p
                  JOIN scene_roommates sr ON p.id = sr.roommate_id
                  WHERE sr.scene_id = ?
                `).all(row.id);
              } else if (releaseTable === 'photosets' && rCols.has('pet_id') && row.pet_id) {
                pRows = db.prepare('SELECT * FROM pets WHERE id = ?').all(row.pet_id);
              }
            } catch (_) {}

            localPerformers = pRows.map((p) => {
              let count = 0;
              try {
                if (releaseTable === 'sets' && tables.has('set_models')) {
                  count = db.prepare('SELECT COUNT(*) AS c FROM set_models WHERE model_id = ?').get(p.id)?.c || 0;
                } else if (releaseTable === 'movies' && tables.has('movie_performers')) {
                  count = db.prepare('SELECT COUNT(*) AS c FROM movie_performers WHERE performer_id = ?').get(p.id)?.c || 0;
                } else if (releaseTable === 'scenes' && tables.has('scene_roommates')) {
                  count = db.prepare('SELECT COUNT(*) AS c FROM scene_roommates WHERE roommate_id = ?').get(p.id)?.c || 0;
                } else if (releaseTable === 'photosets' && rCols.has('pet_id')) {
                  count = db.prepare('SELECT COUNT(*) AS c FROM photosets WHERE pet_id = ?').get(p.id)?.c || 0;
                }
              } catch (_) {}

              const effectiveDate = localRelease.shoot_date || localRelease.release_date;
              return {
                id: String(p.id),
                slug: p.slug || slugifyName(p.name),
                name: p.name || 'Performer',
                country: p.country || null,
                birthdate: p.birthdate || null,
                ageAtShoot: calculateExactAge(p.birthdate, effectiveDate),
                portraitUrl: sanitizeStudioUrl(p.portrait_url || p.avatar_url),
                releaseCount: Number(count) || 1
              };
            });

            // Load primary performer's local discography
            if (pRows[0]) {
              const p0 = pRows[0];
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
              const typeCol = rCols.has('type') ? 'r.type' : "'hybrid'";
              const slugCol = rCols.has('slug') ? 'r.slug' : 'CAST(r.id AS TEXT)';
              const photoCol = rCols.has('photo_count') ? 'r.photo_count' : '0';
              const durCol = rCols.has('video_duration') ? 'r.video_duration' : '0';

              try {
                let dRows = [];
                if (releaseTable === 'sets' && tables.has('set_models')) {
                  dRows = db.prepare(`
                    SELECT r.id, ${slugCol} AS slug, ${numCol} AS set_number, r.title, ${typeCol} AS type,
                           ${relCol} AS release_date, ${shootCol} AS shoot_date, ${coverCol} AS cover_image,
                           ${photoCol} AS photo_count, ${durCol} AS video_duration
                    FROM sets r
                    JOIN set_models sm ON r.id = sm.set_id
                    WHERE sm.model_id = ?
                  `).all(p0.id);
                } else if (releaseTable === 'movies' && tables.has('movie_performers')) {
                  dRows = db.prepare(`
                    SELECT r.id, ${slugCol} AS slug, NULL AS set_number, r.title, 'video' AS type,
                           ${relCol} AS release_date, ${shootCol} AS shoot_date, ${coverCol} AS cover_image,
                           0 AS photo_count, ${durCol} AS video_duration
                    FROM movies r
                    JOIN movie_performers mp ON r.id = mp.movie_id
                    WHERE mp.performer_id = ?
                  `).all(p0.id);
                } else if (releaseTable === 'scenes' && tables.has('scene_roommates')) {
                  dRows = db.prepare(`
                    SELECT r.id, ${slugCol} AS slug, NULL AS set_number, r.title, 'video' AS type,
                           ${relCol} AS release_date, ${shootCol} AS shoot_date, ${coverCol} AS cover_image,
                           0 AS photo_count, ${durCol} AS video_duration
                    FROM scenes r
                    JOIN scene_roommates sr ON r.id = sr.scene_id
                    WHERE sr.roommate_id = ?
                  `).all(p0.id);
                } else if (releaseTable === 'photosets' && rCols.has('pet_id')) {
                  dRows = db.prepare(`
                    SELECT r.id, ${slugCol} AS slug, NULL AS set_number, r.title, 'photo' AS type,
                           ${relCol} AS release_date, ${shootCol} AS shoot_date, ${coverCol} AS cover_image,
                           ${photoCol} AS photo_count, 0 AS video_duration
                    FROM photosets r
                    WHERE r.pet_id = ?
                  `).all(p0.id);
                }
                localPrimaryDiscography = dRows.map((d) => formatReleaseSummary({ ...d, is_missing: false }));
              } catch (_) {}
            }
          }
        }

        // Load lightweight local list for global media-type Prev/Next fallback navigation
        try {
          const gCoverCol = rCols.has('cover_image')
            ? 'cover_image'
            : rCols.has('poster_url')
              ? 'poster_url'
              : rCols.has('cover_url')
                ? 'cover_url'
                : 'NULL';
          const gShootCol = rCols.has('shoot_date') ? 'shoot_date' : 'NULL';
          const gRelCol = rCols.has('release_date') ? 'release_date' : 'NULL';
          const gNumCol = rCols.has('set_number') ? 'set_number' : 'NULL';
          const gTypeCol = rCols.has('type')
            ? 'type'
            : (releaseTable === 'movies' || releaseTable === 'scenes')
              ? "'video'"
              : releaseTable === 'photosets'
                ? "'photo'"
                : "'hybrid'";
          const gSlugCol = rCols.has('slug') ? 'slug' : 'CAST(id AS TEXT)';
          const gPhotoCol = rCols.has('photo_count') ? 'photo_count' : '0';
          const gDurCol = rCols.has('video_duration') ? 'video_duration' : '0';
          const gRows = db.prepare(`
            SELECT id, ${gSlugCol} AS slug, ${gNumCol} AS set_number, title, ${gTypeCol} AS type,
                   ${gRelCol} AS release_date, ${gShootCol} AS shoot_date, ${gCoverCol} AS cover_image,
                   ${gPhotoCol} AS photo_count, ${gDurCol} AS video_duration
            FROM ${releaseTable}
          `).all();
          localAllReleases = gRows.map((d) => formatReleaseSummary({ ...d, is_missing: false }));
        } catch (_) {}
      }
    } catch (_) {
      // Fall through cleanly to catalog resolution
    } finally {
      try {
        if (db) db.close();
      } catch (_) {}
    }
  }

  // 2. Enrich / Fallback with AdultSite studio catalog metadata
  let catalogRelease = null;
  let catalogPerformers = [];
  let catalogPrimaryDiscography = [];
  let catalogAllReleases = [];

  if (folder === 'AdultSite') {
    const { metadataDir, collections, modelsById, modelsBySlug } = loadAdultSiteCatalogData(studioDir);
    catalogAllReleases = collections.map((c) => {
      const cNum = Number(c.id || c.set_number);
      const cTitle = c.title || `Set #${cNum}`;
      return formatReleaseSummary({
        id: `itc-missing-${cNum}`,
        slug: `itc-missing-${cNum}`,
        set_number: cNum,
        title: cTitle.startsWith('#') ? cTitle : `#${cNum} ${cTitle}`,
        type: (c.picTotal > 0 && c.clipMinutesTotal > 0) ? 'hybrid' : (c.clipMinutesTotal > 0 ? 'video' : 'photo'),
        release_date: c.releaseDate || null,
        shoot_date: c.shootDate || null,
        cover_image: `/api/itc/cover/${cNum}`,
        photo_count: c.picTotal || 0,
        video_duration: (Number(c.clipMinutesTotal) || 0) * 60,
        is_missing: true
      });
    });
    const targetSetNum = localRelease?.set_number || parsedSetNum;

    let matchedCol = null;
    if (targetSetNum) {
      matchedCol = collections.find((c) => Number(c.id || c.set_number) === Number(targetSetNum)) || null;
    } else if (!localRelease) {
      const targetSlug = slugifyName(rawId);
      matchedCol = collections.find((c) => slugifyName(c.title) === targetSlug) || null;
    }

    if (matchedCol) {
      const setNum = Number(matchedCol.id || matchedCol.set_number);
      const detail = loadCatalogCollectionDetail(metadataDir, setNum);
      const clips = Array.isArray(detail?.clips) ? detail.clips.filter((cl) => cl && cl.active !== false) : [];
      const exactDur = clips.reduce((sum, cl) => sum + (Number(cl.length) || 0), 0);
      const fallbackDur = Number(matchedCol.clipMinutesTotal || 0) * 60;
      const videoDuration = exactDur > 0 ? exactDur : fallbackDur;
      const picTotal = Number(detail?.picTotal ?? matchedCol.picTotal) || 0;
      const clipTotal = clips.length || Number(matchedCol.clipTotal) || 0;

      const sceneClipIndices = {};
      const chapters = clips.map((cl, i) => {
        const sceneNum = Number(cl.scene) || 1;
        sceneClipIndices[sceneNum] = (sceneClipIndices[sceneNum] || 0) + 1;
        const clipNum = Number(cl.clip) || sceneClipIndices[sceneNum];
        const baseLabel = clips.length > 1 ? `Scene ${sceneNum} Clip ${clipNum}` : `Scene ${sceneNum}`;
        const rawClipTitle = String(cl.title || '').trim();
        const strippedTitle = rawClipTitle
          .replace(/^Scene\s+\d+(?:\s*(?:•|\.|)\s*(?:Clip|Part)\s*#?\d+)?\s*[-:•–—]?\s*/i, '')
          .replace(/^(?:Clip|Part|Chapter)\s*#?\d+\s*[-:•–—]?\s*/i, '')
          .trim();
        const cleanTitle = strippedTitle && !/^(?:scene|clip|part|chapter)\s*#?\d+(?:\s*(?:clip|part)\s*#?\d+)?$/i.test(strippedTitle)
          ? strippedTitle
          : '';
        return {
          index: i + 1,
          scene: sceneNum,
          clip: clipNum,
          label: baseLabel,
          rawTitle: cleanTitle,
          title: cleanTitle ? `${baseLabel} ${cleanTitle}` : baseLabel,
          thumb_url: `/api/itc/clip-thumb/${setNum}/${i + 1}`,
          fallback_thumb_url: `/api/itc/cover/${setNum}`,
          description: String(cl.description || '').trim(),
          length: Number(cl.length) || 0,
          releaseDate: cl.releaseDate || matchedCol.releaseDate || null
        };
      });

      const titleStr = matchedCol.title || detail?.title || `Set #${setNum}`;
      const displayTitle = titleStr.startsWith('#') ? titleStr : `#${setNum} ${titleStr}`;

      catalogRelease = {
        id: `itc-missing-${setNum}`,
        slug: `itc-missing-${setNum}`,
        set_number: setNum,
        title: displayTitle,
        type: picTotal > 0 && videoDuration > 0 ? 'hybrid' : (videoDuration > 0 ? 'video' : 'photo'),
        release_date: matchedCol.releaseDate || detail?.releaseDate || null,
        shoot_date: detail?.shootDate || matchedCol.shootDate || null,
        shoot_location: detail?.shootLocation || matchedCol.shootLocation || null,
        description: String(detail?.description || clips[0]?.description || '').trim(),
        cover_image: `/api/itc/cover/${setNum}`,
        portrait_image: `/api/itc/portrait/${setNum}`,
        contact_sheet_url: `/api/itc/contactsheet/${setNum}`,
        samples_endpoint: `/api/itc/samples/${setNum}`,
        photo_count: picTotal,
        clip_count: clipTotal,
        video_duration: videoDuration,
        duration_is_exact: exactDur > 0,
        chapters,
        is_missing: true
      };

      const colModels = Array.isArray(matchedCol.models) ? matchedCol.models : [];
      // Count catalog sets per model ID for accurate release counts
      const catalogSetCountByModelId = new Map();
      const latestSetByModelId = new Map();
      for (const c of collections) {
        const cNum = Number(c.id || c.set_number || 0);
        for (const cm of c.models || []) {
          if (cm && cm.id != null) {
            const mid = Number(cm.id);
            catalogSetCountByModelId.set(mid, (catalogSetCountByModelId.get(mid) || 0) + 1);
            if (!latestSetByModelId.has(mid) || cNum > latestSetByModelId.get(mid)) {
              latestSetByModelId.set(mid, cNum);
            }
          }
        }
      }

      catalogPerformers = colModels
        .map((cm) => {
          const mid = cm && cm.id != null ? Number(cm.id) : null;
          const mMeta = mid != null ? modelsById.get(mid) : null;
          if (!mMeta) return null;
          const recordedAge = cm.age != null ? Number.parseInt(cm.age, 10) : null;
          const ageAtShoot = Number.isInteger(recordedAge) && recordedAge >= 18
            ? recordedAge
            : calculateExactAge(mMeta.birthdate, catalogRelease.shoot_date || catalogRelease.release_date);
          const bestSetNum = latestSetByModelId.get(mid) || setNum;
          return {
            id: mMeta.id,
            slug: mMeta.slug,
            name: mMeta.name,
            country: mMeta.country,
            birthdate: mMeta.birthdate,
            ageAtShoot,
            portraitUrl: `/api/itc/portrait/${setNum}`,
            fallbackPortraitUrl: `/api/itc/cover/${bestSetNum}`,
            releaseCount: catalogSetCountByModelId.get(mid) || 1
          };
        })
        .filter(Boolean);

      // Build primary performer's full catalog discography
      const primaryCatalogModel = colModels[0]?.id != null
        ? modelsById.get(Number(colModels[0].id))
        : (localPerformers[0]?.slug ? modelsBySlug.get(slugifyName(localPerformers[0].slug)) : null);

      if (primaryCatalogModel) {
        const targetMid = primaryCatalogModel.itc_model_id;
        catalogPrimaryDiscography = collections
          .filter((c) => Array.isArray(c.models) && c.models.some((cm) => Number(cm?.id) === targetMid))
          .map((c) => {
            const cNum = Number(c.id || c.set_number);
            const cTitle = c.title || `Set #${cNum}`;
            return formatReleaseSummary({
              id: `itc-missing-${cNum}`,
              slug: `itc-missing-${cNum}`,
              set_number: cNum,
              title: cTitle.startsWith('#') ? cTitle : `#${cNum} ${cTitle}`,
              type: (c.picTotal > 0 && c.clipMinutesTotal > 0) ? 'hybrid' : (c.clipMinutesTotal > 0 ? 'video' : 'photo'),
              release_date: c.releaseDate || null,
              shoot_date: c.shootDate || null,
              cover_image: `/api/itc/cover/${cNum}`,
              photo_count: c.picTotal || 0,
              video_duration: (Number(c.clipMinutesTotal) || 0) * 60,
              is_missing: true
            });
          });
      }
    }
  }

  const release = localRelease || catalogRelease;
  if (!release) return null;

  // Enrich local release with catalog shoot_date/chapters if missing locally
  if (localRelease && catalogRelease) {
    if (!release.shoot_date && catalogRelease.shoot_date) release.shoot_date = catalogRelease.shoot_date;
    if (!release.shoot_location && catalogRelease.shoot_location) release.shoot_location = catalogRelease.shoot_location;
    if (!release.chapters && catalogRelease.chapters?.length) release.chapters = catalogRelease.chapters;
  }

  // Merge performers (prefer local DB entries, supplement from catalog)
  const performers = localPerformers.length > 0 ? localPerformers : catalogPerformers;
  if (localPerformers.length > 0 && catalogPerformers.length > 0) {
    for (const lp of localPerformers) {
      const match = catalogPerformers.find((cp) => slugifyName(cp.slug) === slugifyName(lp.slug));
      if (match) {
        if (lp.ageAtShoot == null && match.ageAtShoot != null) lp.ageAtShoot = match.ageAtShoot;
        if (match.releaseCount > lp.releaseCount) lp.releaseCount = match.releaseCount;
      }
    }
  }

  // Merge primary performer's discography (deduped by set_number or id, preferring owned)
  const discMap = new Map();
  for (const item of localPrimaryDiscography) {
    const k = item.set_number ? `num:${item.set_number}` : `id:${item.id}`;
    discMap.set(k, item);
  }
  for (const item of catalogPrimaryDiscography) {
    const k = item.set_number ? `num:${item.set_number}` : `id:${item.id}`;
    if (!discMap.has(k)) discMap.set(k, item);
  }

  const discList = Array.from(discMap.values()).sort((a, b) => {
    const da = a.shoot_date || a.release_date || '';
    const db2 = b.shoot_date || b.release_date || '';
    return da.localeCompare(db2) || (a.set_number || 0) - (b.set_number || 0);
  });

  const currentIdx = discList.findIndex((item) =>
    (release.set_number && item.set_number === release.set_number) ||
    (item.slug && release.slug && item.slug.toLowerCase() === release.slug.toLowerCase()) ||
    (item.id && release.id && String(item.id) === String(release.id))
  );

  const prevRelease = currentIdx > 0 ? discList[currentIdx - 1] : null;
  const nextRelease = currentIdx >= 0 && currentIdx < discList.length - 1 ? discList[currentIdx + 1] : null;

  // Build "More by Performer" (up to 6 neighboring / newest releases excluding current)
  const others = discList.filter((_, i) => i !== currentIdx);
  let moreByPerformer = [];
  if (others.length <= 6) {
    moreByPerformer = [...others].reverse();
  } else if (currentIdx >= 0) {
    // Pick 3 newer + 3 older neighbors around current release for cohesive chronological discovery
    const newer = discList.slice(currentIdx + 1, currentIdx + 4).reverse();
    const older = discList.slice(Math.max(0, currentIdx - 3), currentIdx).reverse();
    moreByPerformer = [...newer, ...older].slice(0, 6);
    if (moreByPerformer.length < 6) {
      const seen = new Set(moreByPerformer.map((x) => x.slug || x.id));
      for (const item of [...others].reverse()) {
        if (moreByPerformer.length >= 6) break;
        const k = item.slug || item.id;
        if (!seen.has(k)) {
          seen.add(k);
          moreByPerformer.push(item);
        }
      }
    }
  } else {
    moreByPerformer = [...others].reverse().slice(0, 6);
  }

  // Build global media-type fallback Prev/Next (newest-first, matching default directory order)
  const browseMap = new Map();
  for (const item of localAllReleases) {
    const k = item.set_number ? `num:${item.set_number}` : `id:${item.id}`;
    browseMap.set(k, item);
  }
  for (const item of catalogAllReleases) {
    const k = item.set_number ? `num:${item.set_number}` : `id:${item.id}`;
    if (!browseMap.has(k)) browseMap.set(k, item);
  }
  const allMerged = Array.from(browseMap.values());
  const isPurePhoto = release.type === 'photo';
  const browseScope = isPurePhoto ? 'photo' : (release.type === 'video' ? 'video' : 'collections');
  const browseLabel = isPurePhoto ? 'Photo Sets' : (release.type === 'video' ? 'Videos' : 'Collections');
  const browseFiltered = allMerged
    .filter((item) => {
      if (isPurePhoto) return Number(item.photo_count) > 0 || item.type === 'photo' || item.type === 'hybrid';
      return Number(item.video_duration) > 0 || item.type === 'video' || item.type === 'hybrid';
    })
    .sort((a, b) => {
      const da = a.release_date || a.shoot_date || '';
      const db2 = b.release_date || b.shoot_date || '';
      return db2.localeCompare(da) || (b.set_number || 0) - (a.set_number || 0);
    });
  const browseIdx = browseFiltered.findIndex((item) =>
    (release.set_number && item.set_number === release.set_number) ||
    (item.slug && release.slug && item.slug.toLowerCase() === release.slug.toLowerCase()) ||
    (item.id && release.id && String(item.id) === String(release.id))
  );
  const browsePrev = browseIdx > 0 ? browseFiltered[browseIdx - 1] : null;
  const browseNext = browseIdx >= 0 && browseIdx < browseFiltered.length - 1 ? browseFiltered[browseIdx + 1] : null;

  return {
    vault: studio?.id || folder,
    isCatalogOnly: Boolean(release.is_missing),
    release,
    performers,
    discography: {
      index: currentIdx >= 0 ? currentIdx + 1 : null,
      total: discList.length,
      prev: prevRelease,
      next: nextRelease
    },
    browseNav: {
      scope: browseScope,
      label: browseLabel,
      index: browseIdx >= 0 ? browseIdx + 1 : null,
      total: browseFiltered.length,
      prev: browsePrev,
      next: browseNext
    },
    moreByPerformer
  };
}

function attachCollectionContextRoutes(app, { folder, studio, studioSitesRoot }) {
  app.get('/css/collection_linking.css', (_req, res) => {
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
    res.sendFile(path.join(__dirname, 'collection_linking.css'));
  });

  app.get('/js/collection_linking.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.sendFile(path.join(__dirname, 'collection_linking.js'));
  });

  app.get('/api/collections/:identifier/context', (req, res) => {
    const identifier = String(req.params.identifier || '').trim();
    if (!identifier || identifier.length > 220) {
      return res.status(400).json({ error: 'Invalid collection identifier' });
    }
    try {
      const payload = resolveCollectionContext({
        folder,
        studio,
        studioSitesRoot,
        identifier
      });
      if (!payload) {
        return res.status(404).json({ error: 'Collection not found' });
      }
      res.set('Cache-Control', 'private, max-age=120');
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to resolve collection context' });
    }
  });
}

module.exports = {
  parseSetNumberFromIdentifier,
  sanitizeStudioUrl,
  resolveCollectionContext,
  attachCollectionContextRoutes
};
