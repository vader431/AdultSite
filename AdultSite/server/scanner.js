const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, spawnSync } = require('node:child_process');
const { db, parsePerformerNames, syncLesbianCollectionForSet, syncSetStudioRatings } = require('./db');
const configManager = require('./config');
const metadataSync = require('./metadata_sync');
const providers = require('./providers');

const MEDIA_DIR = process.env.MEDIA_DIR || path.join(__dirname, '..', 'media');
const CACHE_DIR = process.env.CACHE_DIR || path.join(__dirname, '..', 'cache');
const THUMBS_DIR = process.env.THUMBS_DIR || path.join(CACHE_DIR, 'thumbs');

// Ensure directories exist
if (!fs.existsSync(MEDIA_DIR)) {
  try { fs.mkdirSync(MEDIA_DIR, { recursive: true }); } catch (_) {}
}
if (!fs.existsSync(CACHE_DIR)) {
  try { fs.mkdirSync(CACHE_DIR, { recursive: true }); } catch (_) {}
}
if (!fs.existsSync(THUMBS_DIR)) {
  try { fs.mkdirSync(THUMBS_DIR, { recursive: true }); } catch (_) {}
}

/**
 * Fast binary header reader for JPEG, PNG, and WebP images (< 0.1ms per file).
 * Distinguishes vertical portrait (height > width) vs horizontal landscape (width > height) photos.
 */
function parseImageBufferDimensions(buf) {
  if (!buf || buf.length < 24) return null;

  // 1. PNG: 89 50 4E 47 0D 0A 1A 0A + IHDR
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width > 0 && height > 0) return { width, height };
  }

  // 2. WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    const chunkType = buf.toString('ascii', 12, 16);
    if (chunkType === 'VP8 ' && buf.length >= 30) {
      const width = buf.readUInt16LE(26) & 0x3fff;
      const height = buf.readUInt16LE(28) & 0x3fff;
      if (width > 0 && height > 0) return { width, height };
    } else if (chunkType === 'VP8L' && buf.length >= 25) {
      const b0 = buf[21];
      const b1 = buf[22];
      const b2 = buf[23];
      const b3 = buf[24];
      const width = 1 + (((b1 & 0x3f) << 8) | b0);
      const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      if (width > 0 && height > 0) return { width, height };
    } else if (chunkType === 'VP8X' && buf.length >= 30) {
      const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      if (width > 0 && height > 0) return { width, height };
    }
  }

  // 3. JPEG: FF D8 ... SOF markers (C0, C1, C2, C3, C5, C6, C7, C9, CA, CB, CD, CE, CF)
  if (buf[0] === 0xFF && buf[1] === 0xD8) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xFF) {
        offset++;
        continue;
      }
      while (offset < buf.length && buf[offset] === 0xFF) offset++;
      if (offset >= buf.length) break;
      const marker = buf[offset];
      offset++;

      if (marker === 0xD8 || marker === 0xD9 || (marker >= 0xD0 && marker <= 0xD7) || marker === 0x01) {
        continue;
      }
      if (offset + 2 > buf.length) break;
      const segLen = buf.readUInt16BE(offset);
      if (segLen < 2) break;

      if (
        (marker >= 0xC0 && marker <= 0xC3) ||
        (marker >= 0xC5 && marker <= 0xC7) ||
        (marker >= 0xC9 && marker <= 0xCB) ||
        (marker >= 0xCD && marker <= 0xCF)
      ) {
        if (offset + 7 <= buf.length) {
          const height = buf.readUInt16BE(offset + 3);
          const width = buf.readUInt16BE(offset + 5);
          if (width > 0 && height > 0) return { width, height };
        }
        break;
      }
      offset += segLen;
    }
  }

  return null;
}

function getFastPhotoDimensions(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    try {
      const buf = Buffer.alloc(65536);
      const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
      const dims = parseImageBufferDimensions(buf.subarray(0, bytesRead));
      if (dims && dims.width > 0 && dims.height > 0) {
        return dims;
      }
    } finally {
      fs.closeSync(fd);
    }
  } catch (_) {}
  return { width: 3840, height: 2160 };
}

/**
 * Multi-Core Asynchronous Background Thumbnail Worker Pool
 * Prevents ffmpeg thumbnail generation from blocking the Node.js event loop or slowing down directory indexing.
 */
const THUMB_CONCURRENCY = Math.max(2, Math.min(8, os.cpus().length));
const thumbQueue = [];
const thumbQueuedPaths = new Set();
let activeThumbWorkers = 0;
let completedThumbCount = 0;
let lastScanStats = {
  lastScanAt: null,
  durationMs: 0,
  added: 0,
  merged: 0,
  skipped: 0
};

function pumpThumbQueue() {
  while (activeThumbWorkers < THUMB_CONCURRENCY && thumbQueue.length > 0) {
    const job = thumbQueue.shift();
    if (!job) break;

    if (fs.existsSync(job.outputPath)) {
      thumbQueuedPaths.delete(job.outputPath);
      completedThumbCount++;
      continue;
    }

    activeThumbWorkers++;
    const args = job.type === 'video'
      ? [
          '-y',
          '-threads', '2',
          '-ss', job.timeOffset || '00:00:05',
          '-i', job.srcPath,
          '-vframes', '1',
          '-vf', `scale=${job.width || 640}:-1:flags=lanczos`,
          '-compression_level', '3',
          '-q:v', '80',
          job.outputPath
        ]
      : [
          '-y',
          '-threads', '2',
          '-i', job.srcPath,
          '-vf', `scale=${job.width || 600}:-1:flags=lanczos`,
          '-compression_level', '3',
          '-q:v', '80',
          job.outputPath
        ];

    try {
      const child = spawn('ffmpeg', args, { stdio: 'ignore', windowsHide: true });
      const timer = setTimeout(() => {
        try { child.kill('SIGKILL'); } catch (_) {}
      }, 25000);

      const finish = () => {
        clearTimeout(timer);
        thumbQueuedPaths.delete(job.outputPath);
        activeThumbWorkers = Math.max(0, activeThumbWorkers - 1);
        completedThumbCount++;
        setImmediate(pumpThumbQueue);
      };

      child.on('close', finish);
      child.on('error', finish);
    } catch (_) {
      thumbQueuedPaths.delete(job.outputPath);
      activeThumbWorkers = Math.max(0, activeThumbWorkers - 1);
      setImmediate(pumpThumbQueue);
    }
  }
}

function enqueueThumbnailJob({ type = 'photo', srcPath, outputPath, width = 600, timeOffset = '00:00:05', priority = false }) {
  if (!srcPath || !outputPath) return false;
  if (fs.existsSync(outputPath)) return true;
  if (thumbQueuedPaths.has(outputPath)) return true;

  thumbQueuedPaths.add(outputPath);
  const job = { type, srcPath, outputPath, width, timeOffset };
  if (priority) {
    thumbQueue.unshift(job);
  } else {
    thumbQueue.push(job);
  }
  setImmediate(pumpThumbQueue);
  return true;
}

function getScanStatus() {
  return {
    isScanRunning,
    ...lastScanStats,
    thumbnailQueue: {
      concurrency: THUMB_CONCURRENCY,
      pending: thumbQueue.length,
      active: activeThumbWorkers,
      completed: completedThumbCount
    }
  };
}

/**
 * Generate a thumbnail from a video using ffmpeg (synchronous fallback for on-demand routes)
 */
function generateVideoThumbnail(videoPath, outputPath, timeOffset = '00:00:05') {
  try {
    if (fs.existsSync(outputPath)) return true;
    const res = spawnSync('ffmpeg', [
      '-y',
      '-threads', '2',
      '-ss', timeOffset,
      '-i', videoPath,
      '-vframes', '1',
      '-vf', 'scale=640:-1:flags=lanczos',
      '-compression_level', '3',
      '-q:v', '80',
      outputPath
    ], { stdio: 'ignore', timeout: 25000, windowsHide: true });
    return res.status === 0;
  } catch (err) {
    console.error('Error generating video thumbnail:', err);
    return false;
  }
}

/**
 * Generate a WebP thumbnail from an image using ffmpeg (synchronous fallback for on-demand routes)
 */
function generatePhotoThumbnail(imagePath, outputPath, width = 600) {
  try {
    if (fs.existsSync(outputPath)) return true;
    const res = spawnSync('ffmpeg', [
      '-y',
      '-threads', '2',
      '-i', imagePath,
      '-vf', `scale=${width}:-1:flags=lanczos`,
      '-compression_level', '3',
      '-q:v', '80',
      outputPath
    ], { stdio: 'ignore', timeout: 25000, windowsHide: true });
    return res.status === 0;
  } catch (err) {
    console.error('Error generating photo thumbnail:', err);
    return false;
  }
}

/**
 * Extract video metadata using ffprobe
 */
function getVideoMetadata(videoPath) {
  try {
    const res = spawnSync('ffprobe', [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      videoPath
    ], { encoding: 'utf8', timeout: 30000 });

    if (res.status !== 0 || !res.stdout) return null;
    const data = JSON.parse(res.stdout);
    const videoStream = (data.streams || []).find(s => s.codec_type === 'video');

    const duration = Math.round(parseFloat(data.format?.duration || videoStream?.duration || 0));
    const width = videoStream?.width || 1920;
    const height = videoStream?.height || 1080;
    const resolution = height >= 2160 ? '4K UHD' : height >= 1440 ? '2K QHD' : '1080p Full HD';

    return { duration, width, height, resolution };
  } catch (err) {
    console.error('Error extracting video metadata:', err);
    return null;
  }
}

function formatTimeSeconds(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Extracts 5 equidistant keyframe stills for video hover scrubber
 */
function generate5PointKeyframes(videoPath, setSlug, setId, durationSeconds = 60) {
  const points = [0.05, 0.20, 0.40, 0.60, 0.80];
  const relativePaths = [];

  const outDirs = [
    path.join(THUMBS_DIR, 'sets', setSlug),
    path.join(THUMBS_DIR, setId)
  ];

  outDirs.forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });

  points.forEach((pct, idx) => {
    const timeSec = Math.max(1, Math.floor(durationSeconds * pct));
    const filenameStandard = `scrub_${idx}.webp`;
    const filenamePct = `scrub_${idx * 20}.webp`;
    const primaryTarget = path.join(outDirs[0], filenameStandard);

    relativePaths.push(`/cache/thumbs/sets/${setSlug}/${filenameStandard}`);

    if (!fs.existsSync(primaryTarget)) {
      try {
        const timeFormatted = formatTimeSeconds(timeSec);
        spawnSync('ffmpeg', [
          '-y',
          '-ss', timeFormatted,
          '-i', videoPath,
          '-vframes', '1',
          '-vf', 'scale=640:-1:flags=lanczos',
          '-c:v', 'libwebp',
          '-q:v', '80',
          primaryTarget
        ], { stdio: 'ignore', timeout: 20000 });
      } catch (err) {
        console.error(`Error generating scrub keyframe ${idx} for ${setSlug}:`, err.message);
      }
    }

    if (fs.existsSync(primaryTarget)) {
      const mirrors = [
        path.join(outDirs[0], filenamePct),
        path.join(outDirs[1], filenameStandard),
        path.join(outDirs[1], filenamePct)
      ];
      mirrors.forEach(mirrorPath => {
        if (!fs.existsSync(mirrorPath)) {
          try { fs.copyFileSync(primaryTarget, mirrorPath); } catch (_) {}
        }
      });
    }
  });

  return relativePaths;
}

/**
 * Helper to slugify text
 */
function slugify(text) {
  return text.toString().toLowerCase().trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

/**
 * Seed initial sample catalog if empty
 */
function seedDemoDataIfEmpty() {
  if (process.env.DISABLE_DEMO === 'true' || process.env.SEED_DEMO === 'false') {
    return;
  }
  try {
    const config = configManager.getConfig();
    if (config && (config.disableDemo === true || config.seedDemo === false)) {
      return;
    }
  } catch (e) {}

  const count = db.prepare('SELECT COUNT(*) as count FROM sets').get().count;
  if (count > 0) return;

  console.log('⚡ Library is empty. Generating initial demo showcase data...');

  const insertModel = db.prepare(`
    INSERT INTO models (id, name, slug, bio, avatar_url, banner_url, measurements, country, birthdate, itc_rating, height, weight, ethnicity)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertSet = db.prepare(`
    INSERT INTO sets (id, model_id, set_number, title, slug, type, release_date, description, cover_image, photo_count, video_duration, resolution, rating, views, folder_path)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMedia = db.prepare(`
    INSERT INTO media_items (id, set_id, type, filename, relative_path, thumb_path, width, height, duration, file_size, order_index)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertTag = db.prepare(`INSERT OR IGNORE INTO tags (name, slug) VALUES (?, ?)`);
  const insertSetTag = db.prepare(`INSERT OR IGNORE INTO set_tags (set_id, tag_id) VALUES (?, ?)`);
  const insertSetModel = db.prepare(`INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary, order_index) VALUES (?, ?, 1, 0)`);

  const demoModels = [
    {
      id: 'm-elena',
      name: 'Elena Rostova',
      slug: 'elena-rostova',
      bio: 'Known for high-contrast cinematic solo sessions and studio lighting.',
      avatar_url: '/assets/demo/avatars/elena.webp',
      banner_url: '/assets/demo/banners/elena_banner.webp',
      measurements: '34D-24-35',
      country: 'Czech Republic',
      birthdate: '1998-04-12',
      itc_rating: 9.62,
      height: 172,
      weight: 54,
      ethnicity: 'Caucasian'
    },
    {
      id: 'm-scarlett',
      name: 'Scarlett Vance',
      slug: 'scarlett-vance',
      bio: 'Featured in extensive 4K 60fps macro close-up photo sets and slow-motion video captures.',
      avatar_url: '/assets/demo/avatars/scarlett.webp',
      banner_url: '/assets/demo/banners/scarlett_banner.webp',
      measurements: '32C-23-34',
      country: 'United States',
      birthdate: '2000-08-23',
      itc_rating: 9.74,
      height: 168,
      weight: 51,
      ethnicity: 'Caucasian'
    },
    {
      id: 'm-chloe',
      name: 'Chloe Noir',
      slug: 'chloe-noir',
      bio: 'Specialist in intimate natural light photography and Parisian studio sets.',
      avatar_url: '/assets/demo/avatars/chloe.webp',
      banner_url: '/assets/demo/banners/chloe_banner.webp',
      measurements: '34B-25-36',
      country: 'France',
      birthdate: '2001-03-15',
      itc_rating: 9.48,
      height: 165,
      weight: 49,
      ethnicity: 'Caucasian'
    },
    {
      id: 'm-aria',
      name: 'Aria Sterling',
      slug: 'aria-sterling',
      bio: 'Signature ultra-HD detail shoots, outdoor golden-hour portraiture, and solo video releases.',
      avatar_url: '/assets/demo/avatars/aria.webp',
      banner_url: '/assets/demo/banners/aria_banner.webp',
      measurements: '36D-26-37',
      country: 'United Kingdom',
      birthdate: '1999-11-05',
      itc_rating: 9.55,
      height: 170,
      weight: 52,
      ethnicity: 'Caucasian'
    }
  ];

  for (const m of demoModels) {
    insertModel.run(m.id, m.name, m.slug, m.bio, m.avatar_url, m.banner_url, m.measurements, m.country, m.birthdate, m.itc_rating, m.height, m.weight, m.ethnicity);
  }

  const tagsList = ['Close-up', '4K UHD', '60fps', 'Solo', 'Studio', 'Natural Light', 'Macro', 'Lingerie', 'Golden Hour'];
  const tagIds = {};
  for (const t of tagsList) {
    const slug = slugify(t);
    insertTag.run(t, slug);
    const row = db.prepare('SELECT id FROM tags WHERE slug = ?').get(slug);
    tagIds[t] = row.id;
  }

  const demoSets = [
    {
      id: 'set-001',
      model_id: 'm-scarlett',
      set_number: 142,
      title: '#142 Scarlett Vance',
      slug: 'scarlett-vance-velvet-midnight-142',
      type: 'photo',
      release_date: '2026-03-28',
      description: 'Extensive 85-photo studio collection shot on medium format digital with high-precision macro lens lighting.',
      cover_image: '/assets/demo/sets/set1_cover.webp',
      photo_count: 72,
      video_duration: 0,
      resolution: null,
      rating: 4.95,
      views: 1240,
      folder_path: 'scarlett_set_142',
      tags: ['Close-up', 'Solo', 'Studio', 'Macro']
    },
    {
      id: 'set-002',
      model_id: 'm-elena',
      set_number: 108,
      title: '#108 Elena Rostova',
      slug: 'elena-rostova-sunlight-shadows-108',
      type: 'video',
      release_date: '2026-03-25',
      description: '28-minute pristine 4K 60fps video capture highlighting natural movements, ambient audio, and crisp focus transitions.',
      cover_image: '/assets/demo/sets/set2_cover.webp',
      photo_count: 0,
      video_duration: 1680,
      resolution: '4K 60fps',
      rating: 4.98,
      views: 3120,
      folder_path: 'elena_set_108',
      tags: ['4K UHD', '60fps', 'Solo', 'Natural Light']
    },
    {
      id: 'set-003',
      model_id: 'm-chloe',
      set_number: 95,
      title: '#95 Chloe Noir',
      slug: 'chloe-noir-parisian-morning-95',
      type: 'photo',
      release_date: '2026-03-20',
      description: '104 high-resolution photo set featuring delicate silk lingerie and warm morning window lighting.',
      cover_image: '/assets/demo/sets/set3_cover.webp',
      photo_count: 104,
      video_duration: 0,
      resolution: null,
      rating: 4.92,
      views: 1890,
      folder_path: 'chloe_set_95',
      tags: ['Lingerie', 'Natural Light', 'Studio', 'Close-up']
    },
    {
      id: 'set-004',
      model_id: 'm-aria',
      set_number: 67,
      title: '#67 Aria Sterling',
      slug: 'aria-sterling-golden-horizon-67',
      type: 'hybrid',
      release_date: '2026-03-15',
      description: 'Dual release: 60 portrait and macro photo stills alongside a 15-minute 4K cinematic video segment.',
      cover_image: '/assets/demo/sets/set4_cover.webp',
      photo_count: 60,
      video_duration: 920,
      resolution: '4K 60fps',
      rating: 4.89,
      views: 2450,
      folder_path: 'aria_set_67',
      tags: ['Golden Hour', '4K UHD', '60fps', 'Macro', 'Solo']
    },
    {
      id: 'set-005',
      model_id: 'm-scarlett',
      set_number: 141,
      title: '#141 Scarlett Vance',
      slug: 'scarlett-vance-obsidian-lace-141',
      type: 'photo',
      release_date: '2026-03-02',
      description: 'Fine-art macro photography focusing on intimate textures, lace garments, and soft contrast.',
      cover_image: '/assets/demo/sets/set5_cover.webp',
      photo_count: 88,
      video_duration: 0,
      resolution: null,
      rating: 4.97,
      views: 1980,
      folder_path: 'scarlett_set_141',
      tags: ['Close-up', 'Macro', 'Lingerie', 'Studio']
    },
    {
      id: 'set-006',
      model_id: 'm-elena',
      set_number: 107,
      title: '#107 Elena Rostova',
      slug: 'elena-rostova-crimson-glow-107',
      type: 'video',
      release_date: '2026-02-22',
      description: 'Atmospheric neon-lit bedroom shoot in full 2160p with continuous high-definition camera tracking.',
      cover_image: '/assets/demo/sets/set6_cover.webp',
      photo_count: 0,
      video_duration: 1420,
      resolution: '4K UHD',
      rating: 4.91,
      views: 2840,
      folder_path: 'elena_set_107',
      tags: ['Studio', '4K UHD', 'Solo']
    }
  ];

  for (const s of demoSets) {
    insertSet.run(
      s.id, s.model_id, s.set_number, s.title, s.slug, s.type, s.release_date,
      s.description, s.cover_image, s.photo_count, s.video_duration, s.resolution,
      s.rating, s.views, s.folder_path
    );
    insertSetModel.run(s.id, s.model_id);

    for (const t of s.tags) {
      if (tagIds[t]) {
        insertSetTag.run(s.id, tagIds[t]);
      }
    }

    if (s.type === 'photo' || s.type === 'hybrid') {
      const count = s.photo_count || 30;
      for (let i = 1; i <= Math.min(count, 36); i++) {
        const num = String(i).padStart(3, '0');
        insertMedia.run(
          `${s.id}-p-${num}`,
          s.id,
          'photo',
          `img_${num}.jpg`,
          `/assets/demo/sets/${s.id}/img_${num}.webp`,
          `/assets/demo/sets/${s.id}/thumb_${num}.webp`,
          3840,
          2160,
          0,
          4200000,
          i
        );
      }
    }

    if (s.type === 'video' || s.type === 'hybrid') {
      insertMedia.run(
        `${s.id}-v-main`,
        s.id,
        'video',
        `video_main.mp4`,
        `/assets/demo/video/sample.mp4`,
        s.cover_image,
        3840,
        2160,
        s.video_duration || 1200,
        1850000000,
        0
      );
    }
  }

  console.log('✅ Demo showcase data initialized successfully.');
}

/**
 * Remove initial sample showcase sets & demo models from the archive
 */
function removeDemoShowcaseData() {
  const demoSetIds = ['set-001', 'set-002', 'set-003', 'set-004', 'set-005', 'set-006'];
  const demoModelIds = ['m-elena', 'm-scarlett', 'm-chloe', 'm-aria'];

  const setsPlaceholders = demoSetIds.map(() => '?').join(',');

  // Delete demo set tags, media items, and set models
  db.prepare(`
    DELETE FROM set_models 
    WHERE set_id IN (${setsPlaceholders}) 
       OR set_id IN (SELECT id FROM sets WHERE cover_image LIKE '/assets/demo/%')
  `).run(...demoSetIds);

  db.prepare(`
    DELETE FROM set_tags 
    WHERE set_id IN (${setsPlaceholders}) 
       OR set_id IN (SELECT id FROM sets WHERE cover_image LIKE '/assets/demo/%')
  `).run(...demoSetIds);

  db.prepare(`
    DELETE FROM media_items 
    WHERE set_id IN (${setsPlaceholders}) 
       OR set_id IN (SELECT id FROM sets WHERE cover_image LIKE '/assets/demo/%')
  `).run(...demoSetIds);

  // Delete demo sets
  const delSetsResult = db.prepare(`
    DELETE FROM sets 
    WHERE id IN (${setsPlaceholders}) 
       OR cover_image LIKE '/assets/demo/%'
  `).run(...demoSetIds);

  // Delete demo models only if they don't have any non-demo releases attached
  const modelsPlaceholders = demoModelIds.map(() => '?').join(',');
  const delModelsResult = db.prepare(`
    DELETE FROM models 
    WHERE (id IN (${modelsPlaceholders}) OR avatar_url LIKE '/assets/demo/%')
      AND id NOT IN (SELECT DISTINCT model_id FROM sets)
  `).run(...demoModelIds);

  // Remember in config.json that demo data was disabled so it doesn't re-seed
  try {
    const config = configManager.getConfig();
    config.disableDemo = true;
    configManager.save(config);
  } catch (err) {
    console.warn('Could not persist disableDemo flag to config.json:', err.message);
  }

  console.log(`🗑️ Removed demo showcase data: ${delSetsResult.changes} sets, ${delModelsResult.changes} models removed.`);
  return {
    deletedSets: delSetsResult.changes,
    deletedModels: delModelsResult.changes
  };
}

/**
 * Scan dedicated models directory (media/models/<model_slug>/profile.json + avatar.jpg)
 */
function scanModelsDirectory(source) {
  const modelsDir = path.join(source.resolvedPath, 'models');
  if (!fs.existsSync(modelsDir)) return;

  try {
    const entries = fs.readdirSync(modelsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const modelSlug = slugify(entry.name);
      const modelDir = path.join(modelsDir, entry.name);
      const profilePath = path.join(modelDir, 'profile.json');

      let profile = {};
      if (fs.existsSync(profilePath)) {
        try {
          profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
        } catch (e) {
          console.warn(`Could not parse profile.json for ${modelSlug}:`, e);
        }
      }

      let avatarUrl = profile.avatar_url || null;
      for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
        const avPath = path.join(modelDir, `avatar.${ext}`);
        if (fs.existsSync(avPath)) {
          avatarUrl = `/media/${encodeURIComponent(source.id)}/models/${encodeURIComponent(entry.name)}/avatar.${ext}`;
          break;
        }
      }

      let bannerUrl = profile.banner_url || null;
      for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
        const bnPath = path.join(modelDir, `banner.${ext}`);
        if (fs.existsSync(bnPath)) {
          bannerUrl = `/media/${encodeURIComponent(source.id)}/models/${encodeURIComponent(entry.name)}/banner.${ext}`;
          break;
        }
      }

      const modelId = profile.id || `m-${modelSlug}`;
      const modelName = profile.name || entry.name.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      const existing = db.prepare('SELECT id FROM models WHERE id = ? OR slug = ?').get(modelId, modelSlug);

      if (existing) {
        db.prepare(`
          UPDATE models SET 
            name = COALESCE(?, name),
            bio = COALESCE(?, bio),
            measurements = COALESCE(?, measurements),
            country = COALESCE(?, country),
            birthdate = COALESCE(?, birthdate),
            deathdate = COALESCE(?, deathdate),
            avatar_url = COALESCE(?, avatar_url),
            banner_url = COALESCE(?, banner_url)
          WHERE id = ?
        `).run(
          profile.name || null,
          profile.bio || null,
          profile.measurements || null,
          profile.country || null,
          profile.birthdate || profile.birthday || profile.dob || null,
          profile.deathdate || profile.date_of_death || profile.dod || null,
          avatarUrl || null,
          bannerUrl || null,
          existing.id
        );
      } else {
        db.prepare(`
          INSERT INTO models (id, name, slug, bio, avatar_url, banner_url, measurements, country, birthdate, deathdate)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          modelId,
          modelName,
          modelSlug,
          profile.bio || 'Resident performer featured in studio releases.',
          avatarUrl || '/assets/demo/avatars/default.webp',
          bannerUrl || '/assets/demo/banners/default.webp',
          profile.measurements || null,
          profile.country || 'International',
          profile.birthdate || profile.birthday || profile.dob || null,
          profile.deathdate || profile.date_of_death || profile.dod || null
        );
      }
    }
  } catch (err) {
    console.error('Error scanning models directory:', err);
  }
}

let isScanRunning = false;

/**
 * Decode basic XML entities from NFO strings
 */
function decodeXmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
    .trim();
}

/**
 * Parse Kodi / Jellyfin / tinyMediaManager .nfo sidecar file for a video clip
 */
function parseVideoNfo(folderPath, videoFilename, fallbackIdx = 0) {
  const baseName = path.parse(videoFilename).name;
  const nfoPath = path.join(folderPath, `${baseName}.nfo`);

  // Default clip number and title from filename e.g. "1019_01_knickerflick.mp4"
  let clipNumber = fallbackIdx + 1;
  let cleanTitle = '';
  const fnMatch = baseName.match(/^(\d+)_(\d+)(?:_(.+))?$/);
  if (fnMatch) {
    clipNumber = parseInt(fnMatch[2], 10) || (fallbackIdx + 1);
    if (fnMatch[3]) {
      cleanTitle = fnMatch[3]
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, c => c.toUpperCase());
    }
  }

  if (!fs.existsSync(nfoPath)) {
    return {
      clipNumber,
      title: cleanTitle || `Clip #${String(clipNumber).padStart(2, '0')}`,
      description: '',
      releaseDate: null,
      duration: 0,
      hasExactDuration: false,
      width: 0,
      height: 0,
      resolution: null,
      actors: []
    };
  }

  try {
    const xml = fs.readFileSync(nfoPath, 'utf8');
    const getTag = (tag) => {
      const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? decodeXmlEntities(m[1]) : '';
    };

    const actors = [];
    const actorRegex = /<actor[^>]*>[\s\S]*?<name[^>]*>([\s\S]*?)<\/name>[\s\S]*?<\/actor>/gi;
    let actorMatch;
    while ((actorMatch = actorRegex.exec(xml)) !== null) {
      const actorName = decodeXmlEntities(actorMatch[1]);
      if (actorName && !actors.some(a => a.toLowerCase() === actorName.toLowerCase())) {
        actors.push(actorName);
      }
    }

    const rawTitle = getTag('title');
    const plot = getTag('plot') || getTag('outline');
    const episodeStr = getTag('episode');
    const premiered = getTag('premiered') || getTag('aired');
    const durationSecStr = getTag('durationinseconds');
    const runtimeMinStr = getTag('runtime');
    const widthStr = getTag('width');
    const heightStr = getTag('height');

    if (episodeStr && !isNaN(parseInt(episodeStr, 10))) {
      clipNumber = parseInt(episodeStr, 10);
    }

    if (rawTitle) {
      // Strip "Model - 1019_01 - " prefix if present
      const stripped = rawTitle.replace(/^.*?\b\d+_\d+\s*[-–—:]\s*/i, '').trim();
      cleanTitle = stripped || rawTitle;
    }

    const exactDurationSec = durationSecStr ? Math.round(parseFloat(durationSecStr) || 0) : 0;
    const hasExactDuration = exactDurationSec > 0;
    const duration = hasExactDuration
      ? exactDurationSec
      : (runtimeMinStr ? Math.round((parseFloat(runtimeMinStr) || 0) * 60) : 0);
    const width = parseInt(widthStr, 10) || 0;
    const height = parseInt(heightStr, 10) || 0;
    const resolution = height >= 2160 ? '4K UHD' : height >= 1440 ? '2K QHD' : height >= 1080 ? '1080p Full HD' : (height > 0 ? 'HD' : null);

    return {
      clipNumber,
      title: cleanTitle || `Clip #${String(clipNumber).padStart(2, '0')}`,
      description: plot || '',
      releaseDate: premiered ? premiered.slice(0, 10) : null,
      duration,
      hasExactDuration,
      width,
      height,
      resolution,
      actors
    };
  } catch (err) {
    return {
      clipNumber,
      title: cleanTitle || `Clip #${String(clipNumber).padStart(2, '0')}`,
      description: '',
      releaseDate: null,
      duration: 0,
      hasExactDuration: false,
      width: 0,
      height: 0,
      resolution: null,
      actors: []
    };
  }
}

/**
 * Filter genuine photo gallery stills, excluding video sidecar thumbnails and Kodi/Jellyfin posters
 */
function filterGalleryPhotos(allFiles, videoFiles, setFolder) {
  const rawImages = allFiles.filter(f => /\.(jpe?g|png|webp|avif)$/i.test(f)).sort();
  if (videoFiles.length === 0) {
    return rawImages.filter(f => {
      const base = path.parse(f).name.toLowerCase();
      return !/^(folder|poster|fanart|banner|landscape|season|clearart|logo)$/i.test(base);
    });
  }

  const videoBases = new Set(videoFiles.map(v => path.parse(v).name.toLowerCase()));
  const folderClean = (setFolder || '').toLowerCase().trim();

  return rawImages.filter(img => {
    const base = path.parse(img).name.toLowerCase().trim();
    const strippedBase = base.replace(/-(thumb|poster|fanart|landscape|banner)$/i, '');
    if (videoBases.has(base) || videoBases.has(strippedBase)) return false;
    if (/^(folder|poster|fanart|banner|thumb|landscape|season|clearart|logo)/i.test(base)) return false;
    if (/-(thumb|poster|fanart|landscape|banner)$/i.test(base)) return false;
    if (/^\d+$/.test(base)) return false; // e.g. "1059.jpg" collection cover in a video folder
    if (base === folderClean) return false; // e.g. "#709 tracy delicious.jpg" in a video folder
    return true;
  });
}

/**
 * Find sidecar thumbnail image (.jpg/.png/.webp) matching a video clip on disk
 */
function findVideoSidecarImage(folderPath, allFiles, videoFilename) {
  const vBase = path.parse(videoFilename).name.toLowerCase();
  const match = allFiles.find(f => {
    if (!/\.(jpe?g|png|webp)$/i.test(f)) return false;
    const iBase = path.parse(f).name.toLowerCase();
    return iBase === vBase || iBase === `${vBase}-thumb` || iBase === `${vBase}-poster`;
  });
  return match ? path.join(folderPath, match) : null;
}

/**
 * Intelligent Media Directory Scanner
 * Supports multiple configured storage roots, meta.json and raw folder name parsing,
 * and merges split Photo + Video folders (e.g. Pictures/#1019 & Videos/#1019) into unified Hybrid Collections.
 */
function scanLocalMediaDirectory(options = {}) {
  if (isScanRunning) {
    console.log('⏳ Scan already running, skipping overlapping scan.');
    return { success: false, inProgress: true, ...getScanStatus() };
  }
  const { forceRescan = false } = options;
  const scanStart = performance.now();
  isScanRunning = true;

  try {
    const sources = configManager.getResolvedMediaPaths(true);
    let totalAdded = 0;
    let totalMerged = 0;
    let totalSkipped = 0;

    // 1. Preload existing sets and media item counts in 1 fast query (< 2ms)
    const existingSetsRows = db.prepare(`
      SELECT s.*,
        (SELECT COUNT(*) FROM media_items mi WHERE mi.set_id = s.id AND mi.type = 'photo') as mi_photos,
        (SELECT COUNT(*) FROM media_items mi WHERE mi.set_id = s.id AND mi.type = 'video') as mi_videos
      FROM sets s
    `).all();

    const setsByFolder = new Map();
    const setsById = new Map();
    const setsBySlug = new Map();
    for (const row of existingSetsRows) {
      if (row.folder_path) setsByFolder.set(row.folder_path.toLowerCase(), row);
      if (row.id) setsById.set(row.id, row);
      if (row.slug) setsBySlug.set(row.slug, row);
    }

    // 2. Preload models in memory and hoist all prepared statements outside the loop
    const existingModelsRows = db.prepare('SELECT id, name, slug, itc_rating FROM models').all();
    const modelsMap = new Map();
    for (const m of existingModelsRows) {
      modelsMap.set(m.id.toLowerCase(), m);
      modelsMap.set(m.slug.toLowerCase(), m);
      modelsMap.set(m.name.toLowerCase(), m);
    }

    const insertModelStmt = db.prepare(`
      INSERT INTO models (id, name, slug, bio, avatar_url, banner_url, country)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertSetStmt = db.prepare(`
      INSERT OR REPLACE INTO sets (id, model_id, set_number, title, slug, type, release_date, description, cover_image, photo_count, video_duration, resolution, rating, views, folder_path, source_id, shoot_date, shoot_location, studio, metadata_source, scenes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateSetMergeStmt = db.prepare(`
      UPDATE sets SET
        type = ?,
        photo_count = ?,
        video_duration = ?,
        resolution = ?,
        scenes = COALESCE(?, scenes),
        description = COALESCE(?, description)
      WHERE id = ?
    `);
    const insertSetModelStmt = db.prepare(`
      INSERT OR REPLACE INTO set_models (set_id, model_id, is_primary, order_index)
      VALUES (?, ?, ?, ?)
    `);
    const insertMediaStmt = db.prepare(`
      INSERT OR REPLACE INTO media_items (id, set_id, type, filename, relative_path, thumb_path, width, height, duration, file_size, order_index, title, description, release_date, clip_number)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTagStmt = db.prepare(`INSERT OR IGNORE INTO tags (name, slug) VALUES (?, ?)`);
    const findTagStmt = db.prepare('SELECT id FROM tags WHERE slug = ?');
    const insertSetTagStmt = db.prepare(`INSERT OR IGNORE INTO set_tags (set_id, tag_id) VALUES (?, ?)`);

    const lesbianSyncQueue = new Set();

    db.exec('BEGIN TRANSACTION;');
    try {
      for (const source of sources) {
        if (!source.exists) {
          console.warn(`⚠️ Media source "${source.name}" (${source.resolvedPath}) not found on disk. Skipping.`);
          continue;
        }

        console.log(`🔍 Scanning media source [${source.name}]: ${source.resolvedPath}...`);
        scanModelsDirectory(source);

        let entries = [];
        try {
          entries = fs.readdirSync(source.resolvedPath, { withFileTypes: true });
        } catch (err) {
          console.error(`Failed to read source directory ${source.resolvedPath}:`, err);
          continue;
        }

        for (const entry of entries) {
          if (!entry.isDirectory()) continue;
          if (entry.name.startsWith('.')) continue;
          const lowerEntry = entry.name.toLowerCase();
          if (lowerEntry === 'models' || lowerEntry === 'cache') continue;

          const setFolder = entry.name;
          const cleanFolderSlug = slugify(setFolder) || `${Date.now()}`;
          const candidateSetId = `set-${cleanFolderSlug}`;

          // Fast-path skip for already-indexed unchanged folders
          const fastExisting = setsByFolder.get(lowerEntry) || setsById.get(candidateSetId);
          if (!forceRescan && fastExisting) {
            const hasBoth = fastExisting.mi_photos > 0 && fastExisting.mi_videos > 0;
            const sameSourceAlreadyIndexed = fastExisting.source_id === source.id && (fastExisting.mi_photos > 0 || fastExisting.mi_videos > 0);
            if (hasBoth || sameSourceAlreadyIndexed) {
              totalSkipped++;
              continue;
            }
          }

          const folderPath = path.join(source.resolvedPath, setFolder);
          let allFiles = [];
          try {
            allFiles = fs.readdirSync(folderPath);
          } catch (err) {
            continue;
          }

          const videoFiles = allFiles.filter(f => /\.(mp4|mkv|webm|mov)$/i.test(f)).sort();
          const photoFiles = filterGalleryPhotos(allFiles, videoFiles, setFolder);

          if (photoFiles.length === 0 && videoFiles.length === 0) continue;

          // If fastExisting exists from another source, check right away if this folder actually contributes new media
          if (!forceRescan && fastExisting) {
            const needPhotosFast = photoFiles.length > 0 && fastExisting.mi_photos === 0;
            const needVideosFast = videoFiles.length > 0 && fastExisting.mi_videos === 0;
            if (!needPhotosFast && !needVideosFast) {
              totalSkipped++;
              continue;
            }
          }

          const metaFile = path.join(folderPath, 'meta.json');
          let meta = {};
          if (allFiles.includes('meta.json')) {
            try {
              meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
            } catch (err) {
              console.warn(`Could not parse ${metaFile}, falling back to folder heuristics:`, err);
            }
          }

          // Heuristics: Parse folder name e.g. "#100 Clara G" or "100 Clara G" or "Clara G - Set 100"
          let modelName = meta.model_name || meta.model || '';
          let setTitle = meta.title || '';
          let setNumber = meta.set_number || 1;

          const numFirstMatch = setFolder.match(/^[#№]?\s*(\d+)\s+([^-–—]+?)(?:\s*[-–—]\s*(.+))?$/);
          if (numFirstMatch) {
            setNumber = parseInt(numFirstMatch[1], 10);
            modelName = modelName || numFirstMatch[2].trim();
          } else {
            const parts = setFolder.split(/[-–—]/).map(s => s.trim());
            if (parts.length >= 2) {
              modelName = modelName || parts[0];
            } else {
              modelName = modelName || 'Unknown Performer';
            }

            const setNumMatch = (setTitle || setFolder).match(/(?:set|no\.?|#)\s*(\d+)/i);
            if (setNumMatch) {
              setNumber = parseInt(setNumMatch[1], 10);
            }
          }

          if (!setTitle || setTitle.includes(' - Set #') || setTitle.includes(' - Set ') || !setTitle.startsWith('#')) {
            setTitle = `#${setNumber} ${modelName}`;
          }

          // Parse individual performer names from folder, metadata, official catalog, or NFO actors
          let individualNames = [];
          if (Array.isArray(meta.models) && meta.models.length > 0) {
            individualNames = meta.models.map(m => typeof m === 'string' ? m : m.name).filter(Boolean);
          } else if (Array.isArray(meta.performers) && meta.performers.length > 0) {
            individualNames = meta.performers.map(m => typeof m === 'string' ? m : m.name).filter(Boolean);
          } else {
            individualNames = parsePerformerNames(modelName);
          }

          // Cross-check official InTheCrack catalog for authentic performer names and multi-performer releases
          if (setNumber) {
            try {
              const itcPerformers = providers.itc.getCatalogPerformersSync ? providers.itc.getCatalogPerformersSync(setNumber) : [];
              const isUnknown = individualNames.length === 0 || individualNames[0] === 'Unknown Performer' || modelName === 'Unknown Performer';
              if (itcPerformers.length > 0 && (isUnknown || itcPerformers.length > individualNames.length || !setTitle.startsWith('#'))) {
                individualNames = itcPerformers;
                modelName = itcPerformers.join(' & ');
                setTitle = `#${setNumber} ${modelName}`;
              }
            } catch (_) {}
          }

          // Cross-check video NFO sidecar <actor> tags if still single performer
          if (videoFiles.length > 0 && individualNames.length <= 1) {
            try {
              const firstNfo = parseVideoNfo(folderPath, videoFiles[0], 0);
              if (Array.isArray(firstNfo.actors) && firstNfo.actors.length > 1) {
                individualNames = firstNfo.actors;
                modelName = firstNfo.actors.join(' & ');
                setTitle = `#${setNumber} ${modelName}`;
              }
            } catch (_) {}
          }

          if (individualNames.length === 0) {
            individualNames = [modelName || 'Unknown Performer'];
          }

          // Resolve each Performer via in-memory map + prepared statement
          const resolvedModels = [];
          for (let idx = 0; idx < individualNames.length; idx++) {
            const pName = individualNames[idx];
            const pSlug = slugify(pName) || 'unknown-model';
            const pId = `m-${pSlug}`;
            let mRow = modelsMap.get(pId.toLowerCase()) || modelsMap.get(pSlug.toLowerCase()) || modelsMap.get(pName.toLowerCase());
            if (!mRow) {
              insertModelStmt.run(
                pId,
                pName,
                pSlug,
                'Resident performer featured in studio releases.',
                '/assets/demo/avatars/default.webp',
                '/assets/demo/banners/default.webp',
                'International'
              );
              mRow = { id: pId, name: pName, slug: pSlug };
              modelsMap.set(pId.toLowerCase(), mRow);
              modelsMap.set(pSlug.toLowerCase(), mRow);
              modelsMap.set(pName.toLowerCase(), mRow);
            }
            resolvedModels.push({
              id: mRow.id,
              name: pName,
              slug: mRow.slug,
              isPrimary: idx === 0,
              orderIndex: idx
            });
          }

          const primaryModel = resolvedModels[0];
          const modelId = primaryModel.id;

          const setId = meta.id || candidateSetId;
          const setSlug = meta.slug || slugify(`${modelName}-${setTitle}`) || cleanFolderSlug;
          const setType = (photoFiles.length > 0 && videoFiles.length > 0) ? 'hybrid' :
                          videoFiles.length > 0 ? 'video' : 'photo';

          const existingSet = fastExisting || setsById.get(setId) || setsBySlug.get(setSlug);
          if (existingSet) {
            for (const mInfo of resolvedModels) {
              insertSetModelStmt.run(existingSet.id, mInfo.id, mInfo.isPrimary ? 1 : 0, mInfo.orderIndex);
            }
            if (resolvedModels.length > 1) {
              lesbianSyncQueue.add(existingSet.id);
            }

            const targetSetId = existingSet.id;
            const existingPhotoCount = existingSet.mi_photos || 0;
            const existingVideoCount = existingSet.mi_videos || 0;

            const needPhotos = photoFiles.length > 0 && (existingPhotoCount === 0 || forceRescan);
            const needVideos = videoFiles.length > 0 && (existingVideoCount === 0 || forceRescan);

            if (needPhotos || needVideos) {
              const setCacheDir = path.join(THUMBS_DIR, targetSetId);
              if (!fs.existsSync(setCacheDir)) fs.mkdirSync(setCacheDir, { recursive: true });

              if (needPhotos) {
                for (let i = 0; i < photoFiles.length; i++) {
                  const pFile = photoFiles[i];
                  const srcPath = path.join(folderPath, pFile);
                  const thumbName = `thumb_${path.parse(pFile).name}.webp`;
                  const thumbDest = path.join(setCacheDir, thumbName);

                  enqueueThumbnailJob({ type: 'photo', srcPath, outputPath: thumbDest, width: 600, priority: i === 0 });

                  const relativePhotoPath = `/media/${encodeURIComponent(source.id)}/${encodeURIComponent(setFolder)}/${encodeURIComponent(pFile)}`;
                  const relativeThumbPath = `/cache/thumbs/${targetSetId}/${thumbName}`;

                  const pDims = getFastPhotoDimensions(srcPath);
                  insertMediaStmt.run(
                    `${targetSetId}-p-${i + 1}`,
                    targetSetId,
                    'photo',
                    pFile,
                    relativePhotoPath,
                    relativeThumbPath,
                    pDims.width,
                    pDims.height,
                    0,
                    0,
                    i + 1,
                    null,
                    null,
                    null,
                    null
                  );
                }
                existingSet.mi_photos = photoFiles.length;
              }

              let addedVideoDuration = 0;
              let addedResolution = existingSet.resolution || null;
              const parsedClips = [];

              if (needVideos) {
                for (let j = 0; j < videoFiles.length; j++) {
                  const vFile = videoFiles[j];
                  const vSrc = path.join(folderPath, vFile);
                  const nfoMeta = parseVideoNfo(folderPath, vFile, j);
                  const vMeta = (nfoMeta.hasExactDuration && nfoMeta.width > 0) ? nfoMeta : (getVideoMetadata(vSrc) || nfoMeta);
                  const thumbName = `video_thumb_${path.parse(vFile).name}.webp`;
                  const thumbDest = path.join(setCacheDir, thumbName);

                  const sidecarImg = findVideoSidecarImage(folderPath, allFiles, vFile);
                  if (sidecarImg && !fs.existsSync(thumbDest)) {
                    enqueueThumbnailJob({ type: 'photo', srcPath: sidecarImg, outputPath: thumbDest, width: 640, priority: true });
                  }

                  const relativeVideoPath = `/media/${encodeURIComponent(source.id)}/${encodeURIComponent(setFolder)}/${encodeURIComponent(vFile)}`;
                  const relativeThumbPath = `/cache/thumbs/${targetSetId}/${thumbName}`;

                  const clipDuration = vMeta?.duration || nfoMeta.duration || 0;
                  const clipResolution = nfoMeta.resolution || vMeta?.resolution || '1080p Full HD';
                  addedVideoDuration += clipDuration;
                  if (clipResolution === '4K UHD' || !addedResolution) {
                    addedResolution = clipResolution;
                  }

                  let fileSize = 0;
                  try { fileSize = fs.statSync(vSrc).size; } catch (_) {}

                  const clipNum = j + 1;
                  const sceneLabel = videoFiles.length > 1 ? `Scene 1 Clip ${clipNum}` : 'Scene 1';
                  parsedClips.push({
                    scene: 1,
                    clip: clipNum,
                    clipNumber: nfoMeta.clipNumber || clipNum,
                    clipIndex: clipNum,
                    sceneLabel,
                    title: nfoMeta.title ? (videoFiles.length > 1 && !nfoMeta.title.toLowerCase().startsWith('scene') ? `${sceneLabel}: ${nfoMeta.title}` : nfoMeta.title) : (videoFiles.length > 1 ? sceneLabel : `Clip #${clipNum}`),
                    rawTitle: nfoMeta.title || `Clip #${clipNum}`,
                    length: clipDuration,
                    description: nfoMeta.description || '',
                    releaseDate: nfoMeta.releaseDate || existingSet.release_date || null
                  });

                  insertMediaStmt.run(
                    `${targetSetId}-v-${j + 1}`,
                    targetSetId,
                    'video',
                    vFile,
                    relativeVideoPath,
                    relativeThumbPath,
                    nfoMeta.width || vMeta?.width || 1920,
                    nfoMeta.height || vMeta?.height || 1080,
                    clipDuration,
                    fileSize,
                    j + 1,
                    nfoMeta.title,
                    nfoMeta.description,
                    nfoMeta.releaseDate,
                    nfoMeta.clipNumber || (j + 1)
                  );
                }
                existingSet.mi_videos = videoFiles.length;
              }

              const finalPhotoCount = needPhotos ? photoFiles.length : existingPhotoCount;
              const finalVideoCount = needVideos ? videoFiles.length : existingVideoCount;
              const finalVideoDuration = needVideos ? addedVideoDuration : (existingSet.video_duration || 0);
              const mergedType = (finalPhotoCount > 0 && finalVideoCount > 0) ? 'hybrid' : (finalVideoCount > 0 ? 'video' : 'photo');
              const mergedResolution = (mergedType === 'video' || mergedType === 'hybrid') ? (addedResolution || '1080p Full HD') : null;

              let scenesJson = existingSet.scenes || null;
              if (!scenesJson && parsedClips.length > 0) {
                scenesJson = JSON.stringify(parsedClips);
              }

              let updatedDesc = existingSet.description;
              const isGenericDesc = !updatedDesc || updatedDesc.startsWith('Studio release featuring') || updatedDesc.startsWith('Studio exclusive');
              if (isGenericDesc && parsedClips.length > 0) {
                const clipPlots = parsedClips.map(c => c.description).filter(Boolean);
                if (clipPlots.length > 0) {
                  updatedDesc = clipPlots.join('\n\n');
                }
              }

              updateSetMergeStmt.run(
                mergedType,
                finalPhotoCount,
                finalVideoDuration,
                mergedResolution,
                scenesJson,
                updatedDesc,
                targetSetId
              );

              totalMerged++;
              totalAdded++;
              console.log(`🔗 Merged [${source.name}] into collection "${existingSet.title}" -> ${mergedType.toUpperCase()} (${finalPhotoCount} photos, ${finalVideoCount} clips).`);
            }
          } else {
            const setCacheDir = path.join(THUMBS_DIR, setId);
            if (!fs.existsSync(setCacheDir)) fs.mkdirSync(setCacheDir, { recursive: true });

            let coverImage = '';
            let videoDuration = 0;
            let resolution = null;
            const mediaItems = [];
            const parsedClips = [];
            let nfoReleaseDate = null;

            for (let i = 0; i < photoFiles.length; i++) {
              const pFile = photoFiles[i];
              const srcPath = path.join(folderPath, pFile);
              const thumbName = `thumb_${path.parse(pFile).name}.webp`;
              const thumbDest = path.join(setCacheDir, thumbName);

              enqueueThumbnailJob({ type: 'photo', srcPath, outputPath: thumbDest, width: 600, priority: i === 0 });

              const relativePhotoPath = `/media/${encodeURIComponent(source.id)}/${encodeURIComponent(setFolder)}/${encodeURIComponent(pFile)}`;
              const relativeThumbPath = `/cache/thumbs/${setId}/${thumbName}`;

              if (i === 0) coverImage = relativeThumbPath;

              const pDims = getFastPhotoDimensions(srcPath);
              mediaItems.push({
                id: `${setId}-p-${i + 1}`,
                setId,
                type: 'photo',
                filename: pFile,
                relativePath: relativePhotoPath,
                thumbPath: relativeThumbPath,
                width: pDims.width,
                height: pDims.height,
                duration: 0,
                fileSize: 0,
                orderIndex: i + 1,
                title: null,
                description: null,
                releaseDate: null,
                clipNumber: null
              });
            }

            for (let j = 0; j < videoFiles.length; j++) {
              const vFile = videoFiles[j];
              const vSrc = path.join(folderPath, vFile);
              const nfoMeta = parseVideoNfo(folderPath, vFile, j);
              const vMeta = (nfoMeta.hasExactDuration && nfoMeta.width > 0) ? nfoMeta : (getVideoMetadata(vSrc) || nfoMeta);
              const thumbName = `video_thumb_${path.parse(vFile).name}.webp`;
              const thumbDest = path.join(setCacheDir, thumbName);

              const sidecarImg = findVideoSidecarImage(folderPath, allFiles, vFile);
              if (sidecarImg && !fs.existsSync(thumbDest)) {
                enqueueThumbnailJob({ type: 'photo', srcPath: sidecarImg, outputPath: thumbDest, width: 640, priority: true });
              } else if (!sidecarImg && !fs.existsSync(thumbDest) && videoFiles.length <= 2) {
                enqueueThumbnailJob({ type: 'video', srcPath: vSrc, outputPath: thumbDest, width: 640, timeOffset: '00:00:05', priority: j === 0 });
              }

              const relativeVideoPath = `/media/${encodeURIComponent(source.id)}/${encodeURIComponent(setFolder)}/${encodeURIComponent(vFile)}`;
              const relativeThumbPath = `/cache/thumbs/${setId}/${thumbName}`;

              if (!coverImage) coverImage = relativeThumbPath;
              const clipDuration = vMeta?.duration || nfoMeta.duration || 0;
              const clipResolution = nfoMeta.resolution || vMeta?.resolution || '1080p Full HD';
              videoDuration += clipDuration;
              if (clipResolution === '4K UHD' || !resolution) {
                resolution = clipResolution;
              }
              if (!nfoReleaseDate && nfoMeta.releaseDate) {
                nfoReleaseDate = nfoMeta.releaseDate;
              }

              let fileSize = 0;
              try {
                fileSize = fs.statSync(vSrc).size;
              } catch (e) {}

              const clipNum = j + 1;
              const sceneLabel = videoFiles.length > 1 ? `Scene 1 Clip ${clipNum}` : 'Scene 1';
              parsedClips.push({
                scene: 1,
                clip: clipNum,
                clipNumber: nfoMeta.clipNumber || clipNum,
                clipIndex: clipNum,
                sceneLabel,
                title: nfoMeta.title ? (videoFiles.length > 1 && !nfoMeta.title.toLowerCase().startsWith('scene') ? `${sceneLabel}: ${nfoMeta.title}` : nfoMeta.title) : (videoFiles.length > 1 ? sceneLabel : `Clip #${clipNum}`),
                rawTitle: nfoMeta.title || `Clip #${clipNum}`,
                length: clipDuration,
                description: nfoMeta.description || '',
                releaseDate: nfoMeta.releaseDate || null
              });

              mediaItems.push({
                id: `${setId}-v-${j + 1}`,
                setId,
                type: 'video',
                filename: vFile,
                relativePath: relativeVideoPath,
                thumbPath: relativeThumbPath,
                width: nfoMeta.width || vMeta?.width || 1920,
                height: nfoMeta.height || vMeta?.height || 1080,
                duration: clipDuration,
                fileSize,
                orderIndex: j + 1,
                title: nfoMeta.title,
                description: nfoMeta.description,
                releaseDate: nfoMeta.releaseDate,
                clipNumber: nfoMeta.clipNumber || (j + 1)
              });
            }

            const finalResolution = (setType === 'video' || setType === 'hybrid') ? (resolution || '1080p Full HD') : null;

            const metaResult = providers.resolveSetMetadataSync({
              folderPath: setFolder,
              setNumber,
              title: setTitle,
              meta,
              modelName
            });

            const effectiveReleaseDate = metaResult.releaseDate || nfoReleaseDate;
            const effectiveShootDate = metaResult.shootDate;
            const effectiveShootLocation = metaResult.shootLocation;
            const studio = metaResult.studio;
            const metadataSource = metaResult.metadataSource;
            const clipPlots = parsedClips.map(c => c.description).filter(Boolean);
            const defaultDesc = metaResult.description || (clipPlots.length > 0 ? clipPlots.join('\n\n') : `Studio release featuring ${modelName}.`);
            const scenesJson = parsedClips.length > 0 ? JSON.stringify(parsedClips) : null;

            let finalCoverImage = coverImage;
            if (setNumber && (studio === 'InTheCrack' || !studio || studio === 'Official')) {
              finalCoverImage = `/api/itc/cover/${setNumber}`;
            }

            const ratedPerformers = resolvedModels
              .map(rm => modelsMap.get(rm.id.toLowerCase())?.itc_rating)
              .filter(r => r && r > 0);
            const studioSetRating = ratedPerformers.length > 0
              ? Number((ratedPerformers.reduce((sum, r) => sum + Number(r), 0) / ratedPerformers.length).toFixed(2))
              : (meta.rating || null);

            insertSetStmt.run(
              setId,
              modelId,
              setNumber,
              setTitle,
              setSlug,
              setType,
              effectiveReleaseDate,
              meta.description || defaultDesc,
              finalCoverImage || coverImage || '/assets/demo/sets/set1_cover.webp',
              photoFiles.length,
              videoDuration,
              finalResolution,
              studioSetRating,
              0,
              setFolder,
              source.id,
              effectiveShootDate,
              effectiveShootLocation,
              studio,
              metadataSource,
              scenesJson
            );

            for (const mInfo of resolvedModels) {
              insertSetModelStmt.run(setId, mInfo.id, mInfo.isPrimary ? 1 : 0, mInfo.orderIndex);
            }

            for (const item of mediaItems) {
              insertMediaStmt.run(
                item.id,
                item.setId,
                item.type,
                item.filename,
                item.relativePath,
                item.thumbPath,
                item.width,
                item.height,
                item.duration,
                item.fileSize,
                item.orderIndex,
                item.title,
                item.description,
                item.releaseDate,
                item.clipNumber
              );
            }

            if (Array.isArray(meta.tags) && meta.tags.length > 0) {
              const filteredTags = setType === 'photo'
                ? meta.tags.filter(t => !/^(4k|4k uhd|4k-uhd|1080p|1080p-full-hd|1080p full hd|720p|60fps|4k 60fps|2160p|1440p|8k|8k ultra-hd|8k uhd|uhd|hd)$/i.test(t))
                : meta.tags;
              for (const t of filteredTags) {
                const tagSlug = slugify(t);
                insertTagStmt.run(t, tagSlug);
                const row = findTagStmt.get(tagSlug);
                if (row) {
                  insertSetTagStmt.run(setId, row.id);
                }
              }
            }

            if (resolvedModels.length > 1) {
              lesbianSyncQueue.add(setId);
            }

            const newRecord = {
              id: setId,
              slug: setSlug,
              title: setTitle,
              folder_path: setFolder,
              source_id: source.id,
              type: setType,
              photo_count: photoFiles.length,
              video_duration: videoDuration,
              resolution: finalResolution,
              scenes: scenesJson,
              description: meta.description || defaultDesc,
              release_date: effectiveReleaseDate,
              mi_photos: photoFiles.length,
              mi_videos: videoFiles.length
            };
            setsByFolder.set(lowerEntry, newRecord);
            setsById.set(setId, newRecord);
            setsBySlug.set(setSlug, newRecord);

            totalAdded++;
            console.log(`✅ Indexed new set: "${setTitle}" (${setType}) from [${source.name}].`);
          }
        }
      }

      // Sync Lesbian Collection (#7) tags for any multi-performer sets touched in this scan
      for (const sId of lesbianSyncQueue) {
        const lesbianSync = syncLesbianCollectionForSet(sId);
        if (lesbianSync.isLesbian) {
          console.log(`👭 Auto-added set "${sId}" (${lesbianSync.modelCount} performers) to Lesbian Collection (#7).`);
        }
      }

      if (typeof syncSetStudioRatings === 'function') {
        syncSetStudioRatings();
      }

      db.exec('COMMIT;');
    } catch (txErr) {
      try { db.exec('ROLLBACK;'); } catch (_) {}
      throw txErr;
    }

    const durationMs = Math.round(performance.now() - scanStart);
    lastScanStats = {
      lastScanAt: new Date().toISOString(),
      durationMs,
      added: totalAdded,
      merged: totalMerged,
      skipped: totalSkipped
    };

    console.log(`⚡ Scan completed in ${durationMs}ms (added: ${totalAdded}, merged: ${totalMerged}, fast-skipped: ${totalSkipped}, queued thumbs: ${thumbQueue.length}).`);
    return {
      success: true,
      added: totalAdded,
      merged: totalMerged,
      skipped: totalSkipped,
      durationMs,
      thumbnailQueue: {
        pending: thumbQueue.length,
        active: activeThumbWorkers
      }
    };
  } catch (err) {
    console.error('❌ Error during scanLocalMediaDirectory:', err);
    return { success: false, error: err.message };
  } finally {
    isScanRunning = false;
  }
}

/**
 * Rescan a single set folder on demand (supports multi-source hybrid sets across Pictures & Videos)
 */
function rescanSingleSet(setId) {
  const set = db.prepare('SELECT * FROM sets WHERE id = ? OR slug = ?').get(setId, setId);
  if (!set) {
    throw new Error(`Set "${setId}" not found in database`);
  }

  const sources = configManager.getResolvedMediaPaths(false).filter(s => s.exists);
  const matchingFolders = [];

  for (const src of sources) {
    const candidatePath = path.join(src.resolvedPath, set.folder_path);
    if (fs.existsSync(candidatePath)) {
      matchingFolders.push({ source: src, folderPath: candidatePath });
    }
  }

  if (matchingFolders.length === 0) {
    throw new Error(`Set media folder not found on disk across any storage source: ${set.folder_path}`);
  }

  const setCacheDir = path.join(THUMBS_DIR, set.id);
  if (!fs.existsSync(setCacheDir)) {
    fs.mkdirSync(setCacheDir, { recursive: true });
  }

  let coverImage = set.cover_image || '';
  let videoDuration = 0;
  let resolution = set.resolution || null;
  const mediaItems = [];
  const parsedClips = [];
  let totalPhotosCount = 0;
  let totalVideosCount = 0;

  for (const { source, folderPath } of matchingFolders) {
    let allFiles = [];
    try {
      allFiles = fs.readdirSync(folderPath);
    } catch (err) {
      continue;
    }

    const videoFiles = allFiles.filter(f => /\.(mp4|mkv|webm|mov)$/i.test(f)).sort();
    const photoFiles = filterGalleryPhotos(allFiles, videoFiles, set.folder_path);

    // Process photos from this source (enqueue thumbnails asynchronously)
    for (let i = 0; i < photoFiles.length; i++) {
      const pFile = photoFiles[i];
      totalPhotosCount++;
      const pIdx = totalPhotosCount;
      const srcPath = path.join(folderPath, pFile);
      const thumbName = `thumb_${path.parse(pFile).name}.webp`;
      const thumbDest = path.join(setCacheDir, thumbName);

      enqueueThumbnailJob({ type: 'photo', srcPath, outputPath: thumbDest, width: 600, priority: pIdx <= 4 });

      const relativePhotoPath = `/media/${encodeURIComponent(source.id)}/${encodeURIComponent(set.folder_path)}/${encodeURIComponent(pFile)}`;
      const relativeThumbPath = `/cache/thumbs/${set.id}/${thumbName}`;

      if (!coverImage || pIdx === 1) coverImage = relativeThumbPath;

      mediaItems.push({
        id: `${set.id}-p-${pIdx}`,
        setId: set.id,
        type: 'photo',
        filename: pFile,
        relativePath: relativePhotoPath,
        thumbPath: relativeThumbPath,
        width: 3840,
        height: 2160,
        duration: 0,
        fileSize: 0,
        orderIndex: pIdx,
        title: null,
        description: null,
        releaseDate: null,
        clipNumber: null
      });
    }

    // Process videos from this source
    for (let j = 0; j < videoFiles.length; j++) {
      const vFile = videoFiles[j];
      totalVideosCount++;
      const vIdx = totalVideosCount;
      const vSrc = path.join(folderPath, vFile);
      const nfoMeta = parseVideoNfo(folderPath, vFile, vIdx - 1);
      const vMeta = (nfoMeta.hasExactDuration && nfoMeta.width > 0) ? nfoMeta : (getVideoMetadata(vSrc) || nfoMeta);
      const thumbName = `video_thumb_${path.parse(vFile).name}.webp`;
      const thumbDest = path.join(setCacheDir, thumbName);

      const sidecarImg = findVideoSidecarImage(folderPath, allFiles, vFile);
      if (sidecarImg) {
        enqueueThumbnailJob({ type: 'photo', srcPath: sidecarImg, outputPath: thumbDest, width: 640, priority: true });
      } else {
        enqueueThumbnailJob({ type: 'video', srcPath: vSrc, outputPath: thumbDest, width: 640, timeOffset: '00:00:05', priority: true });
      }

      const relativeVideoPath = `/media/${encodeURIComponent(source.id)}/${encodeURIComponent(set.folder_path)}/${encodeURIComponent(vFile)}`;
      const relativeThumbPath = `/cache/thumbs/${set.id}/${thumbName}`;

      if (!coverImage) coverImage = relativeThumbPath;
      const clipDuration = vMeta?.duration || nfoMeta.duration || 0;
      const clipResolution = nfoMeta.resolution || vMeta?.resolution || '1080p Full HD';
      videoDuration += clipDuration;
      if (clipResolution === '4K UHD' || !resolution) {
        resolution = clipResolution;
      }

      let fileSize = 0;
      try { fileSize = fs.statSync(vSrc).size; } catch (_) {}

      const clipNum = vIdx;
      const sceneLabel = (videoFiles && videoFiles.length > 1) ? `Scene 1 Clip ${clipNum}` : 'Scene 1';
      parsedClips.push({
        scene: 1,
        clip: clipNum,
        clipNumber: nfoMeta.clipNumber || clipNum,
        clipIndex: clipNum,
        sceneLabel,
        title: nfoMeta.title ? ((videoFiles && videoFiles.length > 1) && !nfoMeta.title.toLowerCase().startsWith('scene') ? `${sceneLabel}: ${nfoMeta.title}` : nfoMeta.title) : ((videoFiles && videoFiles.length > 1) ? sceneLabel : `Clip #${clipNum}`),
        rawTitle: nfoMeta.title || `Clip #${clipNum}`,
        length: clipDuration,
        description: nfoMeta.description || '',
        releaseDate: nfoMeta.releaseDate || set.release_date || null
      });

      mediaItems.push({
        id: `${set.id}-v-${vIdx}`,
        setId: set.id,
        type: 'video',
        filename: vFile,
        relativePath: relativeVideoPath,
        thumbPath: relativeThumbPath,
        width: nfoMeta.width || vMeta?.width || 1920,
        height: nfoMeta.height || vMeta?.height || 1080,
        duration: clipDuration,
        fileSize,
        orderIndex: vIdx,
        title: nfoMeta.title,
        description: nfoMeta.description,
        releaseDate: nfoMeta.releaseDate,
        clipNumber: nfoMeta.clipNumber || vIdx
      });
    }
  }

  const setType = (totalPhotosCount > 0 && totalVideosCount > 0) ? 'hybrid' :
                  totalVideosCount > 0 ? 'video' : 'photo';

  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare('DELETE FROM media_items WHERE set_id = ?').run(set.id);

    const insertMedia = db.prepare(`
      INSERT INTO media_items (id, set_id, type, filename, relative_path, thumb_path, width, height, duration, file_size, order_index, title, description, release_date, clip_number)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of mediaItems) {
      insertMedia.run(
        item.id,
        item.setId,
        item.type,
        item.filename,
        item.relativePath,
        item.thumbPath,
        item.width,
        item.height,
        item.duration,
        item.fileSize,
        item.orderIndex,
        item.title,
        item.description,
        item.releaseDate,
        item.clipNumber
      );
    }

    const finalResolution = (setType === 'video' || setType === 'hybrid') ? (resolution || '1080p Full HD') : null;

    let finalCoverImage = coverImage;
    if (set.set_number && (set.studio === 'InTheCrack' || !set.studio || set.studio === 'Official')) {
      finalCoverImage = `/api/itc/cover/${set.set_number}`;
    }

    const scenesJson = parsedClips.length > 0 ? JSON.stringify(parsedClips) : set.scenes;

    db.prepare(`
      UPDATE sets SET 
        photo_count = ?,
        video_duration = ?,
        resolution = ?,
        type = ?,
        scenes = COALESCE(?, scenes),
        cover_image = COALESCE(NULLIF(?, ''), cover_image)
      WHERE id = ?
    `).run(
      totalPhotosCount,
      videoDuration,
      finalResolution,
      setType,
      scenesJson,
      finalCoverImage,
      set.id
    );

    db.prepare(`
      INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary, order_index)
      VALUES (?, ?, 1, 0)
    `).run(set.id, set.model_id);

    const lesbianSync = syncLesbianCollectionForSet(set.id);
    if (lesbianSync.isLesbian) {
      console.log(`👭 Verified "${set.title}" (${lesbianSync.modelCount} performers) in Lesbian Collection (#7).`);
    }

    db.exec('COMMIT;');
  } catch (txErr) {
    try { db.exec('ROLLBACK;'); } catch (_) {}
    throw txErr;
  }

  console.log(`✅ Re-scanned set "${set.title}" (${setType}): ${totalPhotosCount} photos, ${totalVideosCount} videos.`);

  return {
    success: true,
    set: db.prepare('SELECT * FROM sets WHERE id = ?').get(set.id),
    photosCount: totalPhotosCount,
    videosCount: totalVideosCount
  };
}

module.exports = {
  seedDemoDataIfEmpty,
  removeDemoShowcaseData,
  scanLocalMediaDirectory,
  rescanSingleSet,
  generateVideoThumbnail,
  generatePhotoThumbnail,
  generate5PointKeyframes,
  getVideoMetadata,
  enqueueThumbnailJob,
  getScanStatus
};
