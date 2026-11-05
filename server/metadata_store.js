const fs = require('node:fs');
const path = require('node:path');
const configManager = require('./config');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const GLOBAL_METADATA_PATH = path.join(DATA_DIR, 'metadata.json');

/**
 * Ensures the data directory exists
 */
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    } catch (_) {}
  }
}

/**
 * Loads the central metadata store from data/metadata.json
 */
function loadGlobalMetadata() {
  ensureDataDir();
  if (!fs.existsSync(GLOBAL_METADATA_PATH)) {
    return { version: '1.0', last_updated: new Date().toISOString(), sets: {} };
  }
  try {
    const raw = fs.readFileSync(GLOBAL_METADATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed.sets) parsed.sets = {};
    return parsed;
  } catch (err) {
    console.warn('[MetadataStore] Error parsing global metadata.json:', err.message);
    return { version: '1.0', last_updated: new Date().toISOString(), sets: {} };
  }
}

/**
 * Saves the central metadata store to data/metadata.json
 */
function saveGlobalMetadata(data) {
  ensureDataDir();
  try {
    data.last_updated = new Date().toISOString();
    fs.writeFileSync(GLOBAL_METADATA_PATH, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('[MetadataStore] Failed to write global metadata.json:', err.message);
    return false;
  }
}

/**
 * Resolves the physical on-disk directory for a given set
 */
function resolveSetDiskFolder(set) {
  if (!set || !set.folder_path) return null;
  const sources = configManager.getResolvedMediaPaths(false);
  for (const src of sources) {
    const candidate = path.join(src.resolvedPath, set.folder_path);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  // Check if folder_path itself is an absolute path or relative to project root
  if (path.isAbsolute(set.folder_path) && fs.existsSync(set.folder_path)) {
    return set.folder_path;
  }
  const rootRelative = path.resolve(__dirname, '..', set.folder_path);
  if (fs.existsSync(rootRelative)) {
    return rootRelative;
  }
  return null;
}

/**
 * Helper to slugify a tag name
 */
function slugifyTag(name) {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

/**
 * Normalizes an incoming array of tag items (strings or objects) into clean { name, slug, category } objects
 */
function normalizeTagInputList(tagsInput) {
  if (!Array.isArray(tagsInput)) return [];
  const seen = new Set();
  const normalized = [];

  for (const raw of tagsInput) {
    let name = '';
    let category = 'general';

    if (typeof raw === 'string') {
      name = raw.trim().replace(/^#+/, '').trim();
    } else if (raw && typeof raw === 'object') {
      name = String(raw.name || raw.tag || raw.label || '').trim().replace(/^#+/, '').trim();
      if (raw.category && typeof raw.category === 'string') {
        category = raw.category.trim().toLowerCase() || 'general';
      }
    }

    if (!name) continue;
    const slug = slugifyTag(name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);

    normalized.push({
      name,
      slug,
      category
    });
  }

  return normalized;
}

/**
 * Writes a set's current metadata snapshot to:
 * 1. Central data/metadata.json
 * 2. Root metadata.json (under set_metadata and set_ratings, preserving name/description/capabilities)
 * 3. Per-folder metadata.json & meta.json (if physical folder exists on disk)
 */
function persistSetSnapshotToFiles(setRecord, tagsList = []) {
  if (!setRecord || !setRecord.id) return;

  const nowIso = new Date().toISOString();
  const setKey = String(setRecord.id);
  const cleanTags = (tagsList || []).map(t => ({
    name: t.name,
    slug: t.slug || slugifyTag(t.name),
    category: t.category || 'general'
  }));

  const numRating = (setRecord.user_rating !== null && setRecord.user_rating !== undefined && Number(setRecord.user_rating) > 0)
    ? Math.min(5, Math.max(1, Number(setRecord.user_rating)))
    : null;

  // 1. Central data/metadata.json
  const globalMeta = loadGlobalMetadata();
  if (!globalMeta.sets) globalMeta.sets = {};

  const existingEntry = globalMeta.sets[setKey] || (setRecord.slug ? globalMeta.sets[setRecord.slug] : {}) || {};
  const snapshot = {
    ...existingEntry,
    id: setRecord.id,
    slug: setRecord.slug,
    set_number: setRecord.set_number,
    title: setRecord.title,
    release_date: setRecord.release_date || null,
    shoot_date: setRecord.shoot_date || null,
    description: setRecord.description !== undefined && setRecord.description !== null ? String(setRecord.description) : '',
    tags: cleanTags,
    user_rating: numRating !== null ? numRating : (existingEntry.user_rating ?? null),
    updated_at: nowIso
  };

  globalMeta.sets[setKey] = snapshot;
  if (setRecord.slug && setRecord.slug !== setKey) {
    globalMeta.sets[setRecord.slug] = { ...snapshot };
  }
  saveGlobalMetadata(globalMeta);

  // 2. Mirror to root metadata.json while preserving applet name, description & capabilities
  try {
    const rootMetaPath = path.resolve(__dirname, '..', 'metadata.json');
    if (fs.existsSync(rootMetaPath)) {
      const rootMeta = JSON.parse(fs.readFileSync(rootMetaPath, 'utf8'));
      if (!rootMeta.set_metadata) rootMeta.set_metadata = {};
      rootMeta.set_metadata[setKey] = {
        id: setRecord.id,
        slug: setRecord.slug,
        set_number: setRecord.set_number,
        title: setRecord.title,
        release_date: setRecord.release_date || null,
        shoot_date: setRecord.shoot_date || null,
        description: setRecord.description !== undefined && setRecord.description !== null ? String(setRecord.description) : '',
        tags: cleanTags,
        user_rating: numRating,
        updated_at: nowIso
      };

      if (!rootMeta.set_ratings) rootMeta.set_ratings = {};
      if (numRating !== null) {
        rootMeta.set_ratings[setKey] = {
          id: setRecord.id,
          slug: setRecord.slug,
          set_number: setRecord.set_number,
          title: setRecord.title,
          user_rating: numRating,
          user_rated_at: existingEntry.user_rated_at || nowIso
        };
      } else {
        delete rootMeta.set_ratings[setKey];
        if (setRecord.slug) delete rootMeta.set_ratings[setRecord.slug];
      }

      fs.writeFileSync(rootMetaPath, JSON.stringify(rootMeta, null, 2), 'utf8');
    }
  } catch (err) {
    console.warn('[MetadataStore] Could not update root metadata.json:', err.message);
  }

  // 3. Persist to set's folder metadata.json & meta.json if local directory exists
  try {
    const diskDir = resolveSetDiskFolder(setRecord);
    if (diskDir && fs.existsSync(diskDir)) {
      const folderMetaPath = path.join(diskDir, 'metadata.json');
      let folderMeta = {};
      if (fs.existsSync(folderMetaPath)) {
        try {
          folderMeta = JSON.parse(fs.readFileSync(folderMetaPath, 'utf8'));
        } catch (_) {}
      }
      folderMeta.id = setRecord.id;
      folderMeta.slug = setRecord.slug;
      folderMeta.set_number = setRecord.set_number;
      folderMeta.title = setRecord.title;
      folderMeta.release_date = setRecord.release_date || null;
      folderMeta.shoot_date = setRecord.shoot_date || null;
      folderMeta.description = setRecord.description !== undefined && setRecord.description !== null ? String(setRecord.description) : '';
      folderMeta.tags = cleanTags;
      folderMeta.user_rating = numRating;
      folderMeta.updated_at = nowIso;
      fs.writeFileSync(folderMetaPath, JSON.stringify(folderMeta, null, 2), 'utf8');

      const legacyMetaPath = path.join(diskDir, 'meta.json');
      if (fs.existsSync(legacyMetaPath)) {
        try {
          const leg = JSON.parse(fs.readFileSync(legacyMetaPath, 'utf8'));
          leg.title = setRecord.title;
          leg.release_date = setRecord.release_date || null;
          leg.shoot_date = setRecord.shoot_date || null;
          leg.description = setRecord.description !== undefined && setRecord.description !== null ? String(setRecord.description) : '';
          leg.tags = cleanTags.map(t => t.name);
          leg.tag_classifications = cleanTags;
          leg.user_rating = numRating;
          leg.updated_at = nowIso;
          fs.writeFileSync(legacyMetaPath, JSON.stringify(leg, null, 2), 'utf8');
        } catch (_) {}
      }
    }
  } catch (err) {
    console.warn(`[MetadataStore] Could not write folder metadata.json for ${setRecord.id}:`, err.message);
  }
}

/**
 * Synchronizes a set's current database state (release_date, description, tags, user_rating) to metadata.json files
 */
function syncSetToMetadataFiles(dbInstance, setIdentifier) {
  const rawDb = dbInstance.db || dbInstance;
  const set = rawDb.prepare('SELECT * FROM sets WHERE id = ? OR slug = ?').get(setIdentifier, setIdentifier);
  if (!set) return null;

  const tags = rawDb.prepare(`
    SELECT t.id, t.name, t.slug, COALESCE(t.category, 'general') as category
    FROM tags t
    JOIN set_tags st ON t.id = st.tag_id
    WHERE st.set_id = ?
    ORDER BY st.confidence DESC, t.name ASC
  `).all(set.id);

  persistSetSnapshotToFiles(set, tags);
  return dbInstance.getSetBySlug ? dbInstance.getSetBySlug(set.id) : set;
}

/**
 * Updates a set's metadata (release_date, description, tag classifications, and optional title/user_rating)
 * in SQLite and persists all changes to local metadata.json files.
 */
function saveSetMetadata(dbInstance, setIdentifier, updates = {}) {
  const rawDb = dbInstance.db || dbInstance;
  const set = rawDb.prepare('SELECT * FROM sets WHERE id = ? OR slug = ?').get(setIdentifier, setIdentifier);
  if (!set) return null;

  const fieldsToUpdate = [];
  const fieldValues = [];

  if (updates.release_date !== undefined) {
    const cleanDate = updates.release_date === null || String(updates.release_date).trim() === ''
      ? null
      : String(updates.release_date).trim();
    fieldsToUpdate.push('release_date = ?');
    fieldValues.push(cleanDate);
  }

  if (updates.shoot_date !== undefined) {
    const cleanShootDate = updates.shoot_date === null || String(updates.shoot_date).trim() === ''
      ? null
      : String(updates.shoot_date).trim();
    fieldsToUpdate.push('shoot_date = ?');
    fieldValues.push(cleanShootDate);
  }
  if (false) {
    fieldValues.push(cleanDate);
  }

  if (updates.description !== undefined) {
    const cleanDesc = updates.description === null ? '' : String(updates.description).trim();
    fieldsToUpdate.push('description = ?');
    fieldValues.push(cleanDesc);
  }

  if (updates.title !== undefined && String(updates.title).trim().length > 0) {
    fieldsToUpdate.push('title = ?');
    fieldValues.push(String(updates.title).trim());
  }

  if (updates.user_rating !== undefined) {
    const numRating = (updates.user_rating !== null && updates.user_rating !== undefined && Number(updates.user_rating) > 0)
      ? Math.min(5, Math.max(1, Number(updates.user_rating)))
      : null;
    fieldsToUpdate.push('user_rating = ?');
    fieldValues.push(numRating);
  }

  if (fieldsToUpdate.length > 0) {
    fieldValues.push(set.id);
    rawDb.prepare(`UPDATE sets SET ${fieldsToUpdate.join(', ')} WHERE id = ?`).run(...fieldValues);
  }

  // Update tag classifications if tags array is provided
  if (Array.isArray(updates.tags)) {
    const normalizedTags = normalizeTagInputList(updates.tags);
    const isPhotoOnly = set.type === 'photo';
    const qualityTagRegex = /^(4k|4k uhd|4k-uhd|1080p|1080p-full-hd|1080p full hd|720p|60fps|4k 60fps|2160p|1440p|8k|8k ultra-hd|8k uhd|uhd|hd)$/i;

    rawDb.exec('BEGIN TRANSACTION;');
    try {
      rawDb.prepare('DELETE FROM set_tags WHERE set_id = ?').run(set.id);

      const insertTagStmt = rawDb.prepare('INSERT OR IGNORE INTO tags (name, slug, category) VALUES (?, ?, ?)');
      const findTagStmt = rawDb.prepare('SELECT * FROM tags WHERE slug = ? OR LOWER(name) = LOWER(?)');
      const updateTagCategoryStmt = rawDb.prepare('UPDATE tags SET category = ? WHERE id = ?');
      const linkSetTagStmt = rawDb.prepare(`
        INSERT OR REPLACE INTO set_tags (set_id, tag_id, confidence, is_ai_generated)
        VALUES (?, ?, 1.0, 0)
      `);

      for (const item of normalizedTags) {
        if (isPhotoOnly && qualityTagRegex.test(item.name)) {
          continue;
        }
        insertTagStmt.run(item.name, item.slug, item.category || 'general');
        const tagRow = findTagStmt.get(item.slug, item.name);
        if (tagRow) {
          if (item.category && tagRow.category !== item.category) {
            updateTagCategoryStmt.run(item.category, tagRow.id);
          }
          linkSetTagStmt.run(set.id, tagRow.id);
        }
      }
      rawDb.exec('COMMIT;');
    } catch (txErr) {
      try { rawDb.exec('ROLLBACK;'); } catch (_) {}
      throw txErr;
    }
  }

  return syncSetToMetadataFiles(dbInstance, set.id);
}

/**
 * Saves a user-based star rating for a set, persisting to:
 * 1. The SQLite sets table (user_rating column)
 * 2. The central data/metadata.json file
 * 3. Root metadata.json & local set folder's metadata.json
 */
function saveSetUserRating(dbInstance, setIdentifier, rating) {
  return saveSetMetadata(dbInstance, setIdentifier, { user_rating: rating });
}

/**
 * Restores custom set metadata (release_date, description, tags, user_rating) from metadata.json into SQLite on startup
 */
function restoreUserRatingsOnStartup(dbInstance) {
  const globalMeta = loadGlobalMetadata();
  const rawDb = dbInstance.db || dbInstance;

  const findSetStmt = rawDb.prepare('SELECT * FROM sets WHERE id = ? OR slug = ?');
  const updateRatingStmt = rawDb.prepare('UPDATE sets SET user_rating = ? WHERE id = ? AND (user_rating IS NULL OR user_rating = 0)');
  const updateMetaStmt = rawDb.prepare('UPDATE sets SET release_date = COALESCE(?, release_date), description = COALESCE(?, description) WHERE id = ?');
  const insertTagStmt = rawDb.prepare('INSERT OR IGNORE INTO tags (name, slug, category) VALUES (?, ?, ?)');
  const findTagStmt = rawDb.prepare('SELECT * FROM tags WHERE slug = ? OR LOWER(name) = LOWER(?)');
  const updateTagCatStmt = rawDb.prepare('UPDATE tags SET category = ? WHERE id = ?');
  const clearSetTagsStmt = rawDb.prepare('DELETE FROM set_tags WHERE set_id = ?');
  const linkSetTagStmt = rawDb.prepare('INSERT OR REPLACE INTO set_tags (set_id, tag_id, confidence, is_ai_generated) VALUES (?, ?, 1.0, 0)');

  let restored = 0;
  const processedSetIds = new Set();

  const applySavedEntry = (key, item) => {
    if (!item || typeof item !== 'object') return;
    const lookupKey = item.id || item.slug || key;
    const setRow = findSetStmt.get(lookupKey, key);
    if (!setRow || processedSetIds.has(setRow.id)) return;
    processedSetIds.add(setRow.id);

    let changed = false;

    if (item.user_rating) {
      try {
        const info = updateRatingStmt.run(item.user_rating, setRow.id);
        if (info.changes > 0) changed = true;
      } catch (_) {}
    }

    if (item.release_date !== undefined || item.description !== undefined) {
      try {
        const nextDate = item.release_date !== undefined ? item.release_date : null;
        const nextDesc = item.description !== undefined ? item.description : null;
        const info = updateMetaStmt.run(nextDate, nextDesc, setRow.id);
        if (info.changes > 0) changed = true;
      } catch (_) {}
    }

    if (Array.isArray(item.tags)) {
      try {
        const normalizedTags = normalizeTagInputList(item.tags);
        clearSetTagsStmt.run(setRow.id);
        for (const t of normalizedTags) {
          insertTagStmt.run(t.name, t.slug, t.category || 'general');
          const tagRow = findTagStmt.get(t.slug, t.name);
          if (tagRow) {
            if (t.category && tagRow.category !== t.category) {
              updateTagCatStmt.run(t.category, tagRow.id);
            }
            linkSetTagStmt.run(setRow.id, tagRow.id);
          }
        }
        changed = true;
      } catch (_) {}
    }

    if (changed) restored++;
  };

  if (globalMeta && globalMeta.sets) {
    for (const [key, item] of Object.entries(globalMeta.sets)) {
      applySavedEntry(key, item);
    }
  }

  // Also check root metadata.json set_metadata and set_ratings if present
  try {
    const rootMetaPath = path.resolve(__dirname, '..', 'metadata.json');
    if (fs.existsSync(rootMetaPath)) {
      const rootMeta = JSON.parse(fs.readFileSync(rootMetaPath, 'utf8'));
      if (rootMeta.set_metadata) {
        for (const [key, item] of Object.entries(rootMeta.set_metadata)) {
          applySavedEntry(key, item);
        }
      }
      if (rootMeta.set_ratings) {
        for (const [key, item] of Object.entries(rootMeta.set_ratings)) {
          applySavedEntry(key, item);
        }
      }
    }
  } catch (_) {}

  if (restored > 0) {
    console.log(`[MetadataStore] Restored custom metadata for ${restored} sets from metadata.json`);
  }
  return restored;
}

module.exports = {
  GLOBAL_METADATA_PATH,
  loadGlobalMetadata,
  saveGlobalMetadata,
  saveSetMetadata,
  saveSetUserRating,
  syncSetToMetadataFiles,
  restoreUserRatingsOnStartup,
  resolveSetDiskFolder
};
