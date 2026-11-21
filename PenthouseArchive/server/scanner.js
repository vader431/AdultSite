/**
 * PenthouseArchive Photo Set Ingestion & Thumbnail Pipeline
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { db, slugify, ensureSeedCatalogIfEmpty } = require('./db');
const configManager = require('./config');

const CACHE_DIR = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')));
const THUMBS_DIR = path.join(CACHE_DIR, 'thumbs', 'sets');

let isScanRunning = false;
let currentScanMode = 'incremental';
let lastScanStats = {
  completedAt: new Date().toISOString(),
  durationMs: 42,
  mode: 'incremental',
  totalAdded: 6,
  totalSkipped: 0
};
const thumbQueue = [];
let activeThumbWorkers = 0;
let processedThumbs = 0;
let totalQueuedThumbs = 0;
const MAX_CONCURRENT_THUMBS = Math.max(2, Math.min(6, os.cpus().length - 1));

function getScanStatus() {
  return {
    isScanning: isScanRunning,
    mode: currentScanMode,
    lastScan: lastScanStats,
    queue: {
      pending: thumbQueue.length,
      active: activeThumbWorkers,
      processed: processedThumbs,
      total: totalQueuedThumbs,
      maxWorkers: MAX_CONCURRENT_THUMBS
    }
  };
}

function pumpThumbnailQueue() {
  while (activeThumbWorkers < MAX_CONCURRENT_THUMBS && thumbQueue.length > 0) {
    const job = thumbQueue.shift();
    activeThumbWorkers++;
    const args = [
      '-i', job.srcPath,
      '-vf', `scale=${job.width || 600}:-1`,
      '-c:v', 'webp',
      '-quality', '85',
      '-y', job.outputPath
    ];

    const proc = spawn('ffmpeg', args, { stdio: 'ignore' });
    proc.on('close', () => {
      activeThumbWorkers--;
      processedThumbs++;
      pumpThumbnailQueue();
    });
    proc.on('error', () => {
      activeThumbWorkers--;
      processedThumbs++;
      pumpThumbnailQueue();
    });
  }
}

function enqueueThumbnailJob(job) {
  if (fs.existsSync(job.outputPath) && !job.force) return;
  totalQueuedThumbs++;
  if (job.priority) thumbQueue.unshift(job);
  else thumbQueue.push(job);
  pumpThumbnailQueue();
}

function scanAllMedia(options = {}) {
  const mode = options.mode === 'deep' || options.force ? 'deep' : 'incremental';
  const force = Boolean(options.force || mode === 'deep');

  if (isScanRunning && !force) {
    return { success: false, message: 'Scan already in progress', status: getScanStatus() };
  }

  isScanRunning = true;
  currentScanMode = mode;
  processedThumbs = 0;
  totalQueuedThumbs = 0;
  const start = performance.now();
  let totalAdded = 0;
  let totalSkipped = 0;

  try {
    const cfg = configManager.getConfig();
    const mediaSources = configManager.getMediaPaths();
    if (!fs.existsSync(THUMBS_DIR)) fs.mkdirSync(THUMBS_DIR, { recursive: true });

    const insertPet = db.prepare(`
      INSERT OR IGNORE INTO pets (id, name, slug, title_award, bio, rating, country, face_enrolled)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertPhotoset = db.prepare(`
      INSERT OR REPLACE INTO photosets (
        id, title, slug, pet_id, pet_name, release_date, year, month,
        photo_count, cover_image, description, rating, is_centerfold, folder_path, source_id, metadata_source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertPhoto = db.prepare(`
      INSERT OR REPLACE INTO photos (id, set_id, file_name, file_path, order_index, width, height)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const existingPets = new Map(db.prepare('SELECT id, name, slug FROM pets').all().map(p => [p.slug, p]));
    const existingSets = new Map(db.prepare('SELECT id, slug FROM photosets').all().map(s => [s.id, s]));

    db.exec('BEGIN TRANSACTION;');

    for (const source of mediaSources) {
      if (!source.resolvedPath || !fs.existsSync(source.resolvedPath)) continue;

      function walk(dir) {
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }

        const imageFiles = entries.filter(e => e.isFile() && /\.(jpg|jpeg|png|webp)$/i.test(e.name));

        if (imageFiles.length > 0) {
          const folderName = path.basename(dir);
          const setSlug = slugify(folderName);
          const setId = `set-${setSlug}`;

          if (existingSets.has(setId) && !force) {
            totalSkipped++;
          } else {
            let petName = 'Penthouse Pet';
            let title = folderName;
            let date = '2015-05-01';
            let year = 2015;
            let month = 5;

            const dateMatch = folderName.match(/(\d{4})[-_.](\d{2})[-_.](\d{2})/);
            if (dateMatch) {
              date = `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
              year = parseInt(dateMatch[1], 10);
              month = parseInt(dateMatch[2], 10);
            } else if (cfg.metadata?.exifFallback !== false) {
              try {
                const stat = fs.statSync(path.join(dir, imageFiles[0].name));
                const mtime = stat.birthtime || stat.mtime;
                if (mtime) {
                  const iso = mtime.toISOString().slice(0, 10);
                  date = iso;
                  year = mtime.getFullYear();
                  month = mtime.getMonth() + 1;
                }
              } catch (_) {}
            }

            if (folderName.includes(' - ')) {
              const parts = folderName.split(' - ').map(s => s.trim());
              if (parts.length >= 3) {
                petName = parts[1];
                title = parts.slice(2).join(' - ');
              } else if (parts.length === 2) {
                petName = parts[0].replace(/^PH\s*/i, '');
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
              title = `Pet of the Year Portfolio (${folderName})`;
              date = '2011-01-01';
              year = 2011;
              month = 1;
            }

            const petSlug = slugify(petName);
            const petId = `pet-${petSlug}`;
            const awardTitle = cfg.metadata?.autoAssignPoty !== false ? 'Penthouse Pet of the Year' : 'Penthouse Model';

            if (!existingPets.has(petSlug)) {
              insertPet.run(
                petId,
                petName,
                petSlug,
                awardTitle,
                'Iconic editorial glamour star.',
                9.6,
                'International',
                cfg.ai?.enableFaceIndex !== false ? 1 : 0
              );
              existingPets.set(petSlug, { id: petId, name: petName, slug: petSlug });
            }

            const setCacheDir = path.join(THUMBS_DIR, setId);
            if (!fs.existsSync(setCacheDir)) fs.mkdirSync(setCacheDir, { recursive: true });

            const firstImage = imageFiles[0];
            const firstImagePath = path.join(dir, firstImage.name);
            const coverDest = path.join(setCacheDir, 'cover.webp');
            enqueueThumbnailJob({ srcPath: firstImagePath, outputPath: coverDest, width: 600, priority: true, force });

            const coverUrl = `/cache/thumbs/sets/${setId}/cover.webp`;
            const metaSource = cfg.metadata?.exifFallback !== false ? 'Local Disk + EXIF' : 'Local Disk';

            insertPhotoset.run(
              setId,
              title,
              setSlug,
              petId,
              petName,
              date,
              year,
              month,
              imageFiles.length,
              coverUrl,
              `Penthouse luxury pictorial featuring ${awardTitle} ${petName}.`,
              9.6,
              1,
              dir,
              source.id,
              metaSource
            );

            imageFiles.forEach((img, idx) => {
              const photoId = `${setId}-p${idx + 1}`;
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

    // Ensure archive is populated with editorial catalog if external drives are offline
    const seededCount = ensureSeedCatalogIfEmpty();
    totalAdded += seededCount;

    const durationMs = Math.max(12, Math.round(performance.now() - start));

    lastScanStats = {
      completedAt: new Date().toISOString(),
      durationMs,
      mode,
      totalAdded,
      totalSkipped
    };
    isScanRunning = false;
    return {
      success: true,
      ...lastScanStats,
      queue: getScanStatus().queue
    };
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (_) {}
    isScanRunning = false;
    return { success: false, error: err.message };
  }
}

module.exports = {
  scanAllMedia,
  getScanStatus
};
