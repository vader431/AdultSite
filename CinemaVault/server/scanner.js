/**
 * CinemaVault High-Speed Theatrical Feature Scanner & NFO Parser
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, spawnSync } = require('node:child_process');
const { db, slugify } = require('./db');
const configManager = require('./config');

const CACHE_DIR = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')));
const THUMBS_DIR = path.join(CACHE_DIR, 'thumbs', 'movies');

let isScanRunning = false;
let lastScanStats = null;
const thumbQueue = [];
let activeThumbWorkers = 0;
const MAX_CONCURRENT_THUMBS = Math.max(2, Math.min(6, os.cpus().length - 1));

function probeVideoDurationSeconds(videoPath) {
  try {
    const res = spawnSync('ffprobe', [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      videoPath
    ], { encoding: 'utf8', timeout: 15000 });
    if (res.status !== 0 || !res.stdout) return 0;
    const data = JSON.parse(res.stdout);
    const dur = parseFloat(data.format?.duration || 0);
    return dur > 0 ? Math.round(dur) : 0;
  } catch (_) {
    return 0;
  }
}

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
      '-vf', `scale=${job.width || 500}:-1`,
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
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\/${tag}>`, 'i'));
  return m ? m[1].trim() : null;
}

function extractAllNfoTags(xml, tag) {
  const matches = [];
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\/${tag}>`, 'gi');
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

    const insertMovie = db.prepare(`
      INSERT OR REPLACE INTO movies (
        id, title, original_title, slug, director, studio, release_year, release_date,
        duration, synopsis, tagline, poster_image, backdrop_image, box_back_image,
        rating, votes, awards, resolution, folder_path, video_file, source_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertScene = db.prepare(`
      INSERT OR REPLACE INTO movie_scenes (id, movie_id, scene_number, title, start_time, end_time, duration, synopsis, thumbnail_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertPerformer = db.prepare(`
      INSERT OR IGNORE INTO performers (id, name, slug, avatar_url, bio, rating, country)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMoviePerformer = db.prepare(`
      INSERT OR REPLACE INTO movie_performers (movie_id, performer_id, is_star, role_name, order_index)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertGenre = db.prepare(`
      INSERT OR IGNORE INTO genres (name, slug) VALUES (?, ?)
    `);

    const insertMovieGenre = db.prepare(`
      INSERT OR REPLACE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)
    `);

    const existingGenres = new Map(db.prepare('SELECT id, name, slug FROM genres').all().map(g => [g.slug, g]));
    const existingPerformers = new Map(db.prepare('SELECT id, name, slug FROM performers').all().map(p => [p.slug, p]));
    const existingMovies = new Map(db.prepare('SELECT id, slug FROM movies').all().map(m => [m.id, m]));

    db.exec('BEGIN TRANSACTION;');

    for (const source of mediaSources) {
      if (!fs.existsSync(source.resolvedPath)) continue;
      console.log(`[Scanner] Scanning source: ${source.name} (${source.resolvedPath})...`);

      function walk(dir) {
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }

        // Find primary video files in this folder (ignore sample files)
        const videoFiles = entries.filter(e => e.isFile() && /\.(mkv|mp4|m4v|webm|avi)$/i.test(e.name) && !/-sample/i.test(e.name));
        const nfoFiles = entries.filter(e => e.isFile() && /\.nfo$/i.test(e.name));

        if (videoFiles.length > 0) {
          for (const vFile of videoFiles) {
            const videoFullPath = path.join(dir, vFile.name);
            const baseName = path.parse(vFile.name).name;
            const movieSlug = slugify(baseName);
            const movieId = `mov-${movieSlug}`;

            if (existingMovies.has(movieId) && !options.force) {
              totalSkipped++;
              continue;
            }

            // Defaults
            let title = baseName.replace(/\s*\(\d{4}\).*/, '').trim();
            let originalTitle = title;
            let year = null;
            let plot = 'Theatrical feature presentation.';
            let tagline = null;
            let runtimeMins = 110;
            let exactDurationSecs = 0;
            let director = 'Theatrical Director';
            let studio = 'Cinema Feature';
            let rating = 8.5;
            let votes = 100;
            let resolution = /2160p|4k/i.test(vFile.name) ? '4K UHD' : (/720p/i.test(vFile.name) ? '720p HD' : '1080p Full HD');
            let actors = [];
            let movieGenres = ['Action', 'Drama'];

            // Parse year from filename e.g. "Double Impact (1991)"
            const yearMatch = baseName.match(/\((\d{4})\)/);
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
              const nfoDurationSec = extractNfoTag(nfoContent, 'durationinseconds');
              if (nfoDurationSec) exactDurationSecs = Math.round(parseFloat(nfoDurationSec) || 0);
              const nfoRuntime = extractNfoTag(nfoContent, 'runtime');
              if (nfoRuntime) runtimeMins = parseFloat(nfoRuntime) || runtimeMins;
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
            const localPoster = entries.find(e => e.isFile() && /(poster|cover)\.(jpg|jpeg|png|webp)$/i.test(e.name) || (e.name.includes(baseName) && /poster/i.test(e.name)));
            const localFanart = entries.find(e => e.isFile() && /fanart\.(jpg|jpeg|png|webp)$/i.test(e.name) || (e.name.includes(baseName) && /fanart/i.test(e.name)));

            if (localPoster) {
              try { fs.copyFileSync(path.join(dir, localPoster.name), posterDest.replace(/\.webp$/, path.extname(localPoster.name))); } catch (_) {}
            } else {
              enqueueThumbnailJob({ srcPath: videoFullPath, outputPath: posterDest, width: 450, timeOffset: '00:08:00', priority: true });
            }

            // 5-Point Hover Scrubber Jobs
            const scrubOffsets = ['00:02:00', '00:15:00', '00:35:00', '00:55:00', '01:20:00'];
            scrubOffsets.forEach((offset, idx) => {
              const scrubPath = path.join(movieCacheDir, `scrub_${idx}.webp`);
              enqueueThumbnailJob({ srcPath: videoFullPath, outputPath: scrubPath, width: 450, timeOffset: offset });
            });

            const posterUrl = `/cache/thumbs/movies/${movieId}/poster.webp`;
            const backdropUrl = localFanart ? `/cache/thumbs/movies/${movieId}/fanart.webp` : posterUrl;
            const durationSecs = exactDurationSecs > 0
              ? exactDurationSecs
              : (probeVideoDurationSeconds(videoFullPath) || Math.round(runtimeMins * 60));

            insertMovie.run(
              movieId,
              title,
              originalTitle,
              movieSlug,
              director,
              studio,
              year || 2020,
              year ? `${year}-01-01` : '2020-01-01',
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
              const sceneId = `${movieId}-scene-${c}`;
              insertScene.run(
                sceneId,
                movieId,
                c,
                `Act ${c}: Theatrical Sequence ${c}`,
                startT,
                endT,
                chapterDuration,
                `Dramatic feature scene segment covering minutes ${Math.floor(startT / 60)} through ${Math.floor(endT / 60)}.`,
                `/cache/thumbs/movies/${movieId}/scrub_${Math.min(4, c - 1)}.webp`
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
                const pId = `p-${pSlug}`;
                if (!existingPerformers.has(pSlug)) {
                  insertPerformer.run(pId, actor.name, pSlug, actor.thumb || null, `Theatrical cast member starring as ${actor.role || 'Principal Cast'}.`, 9.0, 'International');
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
    console.log(`[Scanner] Completed in ${durationMs}ms: added ${totalAdded}, skipped ${totalSkipped} movies.`);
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
