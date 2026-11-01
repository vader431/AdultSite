/**
 * fix_twistys_scanner.js
 * Implements a complete, full-featured media scanner and media streaming engine for TwistysArchive.
 */
const fs = require('node:fs');
const path = require('node:path');

const TWISTYS_DIR = 'C:\\Users\\User\\Desktop\\TwistysArchive';

// 1. Update config.json to mount F:\Twistys.com\Pictures and F:\Twistys.com\Videos
const configPath = path.join(TWISTYS_DIR, 'config.json');
if (fs.existsSync(configPath)) {
  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  cfg.mediaPaths = cfg.mediaPaths || [];

  // Ensure default media folder exists
  if (!cfg.mediaPaths.some(p => p.id === 'primary')) {
    cfg.mediaPaths.unshift({
      id: 'primary',
      name: 'Default Media Folder',
      path: './media',
      watch: true,
      enabled: true
    });
  }

  // Ensure Pictures folder
  const picturesPath = 'F:\\Twistys.com\\Pictures';
  if (fs.existsSync(picturesPath) && !cfg.mediaPaths.some(p => p.path === picturesPath)) {
    cfg.mediaPaths.push({
      id: 'twistys-pictures',
      name: 'Twistys Pictures',
      path: picturesPath,
      watch: true,
      enabled: true
    });
  }

  // Ensure Videos folder
  const videosPath = 'F:\\Twistys.com\\Videos';
  if (fs.existsSync(videosPath) && !cfg.mediaPaths.some(p => p.path === videosPath)) {
    cfg.mediaPaths.push({
      id: 'twistys-videos',
      name: 'Twistys Videos',
      path: videosPath,
      watch: true,
      enabled: true
    });
  }

  fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
  console.log('[TwistysArchive] Updated config.json with media paths.');
}

// 2. Write full-featured server/scanner.js
const scannerContent = `/**
 * TwistysArchive Comprehensive Media Ingestion & 5-Point Video Scrubber Engine
 * Scans mounted photo sets and videos, indexes performers, and generates WebP previews.
 */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { db } = require('./db');
const { getResolvedMediaPaths } = require('./config');

const CACHE_DIR = path.join(__dirname, '..', 'cache');
const THUMBS_DIR = path.join(CACHE_DIR, 'thumbs');

if (!fs.existsSync(CACHE_DIR)) {
  try { fs.mkdirSync(CACHE_DIR, { recursive: true }); } catch (_) {}
}
if (!fs.existsSync(THUMBS_DIR)) {
  try { fs.mkdirSync(THUMBS_DIR, { recursive: true }); } catch (_) {}
}

let isScanRunning = false;

function slugify(text) {
  return (text || '').toString().toLowerCase().trim()
    .replace(/\\s+/g, '-')
    .replace(/[^\\w\\-]+/g, '')
    .replace(/\\-\\-+/g, '-');
}

/**
 * Extracts video duration, dimensions and resolution using ffprobe
 */
function getVideoMetadata(videoPath) {
  try {
    const res = spawnSync('ffprobe', [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      videoPath
    ], { encoding: 'utf8', timeout: 25000 });

    if (res.status !== 0 || !res.stdout) return null;
    const data = JSON.parse(res.stdout);
    const videoStream = (data.streams || []).find(s => s.codec_type === 'video');

    const duration = Math.round(parseFloat(data.format?.duration || videoStream?.duration || 0));
    const width = videoStream?.width || 1920;
    const height = videoStream?.height || 1080;
    const resolution = height >= 2160 ? '4K UHD' : height >= 1440 ? '2K QHD' : height >= 1080 ? '1080p FHD' : '720p HD';

    return { duration, width, height, resolution };
  } catch (err) {
    return null;
  }
}

/**
 * Generates single photo thumbnail
 */
function generatePhotoThumbnail(imagePath, outputPath, width = 640) {
  try {
    if (fs.existsSync(outputPath)) return true;
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const res = spawnSync('ffmpeg', [
      '-y',
      '-i', imagePath,
      '-vf', \`scale=\${width}:-1:flags=lanczos\`,
      '-c:v', 'libwebp',
      '-q:v', '80',
      outputPath
    ], { stdio: 'ignore', timeout: 30000 });
    return res.status === 0;
  } catch (err) {
    return false;
  }
}

/**
 * Generates model avatar thumbnail (2:3 vertical magazine portrait)
 */
function generateModelAvatarThumbnail(imagePath, outputPath, width = 400, height = 600) {
  try {
    if (fs.existsSync(outputPath)) return true;
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const vf = \`scale=\${width}:\${height}:force_original_aspect_ratio=increase,crop=\${width}:\${height}\`;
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
    return false;
  }
}

/**
 * Generates video preview thumbnail
 */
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
    return false;
  }
}

/**
 * Extracts 5 equidistant keyframe stills for video hover scrubber
 */
function generate5PointKeyframes(videoPath, setSlug, durationSeconds = 60) {
  const outDir = path.join(THUMBS_DIR, 'sets', setSlug);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const points = [0.05, 0.25, 0.45, 0.65, 0.85];
  const relativePaths = [];

  points.forEach((pct, idx) => {
    const timeSec = Math.max(1, Math.floor(durationSeconds * pct));
    const targetFile = path.join(outDir, \`scrub_\${idx}.webp\`);
    relativePaths.push(\`/cache/thumbs/sets/\${setSlug}/scrub_\${idx}.webp\`);

    if (!fs.existsSync(targetFile)) {
      try {
        spawnSync('ffmpeg', [
          '-y',
          '-ss', String(timeSec),
          '-i', videoPath,
          '-vframes', '1',
          '-vf', 'scale=480:-1:flags=lanczos',
          '-c:v', 'libwebp',
          '-q:v', '80',
          targetFile
        ], { stdio: 'ignore', timeout: 15000 });
      } catch (err) {}
    }
  });

  return relativePaths;
}

/**
 * Cleans folder names and extracts model name, release title, and date
 */
function parseTwistysFolderName(folderName, parentModelName = '') {
  let clean = folderName.trim();
  clean = clean.replace(/\\.(xxx|1080p|2160p|4k|720p|mp4|mkv|wmv|h264|hevc|x264|x265|uhd).*/i, '');

  let releaseDate = null;
  // Match YYYY-MM-DD or YYYY.MM.DD
  const isoDateMatch = clean.match(/(?:^|\\D)(20\\d{2})[-._](\\d{2})[-._](\\d{2})(?:\\D|$)/);
  if (isoDateMatch) {
    releaseDate = \`\${isoDateMatch[1]}-\${isoDateMatch[2]}-\${isoDateMatch[3]}\`;
  } else {
    // Match MMDDYY e.g. 043014 -> 2014-04-30
    const mdyMatch = clean.match(/(\\d{2})(\\d{2})(\\d{2})/);
    if (mdyMatch && parseInt(mdyMatch[1], 10) <= 12 && parseInt(mdyMatch[2], 10) <= 31) {
      const yy = parseInt(mdyMatch[3], 10) > 50 ? \`19\${mdyMatch[3]}\` : \`20\${mdyMatch[3]}\`;
      releaseDate = \`\${yy}-\${mdyMatch[1]}-\${mdyMatch[2]}\`;
    }
  }

  // Detect sub-brand
  let subBrand = 'solo';
  const lower = clean.toLowerCase();
  if (lower.includes('when girls play') || lower.includes('wgp') || lower.includes('when.girls.play')) {
    subBrand = 'when_girls_play';
  } else if (lower.includes('hardcore') || lower.includes('treats') || lower.includes('hard-core')) {
    subBrand = 'hardcore';
  }

  // Strip prefixes like "TW-", "Twistys.com - ", "Tw - "
  clean = clean.replace(/^(?:twistys\\.com|twistys|tw)[-_\\.\\s]+/i, '');

  let modelName = '';
  let shootTitle = '';

  if (clean.includes(' - ')) {
    const parts = clean.split(' - ').map(p => p.trim());
    modelName = parts[0];
    shootTitle = parts.slice(1).join(' - ');
  } else if (parentModelName && parentModelName.toLowerCase() !== 'pictures' && parentModelName.toLowerCase() !== 'videos') {
    modelName = parentModelName;
    shootTitle = clean;
  } else {
    modelName = parentModelName || clean;
    shootTitle = clean;
  }

  // Clean date prefixes from shootTitle
  shootTitle = shootTitle.replace(/^(?:20\\d{2}[-._]\\d{2}[-._]\\d{2}|\\d{6})[-_\\.\\s]*/, '');
  shootTitle = shootTitle.replace(/^(?:twistys\\.com|twistys|tw)[-_\\.\\s]*/i, '');

  if (!shootTitle || shootTitle.toLowerCase() === modelName.toLowerCase()) {
    shootTitle = releaseDate ? \`Glamour Shoot \${releaseDate}\` : 'Pop Glamour Session';
  }

  return {
    modelName: (modelName || parentModelName || 'Twistys Star').trim(),
    shootTitle: shootTitle.trim(),
    releaseDate: releaseDate || new Date().toISOString().slice(0, 10),
    subBrand
  };
}

/**
 * Traverses root directory up to 3 levels deep to find candidate sets
 */
function findCandidateSets(rootPath) {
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

    const photoFiles = files.filter(f => /\\.(jpe?g|png|webp|avif)$/i.test(f.name) && !f.name.endsWith('-thumb.jpg') && !f.name.includes('.preview.')).map(f => f.name).sort();
    const videoFiles = files.filter(f => /\\.(mp4|mkv|webm|mov|wmv)$/i.test(f.name)).map(f => f.name).sort();

    // Case 1: Folder contains photos
    if (photoFiles.length > 0) {
      sets.push({
        folderPath: dirPath,
        folderName: path.basename(dirPath),
        parentModelName,
        relPath: path.relative(rootPath, dirPath).replace(/\\\\/g, '/'),
        photoFiles,
        videoFiles: videoFiles.slice(0, 1),
        type: videoFiles.length > 0 ? 'hybrid' : 'photo'
      });
      return;
    }

    // Case 2: Folder contains standalone video files
    if (videoFiles.length > 0) {
      for (const vf of videoFiles) {
        const base = path.basename(vf, path.extname(vf));
        const companionThumb = files.find(f => f.name === \`\${base}-thumb.jpg\` || f.name === \`\${base}.jpg\`)?.name || '';
        sets.push({
          folderPath: dirPath,
          folderName: base,
          parentModelName: parentModelName || path.basename(dirPath),
          relPath: path.relative(rootPath, dirPath).replace(/\\\\/g, '/'),
          photoFiles: companionThumb ? [companionThumb] : [],
          videoFiles: [vf],
          type: 'video',
          isSingleVideoFile: true
        });
      }
      return;
    }

    for (const d of dirs) {
      const nextParent = parentModelName || d.name;
      traverse(path.join(dirPath, d.name), depth + 1, nextParent);
    }
  }

  traverse(rootPath, 0, '');
  return sets;
}

/**
 * Main media scan routine
 */
function scanLocalMediaDirectory() {
  if (isScanRunning) {
    console.log('[TwistysArchive] Scan already in progress.');
    return { success: true, message: 'Scan already running' };
  }

  isScanRunning = true;
  console.log('🔍 [TwistysArchive] Starting full local media scan...');

  try {
    const mediaSources = getResolvedMediaPaths();
    let totalAdded = 0;
    let totalScanned = 0;

    for (const source of mediaSources) {
      if (!fs.existsSync(source.resolvedPath)) {
        console.warn(\`⚠️ [TwistysArchive] Source path does not exist: \${source.resolvedPath}\`);
        continue;
      }

      console.log(\`🔍 [TwistysArchive] Scanning source [\${source.name}]: \${source.resolvedPath}...\`);
      const candidates = findCandidateSets(source.resolvedPath);
      console.log(\`📁 Found \${candidates.length} candidate sets in [\${source.name}]\`);

      for (const cand of candidates) {
        totalScanned++;
        const parsed = parseTwistysFolderName(cand.folderName, cand.parentModelName);
        const modelSlug = slugify(parsed.modelName);
        const modelId = \`m-\${modelSlug}\`;

        // 1. Upsert Model
        const existingModel = db.prepare('SELECT * FROM models WHERE id = ? OR slug = ?').get(modelId, modelSlug);
        if (!existingModel) {
          db.prepare(\`
            INSERT INTO models (
              id, name, slug, avatar_url, banner_url, bio, country_code, country_name, country_flag,
              bust_size, bust_type, hair_color, eye_color, set_count
            ) VALUES (
              ?, ?, ?, ?, ?, ?, ?, ?, ?,
              '34B', 'Natural', 'Blonde', 'Hazel', 0
            )
          \`).run(
            modelId,
            parsed.modelName,
            modelSlug,
            \`/cache/thumbs/models/\${modelSlug}/avatar.webp\`,
            \`/cache/thumbs/models/\${modelSlug}/avatar.webp\`,
            \`Twistys glamour superstar \${parsed.modelName}.\`,
            'US',
            'United States',
            '🇺🇸'
          );
        }

        // 2. Set ID & Slug
        const titleSlug = slugify(parsed.shootTitle);
        const setSlug = \`\${modelSlug}-\${titleSlug}\`;
        const setId = \`s-\${setSlug}\`;

        const existingSet = db.prepare('SELECT id FROM sets WHERE id = ? OR slug = ?').get(setId, setSlug);

        // Calculate metadata
        let duration = 0;
        let resolution = '1080p FHD';
        let mainVideoFile = cand.videoFiles[0] || '';
        let fullVideoPath = mainVideoFile ? path.join(cand.folderPath, mainVideoFile) : '';

        if (fullVideoPath && fs.existsSync(fullVideoPath)) {
          const meta = getVideoMetadata(fullVideoPath);
          if (meta) {
            duration = meta.duration;
            resolution = meta.resolution;
          }
        }

        // Generate Cover Thumbnail
        const coverDest = path.join(THUMBS_DIR, 'sets', setSlug, 'cover.webp');
        let coverUrl = \`/cache/thumbs/sets/\${setSlug}/cover.webp\`;

        if (cand.photoFiles.length > 0) {
          const firstPhoto = path.join(cand.folderPath, cand.photoFiles[0]);
          generatePhotoThumbnail(firstPhoto, coverDest, 640);
        } else if (fullVideoPath && fs.existsSync(fullVideoPath)) {
          generateVideoThumbnail(fullVideoPath, coverDest, '00:00:05');
        }

        // Generate 5-point hover scrubbers for videos
        let scrubPaths = [];
        if (fullVideoPath && fs.existsSync(fullVideoPath)) {
          scrubPaths = generate5PointKeyframes(fullVideoPath, setSlug, duration || 60);
        }

        if (existingSet) {
          // Update counts & metadata
          db.prepare(\`
            UPDATE sets SET
              photo_count = ?,
              video_duration = ?,
              resolution = ?,
              cover_image = ?
            WHERE id = ?
          \`).run(
            cand.photoFiles.length,
            duration,
            resolution,
            coverUrl,
            existingSet.id
          );
        } else {
          // Insert new set
          db.prepare(\`
            INSERT INTO sets (
              id, model_id, title, slug, sub_brand, type, release_date, description,
              cover_image, photo_count, video_duration, resolution, folder_path, source_id
            ) VALUES (
              ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?
            )
          \`).run(
            setId,
            modelId,
            parsed.shootTitle,
            setSlug,
            parsed.subBrand,
            cand.type,
            parsed.releaseDate,
            \`Twistys exclusive \${cand.type} release featuring \${parsed.modelName}.\`,
            coverUrl,
            cand.photoFiles.length,
            duration,
            resolution,
            cand.relPath,
            source.id
          );

          // Link set_models
          db.prepare('INSERT OR IGNORE INTO set_models (set_id, model_id, is_primary) VALUES (?, ?, 1)').run(setId, modelId);
          totalAdded++;
        }

        // Insert media items
        const currentSetId = existingSet ? existingSet.id : setId;
        const insertMedia = db.prepare(\`
          INSERT OR IGNORE INTO media_items (
            id, set_id, type, filename, file_path, thumb_path, scrub_paths, duration, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        \`);

        // Index photos
        cand.photoFiles.forEach((pf, idx) => {
          const mediaId = \`m-\${currentSetId}-p-\${idx}\`;
          const relFilePath = cand.relPath ? \`\${cand.relPath}/\${pf}\` : pf;
          const mediaFilePath = \`/media/\${source.id}/\${relFilePath}\`;
          const thumbPath = \`/cache/thumbs/sets/\${setSlug}/\${pf}.webp\`;
          insertMedia.run(
            mediaId,
            currentSetId,
            'photo',
            pf,
            mediaFilePath,
            thumbPath,
            null,
            0,
            idx
          );
        });

        // Index video
        if (mainVideoFile) {
          const mediaId = \`m-\${currentSetId}-v-0\`;
          const relFilePath = cand.relPath ? \`\${cand.relPath}/\${mainVideoFile}\` : mainVideoFile;
          const mediaFilePath = \`/media/\${source.id}/\${relFilePath}\`;
          const thumbPath = \`/cache/thumbs/sets/\${setSlug}/cover.webp\`;
          insertMedia.run(
            mediaId,
            currentSetId,
            'video',
            mainVideoFile,
            mediaFilePath,
            thumbPath,
            JSON.stringify(scrubPaths),
            duration,
            0
          );
        }

        // Generate Model Avatar if missing
        const modelAvatarDest = path.join(THUMBS_DIR, 'models', modelSlug, 'avatar.webp');
        if (cand.photoFiles.length > 0 && !fs.existsSync(modelAvatarDest)) {
          const firstPhoto = path.join(cand.folderPath, cand.photoFiles[0]);
          generateModelAvatarThumbnail(firstPhoto, modelAvatarDest, 400, 600);
        }
      }
    }

    // Refresh model set counts
    db.prepare(\`
      UPDATE models SET set_count = (
        SELECT COUNT(*) FROM set_models sm WHERE sm.model_id = models.id
      )
    \`).run();

    // Clean legacy demo placeholder sets if real sets were discovered
    if (totalAdded > 0 || totalScanned > 0) {
      const demoSets = db.prepare("SELECT id FROM sets WHERE cover_image LIKE '/assets/demo/%'").all();
      if (demoSets.length > 0 && totalScanned > 0) {
        db.prepare("DELETE FROM sets WHERE cover_image LIKE '/assets/demo/%'").run();
        console.log(\`🧹 [TwistysArchive] Cleared \${demoSets.length} demo sets now that real media is indexed.\`);
      }
    }

    console.log(\`✅ [TwistysArchive] Scan complete. Added/indexed \${totalAdded} sets out of \${totalScanned} discovered.\`);
    return { success: true, added: totalAdded, totalScanned, paths: mediaSources.length };
  } catch (err) {
    console.error('Error in scanLocalMediaDirectory:', err);
    return { success: false, error: err.message };
  } finally {
    isScanRunning = false;
  }
}

function rescanSingleSet(setId) {
  scanLocalMediaDirectory();
  return { success: true };
}

module.exports = {
  scanLocalMediaDirectory,
  rescanSingleSet,
  generate5PointKeyframes,
  generatePhotoThumbnail,
  generateModelAvatarThumbnail,
  generateVideoThumbnail,
  getVideoMetadata,
  slugify
};
`;

const scannerPath = path.join(TWISTYS_DIR, 'server', 'scanner.js');
fs.writeFileSync(scannerPath, scannerContent, 'utf8');
console.log('[TwistysArchive] Wrote comprehensive server/scanner.js');

// 3. Update server/app.js to support /media and on-demand thumbnails
const appServerPath = path.join(TWISTYS_DIR, 'server', 'app.js');
if (fs.existsSync(appServerPath)) {
  let appCode = fs.readFileSync(appServerPath, 'utf8');

  // Add media serving, video streaming and on-demand thumbnail routes
  const mediaRoutesCode = `
// Dynamic Multi-Path Media Serving & 206 Range Streaming
app.use('/media', (req, res, next) => {
  const parts = req.url.split('?')[0].split('/').filter(Boolean);
  if (parts.length === 0) return res.status(404).end();

  const firstSegment = decodeURIComponent(parts[0]);
  const allSources = configManager.getResolvedMediaPaths();
  const matchedSource = allSources.find(s => s.id === firstSegment);

  let targetRoot = '';
  let subPath = '';

  if (matchedSource) {
    targetRoot = matchedSource.resolvedPath;
    subPath = parts.slice(1).map(decodeURIComponent).join(path.sep);
  } else {
    const primary = allSources.find(s => s.id === 'primary') || allSources[0];
    targetRoot = primary ? primary.resolvedPath : path.join(__dirname, '..', 'media');
    subPath = parts.map(decodeURIComponent).join(path.sep);
  }

  const fullPath = path.resolve(targetRoot, subPath);

  if (!fullPath.startsWith(path.resolve(targetRoot))) {
    return res.status(403).send('Forbidden');
  }

  if (!fs.existsSync(fullPath)) {
    return res.status(404).send('File not found');
  }

  res.sendFile(fullPath, { acceptRanges: true });
});

// On-Demand Model Avatar Thumbnail Generator
app.get('/cache/thumbs/models/:modelSlug/:filename', (req, res, next) => {
  const { modelSlug, filename } = req.params;
  const thumbPath = path.join(__dirname, '..', 'cache', 'thumbs', 'models', modelSlug, filename);

  if (fs.existsSync(thumbPath)) {
    return res.sendFile(thumbPath);
  }

  try {
    const model = db.getModelBySlug(modelSlug);
    if (!model) return next();

    // Find first set for model
    const set = db.db.prepare(\`
      SELECT s.* FROM sets s
      JOIN set_models sm ON s.id = sm.set_id
      WHERE sm.model_id = ?
      ORDER BY s.release_date DESC LIMIT 1
    \`).get(model.id);

    if (!set) return next();

    const sources = configManager.getResolvedMediaPaths();
    const source = sources.find(s => s.id === set.source_id);
    if (!source) return next();

    const folderPath = path.join(source.resolvedPath, set.folder_path);
    if (!fs.existsSync(folderPath)) return next();

    const files = fs.readdirSync(folderPath);
    const firstPhoto = files.find(f => /\\.(jpe?g|png|webp|avif)$/i.test(f));
    if (firstPhoto) {
      const ok = scanner.generateModelAvatarThumbnail(path.join(folderPath, firstPhoto), thumbPath, 400, 600);
      if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
    }
  } catch (err) {
    console.error('Twistys model avatar on-demand error:', err);
  }

  next();
});

// On-Demand Set Thumbnail Generator
app.get('/cache/thumbs/sets/:setSlug/:filename', (req, res, next) => {
  const { setSlug, filename } = req.params;
  const thumbPath = path.join(__dirname, '..', 'cache', 'thumbs', 'sets', setSlug, filename);

  if (fs.existsSync(thumbPath)) {
    return res.sendFile(thumbPath);
  }

  try {
    const set = db.getSetBySlug(setSlug);
    if (!set) return next();

    const sources = configManager.getResolvedMediaPaths();
    const source = sources.find(s => s.id === set.source_id);
    if (!source) return next();

    const folderPath = path.join(source.resolvedPath, set.folder_path);
    if (!fs.existsSync(folderPath)) return next();

    const files = fs.readdirSync(folderPath);
    const photoFiles = files.filter(f => /\\.(jpe?g|png|webp|avif)$/i.test(f)).sort();

    if (filename === 'cover.webp') {
      if (photoFiles.length > 0) {
        const ok = scanner.generatePhotoThumbnail(path.join(folderPath, photoFiles[0]), thumbPath, 640);
        if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
      }
      const videoFiles = files.filter(f => /\\.(mp4|mkv|webm|mov)$/i.test(f)).sort();
      if (videoFiles.length > 0) {
        const ok = scanner.generateVideoThumbnail(path.join(folderPath, videoFiles[0]), thumbPath, '00:00:05');
        if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
      }
    } else if (filename.startsWith('scrub_')) {
      const videoFiles = files.filter(f => /\\.(mp4|mkv|webm|mov)$/i.test(f)).sort();
      if (videoFiles.length > 0) {
        scanner.generate5PointKeyframes(path.join(folderPath, videoFiles[0]), setSlug, set.video_duration || 60);
        if (fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
      }
    } else {
      // Direct photo thumbnail
      const originalFile = filename.replace(/\\.webp$/, '');
      const matched = photoFiles.find(f => f.toLowerCase() === originalFile.toLowerCase() || f.toLowerCase() === filename.toLowerCase());
      if (matched) {
        const ok = scanner.generatePhotoThumbnail(path.join(folderPath, matched), thumbPath, 480);
        if (ok && fs.existsSync(thumbPath)) return res.sendFile(thumbPath);
      }
    }
  } catch (err) {
    console.error('Twistys set thumb error:', err);
  }

  next();
});

// Update Video Streaming Route (HTTP 206 Partial Content)
app.get('/api/video/stream/:id', (req, res) => {
  try {
    const item = db.db.prepare('SELECT * FROM media_items WHERE id = ?').get(req.params.id);
    if (!item) return res.status(404).send('Media item not found');

    const filePathUrl = item.file_path || '';
    const parts = filePathUrl.replace(/^\\/media\\//, '').split('/').map(decodeURIComponent);
    const sourceId = parts[0];
    const subPath = parts.slice(1).join(path.sep);

    const allSources = configManager.getResolvedMediaPaths();
    const matchedSource = allSources.find(s => s.id === sourceId) || allSources[0];
    if (!matchedSource) return res.status(404).send('Source not found');

    const fullPath = path.resolve(matchedSource.resolvedPath, subPath);
    if (!fs.existsSync(fullPath)) return res.status(404).send('Video file not found on disk');

    res.sendFile(fullPath, { acceptRanges: true });
  } catch (err) {
    res.status(500).send(err.message);
  }
});
`;

  // Insert before fallback SPA router if not already present
  if (!appCode.includes('Dynamic Multi-Path Media Serving')) {
    appCode = appCode.replace('// Fallback SPA Router', mediaRoutesCode + '\n// Fallback SPA Router');
    fs.writeFileSync(appServerPath, appCode, 'utf8');
    console.log('[TwistysArchive] Added media serving and on-demand thumbnail generation to server/app.js');
  }
}

console.log('TwistysArchive scanner fix applied successfully.');
