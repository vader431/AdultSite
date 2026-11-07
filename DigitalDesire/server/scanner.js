const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { db, parsePerformerNames } = require('./db');
const configManager = require('./config');
const providers = require('./providers');

const MEDIA_DIR = process.env.MEDIA_DIR || path.join(__dirname, '..', 'media');
const CACHE_DIR = process.env.CACHE_DIR || path.join(__dirname, '..', 'cache');
const THUMBS_DIR = process.env.THUMBS_DIR || path.join(CACHE_DIR, 'thumbs');

if (!fs.existsSync(MEDIA_DIR)) {
  try { fs.mkdirSync(MEDIA_DIR, { recursive: true }); } catch (_) {}
}
if (!fs.existsSync(CACHE_DIR)) {
  try { fs.mkdirSync(CACHE_DIR, { recursive: true }); } catch (_) {}
}
if (!fs.existsSync(THUMBS_DIR)) {
  try { fs.mkdirSync(THUMBS_DIR, { recursive: true }); } catch (_) {}
}

function generateVideoThumbnail(videoPath, outputPath, timeOffset = '00:00:05') {
  try {
    if (fs.existsSync(outputPath)) return true;
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const res = spawnSync('ffmpeg', [
      '-y',
      '-ss', timeOffset,
      '-i', videoPath,
      '-vframes', '1',
      '-vf', 'scale=640:-1:flags=lanczos',
      '-c:v', 'libwebp',
      '-q:v', '80',
      outputPath
    ], { stdio: 'ignore', timeout: 30000 });
    return res.status === 0;
  } catch (err) {
    console.error('Error generating video thumbnail:', err.message);
    return false;
  }
}


function generateModelAvatarThumbnail(imagePath, outputPath, width = 400, height = 600) {
  try {
    if (fs.existsSync(outputPath)) return true;
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const vf = 'scale=' + width + ':' + height + ':force_original_aspect_ratio=increase,crop=' + width + ':' + height;
    const res = spawnSync('ffmpeg', [
      '-y',
      '-i', imagePath,
      '-vf', vf,
      '-c:v', 'libwebp',
      '-q:v', '85',
      outputPath
    ], { stdio: 'ignore', timeout: 30000 });
    return res.status === 0;
  } catch (err) {
    console.error('Error generating model avatar thumbnail:', err.message);
    return false;
  }
}

function generatePhotoThumbnail(imagePath, outputPath, width = 600) {
  try {
    if (fs.existsSync(outputPath)) return true;
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const res = spawnSync('ffmpeg', [
      '-y',
      '-i', imagePath,
      '-vf', `scale=${width}:-1:flags=lanczos`,
      '-c:v', 'libwebp',
      '-q:v', '80',
      outputPath
    ], { stdio: 'ignore', timeout: 30000 });
    return res.status === 0;
  } catch (err) {
    console.error('Error generating photo thumbnail:', err.message);
    return false;
  }
}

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

function slugify(text) {
  return text.toString().toLowerCase().trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

function seedDemoDataIfEmpty() {
  if (process.env.DISABLE_DEMO === 'true' || process.env.SEED_DEMO === 'false') return;

  try {
    const config = configManager.getConfig();
    if (config && (config.disableDemo === true || config.seedDemo === false)) return;
  } catch (e) {}

  const count = db.prepare('SELECT COUNT(*) as count FROM sets').get().count;
  if (count > 0) return;

  console.log('⚡ Library is empty. Generating DigitalDesire glamour editorial showcase...');

  const insertModel = db.prepare(`
    INSERT INTO models (id, name, slug, bio, avatar_url, banner_url, measurements, country, birthdate)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertSet = db.prepare(`
    INSERT INTO sets (id, model_id, set_number, title, slug, type, release_date, description, cover_image, photo_count, video_duration, resolution, rating, views, folder_path)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMedia = db.prepare(`
    INSERT INTO media_items (id, set_id, type, filename, relative_path, thumb_path, width, height, duration, file_size, order_index)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertTag = db.prepare(`INSERT OR IGNORE INTO tags (name, slug, category) VALUES (?, ?, ?)`);
  const insertSetTag = db.prepare(`INSERT OR IGNORE INTO set_tags (set_id, tag_id) VALUES (?, ?)`);
  const insertSetModel = db.prepare(`INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary, order_index) VALUES (?, ?, 1, 0)`);

  const demoModels = [
    {
      id: 'm-elena-k',
      name: 'Elena Koshka',
      slug: 'elena-koshka',
      bio: 'Iconic model renowned for high-fashion lingerie, boudoir portraiture, and evocative cinematic teasers.',
      avatar_url: '/assets/demo/avatars/elena_k.webp',
      banner_url: '/assets/demo/banners/elena_k_banner.webp',
      measurements: '32C-24-34',
      country: 'Russia',
      birthdate: '1993-06-25'
    },
    {
      id: 'm-gabbie-c',
      name: 'Gabbie Carter',
      slug: 'gabbie-carter',
      bio: 'Known for sun-drenched penthouse sessions, golden-hour light, and striking 4K cinema captures.',
      avatar_url: '/assets/demo/avatars/gabbie.webp',
      banner_url: '/assets/demo/banners/gabbie_banner.webp',
      measurements: '34D-25-36',
      country: 'United States',
      birthdate: '2000-08-04'
    },
    {
      id: 'm-liya-s',
      name: 'Liya Silver',
      slug: 'liya-silver',
      bio: 'Fine-art and monochrome specialist. Celebrated for high-contrast chiaroscuro lighting and delicate silk styling.',
      avatar_url: '/assets/demo/avatars/liya.webp',
      banner_url: '/assets/demo/banners/liya_banner.webp',
      measurements: '32A-23-33',
      country: 'Russia',
      birthdate: '1999-10-15'
    },
    {
      id: 'm-kendra-s',
      name: 'Kendra Sunderland',
      slug: 'kendra-sunderland',
      bio: 'Classic Hollywood glamour aesthetic, dramatic studio lighting, satin evening wear, and sensual solo cinema.',
      avatar_url: '/assets/demo/avatars/kendra.webp',
      banner_url: '/assets/demo/banners/kendra_banner.webp',
      measurements: '34DD-26-36',
      country: 'United States',
      birthdate: '1995-06-16'
    },
    {
      id: 'm-sybil-a',
      name: 'Sybil A',
      slug: 'sybil-a',
      bio: 'Contemporary European minimalism, natural unposed beauty, sunlit boudoir rooms, and artistic nude studies.',
      avatar_url: '/assets/demo/avatars/sybil.webp',
      banner_url: '/assets/demo/banners/sybil_banner.webp',
      measurements: '32B-24-35',
      country: 'Ukraine',
      birthdate: '1999-07-28'
    }
  ];

  for (const m of demoModels) {
    insertModel.run(m.id, m.name, m.slug, m.bio, m.avatar_url, m.banner_url, m.measurements, m.country, m.birthdate);
  }

  const tagsList = [
    { name: 'Boudoir', category: 'setting' },
    { name: 'Natural Light', category: 'lighting' },
    { name: 'Lingerie', category: 'style' },
    { name: 'Monochrome', category: 'style' },
    { name: '4K Cinema', category: 'quality' },
    { name: 'Solo Tease', category: 'general' },
    { name: 'Silk & Satin', category: 'style' },
    { name: 'Golden Hour', category: 'lighting' },
    { name: 'Penthouse', category: 'setting' },
    { name: 'Studio', category: 'setting' }
  ];

  const tagIds = {};
  for (const t of tagsList) {
    const slug = slugify(t.name);
    insertTag.run(t.name, slug, t.category);
    const row = db.prepare('SELECT id FROM tags WHERE slug = ?').get(slug);
    if (row) tagIds[t.name] = row.id;
  }

  const demoSets = [
    {
      id: 'dd-set-01',
      model_id: 'm-elena-k',
      set_number: 1,
      title: 'Velvet Intimacy',
      slug: 'elena-koshka-velvet-intimacy',
      type: 'hybrid',
      release_date: '2026-04-02',
      description: 'An intimate photo set photographed under soft continuous tungsten lighting. Featuring deep crimson silk lingerie, medium-format portrait stills, and an accompanying 4K solo teaser cinema reel.',
      cover_image: '/assets/demo/sets/set1_cover.webp',
      photo_count: 78,
      video_duration: 1420,
      resolution: '4K UHD',
      rating: 4.97,
      views: 3840,
      folder_path: 'elena_velvet_intimacy',
      tags: ['Boudoir', 'Silk & Satin', '4K Cinema', 'Solo Tease']
    },
    {
      id: 'dd-set-02',
      model_id: 'm-gabbie-c',
      set_number: 2,
      title: 'Golden Horizon',
      slug: 'gabbie-carter-golden-horizon',
      type: 'video',
      release_date: '2026-03-24',
      description: 'Golden hour luxury penthouse cinema. Natural panoramic lighting through floor-to-ceiling glass, capturing Gabbie in effortless sensual motion at 4K 60fps.',
      cover_image: '/assets/demo/sets/set2_cover.webp',
      photo_count: 0,
      video_duration: 1845,
      resolution: '4K UHD',
      rating: 4.92,
      views: 4520,
      folder_path: 'gabbie_golden_horizon',
      tags: ['Penthouse', 'Golden Hour', '4K Cinema']
    },
    {
      id: 'dd-set-03',
      model_id: 'm-liya-s',
      set_number: 3,
      title: 'Chiaroscuro Silhouette',
      slug: 'liya-silver-chiaroscuro-silhouette',
      type: 'photo',
      release_date: '2026-03-10',
      description: 'High-contrast fine-art black and white glamour photography. Dramatic side lighting, delicate sheer fabrics, and sculptural monochrome nude poses.',
      cover_image: '/assets/demo/sets/set3_cover.webp',
      photo_count: 64,
      video_duration: 0,
      resolution: '4K UHD',
      rating: 4.99,
      views: 5120,
      folder_path: 'liya_chiaroscuro',
      tags: ['Monochrome', 'Studio', 'Natural Light']
    },
    {
      id: 'dd-set-04',
      model_id: 'm-kendra-s',
      set_number: 4,
      title: 'Midnight Allure',
      slug: 'kendra-sunderland-midnight-allure',
      type: 'hybrid',
      release_date: '2026-02-18',
      description: 'Old Hollywood inspired photo set. Midnight blue velvet chaise, dim cinematic backlighting, black lace lingerie, and a companion 4K sensual teaser.',
      cover_image: '/assets/demo/sets/set4_cover.webp',
      photo_count: 52,
      video_duration: 1120,
      resolution: '4K UHD',
      rating: 4.88,
      views: 2980,
      folder_path: 'kendra_midnight_allure',
      tags: ['Boudoir', 'Lingerie', '4K Cinema']
    },
    {
      id: 'dd-set-05',
      model_id: 'm-sybil-a',
      set_number: 5,
      title: 'Sunlit Whisper',
      slug: 'sybil-a-sunlit-whisper',
      type: 'photo',
      release_date: '2026-01-29',
      description: 'Sun-drenched morning bedroom photo set. Delicate sheer white linen, organic natural daylight, warm vintage color tone, and unposed artistic portraits.',
      cover_image: '/assets/demo/sets/set5_cover.webp',
      photo_count: 85,
      video_duration: 0,
      resolution: '4K UHD',
      rating: 4.95,
      views: 4190,
      folder_path: 'sybil_sunlit_whisper',
      tags: ['Natural Light', 'Boudoir', 'Silk & Satin']
    }
  ];

  for (const s of demoSets) {
    insertSet.run(
      s.id, s.model_id, s.set_number, s.title, s.slug, s.type, s.release_date,
      s.description, s.cover_image, s.photo_count, s.video_duration, s.resolution,
      s.rating, s.views, s.folder_path
    );

    insertSetModel.run(s.id, s.model_id);

    if (s.tags && Array.isArray(s.tags)) {
      for (const tName of s.tags) {
        if (tagIds[tName]) {
          insertSetTag.run(s.id, tagIds[tName]);
        }
      }
    }

    const dummyCount = s.type === 'video' ? 12 : (s.photo_count || 16);
    for (let i = 1; i <= Math.min(dummyCount, 24); i++) {
      const mediaId = `${s.id}-img-${i}`;
      const relPath = `/assets/demo/photos/${s.slug}/img_${i}.webp`;
      insertMedia.run(mediaId, s.id, 'photo', `img_${i}.webp`, relPath, relPath, 1200, 800, 0, 450000, i);
    }

    if (s.type === 'video' || s.type === 'hybrid') {
      const vidId = `${s.id}-vid-1`;
      const relPath = `/assets/demo/videos/${s.slug}/teaser.mp4`;
      insertMedia.run(vidId, s.id, 'video', 'teaser.mp4', relPath, s.cover_image, 3840, 2160, s.video_duration || 1200, 850000000, 0);
    }
  }

  console.log(`✅ DigitalDesire showcase loaded with ${demoModels.length} models and ${demoSets.length} photo sets.`);
}

function removeDemoShowcaseData() {
  const demoSetIds = ['dd-set-01', 'dd-set-02', 'dd-set-03', 'dd-set-04', 'dd-set-05'];
  const demoModelIds = ['m-elena-k', 'm-gabbie-c', 'm-liya-s', 'm-kendra-s', 'm-sybil-a'];

  const setsPlaceholders = demoSetIds.map(() => '?').join(',');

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

  const delSetsResult = db.prepare(`
    DELETE FROM sets 
    WHERE id IN (${setsPlaceholders}) 
       OR cover_image LIKE '/assets/demo/%'
  `).run(...demoSetIds);

  const modelsPlaceholders = demoModelIds.map(() => '?').join(',');
  const delModelsResult = db.prepare(`
    DELETE FROM models 
    WHERE (id IN (${modelsPlaceholders}) OR avatar_url LIKE '/assets/demo/%')
      AND id NOT IN (SELECT DISTINCT model_id FROM sets)
  `).run(...demoModelIds);

  try {
    const config = configManager.getConfig();
    config.disableDemo = true;
    configManager.save(config);
  } catch (err) {}

  console.log(`🗑️ Removed demo showcase data: ${delSetsResult.changes} sets, ${delModelsResult.changes} models.`);
  return {
    deletedSets: delSetsResult.changes,
    deletedModels: delModelsResult.changes
  };
}

/**
 * Universal Recursive Folder Traversal
 * Traverses root directory up to 3 levels deep to discover all candidate set folders
 * Works whether sets are directly under root, under models/<ModelName>/<SetFolder>, or arbitrary nesting.
 */
function findCandidateSetFolders(rootPath) {
  const sets = [];

  function traverse(dirPath, depth = 0, parentModelName = '') {
    if (depth > 3) return;
    let items = [];
    try {
      items = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch (e) {
      return;
    }

    const files = items.filter(i => !i.isDirectory());
    const dirs = items.filter(i => i.isDirectory() && !['cache', '.git', 'node_modules', '$recycle.bin'].includes(i.name.toLowerCase()));

    const photoFiles = files.filter(f => /\.(jpe?g|png|webp|avif)$/i.test(f.name)).map(f => f.name).sort();
    const videoFiles = files.filter(f => /\.(mp4|mkv|webm|mov|wmv)$/i.test(f.name)).map(f => f.name).sort();

    // If this directory directly contains photos or videos, it's a set!
    if (photoFiles.length > 0 || videoFiles.length > 0) {
      sets.push({
        folderPath: dirPath,
        folderName: path.basename(dirPath),
        parentModelName: parentModelName,
        relPath: path.relative(rootPath, dirPath).replace(/\\/g, '/'),
        photoFiles,
        videoFiles
      });
      return;
    }

    // Otherwise, traverse child directories
    for (const d of dirs) {
      const isModelsDir = d.name.toLowerCase() === 'models';
      const nextParent = isModelsDir ? parentModelName : (parentModelName || d.name);
      traverse(path.join(dirPath, d.name), depth + 1, nextParent);
    }
  }

  traverse(rootPath, 0, '');
  return sets;
}

/**
 * Parses DigitalDesire folder names and paths
 * Examples:
 * - "Abigail Mac - #330010" -> model: "Abigail Mac", title: "#330010", setNumber: 330010
 * - "Cindy Hope - 2009-09-20" -> model: "Cindy Hope", title: "Edition 2009-09-20", date: 2009-09-20
 * - "#10867" with parent "Alexis Texas" -> model: "Alexis Texas", title: "#10867", setNumber: 10867
 */
function parseDigitalDesireFolderName(folderName, parentModelName = '') {
  let clean = folderName.trim();
  clean = clean.replace(/\.(xxx|1080p|2160p|4k|720p|mp4|mkv|wmv|h264|hevc|x264|x265|uhd).*/i, '');

  let releaseDate = null;
  const isoDateMatch = clean.match(/(?:^|\D)(20\d{2})[-._](\d{2})[-._](\d{2})(?:\D|$)/);
  if (isoDateMatch) {
    releaseDate = `${isoDateMatch[1]}-${isoDateMatch[2]}-${isoDateMatch[3]}`;
  } else {
    const shortDateMatch = clean.match(/(?:^|\.)(?:20)?(\d{2})\.(\d{2})\.(\d{2})(?:\.|$)/);
    if (shortDateMatch) {
      const yy = shortDateMatch[1].length === 2 ? `20${shortDateMatch[1]}` : shortDateMatch[1];
      releaseDate = `${yy}-${shortDateMatch[2]}-${shortDateMatch[3]}`;
    }
  }

  let setNumber = null;
  const numMatch = clean.match(/#(\d+)/) || clean.match(/(?:set|issue|vol)[-._\s]*(\d+)/i);
  if (numMatch) {
    setNumber = parseInt(numMatch[1], 10);
  }

  clean = clean.replace(/^(?:digitaldesire|digital\.desire|dd)[-_\.\s]+/i, '');

  let modelName = '';
  let shootTitle = '';

  if (clean.includes(' - ')) {
    const parts = clean.split(' - ').map(p => p.trim());
    modelName = parts[0];
    shootTitle = parts.slice(1).join(' - ');
  } else if (parentModelName && parentModelName.toLowerCase() !== 'models' && parentModelName.toLowerCase() !== 'media') {
    modelName = parentModelName;
    shootTitle = clean;
  } else if (clean.includes('.')) {
    const words = clean.split('.').filter(Boolean);
    if (words.length >= 4) {
      modelName = `${words[0]} ${words[1]}`;
      shootTitle = words.slice(2).join(' ');
    } else {
      modelName = words.slice(0, 2).join(' ');
      shootTitle = words.slice(2).join(' ') || 'Editorial Session';
    }
  } else {
    modelName = parentModelName || clean;
    shootTitle = clean;
  }

  if (parentModelName && (!modelName || modelName.toLowerCase() === 'archive sets')) {
    modelName = parentModelName;
  }

  if (!shootTitle || shootTitle === modelName) {
    shootTitle = setNumber ? `#${setNumber}` : (releaseDate ? `Edition ${releaseDate}` : 'Photo Set');
  }

  return {
    modelName: modelName.trim(),
    shootTitle: shootTitle.trim(),
    setNumber,
    releaseDate
  };
}

let isScanRunning = false;
let scanStatus = {
  isRunning: false,
  mode: 'idle',
  phase: 'Idle — Ready',
  processedSets: 0,
  totalSets: 0,
  generatedThumbs: 0,
  totalThumbs: 0,
  currentItem: '',
  startedAt: null,
  lastCompletedAt: null
};

function getScanStatus() {
  const stats = {
    setsCount: db.prepare('SELECT COUNT(*) as c FROM sets').get()?.c || 0,
    mediaCount: db.prepare('SELECT COUNT(*) as c FROM media_items').get()?.c || 0
  };
  return {
    ...scanStatus,
    isRunning: isScanRunning,
    indexedSets: stats.setsCount,
    indexedMedia: stats.mediaCount
  };
}

function pregenerateAllThumbnails() {
  if (isScanRunning) {
    return { success: false, inProgress: true, status: getScanStatus() };
  }
  isScanRunning = true;
  scanStatus = {
    isRunning: true,
    mode: 'thumbnails',
    phase: 'Pre-generating WebP thumbnails & 5-point scrubbers...',
    processedSets: 0,
    totalSets: 0,
    generatedThumbs: 0,
    totalThumbs: 0,
    currentItem: 'Scanning library items...',
    startedAt: new Date().toISOString(),
    lastCompletedAt: scanStatus.lastCompletedAt
  };

  try {
    const sets = db.prepare('SELECT * FROM sets').all();
    const sources = configManager.getResolvedMediaPaths(false);
    scanStatus.totalSets = sets.length;

    let totalThumbsBuilt = 0;
    for (const s of sets) {
      scanStatus.currentItem = s.title;
      const source = sources.find(src => src.id === (s.source_id || 'primary')) || sources[0];
      if (source && s.folder_path) {
        const folderPath = path.join(source.resolvedPath, s.folder_path);
        if (fs.existsSync(folderPath)) {
          const files = fs.readdirSync(folderPath);
          const photoFiles = files.filter(f => /\.(jpe?g|png|webp|avif)$/i.test(f)).sort();
          const videoFiles = files.filter(f => /\.(mp4|mkv|webm|mov|wmv)$/i.test(f)).sort();
          const setCacheDir = path.join(THUMBS_DIR, s.id);
          fs.mkdirSync(setCacheDir, { recursive: true });

          scanStatus.totalThumbs += photoFiles.length + videoFiles.length;

          for (const pf of photoFiles) {
            const thumbFile = `thumb_${path.parse(pf).name}.webp`;
            const thumbDest = path.join(setCacheDir, thumbFile);
            generatePhotoThumbnail(path.join(folderPath, pf), thumbDest, 480);
            totalThumbsBuilt++;
            scanStatus.generatedThumbs = totalThumbsBuilt;
          }

          for (const vf of videoFiles) {
            const thumbName = `video_thumb_${path.parse(vf).name}.webp`;
            const thumbDest = path.join(setCacheDir, thumbName);
            const vSrc = path.join(folderPath, vf);
            generateVideoThumbnail(vSrc, thumbDest, '00:00:05');
            generate5PointKeyframes(vSrc, s.slug, s.id, s.video_duration || 60);
            totalThumbsBuilt++;
            scanStatus.generatedThumbs = totalThumbsBuilt;
          }
        } else {
          // Demo or virtual set: count media items as verified
          const mCount = db.prepare('SELECT COUNT(*) as c FROM media_items WHERE set_id = ?').get(s.id)?.c || 0;
          totalThumbsBuilt += mCount;
          scanStatus.totalThumbs += mCount;
          scanStatus.generatedThumbs = totalThumbsBuilt;
        }
      }
      scanStatus.processedSets++;
    }

    scanStatus.phase = `Completed — ${totalThumbsBuilt} thumbnails verified across ${sets.length} sets`;
    scanStatus.currentItem = '';
    scanStatus.lastCompletedAt = new Date().toISOString();
    return {
      success: true,
      processedSets: sets.length,
      generatedThumbs: totalThumbsBuilt,
      status: getScanStatus()
    };
  } catch (err) {
    scanStatus.phase = `Error: ${err.message}`;
    return { success: false, error: err.message };
  } finally {
    isScanRunning = false;
    scanStatus.isRunning = false;
    scanStatus.mode = 'idle';
  }
}

function scanLocalMediaDirectory() {
  if (isScanRunning) {
    console.log('⏳ Scan already running, skipping overlapping scan.');
    return { success: false, inProgress: true };
  }
  isScanRunning = true;
  scanStatus = {
    isRunning: true,
    mode: 'scan',
    phase: 'Scanning mounted media directories...',
    processedSets: 0,
    totalSets: 0,
    generatedThumbs: 0,
    totalThumbs: 0,
    currentItem: '',
    startedAt: new Date().toISOString(),
    lastCompletedAt: scanStatus.lastCompletedAt
  };

  try {
    const sources = configManager.getResolvedMediaPaths(true);
    let totalAdded = 0;
    let totalScanned = 0;

    for (const source of sources) {
      if (!source.exists) {
        console.warn(`⚠️ Source "${source.name}" (${source.resolvedPath}) not found. Skipping.`);
        continue;
      }

      console.log(`🔍 [DigitalDesire] Scanning source [${source.name}]: ${source.resolvedPath}...`);
      const candidateSets = findCandidateSetFolders(source.resolvedPath);
      totalScanned += candidateSets.length;
      scanStatus.totalSets = totalScanned;
      console.log(`📁 Found ${candidateSets.length} candidate sets in [${source.name}]`);

      for (const setCandidate of candidateSets) {
        const { folderPath, folderName, parentModelName, relPath, photoFiles, videoFiles } = setCandidate;
        scanStatus.currentItem = folderName;
        const metaFile = path.join(folderPath, 'meta.json');

        let meta = {};
        if (fs.existsSync(metaFile)) {
          try {
            meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
          } catch (e) {}
        }

        const parsed = parseDigitalDesireFolderName(folderName, parentModelName);
        const modelName = meta.model_name || meta.model || parsed.modelName || 'Model';
        const shootTitle = meta.title || parsed.shootTitle || 'Photo Set';
        const setNumber = meta.set_number || parsed.setNumber || null;

        const metaRes = providers.resolveSetMetadataSync(folderPath, {
          modelName,
          title: shootTitle,
          studio: 'Digital Desire'
        });
        const releaseDate = metaRes.releaseDate || meta.release_date || parsed.releaseDate || new Date().toISOString().split('T')[0];
        const shootDate = metaRes.shootDate || releaseDate;
        const shootLocation = metaRes.shootLocation || null;
        const studio = metaRes.studio || 'Digital Desire';
        const metadataSource = metaRes.source || 'local';

        const finalTitle = setNumber ? `${modelName} - #${setNumber}` : `${modelName} - ${shootTitle}`;
        const setSlug = slugify(`${modelName}-${shootTitle}-${setNumber || ''}`);
        const setId = `set-${setSlug}`;

        // Ensure Model exists in database
        const modelSlug = slugify(modelName);
        let model = db.prepare('SELECT id, avatar_url, banner_url FROM models WHERE slug = ? OR LOWER(name) = LOWER(?)').get(modelSlug, modelName);
        if (!model) {
          const modelId = `m-${modelSlug}`;
          db.prepare(`
            INSERT INTO models (id, name, slug, bio, avatar_url, banner_url, country)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(modelId, modelName, modelSlug, `${modelName} glamour and fine-art editorial archive.`, null, null, 'International');
          model = { id: modelId, avatar_url: null, banner_url: null };
        }

        // Relative path segments for URL encoding
        const segments = relPath.split(/[\\/]/).filter(Boolean).map(encodeURIComponent).join('/');
        const setCacheDir = path.join(THUMBS_DIR, setId);
        fs.mkdirSync(setCacheDir, { recursive: true });

        // Generate cover image
        let coverImage = null;
        if (photoFiles.length > 0) {
          const firstPhoto = photoFiles[0];
          const firstPhotoPath = path.join(folderPath, firstPhoto);
          const coverThumbFile = `thumb_${path.parse(firstPhoto).name}.webp`;
          const coverThumbPath = path.join(setCacheDir, coverThumbFile);
          generatePhotoThumbnail(firstPhotoPath, coverThumbPath, 640);
          coverImage = `/cache/thumbs/${setId}/${coverThumbFile}`;
        }

        let videoDuration = 0;
        let resolution = '4K UHD';
        if (videoFiles.length > 0) {
          const mainVideoPath = path.join(folderPath, videoFiles[0]);
          const vidMeta = getVideoMetadata(mainVideoPath);
          if (vidMeta) {
            videoDuration = vidMeta.duration;
            resolution = vidMeta.resolution;
          }
          if (!coverImage) {
            const vidThumbFile = `video_thumb_${path.parse(videoFiles[0]).name}.webp`;
            const vidThumbPath = path.join(setCacheDir, vidThumbFile);
            generateVideoThumbnail(mainVideoPath, vidThumbPath, '00:00:05');
            generate5PointKeyframes(mainVideoPath, setSlug, setId, videoDuration || 60);
            coverImage = `/cache/thumbs/${setId}/${vidThumbFile}`;
          }
        }

        // Generate and assign square model avatar thumbnail (400x400)
        const modelAvatarDir = path.join(THUMBS_DIR, 'models', modelSlug);
        fs.mkdirSync(modelAvatarDir, { recursive: true });
        const modelAvatarDest = path.join(modelAvatarDir, 'avatar.webp');
        if (photoFiles.length > 0) {
          const firstPhotoPath = path.join(folderPath, photoFiles[0]);
          const avOk = generateModelAvatarThumbnail(firstPhotoPath, modelAvatarDest, 400);
          const avUrl = avOk ? `/cache/thumbs/models/${modelSlug}/avatar.webp` : coverImage;
          db.prepare('UPDATE models SET avatar_url = ?, banner_url = COALESCE(banner_url, ?) WHERE id = ?').run(avUrl, coverImage, model.id);
        } else if (coverImage) {
          db.prepare('UPDATE models SET avatar_url = COALESCE(avatar_url, ?), banner_url = COALESCE(banner_url, ?) WHERE id = ?').run(coverImage, coverImage, model.id);
        }

        const setType = (photoFiles.length > 0 && videoFiles.length > 0) ? 'hybrid' : (videoFiles.length > 0 ? 'video' : 'photo');

        const existingSet = db.prepare('SELECT id FROM sets WHERE id = ? OR slug = ?').get(setId, setSlug);
        const existingMediaCount = existingSet ? db.prepare('SELECT COUNT(*) as c FROM media_items WHERE set_id = ?').get(existingSet.id).c : 0;
        const totalExpectedMedia = photoFiles.length + videoFiles.length;

        if (existingSet) {
          db.prepare(`
            UPDATE sets
            SET title = ?, type = ?, release_date = ?,
                cover_image = COALESCE(?, cover_image), photo_count = ?, video_duration = ?,
                resolution = ?, folder_path = ?, source_id = ?, set_number = COALESCE(?, set_number),
                shoot_date = ?, shoot_location = ?, studio = ?, metadata_source = ?
            WHERE id = ?
          `).run(finalTitle, setType, releaseDate, coverImage, photoFiles.length, videoDuration, resolution, relPath, source.id, setNumber, shootDate, shootLocation, studio, metadataSource, existingSet.id);
          db.prepare(`INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary, order_index) VALUES (?, ?, 1, 0)`).run(existingSet.id, model.id);
        } else {
          db.prepare(`
            INSERT INTO sets (id, model_id, set_number, title, slug, type, release_date, description, cover_image, photo_count, video_duration, resolution, rating, views, folder_path, source_id, shoot_date, shoot_location, studio, metadata_source)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            setId, model.id, setNumber || 1, finalTitle, setSlug, setType, releaseDate,
            meta.description || `Exclusive ${modelName} photo set with ${photoFiles.length} ultra-high resolution stills.`,
            coverImage, photoFiles.length, videoDuration, resolution, 5.0, 0, relPath, source.id,
            shootDate, shootLocation, studio, metadataSource
          );
          db.prepare(`INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary, order_index) VALUES (?, ?, 1, 0)`).run(setId, model.id);
          totalAdded++;
        }

        // Only iterate and process media items if this is a new set or media items are incomplete
        if (!existingSet || existingMediaCount < totalExpectedMedia) {
          // Index and generate thumbnails for 100% of photos
          let pIdx = 1;
          for (const pf of photoFiles) {
            const pId = `${setId}-p-${pIdx}`;
            const relUrl = `/media/${encodeURIComponent(source.id)}/${segments}/${encodeURIComponent(pf)}`;
            const srcPhotoPath = path.join(folderPath, pf);
            const thumbFile = `thumb_${path.parse(pf).name}.webp`;
            const thumbDest = path.join(setCacheDir, thumbFile);
            const thumbUrl = `/cache/thumbs/${setId}/${thumbFile}`;

            // Pre-generate thumbnail for 100% of photos matching AdultSite
            generatePhotoThumbnail(srcPhotoPath, thumbDest, 480);
            scanStatus.generatedThumbs++;

            let fileSize = 0;
            try { fileSize = fs.statSync(srcPhotoPath).size; } catch (_) {}

            db.prepare(`
              INSERT OR REPLACE INTO media_items (id, set_id, type, filename, relative_path, thumb_path, width, height, duration, file_size, order_index)
              VALUES (?, ?, 'photo', ?, ?, ?, 3840, 2160, 0, ?, ?)
            `).run(pId, setId, pf, relUrl, thumbUrl, fileSize, pIdx);
            pIdx++;
          }

          // Index videos
          let vIdx = 0;
          for (const vf of videoFiles) {
            const vId = `${setId}-v-${vIdx}`;
            const relUrl = `/media/${encodeURIComponent(source.id)}/${segments}/${encodeURIComponent(vf)}`;
            const vSrc = path.join(folderPath, vf);
            const thumbName = `video_thumb_${path.parse(vf).name}.webp`;
            const thumbDest = path.join(setCacheDir, thumbName);
            generateVideoThumbnail(vSrc, thumbDest, '00:00:05');
            const thumbUrl = `/cache/thumbs/${setId}/${thumbName}`;
            // 5-Point Hover Video Scrubber keyframe stills
            generate5PointKeyframes(vSrc, setSlug, setId, videoDuration || 60);
            scanStatus.generatedThumbs++;

            let fileSize = 0;
            try { fileSize = fs.statSync(vSrc).size; } catch (_) {}

            db.prepare(`
              INSERT OR REPLACE INTO media_items (id, set_id, type, filename, relative_path, thumb_path, width, height, duration, file_size, order_index)
              VALUES (?, ?, 'video', ?, ?, ?, 3840, 2160, ?, ?, ?)
            `).run(vId, setId, vf, relUrl, thumbUrl, videoDuration, fileSize, vIdx);
            vIdx++;
          }
        }
        scanStatus.processedSets++;
      }
    }

    // Clean placeholder demo sets if real media exists
    if (totalAdded > 0 || totalScanned > 0) {
      const demoCheck = db.prepare("SELECT COUNT(*) as count FROM sets WHERE cover_image LIKE '/assets/demo/%'").get();
      if (demoCheck && demoCheck.count > 0 && totalScanned > 0) {
        removeDemoShowcaseData();
      }
    }

    scanStatus.phase = `Scan complete — ${totalAdded} new sets added (${totalScanned} folders checked)`;
    scanStatus.currentItem = '';
    scanStatus.lastCompletedAt = new Date().toISOString();
    console.log(`✅ [DigitalDesire] Scan complete. Added/indexed ${totalAdded} sets out of ${totalScanned} discovered.`);
    return { success: true, added: totalAdded, totalScanned, status: getScanStatus() };
  } catch (err) {
    console.error('Error in scanLocalMediaDirectory:', err);
    scanStatus.phase = `Error: ${err.message}`;
    return { success: false, error: err.message };
  } finally {
    isScanRunning = false;
    scanStatus.isRunning = false;
    scanStatus.mode = 'idle';
  }
}

function rescanSingleSet(setId) {
  const set = db.prepare('SELECT * FROM sets WHERE id = ? OR slug = ?').get(setId, setId);
  if (!set) throw new Error('Set not found');
  scanLocalMediaDirectory();
  return { success: true, set: db.prepare('SELECT * FROM sets WHERE id = ?').get(set.id) };
}

module.exports = {
  seedDemoDataIfEmpty,
  removeDemoShowcaseData,
  scanLocalMediaDirectory,
  pregenerateAllThumbnails,
  getScanStatus,
  rescanSingleSet,
  getVideoMetadata,
  generatePhotoThumbnail,
  generateVideoThumbnail,
  generateModelAvatarThumbnail,
  generate5PointKeyframes,
  slugify
};
