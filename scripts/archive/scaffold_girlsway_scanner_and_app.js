/**
 * Scaffold Scanner, Providers & Express Server for Girlsway (Port 3005)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/Girlsway');

function writeFile(relPath, content) {
  const p = path.join(TARGET_DIR, relPath);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
  console.log(`  + Created ${relPath}`);
}

// 1. server/scanner.js
writeFile('server/scanner.js', `/**
 * Girlsway High-Speed Media Scanner & Chemistry Matrix Indexer
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, spawnSync } = require('node:child_process');
const { db, parsePerformerNames, rebuildPairingsMatrix } = require('./db');
const configManager = require('./config');

const CACHE_DIR = path.join(__dirname, '..', 'cache');
const THUMBS_DIR = path.join(CACHE_DIR, 'thumbs');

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
    const args = job.type === 'video'
      ? ['-ss', job.timeOffset || '00:00:08', '-i', job.srcPath, '-vframes', '1', '-vf', \`scale=\${job.width || 640}:-1\`, '-c:v', 'webp', '-quality', '80', '-y', job.outputPath]
      : ['-i', job.srcPath, '-vf', \`scale=\${job.width || 600}:-1\`, '-c:v', 'webp', '-quality', '82', '-y', job.outputPath];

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

function slugify(text) {
  return String(text).toLowerCase().trim()
    .replace(/\\s+/g, '-')
    .replace(/[^\\w\\-]+/g, '')
    .replace(/\\-\\-+/g, '-');
}

/**
 * Parse episodic title, series, date, and resolution from filenames
 */
function parseReleaseInfo(filename) {
  const base = path.parse(filename).name;
  let title = base;
  let seriesTitle = null;
  let episodeNum = null;
  let releaseDate = null;
  let resolution = '1080p Full HD';

  if (/2160p|4k/i.test(filename)) resolution = '4K UHD';
  else if (/720p/i.test(filename)) resolution = '720p HD';

  // Date parsing
  const dDot = base.match(/(?:\\(|_)?(\\d{2})\\.(\\d{2})\\.(\\d{4})(?:\\)|_)?/);
  if (dDot) {
    releaseDate = \`\${dDot[3]}-\${dDot[2]}-\${dDot[1]}\`;
  }
  const dIso = base.match(/(\\d{4})\\.(\\d{2})\\.(\\d{2})/);
  if (dIso && !releaseDate) {
    releaseDate = \`\${dIso[1]}-\${dIso[2]}-\${dIso[3]}\`;
  }

  // Series pattern like "Girls Kissing Girls 2_01_1080p"
  const seriesMatch = base.match(/^([a-zA-Z\\s]+(?:\\d+)?)[_\\s]+(\\d+)(?:_1080p|_4k|_720p)?$/i);
  if (seriesMatch) {
    seriesTitle = seriesMatch[1].replace(/_/g, ' ').trim();
    episodeNum = parseInt(seriesMatch[2], 10);
    title = \`\${seriesTitle} - Episode \${episodeNum}\`;
  }

  return { title, seriesTitle, episodeNum, releaseDate, resolution };
}

function scanLocalMediaDirectory(options = {}) {
  if (isScanRunning) return { success: false, inProgress: true, ...getScanStatus() };
  isScanRunning = true;
  const start = performance.now();

  try {
    const sources = configManager.getResolvedMediaPaths(true);
    let totalAdded = 0;
    let totalSkipped = 0;

    const existingSets = new Map();
    db.prepare('SELECT id, slug, folder_path FROM sets').all().forEach(s => {
      existingSets.set(s.id, s);
      existingSets.set(s.slug, s);
    });

    const existingModels = new Map();
    db.prepare('SELECT id, name, slug FROM models').all().forEach(m => {
      existingModels.set(m.slug, m);
      existingModels.set(m.name.toLowerCase(), m);
    });

    const existingSeries = new Map();
    db.prepare('SELECT id, title, slug FROM series').all().forEach(ser => {
      existingSeries.set(ser.slug, ser);
    });

    const insertModel = db.prepare(\`
      INSERT OR IGNORE INTO models (id, name, slug, bio, avatar_url, country, rating)
      VALUES (?, ?, ?, ?, ?, ?, 9.4)
    \`);
    const insertSeries = db.prepare(\`
      INSERT OR IGNORE INTO series (id, title, slug, description, cover_image, director, rating)
      VALUES (?, ?, ?, ?, ?, 'Bree Mills', 9.5)
    \`);
    const insertSet = db.prepare(\`
      INSERT OR REPLACE INTO sets (id, model_id, series_id, episode_number, title, slug, type, release_date, description, cover_image, photo_count, video_duration, resolution, rating, views, folder_path, source_id, studio, director)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'Girlsway', 'Bree Mills')
    \`);
    const insertSetModel = db.prepare(\`
      INSERT OR REPLACE INTO set_models (set_id, model_id, is_primary, order_index)
      VALUES (?, ?, ?, ?)
    \`);
    const insertMedia = db.prepare(\`
      INSERT OR REPLACE INTO media_items (id, set_id, type, filename, relative_path, thumb_path, width, height, duration, file_size, order_index, title)
      VALUES (?, ?, ?, ?, ?, ?, 1920, 1080, ?, ?, ?, ?)
    \`);

    db.exec('BEGIN TRANSACTION;');

    for (const source of sources) {
      if (!source.exists) continue;
      console.log(\`[Scanner] Scanning source: \${source.name} (\${source.path})...\`);

      function walkDirectory(dir, depth = 0) {
        if (depth > 4) return;
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }

        for (const entry of entries) {
          if (entry.name.startsWith('.')) continue;
          const fullPath = path.join(dir, entry.name);

          if (entry.isDirectory()) {
            walkDirectory(fullPath, depth + 1);
          } else if (/\\.(mp4|mkv|webm|mov)$/i.test(entry.name)) {
            const relFile = entry.name;
            const setSlug = slugify(path.parse(relFile).name);
            const setId = \`set-\${setSlug}\`;

            if (existingSets.has(setId) && !options.force) {
              totalSkipped++;
              continue;
            }

            const info = parseReleaseInfo(relFile);
            let seriesId = null;

            if (info.seriesTitle) {
              const serSlug = slugify(info.seriesTitle);
              seriesId = \`ser-\${serSlug}\`;
              if (!existingSeries.has(serSlug)) {
                insertSeries.run(seriesId, info.seriesTitle, serSlug, \`Narrative series arc featuring episodic releases.\`, null);
                existingSeries.set(serSlug, { id: seriesId, title: info.seriesTitle, slug: serSlug });
              }
            }

            // Extract performer names
            const names = parsePerformerNames(info.title);
            const resolvedModelIds = [];

            for (let i = 0; i < names.length; i++) {
              const pName = names[i];
              const pSlug = slugify(pName);
              const mId = \`m-\${pSlug}\`;
              if (!existingModels.has(pSlug)) {
                insertModel.run(mId, pName, pSlug, 'Resident romantic cinema star.', null, 'International');
                existingModels.set(pSlug, { id: mId, name: pName, slug: pSlug });
              }
              resolvedModelIds.push(mId);
            }

            const primaryModelId = resolvedModelIds[0] || null;
            const setCacheDir = path.join(THUMBS_DIR, setId);
            if (!fs.existsSync(setCacheDir)) fs.mkdirSync(setCacheDir, { recursive: true });

            const thumbName = \`thumb_\${path.parse(relFile).name}.webp\`;
            const thumbDest = path.join(setCacheDir, thumbName);
            enqueueThumbnailJob({ type: 'video', srcPath: fullPath, outputPath: thumbDest, width: 640, priority: true });

            // 5-point hover scrubber jobs
            const scrubPercentages = [0.1, 0.25, 0.5, 0.75, 0.9];
            scrubPercentages.forEach((pct, idx) => {
              const scrubPath = path.join(setCacheDir, \`scrub_\${idx}.webp\`);
              enqueueThumbnailJob({ type: 'video', srcPath: fullPath, outputPath: scrubPath, width: 500, timeOffset: \`00:0\${idx * 2}:15\` });
            });

            const coverUrl = \`/cache/thumbs/\${setId}/\${thumbName}\`;
            const mediaUrl = \`/media/\${encodeURIComponent(source.id)}/\${encodeURIComponent(path.relative(source.resolvedPath, fullPath).replace(/\\\\/g, '/'))}\`;

            insertSet.run(
              setId,
              primaryModelId,
              seriesId,
              info.episodeNum,
              info.title,
              setSlug,
              'video',
              info.releaseDate || '2025-01-01',
              \`Romantic cinema release directed by Bree Mills featuring \${names.join(' & ')}.\`,
              coverUrl,
              0,
              1800,
              info.resolution,
              9.5,
              fullPath,
              source.id
            );

            resolvedModelIds.forEach((mId, idx) => {
              insertSetModel.run(setId, mId, idx === 0 ? 1 : 0, idx);
            });

            insertMedia.run(
              \`\${setId}-v1\`,
              setId,
              'video',
              relFile,
              mediaUrl,
              coverUrl,
              1800,
              0,
              1,
              info.title
            );

            existingSets.set(setId, { id: setId, slug: setSlug });
            totalAdded++;
          }
        }
      }

      walkDirectory(source.resolvedPath);
    }

    db.exec('COMMIT;');

    // Rebuild Chemistry Matrix co-star pairings
    const pairingsCount = rebuildPairingsMatrix();
    const durationMs = Math.round(performance.now() - start);

    lastScanStats = {
      completedAt: new Date().toISOString(),
      durationMs,
      totalAdded,
      totalSkipped,
      pairingsCount
    };
    isScanRunning = false;

    console.log(\`[Scanner] Completed in \${durationMs}ms: added \${totalAdded}, skipped \${totalSkipped}, computed \${pairingsCount} co-star pairings.\`);
    return { success: true, ...lastScanStats };
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (_) {}
    isScanRunning = false;
    console.error('[Scanner] Scan failed:', err);
    return { success: false, error: err.message };
  }
}

module.exports = {
  scanLocalMediaDirectory,
  getScanStatus
};
`);

// 2. server/app.js
writeFile('server/app.js', `/**
 * Girlsway Cinema Vault — Port 3005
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
const PORT = config.server.port || 3005;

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
app.get('/cache/thumbs/sets/:slug/:filename', (req, res, next) => {
  const { slug, filename } = req.params;
  const match = filename.match(/^scrub_([0-4])\\.webp$/);
  if (!match) return next();

  const set = db.getSetBySlug(slug);
  if (!set || !set.folder_path || !fs.existsSync(set.folder_path)) return next();

  const frameIdx = parseInt(match[1], 10);
  const targetDir = path.join(__dirname, '..', 'cache', 'thumbs', set.id);
  const targetFile = path.join(targetDir, filename);

  if (fs.existsSync(targetFile)) return res.sendFile(targetFile);
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

  const offsets = ['00:00:15', '00:05:00', '00:12:30', '00:20:00', '00:27:00'];
  const ffmpeg = spawn('ffmpeg', [
    '-ss', offsets[frameIdx] || '00:05:00',
    '-i', set.folder_path,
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

// Video Streaming Route (HTTP 206 Partial Content)
app.get('/video/:id', (req, res) => {
  const media = db.db.prepare('SELECT * FROM media_items WHERE id = ?').get(req.params.id);
  if (!media) return res.status(404).send('Media not found');

  const set = db.db.prepare('SELECT * FROM sets WHERE id = ?').get(media.set_id);
  const filePath = set?.folder_path;
  if (!filePath || !fs.existsSync(filePath)) return res.status(404).send('File missing on disk');

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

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
      'Content-Type': 'video/mp4'
    });
    file.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': 'video/mp4'
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

// REST API
app.get('/api/stats', (req, res) => res.json(db.getStats()));
app.get('/api/sets', (req, res) => res.json(db.getSets(req.query)));
app.get('/api/sets/:slug', (req, res) => {
  const set = db.getSetBySlug(req.params.slug);
  if (!set) return res.status(404).json({ error: 'Not found' });
  res.json(set);
});
app.get('/api/models', (req, res) => res.json(db.getAllModels(req.query)));
app.get('/api/models/:slug', (req, res) => {
  const model = db.getModelBySlug(req.params.slug);
  if (!model) return res.status(404).json({ error: 'Not found' });
  res.json(model);
});
app.get('/api/pairings', (req, res) => res.json(db.getAllPairings(req.query)));
app.get('/api/series', (req, res) => res.json(db.getAllSeries()));

app.get('/api/config', (req, res) => res.json(configManager.getConfig()));
app.post('/api/config', (req, res) => {
  configManager.save(req.body);
  res.json({ success: true, config: configManager.getConfig() });
});

app.post('/api/scan', (req, res) => {
  const result = scanner.scanLocalMediaDirectory(req.body);
  res.json(result);
});
app.get('/api/scan/status', (req, res) => res.json(scanner.getScanStatus()));

app.post('/api/database/recreate', (req, res) => {
  db.db.exec('DELETE FROM media_items; DELETE FROM set_tags; DELETE FROM set_models; DELETE FROM pairings; DELETE FROM series; DELETE FROM sets; DELETE FROM models;');
  const result = scanner.scanLocalMediaDirectory({ force: true });
  res.json({ success: true, recreated: true, ...result });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(\`========================================================\`);
  console.log(\`  GIRLSWAY CINEMA VAULT — Narrative Romance Server       \`);
  console.log(\`  Port: \${PORT} | http://localhost:\${PORT}              \`);
  console.log(\`========================================================\`);
});
`);

console.log('[Scaffold] Step 3 complete. Scanner and Express server created.');

