const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DB_PATH = process.env.DB_PATH || (process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'library.sqlite') : path.join(__dirname, '..', 'data', 'library.sqlite'));
const DATA_DIR = process.env.DATA_DIR || path.dirname(DB_PATH);

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new DatabaseSync(DB_PATH);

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
    views INTEGER DEFAULT 0,
    folder_path TEXT,
    source_id TEXT DEFAULT 'primary',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE CASCADE
  );
`);

// Safe migration for existing databases
try {
  db.exec(`ALTER TABLE sets ADD COLUMN source_id TEXT DEFAULT 'primary';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN is_missing INTEGER DEFAULT 0;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN ai_status TEXT DEFAULT 'unprocessed';`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE sets ADD COLUMN ai_tagged_at DATETIME;`);
} catch (e) {}
try {
  db.exec(`ALTER TABLE sets ADD COLUMN shoot_date TEXT;`);
} catch (e) {}
try {
  db.exec(`ALTER TABLE sets ADD COLUMN shoot_location TEXT;`);
} catch (e) {}
try {
  db.exec(`ALTER TABLE sets ADD COLUMN studio TEXT DEFAULT 'Digital Desire';`);
} catch (e) {}
try {
  db.exec(`ALTER TABLE sets ADD COLUMN metadata_source TEXT DEFAULT 'local';`);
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

module.exports = {
  db,
  parsePerformerNames,
  // Model queries
  getAllModels({ search = '', sortBy = 'sets', country = '' } = {}) {
    let orderClause = 'ORDER BY set_count DESC, m.name ASC';
    if (sortBy === 'name') orderClause = 'ORDER BY m.name ASC';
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

    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(m.name LIKE ? OR m.country LIKE ? OR m.bio LIKE ? OR m.aliases LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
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

    // Attach recent set covers for previews
    const getRecentCovers = db.prepare(`
      SELECT s.cover_image, s.title, s.slug, s.type, s.photo_count, s.video_duration, s.set_number
      FROM sets s
      JOIN set_models sm ON s.id = sm.set_id
      WHERE sm.model_id = ? AND s.cover_image IS NOT NULL AND s.cover_image != '' 
      ORDER BY s.release_date DESC, s.set_number DESC 
      LIMIT 16
    `);

    return models.map(m => {
      const recentSets = getRecentCovers.all(m.id);
      return {
        ...m,
        recent_sets: recentSets
      };
    });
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
        SELECT sm.set_id, sm.is_primary, sm.order_index, m.id, m.name, m.slug, m.avatar_url, m.country, m.birthdate, m.deathdate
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
          is_primary: Boolean(row.is_primary)
        });
      }

      for (const s of sets) {
        s.models = modelsBySet[s.id] || (s.model_name ? [{ id: s.model_id, name: s.model_name, slug: s.model_slug, is_primary: true }] : []);
      }
    }

    // Fallback smart avatar and banner if default
    let avatar_url = model.avatar_url;
    let banner_url = model.banner_url;
    const defaultAvatar = '/assets/demo/avatars/default.webp';
    const defaultBanner = '/assets/demo/banners/default.webp';

    if ((!avatar_url || avatar_url === defaultAvatar) && sets.length > 0) {
      avatar_url = sets[0].cover_image;
    }
    if ((!banner_url || banner_url === defaultBanner) && sets.length > 0) {
      banner_url = sets[0].cover_image;
    }

    // Aggregate statistics
    const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
    const totalVideoDuration = sets.reduce((sum, s) => sum + (s.video_duration || 0), 0);
    const totalViews = sets.reduce((sum, s) => sum + (s.views || 0), 0);
    const photoSetsCount = sets.filter(s => s.type === 'photo').length;
    const videoSetsCount = sets.filter(s => s.type === 'video' || s.type === 'hybrid').length;
    const avgRating = sets.length > 0 
      ? sets.reduce((sum, s) => sum + (s.rating || 5.0), 0) / sets.length 
      : 5.0;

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
        avgRating: Number(avgRating.toFixed(2))
      }
    };
  },

  updateModel(id, updates) {
    const allowed = ['name', 'bio', 'measurements', 'country', 'birthdate', 'deathdate', 'avatar_url', 'banner_url', 'aliases'];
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
    const allowed = ['release_date', 'title', 'description', 'rating', 'set_number'];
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
  getReleaseYears({ type = null } = {}) {
    let query = `
      SELECT substr(release_date, 1, 4) as year, COUNT(*) as count 
      FROM sets 
      WHERE release_date IS NOT NULL AND length(release_date) >= 4
    `;
    const params = [];
    if (type) {
      query += ` AND type = ?`;
      params.push(type);
    }
    query += ` GROUP BY year ORDER BY year DESC`;
    return db.prepare(query).all(...params);
  },

  getSetsCount({ type, modelId, tag, search = '', year = '', country = '', era = '', format = '', coverStar = false } = {}) {
    let query = `
      SELECT COUNT(DISTINCT s.id) as count 
      FROM sets s 
      JOIN models m ON s.model_id = m.id 
    `;
    const params = [];

    if (modelId) {
      query += ` JOIN set_models sm ON s.id = sm.set_id `;
    }

    if (tag) {
      query += `
        JOIN set_tags st ON s.id = st.set_id
        JOIN tags t ON st.tag_id = t.id
      `;
    }

    query += ` WHERE 1=1`;

    if (type) {
      query += ` AND s.type = ?`;
      params.push(type);
    }
    if (modelId) {
      query += ` AND (sm.model_id = ? OR s.model_id = ?)`;
      params.push(modelId, modelId);
    }
    if (tag) {
      query += ` AND (t.slug = ? OR t.name = ?)`;
      params.push(tag, tag);
    }
    if (country && country !== 'all') {
      query += ` AND (LOWER(m.country) = LOWER(?) OR s.id IN (
        SELECT sm_c.set_id FROM set_models sm_c JOIN models m_c ON sm_c.model_id = m_c.id WHERE LOWER(m_c.country) = LOWER(?)
      ))`;
      params.push(country, country);
    }
    if (search) {
      query += ` AND (s.title LIKE ? OR m.name LIKE ? OR m.aliases LIKE ? OR s.id IN (SELECT set_id FROM set_models sm2 JOIN models m2 ON sm2.model_id = m2.id WHERE m2.name LIKE ? OR m2.aliases LIKE ?))`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (year && year !== 'all') {
      query += ` AND substr(s.release_date, 1, 4) = ?`;
      params.push(String(year));
    }
    if (era && era !== 'all') {
      if (era === 'classic') query += ` AND (s.release_date IS NOT NULL AND substr(s.release_date, 1, 4) <= '2009')`;
      else if (era === 'hd') query += ` AND (s.release_date IS NOT NULL AND substr(s.release_date, 1, 4) >= '2010' AND substr(s.release_date, 1, 4) <= '2018')`;
      else if (era === 'uhd') query += ` AND (s.release_date IS NOT NULL AND substr(s.release_date, 1, 4) >= '2019')`;
    }
    if (format && format !== 'all') {
      if (format === 'magazine' || format === 'photo') query += ` AND s.type = 'photo'`;
      else if (format === 'cinema' || format === 'video') query += ` AND (s.type = 'video' OR s.type = 'hybrid')`;
    }
    if (coverStar === true || coverStar === 'true' || coverStar === '1') {
      query += ` AND (s.model_id IN (SELECT model_id FROM sets GROUP BY model_id HAVING COUNT(*) >= 3) OR s.rating >= 4.8 OR (s.photo_count IS NOT NULL AND s.photo_count >= 100))`;
    }

    const row = db.prepare(query).get(...params);
    return row ? row.count : 0;
  },

  // Set queries
  getSets({ type, modelId, tag, limit = 48, offset = 0, search = '', year = '', sortBy = 'newest', country = '', era = '', format = '', coverStar = false } = {}) {
    let query = `
      SELECT DISTINCT s.*, m.name as model_name, m.slug as model_slug 
      FROM sets s 
      JOIN models m ON s.model_id = m.id 
    `;
    const params = [];

    if (modelId) {
      query += ` JOIN set_models sm ON s.id = sm.set_id `;
    }

    if (tag) {
      query += `
        JOIN set_tags st ON s.id = st.set_id
        JOIN tags t ON st.tag_id = t.id
      `;
    }

    query += ` WHERE 1=1`;

    if (type) {
      query += ` AND s.type = ?`;
      params.push(type);
    }
    if (modelId) {
      query += ` AND (sm.model_id = ? OR s.model_id = ?)`;
      params.push(modelId, modelId);
    }
    if (tag) {
      query += ` AND (t.slug = ? OR t.name = ?)`;
      params.push(tag, tag);
    }
    if (country && country !== 'all') {
      query += ` AND (LOWER(m.country) = LOWER(?) OR s.id IN (
        SELECT sm_c.set_id FROM set_models sm_c JOIN models m_c ON sm_c.model_id = m_c.id WHERE LOWER(m_c.country) = LOWER(?)
      ))`;
      params.push(country, country);
    }
    if (search) {
      query += ` AND (s.title LIKE ? OR m.name LIKE ? OR m.aliases LIKE ? OR s.id IN (SELECT set_id FROM set_models sm2 JOIN models m2 ON sm2.model_id = m2.id WHERE m2.name LIKE ? OR m2.aliases LIKE ?))`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (year && year !== 'all') {
      query += ` AND substr(s.release_date, 1, 4) = ?`;
      params.push(String(year));
    }
    if (era && era !== 'all') {
      if (era === 'classic') query += ` AND (s.release_date IS NOT NULL AND substr(s.release_date, 1, 4) <= '2009')`;
      else if (era === 'hd') query += ` AND (s.release_date IS NOT NULL AND substr(s.release_date, 1, 4) >= '2010' AND substr(s.release_date, 1, 4) <= '2018')`;
      else if (era === 'uhd') query += ` AND (s.release_date IS NOT NULL AND substr(s.release_date, 1, 4) >= '2019')`;
    }
    if (format && format !== 'all') {
      if (format === 'magazine' || format === 'photo') query += ` AND s.type = 'photo'`;
      else if (format === 'cinema' || format === 'video') query += ` AND (s.type = 'video' OR s.type = 'hybrid')`;
    }
    if (coverStar === true || coverStar === 'true' || coverStar === '1') {
      query += ` AND (s.model_id IN (SELECT model_id FROM sets GROUP BY model_id HAVING COUNT(*) >= 3) OR s.rating >= 4.8 OR (s.photo_count IS NOT NULL AND s.photo_count >= 100))`;
    }

    let orderClause = 'ORDER BY s.release_date DESC, s.set_number DESC';
    if (sortBy === 'oldest') {
      orderClause = 'ORDER BY s.release_date ASC, s.set_number ASC';
    } else if (sortBy === 'shoot_date') {
      orderClause = "ORDER BY (CASE WHEN s.shoot_date IS NULL OR TRIM(s.shoot_date) = '' THEN 1 ELSE 0 END), COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) DESC, s.set_number DESC";
    } else if (sortBy === 'shoot_date_asc') {
      orderClause = "ORDER BY (CASE WHEN s.shoot_date IS NULL OR TRIM(s.shoot_date) = '' THEN 1 ELSE 0 END), COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) ASC, s.set_number ASC";
    } else if (sortBy === 'shoot_date') {
      orderClause = "ORDER BY (CASE WHEN s.shoot_date IS NULL OR TRIM(s.shoot_date) = '' THEN 1 ELSE 0 END), COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) DESC, s.set_number DESC";
    } else if (sortBy === 'shoot_date_asc') {
      orderClause = "ORDER BY (CASE WHEN s.shoot_date IS NULL OR TRIM(s.shoot_date) = '' THEN 1 ELSE 0 END), COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) ASC, s.set_number ASC";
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
        SELECT sm.set_id, sm.is_primary, sm.order_index, m.id, m.name, m.slug, m.avatar_url, m.country, m.birthdate, m.deathdate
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
    const set = db.prepare(`
      SELECT s.*, m.name as model_name, m.slug as model_slug, m.avatar_url as model_avatar, m.birthdate as model_birthdate, m.deathdate as model_deathdate
      FROM sets s 
      JOIN models m ON s.model_id = m.id 
      WHERE s.slug = ? OR s.id = ?
    `).get(slug, slug);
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
      SELECT m.id, m.name, m.slug, m.avatar_url, m.country, m.birthdate, m.deathdate, sm.is_primary, sm.order_index
      FROM set_models sm
      JOIN models m ON sm.model_id = m.id
      WHERE sm.set_id = ?
      ORDER BY sm.is_primary DESC, sm.order_index ASC
    `).all(set.id);

    set.models = setModels.length > 0 ? setModels : (set.model_name ? [{ id: set.model_id, name: set.model_name, slug: set.model_slug, birthdate: set.model_birthdate, deathdate: set.model_deathdate, is_primary: true }] : []);

    return { ...set, media, tags: finalTags };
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

    return { success: true, setId: targetSet.id, model: targetModel };
  },

  removeSetModel(setId, modelId) {
    const targetSet = db.prepare(`SELECT id FROM sets WHERE id = ? OR slug = ?`).get(setId, setId);
    if (!targetSet) return null;
    return db.prepare(`DELETE FROM set_models WHERE set_id = ? AND model_id = ?`).run(targetSet.id, modelId);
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
    const photoCount = db.prepare(`SELECT COUNT(*) as count FROM media_items WHERE type = 'photo'`).get().count;
    const videoCount = db.prepare(`SELECT COUNT(*) as count FROM media_items WHERE type = 'video'`).get().count;
    const tagCount = db.prepare(`SELECT COUNT(*) as count FROM tags`).get().count;
    const aiTaggedCount = db.prepare(`SELECT COUNT(*) as count FROM sets WHERE ai_status = 'completed'`).get().count;
    let faceStats = { enrolledPerformers: 0, totalEmbeddings: 0 }; try { if (this && typeof this.getEnrolledFaceStats === 'function') faceStats = this.getEnrolledFaceStats(); else if (module.exports && typeof module.exports.getEnrolledFaceStats === 'function') faceStats = module.exports.getEnrolledFaceStats(); } catch (_) {}
    return { 
      modelCount, 
      setCount, 
      photoCount, 
      videoCount, 
      tagCount, 
      aiTaggedCount,
      enrolledPerformers: faceStats.enrolledPerformers,
      enrolledFaces: faceStats.totalEmbeddings
    };
  },

  getMissingSets({ type, search = '', sortBy = 'newest', limit, offset, modelSlug, era = '', format = '', coverStar = false } = {}) {
    let ddProvider;
    try {
      ddProvider = require('./providers/digitaldesire');
    } catch (_) {}

    if (!ddProvider || typeof ddProvider.getMissingSetsGapAnalysis !== 'function') {
      return { total: 0, items: [] };
    }

    const gap = ddProvider.getMissingSetsGapAnalysis(module.exports);
    let items = (gap && gap.missingSets) || [];

    if (modelSlug) {
      const sLow = modelSlug.toLowerCase();
      items = items.filter(s => (s.model_slug && s.model_slug.toLowerCase() === sLow) || 
        (s.model_name && s.model_name.toLowerCase().includes(sLow)) ||
        (s.title && s.title.toLowerCase().includes(sLow)));
    }
    if (type && type !== 'all') {
      items = items.filter(s => s.type === type);
    }
    if (format && format !== 'all') {
      if (format === 'magazine' || format === 'photo') items = items.filter(s => s.type === 'photo');
      else if (format === 'cinema' || format === 'video') items = items.filter(s => s.type === 'video' || s.type === 'hybrid');
    }
    if (era && era !== 'all') {
      items = items.filter(s => {
        const y = s.release_date ? s.release_date.substring(0, 4) : '';
        if (!y) return false;
        if (era === 'classic') return y <= '2009';
        if (era === 'hd') return y >= '2010' && y <= '2018';
        if (era === 'uhd') return y >= '2019';
        return true;
      });
    }
    if (coverStar === true || coverStar === 'true' || coverStar === '1') {
      items = items.filter(s => (s.rating && s.rating >= 4.8) || (s.photo_count && s.photo_count >= 100));
    }
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(s => 
        (s.title && s.title.toLowerCase().includes(q)) || 
        (s.model_name && s.model_name.toLowerCase().includes(q)) ||
        (s.description && s.description.toLowerCase().includes(q))
      );
    }

    if (sortBy === 'oldest') {
      items.sort((a, b) => new Date(a.release_date || 0) - new Date(b.release_date || 0));
    } else if (sortBy === 'title') {
      items.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else {
      items.sort((a, b) => new Date(b.release_date || 0) - new Date(a.release_date || 0));
    }

    const total = items.length;
    const pLimit = (limit === 'all' || limit === null || limit === undefined || limit < 0) ? total : parseInt(limit, 10);
    const pOffset = offset ? parseInt(offset, 10) : 0;

    return {
      total,
      items: items.slice(pOffset, pOffset + pLimit)
    };
  },

  getUnifiedSets({ type, modelId, tag, limit = 48, offset = 0, search = '', year = '', sortBy = 'newest', country = '', availability = 'all', modelSlug, era = '', format = '', coverStar = false } = {}) {
    if (availability === 'available' || availability === 'vault') {
      const vaultSets = this.getSets({ type, modelId, tag, limit, offset, search, year, sortBy, country, era, format, coverStar });
      const total = this.getSetsCount({ type, modelId, tag, search, year, country, era, format, coverStar });
      return { total, items: vaultSets };
    }

    if (availability === 'missing') {
      return this.getMissingSets({ type, search, sortBy, limit, offset, modelSlug, era, format, coverStar });
    }

    // Unified: combine vault sets and missing sets
    const vaultSets = this.getSets({ type, modelId, tag, limit: 'all', search, year, country, era, format, coverStar });
    const missingResult = this.getMissingSets({ type, search, modelSlug, limit: 1000, era, format, coverStar });

    let combined = [...vaultSets, ...missingResult.items];

    if (year && year !== 'all') {
      combined = combined.filter(s => s.release_date && s.release_date.startsWith(String(year)));
    }

    if (sortBy === 'oldest') {
      combined.sort((a, b) => new Date(a.release_date || 0) - new Date(b.release_date || 0));
    } else if (sortBy === 'shoot_date') {
      combined.sort((a, b) => new Date(b.shoot_date || b.release_date || 0) - new Date(a.shoot_date || a.release_date || 0));
    } else if (sortBy === 'shoot_date_asc') {
      combined.sort((a, b) => new Date(a.shoot_date || a.release_date || 0) - new Date(b.shoot_date || b.release_date || 0));
    } else if (sortBy === 'rating') {
      combined.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sortBy === 'views') {
      combined.sort((a, b) => (b.views || 0) - (a.views || 0));
    } else if (sortBy === 'title') {
      combined.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else {
      combined.sort((a, b) => new Date(b.release_date || 0) - new Date(a.release_date || 0));
    }

    const total = combined.length;
    const effectiveLimit = (limit === 'all' || limit === null || limit === undefined || limit < 0) ? total : parseInt(limit, 10);
    const effectiveOffset = offset ? parseInt(offset, 10) : 0;

    return {
      total,
      items: combined.slice(effectiveOffset, effectiveOffset + effectiveLimit)
    };
  },

  getPerformerCompletion(modelSlugOrName) {
    let ddProvider;
    try {
      ddProvider = require('./providers/digitaldesire');
    } catch (_) {}

    if (!ddProvider || typeof ddProvider.getPerformerCompletion !== 'function') {
      return null;
    }

    const result = ddProvider.getPerformerCompletion(modelSlugOrName, module.exports);
    if (result && result.completionPercent !== undefined && result.completionPct === undefined) {
      result.completionPct = result.completionPercent;
    }
    return result;
  },

  getFacets() {
    const eraCounts = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN substr(release_date, 1, 4) <= '2009' THEN 1 ELSE 0 END) as classic,
        SUM(CASE WHEN substr(release_date, 1, 4) >= '2010' AND substr(release_date, 1, 4) <= '2018' THEN 1 ELSE 0 END) as hd,
        SUM(CASE WHEN substr(release_date, 1, 4) >= '2019' THEN 1 ELSE 0 END) as uhd
      FROM sets
    `).get();

    const formatCounts = db.prepare(`
      SELECT 
        SUM(CASE WHEN type = 'photo' THEN 1 ELSE 0 END) as magazine,
        SUM(CASE WHEN type = 'video' OR type = 'hybrid' THEN 1 ELSE 0 END) as cinema
      FROM sets
    `).get();

    const coverStarCount = db.prepare(`
      SELECT COUNT(DISTINCT s.id) as count
      FROM sets s
      WHERE s.model_id IN (
        SELECT model_id FROM sets GROUP BY model_id HAVING COUNT(*) >= 3
      ) OR s.rating >= 4.8 OR (s.photo_count IS NOT NULL AND s.photo_count >= 100)
    `).get();

    const countries = this.getPerformerCountries().filter(c => c.set_count > 0);

    let gapStats = { vaultSets: eraCounts.total || 0, missingSets: 0, officialCatalogTotal: eraCounts.total || 0 };
    try {
      const missingData = this.getMissingSets({ limit: 'all' });
      const mItems = missingData ? (missingData.items || []) : [];
      gapStats.missingSets = mItems.length;
      gapStats.officialCatalogTotal = (eraCounts.total || 0) + gapStats.missingSets;
    } catch (_) {}

    return {
      eras: {
        total: eraCounts.total || 0,
        classic: eraCounts.classic || 0,
        hd: eraCounts.hd || 0,
        uhd: eraCounts.uhd || 0
      },
      formats: {
        total: eraCounts.total || 0,
        magazine: formatCounts.magazine || 0,
        cinema: formatCounts.cinema || 0
      },
      coverStarCount: coverStarCount ? (coverStarCount.count || 0) : 0,
      countries,
      gapStats
    };
  },

  closeDatabase() {
    try {
      db.close();
      console.log('[Database] SQLite database closed cleanly.');
    } catch (err) {
      console.error('[Database] Error closing SQLite database:', err);
    }
  }
};
