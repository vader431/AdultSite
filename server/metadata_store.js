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
 * Saves a user-based star rating for a set, persisting to:
 * 1. The SQLite sets table (user_rating column)
 * 2. The central data/metadata.json file
 * 3. The local set folder's metadata.json and meta.json (if on disk)
 */
function saveSetUserRating(dbInstance, setIdentifier, rating) {
  const numRating = (rating !== null && rating !== undefined && rating > 0)
    ? Math.min(5, Math.max(1, Number(rating)))
    : null;

  const rawDb = dbInstance.db || dbInstance;
  const set = rawDb.prepare('SELECT * FROM sets WHERE id = ? OR slug = ?').get(setIdentifier, setIdentifier);
  if (!set) return null;

  // 1. Persist in SQLite
  rawDb.prepare('UPDATE sets SET user_rating = ? WHERE id = ?').run(numRating, set.id);

  // 2. Persist in central data/metadata.json
  const globalMeta = loadGlobalMetadata();
  const setKey = String(set.id);
  if (!globalMeta.sets) globalMeta.sets = {};
  
  globalMeta.sets[setKey] = {
    ...(globalMeta.sets[setKey] || {}),
    id: set.id,
    slug: set.slug,
    set_number: set.set_number,
    title: set.title,
    user_rating: numRating,
    user_rated_at: new Date().toISOString()
  };

  // Also index by slug for resilient lookups
  if (set.slug && set.slug !== setKey) {
    globalMeta.sets[set.slug] = {
      id: set.id,
      slug: set.slug,
      set_number: set.set_number,
      user_rating: numRating
    };
  }
  saveGlobalMetadata(globalMeta);

  // 2b. Mirror to root metadata.json while preserving applet name, description & capabilities
  try {
    const rootMetaPath = path.resolve(__dirname, '..', 'metadata.json');
    if (fs.existsSync(rootMetaPath)) {
      const rootMeta = JSON.parse(fs.readFileSync(rootMetaPath, 'utf8'));
      if (!rootMeta.set_ratings) rootMeta.set_ratings = {};
      if (numRating === null) {
        delete rootMeta.set_ratings[setKey];
        if (set.slug) delete rootMeta.set_ratings[set.slug];
      } else {
        rootMeta.set_ratings[setKey] = {
          id: set.id,
          slug: set.slug,
          set_number: set.set_number,
          title: set.title,
          user_rating: numRating,
          user_rated_at: new Date().toISOString()
        };
      }
      fs.writeFileSync(rootMetaPath, JSON.stringify(rootMeta, null, 2), 'utf8');
    }
  } catch (err) {
    console.warn('[MetadataStore] Could not update root metadata.json:', err.message);
  }

  // 3. Persist to set's folder metadata.json & meta.json if local directory exists
  try {
    const diskDir = resolveSetDiskFolder(set);
    if (diskDir && fs.existsSync(diskDir)) {
      const folderMetaPath = path.join(diskDir, 'metadata.json');
      let folderMeta = {};
      if (fs.existsSync(folderMetaPath)) {
        try {
          folderMeta = JSON.parse(fs.readFileSync(folderMetaPath, 'utf8'));
        } catch (_) {}
      }
      folderMeta.id = set.id;
      folderMeta.set_number = set.set_number;
      folderMeta.title = set.title;
      folderMeta.user_rating = numRating;
      folderMeta.user_rated_at = new Date().toISOString();
      fs.writeFileSync(folderMetaPath, JSON.stringify(folderMeta, null, 2), 'utf8');

      // Also keep legacy meta.json synchronized if it exists
      const legacyMetaPath = path.join(diskDir, 'meta.json');
      if (fs.existsSync(legacyMetaPath)) {
        try {
          const leg = JSON.parse(fs.readFileSync(legacyMetaPath, 'utf8'));
          leg.user_rating = numRating;
          fs.writeFileSync(legacyMetaPath, JSON.stringify(leg, null, 2), 'utf8');
        } catch (_) {}
      }
    }
  } catch (err) {
    console.warn(`[MetadataStore] Could not write folder metadata.json for ${set.id}:`, err.message);
  }

  // Return fresh set record
  return dbInstance.getSetBySlug ? dbInstance.getSetBySlug(set.id) : rawDb.prepare('SELECT * FROM sets WHERE id = ?').get(set.id);
}

/**
 * Restores all user ratings from data/metadata.json into SQLite on startup
 */
function restoreUserRatingsOnStartup(dbInstance) {
  const globalMeta = loadGlobalMetadata();
  const rawDb = dbInstance.db || dbInstance;
  const updateStmt = rawDb.prepare('UPDATE sets SET user_rating = ? WHERE (id = ? OR slug = ?) AND (user_rating IS NULL OR user_rating = 0)');
  let restored = 0;

  if (globalMeta && globalMeta.sets) {
    for (const [key, item] of Object.entries(globalMeta.sets)) {
      if (item && item.user_rating) {
        try {
          const info = updateStmt.run(item.user_rating, key, key);
          if (info.changes > 0) restored += info.changes;
        } catch (_) {}
      }
    }
  }

  // Also check root metadata.json set_ratings if present
  try {
    const rootMetaPath = path.resolve(__dirname, '..', 'metadata.json');
    if (fs.existsSync(rootMetaPath)) {
      const rootMeta = JSON.parse(fs.readFileSync(rootMetaPath, 'utf8'));
      if (rootMeta.set_ratings) {
        for (const [key, item] of Object.entries(rootMeta.set_ratings)) {
          if (item && item.user_rating) {
            try {
              const info = updateStmt.run(item.user_rating, key, key);
              if (info.changes > 0) restored += info.changes;
            } catch (_) {}
          }
        }
      }
    }
  } catch (_) {}

  if (restored > 0) {
    console.log(`[MetadataStore] Restored ${restored} user star ratings from metadata.json`);
  }
  return restored;
}

module.exports = {
  GLOBAL_METADATA_PATH,
  loadGlobalMetadata,
  saveGlobalMetadata,
  saveSetUserRating,
  restoreUserRatingsOnStartup,
  resolveSetDiskFolder
};
