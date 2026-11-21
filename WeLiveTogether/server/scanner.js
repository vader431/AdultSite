/**
 * WeLiveTogether Media Scanner & Roommate Ingestion Engine
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { db, slugify, rebuildPairingsMatrix } = require('./db');
const configManager = require('./config');

const CACHE_DIR = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')));
const THUMBS_DIR = path.join(CACHE_DIR, 'thumbs', 'scenes');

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
      '-ss', job.timeOffset || '00:03:00',
      '-i', job.srcPath,
      '-vframes', '1',
      '-vf', `scale=${job.width || 640}:-1`,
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

const ROOM_ROTATION = [
  { id: 'room-master-bed', name: 'Master Suite & Bed' },
  { id: 'room-pool-deck', name: 'Pool Deck & Loungers' },
  { id: 'room-living-couch', name: 'Living Room Couch' },
  { id: 'room-kitchen-bar', name: 'Kitchen Counter' },
  { id: 'room-spa-jacuzzi', name: 'Spa Bathroom & Jacuzzi' }
];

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

    const insertScene = db.prepare(`
      INSERT OR REPLACE INTO scenes (
        id, title, slug, release_date, duration, resolution, era, room_id, room_location,
        cover_image, description, rating, views, folder_path, source_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertRoommate = db.prepare(`
      INSERT OR IGNORE INTO roommates (id, name, slug, bio, rating)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertSceneRoommate = db.prepare(`
      INSERT OR REPLACE INTO scene_roommates (scene_id, roommate_id, is_primary, order_index)
      VALUES (?, ?, ?, ?)
    `);

    const existingRoommates = new Map(db.prepare('SELECT id, name, slug FROM roommates').all().map(r => [r.slug, r]));
    const existingScenes = new Map(db.prepare('SELECT id, slug FROM scenes').all().map(s => [s.id, s]));

    db.exec('BEGIN TRANSACTION;');

    let sceneCounter = 0;

    for (const source of mediaSources) {
      if (!fs.existsSync(source.resolvedPath)) continue;
      console.log(`[Scanner] Scanning source: ${source.name} (${source.resolvedPath})...`);

      function walk(dir) {
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }

        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(fullPath);
          } else if (entry.isFile() && /\.(mp4|mkv|m4v|webm)$/i.test(entry.name)) {
            const baseName = path.parse(entry.name).name;
            const sceneSlug = slugify(baseName);
            const sceneId = `scene-${sceneSlug}`;

            if (existingScenes.has(sceneId) && !options.force) {
              totalSkipped++;
              continue;
            }

            // Parse Date: YYYY-MM-DD
            let releaseDate = '2015-01-01';
            const dateMatch = baseName.match(/(\d{4}-\d{2}-\d{2})/);
            if (dateMatch) releaseDate = dateMatch[1];

            // Determine Era
            let era = 'Golden Loft Era (2013–2016)';
            if (releaseDate < '2013-06-10') era = 'Classic Era (2010–2013)';
            else if (releaseDate > '2016-08-01') era = 'Modern 1080p Era (2016–2020)';

            // Parse Roommates: names after date and before resolution
            let performerString = baseName.replace(/\d{4}-\d{2}-\d{2}/, '').replace(/1080p|720p|4k/gi, '').trim();
            const rawNames = performerString.split(',').map(s => s.trim()).filter(s => s.length > 2);

            // Assign Room in loft
            const assignedRoom = ROOM_ROTATION[sceneCounter % ROOM_ROTATION.length];
            sceneCounter++;

            // Cache Thumbnails
            const sceneCacheDir = path.join(THUMBS_DIR, sceneId);
            if (!fs.existsSync(sceneCacheDir)) fs.mkdirSync(sceneCacheDir, { recursive: true });

            const coverDest = path.join(sceneCacheDir, 'cover.webp');
            enqueueThumbnailJob({ srcPath: fullPath, outputPath: coverDest, width: 640, timeOffset: '00:03:00', priority: true });

            // 5-Point Hover Scrubber
            const scrubOffsets = ['00:01:00', '00:06:00', '00:14:00', '00:22:00', '00:30:00'];
            scrubOffsets.forEach((offset, idx) => {
              const scrubPath = path.join(sceneCacheDir, `scrub_${idx}.webp`);
              enqueueThumbnailJob({ srcPath: fullPath, outputPath: scrubPath, width: 500, timeOffset: offset });
            });

            const coverUrl = `/cache/thumbs/scenes/${sceneId}/cover.webp`;

            // Insert Scene
            const title = rawNames.length > 0
              ? `${rawNames.join(' & ')} (${releaseDate})`
              : baseName;

            insertScene.run(
              sceneId,
              title,
              sceneSlug,
              releaseDate,
              2100,
              '1080p Full HD',
              era,
              assignedRoom.id,
              assignedRoom.name,
              coverUrl,
              `Miami penthouse reality loft encounter featuring roommates ${rawNames.join(' & ')} in the ${assignedRoom.name}.`,
              9.5,
              0,
              fullPath,
              source.id
            );

            // Ingest Roommates
            rawNames.forEach((name, idx) => {
              const rSlug = slugify(name);
              const rId = `rm-${rSlug}`;
              if (!existingRoommates.has(rSlug)) {
                insertRoommate.run(rId, name, rSlug, 'Miami Penthouse Resident Roommate.', 9.5);
                existingRoommates.set(rSlug, { id: rId, name, slug: rSlug });
              }
              insertSceneRoommate.run(sceneId, rId, idx === 0 ? 1 : 0, idx);
            });

            existingScenes.set(sceneId, { id: sceneId, slug: sceneSlug });
            totalAdded++;
          }
        }
      }

      walk(source.resolvedPath);
    }

    db.exec('COMMIT;');

    const pairCount = rebuildPairingsMatrix();
    const durationMs = Math.round(performance.now() - start);

    lastScanStats = {
      completedAt: new Date().toISOString(),
      durationMs,
      totalAdded,
      totalSkipped,
      pairCount
    };
    isScanRunning = false;
    console.log(`[Scanner] Completed in ${durationMs}ms: added ${totalAdded}, skipped ${totalSkipped}, computed ${pairCount} roommate pairings.`);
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
