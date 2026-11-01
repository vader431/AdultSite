/**
 * PenthouseArchive Scaffolder — Step 3: Scanner, Media Server & Express App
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

// 1. server/scanner.js
writeFile('server/scanner.js', `/**
 * PenthouseArchive Photo Set Ingestion & Thumbnail Pipeline
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { db, slugify } = require('./db');
const configManager = require('./config');

const CACHE_DIR = path.join(__dirname, '..', 'cache');
const THUMBS_DIR = path.join(CACHE_DIR, 'thumbs', 'sets');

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
      '-i', job.srcPath,
      '-vf', \`scale=\${job.width || 600}:-1\`,
      '-c:v', 'webp',
      '-quality', '85',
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

    const insertPet = db.prepare(\`
      INSERT OR IGNORE INTO pets (id, name, slug, title_award, bio, rating, country)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    \`);

    const insertPhotoset = db.prepare(\`
      INSERT OR REPLACE INTO photosets (
        id, title, slug, pet_id, pet_name, release_date, year, month,
        photo_count, cover_image, description, rating, is_centerfold, folder_path, source_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    \`);

    const insertPhoto = db.prepare(\`
      INSERT OR REPLACE INTO photos (id, set_id, file_name, file_path, order_index, width, height)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    \`);

    const existingPets = new Map(db.prepare('SELECT id, name, slug FROM pets').all().map(p => [p.slug, p]));
    const existingSets = new Map(db.prepare('SELECT id, slug FROM photosets').all().map(s => [s.id, s]));

    db.exec('BEGIN TRANSACTION;');

    for (const source of mediaSources) {
      if (!fs.existsSync(source.resolvedPath)) continue;
      console.log(\`[Scanner] Scanning source: \${source.name} (\${source.resolvedPath})...\`);

      function walk(dir) {
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }

        const imageFiles = entries.filter(e => e.isFile() && /\\.(jpg|jpeg|png|webp)$/i.test(e.name));

        if (imageFiles.length > 0) {
          const folderName = path.basename(dir);
          const setSlug = slugify(folderName);
          const setId = \`set-\${setSlug}\`;

          if (existingSets.has(setId) && !options.force) {
            totalSkipped++;
          } else {
            // Parse pet name and title from folderName
            // e.g. "PH - Abigail Mac - Sexy Smart"
            // e.g. "Penthouse-Kendra Sunderland-Wood Nymph-2015-05-01"
            let petName = 'Penthouse Pet';
            let title = folderName;
            let date = '2015-05-01';
            let year = 2015;

            const dateMatch = folderName.match(/(\\d{4})[-_.](\\d{2})[-_.](\\d{2})/);
            if (dateMatch) {
              date = \`\${dateMatch[1]}-\${dateMatch[2]}-\${dateMatch[3]}\`;
              year = parseInt(dateMatch[1], 10);
            }

            if (folderName.includes(' - ')) {
              const parts = folderName.split(' - ').map(s => s.trim());
              if (parts.length >= 3) {
                petName = parts[1];
                title = parts.slice(2).join(' - ');
              } else if (parts.length === 2) {
                petName = parts[0].replace(/^PH\\s*/i, '');
                title = parts[1];
              }
            } else if (folderName.includes('-')) {
              const parts = folderName.split('-').map(s => s.trim());
              if (parts.length >= 3) {
                petName = parts[1];
                title = parts[2];
              }
            } else if (dir.includes('Nikki Benz')) {
              petName = 'Nikki Benz';
              title = \`Pet of the Year Portfolio (\${folderName})\`;
              date = '2011-01-01';
              year = 2011;
            }

            const petSlug = slugify(petName);
            const petId = \`pet-\${petSlug}\`;

            if (!existingPets.has(petSlug)) {
              insertPet.run(petId, petName, petSlug, 'Penthouse Pet of the Year', 'Iconic editorial glamour star.', 9.6, 'International');
              existingPets.set(petSlug, { id: petId, name: petName, slug: petSlug });
            }

            // Thumbnail
            const setCacheDir = path.join(THUMBS_DIR, setId);
            if (!fs.existsSync(setCacheDir)) fs.mkdirSync(setCacheDir, { recursive: true });

            const firstImage = imageFiles[0];
            const firstImagePath = path.join(dir, firstImage.name);
            const coverDest = path.join(setCacheDir, 'cover.webp');
            enqueueThumbnailJob({ srcPath: firstImagePath, outputPath: coverDest, width: 600, priority: true });

            const coverUrl = \`/cache/thumbs/sets/\${setId}/cover.webp\`;

            insertPhotoset.run(
              setId,
              title,
              setSlug,
              petId,
              petName,
              date,
              year,
              1,
              imageFiles.length,
              coverUrl,
              \`Penthouse luxury pictorial featuring Pet of the Year \${petName}.\`,
              9.6,
              1,
              dir,
              source.id
            );

            // Ingest all photos
            imageFiles.forEach((img, idx) => {
              const photoId = \`\${setId}-p\${idx + 1}\`;
              insertPhoto.run(photoId, setId, img.name, path.join(dir, img.name), idx, 1920, 1080);
            });

            existingSets.set(setId, { id: setId, slug: setSlug });
            totalAdded++;
          }
        }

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
    console.log(\`[Scanner] Completed in \${durationMs}ms: added \${totalAdded}, skipped \${totalSkipped} photo sets.\`);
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
 * PenthouseArchive Theatrical Atelier Server — Port 3010
 */
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');

const db = require('./db');
const configManager = require('./config');
const scanner = require('./scanner');

const app = express();
const config = configManager.getConfig();
const PORT = config.server.port || 3010;

app.use(cors());
app.use(express.json());

// Static Client Files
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

// Serve High-Res Original Photos
app.get('/media/photo/:photoId', (req, res) => {
  const photo = db.db.prepare('SELECT * FROM photos WHERE id = ?').get(req.params.photoId);
  if (!photo || !photo.file_path || !fs.existsSync(photo.file_path)) {
    return res.status(404).send('Photo not found on disk');
  }
  res.sendFile(photo.file_path);
});

// REST API
app.get('/api/stats', (req, res) => res.json(db.getStats()));
app.get('/api/photosets', (req, res) => res.json(db.getPhotosets(req.query)));
app.get('/api/photosets/:slug', (req, res) => {
  const photoset = db.getPhotosetBySlug(req.params.slug);
  if (!photoset) return res.status(404).json({ error: 'Photo set not found' });
  res.json(photoset);
});
app.get('/api/pets', (req, res) => res.json(db.getPets(req.query)));
app.get('/api/pets/:slug', (req, res) => {
  const pet = db.getPetBySlug(req.params.slug);
  if (!pet) return res.status(404).json({ error: 'Pet not found' });
  res.json(pet);
});
app.get('/api/calendar', (req, res) => res.json(db.getCalendar()));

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
  db.db.exec('DELETE FROM photos; DELETE FROM photosets; DELETE FROM pets;');
  const result = scanner.scanAllMedia({ force: true });
  res.json({ success: true, recreated: true, ...result });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(\`========================================================\`);
  console.log(\`  PENTHOUSE GOLD — Legacy Pet & Atelier Server           \`);
  console.log(\`  Port: \${PORT} | http://localhost:\${PORT}              \`);
  console.log(\`========================================================\`);
});
`);

console.log('[Scaffold] Step 3 complete. Scanner and Express server created.');

