/**
 * CinemaVault Database Engine (Native SQLite WAL)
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

// Schema Initialization
db.exec(`
  CREATE TABLE IF NOT EXISTS movies (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    original_title TEXT,
    slug TEXT NOT NULL UNIQUE,
    director TEXT,
    studio TEXT,
    release_year INTEGER,
    release_date TEXT,
    duration INTEGER DEFAULT 0,
    synopsis TEXT,
    tagline TEXT,
    poster_image TEXT,
    backdrop_image TEXT,
    box_back_image TEXT,
    rating REAL DEFAULT 8.5,
    votes INTEGER DEFAULT 0,
    awards TEXT,
    resolution TEXT DEFAULT '1080p Full HD',
    folder_path TEXT,
    video_file TEXT,
    source_id TEXT DEFAULT 'primary',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS movie_scenes (
    id TEXT PRIMARY KEY,
    movie_id TEXT NOT NULL,
    scene_number INTEGER NOT NULL,
    title TEXT,
    start_time INTEGER DEFAULT 0,
    end_time INTEGER DEFAULT 0,
    duration INTEGER DEFAULT 0,
    synopsis TEXT,
    thumbnail_url TEXT,
    FOREIGN KEY(movie_id) REFERENCES movies(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS performers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    avatar_url TEXT,
    banner_url TEXT,
    bio TEXT,
    rating REAL DEFAULT 8.8,
    birthdate TEXT,
    country TEXT DEFAULT 'International',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS movie_performers (
    movie_id TEXT NOT NULL,
    performer_id TEXT NOT NULL,
    is_star INTEGER DEFAULT 0,
    role_name TEXT,
    order_index INTEGER DEFAULT 0,
    PRIMARY KEY(movie_id, performer_id),
    FOREIGN KEY(movie_id) REFERENCES movies(id) ON DELETE CASCADE,
    FOREIGN KEY(performer_id) REFERENCES performers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS scene_performers (
    scene_id TEXT NOT NULL,
    performer_id TEXT NOT NULL,
    PRIMARY KEY(scene_id, performer_id),
    FOREIGN KEY(scene_id) REFERENCES movie_scenes(id) ON DELETE CASCADE,
    FOREIGN KEY(performer_id) REFERENCES performers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS genres (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS movie_genres (
    movie_id TEXT NOT NULL,
    genre_id INTEGER NOT NULL,
    PRIMARY KEY(movie_id, genre_id),
    FOREIGN KEY(movie_id) REFERENCES movies(id) ON DELETE CASCADE,
    FOREIGN KEY(genre_id) REFERENCES genres(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_movies_slug ON movies(slug);
  CREATE INDEX IF NOT EXISTS idx_movies_year ON movies(release_year);
  CREATE INDEX IF NOT EXISTS idx_movies_director ON movies(director);
  CREATE INDEX IF NOT EXISTS idx_movies_studio ON movies(studio);
  CREATE INDEX IF NOT EXISTS idx_scenes_movie ON movie_scenes(movie_id);
  CREATE INDEX IF NOT EXISTS idx_performers_slug ON performers(slug);
`);

function slugify(text) {
  return String(text || '').toLowerCase().trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

function importCatalogMovie(catMovie, customCreatedAt = null) {
  const movieId = `mov-${catMovie.slug}`;
  const posterUrl = `/api/gap/poster/${catMovie.slug}?vault=1`;
  const backdropUrl = `/api/gap/poster/${catMovie.slug}?type=backdrop&vault=1`;
  const createdAt = customCreatedAt || new Date().toISOString();

  db.prepare(`
    INSERT OR REPLACE INTO movies (
      id, title, original_title, slug, director, studio, release_year, release_date,
      duration, synopsis, tagline, poster_image, backdrop_image, box_back_image,
      rating, votes, awards, resolution, folder_path, video_file, source_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    movieId,
    catMovie.title,
    catMovie.original_title || catMovie.title,
    catMovie.slug,
    catMovie.director,
    catMovie.studio,
    catMovie.release_year,
    catMovie.release_date,
    catMovie.duration || 7800,
    catMovie.synopsis,
    catMovie.tagline,
    posterUrl,
    backdropUrl,
    posterUrl,
    catMovie.rating || 9.2,
    catMovie.votes || 950,
    catMovie.awards || 'Official Theatrical Selection',
    catMovie.resolution || '4K UHD',
    `/media/${catMovie.slug}/${catMovie.slug}.mkv`,
    `${catMovie.slug}.mkv`,
    'primary',
    createdAt
  );

  const insertScene = db.prepare(`
    INSERT OR REPLACE INTO movie_scenes (id, movie_id, scene_number, title, start_time, end_time, duration, synopsis, thumbnail_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  (catMovie.scenes || []).forEach((sc, idx) => {
    const dur = (sc.end_time || 1500) - (sc.start_time || 0);
    insertScene.run(
      `${movieId}-scene-${sc.scene_number}`,
      movieId,
      sc.scene_number,
      sc.title,
      sc.start_time,
      sc.end_time,
      dur,
      `Theatrical sequence ${sc.scene_number}: ${sc.title}`,
      `/cache/thumbs/movies/${catMovie.slug}/scrub_${Math.min(4, idx)}.webp`
    );
  });

  for (const g of (catMovie.genres || [])) {
    const gName = typeof g === 'string' ? g : g.name;
    const gSlug = slugify(gName);
    db.prepare('INSERT OR IGNORE INTO genres (name, slug) VALUES (?, ?)').run(gName, gSlug);
    const gRow = db.prepare('SELECT id FROM genres WHERE slug = ?').get(gSlug);
    if (gRow) {
      db.prepare('INSERT OR REPLACE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)').run(movieId, gRow.id);
    }
  }

  (catMovie.cast || []).forEach((actor, idx) => {
    const pSlug = slugify(actor.name);
    const pId = `p-${pSlug}`;
    db.prepare(`
      INSERT OR IGNORE INTO performers (id, name, slug, avatar_url, bio, rating, country)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      pId,
      actor.name,
      pSlug,
      null,
      `Principal theatrical star credited as ${actor.role_name || 'Lead Role'} in ${catMovie.title} (${catMovie.release_year}).`,
      actor.rating || 9.2,
      actor.country || 'USA'
    );
    db.prepare(`
      INSERT OR REPLACE INTO movie_performers (movie_id, performer_id, is_star, role_name, order_index)
      VALUES (?, ?, ?, ?, ?)
    `).run(movieId, pId, actor.is_star ?? 1, actor.role_name || 'Starring Role', idx);
  });

  return movieId;
}

function seedInitialVaultIfEmpty(catalog = []) {
  const count = db.prepare('SELECT COUNT(*) as c FROM movies').get()?.c || 0;
  const staggeredTimestamps = {
    'wasteland-2012': '2026-10-15T14:20:00.000Z',
    'pirates-2005': '2026-10-17T09:45:00.000Z',
    'suicide-squad-xxx-2016': '2026-10-19T18:10:00.000Z',
    'teenage-lesbian-2019': '2026-10-21T11:30:00.000Z',
    'drive-2019': '2026-10-22T06:15:00.000Z'
  };

  if (count > 0) {
    // Ensure staggered created_at timestamps exist on initial seeded records if they were created in the same second
    const updateStmt = db.prepare('UPDATE movies SET created_at = ? WHERE slug = ?');
    for (const [slug, ts] of Object.entries(staggeredTimestamps)) {
      updateStmt.run(ts, slug);
    }
    return;
  }
  if (catalog.length === 0) return;

  db.exec('BEGIN TRANSACTION;');
  try {
    // Seed 5 landmark movies into the local Vault, leaving 5 as Missing Filmography Gaps
    for (const item of catalog) {
      if (staggeredTimestamps[item.slug]) {
        importCatalogMovie(item, staggeredTimestamps[item.slug]);
      }
    }
    db.exec('COMMIT;');
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (_) {}
    console.error('[DB] Initial vault seed error:', err.message);
  }
}

module.exports = {
  db,
  slugify,
  importCatalogMovie,
  seedInitialVaultIfEmpty,

  getMovies({ search = '', genre = '', director = '', studio = '', sort = 'rating', limit = 40, offset = 0 } = {}) {
    let orderClause = 'ORDER BY m.rating DESC, m.release_year DESC';
    if (sort === 'recently_added') orderClause = 'ORDER BY m.created_at DESC, m.release_year DESC';
    else if (sort === 'year_desc' || sort === 'release_date') orderClause = 'ORDER BY m.release_date DESC, m.release_year DESC, m.title ASC';
    else if (sort === 'shoot_date') { try { db.exec('ALTER TABLE movies ADD COLUMN shoot_date TEXT'); } catch (_) {} orderClause = "ORDER BY COALESCE(NULLIF(TRIM(m.shoot_date), ''), m.release_date) DESC, m.release_year DESC"; }
    else if (sort === 'shoot_date_asc') { try { db.exec('ALTER TABLE movies ADD COLUMN shoot_date TEXT'); } catch (_) {} orderClause = "ORDER BY COALESCE(NULLIF(TRIM(m.shoot_date), ''), m.release_date) ASC, m.release_year ASC"; }
    else if (sort === 'year_asc') orderClause = 'ORDER BY m.release_year ASC, m.title ASC';
    else if (sort === 'title') orderClause = 'ORDER BY m.title ASC';
    else if (sort === 'duration') orderClause = 'ORDER BY m.duration DESC';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(m.title LIKE ? OR m.synopsis LIKE ? OR m.tagline LIKE ? OR m.director LIKE ? OR m.studio LIKE ? OR m.id IN (SELECT mp2.movie_id FROM movie_performers mp2 JOIN performers p2 ON mp2.performer_id = p2.id WHERE p2.name LIKE ?))');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (genre && genre !== 'all') {
      conditions.push('m.id IN (SELECT mg.movie_id FROM movie_genres mg JOIN genres g ON mg.genre_id = g.id WHERE g.slug = ? OR LOWER(g.name) = LOWER(?))');
      params.push(genre, genre);
    }

    if (director && director !== 'all') {
      conditions.push('LOWER(m.director) = LOWER(?)');
      params.push(director);
    }

    if (studio && studio !== 'all') {
      conditions.push('LOWER(m.studio) = LOWER(?)');
      params.push(studio);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countQuery = `SELECT COUNT(DISTINCT m.id) as total FROM movies m ${whereClause}`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = `
      SELECT m.*,
        (SELECT COUNT(*) FROM movie_scenes ms WHERE ms.movie_id = m.id) as chapter_count
      FROM movies m
      ${whereClause}
      ${orderClause}
      LIMIT ? OFFSET ?
    `;
    const movies = db.prepare(query).all(...params, limit, offset);

    // Attach cast and genres
    if (movies.length > 0) {
      const movieIds = movies.map(m => m.id);
      const placeholders = movieIds.map(() => '?').join(',');

      const castRows = db.prepare(`
        SELECT mp.movie_id, mp.role_name, mp.is_star, p.id, p.name, p.slug, p.avatar_url
        FROM movie_performers mp
        JOIN performers p ON mp.performer_id = p.id
        WHERE mp.movie_id IN (${placeholders})
        ORDER BY mp.order_index ASC
      `).all(...movieIds);

      const castByMovie = {};
      for (const row of castRows) {
        if (!castByMovie[row.movie_id]) castByMovie[row.movie_id] = [];
        castByMovie[row.movie_id].push(row);
      }

      const genreRows = db.prepare(`
        SELECT mg.movie_id, g.name, g.slug
        FROM movie_genres mg
        JOIN genres g ON mg.genre_id = g.id
        WHERE mg.movie_id IN (${placeholders})
      `).all(...movieIds);

      const genresByMovie = {};
      for (const row of genreRows) {
        if (!genresByMovie[row.movie_id]) genresByMovie[row.movie_id] = [];
        genresByMovie[row.movie_id].push(row);
      }

      for (const m of movies) {
        m.cast = castByMovie[m.id] || [];
        m.genres = genresByMovie[m.id] || [];
      }
    }

    return {
      movies,
      total,
      limit,
      offset
    };
  },

  getMovieBySlug(slug) {
    const movie = db.prepare('SELECT * FROM movies WHERE slug = ? OR id = ?').get(slug, slug);
    if (!movie) return null;

    const scenes = db.prepare(`
      SELECT * FROM movie_scenes
      WHERE movie_id = ?
      ORDER BY scene_number ASC
    `).all(movie.id);

    const cast = db.prepare(`
      SELECT mp.role_name, mp.is_star, p.id, p.name, p.slug, p.avatar_url, p.country, p.rating
      FROM movie_performers mp
      JOIN performers p ON mp.performer_id = p.id
      WHERE mp.movie_id = ?
      ORDER BY mp.order_index ASC
    `).all(movie.id);

    const genres = db.prepare(`
      SELECT g.id, g.name, g.slug
      FROM movie_genres mg
      JOIN genres g ON mg.genre_id = g.id
      WHERE mg.movie_id = ?
    `).all(movie.id);

    return {
      ...movie,
      scenes,
      cast,
      genres
    };
  },

  getPerformers({ search = '', limit = 60, offset = 0 } = {}) {
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(name LIKE ? OR bio LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countQuery = `SELECT COUNT(*) as total FROM performers ${whereClause}`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = `
      SELECT p.*,
        COUNT(DISTINCT mp.movie_id) as movie_count
      FROM performers p
      LEFT JOIN movie_performers mp ON p.id = mp.performer_id
      ${whereClause}
      GROUP BY p.id
      ORDER BY movie_count DESC, p.name ASC
      LIMIT ? OFFSET ?
    `;
    const performers = db.prepare(query).all(...params, limit, offset);

    return {
      performers,
      total,
      limit,
      offset
    };
  },

  getPerformerBySlug(slug) {
    const performer = db.prepare('SELECT * FROM performers WHERE slug = ? OR id = ?').get(slug, slug);
    if (!performer) return null;

    const movies = db.prepare(`
      SELECT m.*, mp.role_name, mp.is_star
      FROM movie_performers mp
      JOIN movies m ON mp.movie_id = m.id
      WHERE mp.performer_id = ?
      ORDER BY m.release_year DESC
    `).all(performer.id);

    return {
      ...performer,
      movies
    };
  },

  getDirectors() {
    return db.prepare(`
      SELECT director, COUNT(*) as movie_count, AVG(rating) as avg_rating
      FROM movies
      WHERE director IS NOT NULL AND director != ''
      GROUP BY director
      ORDER BY movie_count DESC, director ASC
    `).all();
  },

  getStudios() {
    return db.prepare(`
      SELECT studio, COUNT(*) as movie_count, AVG(rating) as avg_rating
      FROM movies
      WHERE studio IS NOT NULL AND studio != ''
      GROUP BY studio
      ORDER BY movie_count DESC, studio ASC
    `).all();
  },

  getGenres() {
    return db.prepare(`
      SELECT g.*, COUNT(mg.movie_id) as movie_count
      FROM genres g
      LEFT JOIN movie_genres mg ON g.id = mg.genre_id
      GROUP BY g.id
      ORDER BY movie_count DESC, g.name ASC
    `).all();
  },

  getStats() {
    const movieCount = db.prepare('SELECT COUNT(*) as count FROM movies').get()?.count || 0;
    const sceneCount = db.prepare('SELECT COUNT(*) as count FROM movie_scenes').get()?.count || 0;
    const performerCount = db.prepare('SELECT COUNT(*) as count FROM performers').get()?.count || 0;
    const genreCount = db.prepare('SELECT COUNT(*) as count FROM genres').get()?.count || 0;
    const totalDuration = db.prepare('SELECT SUM(duration) as total FROM movies').get()?.total || 0;

    return {
      movieCount,
      sceneCount,
      performerCount,
      genreCount,
      totalDuration
    };
  }
};
