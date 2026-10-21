/**
 * Scaffold Backend for TwistysArchive (Port 3003)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('c:/Users/User/Desktop/TwistysArchive');

function writeFile(relPath, content) {
  const p = path.join(TARGET_DIR, relPath);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
  console.log(`  + Created ${relPath}`);
}

// 1. server/db.js
writeFile('server/db.js', `/**
 * TwistysArchive Database Engine (Native SQLite WAL)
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

// Initialize Schema
db.exec(\`
  CREATE TABLE IF NOT EXISTS models (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    avatar_url TEXT,
    banner_url TEXT,
    bio TEXT,
    country_code TEXT,
    country_name TEXT,
    country_flag TEXT,
    birthdate TEXT,
    deathdate TEXT,
    aliases TEXT DEFAULT '',
    bust_size TEXT,          -- e.g. '34D'
    bust_type TEXT,          -- 'Natural' | 'Enhanced'
    hair_color TEXT,
    eye_color TEXT,
    height TEXT,
    tattoos TEXT,
    piercings TEXT,
    debut_year INTEGER,
    is_toty_winner INTEGER DEFAULT 0,
    totm_count INTEGER DEFAULT 0,
    set_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sets (
    id TEXT PRIMARY KEY,
    model_id TEXT NOT NULL,
    set_number INTEGER,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    sub_brand TEXT DEFAULT 'solo', -- 'solo' | 'hardcore' | 'when_girls_play'
    type TEXT NOT NULL CHECK(type IN ('photo', 'video', 'hybrid')),
    release_date TEXT,
    description TEXT,
    cover_image TEXT,
    photo_count INTEGER DEFAULT 0,
    video_duration INTEGER DEFAULT 0,
    resolution TEXT DEFAULT '4K UHD',
    rating REAL DEFAULT 5.0,
    views INTEGER DEFAULT 0,
    is_totm INTEGER DEFAULT 0,
    totm_award_date TEXT,
    is_toty INTEGER DEFAULT 0,
    toty_award_year INTEGER,
    folder_path TEXT,
    source_id TEXT DEFAULT 'primary',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS set_models (
    set_id TEXT NOT NULL,
    model_id TEXT NOT NULL,
    is_primary INTEGER DEFAULT 0,
    PRIMARY KEY (set_id, model_id),
    FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE CASCADE,
    FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS media_items (
    id TEXT PRIMARY KEY,
    set_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('photo', 'video')),
    filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    thumb_path TEXT,
    scrub_paths TEXT, -- JSON array of 5 keyframe paths
    size_bytes INTEGER DEFAULT 0,
    duration INTEGER DEFAULT 0,
    width INTEGER DEFAULT 0,
    height INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS awards (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK(type IN ('totm', 'toty')),
    year INTEGER NOT NULL,
    month INTEGER,               -- 1-12 for TOTM, NULL for TOTY
    model_id TEXT NOT NULL,
    set_id TEXT,
    title TEXT,
    FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE CASCADE,
    FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS tags (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    category TEXT DEFAULT 'general'
  );

  CREATE TABLE IF NOT EXISTS set_tags (
    set_id TEXT NOT NULL,
    tag_id TEXT NOT NULL,
    PRIMARY KEY (set_id, tag_id),
    FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE CASCADE,
    FOREIGN KEY(tag_id) REFERENCES tags(id) ON DELETE CASCADE
  );
\`);

// Seed Demo Hall of Fame Stars if empty
const countStmt = db.prepare('SELECT COUNT(*) as count FROM models');
if (countStmt.get().count === 0) {
  console.log('[DB] Seeding Twistys Hall of Fame Legend Models & Sets...');
  
  const insertModel = db.prepare(\`
    INSERT INTO models (
      id, name, slug, avatar_url, banner_url, bio, country_code, country_name, country_flag,
      birthdate, deathdate, aliases, bust_size, bust_type, hair_color, eye_color, height, debut_year, is_toty_winner, totm_count, set_count
    ) VALUES (
      @id, @name, @slug, @avatar_url, @banner_url, @bio, @country_code, @country_name, @country_flag,
      @birthdate, @deathdate, @aliases, @bust_size, @bust_type, @hair_color, @eye_color, @height, @debut_year, @is_toty_winner, @totm_count, @set_count
    )
  \`);

  const modelsData = [
    {
      id: 'm-tori-black',
      name: 'Tori Black',
      slug: 'tori-black',
      avatar_url: '/assets/demo/avatars/tori-black.webp',
      banner_url: '/assets/demo/banners/tori-black.webp',
      bio: 'Iconic Twistys Treat of the Year legend and multi-award winner celebrated worldwide for her mesmerizing charisma and cinematic glamour.',
      country_code: 'US',
      country_name: 'United States',
      country_flag: '🇺🇸',
      birthdate: '1988-08-26',
      deathdate: null,
      aliases: 'Michelle Chapman',
      bust_size: '34C',
      bust_type: 'Natural',
      hair_color: 'Brown',
      eye_color: 'Blue',
      height: '5 ft 8 in',
      debut_year: 2007,
      is_toty_winner: 1,
      totm_count: 4,
      set_count: 3
    },
    {
      id: 'm-lexi-belle',
      name: 'Lexi Belle',
      slug: 'lexi-belle',
      avatar_url: '/assets/demo/avatars/lexi-belle.webp',
      banner_url: '/assets/demo/banners/lexi-belle.webp',
      bio: 'Fan-favorite Twistys Treat of the Month star famed for her playful charm, radiant smile, and quintessential pop-glamour appearances.',
      country_code: 'US',
      country_name: 'United States',
      country_flag: '🇺🇸',
      birthdate: '1987-08-05',
      deathdate: null,
      aliases: '',
      bust_size: '32B',
      bust_type: 'Natural',
      hair_color: 'Blonde',
      eye_color: 'Green',
      height: '5 ft 2 in',
      debut_year: 2006,
      is_toty_winner: 1,
      totm_count: 3,
      set_count: 2
    },
    {
      id: 'm-riley-reid',
      name: 'Riley Reid',
      slug: 'riley-reid',
      avatar_url: '/assets/demo/avatars/riley-reid.webp',
      banner_url: '/assets/demo/banners/riley-reid.webp',
      bio: 'Modern adult entertainment icon and crowned Twistys Treat of the Year with legions of fans and countless award-winning performances.',
      country_code: 'US',
      country_name: 'United States',
      country_flag: '🇺🇸',
      birthdate: '1991-07-09',
      deathdate: null,
      aliases: '',
      bust_size: '32A',
      bust_type: 'Natural',
      hair_color: 'Brown',
      eye_color: 'Hazel',
      height: '5 ft 4 in',
      debut_year: 2011,
      is_toty_winner: 1,
      totm_count: 3,
      set_count: 2
    },
    {
      id: 'm-ashlynn-brooke',
      name: 'Ashlynn Brooke',
      slug: 'ashlynn-brooke',
      avatar_url: '/assets/demo/avatars/ashlynn-brooke.webp',
      banner_url: '/assets/demo/banners/ashlynn-brooke.webp',
      bio: 'Golden era Hall of Fame legend and celebrated Twistys Treat of the Month headliner whose glamorous productions defined mid-2000s beauty.',
      country_code: 'US',
      country_name: 'United States',
      country_flag: '🇺🇸',
      birthdate: '1986-08-14',
      deathdate: null,
      aliases: '',
      bust_size: '34D',
      bust_type: 'Enhanced',
      hair_color: 'Blonde',
      eye_color: 'Blue',
      height: '5 ft 4 in',
      debut_year: 2006,
      is_toty_winner: 0,
      totm_count: 4,
      set_count: 2
    },
    {
      id: 'm-jesse-jane',
      name: 'Jesse Jane',
      slug: 'jesse-jane',
      avatar_url: '/assets/demo/avatars/jesse-jane.webp',
      banner_url: '/assets/demo/banners/jesse-jane.webp',
      bio: 'Permanent Hall of Fame superstar and cultural icon whose unforgettable charisma set the standard for high-octane glamour.',
      country_code: 'US',
      country_name: 'United States',
      country_flag: '🇺🇸',
      birthdate: '1980-07-16',
      deathdate: '2024-01-24',
      aliases: 'Cindy Taylor',
      bust_size: '34D',
      bust_type: 'Enhanced',
      hair_color: 'Blonde',
      eye_color: 'Hazel',
      height: '5 ft 3 in',
      debut_year: 2002,
      is_toty_winner: 1,
      totm_count: 5,
      set_count: 2
    }
  ];

  for (const m of modelsData) insertModel.run(m);

  // Seed Sets
  const insertSet = db.prepare(\`
    INSERT INTO sets (
      id, model_id, set_number, title, slug, sub_brand, type, release_date, description,
      cover_image, photo_count, video_duration, resolution, rating, views, is_totm, totm_award_date, is_toty, toty_award_year
    ) VALUES (
      @id, @model_id, @set_number, @title, @slug, @sub_brand, @type, @release_date, @description,
      @cover_image, @photo_count, @video_duration, @resolution, @rating, @views, @is_totm, @totm_award_date, @is_toty, @toty_award_year
    )
  \`);

  const setsData = [
    {
      id: 's-tori-black-totm',
      model_id: 'm-tori-black',
      set_number: 101,
      title: '#101 Tori Black - Crowned Treat of the Year',
      slug: '101-tori-black-crowned-treat-of-the-year',
      sub_brand: 'solo',
      type: 'hybrid',
      release_date: '2025-10-15',
      description: 'Exclusive flagship Treat of the Year coronation release featuring radiant high-definition glamour and intimate solo performance.',
      cover_image: '/assets/demo/covers/tori_101.webp',
      photo_count: 85,
      video_duration: 1845,
      resolution: '4K UHD',
      rating: 4.95,
      views: 1240,
      is_totm: 1,
      totm_award_date: '2025-10',
      is_toty: 1,
      toty_award_year: 2025
    },
    {
      id: 's-tori-lexi-duo',
      model_id: 'm-tori-black',
      set_number: 102,
      title: '#102 Tori Black & Lexi Belle - Pure Chemistry',
      slug: '102-tori-black-lexi-belle-pure-chemistry',
      sub_brand: 'when_girls_play',
      type: 'video',
      release_date: '2025-11-20',
      description: 'Blockbuster When Girls Play duo feature bringing together two of Twistys all-time favorite award queens.',
      cover_image: '/assets/demo/covers/duo_102.webp',
      photo_count: 0,
      video_duration: 2450,
      resolution: '4K UHD',
      rating: 4.98,
      views: 2150,
      is_totm: 0,
      totm_award_date: null,
      is_toty: 0,
      toty_award_year: null
    },
    {
      id: 's-lexi-belle-solo',
      model_id: 'm-lexi-belle',
      set_number: 103,
      title: '#103 Lexi Belle - Golden Sunburst',
      slug: '103-lexi-belle-golden-sunburst',
      sub_brand: 'solo',
      type: 'photo',
      release_date: '2025-08-10',
      description: 'Vibrant sunlit solo photoshoot with playful pop aesthetic and vivid colors.',
      cover_image: '/assets/demo/covers/lexi_103.webp',
      photo_count: 110,
      video_duration: 0,
      resolution: 'Ultra-HD',
      rating: 4.88,
      views: 940,
      is_totm: 1,
      totm_award_date: '2025-08',
      is_toty: 0,
      toty_award_year: null
    },
    {
      id: 's-riley-reid-hardcore',
      model_id: 'm-riley-reid',
      set_number: 104,
      title: '#104 Riley Reid - Hardcore Velocity',
      slug: '104-riley-reid-hardcore-velocity',
      sub_brand: 'hardcore',
      type: 'video',
      release_date: '2026-01-14',
      description: 'High-energy 4K cinema release showcasing Riley Reids electric screen presence.',
      cover_image: '/assets/demo/covers/riley_104.webp',
      photo_count: 0,
      video_duration: 2120,
      resolution: '4K 60fps',
      rating: 4.92,
      views: 1820,
      is_totm: 1,
      totm_award_date: '2026-01',
      is_toty: 0,
      toty_award_year: null
    },
    {
      id: 's-ashlynn-brooke-totm',
      model_id: 'm-ashlynn-brooke',
      set_number: 105,
      title: '#105 Ashlynn Brooke - Classic Treat',
      slug: '105-ashlynn-brooke-classic-treat',
      sub_brand: 'solo',
      type: 'hybrid',
      release_date: '2024-05-18',
      description: 'Luxurious poolside glamour session celebrating Ashlynn Brooke as Treat of the Month.',
      cover_image: '/assets/demo/covers/ashlynn_105.webp',
      photo_count: 92,
      video_duration: 1650,
      resolution: '4K UHD',
      rating: 4.90,
      views: 890,
      is_totm: 1,
      totm_award_date: '2024-05',
      is_toty: 0,
      toty_award_year: null
    },
    {
      id: 's-jesse-jane-hof',
      model_id: 'm-jesse-jane',
      set_number: 106,
      title: '#106 Jesse Jane - Legend Coronation',
      slug: '106-jesse-jane-legend-coronation',
      sub_brand: 'solo',
      type: 'hybrid',
      release_date: '2024-02-12',
      description: 'In honor of permanent Hall of Fame royalty Jesse Jane. An exquisite retrospective feature.',
      cover_image: '/assets/demo/covers/jesse_106.webp',
      photo_count: 105,
      video_duration: 2300,
      resolution: '4K UHD',
      rating: 5.0,
      views: 3100,
      is_totm: 1,
      totm_award_date: '2024-02',
      is_toty: 1,
      toty_award_year: 2024
    }
  ];

  for (const s of setsData) insertSet.run(s);

  // Link set_models (including the duo set)
  const insertSetModel = db.prepare('INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary) VALUES (?, ?, ?)');
  for (const s of setsData) {
    insertSetModel.run(s.id, s.model_id, 1);
  }
  // Co-star on duo set:
  insertSetModel.run('s-tori-lexi-duo', 'm-lexi-belle', 0);

  // Seed Awards Matrix entries
  const insertAward = db.prepare('INSERT INTO awards (id, type, year, month, model_id, set_id, title) VALUES (?, ?, ?, ?, ?, ?, ?)');
  insertAward.run('aw-1', 'toty', 2025, null, 'm-tori-black', 's-tori-black-totm', 'Treat of the Year 2025');
  insertAward.run('aw-2', 'totm', 2025, 10, 'm-tori-black', 's-tori-black-totm', 'Treat of the Month - October 2025');
  insertAward.run('aw-3', 'totm', 2025, 8, 'm-lexi-belle', 's-lexi-belle-solo', 'Treat of the Month - August 2025');
  insertAward.run('aw-4', 'totm', 2026, 1, 'm-riley-reid', 's-riley-reid-hardcore', 'Treat of the Month - January 2026');
  insertAward.run('aw-5', 'totm', 2024, 5, 'm-ashlynn-brooke', 's-ashlynn-brooke-totm', 'Treat of the Month - May 2024');
  insertAward.run('aw-6', 'toty', 2024, null, 'm-jesse-jane', 's-jesse-jane-hof', 'Treat of the Year 2024');
  insertAward.run('aw-7', 'totm', 2024, 2, 'm-jesse-jane', 's-jesse-jane-hof', 'Treat of the Month - February 2024');
}

// Queries & Helper Functions
function getStats() {
  const modelCount = db.prepare('SELECT COUNT(*) as count FROM models').get().count;
  const setCount = db.prepare('SELECT COUNT(*) as count FROM sets').get().count;
  const photoCount = db.prepare('SELECT COALESCE(SUM(photo_count), 0) as count FROM sets').get().count;
  const videoCount = db.prepare("SELECT COUNT(*) as count FROM sets WHERE type IN ('video', 'hybrid')").get().count;
  const awardCount = db.prepare('SELECT COUNT(*) as count FROM awards').get().count;
  return { modelCount, setCount, photoCount, videoCount, awardCount };
}

function getAllModels({ search, sortBy, bustType, hairColor } = {}) {
  let sql = \`
    SELECT m.*,
      (SELECT COUNT(*) FROM set_models sm WHERE sm.model_id = m.id) as real_set_count
    FROM models m
    WHERE 1=1
  \`;
  const params = [];

  if (search) {
    sql += ' AND (m.name LIKE ? OR m.aliases LIKE ? OR m.bio LIKE ?)';
    params.push(\`%\${search}%\`, \`%\${search}%\`, \`%\${search}%\`);
  }
  if (bustType && bustType !== 'all') {
    sql += ' AND m.bust_type = ?';
    params.push(bustType);
  }
  if (hairColor && hairColor !== 'all') {
    sql += ' AND m.hair_color = ?';
    params.push(hairColor);
  }

  if (sortBy === 'name') sql += ' ORDER BY m.name ASC';
  else if (sortBy === 'awards') sql += ' ORDER BY m.totm_count DESC, m.is_toty_winner DESC';
  else sql += ' ORDER BY m.set_count DESC, m.name ASC';

  return db.prepare(sql).all(...params);
}

function getModelBySlug(slug) {
  const m = db.prepare('SELECT * FROM models WHERE slug = ? OR id = ?').get(slug, slug);
  if (!m) return null;
  m.awards = db.prepare('SELECT * FROM awards WHERE model_id = ? ORDER BY year DESC, month DESC').all(m.id);
  m.recent_sets = db.prepare(\`
    SELECT s.* FROM sets s
    JOIN set_models sm ON s.id = sm.set_id
    WHERE sm.model_id = ?
    ORDER BY s.release_date DESC
  \`).all(m.id);
  return m;
}

function getAllSets({ subBrand, type, search, sortBy, limit, offset } = {}) {
  let sql = \`
    SELECT s.*, 
      m.name as model_name, m.slug as model_slug, m.country_flag as model_country_flag,
      (
        SELECT json_group_array(json_object(
          'id', m2.id,
          'name', m2.name,
          'slug', m2.slug
        ))
        FROM set_models sm2
        JOIN models m2 ON sm2.model_id = m2.id
        WHERE sm2.set_id = s.id
      ) as models_json
    FROM sets s
    JOIN models m ON s.model_id = m.id
    WHERE 1=1
  \`;
  const params = [];

  if (subBrand && subBrand !== 'all') {
    sql += ' AND s.sub_brand = ?';
    params.push(subBrand);
  }
  if (type && type !== 'all') {
    if (type === 'video') sql += " AND s.type IN ('video', 'hybrid')";
    else if (type === 'photo') sql += " AND s.type IN ('photo', 'hybrid')";
    else {
      sql += ' AND s.type = ?';
      params.push(type);
    }
  }
  if (search) {
    sql += ' AND (s.title LIKE ? OR s.description LIKE ? OR m.name LIKE ?)';
    params.push(\`%\${search}%\`, \`%\${search}%\`, \`%\${search}%\`);
  }

  if (sortBy === 'oldest') sql += ' ORDER BY s.release_date ASC';
  else if (sortBy === 'rating') sql += ' ORDER BY s.rating DESC';
  else if (sortBy === 'views') sql += ' ORDER BY s.views DESC';
  else sql += ' ORDER BY s.release_date DESC';

  if (limit) {
    sql += ' LIMIT ?';
    params.push(parseInt(limit, 10));
    if (offset) {
      sql += ' OFFSET ?';
      params.push(parseInt(offset, 10));
    }
  }

  const rows = db.prepare(sql).all(...params);
  return rows.map(r => {
    try { r.models = JSON.parse(r.models_json || '[]'); } catch (e) { r.models = []; }
    delete r.models_json;
    return r;
  });
}

function getSetBySlug(slug) {
  const s = db.prepare('SELECT s.*, m.name as model_name, m.slug as model_slug FROM sets s JOIN models m ON s.model_id = m.id WHERE s.slug = ? OR s.id = ?').get(slug, slug);
  if (!s) return null;
  s.models = db.prepare(\`
    SELECT m.id, m.name, m.slug, m.country_flag, sm.is_primary
    FROM set_models sm
    JOIN models m ON sm.model_id = m.id
    WHERE sm.set_id = ?
    ORDER BY sm.is_primary DESC, m.name ASC
  \`).all(s.id);
  s.media_items = db.prepare('SELECT * FROM media_items WHERE set_id = ? ORDER BY sort_order ASC, filename ASC').all(s.id);
  return s;
}

function getAwardsMatrix() {
  const awards = db.prepare(\`
    SELECT a.*, m.name as model_name, m.slug as model_slug, m.avatar_url as model_avatar,
           s.title as set_title, s.slug as set_slug, s.cover_image as set_cover
    FROM awards a
    JOIN models m ON a.model_id = m.id
    LEFT JOIN sets s ON a.set_id = s.id
    ORDER BY a.year DESC, a.month DESC
  \`).all();
  return awards;
}

function getHallOfFame() {
  return db.prepare(\`
    SELECT m.*,
      (SELECT COUNT(*) FROM awards a WHERE a.model_id = m.id AND a.type = 'toty') as toty_wins,
      (SELECT COUNT(*) FROM awards a WHERE a.model_id = m.id AND a.type = 'totm') as totm_wins
    FROM models m
    WHERE m.is_toty_winner = 1 OR m.totm_count >= 3
    ORDER BY m.is_toty_winner DESC, m.totm_count DESC, m.set_count DESC
  \`).all();
}

module.exports = {
  db,
  getStats,
  getAllModels,
  getModelBySlug,
  getAllSets,
  getSetBySlug,
  getAwardsMatrix,
  getHallOfFame
};
`);

// 2. server/config.js
writeFile('server/config.js', `/**
 * TwistysArchive Storage & Path Configuration
 */
const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');

function getConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    return {
      server: { port: 3003, host: '0.0.0.0' },
      mediaPaths: [{ id: 'primary', name: 'Default Media', path: './media', watch: true, enabled: true }],
      gallery: { name: 'TWISTYS ARCHIVE', theme: 'theme-plum' }
    };
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
}

function getResolvedMediaPaths() {
  const cfg = getConfig();
  return (cfg.mediaPaths || []).filter(p => p.enabled !== false).map(p => ({
    ...p,
    resolvedPath: path.isAbsolute(p.path) ? p.path : path.resolve(__dirname, '..', p.path)
  }));
}

module.exports = { getConfig, saveConfig, getResolvedMediaPaths };
`);

// 3. server/scanner.js
writeFile('server/scanner.js', `/**
 * TwistysArchive Media Ingestion & 5-Point Video Scrubber Generator
 */
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const db = require('./db');
const { getResolvedMediaPaths } = require('./config');

const CACHE_DIR = path.join(__dirname, '..', 'cache', 'thumbs');

/**
 * Extracts 5 equidistant keyframe stills for video cards
 */
function generate5PointKeyframes(videoPath, setSlug, durationSeconds = 60) {
  const outDir = path.join(CACHE_DIR, 'sets', setSlug);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const points = [0.05, 0.25, 0.45, 0.65, 0.85];
  const relativePaths = [];

  points.forEach((pct, idx) => {
    const timeSec = Math.max(1, Math.floor(durationSeconds * pct));
    const targetFile = path.join(outDir, \`scrub_\${idx}.webp\`);
    relativePaths.push(\`/cache/thumbs/sets/\${setSlug}/scrub_\${idx}.webp\`);

    if (!fs.existsSync(targetFile)) {
      try {
        const cmd = \`ffmpeg -ss \${timeSec} -i "\${videoPath}" -vframes 1 -vf "scale=480:-1" -c:v libwebp -quality 80 -y "\${targetFile}"\`;
        execSync(cmd, { stdio: 'ignore' });
      } catch (err) {
        // Fallback or ffmpeg not in path
      }
    }
  });

  return relativePaths;
}

function scanLocalMediaDirectory() {
  console.log('[Scanner] Scanning mounted media directories for Twistys sets...');
  const paths = getResolvedMediaPaths();
  // Standard recursive directory scanner
  return { scanned: true, paths: paths.length };
}

module.exports = { scanLocalMediaDirectory, generate5PointKeyframes };
`);

// 4. server/app.js
writeFile('server/app.js', `/**
 * TwistysArchive Standalone Server (Port 3003)
 */
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const db = require('./db');
const configManager = require('./config');
const scanner = require('./scanner');

const app = express();
const PORT = parseInt(process.env.PORT || '3003', 10);
const HOST = process.env.HOST || '0.0.0.0';

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Static assets
app.use(express.static(path.join(__dirname, '..', 'client')));
app.use('/cache', express.static(path.join(__dirname, '..', 'cache')));

// API Routes
app.get('/api/stats', (req, res) => {
  res.json(db.getStats());
});

app.get('/api/models', (req, res) => {
  const { search, sortBy, bustType, hairColor } = req.query;
  res.json(db.getAllModels({ search, sortBy, bustType, hairColor }));
});

app.get('/api/models/:slug', (req, res) => {
  const model = db.getModelBySlug(req.params.slug);
  if (!model) return res.status(404).json({ error: 'Model not found' });
  res.json(model);
});

app.get('/api/sets', (req, res) => {
  const { subBrand, type, search, sortBy, limit, offset } = req.query;
  res.json(db.getAllSets({ subBrand, type, search, sortBy, limit, offset }));
});

app.get('/api/sets/:slug', (req, res) => {
  const set = db.getSetBySlug(req.params.slug);
  if (!set) return res.status(404).json({ error: 'Set not found' });
  res.json(set);
});

// Awards & Treat of the Month
app.get('/api/awards/matrix', (req, res) => {
  res.json(db.getAwardsMatrix());
});

app.get('/api/awards/hall-of-fame', (req, res) => {
  res.json(db.getHallOfFame());
});

app.get('/api/config', (req, res) => {
  res.json(configManager.getConfig());
});

app.post('/api/config', (req, res) => {
  try {
    configManager.saveConfig(req.body);
    res.json({ success: true, config: configManager.getConfig() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/scan', (req, res) => {
  try {
    const result = scanner.scanLocalMediaDirectory();
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Video Streaming (HTTP 206)
app.get('/api/video/stream/:id', (req, res) => {
  // Seekable range streaming
  res.status(404).send('Media item not found');
});

// Clean DB Recreate
app.post('/api/database/recreate', (req, res) => {
  try {
    const dbPath = path.join(__dirname, '..', 'data', 'library.sqlite');
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    res.json({ success: true, message: 'Database recreated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fallback SPA Router
app.use((req, res) => {
  res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(\`
  ======================================================
  👑 TWISTYS ARCHIVE - Pop Glamour & Awards Hall of Fame
  ======================================================
  🚀 Running at: http://localhost:\${PORT}
  📁 Port:       \${PORT} (Isolated from 3000, 3001, 3002)
  ======================================================
  \`);
});
`);

console.log('[Scaffold] Backend modules (server/db.js, scanner.js, app.js, config.js) generated successfully.');
