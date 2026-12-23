const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');
const locEngine = require('./locations');

const DB_PATH = process.env.DB_PATH || (process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'library.sqlite') : path.join(__dirname, '..', 'data', 'library.sqlite'));
const DATA_DIR = process.env.DATA_DIR || path.dirname(DB_PATH);
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

let db = new DatabaseSync(DB_PATH);

// Enable WAL mode for performance
db.exec(`PRAGMA journal_mode = WAL;`);
db.exec(`PRAGMA foreign_keys = ON;`);
db.exec(`PRAGMA busy_timeout = 5000;`);

// Create Schema
db.exec(`
  CREATE TABLE IF NOT EXISTS models (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    bio TEXT,
    avatar_url TEXT,
    banner_url TEXT,
    measurements TEXT,
    country TEXT,
    birthdate TEXT,
    deathdate TEXT,
    gender TEXT DEFAULT 'female',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sets (
    id TEXT PRIMARY KEY,
    model_id TEXT NOT NULL,
    set_number INTEGER,
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('photo', 'video', 'hybrid')),
    release_date TEXT,
    description TEXT,
    cover_image TEXT,
    photo_count INTEGER DEFAULT 0,
    video_duration INTEGER DEFAULT 0, -- in seconds
    resolution TEXT DEFAULT '4K UHD',
    rating REAL DEFAULT 5.0,
    user_rating REAL,
    views INTEGER DEFAULT 0,
    folder_path TEXT,
    source_id TEXT DEFAULT 'primary',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS api_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    key_prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    scopes TEXT DEFAULT 'read:sets,read:performers',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_used_at DATETIME,
    is_active INTEGER DEFAULT 1
  );
`);

// Safe migration for existing databases
try {
  db.exec(`ALTER TABLE sets ADD COLUMN source_id TEXT DEFAULT 'primary';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN user_rating REAL;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN ai_status TEXT DEFAULT 'unprocessed';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN ai_tagged_at DATETIME;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE set_tags ADD COLUMN confidence REAL DEFAULT 1.0;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE set_tags ADD COLUMN is_ai_generated INTEGER DEFAULT 0;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE tags ADD COLUMN category TEXT DEFAULT 'general';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE models ADD COLUMN aliases TEXT DEFAULT '';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE models ADD COLUMN birthdate TEXT DEFAULT '';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE models ADD COLUMN deathdate TEXT DEFAULT '';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN shoot_date TEXT;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN shoot_location TEXT;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN studio TEXT DEFAULT 'InTheCrack';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN metadata_source TEXT DEFAULT 'local';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE models ADD COLUMN height INTEGER;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE models ADD COLUMN weight INTEGER;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE models ADD COLUMN ethnicity TEXT;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE models ADD COLUMN itc_model_id INTEGER;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE models ADD COLUMN itc_rating REAL;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE models ADD COLUMN gender TEXT DEFAULT 'female';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN region_id INTEGER;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN scenes TEXT;`);
} catch (e) {}

db.exec(`

  CREATE TABLE IF NOT EXISTS media_items (
    id TEXT PRIMARY KEY,
    set_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('photo', 'video')),
    filename TEXT NOT NULL,
    relative_path TEXT NOT NULL,
    thumb_path TEXT,
    width INTEGER,
    height INTEGER,
    duration INTEGER,
    file_size INTEGER,
    order_index INTEGER DEFAULT 0,
    title TEXT,
    description TEXT,
    release_date TEXT,
    clip_number INTEGER,
    FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    category TEXT DEFAULT 'general'
  );

  CREATE TABLE IF NOT EXISTS set_tags (
    set_id TEXT NOT NULL,
    tag_id INTEGER NOT NULL,
    confidence REAL DEFAULT 1.0,
    is_ai_generated INTEGER DEFAULT 0,
    PRIMARY KEY(set_id, tag_id),
    FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE CASCADE,
    FOREIGN KEY(tag_id) REFERENCES tags(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS set_models (
    set_id TEXT NOT NULL,
    model_id TEXT NOT NULL,
    is_primary INTEGER DEFAULT 0,
    order_index INTEGER DEFAULT 0,
    PRIMARY KEY(set_id, model_id),
    FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE CASCADE,
    FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_set_models_model ON set_models(model_id);
  CREATE INDEX IF NOT EXISTS idx_set_models_set ON set_models(set_id);

  CREATE TABLE IF NOT EXISTS performer_faces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    model_id TEXT NOT NULL,
    embedding TEXT NOT NULL,
    source_image TEXT,
    face_score REAL DEFAULT 1.0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_performer_faces_model ON performer_faces(model_id);
`);

try { db.exec(`ALTER TABLE media_items ADD COLUMN title TEXT;`); } catch (e) {}
try { db.exec(`ALTER TABLE media_items ADD COLUMN description TEXT;`); } catch (e) {}
try { db.exec(`ALTER TABLE media_items ADD COLUMN release_date TEXT;`); } catch (e) {}
try { db.exec(`ALTER TABLE media_items ADD COLUMN clip_number INTEGER;`); } catch (e) {}
try { db.exec(`CREATE INDEX IF NOT EXISTS idx_media_items_set ON media_items(set_id);`); } catch (e) {}

function parsePerformerNames(rawName) {
  if (!rawName) return [];
  const parts = rawName
    .split(/\s*(?:&|\band\b|\+|\/|,)\s*/i)
    .map(s => s.trim())
    .filter(s => s.length > 0 && !/^(and|&|\+)$/i.test(s));
  return parts.length > 0 ? parts : [rawName.trim()];
}

// Migration: Backfill set_models from existing sets
try {
  db.prepare(`
    INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary, order_index)
    SELECT id, model_id, 1, 0 FROM sets WHERE model_id IS NOT NULL AND model_id != '';
  `).run();
} catch (e) {
  console.warn('Set models backfill notice:', e.message);
}

// Migration: Auto-migrate any composite models into individual performers
try {
  const compositeModels = db.prepare(`
    SELECT id, name, slug FROM models 
    WHERE name LIKE '%&%' OR name LIKE '% and %' OR name LIKE '%+%' OR name LIKE '%,%'
  `).all();

  if (compositeModels.length > 0) {
    const insertModelStmt = db.prepare(`
      INSERT INTO models (id, name, slug, bio, avatar_url, banner_url, country)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const findModelStmt = db.prepare(`SELECT id, name, slug FROM models WHERE id = ? OR slug = ? OR LOWER(name) = LOWER(?)`);
    const insertSetModelStmt = db.prepare(`
      INSERT OR REPLACE INTO set_models (set_id, model_id, is_primary, order_index)
      VALUES (?, ?, ?, ?)
    `);
    const updateSetPrimaryModel = db.prepare(`UPDATE sets SET model_id = ? WHERE id = ?`);
    const deleteCompositeModel = db.prepare(`DELETE FROM models WHERE id = ?`);
    const deleteOldSetModel = db.prepare(`DELETE FROM set_models WHERE model_id = ?`);

    for (const cm of compositeModels) {
      const individualNames = parsePerformerNames(cm.name);
      if (individualNames.length <= 1) continue;

      const setsForCm = db.prepare(`SELECT id, title FROM sets WHERE model_id = ?`).all(cm.id);
      const resolved = [];
      for (let i = 0; i < individualNames.length; i++) {
        const pName = individualNames[i];
        const pSlug = pName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const pId = `m-${pSlug}`;

        let mRow = findModelStmt.get(pId, pSlug, pName);
        if (!mRow) {
          insertModelStmt.run(
            pId,
            pName,
            pSlug,
            'Resident performer featured in studio releases.',
            '/assets/demo/avatars/default.webp',
            '/assets/demo/banners/default.webp',
            'International'
          );
          mRow = { id: pId, name: pName, slug: pSlug };
        }
        resolved.push({ id: mRow.id, name: pName, isPrimary: i === 0, orderIndex: i });
      }

      for (const set of setsForCm) {
        if (resolved.length > 0) {
          updateSetPrimaryModel.run(resolved[0].id, set.id);
        }
        for (const mInfo of resolved) {
          insertSetModelStmt.run(set.id, mInfo.id, mInfo.isPrimary ? 1 : 0, mInfo.orderIndex);
        }
      }

      deleteOldSetModel.run(cm.id);
      deleteCompositeModel.run(cm.id);
    }
  }
} catch (e) {
  console.warn('Composite models migration notice:', e.message);
}

// Migration: Ensure set titles follow "#Number Model Name(s)"
try {
  const existingSets = db.prepare(`SELECT id, set_number, title FROM sets`).all();
  const getSetModelsStmt = db.prepare(`
    SELECT m.name 
    FROM set_models sm 
    JOIN models m ON sm.model_id = m.id 
    WHERE sm.set_id = ? 
    ORDER BY sm.is_primary DESC, sm.order_index ASC
  `);
  
  const updateTitleStmt = db.prepare(`UPDATE sets SET title = ? WHERE id = ?`);
  for (const s of existingSets) {
    if (s.set_number) {
      const perfRows = getSetModelsStmt.all(s.id);
      const perfNames = perfRows.map(r => r.name).filter(Boolean).join(' & ');
      if (perfNames) {
        const targetTitle = `#${s.set_number} ${perfNames}`;
        if (s.title !== targetTitle) {
          updateTitleStmt.run(targetTitle, s.id);
        }
      }
    }
  }
} catch (e) {
  console.warn('Set title formatting notice:', e.message);
}

// Migration: Remove video quality tags from picture/photo sets
try {
  db.prepare(`
    DELETE FROM set_tags 
    WHERE set_id IN (SELECT id FROM sets WHERE type = 'photo')
      AND tag_id IN (
        SELECT id FROM tags 
        WHERE LOWER(name) IN ('4k', '4k uhd', '4k-uhd', '1080p', '1080p full hd', '720p', '60fps', '4k 60fps', '2160p', '1440p', '8k', '8k ultra-hd', '8k uhd', 'uhd', 'hd')
           OR LOWER(slug) IN ('4k', '4k-uhd', '1080p', '720p', '60fps', '2160p', '1440p', '8k', '8k-uhd')
      )
  `).run();
} catch (e) {
  console.warn('Quality tag cleanup notice:', e.message);
}

/**
 * Automatically synchronize InTheCrack Collection #7 (Lesbian / Multi-Performer) tags
 * for a set whenever > 1 performer is linked in set_models.
 */
function syncLesbianCollectionForSet(setId) {
  if (!setId) return { isLesbian: false, modelCount: 0 };
  try {
    const modelCountRow = db.prepare(`SELECT COUNT(DISTINCT model_id) as count FROM set_models WHERE set_id = ?`).get(setId);
    const modelCount = modelCountRow ? modelCountRow.count : 0;

    // Ensure Lesbian / Duo / Trio collection tags exist
    db.prepare(`INSERT OR IGNORE INTO tags (name, slug, category) VALUES ('Lesbian', 'lesbian', 'collection')`).run();
    db.prepare(`INSERT OR IGNORE INTO tags (name, slug, category) VALUES ('Duo', 'duo', 'collection')`).run();
    db.prepare(`INSERT OR IGNORE INTO tags (name, slug, category) VALUES ('Trio', 'trio', 'collection')`).run();

    const lesbianTag = db.prepare(`SELECT id FROM tags WHERE slug = 'lesbian'`).get();
    const duoTag = db.prepare(`SELECT id FROM tags WHERE slug = 'duo'`).get();
    const trioTag = db.prepare(`SELECT id FROM tags WHERE slug = 'trio'`).get();
    const soloTag = db.prepare(`SELECT id FROM tags WHERE slug = 'solo'`).get();

    if (modelCount > 1) {
      const insertSetTag = db.prepare(`
        INSERT OR REPLACE INTO set_tags (set_id, tag_id, confidence, is_ai_generated)
        VALUES (?, ?, 1.0, 0)
      `);
      if (lesbianTag) insertSetTag.run(setId, lesbianTag.id);
      if (modelCount === 2 && duoTag) insertSetTag.run(setId, duoTag.id);
      if (modelCount >= 3 && trioTag) insertSetTag.run(setId, trioTag.id);
      // Remove contradictory 'Solo' tag if present on a multi-performer set
      if (soloTag) {
        db.prepare(`DELETE FROM set_tags WHERE set_id = ? AND tag_id = ?`).run(setId, soloTag.id);
      }
      return { isLesbian: true, modelCount };
    } else {
      // If performer count dropped to <= 1, clean up auto-assigned Duo/Trio/Lesbian tags
      const idsToRemove = [lesbianTag?.id, duoTag?.id, trioTag?.id].filter(Boolean);
      for (const tid of idsToRemove) {
        db.prepare(`DELETE FROM set_tags WHERE set_id = ? AND tag_id = ?`).run(setId, tid);
      }
      return { isLesbian: false, modelCount };
    }
  } catch (err) {
    console.warn(`syncLesbianCollectionForSet notice (${setId}):`, err.message);
    return { isLesbian: false, modelCount: 0 };
  }
}

function syncAllLesbianCollectionSets() {
  try {
    const multiPerformerSets = db.prepare(`
      SELECT set_id, COUNT(DISTINCT model_id) as model_count
      FROM set_models
      GROUP BY set_id
      HAVING model_count > 1
    `).all();
    for (const row of multiPerformerSets) {
      syncLesbianCollectionForSet(row.set_id);
    }
    return multiPerformerSets.length;
  } catch (err) {
    console.warn('Lesbian collection migration notice:', err.message);
    return 0;
  }
}

// Migration: Backfill Lesbian Collection (#7) tags for all existing multi-performer sets
syncAllLesbianCollectionSets();

/**
 * Synchronize sets.rating with the authentic InTheCrack Studio Rating (itc_rating)
 * of the set's performer(s) whenever a set still has the artificial 5.0 placeholder (or NULL/0).
 * For multi-performer (Duo/Trio/Lesbian) sets, computes the exact average studio rating across co-stars.
 */
function syncSetStudioRatings({ forceResetAll = false } = {}) {
  try {
    const whereClause = forceResetAll
      ? '1=1'
      : '(s.rating IS NULL OR s.rating = 0 OR ABS(s.rating - 5.0) < 0.001)';

    const info = db.prepare(`
      UPDATE sets AS s
      SET rating = COALESCE(
        (
          SELECT ROUND(AVG(m.itc_rating), 2)
          FROM set_models sm
          JOIN models m ON sm.model_id = m.id
          WHERE sm.set_id = s.id AND m.itc_rating IS NOT NULL AND m.itc_rating > 0
        ),
        (
          SELECT ROUND(m2.itc_rating, 2)
          FROM models m2
          WHERE m2.id = s.model_id AND m2.itc_rating IS NOT NULL AND m2.itc_rating > 0
        ),
        s.rating
      )
      WHERE ${whereClause}
    `).run();

    return info.changes || 0;
  } catch (err) {
    console.warn('Studio rating sync notice:', err.message);
    return 0;
  }
}

// Migration: Replace artificial 5.00 placeholder ratings on sets with authentic performer studio ratings
syncSetStudioRatings();

module.exports = {
  get db() { return db; },
  parsePerformerNames,
  syncLesbianCollectionForSet,
  syncAllLesbianCollectionSets,
  syncSetStudioRatings,
  // Model queries
  getAllModels({ search = '', sortBy = 'sets', country = '' } = {}) {
    let orderClause = 'ORDER BY set_count DESC, m.name ASC';
    if (sortBy === 'name') orderClause = 'ORDER BY m.name ASC';
    else if (sortBy === 'rating') orderClause = 'ORDER BY COALESCE(m.itc_rating, 0) DESC, set_count DESC, m.name ASC';
    else if (sortBy === 'country' || sortBy === 'nationality') {
      orderClause = "ORDER BY (CASE WHEN m.country IS NULL OR TRIM(m.country) = '' OR LOWER(m.country) = 'international' THEN 1 ELSE 0 END), m.country ASC, m.name ASC";
    }
    else if (sortBy === 'age' || sortBy === 'youngest') {
      orderClause = "ORDER BY (CASE WHEN m.birthdate IS NULL OR TRIM(m.birthdate) = '' THEN 1 ELSE 0 END), m.birthdate DESC, m.name ASC";
    }
    else if (sortBy === 'age_desc' || sortBy === 'oldest') {
      orderClause = "ORDER BY (CASE WHEN m.birthdate IS NULL OR TRIM(m.birthdate) = '' THEN 1 ELSE 0 END), m.birthdate ASC, m.name ASC";
    }
    else if (sortBy === 'photos') orderClause = 'ORDER BY total_photos DESC, m.name ASC';
    else if (sortBy === 'recent') orderClause = 'ORDER BY m.created_at DESC, m.name ASC';
    else if (sortBy === 'views') orderClause = 'ORDER BY total_views DESC, m.name ASC';
    else if (sortBy === 'shoot_date' || sortBy === 'shoot_date_desc') {
      orderClause = "ORDER BY (CASE WHEN latest_shoot_date IS NULL OR TRIM(latest_shoot_date) = '' THEN 1 ELSE 0 END), latest_shoot_date DESC, m.name ASC";
    }
    else if (sortBy === 'shoot_date_asc') {
      orderClause = "ORDER BY (CASE WHEN earliest_shoot_date IS NULL OR TRIM(earliest_shoot_date) = '' THEN 1 ELSE 0 END), earliest_shoot_date ASC, m.name ASC";
    }

    const conditions = [];
    const params = [];
    if (search) {
      const qClean = search.trim();
      const qStart = qClean + ' %';
      const qEnd = '% ' + qClean;
      const qMid = '% ' + qClean + ' %';
      conditions.push('(m.name = ? OR m.name LIKE ? OR m.name LIKE ? OR m.name LIKE ? OR m.country LIKE ? OR m.bio LIKE ? OR m.aliases LIKE ?)');
      params.push(qClean, qStart, qEnd, qMid, `%${qClean}%`, `%${qClean}%`, `%${qClean}%`);
    }
    if (country && country !== 'all') {
      conditions.push('LOWER(m.country) = LOWER(?)');
      params.push(country);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT m.*, 
        COUNT(DISTINCT sm.set_id) as set_count,
        COALESCE(SUM(s.photo_count), 0) as total_photos,
        COALESCE(SUM(s.video_duration), 0) as total_video_duration,
        COALESCE(SUM(s.views), 0) as total_views,
        MAX(COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date)) as latest_shoot_date,
        MIN(COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date)) as earliest_shoot_date,
        COALESCE(
          NULLIF(m.avatar_url, '/assets/demo/avatars/default.webp'),
          (SELECT s2.cover_image FROM sets s2 JOIN set_models sm2 ON s2.id = sm2.set_id WHERE sm2.model_id = m.id AND s2.cover_image IS NOT NULL AND s2.cover_image != '' ORDER BY s2.release_date DESC, s2.set_number DESC LIMIT 1),
          m.avatar_url
        ) as avatar_url,
        COALESCE(
          NULLIF(m.banner_url, '/assets/demo/banners/default.webp'),
          (SELECT s3.cover_image FROM sets s3 JOIN set_models sm3 ON s3.id = sm3.set_id WHERE sm3.model_id = m.id AND s3.cover_image IS NOT NULL AND s3.cover_image != '' ORDER BY s3.release_date DESC, s3.set_number DESC LIMIT 1),
          m.banner_url
        ) as banner_url
      FROM models m 
      LEFT JOIN set_models sm ON m.id = sm.model_id 
      LEFT JOIN sets s ON sm.set_id = s.id 
      ${whereClause}
      GROUP BY m.id 
      ${orderClause}
    `;

    const models = db.prepare(query).all(...params);

    // Attach recent set covers for previews & resolve vertical portrait avatar
    const getRecentCovers = db.prepare(`
      SELECT s.id, s.cover_image, s.title, s.slug, s.type, s.photo_count, s.video_duration, s.set_number, s.release_date
      FROM sets s
      JOIN set_models sm ON s.id = sm.set_id
      WHERE sm.model_id = ? AND s.cover_image IS NOT NULL AND s.cover_image != '' 
      ORDER BY s.release_date DESC, s.set_number DESC 
      LIMIT 16
    `);

    return models.map(m => {
      const recentSets = getRecentCovers.all(m.id);
      const verticalAvatar = this.resolveVerticalModelAvatar(m, recentSets);
      return {
        ...m,
        avatar_url: verticalAvatar,
        portrait_url: verticalAvatar,
        recent_sets: recentSets
      };
    });
  },

  /**
   * Resolve a vertical (portrait: height > width) photo for a performer's avatar
   * instead of using a horizontal 16:9 collection cover or video thumbnail.
   */
  resolveVerticalModelAvatar(model, sets = []) {
    if (!model) return '/assets/demo/avatars/default.webp';
    const rawAvatar = model.avatar_url || '';
    const defaultAvatar = '/assets/demo/avatars/default.webp';

    // Preserve custom user-uploaded avatars (/media/models/.../avatar...) or explicit portrait URLs
    const isCustomUploadedAvatar =
      rawAvatar &&
      rawAvatar !== defaultAvatar &&
      (rawAvatar.includes('/media/models/') || rawAvatar.includes('_portrait') || rawAvatar.includes('/api/itc/portrait/'));
    if (isCustomUploadedAvatar) {
      return rawAvatar;
    }

    // Check if current avatar is missing, default, or a horizontal set cover / poster
    const setCovers = new Set((sets || []).map(s => s.cover_image).filter(Boolean));
    const isHorizontalCover =
      !rawAvatar ||
      rawAvatar === defaultAvatar ||
      rawAvatar.startsWith('/api/itc/cover/') ||
      rawAvatar.startsWith('/cache/thumbs/sets/') ||
      /set\d+_cover\.webp$/i.test(rawAvatar) ||
      setCovers.has(rawAvatar);

    if (!isHorizontalCover && !rawAvatar.startsWith('/assets/demo/avatars/')) {
      return rawAvatar;
    }

    // 1. Look for a local vertical photo (height > width) in media_items for this performer
    try {
      const verticalMedia = db.prepare(`
        SELECT mi.relative_path, mi.thumb_path, mi.width, mi.height
        FROM media_items mi
        JOIN set_models sm ON mi.set_id = sm.set_id
        WHERE sm.model_id = ? AND mi.type = 'photo' AND mi.height > mi.width
        ORDER BY mi.order_index ASC
        LIMIT 1
      `).get(model.id);

      if (verticalMedia && (verticalMedia.thumb_path || verticalMedia.relative_path)) {
        return verticalMedia.thumb_path || verticalMedia.relative_path;
      }
    } catch (_) {}

    // 2. If performer has official InTheCrack sets (with set_number), use the vertical sample still portrait endpoint
    const setWithNumber = (sets || []).find(s => s.set_number && Number(s.set_number) > 0);
    if (setWithNumber) {
      return `/api/itc/portrait/${setWithNumber.set_number}`;
    }

    try {
      const dbSetWithNumber = db.prepare(`
        SELECT s.set_number
        FROM sets s
        JOIN set_models sm ON s.id = sm.set_id
        WHERE sm.model_id = ? AND s.set_number IS NOT NULL
        ORDER BY s.release_date DESC, s.set_number DESC
        LIMIT 1
      `).get(model.id);
      if (dbSetWithNumber && dbSetWithNumber.set_number) {
        return `/api/itc/portrait/${dbSetWithNumber.set_number}`;
      }
    } catch (_) {}

    // 3. If avatar is already a specific demo avatar (/assets/demo/avatars/modelX.webp), keep it (rendered as vertical 400x600 portrait)
    if (rawAvatar && rawAvatar.startsWith('/assets/demo/avatars/') && rawAvatar !== defaultAvatar) {
      return rawAvatar;
    }

    // 4. Fallback to vertical portrait generator URL for this performer
    const slugOrId = model.slug || model.id || 'default';
    return `/assets/demo/avatars/${encodeURIComponent(slugOrId)}_portrait.webp`;
  },

  getPerformerCountries() {
    return db.prepare(`
      SELECT 
        COALESCE(NULLIF(TRIM(m.country), ''), 'International') as country, 
        COUNT(DISTINCT m.id) as count,
        COUNT(DISTINCT m.id) as model_count,
        COUNT(DISTINCT s.id) as set_count
      FROM models m 
      LEFT JOIN set_models sm ON m.id = sm.model_id
      LEFT JOIN sets s ON sm.set_id = s.id OR s.model_id = m.id
      GROUP BY LOWER(COALESCE(NULLIF(TRIM(m.country), ''), 'International')) 
      ORDER BY count DESC, country ASC
    `).all();
  },

  getModelBySlug(slug) {
    const model = db.prepare(`SELECT * FROM models WHERE slug = ? OR id = ?`).get(slug, slug);
    if (!model) return null;

    const sets = db.prepare(`
      SELECT DISTINCT s.*, m.name as model_name, m.slug as model_slug 
      FROM sets s 
      JOIN set_models sm ON s.id = sm.set_id 
      JOIN models m ON s.model_id = m.id 
      WHERE sm.model_id = ? 
      ORDER BY s.release_date DESC, s.set_number DESC
    `).all(model.id);

    // Batch attach all models to each set
    if (sets.length > 0) {
      const setIds = sets.map(s => s.id);
      const placeholders = setIds.map(() => '?').join(',');
      const setModelsRows = db.prepare(`
        SELECT sm.set_id, sm.is_primary, sm.order_index, m.id, m.name, m.slug, m.avatar_url, m.country, m.birthdate, m.deathdate, m.itc_rating, m.height, m.weight, m.measurements, m.ethnicity
        FROM set_models sm
        JOIN models m ON sm.model_id = m.id
        WHERE sm.set_id IN (${placeholders})
        ORDER BY sm.is_primary DESC, sm.order_index ASC
      `).all(...setIds);

      const modelsBySet = {};
      for (const row of setModelsRows) {
        if (!modelsBySet[row.set_id]) modelsBySet[row.set_id] = [];
        modelsBySet[row.set_id].push({
          id: row.id,
          name: row.name,
          slug: row.slug,
          avatar_url: row.avatar_url,
          country: row.country,
          birthdate: row.birthdate,
          deathdate: row.deathdate,
          itc_rating: row.itc_rating,
          height: row.height,
          weight: row.weight,
          measurements: row.measurements,
          ethnicity: row.ethnicity,
          is_primary: Boolean(row.is_primary)
        });
      }

      for (const s of sets) {
        s.models = modelsBySet[s.id] || (s.model_name ? [{ id: s.model_id, name: s.model_name, slug: s.model_slug, is_primary: true }] : []);
      }
    }

    // Resolve vertical portrait photo for avatar (never fall back to horizontal 16:9 cover_image)
    const avatar_url = this.resolveVerticalModelAvatar(model, sets);
    let banner_url = model.banner_url;
    const defaultBanner = '/assets/demo/banners/default.webp';

    if ((!banner_url || banner_url === defaultBanner) && sets.length > 0) {
      banner_url = sets[0].cover_image;
    }

    // Also collect vertical photos across the model's sets for portrait gallery / switcher
    let vertical_photos = [];
    try {
      vertical_photos = db.prepare(`
        SELECT mi.relative_path as url, mi.thumb_path, mi.width, mi.height, mi.set_id
        FROM media_items mi
        JOIN set_models sm ON mi.set_id = sm.set_id
        WHERE sm.model_id = ? AND mi.type = 'photo' AND mi.height > mi.width
        ORDER BY mi.order_index ASC
        LIMIT 12
      `).all(model.id);
    } catch (_) {}

    if (vertical_photos.length === 0 && sets.length > 0) {
      vertical_photos = sets
        .filter(s => s.set_number && Number(s.set_number) > 0)
        .slice(0, 8)
        .map(s => ({
          url: `/api/itc/portrait/${s.set_number}`,
          thumb_path: `/api/itc/portrait/${s.set_number}`,
          width: 1000,
          height: 1500,
          set_id: s.id,
          set_number: s.set_number
        }));
    }

    // Aggregate statistics
    const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
    const totalVideoDuration = sets.reduce((sum, s) => sum + (s.video_duration || 0), 0);
    const totalViews = sets.reduce((sum, s) => sum + (s.views || 0), 0);
    const photoSetsCount = sets.filter(s => s.type === 'photo' || s.type === 'hybrid' || (s.photo_count && s.photo_count > 0)).length;
    const videoSetsCount = sets.filter(s => s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0)).length;
    const studioRating = model.itc_rating ? Number(Number(model.itc_rating).toFixed(2)) : null;
    const ratedSets = sets.filter(s => s.rating && Math.abs(s.rating - 5.0) >= 0.001);
    const avgSetRating = ratedSets.length > 0
      ? ratedSets.reduce((sum, s) => sum + Number(s.rating), 0) / ratedSets.length
      : null;
    const avgRating = studioRating || avgSetRating || 0;

    // Distinct tags associated with this model's sets
    const tags = db.prepare(`
      SELECT t.id, t.name, t.slug, COALESCE(t.category, 'general') as category, COUNT(DISTINCT st.set_id) as count
      FROM tags t
      JOIN set_tags st ON t.id = st.tag_id
      JOIN set_models sm ON st.set_id = sm.set_id
      WHERE sm.model_id = ?
      GROUP BY t.id
      ORDER BY count DESC, t.name ASC
      LIMIT 20
    `).all(model.id);

    return {
      ...model,
      avatar_url,
      portrait_url: avatar_url,
      vertical_photos,
      banner_url,
      sets,
      tags,
      stats: {
        totalSets: sets.length,
        photoSets: photoSetsCount,
        videoSets: videoSetsCount,
        totalPhotos,
        totalVideoDuration,
        totalViews,
        studioRating,
        avgRating: Number(avgRating.toFixed(2))
      }
    };
  },

  updateModel(id, updates) {
    const allowed = ['name', 'bio', 'measurements', 'country', 'birthdate', 'deathdate', 'avatar_url', 'banner_url', 'aliases', 'height', 'weight', 'ethnicity', 'itc_model_id', 'itc_rating', 'gender'];
    const fields = [];
    const values = [];

    for (const key of allowed) {
      if (updates[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(updates[key]);
      }
    }

    if (fields.length === 0) return false;

    values.push(id, id);
    const stmt = db.prepare(`UPDATE models SET ${fields.join(', ')} WHERE id = ? OR slug = ?`);
    const info = stmt.run(...values);
    return info.changes > 0;
  },

  updateSet(id, updates) {
    const allowed = ['release_date', 'title', 'description', 'rating', 'user_rating', 'set_number', 'shoot_date', 'shoot_location', 'studio', 'metadata_source', 'region_id', 'scenes'];
    const fields = [];
    const values = [];

    for (const key of allowed) {
      if (updates[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(updates[key]);
      }
    }

    if (fields.length === 0) return false;

    values.push(id, id);
    const stmt = db.prepare(`UPDATE sets SET ${fields.join(', ')} WHERE id = ? OR slug = ?`);
    const info = stmt.run(...values);
    return info.changes > 0;
  },

  // Set queries
  getReleaseYears({ type = null, tag = null, lesbian = false } = {}) {
    let query = `
      SELECT substr(s.release_date, 1, 4) as year, COUNT(*) as count 
      FROM sets s
      WHERE s.release_date IS NOT NULL AND length(s.release_date) >= 4
    `;
    const params = [];
    if (type === 'photo') {
      query += ` AND (s.type IN ('photo', 'hybrid') OR s.photo_count > 0)`;
    } else if (type === 'video') {
      query += ` AND (s.type IN ('video', 'hybrid') OR s.video_duration > 0)`;
    } else if (type && type !== 'all') {
      query += ` AND s.type = ?`;
      params.push(type);
    }
    if (lesbian || (tag && ['lesbian', 'duo', 'trio'].includes(String(tag).toLowerCase().trim()))) {
      query += ` AND (
        (SELECT COUNT(DISTINCT sm_l.model_id) FROM set_models sm_l WHERE sm_l.set_id = s.id) > 1
        OR s.id IN (SELECT st_l.set_id FROM set_tags st_l JOIN tags t_l ON st_l.tag_id = t_l.id WHERE t_l.slug = 'lesbian' OR LOWER(t_l.name) = 'lesbian')
      )`;
    }
    query += ` GROUP BY year ORDER BY year DESC`;
    return db.prepare(query).all(...params);
  },

  // Unified multi-facet filter builder for sets
  buildFilterConditions({
    type,
    modelId,
    tag,
    tags,
    tagMode = 'and',
    search = '',
    year = '',
    minYear,
    maxYear,
    country = '',
    studio = '',
    minRating,
    maxRating,
    minAge,
    maxAge,
    cast,
    regionId,
    location,
    shootLocation,
    resolution
  } = {}) {
    let joins = '';
    let where = ' WHERE 1=1';
    const params = [];

    if (modelId) {
      joins += ' JOIN set_models sm_filter ON s.id = sm_filter.set_id ';
      where += ' AND (sm_filter.model_id = ? OR s.model_id = ?)';
      params.push(modelId, modelId);
    }

    const tagList = [];
    if (tag) tagList.push(String(tag).trim());
    if (tags) {
      if (Array.isArray(tags)) tagList.push(...tags.map(t => String(t).trim()));
      else if (typeof tags === 'string') tagList.push(...tags.split(',').map(t => t.trim()).filter(Boolean));
    }

    if (tagList.length > 0) {
      const isLesbianOnly = tagList.length === 1 && tagList[0].toLowerCase() === 'lesbian';
      if (isLesbianOnly) {
        where += ` AND (
          (SELECT COUNT(DISTINCT sm_l.model_id) FROM set_models sm_l WHERE sm_l.set_id = s.id) > 1
          OR s.id IN (SELECT st_l.set_id FROM set_tags st_l JOIN tags t_l ON st_l.tag_id = t_l.id WHERE t_l.slug = 'lesbian' OR LOWER(t_l.name) = 'lesbian')
        )`;
      } else {
        const mode = (tagMode || 'and').toLowerCase();
        if (mode === 'or') {
          const placeholders = tagList.map(() => '?').join(',');
          where += ` AND s.id IN (
            SELECT st_or.set_id FROM set_tags st_or JOIN tags t_or ON st_or.tag_id = t_or.id WHERE t_or.slug IN (${placeholders}) OR t_or.name IN (${placeholders})
          )`;
          params.push(...tagList, ...tagList);
        } else {
          tagList.forEach(tVal => {
            if (tVal.toLowerCase() === 'lesbian') {
              where += ` AND (
                (SELECT COUNT(DISTINCT sm_l.model_id) FROM set_models sm_l WHERE sm_l.set_id = s.id) > 1
                OR s.id IN (SELECT st_l.set_id FROM set_tags st_l JOIN tags t_l ON st_l.tag_id = t_l.id WHERE t_l.slug = 'lesbian' OR LOWER(t_l.name) = 'lesbian')
              )`;
            } else {
              where += ` AND s.id IN (
                SELECT st_and.set_id FROM set_tags st_and JOIN tags t_and ON st_and.tag_id = t_and.id WHERE t_and.slug = ? OR t_and.name = ?
              )`;
              params.push(tVal, tVal);
            }
          });
        }
      }
    }

    if (type === 'photo') {
      where += " AND (s.type IN ('photo', 'hybrid') OR s.photo_count > 0)";
    } else if (type === 'video') {
      where += " AND (s.type IN ('video', 'hybrid') OR s.video_duration > 0)";
    } else if (type && type !== 'all') {
      where += ' AND s.type = ?';
      params.push(type);
    }

    if (country && country !== 'all') {
      where += ` AND (LOWER(m.country) = LOWER(?) OR s.id IN (
        SELECT sm_c.set_id FROM set_models sm_c JOIN models m_c ON sm_c.model_id = m_c.id WHERE LOWER(m_c.country) = LOWER(?)
      ))`;
      params.push(country, country);
    }

    if (search) {
      const qClean = search.trim();
      const qNum = parseInt(qClean.replace(/^#/, ''), 10);
      const isNum = !isNaN(qNum) && qNum > 0;
      const qStart = qClean + ' %';
      const qEnd = '% ' + qClean;
      const qMid = '% ' + qClean + ' %';
      const qComma = '% ' + qClean + ',%';
      const qAmp = '% ' + qClean + ' &%';

      where += ` AND (
        s.title = ? OR s.title LIKE ? OR s.title LIKE ? OR s.title LIKE ? OR s.title LIKE ? OR s.title LIKE ?
        ${isNum ? 'OR s.set_number = ? OR s.title LIKE ?' : ''}
        OR m.name = ? OR m.name LIKE ? OR m.name LIKE ? OR m.name LIKE ?
        OR m.aliases LIKE ?
        OR s.id IN (
          SELECT sm2.set_id FROM set_models sm2 JOIN models m2 ON sm2.model_id = m2.id
          WHERE m2.name = ? OR m2.name LIKE ? OR m2.name LIKE ? OR m2.name LIKE ? OR m2.aliases LIKE ?
        )
      )`;

      params.push(qClean, qStart, qEnd, qMid, qComma, qAmp);
      if (isNum) {
        params.push(qNum, `#${qNum}%`);
      }
      params.push(qClean, qStart, qEnd, qMid, `%${qClean}%`);
      params.push(qClean, qStart, qEnd, qMid, `%${qClean}%`);
    }

    if (year && year !== 'all') {
      where += ' AND substr(s.release_date, 1, 4) = ?';
      params.push(String(year));
    }
    if (minYear !== undefined && minYear !== null && minYear !== '' && !isNaN(Number(minYear))) {
      where += ' AND CAST(substr(s.release_date, 1, 4) AS INTEGER) >= ?';
      params.push(parseInt(minYear, 10));
    }
    if (maxYear !== undefined && maxYear !== null && maxYear !== '' && !isNaN(Number(maxYear))) {
      where += ' AND CAST(substr(s.release_date, 1, 4) AS INTEGER) <= ?';
      params.push(parseInt(maxYear, 10));
    }

    if (studio && studio !== 'all') {
      where += ' AND LOWER(s.studio) = LOWER(?)';
      params.push(studio);
    }

    if (minRating !== undefined && minRating !== null && minRating !== '' && !isNaN(Number(minRating))) {
      where += ' AND s.rating >= ?';
      params.push(parseFloat(minRating));
    }
    if (maxRating !== undefined && maxRating !== null && maxRating !== '' && !isNaN(Number(maxRating))) {
      where += ' AND s.rating <= ?';
      params.push(parseFloat(maxRating));
    }

    if (minAge !== undefined && minAge !== null && minAge !== '' && !isNaN(Number(minAge))) {
      where += " AND (m.birthdate IS NOT NULL AND m.birthdate != '' AND CAST(strftime('%Y', COALESCE(s.shoot_date, s.release_date)) - strftime('%Y', m.birthdate) - (strftime('%m-%d', COALESCE(s.shoot_date, s.release_date)) < strftime('%m-%d', m.birthdate)) AS INTEGER) >= ?)";
      params.push(parseInt(minAge, 10));
    }
    if (maxAge !== undefined && maxAge !== null && maxAge !== '' && !isNaN(Number(maxAge))) {
      where += " AND (m.birthdate IS NOT NULL AND m.birthdate != '' AND CAST(strftime('%Y', COALESCE(s.shoot_date, s.release_date)) - strftime('%Y', m.birthdate) - (strftime('%m-%d', COALESCE(s.shoot_date, s.release_date)) < strftime('%m-%d', m.birthdate)) AS INTEGER) <= ?)";
      params.push(parseInt(maxAge, 10));
    }

    if (cast && cast !== 'all') {
      const castMode = String(cast).toLowerCase();
      if (castMode === 'solo') {
        where += ' AND (SELECT COUNT(*) FROM set_models sm_cnt WHERE sm_cnt.set_id = s.id) <= 1';
      } else if (castMode === 'duo' || castMode === 'lesbian') {
        where += ' AND (SELECT COUNT(*) FROM set_models sm_cnt WHERE sm_cnt.set_id = s.id) = 2';
      } else if (castMode === 'group') {
        where += ' AND (SELECT COUNT(*) FROM set_models sm_cnt WHERE sm_cnt.set_id = s.id) >= 3';
      }
    }

    if (regionId && regionId !== 'all') {
      where += ' AND s.region_id = ?';
      params.push(parseInt(regionId, 10));
    }

    const activeLocation = location || shootLocation;
    if (activeLocation && activeLocation !== 'all') {
      const matchedLoc = locEngine.findLocationForString(activeLocation);
      if (matchedLoc && matchedLoc.aliases && matchedLoc.aliases.length > 0) {
        const placeholders = matchedLoc.aliases.map(() => '?').join(',');
        where += ` AND (s.shoot_location IN (${placeholders}) OR LOWER(s.shoot_location) LIKE LOWER(?) OR LOWER(s.shoot_location) LIKE LOWER(?))`;
        params.push(...matchedLoc.aliases, `%${matchedLoc.city}%`, `%${activeLocation}%`);
      } else {
        where += ' AND (LOWER(s.shoot_location) LIKE LOWER(?) OR s.shoot_location = ?)';
        params.push(`%${activeLocation}%`, activeLocation);
      }
    }

    if (resolution && resolution !== 'all') {
      const res = String(resolution).toLowerCase();
      if (res === '4k') {
        where += " AND (s.type IN ('video', 'hybrid') AND (s.set_number >= 955 OR s.resolution = '4k'))";
      } else if (res === '1080p') {
        where += " AND (s.type IN ('video', 'hybrid') AND (s.set_number < 955 AND s.set_number >= 114))";
      } else if (res === '720p') {
        where += " AND (s.type IN ('video', 'hybrid') AND (s.set_number < 114))";
      } else if (res === 'photo' || res === 'photos') {
        where += " AND (s.type IN ('photo', 'hybrid') OR s.photo_count > 0)";
      }
    }

    return { joins, where, params };
  },

  getSetsCount(options = {}) {
    const { joins, where, params } = this.buildFilterConditions(options);
    const query = `
      SELECT COUNT(DISTINCT s.id) as count 
      FROM sets s 
      JOIN models m ON s.model_id = m.id 
      ${joins}
      ${where}
    `;
    const row = db.prepare(query).get(...params);
    return row ? row.count : 0;
  },

  // Dynamic real-time facet counting engine for discovery sliders & pills
  getFacets(options = {}) {
    const { joins, where, params } = this.buildFilterConditions(options);
    const baseSql = `
      FROM sets s 
      JOIN models m ON s.model_id = m.id 
      ${joins}
      ${where}
    `;

    const totalRow = db.prepare(`SELECT COUNT(DISTINCT s.id) as count ${baseSql}`).get(...params);
    const total = totalRow ? totalRow.count : 0;

    const castRow = db.prepare(`
      SELECT 
        SUM(CASE WHEN (SELECT COUNT(*) FROM set_models sm WHERE sm.set_id = s.id) <= 1 THEN 1 ELSE 0 END) as solo,
        SUM(CASE WHEN (SELECT COUNT(*) FROM set_models sm WHERE sm.set_id = s.id) = 2 THEN 1 ELSE 0 END) as duo,
        SUM(CASE WHEN (SELECT COUNT(*) FROM set_models sm WHERE sm.set_id = s.id) >= 3 THEN 1 ELSE 0 END) as 'group'
      ${baseSql}
    `).get(...params);

    const ratingRow = db.prepare(`
      SELECT 
        SUM(CASE WHEN s.rating >= 9.60 THEN 1 ELSE 0 END) as r96_plus,
        SUM(CASE WHEN s.rating >= 9.40 THEN 1 ELSE 0 END) as r94_plus,
        SUM(CASE WHEN s.rating >= 9.00 THEN 1 ELSE 0 END) as r90_plus,
        COUNT(s.rating) as rated_count
      ${baseSql}
    `).get(...params);

    const ageRow = db.prepare(`
      SELECT 
        SUM(CASE WHEN age >= 18 AND age <= 21 THEN 1 ELSE 0 END) as age18_21,
        SUM(CASE WHEN age >= 22 AND age <= 24 THEN 1 ELSE 0 END) as age22_24,
        SUM(CASE WHEN age >= 25 AND age <= 28 THEN 1 ELSE 0 END) as age25_28,
        SUM(CASE WHEN age >= 29 THEN 1 ELSE 0 END) as age29_plus,
        COUNT(age) as known_age_count
      FROM (
        SELECT 
          s.id,
          CAST(strftime('%Y', COALESCE(s.shoot_date, s.release_date)) - strftime('%Y', m.birthdate) - (strftime('%m-%d', COALESCE(s.shoot_date, s.release_date)) < strftime('%m-%d', m.birthdate)) AS INTEGER) as age
        ${baseSql}
        AND m.birthdate IS NOT NULL AND m.birthdate != ''
      )
    `).get(...params);

    const resRow = db.prepare(`
      SELECT 
        SUM(CASE WHEN s.type IN ('video', 'hybrid') AND (s.set_number >= 955 OR s.resolution = '4k') THEN 1 ELSE 0 END) as video_4k,
        SUM(CASE WHEN s.type IN ('video', 'hybrid') AND (s.set_number < 955 AND s.set_number >= 114) THEN 1 ELSE 0 END) as video_1080p,
        SUM(CASE WHEN s.type IN ('photo', 'hybrid') OR s.photo_count > 0 THEN 1 ELSE 0 END) as photos
      ${baseSql}
    `).get(...params);

    const countries = db.prepare(`
      SELECT 
        COALESCE(NULLIF(m.country, ''), 'International') as country,
        COUNT(DISTINCT s.id) as count
      ${baseSql}
      GROUP BY country
      ORDER BY count DESC
      LIMIT 12
    `).all(...params);

    return {
      total,
      cast: {
        solo: castRow?.solo || 0,
        duo: castRow?.duo || 0,
        group: castRow?.group || 0
      },
      ratings: {
        r96_plus: ratingRow?.r96_plus || 0,
        r94_plus: ratingRow?.r94_plus || 0,
        r90_plus: ratingRow?.r90_plus || 0,
        rated_count: ratingRow?.rated_count || 0
      },
      age: {
        age18_21: ageRow?.age18_21 || 0,
        age22_24: ageRow?.age22_24 || 0,
        age25_28: ageRow?.age25_28 || 0,
        age29_plus: ageRow?.age29_plus || 0,
        known_age_count: ageRow?.known_age_count || 0
      },
      resolution: {
        video_4k: resRow?.video_4k || 0,
        video_1080p: resRow?.video_1080p || 0,
        photos: resRow?.photos || 0
      },
      countries
    };
  },

  // Set queries
  getSets(options = {}) {
    const {
      limit = 48,
      offset = 0,
      sortBy = 'newest'
    } = options;

    const { joins, where, params } = this.buildFilterConditions(options);

    let query = `
      SELECT DISTINCT s.*, m.name as model_name, m.slug as model_slug 
      FROM sets s 
      JOIN models m ON s.model_id = m.id 
      ${joins}
      ${where}
    `;

    let orderClause = 'ORDER BY s.release_date DESC, s.set_number DESC';
    if (sortBy === 'oldest') {
      orderClause = 'ORDER BY s.release_date ASC, s.set_number ASC';
    } else if (sortBy === 'shoot_date' || sortBy === 'shoot_date_desc') {
      orderClause = "ORDER BY (CASE WHEN COALESCE(NULLIF(TRIM(s.shoot_date), ''), NULLIF(TRIM(s.release_date), '')) IS NULL THEN 1 ELSE 0 END), COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) DESC, s.set_number DESC";
    } else if (sortBy === 'shoot_date_asc') {
      orderClause = "ORDER BY (CASE WHEN COALESCE(NULLIF(TRIM(s.shoot_date), ''), NULLIF(TRIM(s.release_date), '')) IS NULL THEN 1 ELSE 0 END), COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) ASC, s.set_number ASC";
    } else if (sortBy === 'user_rating' || sortBy === 'userRating') {
      orderClause = 'ORDER BY (CASE WHEN s.user_rating IS NOT NULL AND s.user_rating > 0 THEN 0 ELSE 1 END), s.user_rating DESC, s.rating DESC, s.release_date DESC';
    } else if (sortBy === 'rating') {
      orderClause = 'ORDER BY s.rating DESC, s.release_date DESC';
    } else if (sortBy === 'views') {
      orderClause = 'ORDER BY s.views DESC, s.release_date DESC';
    } else if (sortBy === 'title') {
      orderClause = 'ORDER BY s.title ASC';
    } else if (sortBy === 'photos') {
      orderClause = 'ORDER BY s.photo_count DESC, s.release_date DESC';
    } else if (sortBy === 'country' || sortBy === 'nationality') {
      orderClause = "ORDER BY (CASE WHEN m.country IS NULL OR TRIM(m.country) = '' OR LOWER(m.country) = 'international' THEN 1 ELSE 0 END), m.country ASC, s.release_date DESC";
    }

    const effectiveLimit = (limit === 'all' || limit === null || limit === undefined || limit < 0) ? -1 : parseInt(limit);
    const effectiveOffset = offset ? parseInt(offset) : 0;
    query += ` ${orderClause} LIMIT ? OFFSET ?`;
    params.push(effectiveLimit, effectiveOffset);

    const sets = db.prepare(query).all(...params);

    // Attach all performer models to each set
    if (sets.length > 0) {
      const setIds = sets.map(s => s.id);
      const placeholders = setIds.map(() => '?').join(',');
      const setModelsRows = db.prepare(`
        SELECT sm.set_id, sm.is_primary, sm.order_index, m.id, m.name, m.slug, m.avatar_url, m.country, m.birthdate, m.deathdate, m.itc_rating, m.height, m.weight, m.measurements, m.ethnicity
        FROM set_models sm
        JOIN models m ON sm.model_id = m.id
        WHERE sm.set_id IN (${placeholders})
        ORDER BY sm.is_primary DESC, sm.order_index ASC
      `).all(...setIds);

      const modelsBySet = {};
      for (const row of setModelsRows) {
        if (!modelsBySet[row.set_id]) modelsBySet[row.set_id] = [];
        modelsBySet[row.set_id].push({
          id: row.id,
          name: row.name,
          slug: row.slug,
          avatar_url: row.avatar_url,
          country: row.country,
          birthdate: row.birthdate,
          deathdate: row.deathdate,
          itc_rating: row.itc_rating,
          height: row.height,
          weight: row.weight,
          measurements: row.measurements,
          ethnicity: row.ethnicity,
          is_primary: Boolean(row.is_primary)
        });
      }

      for (const s of sets) {
        s.models = modelsBySet[s.id] || (s.model_name ? [{ id: s.model_id, name: s.model_name, slug: s.model_slug, is_primary: true }] : []);
      }
    }

    return sets;
  },

  getSetBySlug(slug) {
    if (!slug) return null;
    let set = db.prepare(`
      SELECT s.*, m.name as model_name, m.slug as model_slug, m.avatar_url as model_avatar, m.birthdate as model_birthdate, m.deathdate as model_deathdate, m.itc_rating as model_itc_rating
      FROM sets s 
      JOIN models m ON s.model_id = m.id 
      WHERE s.slug = ? OR s.id = ?
    `).get(slug, slug);

    if (!set) {
      if (/^\d+$/.test(slug)) {
        set = db.prepare(`
          SELECT s.*, m.name as model_name, m.slug as model_slug, m.avatar_url as model_avatar, m.birthdate as model_birthdate, m.deathdate as model_deathdate, m.itc_rating as model_itc_rating
          FROM sets s 
          JOIN models m ON s.model_id = m.id 
          WHERE s.set_number = ?
        `).get(parseInt(slug, 10));
      } else {
        const numMatch = slug.match(/^(\d+)-(.*)$/);
        if (numMatch) {
          const num = parseInt(numMatch[1], 10);
          const rest = numMatch[2];
          set = db.prepare(`
            SELECT s.*, m.name as model_name, m.slug as model_slug, m.avatar_url as model_avatar, m.birthdate as model_birthdate, m.deathdate as model_deathdate, m.itc_rating as model_itc_rating
            FROM sets s 
            JOIN models m ON s.model_id = m.id 
            WHERE (s.set_number = ? AND (s.slug = ? OR s.slug LIKE ?)) OR s.slug = ? OR s.set_number = ?
          `).get(num, rest, `%${rest}%`, rest, num);
        }
      }
    }

    if (!set) return null;

    const media = db.prepare(`
      SELECT * FROM media_items 
      WHERE set_id = ? 
      ORDER BY order_index ASC, filename ASC
    `).all(set.id);

    const tags = db.prepare(`
      SELECT t.id, t.name, t.slug, COALESCE(t.category, 'general') as category, 
             COALESCE(st.confidence, 1.0) as confidence, 
             COALESCE(st.is_ai_generated, 0) as is_ai_generated
      FROM tags t 
      JOIN set_tags st ON t.id = st.tag_id 
      WHERE st.set_id = ?
      ORDER BY st.confidence DESC, t.name ASC
    `).all(set.id);

    const isPhoto = set.type === 'photo';
    const finalTags = isPhoto 
      ? tags.filter(t => !/^(4k|4k uhd|4k-uhd|1080p|1080p-full-hd|1080p full hd|720p|60fps|4k 60fps|2160p|1440p|8k|8k ultra-hd|8k uhd|uhd|hd)$/i.test(t.name || ''))
      : tags;

    const setModels = db.prepare(`
      SELECT m.id, m.name, m.slug, m.avatar_url, m.country, m.birthdate, m.deathdate, m.itc_rating, m.height, m.weight, m.measurements, m.ethnicity, sm.is_primary, sm.order_index
      FROM set_models sm
      JOIN models m ON sm.model_id = m.id
      WHERE sm.set_id = ?
      ORDER BY sm.is_primary DESC, sm.order_index ASC
    `).all(set.id);

    set.models = setModels.length > 0 ? setModels : (set.model_name ? [{ id: set.model_id, name: set.model_name, slug: set.model_slug, birthdate: set.model_birthdate, deathdate: set.model_deathdate, is_primary: true }] : []);

    let parsedScenes = [];
    if (set.scenes) {
      try {
        parsedScenes = typeof set.scenes === 'string' ? JSON.parse(set.scenes) : set.scenes;
      } catch (_) {}
    }

    return { ...set, scenes: parsedScenes, media, tags: finalTags };
  },

  getAllTags() {
    return db.prepare(`
      SELECT t.*, COUNT(st.set_id) as set_count 
      FROM tags t 
      LEFT JOIN set_tags st ON t.id = st.tag_id 
      GROUP BY t.id 
      HAVING set_count > 0
      ORDER BY set_count DESC, t.name ASC
    `).all();
  },

  getAllStudios() {
    return db.prepare(`
      SELECT DISTINCT studio, COUNT(*) as count 
      FROM sets 
      WHERE studio IS NOT NULL AND studio != ''
      GROUP BY studio
      ORDER BY count DESC
    `).all();
  },

  addTagToSet(setId, tagName, category = 'general') {
    const isQualityTag = /^(4k|4k uhd|4k-uhd|1080p|1080p-full-hd|1080p full hd|720p|60fps|4k 60fps|2160p|1440p|8k|8k ultra-hd|8k uhd|uhd|hd)$/i.test(tagName.trim());
    const targetSet = db.prepare(`SELECT id, type FROM sets WHERE id = ? OR slug = ?`).get(setId, setId);
    if (targetSet && targetSet.type === 'photo' && isQualityTag) {
      return null; // Video quality tags are strictly reserved for video releases
    }

    const targetSetId = targetSet ? targetSet.id : setId;
    const slug = tagName.toString().toLowerCase().trim()
      .replace(/\s+/g, '-')
      .replace(/[^\w\-]+/g, '')
      .replace(/\-\-+/g, '-');
    
    // Ensure tag exists
    db.prepare(`INSERT OR IGNORE INTO tags (name, slug, category) VALUES (?, ?, ?)`).run(tagName.trim(), slug, category);
    const tag = db.prepare(`SELECT * FROM tags WHERE slug = ? OR name = ?`).get(slug, tagName.trim());
    if (!tag) return null;

    // Associate with set
    db.prepare(`
      INSERT OR REPLACE INTO set_tags (set_id, tag_id, confidence, is_ai_generated)
      VALUES (?, ?, 1.0, 0)
    `).run(targetSetId, tag.id);

    return tag;
  },

  removeTagFromSet(setId, tagId) {
    return db.prepare(`DELETE FROM set_tags WHERE set_id = ? AND tag_id = ?`).run(setId, tagId);
  },

  incrementSetViews(id) {
    db.prepare(`UPDATE sets SET views = views + 1 WHERE id = ?`).run(id);
  },

  // Performer Faces & Co-Star Management
  saveFaceEmbedding(modelId, embeddingArray, sourceImage = '', faceScore = 1.0) {
    const embeddingJson = JSON.stringify(Array.from(embeddingArray));
    return db.prepare(`
      INSERT INTO performer_faces (model_id, embedding, source_image, face_score)
      VALUES (?, ?, ?, ?)
    `).run(modelId, embeddingJson, sourceImage, faceScore);
  },

  getFaceEmbeddings(modelId = null) {
    let query = `
      SELECT pf.id, pf.model_id, pf.embedding, pf.source_image, pf.face_score,
             m.name as model_name, m.slug as model_slug, m.avatar_url, m.country
      FROM performer_faces pf
      JOIN models m ON pf.model_id = m.id
    `;
    const params = [];
    if (modelId) {
      query += ` WHERE pf.model_id = ? `;
      params.push(modelId);
    }
    const rows = db.prepare(query).all(...params);
    return rows.map(r => ({
      ...r,
      embedding: typeof r.embedding === 'string' ? JSON.parse(r.embedding) : r.embedding
    }));
  },

  deleteFaceEmbeddings(modelId) {
    return db.prepare(`DELETE FROM performer_faces WHERE model_id = ?`).run(modelId);
  },

  getEnrolledFaceStats() {
    const totalRow = db.prepare(`SELECT COUNT(*) as count FROM performer_faces`).get();
    const performerRow = db.prepare(`SELECT COUNT(DISTINCT model_id) as count FROM performer_faces`).get();
    return {
      totalEmbeddings: totalRow ? totalRow.count : 0,
      enrolledPerformers: performerRow ? performerRow.count : 0
    };
  },

  addSetModel(setId, modelId, isPrimary = 0) {
    const targetSet = db.prepare(`SELECT id, title, model_id FROM sets WHERE id = ? OR slug = ?`).get(setId, setId);
    if (!targetSet) return null;

    const targetModel = db.prepare(`SELECT id, name, slug FROM models WHERE id = ? OR slug = ?`).get(modelId, modelId);
    if (!targetModel) return null;

    // Check maximum order_index
    const maxOrderRow = db.prepare(`SELECT MAX(order_index) as max_idx FROM set_models WHERE set_id = ?`).get(targetSet.id);
    const nextOrder = (maxOrderRow && maxOrderRow.max_idx !== null) ? maxOrderRow.max_idx + 1 : (isPrimary ? 0 : 1);

    db.prepare(`
      INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary, order_index)
      VALUES (?, ?, ?, ?)
    `).run(targetSet.id, targetModel.id, isPrimary ? 1 : 0, nextOrder);

    // If set's primary model was missing or this is set as primary, update sets table
    if (isPrimary || !targetSet.model_id) {
      db.prepare(`UPDATE sets SET model_id = ? WHERE id = ?`).run(targetModel.id, targetSet.id);
    }

    // Automatically add to Lesbian collection (#7) if set now has > 1 performer
    const lesbianSync = syncLesbianCollectionForSet(targetSet.id);

    return { success: true, setId: targetSet.id, model: targetModel, isLesbian: lesbianSync.isLesbian };
  },

  removeSetModel(setId, modelId) {
    const targetSet = db.prepare(`SELECT id FROM sets WHERE id = ? OR slug = ?`).get(setId, setId);
    if (!targetSet) return null;
    const res = db.prepare(`DELETE FROM set_models WHERE set_id = ? AND model_id = ?`).run(targetSet.id, modelId);
    syncLesbianCollectionForSet(targetSet.id);
    return res;
  },

  recreateCleanDatabase({ clearCache = false } = {}) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN TRANSACTION;');
    try {
      try { db.exec('DELETE FROM performer_faces;'); } catch (_) {}
      db.exec('DELETE FROM set_models;');
      db.exec('DELETE FROM set_tags;');
      db.exec('DELETE FROM tags;');
      db.exec('DELETE FROM media_items;');
      db.exec('DELETE FROM sets;');
      db.exec('DELETE FROM models;');
      try { db.exec("DELETE FROM sqlite_sequence WHERE name IN ('tags', 'performer_faces');"); } catch (_) {}
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }

    try { db.exec('VACUUM;'); } catch (_) {}

    if (clearCache) {
      const thumbsDir = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'thumbs');
      if (fs.existsSync(thumbsDir)) {
        try {
          fs.rmSync(thumbsDir, { recursive: true, force: true });
          fs.mkdirSync(thumbsDir, { recursive: true });
        } catch (e) {
          console.warn('Could not clear thumbs cache:', e.message);
        }
      }
    }

    return { success: true };
  },

  getStats() {
    const modelCount = db.prepare(`SELECT COUNT(*) as count FROM models`).get().count;
    const setCount = db.prepare(`SELECT COUNT(*) as count FROM sets`).get().count;
    const photoSetCount = db.prepare(`SELECT COUNT(*) as count FROM sets WHERE type IN ('photo', 'hybrid') OR photo_count > 0`).get().count;
    const videoSetCount = db.prepare(`SELECT COUNT(*) as count FROM sets WHERE type IN ('video', 'hybrid') OR video_duration > 0`).get().count;
    const hybridSetCount = db.prepare(`SELECT COUNT(*) as count FROM sets WHERE type = 'hybrid'`).get().count;
    const lesbianSetCount = db.prepare(`
      SELECT COUNT(DISTINCT s.id) as count
      FROM sets s
      WHERE (SELECT COUNT(DISTINCT sm.model_id) FROM set_models sm WHERE sm.set_id = s.id) > 1
         OR s.id IN (SELECT st.set_id FROM set_tags st JOIN tags t ON st.tag_id = t.id WHERE t.slug = 'lesbian' OR LOWER(t.name) = 'lesbian')
    `).get().count;
    const photoCount = db.prepare(`SELECT COUNT(*) as count FROM media_items WHERE type = 'photo'`).get().count;
    const videoCount = db.prepare(`SELECT COUNT(*) as count FROM media_items WHERE type = 'video'`).get().count;
    const tagCount = db.prepare(`SELECT COUNT(*) as count FROM tags`).get().count;
    const aiTaggedCount = db.prepare(`SELECT COUNT(*) as count FROM sets WHERE ai_status = 'completed'`).get().count;
    const faceStats = this.getEnrolledFaceStats();
    return { 
      modelCount, 
      setCount, 
      photoSetCount,
      videoSetCount,
      hybridSetCount,
      lesbianSetCount,
      photoCount, 
      videoCount, 
      tagCount, 
      aiTaggedCount,
      enrolledPerformers: faceStats.enrolledPerformers,
      enrolledFaces: faceStats.totalEmbeddings
    };
  },

  closeDatabase() {
    try {
      db.close();
      console.log('[Database] SQLite database closed cleanly.');
    } catch (err) {
      console.error('[Database] Error closing SQLite database:', err);
    }
  },


  createSnapshot(targetPath = null) {
    if (!targetPath) {
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
      targetPath = path.join(BACKUP_DIR, `inthecrack-vault-snapshot-${timestamp}.sqlite`);
    }

    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);

    try { db.exec('PRAGMA wal_checkpoint(PASSIVE);'); } catch (_) {}
    if (String(targetPath).includes('\0')) {
      throw new Error('Invalid snapshot target path');
    }
    const sanitizedPath = String(targetPath).replace(/\\/g, '/').replace(/'/g, "''");
    db.exec(`VACUUM INTO '${sanitizedPath}';`);

    const stat = fs.statSync(targetPath);
    const stats = this.getStats();

    return {
      success: true,
      path: targetPath,
      filename: path.basename(targetPath),
      sizeBytes: stat.size,
      sizeFormatted: (stat.size / (1024 * 1024)).toFixed(2) + ' MB',
      createdAt: new Date().toISOString(),
      setCount: stats.setCount,
      modelCount: stats.modelCount,
      photoCount: stats.photoCount,
      videoCount: stats.videoCount
    };
  },

  listSnapshots() {
    if (!fs.existsSync(BACKUP_DIR)) return [];
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.endsWith('.sqlite') || f.endsWith('.db'))
      .sort()
      .reverse();

    const snapshots = [];
    for (const file of files) {
      const fullPath = path.join(BACKUP_DIR, file);
      try {
        const stat = fs.statSync(fullPath);
        let info = {
          filename: file,
          sizeBytes: stat.size,
          sizeFormatted: (stat.size / (1024 * 1024)).toFixed(2) + ' MB',
          createdAt: stat.mtime.toISOString(),
          setCount: null,
          modelCount: null
        };
        try {
          const testDb = new DatabaseSync(fullPath, { readOnly: true });
          const sc = testDb.prepare('SELECT COUNT(*) as count FROM sets').get();
          const mc = testDb.prepare('SELECT COUNT(*) as count FROM models').get();
          info.setCount = sc ? sc.count : 0;
          info.modelCount = mc ? mc.count : 0;
          testDb.close();
        } catch (_) {}
        snapshots.push(info);
      } catch (_) {}
    }
    return snapshots;
  },

  deleteSnapshot(filename) {
    if (!filename || path.basename(filename) !== filename) {
      throw new Error('Invalid snapshot filename');
    }
    const resolvedBackupDir = path.resolve(BACKUP_DIR);
    const fullPath = path.resolve(resolvedBackupDir, filename);
    if (!fullPath.startsWith(resolvedBackupDir + path.sep)) {
      throw new Error('Invalid snapshot path');
    }
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
      return { success: true, filename };
    }
    throw new Error('Snapshot file not found: ' + filename);
  },

  validateDatabaseFile(filePath) {
    if (!fs.existsSync(filePath)) throw new Error('File does not exist');
    const stat = fs.statSync(filePath);
    if (stat.size < 512) throw new Error('File is too small to be a valid SQLite database');

    const fd = fs.openSync(filePath, 'r');
    const header = Buffer.alloc(16);
    fs.readSync(fd, header, 0, 16, 0);
    fs.closeSync(fd);

    const magic = header.toString('utf8', 0, 16);
    if (!magic.startsWith('SQLite format 3\0')) {
      throw new Error('Invalid database format: Missing SQLite 3 magic header');
    }

    const testDb = new DatabaseSync(filePath, { readOnly: true });
    try {
      const check = testDb.prepare('PRAGMA quick_check;').all();
      const status = check.length > 0 ? check[0].quick_check : 'ok';
      if (status !== 'ok') {
        throw new Error('SQLite integrity check failed: ' + status);
      }
      const hasSets = testDb.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sets'").get();
      if (!hasSets) {
        throw new Error('Missing required "sets" table in restored database');
      }
    } finally {
      testDb.close();
    }
    return true;
  },

  restoreFromSnapshot(sourceFilePath) {
    this.validateDatabaseFile(sourceFilePath);

    try { db.exec('PRAGMA wal_checkpoint(TRUNCATE);'); } catch (_) {}
    try { db.close(); } catch (_) {}

    const rollbackPath = DB_PATH + '.pre-restore.bak';
    try {
      if (fs.existsSync(DB_PATH)) {
        fs.copyFileSync(DB_PATH, rollbackPath);
      }
    } catch (err) {
      console.warn('[Database] Warning: Failed to create rollback pre-restore backup:', err.message);
    }

    try {
      const walFile = DB_PATH + '-wal';
      const shmFile = DB_PATH + '-shm';
      if (fs.existsSync(walFile)) try { fs.unlinkSync(walFile); } catch (_) {}
      if (fs.existsSync(shmFile)) try { fs.unlinkSync(shmFile); } catch (_) {}

      fs.copyFileSync(sourceFilePath, DB_PATH);

      db = new DatabaseSync(DB_PATH);
      db.exec('PRAGMA journal_mode = WAL;');
      db.exec('PRAGMA foreign_keys = ON;');
      db.exec('PRAGMA busy_timeout = 5000;');

      const check = db.prepare('PRAGMA quick_check;').all();
      const status = check.length > 0 ? check[0].quick_check : 'ok';
      if (status !== 'ok') {
        throw new Error('Integrity check failed on restored database: ' + status);
      }

      console.log('[Database] Database restored successfully from snapshot:', path.basename(sourceFilePath));
      return {
        success: true,
        restoredFrom: path.basename(sourceFilePath),
        stats: this.getStats()
      };
    } catch (restoreErr) {
      console.error('[Database] Critical: Restore failed! Attempting rollback...', restoreErr.message);
      if (fs.existsSync(rollbackPath)) {
        try {
          fs.copyFileSync(rollbackPath, DB_PATH);
          db = new DatabaseSync(DB_PATH);
          db.exec('PRAGMA journal_mode = WAL;');
          db.exec('PRAGMA foreign_keys = ON;');
          console.log('[Database] Rollback to pre-restore database succeeded.');
        } catch (rbErr) {
          console.error('[Database] Fatal: Rollback failed:', rbErr.message);
        }
      }
      throw restoreErr;
    }
  }

};
