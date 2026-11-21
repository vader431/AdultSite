/**
 * Girlsway Database Engine (Native SQLite WAL)
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')));
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'library.sqlite');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

// Initialize Schema
db.exec(`
  CREATE TABLE IF NOT EXISTS models (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    bio TEXT,
    avatar_url TEXT,
    banner_url TEXT,
    country TEXT,
    birthdate TEXT,
    deathdate TEXT,
    rating REAL DEFAULT 9.4,
    aliases TEXT,
    measurements TEXT,
    ethnicity TEXT,
    height INTEGER,
    weight INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS series (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    cover_image TEXT,
    episode_count INTEGER DEFAULT 0,
    director TEXT,
    rating REAL DEFAULT 9.5,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sets (
    shoot_date TEXT,
    id TEXT PRIMARY KEY,
    model_id TEXT,
    series_id TEXT,
    episode_number INTEGER,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK(type IN ('photo', 'video', 'hybrid')),
    release_date TEXT,
    description TEXT,
    cover_image TEXT,
    photo_count INTEGER DEFAULT 0,
    video_duration INTEGER DEFAULT 0,
    resolution TEXT DEFAULT '1080p Full HD',
    rating REAL DEFAULT 9.4,
    views INTEGER DEFAULT 0,
    folder_path TEXT,
    source_id TEXT DEFAULT 'primary',
    studio TEXT DEFAULT 'Girlsway',
    director TEXT DEFAULT 'Bree Mills',
    metadata_source TEXT DEFAULT 'local',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE SET NULL,
    FOREIGN KEY(series_id) REFERENCES series(id) ON DELETE SET NULL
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

  CREATE TABLE IF NOT EXISTS pairings (
    id TEXT PRIMARY KEY,
    model_a_id TEXT NOT NULL,
    model_b_id TEXT NOT NULL,
    model_a_name TEXT NOT NULL,
    model_b_name TEXT NOT NULL,
    pair_slug TEXT NOT NULL UNIQUE,
    shared_count INTEGER DEFAULT 0,
    combined_rating REAL DEFAULT 9.5,
    total_duration INTEGER DEFAULT 0,
    latest_set_id TEXT,
    cover_image TEXT,
    FOREIGN KEY(model_a_id) REFERENCES models(id) ON DELETE CASCADE,
    FOREIGN KEY(model_b_id) REFERENCES models(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS media_items (
    id TEXT PRIMARY KEY,
    set_id TEXT NOT NULL,
    type TEXT NOT NULL,
    filename TEXT NOT NULL,
    relative_path TEXT NOT NULL,
    thumb_path TEXT,
    width INTEGER DEFAULT 1920,
    height INTEGER DEFAULT 1080,
    duration INTEGER DEFAULT 0,
    file_size INTEGER DEFAULT 0,
    order_index INTEGER DEFAULT 0,
    title TEXT,
    description TEXT,
    release_date TEXT,
    clip_number INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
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
`);

function titleCase(s) {
  return String(s || '').trim().replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Multi-performer name parsing helper
 */
function parsePerformerNames(rawName) {
  if (!rawName || typeof rawName !== 'string') return [];
  let s = rawName
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\((?:1080p|2160p|4k|720p|\d{2}\.\d{2}\.\d{4})\)/gi, '')
    .replace(/(?:_1080p|_4k|_720p|\.mp4)/gi, '')
    .trim();

  // Strip leading prefixes like date, gw, agm, GIRLSWAY
  s = s.replace(/^[\s\-_]+/, '');
  s = s.replace(/^(?:gw|agm)\.\d{2}\.\d{2}\.\d{2}\./i, '');
  s = s.replace(/^\d{4}[-_.]\d{2}[-_.]\d{2}[-_. ]*/i, '');
  s = s.replace(/^GIRLSWAY\s+/i, '');

  // Strip trailing dates like 05.03.2018
  s = s.replace(/\s+\d{2}\.\d{2}\.\d{4}\s*$/i, '');

  // If there's a title separator ' - ', take the performers portion
  if (s.includes(' - ')) {
    const parts = s.split(' - ').filter(p => p.trim());
    if (parts.length >= 2) {
      const cand = parts.find(p => /,|&|\band\b/i.test(p)) || parts[0];
      s = cand;
    }
  } else if (/^[A-Za-z\s,]+-[A-Za-z\s]+$/.test(s)) {
    const hParts = s.split('-');
    s = hParts[0];
  }

  // Handle dot-separated scene names like abella.danger.and.emma.hix.caught...
  if (s.includes('.and.') || (s.includes('.') && !s.includes(' '))) {
    const dotAnd = s.split(/\.and\./i);
    if (dotAnd.length >= 2) {
      const p1 = dotAnd[0].replace(/\./g, ' ').trim();
      const after = dotAnd[1].split(/\./);
      const p2 = after.slice(0, 2).join(' ');
      return [titleCase(p1), titleCase(p2)];
    }
  }

  // Split on & , and with vs + or _
  const rawParts = s.split(/(?:\s*&\s*|\s*,\s*|\s+\band\b\s+|\s+\bwith\b\s+|\s+\bfeat\.?\b\s*|_)/i);
  const performers = rawParts
    .map(p => titleCase(p.trim().replace(/^_+|_+$/g, '')))
    .filter(p => p.length > 2 && !/^(and|with|4k|1080p|720p|2160p|s\d+|e\d+|vol\d*|part\d*|scene\d*|girls|lesbian)$/i.test(p));

  return performers.length > 0 ? performers : [titleCase(s)];
}

/**
 * Rebuild Chemistry Matrix (Co-Star Pairings)
 */
function rebuildPairingsMatrix() {
  try {
    db.exec('DELETE FROM pairings;');
    const multiSets = db.prepare(`
      SELECT sm1.set_id, sm1.model_id as a_id, m1.name as a_name, sm2.model_id as b_id, m2.name as b_name, s.rating, s.video_duration, s.cover_image
      FROM set_models sm1
      JOIN set_models sm2 ON sm1.set_id = sm2.set_id AND sm1.model_id < sm2.model_id
      JOIN models m1 ON sm1.model_id = m1.id
      JOIN models m2 ON sm2.model_id = m2.id
      JOIN sets s ON sm1.set_id = s.id
    `).all();

    const pairMap = new Map();
    for (const row of multiSets) {
      const slug = `${row.a_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-and-${row.b_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      if (!pairMap.has(slug)) {
        pairMap.set(slug, {
          id: `pair-${slug}`,
          model_a_id: row.a_id,
          model_b_id: row.b_id,
          model_a_name: row.a_name,
          model_b_name: row.b_name,
          pair_slug: slug,
          shared_count: 0,
          ratings: [],
          total_duration: 0,
          latest_set_id: row.set_id,
          cover_image: row.cover_image
        });
      }
      const p = pairMap.get(slug);
      p.shared_count++;
      if (row.rating) p.ratings.push(row.rating);
      p.total_duration += (row.video_duration || 0);
    }

    const insertPair = db.prepare(`
      INSERT INTO pairings (id, model_a_id, model_b_id, model_a_name, model_b_name, pair_slug, shared_count, combined_rating, total_duration, latest_set_id, cover_image)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN TRANSACTION;');
    for (const p of pairMap.values()) {
      const avgRating = p.ratings.length > 0
        ? Number((p.ratings.reduce((a, b) => a + b, 0) / p.ratings.length).toFixed(2))
        : 9.5;
      insertPair.run(p.id, p.model_a_id, p.model_b_id, p.model_a_name, p.model_b_name, p.pair_slug, p.shared_count, avgRating, p.total_duration, p.latest_set_id, p.cover_image);
    }
    db.exec('COMMIT;');
    return pairMap.size;
  } catch (err) {
    console.warn('Pairings matrix notice:', err.message);
    try { db.exec('ROLLBACK;'); } catch (_) {}
    return 0;
  }
}

function seedInitialVaultData() {
  try {
    const count = db.prepare('SELECT COUNT(*) as count FROM sets').get()?.count || 0;
    if (count > 0) return;

    console.log('[DB] Seeding initial cinema vault catalog...');

    const modelsData = [
      { id: 'm-abella-danger', name: 'Abella Danger', slug: 'abella-danger', country: 'United States', rating: 9.8, bio: 'Acclaimed cinema icon celebrated for electric on-screen chemistry and captivating romantic presence.' },
      { id: 'm-emma-hix', name: 'Emma Hix', slug: 'emma-hix', country: 'Canada', rating: 9.7, bio: 'Award-winning performer renowned for deeply emotional and intimate storytelling arcs.' },
      { id: 'm-charlotte-sartre', name: 'Charlotte Sartre', slug: 'charlotte-sartre', country: 'United States', rating: 9.6, bio: 'Gothic romantic muse with expressive cinema nuance and poetic pacing.' },
      { id: 'm-kenna-james', name: 'Kenna James', slug: 'kenna-james', country: 'United States', rating: 9.5, bio: 'Vibrant and versatile starlet of romantic narrative cinema and delicate duos.' },
      { id: 'm-jill-kassidy', name: 'Jill Kassidy', slug: 'jill-kassidy', country: 'United States', rating: 9.6, bio: 'Sophisticated romantic lead with an extensive filmography of award-winning episodic arcs.' },
      { id: 'm-elena-koshka', name: 'Elena Koshka', slug: 'elena-koshka', country: 'Russia', rating: 9.5, bio: 'Charismatic star renowned for European romance narratives and sensual cinema.' },
      { id: 'm-adria-rae', name: 'Adria Rae', slug: 'adria-rae', country: 'United States', rating: 9.4, bio: 'Dynamic performer renowned for tender, emotionally-driven cinematic pairings.' },
      { id: 'm-kristen-scott', name: 'Kristen Scott', slug: 'kristen-scott', country: 'United States', rating: 9.5, bio: 'Beloved romance cinema performer recognized for passionate dialogue and artistic intimacy.' }
    ];

    const seriesData = [
      { id: 'ser-chemistry-an-intimate-story', title: 'Chemistry: An Intimate Story', slug: 'chemistry-an-intimate-story', description: 'Award-winning romance anthology delving into serendipitous encounters, vulnerability, and magnetic attraction.', director: 'Bree Mills', rating: 9.8 },
      { id: 'ser-girls-kissing-girls', title: 'Girls Kissing Girls', slug: 'girls-kissing-girls', description: 'Legendary Sweetheart Video / GirlsWay flagship series exploring tender passion and cinematic grace.', director: 'Bree Mills', rating: 9.6 },
      { id: 'ser-romantic-lesbian-desires', title: 'Romantic Lesbian Desires', slug: 'romantic-lesbian-desires', description: 'Deeply evocative vignettes set across romantic travel destinations and intimate sanctuaries.', director: 'Bree Mills', rating: 9.5 },
      { id: 'ser-women-seeking-women', title: 'Women Seeking Women', slug: 'women-seeking-women', description: 'Acclaimed modern cinema series focused on romantic devotion and authentic romantic journeys.', director: 'Bree Mills', rating: 9.7 }
    ];

    const setsData = [
      {
        id: 'set-caught-in-twilight',
        slug: 'caught-in-twilight',
        title: 'Caught in Twilight',
        series_id: 'ser-chemistry-an-intimate-story',
        episode_number: 1,
        release_date: '2025-02-14',
        resolution: '4K UHD',
        rating: 9.9,
        video_duration: 2160,
        description: 'As twilight falls across the coast, two old confidantes find an unspoken attraction igniting between them. Directed with breathless intimacy by Bree Mills.',
        cover_image: '/cache/thumbs/sets/caught-in-twilight/cover.webp',
        models: ['m-abella-danger', 'm-emma-hix']
      },
      {
        id: 'set-velvet-confessions',
        slug: 'velvet-confessions',
        title: 'Velvet Confessions',
        series_id: 'ser-romantic-lesbian-desires',
        episode_number: 3,
        release_date: '2025-03-01',
        resolution: '4K UHD',
        rating: 9.7,
        video_duration: 1980,
        description: 'In an opulent velvet-draped suite, quiet confessions give way to tender caresses and unforgettable passion.',
        cover_image: '/cache/thumbs/sets/velvet-confessions/cover.webp',
        models: ['m-charlotte-sartre', 'm-kenna-james']
      },
      {
        id: 'set-paris-rendezvous',
        slug: 'paris-rendezvous',
        title: 'Paris Rendezvous',
        series_id: 'ser-women-seeking-women',
        episode_number: 12,
        release_date: '2025-01-20',
        resolution: '1080p Full HD',
        rating: 9.6,
        video_duration: 1840,
        description: 'A serendipitous encounter at a Parisian café blossoms into an afternoon of shared whispers and delicate romance.',
        cover_image: '/cache/thumbs/sets/paris-rendezvous/cover.webp',
        models: ['m-jill-kassidy', 'm-elena-koshka']
      },
      {
        id: 'set-whispers-after-midnight',
        slug: 'whispers-after-midnight',
        title: 'Whispers After Midnight',
        series_id: 'ser-girls-kissing-girls',
        episode_number: 5,
        release_date: '2025-02-28',
        resolution: '4K UHD',
        rating: 9.8,
        video_duration: 2240,
        description: 'Late hours bring quiet revelations and undeniable electric heat under candlelight.',
        cover_image: '/cache/thumbs/sets/whispers-after-midnight/cover.webp',
        models: ['m-adria-rae', 'm-kristen-scott']
      },
      {
        id: 'set-morning-serenade',
        slug: 'morning-serenade',
        title: 'Morning Serenade',
        series_id: 'ser-chemistry-an-intimate-story',
        episode_number: 2,
        release_date: '2025-01-15',
        resolution: '1080p Full HD',
        rating: 9.5,
        video_duration: 1720,
        description: 'Soft morning light, gentle jazz chords, and a leisurely romance that captures hearts.',
        cover_image: '/cache/thumbs/sets/morning-serenade/cover.webp',
        models: ['m-emma-hix', 'm-charlotte-sartre']
      },
      {
        id: 'set-rain-on-the-balcony',
        slug: 'rain-on-the-balcony',
        title: 'Rain on the Balcony',
        series_id: 'ser-romantic-lesbian-desires',
        episode_number: 4,
        release_date: '2025-03-10',
        resolution: '4K UHD',
        rating: 9.7,
        video_duration: 2050,
        description: 'A sudden spring rainstorm traps two lovers inside, leading to unhurried, intoxicating closeness.',
        cover_image: '/cache/thumbs/sets/rain-on-the-balcony/cover.webp',
        models: ['m-abella-danger', 'm-kenna-james']
      },
      {
        id: 'set-summer-solstice-secrets',
        slug: 'summer-solstice-secrets',
        title: 'Summer Solstice Secrets',
        series_id: 'ser-girls-kissing-girls',
        episode_number: 6,
        release_date: '2025-03-18',
        resolution: '4K UHD',
        rating: 9.6,
        video_duration: 1920,
        description: 'Warm breeze, blooming lavender, and a secret romantic connection explored during the longest day of summer.',
        cover_image: '/cache/thumbs/sets/summer-solstice-secrets/cover.webp',
        models: ['m-jill-kassidy', 'm-adria-rae']
      },
      {
        id: 'set-moonlit-reflections',
        slug: 'moonlit-reflections',
        title: 'Moonlit Reflections',
        series_id: 'ser-women-seeking-women',
        episode_number: 14,
        release_date: '2025-02-10',
        resolution: '1080p Full HD',
        rating: 9.5,
        video_duration: 1880,
        description: 'A tranquil villa poolside setting where soft whispers turn into unforgettable cinematic affection.',
        cover_image: '/cache/thumbs/sets/moonlit-reflections/cover.webp',
        models: ['m-elena-koshka', 'm-kristen-scott']
      }
    ];

    db.exec('BEGIN TRANSACTION;');
    const insModel = db.prepare('INSERT OR IGNORE INTO models (id, name, slug, bio, avatar_url, country, rating) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const m of modelsData) {
      insModel.run(m.id, m.name, m.slug, m.bio, `/cache/thumbs/models/${m.slug}.webp`, m.country, m.rating);
    }

    const insSeries = db.prepare('INSERT OR IGNORE INTO series (id, title, slug, description, cover_image, director, rating) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const s of seriesData) {
      insSeries.run(s.id, s.title, s.slug, s.description, `/cache/thumbs/series/${s.slug}.webp`, s.director, s.rating);
    }

    const insSet = db.prepare(`
      INSERT OR IGNORE INTO sets (id, model_id, series_id, episode_number, title, slug, type, release_date, description, cover_image, video_duration, resolution, rating, views, folder_path, source_id, studio, director)
      VALUES (?, ?, ?, ?, ?, ?, 'video', ?, ?, ?, ?, ?, ?, 128, ?, 'primary', 'Girlsway', 'Bree Mills')
    `);
    const insSetModel = db.prepare('INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary, order_index) VALUES (?, ?, ?, ?)');
    const insMedia = db.prepare(`
      INSERT OR IGNORE INTO media_items (id, set_id, type, filename, relative_path, thumb_path, width, height, duration, file_size, order_index, title)
      VALUES (?, ?, 'video', ?, ?, ?, 1920, 1080, ?, 1048576, 1, ?)
    `);

    for (const s of setsData) {
      insSet.run(s.id, s.models[0], s.series_id, s.episode_number, s.title, s.slug, s.release_date, s.description, s.cover_image, s.video_duration, s.resolution, s.rating, null);
      s.models.forEach((mId, idx) => {
        insSetModel.run(s.id, mId, idx === 0 ? 1 : 0, idx);
      });
      insMedia.run(`${s.id}-v1`, s.id, `${s.slug}.mp4`, `/media/${s.slug}.mp4`, s.cover_image, s.video_duration, s.title);
    }

    db.exec('COMMIT;');
    rebuildPairingsMatrix();
    console.log('[DB] Seeding complete! Database initialized with catalog.');
  } catch (seedErr) {
    console.warn('[DB] Seed notice:', seedErr.message);
    try { db.exec('ROLLBACK;'); } catch (_) {}
  }
}

// Seed catalog on initialization if empty
seedInitialVaultData();

module.exports = {
  db,
  parsePerformerNames,
  rebuildPairingsMatrix,
  seedInitialVaultData,

  getAllModels({ search = '', sortBy = 'sets', country = '' } = {}) {
    let orderClause = 'ORDER BY set_count DESC, m.name ASC';
    if (sortBy === 'name') orderClause = 'ORDER BY m.name ASC';
    else if (sortBy === 'rating') orderClause = 'ORDER BY m.rating DESC, set_count DESC';
    else if (sortBy === 'country') orderClause = 'ORDER BY m.country ASC, m.name ASC';

    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(m.name LIKE ? OR m.bio LIKE ? OR m.aliases LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (country && country !== 'all') {
      conditions.push('LOWER(m.country) = LOWER(?)');
      params.push(country);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const query = `
      SELECT m.*,
        COUNT(DISTINCT sm.set_id) as set_count,
        COALESCE(SUM(s.video_duration), 0) as total_video_duration,
        COALESCE(SUM(s.views), 0) as total_views,
        COALESCE(
          m.avatar_url,
          (SELECT s2.cover_image FROM sets s2 JOIN set_models sm2 ON s2.id = sm2.set_id WHERE sm2.model_id = m.id AND s2.cover_image IS NOT NULL ORDER BY s2.release_date DESC LIMIT 1),
          '/assets/default_avatar.webp'
        ) as avatar_url
      FROM models m
      LEFT JOIN set_models sm ON m.id = sm.model_id
      LEFT JOIN sets s ON sm.set_id = s.id
      ${whereClause}
      GROUP BY m.id
      ${orderClause}
    `;
    const models = db.prepare(query).all(...params);

    const getRecentSets = db.prepare(`
      SELECT s.cover_image, s.title, s.slug, s.type, s.video_duration
      FROM sets s
      JOIN set_models sm ON s.id = sm.set_id
      WHERE sm.model_id = ? AND s.cover_image IS NOT NULL
      ORDER BY s.release_date DESC
      LIMIT 4
    `);

    return models.map(m => ({
      ...m,
      recent_sets: getRecentSets.all(m.id)
    }));
  },

  getModelBySlug(slug) {
    const model = db.prepare('SELECT * FROM models WHERE slug = ? OR id = ?').get(slug, slug);
    if (!model) return null;

    const sets = db.prepare(`
      SELECT s.*, ser.title as series_title, ser.slug as series_slug
      FROM sets s
      JOIN set_models sm ON s.id = sm.set_id
      LEFT JOIN series ser ON s.series_id = ser.id
      WHERE sm.model_id = ?
      ORDER BY s.release_date DESC
    `).all(model.id);

    // Attach all co-stars to each set
    if (sets.length > 0) {
      const setIds = sets.map(s => s.id);
      const placeholders = setIds.map(() => '?').join(',');
      const setModelsRows = db.prepare(`
        SELECT sm.set_id, sm.is_primary, m.id, m.name, m.slug, m.avatar_url, m.country, m.rating
        FROM set_models sm
        JOIN models m ON sm.model_id = m.id
        WHERE sm.set_id IN (${placeholders})
        ORDER BY sm.is_primary DESC
      `).all(...setIds);

      const modelsBySet = {};
      for (const row of setModelsRows) {
        if (!modelsBySet[row.set_id]) modelsBySet[row.set_id] = [];
        modelsBySet[row.set_id].push(row);
      }
      for (const s of sets) s.models = modelsBySet[s.id] || [];
    }

    // Frequent Co-Stars
    const frequentCoStars = db.prepare(`
      SELECT m.id, m.name, m.slug, m.avatar_url, m.country, p.shared_count, p.combined_rating, p.pair_slug
      FROM pairings p
      JOIN models m ON (p.model_a_id = m.id OR p.model_b_id = m.id) AND m.id != ?
      WHERE p.model_a_id = ? OR p.model_b_id = ?
      ORDER BY p.shared_count DESC, p.combined_rating DESC
      LIMIT 8
    `).all(model.id, model.id, model.id);

    // Distinct Series Appearances
    const seriesAppearances = db.prepare(`
      SELECT ser.id, ser.title, ser.slug, ser.description, ser.cover_image, ser.director, ser.rating, COUNT(DISTINCT s.id) as episode_count
      FROM series ser
      JOIN sets s ON s.series_id = ser.id
      JOIN set_models sm ON sm.set_id = s.id
      WHERE sm.model_id = ?
      GROUP BY ser.id
      ORDER BY episode_count DESC
    `).all(model.id);

    // Other Starlets in the Vault for quick switching
    const otherModels = db.prepare(`
      SELECT m.id, m.name, m.slug, m.avatar_url, m.country, m.rating,
        COUNT(DISTINCT sm.set_id) as set_count
      FROM models m
      LEFT JOIN set_models sm ON sm.model_id = m.id
      WHERE m.id != ?
      GROUP BY m.id
      ORDER BY set_count DESC, m.rating DESC
      LIMIT 8
    `).all(model.id);

    const totalDurationSec = sets.reduce((sum, s) => sum + (s.video_duration || 0), 0);
    const hrs = Math.floor(totalDurationSec / 3600);
    const mins = Math.floor((totalDurationSec % 3600) / 60);
    const formattedDuration = hrs > 0 ? `${hrs}h ${mins}m` : `${mins} mins`;

    return {
      ...model,
      sets,
      frequentCoStars,
      seriesAppearances,
      otherModels,
      stats: {
        totalSets: sets.length,
        totalDuration: totalDurationSec,
        formattedDuration,
        avgRating: model.rating || 9.5,
        topPairing: frequentCoStars[0] ? frequentCoStars[0].name : null,
        topPairingSlug: frequentCoStars[0] ? frequentCoStars[0].slug : null,
        topPairingScore: frequentCoStars[0] ? frequentCoStars[0].combined_rating : 9.8,
        coStarCount: frequentCoStars.length,
        seriesCount: seriesAppearances.length
      }
    };
  },

  getSets({ limit = 48, offset = 0, search = '', series = '', director = '', sort = 'newest' } = {}) {
    let orderClause = 'ORDER BY s.release_date DESC, s.created_at DESC';
    try { db.exec('ALTER TABLE sets ADD COLUMN shoot_date TEXT'); } catch (_) {}
    if (sort === 'oldest') orderClause = 'ORDER BY s.release_date ASC';
    else if (sort === 'shoot_date') orderClause = "ORDER BY COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) DESC";
    else if (sort === 'shoot_date_asc') orderClause = "ORDER BY COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) ASC";
    else if (sort === 'rating') orderClause = 'ORDER BY s.rating DESC';
    else if (sort === 'views') orderClause = 'ORDER BY s.views DESC';
    else if (sort === 'duration') orderClause = 'ORDER BY s.video_duration DESC';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(s.title LIKE ? OR s.description LIKE ? OR s.id IN (SELECT set_id FROM set_models sm2 JOIN models m2 ON sm2.model_id = m2.id WHERE m2.name LIKE ?))');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (series && series !== 'all') {
      conditions.push('(ser.slug = ? OR ser.id = ?)');
      params.push(series, series);
    }
    if (director && director !== 'all') {
      conditions.push('LOWER(s.director) = LOWER(?)');
      params.push(director);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countQuery = `
      SELECT COUNT(DISTINCT s.id) as total
      FROM sets s
      LEFT JOIN series ser ON s.series_id = ser.id
      ${whereClause}
    `;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = `
      SELECT s.*, ser.title as series_title, ser.slug as series_slug
      FROM sets s
      LEFT JOIN series ser ON s.series_id = ser.id
      ${whereClause}
      ${orderClause}
      LIMIT ? OFFSET ?
    `;
    const sets = db.prepare(query).all(...params, limit, offset);

    if (sets.length > 0) {
      const setIds = sets.map(s => s.id);
      const placeholders = setIds.map(() => '?').join(',');
      const setModelsRows = db.prepare(`
        SELECT sm.set_id, sm.is_primary, m.id, m.name, m.slug, m.avatar_url, m.country
        FROM set_models sm
        JOIN models m ON sm.model_id = m.id
        WHERE sm.set_id IN (${placeholders})
        ORDER BY sm.is_primary DESC
      `).all(...setIds);

      const modelsBySet = {};
      for (const row of setModelsRows) {
        if (!modelsBySet[row.set_id]) modelsBySet[row.set_id] = [];
        modelsBySet[row.set_id].push(row);
      }
      for (const s of sets) s.models = modelsBySet[s.id] || [];
    }

    return {
      sets,
      total,
      limit,
      offset
    };
  },

  getSetBySlug(slug) {
    const set = db.prepare(`
      SELECT s.*, ser.title as series_title, ser.slug as series_slug, ser.description as series_description
      FROM sets s
      LEFT JOIN series ser ON s.series_id = ser.id
      WHERE s.slug = ? OR s.id = ?
    `).get(slug, slug);
    if (!set) return null;

    const models = db.prepare(`
      SELECT m.*, sm.is_primary
      FROM set_models sm
      JOIN models m ON sm.model_id = m.id
      WHERE sm.set_id = ?
      ORDER BY sm.is_primary DESC
    `).all(set.id);

    const media = db.prepare(`
      SELECT * FROM media_items WHERE set_id = ? ORDER BY order_index ASC
    `).all(set.id);

    // Find next episode in same series if applicable
    let nextEpisode = null;
    if (set.series_id && set.episode_number) {
      nextEpisode = db.prepare(`
        SELECT id, title, slug, cover_image, episode_number, video_duration
        FROM sets
        WHERE series_id = ? AND episode_number > ?
        ORDER BY episode_number ASC
        LIMIT 1
      `).get(set.series_id, set.episode_number);
    }

    return {
      ...set,
      models,
      media,
      nextEpisode
    };
  },

  getAllPairings({ limit = 36, search = '' } = {}) {
    let query = `
      SELECT p.*,
        p.model_a_name as model1_name,
        p.model_b_name as model2_name,
        p.shared_count as scene_count,
        p.combined_rating as synergy_score,
        m1.avatar_url as model_a_avatar,
        m2.avatar_url as model_b_avatar
      FROM pairings p
      JOIN models m1 ON p.model_a_id = m1.id
      JOIN models m2 ON p.model_b_id = m2.id
    `;
    const params = [];
    if (search) {
      query += ' WHERE p.model_a_name LIKE ? OR p.model_b_name LIKE ? ';
      params.push(`%${search}%`, `%${search}%`);
    }
    query += ' ORDER BY p.shared_count DESC, p.combined_rating DESC LIMIT ?';
    params.push(limit);
    return db.prepare(query).all(...params);
  },

  getAllSeries() {
    return db.prepare(`
      SELECT s.*, COUNT(DISTINCT st.id) as episode_count
      FROM series s
      LEFT JOIN sets st ON s.id = st.series_id
      GROUP BY s.id
      ORDER BY episode_count DESC, s.title ASC
    `).all();
  },

  getStats() {
    const setCount = db.prepare('SELECT COUNT(*) as count FROM sets').get().count;
    const modelCount = db.prepare('SELECT COUNT(*) as count FROM models').get().count;
    const seriesCount = db.prepare('SELECT COUNT(*) as count FROM series').get().count;
    const pairingsCount = db.prepare('SELECT COUNT(*) as count FROM pairings').get().count;
    const totalDuration = db.prepare('SELECT COALESCE(SUM(video_duration), 0) as dur FROM sets').get().dur;
    return {
      setCount,
      modelCount,
      seriesCount,
      pairingsCount,
      totalDuration
    };
  }
};
