/**
 * GiveMePink Database Engine
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')));
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'library.sqlite'));
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS models (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      avatar_url TEXT,
      banner_url TEXT,
      bio TEXT,
      country TEXT,
      birthdate TEXT,
      deathdate TEXT,
      aliases TEXT DEFAULT '',
      measurements TEXT,
      set_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sets (
      id TEXT PRIMARY KEY,
      model_id TEXT,
      episode_code TEXT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL DEFAULT 'video',
      release_date TEXT,
      shoot_date TEXT,
      description TEXT,
      cover_image TEXT,
      video_duration INTEGER DEFAULT 0,
      resolution TEXT DEFAULT '1080p',
      macro_rating REAL DEFAULT 4.9,
      labia_type TEXT DEFAULT 'medium',
      pubic_style TEXT DEFAULT 'smooth',
      scene_setting TEXT DEFAULT 'Studio Draped',
      breast_type TEXT DEFAULT 'Natural',
      views INTEGER DEFAULT 0,
      folder_path TEXT,
      source_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS set_models (
      set_id TEXT NOT NULL,
      model_id TEXT NOT NULL,
      PRIMARY KEY(set_id, model_id),
      FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE CASCADE,
      FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS media_items (
      id TEXT PRIMARY KEY,
      set_id TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'video',
      filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      thumb_path TEXT,
      scrub_paths TEXT,
      width INTEGER DEFAULT 0,
      height INTEGER DEFAULT 0,
      duration INTEGER DEFAULT 0,
      size_bytes INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE CASCADE
    );
  `);
}

// Safe column migrations for existing SQLite databases
try {
  const existingCols = db.prepare("PRAGMA table_info(sets)").all().map(c => c.name);
  if (!existingCols.includes('episode_code')) {
    db.exec("ALTER TABLE sets ADD COLUMN episode_code TEXT;");
  }
  if (!existingCols.includes('macro_rating')) {
    db.exec("ALTER TABLE sets ADD COLUMN macro_rating REAL DEFAULT 4.9;");
  }
  if (!existingCols.includes('studio')) {
    db.exec("ALTER TABLE sets ADD COLUMN studio TEXT DEFAULT 'GiveMePink';");
  }
} catch (e) {
  console.warn('[DB Migration Warning]:', e.message);
}

initTables();
try { db.exec("ALTER TABLE sets ADD COLUMN labia_type TEXT DEFAULT 'medium';"); } catch (_) {}
try { db.exec("ALTER TABLE sets ADD COLUMN pubic_style TEXT DEFAULT 'smooth';"); } catch (_) {}
try { db.exec("ALTER TABLE sets ADD COLUMN scene_setting TEXT DEFAULT 'Studio Draped';"); } catch (_) {}
try { db.exec("ALTER TABLE sets ADD COLUMN breast_type TEXT DEFAULT 'Natural';"); } catch (_) {}

function recreateDatabase() {
  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec('DROP TABLE IF EXISTS media_items;');
  db.exec('DROP TABLE IF EXISTS set_models;');
  db.exec('DROP TABLE IF EXISTS sets;');
  db.exec('DROP TABLE IF EXISTS models;');
  db.exec('PRAGMA foreign_keys = ON;');
  initTables();
}

module.exports = { db, initTables, recreateDatabase };
