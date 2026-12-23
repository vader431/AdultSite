const fs = require('node:fs');
const path = require('node:path');
const configManager = require('./config');
const { writeFileAtomic } = require('./atomic_fs');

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
    writeFileAtomic(GLOBAL_METADATA_PATH, JSON.stringify(data, null, 2), { encoding: 'utf8', backup: true });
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
    shoot_location: setRecord.shoot_location || null,
    region_id: setRecord.region_id || null,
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
        shoot_location: setRecord.shoot_location || null,
        region_id: setRecord.region_id || null,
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
      folderMeta.shoot_location = setRecord.shoot_location || null;
      folderMeta.region_id = setRecord.region_id || null;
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
          leg.shoot_location = setRecord.shoot_location || null;
          leg.region_id = setRecord.region_id || null;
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
 * Synchronizes a set's current database state (release_date, shoot_date, shoot_location, description, tags, user_rating) to metadata.json files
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
 * Batch synchronizes all sets in SQLite to data/metadata.json, root metadata.json, and existing folder metadata.json / meta.json files.
 * Invoked automatically during background InTheCrack studio metadata sync so local metadata.json is always kept up-to-date
 * with remote release dates, shoot dates, and location data without manual intervention.
 */
function syncAllSetsToMetadataJson(dbInstance) {
  const rawDb = dbInstance.db || dbInstance;
  if (!rawDb) return { syncedSets: 0 };

  try {
    const allSets = rawDb.prepare(`
      SELECT id, set_number, slug, title, release_date, shoot_date, shoot_location, region_id, description, user_rating, folder_path
      FROM sets
      ORDER BY CAST(set_number AS INTEGER) DESC, id DESC
    `).all();

    const allTagRows = rawDb.prepare(`
      SELECT st.set_id, t.id, t.name, t.slug, COALESCE(t.category, 'general') as category
      FROM set_tags st
      JOIN tags t ON t.id = st.tag_id
      ORDER BY st.confidence DESC, t.name ASC
    `).all();

    const tagsBySetId = new Map();
    for (const row of allTagRows) {
      if (!tagsBySetId.has(row.set_id)) {
        tagsBySetId.set(row.set_id, []);
      }
      tagsBySetId.get(row.set_id).push({
        name: row.name,
        slug: row.slug || slugifyTag(row.name),
        category: row.category || 'general'
      });
    }

    const nowIso = new Date().toISOString();
    const globalMeta = loadGlobalMetadata();
    if (!globalMeta.sets || typeof globalMeta.sets !== 'object') {
      globalMeta.sets = {};
    }

    const rootMetaPath = path.resolve(__dirname, '..', 'metadata.json');
    let rootMeta = null;
    try {
      if (fs.existsSync(rootMetaPath)) {
        rootMeta = JSON.parse(fs.readFileSync(rootMetaPath, 'utf8'));
        if (!rootMeta.set_metadata || typeof rootMeta.set_metadata !== 'object') {
          rootMeta.set_metadata = {};
        }
      }
    } catch (_) {
      rootMeta = null;
    }

    let syncedSets = 0;

    for (const setRecord of allSets) {
      const setKey = String(setRecord.id || setRecord.slug || setRecord.set_number);
      const cleanTags = tagsBySetId.get(setRecord.id) || [];
      const existingEntry = globalMeta.sets[setKey] || (setRecord.slug ? globalMeta.sets[setRecord.slug] : {}) || {};
      const numRating = (setRecord.user_rating !== null && setRecord.user_rating !== undefined && Number(setRecord.user_rating) > 0)
        ? Math.min(5, Math.max(1, Number(setRecord.user_rating)))
        : (existingEntry.user_rating ?? null);

      const snapshot = {
        ...existingEntry,
        id: setRecord.id,
        slug: setRecord.slug,
        set_number: setRecord.set_number,
        title: setRecord.title,
        release_date: setRecord.release_date || existingEntry.release_date || null,
        shoot_date: setRecord.shoot_date || existingEntry.shoot_date || null,
        shoot_location: setRecord.shoot_location || existingEntry.shoot_location || null,
        region_id: setRecord.region_id || existingEntry.region_id || null,
        description: setRecord.description !== undefined && setRecord.description !== null
          ? String(setRecord.description)
          : (existingEntry.description || ''),
        tags: cleanTags.length > 0 ? cleanTags : (Array.isArray(existingEntry.tags) ? existingEntry.tags : []),
        user_rating: numRating,
        updated_at: nowIso
      };

      globalMeta.sets[setKey] = snapshot;
      if (setRecord.slug && setRecord.slug !== setKey) {
        globalMeta.sets[setRecord.slug] = { ...snapshot };
      }

      if (rootMeta && rootMeta.set_metadata) {
        const prevRoot = rootMeta.set_metadata[setKey] || {};
        rootMeta.set_metadata[setKey] = {
          ...prevRoot,
          id: setRecord.id,
          slug: setRecord.slug,
          set_number: setRecord.set_number,
          title: setRecord.title,
          release_date: snapshot.release_date,
          shoot_date: snapshot.shoot_date,
          shoot_location: snapshot.shoot_location,
          region_id: snapshot.region_id,
          description: snapshot.description,
          tags: snapshot.tags,
          user_rating: snapshot.user_rating,
          updated_at: nowIso
        };
      }

      // Sync existing per-folder metadata.json & meta.json if directory exists
      try {
        const diskDir = resolveSetDiskFolder(setRecord);
        if (diskDir && fs.existsSync(diskDir)) {
          const folderMetaPath = path.join(diskDir, 'metadata.json');
          if (fs.existsSync(folderMetaPath)) {
            const folderMeta = JSON.parse(fs.readFileSync(folderMetaPath, 'utf8'));
            folderMeta.id = setRecord.id;
            folderMeta.slug = setRecord.slug;
            folderMeta.set_number = setRecord.set_number;
            folderMeta.title = setRecord.title;
            folderMeta.release_date = snapshot.release_date;
            folderMeta.shoot_date = snapshot.shoot_date;
            folderMeta.shoot_location = snapshot.shoot_location;
            folderMeta.region_id = snapshot.region_id;
            folderMeta.description = snapshot.description || folderMeta.description || '';
            folderMeta.tags = snapshot.tags;
            folderMeta.user_rating = snapshot.user_rating;
            folderMeta.updated_at = nowIso;
            fs.writeFileSync(folderMetaPath, JSON.stringify(folderMeta, null, 2), 'utf8');
          }

          const legacyMetaPath = path.join(diskDir, 'meta.json');
          if (fs.existsSync(legacyMetaPath)) {
            const leg = JSON.parse(fs.readFileSync(legacyMetaPath, 'utf8'));
            leg.title = setRecord.title;
            leg.release_date = snapshot.release_date;
            leg.shoot_date = snapshot.shoot_date;
            leg.shoot_location = snapshot.shoot_location;
            leg.region_id = snapshot.region_id;
            leg.description = snapshot.description || leg.description || '';
            leg.updated_at = nowIso;
            fs.writeFileSync(legacyMetaPath, JSON.stringify(leg, null, 2), 'utf8');
          }
        }
      } catch (_) {}

      syncedSets++;
    }

    globalMeta.last_auto_sync = nowIso;
    saveGlobalMetadata(globalMeta);

    if (rootMeta) {
      rootMeta.last_metadata_sync = nowIso;
      fs.writeFileSync(rootMetaPath, JSON.stringify(rootMeta, null, 2), 'utf8');
    }

    return { syncedSets, timestamp: nowIso };
  } catch (err) {
    console.warn('[MetadataStore] Failed to batch sync sets to metadata.json:', err.message);
    return { syncedSets: 0, error: err.message };
  }
}

/**
 * Updates a set's metadata (release_date, shoot_date, shoot_location, description, tag classifications, and optional title/user_rating)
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

  if (updates.shoot_location !== undefined) {
    const cleanLocation = updates.shoot_location === null || String(updates.shoot_location).trim() === ''
      ? null
      : String(updates.shoot_location).trim();
    fieldsToUpdate.push('shoot_location = ?');
    fieldValues.push(cleanLocation);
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
 * Restores custom set metadata (release_date, shoot_date, shoot_location, description, tags, user_rating) from metadata.json into SQLite on startup
 */
function restoreUserRatingsOnStartup(dbInstance) {
  const globalMeta = loadGlobalMetadata();
  const rawDb = dbInstance.db || dbInstance;

  const findSetStmt = rawDb.prepare('SELECT * FROM sets WHERE id = ? OR slug = ?');
  const updateRatingStmt = rawDb.prepare('UPDATE sets SET user_rating = ? WHERE id = ? AND (user_rating IS NULL OR user_rating = 0)');
  const updateMetaStmt = rawDb.prepare(`
    UPDATE sets
    SET release_date = COALESCE(?, release_date),
        shoot_date = COALESCE(?, shoot_date),
        shoot_location = COALESCE(?, shoot_location),
        region_id = COALESCE(?, region_id),
        description = COALESCE(?, description)
    WHERE id = ?
  `);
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

    if (item.release_date !== undefined || item.shoot_date !== undefined || item.shoot_location !== undefined || item.description !== undefined) {
      try {
        const nextDate = item.release_date !== undefined ? item.release_date : null;
        const nextShootDate = item.shoot_date !== undefined ? item.shoot_date : null;
        const nextLocation = item.shoot_location !== undefined ? item.shoot_location : null;
        const nextRegionId = item.region_id !== undefined ? item.region_id : null;
        const nextDesc = item.description !== undefined ? item.description : null;
        const info = updateMetaStmt.run(nextDate, nextShootDate, nextLocation, nextRegionId, nextDesc, setRow.id);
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
  syncAllSetsToMetadataJson,
  restoreUserRatingsOnStartup,
  resolveSetDiskFolder
};
