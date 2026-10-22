/**
 * WeLiveTogether Scaffolder — Step 2: Database Schema & Config Manager
 * Target: C:\Users\User\Desktop\WeLiveTogether (Port 3007)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/WeLiveTogether');

function writeFile(relPath, content) {
  const p = path.join(TARGET_DIR, relPath);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
  console.log(`  + Created ${relPath}`);
}

// 1. server/db.js
writeFile('server/db.js', `/**
 * WeLiveTogether Database Engine (Native SQLite WAL)
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'library.sqlite');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

db.exec(\`
  CREATE TABLE IF NOT EXISTS roommates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    avatar_url TEXT,
    bio TEXT,
    rating REAL DEFAULT 9.4,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    icon TEXT,
    description TEXT
  );

  CREATE TABLE IF NOT EXISTS scenes (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    release_date TEXT,
    duration INTEGER DEFAULT 1800,
    resolution TEXT DEFAULT '1080p Full HD',
    era TEXT DEFAULT 'Golden Era',
    room_id TEXT,
    room_location TEXT DEFAULT 'Master Suite',
    cover_image TEXT,
    description TEXT,
    rating REAL DEFAULT 9.4,
    views INTEGER DEFAULT 0,
    folder_path TEXT,
    source_id TEXT DEFAULT 'primary',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(room_id) REFERENCES rooms(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS scene_roommates (
    scene_id TEXT NOT NULL,
    roommate_id TEXT NOT NULL,
    is_primary INTEGER DEFAULT 0,
    order_index INTEGER DEFAULT 0,
    PRIMARY KEY(scene_id, roommate_id),
    FOREIGN KEY(scene_id) REFERENCES scenes(id) ON DELETE CASCADE,
    FOREIGN KEY(roommate_id) REFERENCES roommates(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS pairings (
    id TEXT PRIMARY KEY,
    model_a_id TEXT NOT NULL,
    model_b_id TEXT NOT NULL,
    model_a_name TEXT NOT NULL,
    model_b_name TEXT NOT NULL,
    pair_slug TEXT NOT NULL UNIQUE,
    shared_count INTEGER DEFAULT 1,
    combined_rating REAL DEFAULT 9.5,
    cover_image TEXT,
    FOREIGN KEY(model_a_id) REFERENCES roommates(id) ON DELETE CASCADE,
    FOREIGN KEY(model_b_id) REFERENCES roommates(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_scenes_slug ON scenes(slug);
  CREATE INDEX IF NOT EXISTS idx_scenes_date ON scenes(release_date);
  CREATE INDEX IF NOT EXISTS idx_scenes_room ON scenes(room_location);
  CREATE INDEX IF NOT EXISTS idx_scenes_era ON scenes(era);
  CREATE INDEX IF NOT EXISTS idx_roommates_slug ON roommates(slug);
\`);

// Seed default Loft Rooms
const seedRooms = [
  { id: 'room-master-bed', name: 'Master Suite & Bed', slug: 'master-bed', icon: '🛏️', description: 'Sun-drenched penthouse master bedroom and king-size bed.' },
  { id: 'room-pool-deck', name: 'Pool Deck & Loungers', slug: 'pool-deck', icon: '🏊', description: 'Outdoor Miami infinity pool deck, sun loungers and cabana.' },
  { id: 'room-living-couch', name: 'Living Room Couch', slug: 'living-couch', icon: '🛋️', description: 'Ultra-modern leather couch in the central loft atrium.' },
  { id: 'room-kitchen-bar', name: 'Kitchen Counter', slug: 'kitchen-bar', icon: '🍳', description: 'Granite breakfast bar, kitchen stools, and marble counters.' },
  { id: 'room-spa-jacuzzi', name: 'Spa Bathroom & Jacuzzi', slug: 'spa-jacuzzi', icon: '🛁', description: 'Private whirlpool jacuzzi, walk-in glass shower and vanity.' }
];

const insertRoom = db.prepare('INSERT OR IGNORE INTO rooms (id, name, slug, icon, description) VALUES (?, ?, ?, ?, ?)');
seedRooms.forEach(r => insertRoom.run(r.id, r.name, r.slug, r.icon, r.description));

function slugify(text) {
  return String(text || '').toLowerCase().trim()
    .replace(/\\s+/g, '-')
    .replace(/[^\\w\\-]+/g, '')
    .replace(/\\-\\-+/g, '-');
}

function rebuildPairingsMatrix() {
  try {
    db.exec('DELETE FROM pairings;');
    const rows = db.prepare(\`
      SELECT sm1.scene_id, sm1.roommate_id as m1_id, r1.name as m1_name,
             sm2.roommate_id as m2_id, r2.name as m2_name,
             s.rating, s.cover_image
      FROM scene_roommates sm1
      JOIN scene_roommates sm2 ON sm1.scene_id = sm2.scene_id AND sm1.roommate_id < sm2.roommate_id
      JOIN roommates r1 ON sm1.roommate_id = r1.id
      JOIN roommates r2 ON sm2.roommate_id = r2.id
      JOIN scenes s ON sm1.scene_id = s.id
    \`).all();

    const pairMap = new Map();
    for (const r of rows) {
      const key = \`\${r.m1_id}__\${r.m2_id}\`;
      if (!pairMap.has(key)) {
        pairMap.set(key, {
          id: \`pair-\${slugify(r.m1_name)}-and-\${slugify(r.m2_name)}\`,
          model_a_id: r.m1_id,
          model_b_id: r.m2_id,
          model_a_name: r.m1_name,
          model_b_name: r.m2_name,
          pair_slug: \`\${slugify(r.m1_name)}-and-\${slugify(r.m2_name)}\`,
          shared_count: 0,
          ratings: [],
          cover_image: r.cover_image
        });
      }
      const p = pairMap.get(key);
      p.shared_count++;
      if (r.rating) p.ratings.push(r.rating);
    }

    const insertPair = db.prepare(\`
      INSERT INTO pairings (id, model_a_id, model_b_id, model_a_name, model_b_name, pair_slug, shared_count, combined_rating, cover_image)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    \`);

    db.exec('BEGIN TRANSACTION;');
    for (const p of pairMap.values()) {
      const avg = p.ratings.length > 0 ? Number((p.ratings.reduce((a, b) => a + b, 0) / p.ratings.length).toFixed(2)) : 9.5;
      insertPair.run(p.id, p.model_a_id, p.model_b_id, p.model_a_name, p.model_b_name, p.pair_slug, p.shared_count, avg, p.cover_image);
    }
    db.exec('COMMIT;');
    return pairMap.size;
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (_) {}
    return 0;
  }
}

module.exports = {
  db,
  slugify,
  rebuildPairingsMatrix,

  getScenes({ search = '', room = '', era = '', roommate = '', sort = 'date_desc', limit = 40, offset = 0 } = {}) {
    let orderClause = 'ORDER BY s.release_date DESC';
    if (sort === 'date_asc') orderClause = 'ORDER BY s.release_date ASC';
    else if (sort === 'rating') orderClause = 'ORDER BY s.rating DESC';
    else if (sort === 'views') orderClause = 'ORDER BY s.views DESC';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(s.title LIKE ? OR s.description LIKE ? OR s.id IN (SELECT sr.scene_id FROM scene_roommates sr JOIN roommates r ON sr.roommate_id = r.id WHERE r.name LIKE ?))');
      params.push(\`%\${search}%\`, \`%\${search}%\`, \`%\${search}%\`);
    }

    if (room && room !== 'all') {
      conditions.push('(s.room_id = ? OR s.room_location LIKE ?)');
      params.push(room, \`%\${room}%\`);
    }

    if (era && era !== 'all') {
      conditions.push('s.era = ?');
      params.push(era);
    }

    if (roommate && roommate !== 'all') {
      conditions.push('s.id IN (SELECT sr.scene_id FROM scene_roommates sr JOIN roommates r ON sr.roommate_id = r.id WHERE r.slug = ? OR r.id = ?)');
      params.push(roommate, roommate);
    }

    const whereClause = conditions.length > 0 ? \`WHERE \${conditions.join(' AND ')}\` : '';
    const countQuery = \`SELECT COUNT(DISTINCT s.id) as total FROM scenes s \${whereClause}\`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = \`
      SELECT s.*
      FROM scenes s
      \${whereClause}
      \${orderClause}
      LIMIT ? OFFSET ?
    \`;
    const scenes = db.prepare(query).all(...params, limit, offset);

    if (scenes.length > 0) {
      const sceneIds = scenes.map(s => s.id);
      const placeholders = sceneIds.map(() => '?').join(',');
      const rows = db.prepare(\`
        SELECT sr.scene_id, sr.is_primary, r.id, r.name, r.slug, r.avatar_url
        FROM scene_roommates sr
        JOIN roommates r ON sr.roommate_id = r.id
        WHERE sr.scene_id IN (\${placeholders})
        ORDER BY sr.order_index ASC
      \`).all(...sceneIds);

      const castMap = {};
      for (const r of rows) {
        if (!castMap[r.scene_id]) castMap[r.scene_id] = [];
        castMap[r.scene_id].push(r);
      }
      for (const sc of scenes) sc.roommates = castMap[sc.id] || [];
    }

    return { scenes, total, limit, offset };
  },

  getSceneBySlug(slug) {
    const scene = db.prepare('SELECT * FROM scenes WHERE slug = ? OR id = ?').get(slug, slug);
    if (!scene) return null;

    const roommates = db.prepare(\`
      SELECT r.*, sr.is_primary
      FROM scene_roommates sr
      JOIN roommates r ON sr.roommate_id = r.id
      WHERE sr.scene_id = ?
      ORDER BY sr.order_index ASC
    \`).all(scene.id);

    return { ...scene, roommates };
  },

  getRoommates({ search = '', limit = 60, offset = 0 } = {}) {
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('name LIKE ?');
      params.push(\`%\${search}%\`);
    }

    const whereClause = conditions.length > 0 ? \`WHERE \${conditions.join(' AND ')}\` : '';
    const countQuery = \`SELECT COUNT(*) as total FROM roommates \${whereClause}\`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = \`
      SELECT r.*, COUNT(DISTINCT sr.scene_id) as scene_count
      FROM roommates r
      LEFT JOIN scene_roommates sr ON r.id = sr.roommate_id
      \${whereClause}
      GROUP BY r.id
      ORDER BY scene_count DESC, r.name ASC
      LIMIT ? OFFSET ?
    \`;
    const roommates = db.prepare(query).all(...params, limit, offset);
    return { roommates, total, limit, offset };
  },

  getRoommateBySlug(slug) {
    const roommate = db.prepare('SELECT * FROM roommates WHERE slug = ? OR id = ?').get(slug, slug);
    if (!roommate) return null;

    const scenes = db.prepare(\`
      SELECT s.*
      FROM scene_roommates sr
      JOIN scenes s ON sr.scene_id = s.id
      WHERE sr.roommate_id = ?
      ORDER BY s.release_date DESC
    \`).all(roommate.id);

    const frequentRoommates = db.prepare(\`
      SELECT p.model_a_name, p.model_b_name, p.shared_count, p.pair_slug
      FROM pairings p
      WHERE p.model_a_id = ? OR p.model_b_id = ?
      ORDER BY p.shared_count DESC
      LIMIT 8
    \`).all(roommate.id, roommate.id);

    return { ...roommate, scenes, frequentRoommates };
  },

  getPairings({ limit = 40 } = {}) {
    return db.prepare(\`
      SELECT * FROM pairings
      ORDER BY shared_count DESC, combined_rating DESC
      LIMIT ?
    \`).all(limit);
  },

  getRooms() {
    return db.prepare(\`
      SELECT r.*, COUNT(s.id) as scene_count
      FROM rooms r
      LEFT JOIN scenes s ON s.room_id = r.id
      GROUP BY r.id
      ORDER BY scene_count DESC, r.name ASC
    \`).all();
  },

  getEras() {
    return db.prepare(\`
      SELECT era, COUNT(*) as scene_count
      FROM scenes
      GROUP BY era
      ORDER BY MIN(release_date) ASC
    \`).all();
  },

  getStats() {
    const sceneCount = db.prepare('SELECT COUNT(*) as count FROM scenes').get()?.count || 0;
    const roommateCount = db.prepare('SELECT COUNT(*) as count FROM roommates').get()?.count || 0;
    const pairingCount = db.prepare('SELECT COUNT(*) as count FROM pairings').get()?.count || 0;
    const totalDuration = db.prepare('SELECT SUM(duration) as total FROM scenes').get()?.total || 0;
    return { sceneCount, roommateCount, pairingCount, totalDuration };
  }
};
`);

// 2. server/config.js
writeFile('server/config.js', `/**
 * WeLiveTogether Configuration Manager
 */
const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');

const DEFAULT_CONFIG = {
  server: {
    port: 3007,
    host: '0.0.0.0'
  },
  mediaPaths: [
    {
      id: 'primary',
      name: 'Default Media Folder',
      path: './media',
      watch: true,
      enabled: true
    },
    {
      id: 'wlt-main',
      name: 'We Live Together 1080p (D:\\\\WeLiveTogether.com)',
      path: 'D:\\\\WeLiveTogether.com',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'WE LIVE TOGETHER',
    tagline: 'Miami Reality Loft & All-Girl Cinema Vault',
    theme: 'theme-cyan-coral',
    dateFormat: 'YYYY-MM-DD'
  },
  scanner: {
    autoWatch: true,
    generateThumbnails: true
  }
};

let currentConfig = null;

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      currentConfig = { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) };
    } else {
      currentConfig = { ...DEFAULT_CONFIG };
      saveConfig(currentConfig);
    }
  } catch (err) {
    currentConfig = { ...DEFAULT_CONFIG };
  }
  return currentConfig;
}

function saveConfig(cfg) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
    currentConfig = cfg;
    return true;
  } catch (err) {
    return false;
  }
}

module.exports = {
  getConfig() {
    if (!currentConfig) loadConfig();
    return currentConfig;
  },
  save(newConfig) {
    return saveConfig(newConfig);
  },
  getMediaPaths() {
    const cfg = this.getConfig();
    return (cfg.mediaPaths || [])
      .filter(p => p.enabled)
      .map(p => ({
        ...p,
        resolvedPath: path.isAbsolute(p.path) ? p.path : path.resolve(__dirname, '..', p.path)
      }));
  }
};
`);

console.log('[Scaffold] Step 2 complete. Database engine and config manager created.');

