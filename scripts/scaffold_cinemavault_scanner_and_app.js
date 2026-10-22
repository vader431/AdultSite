/**
 * CinemaVault Scaffolder — Step 3: Scanner, Video Streamer & Express Server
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

// 1. server/scanner.js
writeFile('server/scanner.js', `/**
 * CinemaVault High-Speed Theatrical Feature Scanner & NFO Parser
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { db, slugify } = require('./db');
const configManager = require('./config');

const CACHE_DIR = path.join(__dirname, '..', 'cache');
const THUMBS_DIR = path.join(CACHE_DIR, 'thumbs', 'movies');

let isScanRunning = false;
let lastScanStats = null;
const thumbQueue = [];
let activeThumbWorkers = 0;
const MAX_CONCURRENT_THUMBS = Math.max(2, Math.min(6, os.cpus().length - 1));

function getScanStatus() {
  return {
    isScanning: isScanRunning,
    lastScan: lastScanStats,
    queue: {
      pending: thumbQueue.length,
      active: activeThumbWorkers
    }
  };
}

function pumpThumbnailQueue() {
  while (activeThumbWorkers < MAX_CONCURRENT_THUMBS && thumbQueue.length > 0) {
    const job = thumbQueue.shift();
    activeThumbWorkers++;
    const args = [
      '-ss', job.timeOffset || '00:05:00',
      '-i', job.srcPath,
      '-vframes', '1',
      '-vf', \`scale=\${job.width || 500}:-1\`,
      '-c:v', 'webp',
      '-quality', '80',
      '-y', job.outputPath
    ];

    const proc = spawn('ffmpeg', args, { stdio: 'ignore' });
    proc.on('close', () => {
      activeThumbWorkers--;
      pumpThumbnailQueue();
    });
    proc.on('error', () => {
      activeThumbWorkers--;
      pumpThumbnailQueue();
    });
  }
}

function enqueueThumbnailJob(job) {
  if (fs.existsSync(job.outputPath)) return;
  if (job.priority) thumbQueue.unshift(job);
  else thumbQueue.push(job);
  pumpThumbnailQueue();
}

/**
 * Lightweight XML/NFO field extractor
 */
function extractNfoTag(xml, tag) {
  const m = xml.match(new RegExp(\`<\${tag}[^>]*>([\\\\s\\\\S]*?)<\\/\${tag}>\`, 'i'));
  return m ? m[1].trim() : null;
}

function extractAllNfoTags(xml, tag) {
  const matches = [];
  const regex = new RegExp(\`<\${tag}[^>]*>([\\\\s\\\\S]*?)<\\/\${tag}>\`, 'gi');
  let match;
  while ((match = regex.exec(xml)) !== null) {
    matches.push(match[1].trim());
  }
  return matches;
}

function extractActorsFromNfo(xml) {
  const actors = [];
  const actorBlocks = extractAllNfoTags(xml, 'actor');
  for (const block of actorBlocks) {
    const name = extractNfoTag(block, 'name');
    const role = extractNfoTag(block, 'role');
    const thumb = extractNfoTag(block, 'thumb');
    if (name) actors.push({ name, role, thumb });
  }
  return actors;
}

/**
 * Scan media folders for MKV/MP4 files, parse NFO metadata and auto-generate chapters
 */
function scanAllMedia(options = {}) {
  if (isScanRunning && !options.force) {
    return { success: false, message: 'Scan already in progress' };
  }

  isScanRunning = true;
  const start = performance.now();
  let totalAdded = 0;
  let totalSkipped = 0;

  try {
    const mediaSources = configManager.getMediaPaths();
    if (!fs.existsSync(THUMBS_DIR)) fs.mkdirSync(THUMBS_DIR, { recursive: true });

    const insertMovie = db.prepare(\`
      INSERT OR REPLACE INTO movies (
        id, title, original_title, slug, director, studio, release_year, release_date,
        duration, synopsis, tagline, poster_image, backdrop_image, box_back_image,
        rating, votes, awards, resolution, folder_path, video_file, source_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    \`);

    const insertScene = db.prepare(\`
      INSERT OR REPLACE INTO movie_scenes (id, movie_id, scene_number, title, start_time, end_time, duration, synopsis, thumbnail_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    \`);

    const insertPerformer = db.prepare(\`
      INSERT OR IGNORE INTO performers (id, name, slug, avatar_url, bio, rating, country)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    \`);

    const insertMoviePerformer = db.prepare(\`
      INSERT OR REPLACE INTO movie_performers (movie_id, performer_id, is_star, role_name, order_index)
      VALUES (?, ?, ?, ?, ?)
    \`);

    const insertGenre = db.prepare(\`
      INSERT OR IGNORE INTO genres (name, slug) VALUES (?, ?)
    \`);

    const insertMovieGenre = db.prepare(\`
      INSERT OR REPLACE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)
    \`);

    const existingGenres = new Map(db.prepare('SELECT id, name, slug FROM genres').all().map(g => [g.slug, g]));
    const existingPerformers = new Map(db.prepare('SELECT id, name, slug FROM performers').all().map(p => [p.slug, p]));
    const existingMovies = new Map(db.prepare('SELECT id, slug FROM movies').all().map(m => [m.id, m]));

    db.exec('BEGIN TRANSACTION;');

    for (const source of mediaSources) {
      if (!fs.existsSync(source.resolvedPath)) continue;
      console.log(\`[Scanner] Scanning source: \${source.name} (\${source.resolvedPath})...\`);

      function walk(dir) {
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }

        // Find primary video files in this folder (ignore sample files)
        const videoFiles = entries.filter(e => e.isFile() && /\\.(mkv|mp4|m4v|webm|avi)$/i.test(e.name) && !/-sample/i.test(e.name));
        const nfoFiles = entries.filter(e => e.isFile() && /\\.nfo$/i.test(e.name));

        if (videoFiles.length > 0) {
          for (const vFile of videoFiles) {
            const videoFullPath = path.join(dir, vFile.name);
            const baseName = path.parse(vFile.name).name;
            const movieSlug = slugify(baseName);
            const movieId = \`mov-\${movieSlug}\`;

            if (existingMovies.has(movieId) && !options.force) {
              totalSkipped++;
              continue;
            }

            // Defaults
            let title = baseName.replace(/\\s*\\(\\d{4}\\).*/, '').trim();
            let originalTitle = title;
            let year = null;
            let plot = 'Theatrical feature presentation.';
            let tagline = null;
            let runtimeMins = 110;
            let director = 'Theatrical Director';
            let studio = 'Cinema Feature';
            let rating = 8.5;
            let votes = 100;
            let resolution = /2160p|4k/i.test(vFile.name) ? '4K UHD' : (/720p/i.test(vFile.name) ? '720p HD' : '1080p Full HD');
            let actors = [];
            let movieGenres = ['Action', 'Drama'];

            // Parse year from filename e.g. "Double Impact (1991)"
            const yearMatch = baseName.match(/\\((\\d{4})\\)/);
            if (yearMatch) year = parseInt(yearMatch[1], 10);

            // Look for NFO file
            let nfoContent = null;
            const matchingNfo = nfoFiles.find(n => path.parse(n.name).name === baseName) || nfoFiles[0];
            if (matchingNfo) {
              try { nfoContent = fs.readFileSync(path.join(dir, matchingNfo.name), 'utf8'); } catch (_) {}
            }

            if (nfoContent) {
              const nfoTitle = extractNfoTag(nfoContent, 'title');
              if (nfoTitle) title = nfoTitle;
              const nfoOrig = extractNfoTag(nfoContent, 'originaltitle');
              if (nfoOrig) originalTitle = nfoOrig;
              const nfoYear = extractNfoTag(nfoContent, 'year');
              if (nfoYear) year = parseInt(nfoYear, 10);
              const nfoPlot = extractNfoTag(nfoContent, 'plot');
              if (nfoPlot) plot = nfoPlot;
              const nfoTagline = extractNfoTag(nfoContent, 'tagline');
              if (nfoTagline) tagline = nfoTagline;
              const nfoRuntime = extractNfoTag(nfoContent, 'runtime');
              if (nfoRuntime) runtimeMins = parseInt(nfoRuntime, 10) || runtimeMins;
              const nfoDir = extractNfoTag(nfoContent, 'director');
              if (nfoDir) director = nfoDir;
              const nfoStudio = extractNfoTag(nfoContent, 'studio');
              if (nfoStudio) studio = nfoStudio;

              const valMatch = nfoContent.match(/<value>([0-9.]+)<\/value>/i);
              if (valMatch) rating = parseFloat(valMatch[1]) || rating;

              const nfoGenres = extractAllNfoTags(nfoContent, 'genre');
              if (nfoGenres.length > 0) movieGenres = nfoGenres;

              actors = extractActorsFromNfo(nfoContent);
            }

            // Thumbnail and Artwork Paths
            const movieCacheDir = path.join(THUMBS_DIR, movieId);
            if (!fs.existsSync(movieCacheDir)) fs.mkdirSync(movieCacheDir, { recursive: true });

            const posterDest = path.join(movieCacheDir, 'poster.webp');
            const fanartDest = path.join(movieCacheDir, 'fanart.webp');

            // Look for existing poster/fanart image files in directory
            const localPoster = entries.find(e => e.isFile() && /(poster|cover)\\.(jpg|jpeg|png|webp)$/i.test(e.name) || (e.name.includes(baseName) && /poster/i.test(e.name)));
            const localFanart = entries.find(e => e.isFile() && /fanart\\.(jpg|jpeg|png|webp)$/i.test(e.name) || (e.name.includes(baseName) && /fanart/i.test(e.name)));

            if (localPoster) {
              try { fs.copyFileSync(path.join(dir, localPoster.name), posterDest.replace(/\\.webp$/, path.extname(localPoster.name))); } catch (_) {}
            } else {
              enqueueThumbnailJob({ srcPath: videoFullPath, outputPath: posterDest, width: 450, timeOffset: '00:08:00', priority: true });
            }

            // 5-Point Hover Scrubber Jobs
            const scrubOffsets = ['00:02:00', '00:15:00', '00:35:00', '00:55:00', '01:20:00'];
            scrubOffsets.forEach((offset, idx) => {
              const scrubPath = path.join(movieCacheDir, \`scrub_\${idx}.webp\`);
              enqueueThumbnailJob({ srcPath: videoFullPath, outputPath: scrubPath, width: 450, timeOffset: offset });
            });

            const posterUrl = \`/cache/thumbs/movies/\${movieId}/poster.webp\`;
            const backdropUrl = localFanart ? \`/cache/thumbs/movies/\${movieId}/fanart.webp\` : posterUrl;
            const durationSecs = runtimeMins * 60;

            insertMovie.run(
              movieId,
              title,
              originalTitle,
              movieSlug,
              director,
              studio,
              year || 2020,
              year ? \`\${year}-01-01\` : '2020-01-01',
              durationSecs,
              plot,
              tagline,
              posterUrl,
              backdropUrl,
              posterUrl,
              rating,
              votes,
              'Official Theatrical Selection',
              resolution,
              videoFullPath,
              vFile.name,
              source.id
            );

            // Auto-Generate 6 Chapters / Scenes across duration
            const chapterCount = 6;
            const chapterDuration = Math.floor(durationSecs / chapterCount);
            for (let c = 1; c <= chapterCount; c++) {
              const startT = (c - 1) * chapterDuration;
              const endT = c * chapterDuration;
              const sceneId = \`\${movieId}-scene-\${c}\`;
              insertScene.run(
                sceneId,
                movieId,
                c,
                \`Act \${c}: Theatrical Sequence \${c}\`,
                startT,
                endT,
                chapterDuration,
                \`Dramatic feature scene segment covering minutes \${Math.floor(startT / 60)} through \${Math.floor(endT / 60)}.\`,
                \`/cache/thumbs/movies/\${movieId}/scrub_\${Math.min(4, c - 1)}.webp\`
              );
            }

            // Ingest Genres
            for (const gName of movieGenres) {
              const gSlug = slugify(gName);
              if (!existingGenres.has(gSlug)) {
                insertGenre.run(gName, gSlug);
                const gRow = db.prepare('SELECT id, name, slug FROM genres WHERE slug = ?').get(gSlug);
                existingGenres.set(gSlug, gRow);
              }
              const gObj = existingGenres.get(gSlug);
              insertMovieGenre.run(movieId, gObj.id);
            }

            // Ingest Performers / Cast
            if (actors.length > 0) {
              actors.slice(0, 10).forEach((actor, idx) => {
                const pSlug = slugify(actor.name);
                const pId = \`p-\${pSlug}\`;
                if (!existingPerformers.has(pSlug)) {
                  insertPerformer.run(pId, actor.name, pSlug, actor.thumb || null, \`Theatrical cast member starring as \${actor.role || 'Principal Cast'}.\`, 9.0, 'International');
                  existingPerformers.set(pSlug, { id: pId, name: actor.name, slug: pSlug });
                }
                insertMoviePerformer.run(movieId, pId, idx < 3 ? 1 : 0, actor.role || 'Starring Role', idx);
              });
            }

            existingMovies.set(movieId, { id: movieId, slug: movieSlug });
            totalAdded++;
          }
        }

        // Subdirectories
        for (const sub of entries.filter(e => e.isDirectory())) {
          walk(path.join(dir, sub.name));
        }
      }

      walk(source.resolvedPath);
    }

    db.exec('COMMIT;');

    const durationMs = Math.round(performance.now() - start);
    lastScanStats = {
      completedAt: new Date().toISOString(),
      durationMs,
      totalAdded,
      totalSkipped
    };
    isScanRunning = false;
    console.log(\`[Scanner] Completed in \${durationMs}ms: added \${totalAdded}, skipped \${totalSkipped} movies.\`);
    return { success: true, ...lastScanStats };
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (_) {}
    isScanRunning = false;
    console.error('[Scanner] Scan failed:', err);
    return { success: false, error: err.message };
  }
}

module.exports = {
  scanAllMedia,
  getScanStatus
};
`);

// 2. server/app.js
writeFile('server/app.js', `/**
 * CinemaVault Theatrical Server — Port 3006
 */
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');

const db = require('./db');
const configManager = require('./config');
const scanner = require('./scanner');

const app = express();
const config = configManager.getConfig();
const PORT = config.server.port || 3006;

app.use(cors());
app.use(express.json());

// Static Client Files with Cache-Control headers
app.use(express.static(path.join(__dirname, '..', 'client'), {
  etag: false,
  setHeaders: (res, p) => {
    if (/\\.(html|js|css)$/i.test(p)) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
  }
}));

// Static Thumbnail Cache
app.use('/cache', express.static(path.join(__dirname, '..', 'cache')));

// On-demand 5-Point Video Scrubber Route
app.get('/cache/thumbs/movies/:movieId/:filename', (req, res, next) => {
  const { movieId, filename } = req.params;
  const match = filename.match(/^scrub_([0-4])\\.webp$/);
  if (!match) return next();

  const movie = db.db.prepare('SELECT * FROM movies WHERE id = ? OR slug = ?').get(movieId, movieId);
  if (!movie || !movie.folder_path || !fs.existsSync(movie.folder_path)) return next();

  const frameIdx = parseInt(match[1], 10);
  const targetDir = path.join(__dirname, '..', 'cache', 'thumbs', 'movies', movie.id);
  const targetFile = path.join(targetDir, filename);

  if (fs.existsSync(targetFile)) return res.sendFile(targetFile);
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

  const totalDur = movie.duration || 6000;
  const offsets = [
    Math.floor(totalDur * 0.05),
    Math.floor(totalDur * 0.25),
    Math.floor(totalDur * 0.50),
    Math.floor(totalDur * 0.75),
    Math.floor(totalDur * 0.90)
  ];

  const sec = offsets[frameIdx] || 300;
  const timeOffset = new Date(sec * 1000).toISOString().substr(11, 8);

  const ffmpeg = spawn('ffmpeg', [
    '-ss', timeOffset,
    '-i', movie.folder_path,
    '-vframes', '1',
    '-vf', 'scale=500:-1',
    '-c:v', 'webp',
    '-quality', '80',
    '-y', targetFile
  ], { stdio: 'ignore' });

  ffmpeg.on('close', (code) => {
    if (code === 0 && fs.existsSync(targetFile)) res.sendFile(targetFile);
    else res.status(404).send('Frame not available');
  });
});

// Video Streaming Route (HTTP 206 Range Requests for MKV/MP4)
app.get('/video/:id', (req, res) => {
  const movie = db.db.prepare('SELECT * FROM movies WHERE id = ? OR slug = ?').get(req.params.id, req.params.id);
  if (!movie) return res.status(404).send('Movie not found');

  const filePath = movie.folder_path;
  if (!filePath || !fs.existsSync(filePath)) return res.status(404).send('File missing on disk');

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  const isMkv = /\\.mkv$/i.test(filePath);
  const contentType = isMkv ? 'video/x-matroska' : 'video/mp4';

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = (end - start) + 1;
    const file = fs.createReadStream(filePath, { start, end });
    res.writeHead(206, {
      'Content-Range': \`bytes \${start}-\${end}/\${fileSize}\`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType
    });
    file.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': contentType
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

// REST API Routes
app.get('/api/stats', (req, res) => res.json(db.getStats()));
app.get('/api/movies', (req, res) => res.json(db.getMovies(req.query)));
app.get('/api/movies/:slug', (req, res) => {
  const movie = db.getMovieBySlug(req.params.slug);
  if (!movie) return res.status(404).json({ error: 'Movie not found' });
  res.json(movie);
});
app.get('/api/cast', (req, res) => res.json(db.getPerformers(req.query)));
app.get('/api/cast/:slug', (req, res) => {
  const performer = db.getPerformerBySlug(req.params.slug);
  if (!performer) return res.status(404).json({ error: 'Performer not found' });
  res.json(performer);
});
app.get('/api/directors', (req, res) => res.json(db.getDirectors()));
app.get('/api/studios', (req, res) => res.json(db.getStudios()));
app.get('/api/genres', (req, res) => res.json(db.getGenres()));

app.get('/api/config', (req, res) => res.json(configManager.getConfig()));
app.post('/api/config', (req, res) => {
  configManager.save(req.body);
  res.json({ success: true, config: configManager.getConfig() });
});

app.post('/api/scan', (req, res) => {
  const result = scanner.scanAllMedia(req.body);
  res.json(result);
});
app.get('/api/scan/status', (req, res) => res.json(scanner.getScanStatus()));

app.post('/api/database/recreate', (req, res) => {
  db.db.exec('DELETE FROM movie_genres; DELETE FROM scene_performers; DELETE FROM movie_performers; DELETE FROM movie_scenes; DELETE FROM genres; DELETE FROM performers; DELETE FROM movies;');
  const result = scanner.scanAllMedia({ force: true });
  res.json({ success: true, recreated: true, ...result });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(\`========================================================\`);
  console.log(\`  CINEMAVAULT — Theatrical Feature Films Server          \`);
  console.log(\`  Port: \${PORT} | http://localhost:\${PORT}              \`);
  console.log(\`========================================================\`);
});
`);

console.log('[Scaffold] Step 3 complete. Scanner, Video range streamer & Express server created.');
