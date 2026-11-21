/**
 * TwistysArchive Database Engine (Native SQLite WAL)
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')));
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'library.sqlite');
const db = new DatabaseSync(DB_PATH);

let twistysProvider = null;
try {
  twistysProvider = require('./providers/twistys');
} catch (e) {
  console.warn('[DB] twistysProvider load warning:', e.message);
}

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Initialize Schema
db.exec(`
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
`);

// Safe migrations for multi-studio metadata
try { db.exec("ALTER TABLE sets ADD COLUMN shoot_date TEXT"); } catch (e) {}
try { db.exec("ALTER TABLE sets ADD COLUMN shoot_location TEXT"); } catch (e) {}
try { db.exec("ALTER TABLE sets ADD COLUMN studio TEXT DEFAULT 'Twistys'"); } catch (e) {}
try { db.exec("ALTER TABLE sets ADD COLUMN metadata_source TEXT DEFAULT 'local'"); } catch (e) {}
try { db.exec("ALTER TABLE sets ADD COLUMN is_missing INTEGER DEFAULT 0"); } catch (e) {}
try { db.exec("ALTER TABLE models ADD COLUMN status TEXT DEFAULT 'Active'"); } catch (e) {}


// Seed Demo Hall of Fame Stars if empty
const countStmt = db.prepare('SELECT COUNT(*) as count FROM models');
if (countStmt.get().count === 0) {
  console.log('[DB] Seeding Twistys Hall of Fame Legend Models & Sets...');
  
  const insertModel = db.prepare(`
    INSERT INTO models (
      id, name, slug, avatar_url, banner_url, bio, country_code, country_name, country_flag,
      birthdate, deathdate, aliases, bust_size, bust_type, hair_color, eye_color, height, debut_year, is_toty_winner, totm_count, set_count
    ) VALUES (
      @id, @name, @slug, @avatar_url, @banner_url, @bio, @country_code, @country_name, @country_flag,
      @birthdate, @deathdate, @aliases, @bust_size, @bust_type, @hair_color, @eye_color, @height, @debut_year, @is_toty_winner, @totm_count, @set_count
    )
  `);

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
  const insertSet = db.prepare(`
    INSERT INTO sets (
      id, model_id, set_number, title, slug, sub_brand, type, release_date, description,
      cover_image, photo_count, video_duration, resolution, rating, views, is_totm, totm_award_date, is_toty, toty_award_year
    ) VALUES (
      @id, @model_id, @set_number, @title, @slug, @sub_brand, @type, @release_date, @description,
      @cover_image, @photo_count, @video_duration, @resolution, @rating, @views, @is_totm, @totm_award_date, @is_toty, @toty_award_year
    )
  `);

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

// Ensure model status values are populated for Active, Retired, and New filtering
try {
  db.exec("UPDATE models SET status = 'Retired' WHERE id IN ('m-ashlynn-brooke', 'm-jesse-jane') OR deathdate IS NOT NULL");
  db.exec("UPDATE models SET status = 'New' WHERE id = 'm-riley-reid' OR debut_year >= 2023");
  db.exec("UPDATE models SET status = 'Active' WHERE status IS NULL");
} catch (e) {}

// Populate folder_path for indexed releases and seed missing gap analysis releases
try {
  db.exec("UPDATE sets SET folder_path = 'twistys/demo/' || slug WHERE (folder_path IS NULL OR folder_path = '') AND (is_missing = 0 OR is_missing IS NULL)");
  const checkMissing = db.prepare('SELECT COUNT(*) as count FROM sets WHERE is_missing = 1').get().count;
  if (checkMissing === 0) {
    db.prepare(`
      INSERT OR IGNORE INTO sets (
        id, model_id, set_number, title, slug, sub_brand, type, release_date, description,
        cover_image, photo_count, video_duration, resolution, rating, views, is_totm, is_missing, folder_path
      ) VALUES (
        's-tori-black-gap-107', 'm-tori-black', 107, '#107 Tori Black - Velvet Horizon (Un-indexed)', '107-tori-black-velvet-horizon',
        'solo', 'photo', '2026-02-14', 'Official Twistys catalog release not yet found in local storage.',
        '/assets/demo/covers/placeholder.svg?title=Tori+Black+Velvet+Horizon', 80, 0, '4K UHD', 4.90, 0, 0, 1, NULL
      )
    `).run();
    db.prepare('INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary) VALUES (?, ?, 1)').run('s-tori-black-gap-107', 'm-tori-black');

    db.prepare(`
      INSERT OR IGNORE INTO sets (
        id, model_id, set_number, title, slug, sub_brand, type, release_date, description,
        cover_image, photo_count, video_duration, resolution, rating, views, is_totm, is_missing, folder_path
      ) VALUES (
        's-lexi-belle-gap-108', 'm-lexi-belle', 108, '#108 Lexi Belle - Midnight Romance (Un-indexed)', '108-lexi-belle-midnight-romance',
        'solo', 'video', '2026-03-01', 'Official Twistys catalog release not yet found in local storage.',
        '/assets/demo/covers/placeholder.svg?title=Lexi+Belle+Midnight+Romance', 0, 1920, '4K UHD', 4.85, 0, 0, 1, NULL
      )
    `).run();
    db.prepare('INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary) VALUES (?, ?, 1)').run('s-lexi-belle-gap-108', 'm-lexi-belle');
  }
} catch (e) {}

// Queries & Helper Functions
function getStats() {
  const realLocalSets = db.prepare("SELECT * FROM sets WHERE (is_missing = 0 OR is_missing IS NULL) AND folder_path IS NOT NULL AND TRIM(folder_path) != '' AND cover_image NOT LIKE '/assets/demo/%'").all();
  const hasRealVault = realLocalSets.length > 0;
  const availableSetCount = hasRealVault ? realLocalSets.length : 0;
  const photoCount = db.prepare('SELECT COALESCE(SUM(photo_count), 0) as count FROM sets').get().count;
  const awardCount = db.prepare('SELECT COUNT(*) as count FROM awards').get().count;

  let catalogCount = 2961;
  let catalogModelsCount = 1026;
  let catalogAwardsCount = 192;

  try {
    if (twistysProvider && typeof twistysProvider.getCatalogSync === 'function') {
      const cat = twistysProvider.getCatalogSync();
      if (Array.isArray(cat) && cat.length > 0) catalogCount = cat.length;
    }
    if (twistysProvider && typeof twistysProvider.getUnifiedModelsSync === 'function') {
      const ms = twistysProvider.getUnifiedModelsSync();
      if (Array.isArray(ms) && ms.length > 0) catalogModelsCount = ms.length;
    }
    if (twistysProvider && typeof twistysProvider.getAwardsMatrixSync === 'function') {
      const aws = twistysProvider.getAwardsMatrixSync();
      if (Array.isArray(aws) && aws.length > 0) catalogAwardsCount = aws.length;
    }
  } catch (_) {}

  const officialCatalogTotal = availableSetCount + catalogCount;
  const missingSetCount = catalogCount;

  if (!hasRealVault) {
    return {
      modelCount: catalogModelsCount,
      setCount: catalogCount,
      vaultSetCount: 0,
      availableSetCount: 0,
      missingSetCount: catalogCount,
      photoCount: 148000,
      videoCount: catalogCount,
      photoSetCount: catalogCount,
      videoSetCount: catalogCount,
      awardCount: catalogAwardsCount,
      officialCatalogTotal: catalogCount,
      is_catalog_preview: true
    };
  }

  const modelCount = db.prepare('SELECT COUNT(*) as count FROM models').get().count;

  return {
    modelCount: modelCount || catalogModelsCount,
    setCount: officialCatalogTotal,
    vaultSetCount: availableSetCount,
    availableSetCount,
    missingSetCount,
    photoCount: photoCount || 148000,
    videoCount: officialCatalogTotal,
    photoSetCount: officialCatalogTotal,
    videoSetCount: officialCatalogTotal,
    awardCount: awardCount || catalogAwardsCount,
    officialCatalogTotal,
    is_catalog_preview: false
  };
}

function getAllModels({ search, sortBy, bustType, hairColor, status } = {}) {
  const realVaultCount = db.prepare("SELECT COUNT(*) as c FROM sets WHERE (is_missing = 0 OR is_missing IS NULL) AND folder_path IS NOT NULL AND TRIM(folder_path) != '' AND cover_image NOT LIKE '/assets/demo/%'").get().c;
  const localModels = db.prepare("SELECT * FROM models WHERE avatar_url NOT LIKE '/assets/demo/%'").all();

  if (realVaultCount === 0 || localModels.length === 0) {
    if (twistysProvider && typeof twistysProvider.getUnifiedModelsSync === 'function') {
      return twistysProvider.getUnifiedModelsSync({ search, sortBy, bustType, hairColor, status });
    }
  }

  let sql = `
    SELECT m.*,
      (SELECT COUNT(*) FROM set_models sm WHERE sm.model_id = m.id) as real_set_count
    FROM models m
    WHERE 1=1
  `;
  const params = [];

  if (search) {
    sql += ' AND (m.name LIKE ? OR m.aliases LIKE ? OR m.bio LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (bustType && bustType !== 'all') {
    sql += ' AND m.bust_type = ?';
    params.push(bustType);
  }
  if (hairColor && hairColor !== 'all') {
    sql += ' AND m.hair_color = ?';
    params.push(hairColor);
  }
  if (status && status !== 'all') {
    sql += " AND LOWER(COALESCE(m.status, 'Active')) = LOWER(?)";
    params.push(status);
  }

  if (sortBy === 'name') sql += ' ORDER BY m.name ASC';
  else if (sortBy === 'awards') sql += ' ORDER BY m.totm_count DESC, m.is_toty_winner DESC';
  else sql += ' ORDER BY m.set_count DESC, m.name ASC';

  return db.prepare(sql).all(...params);
}

function getModelBySlug(slug) {
  const realVaultCount = db.prepare("SELECT COUNT(*) as c FROM sets WHERE (is_missing = 0 OR is_missing IS NULL) AND folder_path IS NOT NULL AND TRIM(folder_path) != '' AND cover_image NOT LIKE '/assets/demo/%'").get().c;

  if (realVaultCount === 0 && twistysProvider && typeof twistysProvider.getModelProfileSync === 'function') {
    const catalogModel = twistysProvider.getModelProfileSync(slug);
    if (catalogModel) return catalogModel;
  }

  const m = db.prepare('SELECT * FROM models WHERE slug = ? OR id = ?').get(slug, slug);
  if (!m) {
    if (twistysProvider && typeof twistysProvider.getModelProfileSync === 'function') {
      return twistysProvider.getModelProfileSync(slug);
    }
    return null;
  }

  m.awards = db.prepare('SELECT * FROM awards WHERE model_id = ? ORDER BY year DESC, month DESC').all(m.id);
  m.recent_sets = db.prepare(`
    SELECT s.* FROM sets s
    JOIN set_models sm ON s.id = sm.set_id
    WHERE sm.model_id = ?
    ORDER BY s.release_date DESC
  `).all(m.id);
  return m;
}

function getAllSets({ subBrand, type, search, sortBy, limit, offset, availability } = {}) {
  let sql = `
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
  `;
  const params = [];

  if (subBrand && subBrand !== 'all') {
    sql += ' AND s.sub_brand = ?';
    params.push(subBrand);
  }
  if (type && type !== 'all') {
    if (type === 'video' || type === 'videos') sql += " AND s.type IN ('video', 'hybrid')";
    else if (type === 'photo' || type === 'photos' || type === 'picture' || type === 'pictures') sql += " AND s.type IN ('photo', 'hybrid')";
    else {
      sql += ' AND s.type = ?';
      params.push(type);
    }
  }
  if (availability && availability !== 'all') {
    if (availability === 'available') {
      sql += " AND (s.is_missing = 0 OR s.is_missing IS NULL) AND s.folder_path IS NOT NULL AND TRIM(s.folder_path) != ''";
    } else if (availability === 'missing') {
      sql += " AND (s.is_missing = 1 OR s.folder_path IS NULL OR TRIM(s.folder_path) = '')";
    }
  }
  if (search) {
    sql += ' AND (s.title LIKE ? OR s.description LIKE ? OR m.name LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  if (sortBy === 'oldest') sql += ' ORDER BY s.release_date ASC';
  else if (sortBy === 'shoot_date') sql += " ORDER BY COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) DESC";
  else if (sortBy === 'shoot_date_asc') sql += " ORDER BY COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) ASC";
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
  const realVaultCount = db.prepare("SELECT COUNT(*) as c FROM sets WHERE (is_missing = 0 OR is_missing IS NULL) AND folder_path IS NOT NULL AND TRIM(folder_path) != '' AND cover_image NOT LIKE '/assets/demo/%'").get().c;

  if (realVaultCount === 0 && twistysProvider && typeof twistysProvider.getCatalogReleaseSync === 'function') {
    const catSet = twistysProvider.getCatalogReleaseSync(slug);
    if (catSet) return catSet;
  }

  const s = db.prepare('SELECT s.*, m.name as model_name, m.slug as model_slug FROM sets s JOIN models m ON s.model_id = m.id WHERE s.slug = ? OR s.id = ?').get(slug, slug);
  if (!s) {
    if (twistysProvider && typeof twistysProvider.getCatalogReleaseSync === 'function') {
      return twistysProvider.getCatalogReleaseSync(slug);
    }
    return null;
  }

  s.models = db.prepare(`
    SELECT m.id, m.name, m.slug, m.country_flag, m.avatar_url,
           m.bust_size, m.bust_type, m.hair_color, m.eye_color, m.height,
           m.debut_year, m.totm_count, m.is_toty_winner, sm.is_primary
    FROM set_models sm
    JOIN models m ON sm.model_id = m.id
    WHERE sm.set_id = ?
    ORDER BY sm.is_primary DESC, m.name ASC
  `).all(s.id);
  s.media_items = db.prepare('SELECT * FROM media_items WHERE set_id = ? ORDER BY sort_order ASC, filename ASC').all(s.id);
  return s;
}

function getAwardsMatrix() {
  const realVaultCount = db.prepare("SELECT COUNT(*) as c FROM sets WHERE (is_missing = 0 OR is_missing IS NULL) AND folder_path IS NOT NULL AND TRIM(folder_path) != '' AND cover_image NOT LIKE '/assets/demo/%'").get().c;
  if (realVaultCount === 0 && twistysProvider && typeof twistysProvider.getAwardsMatrixSync === 'function') {
    return twistysProvider.getAwardsMatrixSync();
  }

  const awards = db.prepare(`
    SELECT a.*, m.name as model_name, m.slug as model_slug, m.avatar_url as model_avatar,
           s.title as set_title, s.slug as set_slug, s.cover_image as set_cover
    FROM awards a
    JOIN models m ON a.model_id = m.id
    LEFT JOIN sets s ON a.set_id = s.id
    ORDER BY a.year DESC, a.month DESC
  `).all();

  if (awards.length === 0 && twistysProvider && typeof twistysProvider.getAwardsMatrixSync === 'function') {
    return twistysProvider.getAwardsMatrixSync();
  }
  return awards;
}

function getHallOfFame() {
  const realVaultCount = db.prepare("SELECT COUNT(*) as c FROM sets WHERE (is_missing = 0 OR is_missing IS NULL) AND folder_path IS NOT NULL AND TRIM(folder_path) != '' AND cover_image NOT LIKE '/assets/demo/%'").get().c;
  if (realVaultCount === 0 && twistysProvider && typeof twistysProvider.getHallOfFameSync === 'function') {
    return twistysProvider.getHallOfFameSync();
  }

  const legends = db.prepare(`
    SELECT m.*,
      (SELECT COUNT(*) FROM awards a WHERE a.model_id = m.id AND a.type = 'toty') as toty_wins,
      (SELECT COUNT(*) FROM awards a WHERE a.model_id = m.id AND a.type = 'totm') as totm_wins
    FROM models m
    WHERE m.is_toty_winner = 1 OR m.totm_count >= 3
    ORDER BY m.is_toty_winner DESC, m.totm_count DESC, m.set_count DESC
  `).all();

  if (legends.length === 0 && twistysProvider && typeof twistysProvider.getHallOfFameSync === 'function') {
    return twistysProvider.getHallOfFameSync();
  }
  return legends;
}

function getMissingSets({ subBrand, type, search, sortBy, limit, offset, totyOnly, totmOnly, modelSlug } = {}) {
  let catalog = [];
  if (twistysProvider && typeof twistysProvider.fetchReleases === 'function') {
    try {
      // Synchronously read cached catalog if available, or empty
      const cachePath = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'metadata', 'twistys_catalog.json');
      if (fs.existsSync(cachePath)) {
        catalog = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      }
    } catch (_) {}
  }

  const localSets = db.prepare("SELECT id, title, slug, source_id, release_date FROM sets WHERE (is_missing = 0 OR is_missing IS NULL) AND folder_path IS NOT NULL AND TRIM(folder_path) != ''").all();
  
  let gapResult = { missingSets: [], totmGaps: [] };
  if (twistysProvider && typeof twistysProvider.analyzeGaps === 'function') {
    gapResult = twistysProvider.analyzeGaps(localSets, catalog);
  }

  let items = gapResult.missingSets || [];

  if (subBrand && subBrand !== 'all') {
    items = items.filter(s => s.sub_brand === subBrand);
  }
  if (type && type !== 'all') {
    if (type === 'video' || type === 'videos') {
      items = items.filter(s => s.type === 'video' || s.type === 'hybrid');
    } else if (type === 'photo' || type === 'photos' || type === 'picture' || type === 'pictures') {
      items = items.filter(s => s.type === 'photo' || s.type === 'hybrid');
    } else {
      items = items.filter(s => s.type === type);
    }
  }
  if (totyOnly) {
    items = items.filter(s => s.is_toty === 1);
  }
  if (totmOnly) {
    items = items.filter(s => s.is_totm === 1 || s.is_toty === 1);
  }
  if (modelSlug) {
    const cleanSlug = modelSlug.toLowerCase().trim();
    items = items.filter(s => (s.models || []).some(m => m.slug === cleanSlug || (m.name && m.name.toLowerCase().includes(cleanSlug))));
  }
  if (search) {
    const q = search.toLowerCase().trim();
    items = items.filter(s => (s.title && s.title.toLowerCase().includes(q)) ||
                              (s.description && s.description.toLowerCase().includes(q)) ||
                              (s.model_name && s.model_name.toLowerCase().includes(q)));
  }

  if (sortBy === 'oldest') {
    items.sort((a, b) => new Date(a.release_date || 0) - new Date(b.release_date || 0));
  } else if (sortBy === 'shoot_date') {
    items.sort((a, b) => new Date(b.shoot_date || b.release_date || 0) - new Date(a.shoot_date || a.release_date || 0));
  } else if (sortBy === 'shoot_date_asc') {
    items.sort((a, b) => new Date(a.shoot_date || a.release_date || 0) - new Date(b.shoot_date || b.release_date || 0));
  } else if (sortBy === 'rating') {
    items.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  } else if (sortBy === 'views') {
    items.sort((a, b) => (b.views || 0) - (a.views || 0));
  } else {
    items.sort((a, b) => new Date(b.release_date || 0) - new Date(a.release_date || 0));
  }

  const total = items.length;
  const pLimit = limit ? parseInt(limit, 10) : total;
  const pOffset = offset ? parseInt(offset, 10) : 0;
  const pagedItems = items.slice(pOffset, pOffset + pLimit);

  return { total, items: pagedItems };
}

/**
 * Get unified catalog combining local vault sets and missing sets
 */
function getUnifiedSets({ subBrand, type, search, sortBy, limit, offset, availability, modelSlug, totyOnly, totmOnly } = {}) {
  const realVaultCount = db.prepare("SELECT COUNT(*) as c FROM sets WHERE (is_missing = 0 OR is_missing IS NULL) AND folder_path IS NOT NULL AND TRIM(folder_path) != '' AND cover_image NOT LIKE '/assets/demo/%'").get().c;

  if (availability === 'available' && realVaultCount > 0) {
    const vaultSets = getAllSets({ subBrand, type, search, sortBy, availability: 'available' });
    let filtered = vaultSets;
    if (modelSlug) {
      filtered = filtered.filter(s => (s.models || []).some(m => m.slug === modelSlug));
    }
    if (totyOnly) filtered = filtered.filter(s => s.is_toty === 1);
    if (totmOnly) filtered = filtered.filter(s => s.is_totm === 1 || s.is_toty === 1);
    const total = filtered.length;
    const pLimit = limit ? parseInt(limit, 10) : total;
    const pOffset = offset ? parseInt(offset, 10) : 0;
    return { total, items: filtered.slice(pOffset, pOffset + pLimit) };
  }

  if (availability === 'missing' || realVaultCount === 0) {
    return getMissingSets({ subBrand, type, search, sortBy, limit, offset, totyOnly, totmOnly, modelSlug });
  }

  // Unified: combine vault sets and missing sets
  const vaultSets = getAllSets({ subBrand, type, search, availability: 'available' });
  const missingResult = getMissingSets({ subBrand, type, search, totyOnly, totmOnly, modelSlug, limit: 5000 });
  
  let combined = [...vaultSets, ...missingResult.items];

  if (modelSlug) {
    combined = combined.filter(s => (s.models || []).some(m => m.slug === modelSlug));
  }
  if (totyOnly) combined = combined.filter(s => s.is_toty === 1);
  if (totmOnly) combined = combined.filter(s => s.is_totm === 1 || s.is_toty === 1);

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
  } else {
    combined.sort((a, b) => new Date(b.release_date || 0) - new Date(a.release_date || 0));
  }

  const total = combined.length;
  const pLimit = limit ? parseInt(limit, 10) : total;
  const pOffset = offset ? parseInt(offset, 10) : 0;
  return { total, items: combined.slice(pOffset, pOffset + pLimit) };
}

function getPerformerCompletion(modelSlugOrId) {
  const model = getModelBySlug(modelSlugOrId);
  if (!model) return null;

  const realVaultCount = db.prepare("SELECT COUNT(*) as c FROM sets WHERE (is_missing = 0 OR is_missing IS NULL) AND folder_path IS NOT NULL AND TRIM(folder_path) != '' AND cover_image NOT LIKE '/assets/demo/%'").get().c;

  let vaultSets = [];
  if (realVaultCount > 0) {
    vaultSets = db.prepare(`
      SELECT DISTINCT s.* FROM sets s
      LEFT JOIN set_models sm ON s.id = sm.set_id
      LEFT JOIN models m ON sm.model_id = m.id OR s.model_id = m.id
      WHERE (m.slug = ? OR m.id = ? OR s.model_id = ?)
        AND (s.is_missing = 0 OR s.is_missing IS NULL)
        AND s.folder_path IS NOT NULL AND TRIM(s.folder_path) != ''
        AND s.cover_image NOT LIKE '/assets/demo/%'
      ORDER BY s.release_date DESC
    `).all(model.slug, model.id, model.id);
  }

  const missingResult = getMissingSets({ modelSlug: model.slug, limit: 1000 });
  const missingSets = missingResult.items || [];

  const vaultCount = vaultSets.length;
  const missingCount = missingSets.length;
  const totalCount = vaultCount + missingCount;
  const completionPct = totalCount > 0 ? Math.round((vaultCount / totalCount) * 100) : 0;

  return {
    modelId: model.id,
    modelName: model.name,
    modelSlug: model.slug,
    avatarUrl: model.avatar_url,
    countryFlag: model.country_flag,
    vaultCount,
    missingCount,
    totalCount,
    completionPct,
    isTotyWinner: model.is_toty_winner,
    totmCount: model.totm_count,
    awards: model.awards || [],
    vaultSets,
    missingSets
  };
}

/**
 * Award Winner Gap Audit
 */
function getAwardWinnerGaps() {
  const missingResult = getMissingSets({ totmOnly: true, limit: 1000 });
  return missingResult.items || [];
}

/**
 * Sync Official Metadata from Twistys Project1Service
 */
async function syncTwistysOfficialMetadata(options = {}) {
  if (!twistysProvider || typeof twistysProvider.fetchReleases !== 'function') {
    return { success: false, message: 'Twistys provider not available' };
  }

  const maxReleases = options.maxReleases || 3500;
  const catalog = await twistysProvider.fetchReleases({ maxReleases, force: true });
  let updatedCount = 0;

  const updateStmt = db.prepare(`
    UPDATE sets
    SET description = COALESCE(?, description),
        is_totm = CASE WHEN ? = 1 THEN 1 ELSE is_totm END,
        totm_award_date = COALESCE(?, totm_award_date),
        is_toty = CASE WHEN ? = 1 THEN 1 ELSE is_toty END,
        toty_award_year = COALESCE(?, toty_award_year),
        sub_brand = COALESCE(?, sub_brand),
        source_id = COALESCE(?, source_id),
        metadata_source = 'twistys_project1service'
    WHERE id = ?
  `);

  const localSets = db.prepare("SELECT * FROM sets").all();

  for (const local of localSets) {
    const normLocal = twistysProvider.normalizeTitleForMatch(local.title);
    const matched = catalog.find(official => {
      if (official.id === local.source_id) return true;
      const normOfficial = twistysProvider.normalizeTitleForMatch(official.title);
      return normOfficial === normLocal || official.slug === local.slug;
    });

    if (matched) {
      updateStmt.run(
        matched.description || null,
        matched.is_totm || 0,
        matched.totm_award_date || null,
        matched.is_toty || 0,
        matched.toty_award_year || null,
        matched.sub_brand || null,
        matched.id,
        local.id
      );
      updatedCount++;
    }
  }

  return { success: true, catalogSize: catalog.length, updatedCount };
}

module.exports = {
  db,
  getStats,
  getAllModels,
  getModelBySlug,
  getAllSets,
  getSetBySlug,
  getAwardsMatrix,
  getHallOfFame,
  getMissingSets,
  getUnifiedSets,
  getPerformerCompletion,
  getAwardWinnerGaps,
  syncTwistysOfficialMetadata
};


