/**
 * PenthouseArchive Scaffolder — Step 2: Database Schema & Config Manager
 * Target: C:\Users\User\Desktop\PenthouseArchive (Port 3010)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/PenthouseArchive');

function writeFile(relPath, content) {
  const p = path.join(TARGET_DIR, relPath);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
  console.log(`  + Created ${relPath}`);
}

// 1. server/db.js
writeFile('server/db.js', `/**
 * PenthouseArchive Database Engine (Native SQLite WAL)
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
  CREATE TABLE IF NOT EXISTS pets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    title_award TEXT DEFAULT 'Penthouse Pet',
    avatar_url TEXT,
    bio TEXT,
    rating REAL DEFAULT 9.6,
    country TEXT DEFAULT 'International',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS photosets (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    pet_id TEXT,
    pet_name TEXT,
    release_date TEXT,
    year INTEGER,
    month INTEGER,
    photo_count INTEGER DEFAULT 0,
    cover_image TEXT,
    description TEXT,
    rating REAL DEFAULT 9.6,
    views INTEGER DEFAULT 0,
    is_centerfold INTEGER DEFAULT 1,
    folder_path TEXT,
    source_id TEXT DEFAULT 'primary',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(pet_id) REFERENCES pets(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS photos (
    id TEXT PRIMARY KEY,
    set_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    order_index INTEGER DEFAULT 0,
    width INTEGER DEFAULT 1920,
    height INTEGER DEFAULT 1080,
    FOREIGN KEY(set_id) REFERENCES photosets(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_photosets_slug ON photosets(slug);
  CREATE INDEX IF NOT EXISTS idx_photosets_date ON photosets(release_date);
  CREATE INDEX IF NOT EXISTS idx_photosets_year ON photosets(year);
  CREATE INDEX IF NOT EXISTS idx_pets_slug ON pets(slug);
  CREATE INDEX IF NOT EXISTS idx_photos_set ON photos(set_id);
\`);

function slugify(text) {
  return String(text || '').toLowerCase().trim()
    .replace(/\\s+/g, '-')
    .replace(/[^\\w\\-]+/g, '')
    .replace(/\\-\\-+/g, '-');
}

module.exports = {
  db,
  slugify,

  getPhotosets({ search = '', pet = '', year = '', sort = 'date_desc', limit = 40, offset = 0 } = {}) {
    let orderClause = 'ORDER BY s.release_date DESC';
    if (sort === 'date_asc') orderClause = 'ORDER BY s.release_date ASC';
    else if (sort === 'rating') orderClause = 'ORDER BY s.rating DESC';
    else if (sort === 'views') orderClause = 'ORDER BY s.views DESC';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(s.title LIKE ? OR s.pet_name LIKE ? OR s.description LIKE ?)');
      params.push(\`%\${search}%\`, \`%\${search}%\`, \`%\${search}%\`);
    }

    if (pet && pet !== 'all') {
      conditions.push('(s.pet_id = ? OR s.pet_name LIKE ?)');
      params.push(pet, \`%\${pet}%\`);
    }

    if (year && year !== 'all') {
      conditions.push('s.year = ?');
      params.push(parseInt(year, 10));
    }

    const whereClause = conditions.length > 0 ? \`WHERE \${conditions.join(' AND ')}\` : '';
    const countQuery = \`SELECT COUNT(*) as total FROM photosets s \${whereClause}\`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = \`
      SELECT s.*
      FROM photosets s
      \${whereClause}
      \${orderClause}
      LIMIT ? OFFSET ?
    \`;
    const photosets = db.prepare(query).all(...params, limit, offset);
    return { photosets, total, limit, offset };
  },

  getPhotosetBySlug(slug) {
    const photoset = db.prepare('SELECT * FROM photosets WHERE slug = ? OR id = ?').get(slug, slug);
    if (!photoset) return null;

    const photos = db.prepare(\`
      SELECT * FROM photos
      WHERE set_id = ?
      ORDER BY order_index ASC
    \`).all(photoset.id);

    return { ...photoset, photos };
  },

  getPets({ search = '', limit = 60, offset = 0 } = {}) {
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(name LIKE ? OR bio LIKE ?)');
      params.push(\`%\${search}%\`, \`%\${search}%\`);
    }

    const whereClause = conditions.length > 0 ? \`WHERE \${conditions.join(' AND ')}\` : '';
    const countQuery = \`SELECT COUNT(*) as total FROM pets \${whereClause}\`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = \`
      SELECT p.*, COUNT(s.id) as set_count, COALESCE(SUM(s.photo_count), 0) as total_photos
      FROM pets p
      LEFT JOIN photosets s ON p.id = s.pet_id
      \${whereClause}
      GROUP BY p.id
      ORDER BY set_count DESC, p.name ASC
      LIMIT ? OFFSET ?
    \`;
    const pets = db.prepare(query).all(...params, limit, offset);
    return { pets, total, limit, offset };
  },

  getPetBySlug(slug) {
    const pet = db.prepare('SELECT * FROM pets WHERE slug = ? OR id = ?').get(slug, slug);
    if (!pet) return null;

    const photosets = db.prepare(\`
      SELECT * FROM photosets
      WHERE pet_id = ?
      ORDER BY release_date DESC
    \`).all(pet.id);

    return { ...pet, photosets };
  },

  getCalendar() {
    return db.prepare(\`
      SELECT year, COUNT(*) as set_count, SUM(photo_count) as total_photos
      FROM photosets
      WHERE year IS NOT NULL
      GROUP BY year
      ORDER BY year DESC
    \`).all();
  },

  getStats() {
    const setCount = db.prepare('SELECT COUNT(*) as count FROM photosets').get()?.count || 0;
    const petCount = db.prepare('SELECT COUNT(*) as count FROM pets').get()?.count || 0;
    const photoCount = db.prepare('SELECT COUNT(*) as count FROM photos').get()?.count || 0;
    return { setCount, petCount, photoCount };
  }
};
`);

// 2. server/config.js
writeFile('server/config.js', `/**
 * PenthouseArchive Configuration Manager
 */
const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');

const DEFAULT_CONFIG = {
  server: {
    port: 3010,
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
      id: 'penthouse-main',
      name: 'Penthouse Photo Sets (F:\\\\Penthouse.com)',
      path: 'F:\\\\Penthouse.com',
      watch: true,
      enabled: true
    },
    {
      id: 'penthouse-nikki',
      name: 'Penthouse Pet Portfolio (F:\\\\Nikki Benz)',
      path: 'F:\\\\Nikki Benz',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'PENTHOUSE GOLD',
    tagline: 'Legacy Pet of the Year & Editorial Atelier Archive',
    theme: 'theme-penthouse-gold',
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

