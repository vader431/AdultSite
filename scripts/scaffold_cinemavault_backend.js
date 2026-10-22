/**
 * CinemaVault Scaffolder — Step 2: Database Schema & Config Manager
 * Target: C:\Users\User\Desktop\CinemaVault (Port 3006)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/CinemaVault');

function writeFile(relPath, content) {
  const p = path.join(TARGET_DIR, relPath);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
  console.log(`  + Created ${relPath}`);
}

// 1. server/db.js
writeFile('server/db.js', `/**
 * CinemaVault Database Engine (Native SQLite WAL)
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

// Schema Initialization
db.exec(\`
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

  getMovies({ search = '', genre = '', director = '', studio = '', sort = 'rating', limit = 40, offset = 0 } = {}) {
    let orderClause = 'ORDER BY m.rating DESC, m.release_year DESC';
    if (sort === 'year_desc') orderClause = 'ORDER BY m.release_year DESC, m.title ASC';
    else if (sort === 'year_asc') orderClause = 'ORDER BY m.release_year ASC, m.title ASC';
    else if (sort === 'title') orderClause = 'ORDER BY m.title ASC';
    else if (sort === 'duration') orderClause = 'ORDER BY m.duration DESC';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(m.title LIKE ? OR m.synopsis LIKE ? OR m.tagline LIKE ? OR m.director LIKE ? OR m.studio LIKE ? OR m.id IN (SELECT mp2.movie_id FROM movie_performers mp2 JOIN performers p2 ON mp2.performer_id = p2.id WHERE p2.name LIKE ?))');
      params.push(\`%\${search}%\`, \`%\${search}%\`, \`%\${search}%\`, \`%\${search}%\`, \`%\${search}%\`, \`%\${search}%\`);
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

    const whereClause = conditions.length > 0 ? \`WHERE \${conditions.join(' AND ')}\` : '';
    const countQuery = \`SELECT COUNT(DISTINCT m.id) as total FROM movies m \${whereClause}\`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = \`
      SELECT m.*,
        (SELECT COUNT(*) FROM movie_scenes ms WHERE ms.movie_id = m.id) as chapter_count
      FROM movies m
      \${whereClause}
      \${orderClause}
      LIMIT ? OFFSET ?
    \`;
    const movies = db.prepare(query).all(...params, limit, offset);

    // Attach cast and genres
    if (movies.length > 0) {
      const movieIds = movies.map(m => m.id);
      const placeholders = movieIds.map(() => '?').join(',');

      const castRows = db.prepare(\`
        SELECT mp.movie_id, mp.role_name, mp.is_star, p.id, p.name, p.slug, p.avatar_url
        FROM movie_performers mp
        JOIN performers p ON mp.performer_id = p.id
        WHERE mp.movie_id IN (\${placeholders})
        ORDER BY mp.order_index ASC
      \`).all(...movieIds);

      const castByMovie = {};
      for (const row of castRows) {
        if (!castByMovie[row.movie_id]) castByMovie[row.movie_id] = [];
        castByMovie[row.movie_id].push(row);
      }

      const genreRows = db.prepare(\`
        SELECT mg.movie_id, g.name, g.slug
        FROM movie_genres mg
        JOIN genres g ON mg.genre_id = g.id
        WHERE mg.movie_id IN (\${placeholders})
      \`).all(...movieIds);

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

    const scenes = db.prepare(\`
      SELECT * FROM movie_scenes
      WHERE movie_id = ?
      ORDER BY scene_number ASC
    \`).all(movie.id);

    const cast = db.prepare(\`
      SELECT mp.role_name, mp.is_star, p.id, p.name, p.slug, p.avatar_url, p.country, p.rating
      FROM movie_performers mp
      JOIN performers p ON mp.performer_id = p.id
      WHERE mp.movie_id = ?
      ORDER BY mp.order_index ASC
    \`).all(movie.id);

    const genres = db.prepare(\`
      SELECT g.id, g.name, g.slug
      FROM movie_genres mg
      JOIN genres g ON mg.genre_id = g.id
      WHERE mg.movie_id = ?
    \`).all(movie.id);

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
      params.push(\`%\${search}%\`, \`%\${search}%\`);
    }

    const whereClause = conditions.length > 0 ? \`WHERE \${conditions.join(' AND ')}\` : '';
    const countQuery = \`SELECT COUNT(*) as total FROM performers \${whereClause}\`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = \`
      SELECT p.*,
        COUNT(DISTINCT mp.movie_id) as movie_count
      FROM performers p
      LEFT JOIN movie_performers mp ON p.id = mp.performer_id
      \${whereClause}
      GROUP BY p.id
      ORDER BY movie_count DESC, p.name ASC
      LIMIT ? OFFSET ?
    \`;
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

    const movies = db.prepare(\`
      SELECT m.*, mp.role_name, mp.is_star
      FROM movie_performers mp
      JOIN movies m ON mp.movie_id = m.id
      WHERE mp.performer_id = ?
      ORDER BY m.release_year DESC
    \`).all(performer.id);

    return {
      ...performer,
      movies
    };
  },

  getDirectors() {
    return db.prepare(\`
      SELECT director, COUNT(*) as movie_count, AVG(rating) as avg_rating
      FROM movies
      WHERE director IS NOT NULL AND director != ''
      GROUP BY director
      ORDER BY movie_count DESC, director ASC
    \`).all();
  },

  getStudios() {
    return db.prepare(\`
      SELECT studio, COUNT(*) as movie_count, AVG(rating) as avg_rating
      FROM movies
      WHERE studio IS NOT NULL AND studio != ''
      GROUP BY studio
      ORDER BY movie_count DESC, studio ASC
    \`).all();
  },

  getGenres() {
    return db.prepare(\`
      SELECT g.*, COUNT(mg.movie_id) as movie_count
      FROM genres g
      LEFT JOIN movie_genres mg ON g.id = mg.genre_id
      GROUP BY g.id
      ORDER BY movie_count DESC, g.name ASC
    \`).all();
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
`);

// 2. server/config.js
writeFile('server/config.js', `/**
 * CinemaVault Configuration Manager
 */
const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');

const DEFAULT_CONFIG = {
  server: {
    port: 3006,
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
      id: 'filmy-main',
      name: 'Feature Films Archive (D:\\\\FILMY)',
      path: 'D:\\\\FILMY',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'CINEMAVAULT',
    tagline: 'Theatrical Feature Films & Multi-Scene Cinema Archive',
    theme: 'theme-gold',
    defaultBoxView: 'front',
    dateFormat: 'YYYY'
  },
  scanner: {
    autoWatch: true,
    generateThumbnails: true,
    extractChapters: true,
    nfoParsing: true
  }
};

let currentConfig = null;

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      currentConfig = { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } else {
      currentConfig = { ...DEFAULT_CONFIG };
      saveConfig(currentConfig);
    }
  } catch (err) {
    console.error('[Config] Failed to load config.json, using defaults:', err.message);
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
    console.error('[Config] Failed to save config.json:', err.message);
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

