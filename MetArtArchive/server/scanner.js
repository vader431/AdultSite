
let isScanRunning = false;
let lastScanStats = {
  scannedAt: null,
  totalProcessed: 0,
  durationMs: 0
};

function getScanStatus() {
  return {
    isScanRunning,
    ...lastScanStats,
    queue: {
      pending: 0,
      active: isScanRunning ? 1 : 0
    }
  };
}
/**
 * MetArt & MetArtX Atelier Media Ingestion Scanner
 */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { db } = require('./db');
const performersProvider = require('./providers/performers');

const CACHE_DIR = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'thumbs');

function slugify(text) {
  return (text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function generateWebPThumb(src, dest, width = 600) {
  if (fs.existsSync(dest)) return true;
  ensureDir(path.dirname(dest));
  try {
    const res = spawnSync('ffmpeg', [
      '-y', '-i', src,
      '-vf', `scale=${width}:-1:flags=lanczos`,
      '-q:v', '80',
      dest
    ], { stdio: 'ignore', timeout: 15000 });
    return res.status === 0;
  } catch (e) {
    return false;
  }
}

function generateVideoFrame(videoPath, dest, timeOffset = 5) {
  if (fs.existsSync(dest)) return true;
  ensureDir(path.dirname(dest));
  try {
    const res = spawnSync('ffmpeg', [
      '-y', '-ss', timeOffset.toString(),
      '-i', videoPath,
      '-vframes', '1',
      '-vf', 'scale=600:-1:flags=lanczos',
      '-q:v', '80',
      dest
    ], { stdio: 'ignore', timeout: 15000 });
    return res.status === 0;
  } catch (e) {
    return false;
  }
}

function generate5PointScrubbers(videoPath, setSlug, duration = 300) {
  const setThumbDir = path.join(CACHE_DIR, 'sets', setSlug);
  ensureDir(setThumbDir);
  const scrubPaths = [];
  const percentages = [0.1, 0.25, 0.5, 0.75, 0.9];
  for (let i = 0; i < 5; i++) {
    const frameTime = Math.max(1, Math.floor(duration * percentages[i]));
    const destName = `scrub_${i * 20}.webp`;
    const destPath = path.join(setThumbDir, destName);
    generateVideoFrame(videoPath, destPath, frameTime);
    const standardName = `scrub_${i}.webp`;
    const standardPath = path.join(setThumbDir, standardName);
    if (fs.existsSync(destPath) && !fs.existsSync(standardPath)) {
      try { fs.copyFileSync(destPath, standardPath); } catch (_) {}
    }
    scrubPaths.push(`/cache/thumbs/sets/${setSlug}/${destName}`);
  }
  return scrubPaths;
}

function parseMetArtRelease(entryName) {
  // Pattern 1: MetArt_2024-06-03_PRESENTING-CLAIRE-ROOS-CLAIRE-ROOS-by-SANDRA-SHINE...
  let m = entryName.match(/MetArt_(\d{4}-\d{2}-\d{2})_(.*?)-by-(.*?)(?:_|$)/i);
  if (m) {
    const date = m[1];
    const rawTitle = m[2].replace(/-/g, ' ');
    const photographer = m[3].replace(/-/g, ' ');
    let model = rawTitle.replace(/^PRESENTING\s+/i, '').replace(/CLAIRE ROOS\s+CLAIRE ROOS/i, 'Claire Roos').trim();
    return { brand: 'metart', date, title: rawTitle, model, photographer };
  }

  // Pattern 2: MAX_2024-05-05_FORFEIT-1-MILA-AZUL-by-JAMES-ALLEN...
  m = entryName.match(/MAX_(\d{4}-\d{2}-\d{2})_(.*?)-by-(.*?)(?:_|$)/i);
  if (m) {
    const date = m[1];
    const rawTitle = m[2].replace(/-/g, ' ');
    const photographer = m[3].replace(/-/g, ' ');
    return { brand: 'metartx', date, title: rawTitle, model: 'Mila Azul', photographer };
  }

  // Pattern 3: metartx.16.08.30.sybil.a.spring.is.in.the.air.mp4
  m = entryName.match(/metartx\.(\d{2})\.(\d{2})\.(\d{2})\.([a-z0-9\.]+)\.(.*?)(?:\.4k|\.mp4|\.zip|$)/i);
  if (m) {
    const date = `20${m[1]}-${m[2]}-${m[3]}`;
    const raw = (m[4] + '.' + m[5]).toLowerCase();
    let model = m[4].replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    let title = m[5].replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    if (raw.includes('mila.azul')) {
      model = 'Mila Azul';
      title = raw.replace(/.*mila\.azul\./i, '').replace(/\.4k|\.mp4/gi, '').replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    } else if (raw.includes('sybil.a')) {
      model = 'Sybil A';
      title = raw.replace(/.*sybil\.a\./i, '').replace(/\.4k|\.mp4/gi, '').replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }
    return { brand: 'metartx', date, title: title.trim(), model: model.trim(), photographer: 'MetArtX Studio' };
  }

  // Pattern 4: MetArtX.com 2016-07-31 Sybil A - In The Bathroom.mp4
  m = entryName.match(/MetArtX(?:\.com)?\s+(\d{4}-\d{2}-\d{2})\s+([^-]+)\s*-\s*(.*)/i);
  if (m) {
    return { brand: 'metartx', date: m[1], model: m[2].trim(), title: m[3].replace(/\.(mp4|zip)$/i, '').trim(), photographer: 'MetArtX Studio' };
  }

  // Pattern 5: Claire Roos - Turn It Off, Turn Me On 2 - UltraHD - 4k.mp4
  m = entryName.match(/^(Claire Roos|Mila Azul|Sybil A)\s*-\s*(.*?)(?:\s*-\s*UltraHD|\s*-\s*4k|\.mp4|\.zip|$)/i);
  if (m) {
    const title = m[2].replace(/\s*-\s*UltraHD.*/i, '').trim();
    return { brand: 'metartx', date: '2024-05-01', model: m[1].trim(), title, photographer: 'MetArtX Studio' };
  }

  // Pattern 6: PM-0038-197 2016-05-12 Mila Azul - Presenting Mila Azul
  m = entryName.match(/(\d{4}-\d{2}-\d{2})\s+(.*?)\s*-\s*(.*)/i);
  if (m) {
    return { brand: 'metart', date: m[1], model: m[2].trim(), title: m[3].trim(), photographer: 'Leonardo' };
  }

  // Special Folders: Natalia I in BnatactG / BnatpresG
  if (entryName === 'BnatactG') {
    return { brand: 'metart', date: '2015-08-10', model: 'Natalia I', title: 'Active', photographer: 'Majoly' };
  }
  if (entryName === 'BnatpresG') {
    return { brand: 'metart', date: '2015-07-20', model: 'Natalia I', title: 'Presenting Natalia', photographer: 'Majoly' };
  }

  // Fallback
  const clean = entryName.replace(/\.(mp4|zip)$/i, '').replace(/[-_]/g, ' ');
  return { brand: 'metart', date: '2024-01-01', model: clean, title: clean, photographer: 'Studio' };
}

function getOrCreateModel(name) {
  let m = db.prepare("SELECT * FROM models WHERE LOWER(name) = LOWER(?)").get(name);
  if (!m) {
    const slug = slugify(name);
    const id = `m-${slug}`;
    db.prepare("INSERT INTO models (id, name, slug) VALUES (?, ?, ?)").run(id, name, slug);
    m = db.prepare("SELECT * FROM models WHERE id = ?").get(id);
    
    // Asynchronous metadata enrichment
    performersProvider.lookupPerformer(name).then(data => {
      if (data) {
        db.prepare(`
          UPDATE models SET birthdate = COALESCE(?, birthdate), country = COALESCE(?, country),
          aliases = COALESCE(?, aliases), measurements = COALESCE(?, measurements) WHERE id = ?
        `).run(data.birthdate || null, data.countryName || data.country || null, (data.aliases || []).join(', '), data.measurements || null, id);
      }
    }).catch(() => {});
  }
  return m;
}

function getOrCreateArtist(name) {
  let a = db.prepare("SELECT * FROM artists WHERE LOWER(name) = LOWER(?)").get(name);
  if (!a) {
    const slug = slugify(name);
    const id = `art-${slug}`;
    db.prepare("INSERT INTO artists (id, name, slug) VALUES (?, ?, ?)").run(id, name, slug);
    a = db.prepare("SELECT * FROM artists WHERE id = ?").get(id);
  }
  return a;
}

function scanAllMedia() {
  if (isScanRunning) return getScanStatus();
  isScanRunning = true;
  const scanStart = Date.now();
  console.log('[MetArt Scanner] Starting library scan...');
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8'));

  for (const mp of config.mediaPaths || []) {
    if (!mp.enabled || !fs.existsSync(mp.path)) continue;
    console.log(`Scanning ${mp.name} (${mp.path})...`);

    const entries = fs.readdirSync(mp.path);
    for (const entry of entries) {
      if (entry.startsWith('.') || entry.endsWith('.zip')) continue;
      const fullPath = path.join(mp.path, entry);
      const isDir = fs.statSync(fullPath).isDirectory();
      const isVideo = entry.match(/\.(mp4|mkv|mov|webm)$/i);

      if (!isDir && !isVideo) continue;

      const parsed = parseMetArtRelease(entry);
      const model = getOrCreateModel(parsed.model);
      const artist = getOrCreateArtist(parsed.photographer);
      const setSlug = slugify(`${parsed.brand}-${parsed.date}-${parsed.model}-${parsed.title}`);
      const setId = `set-${setSlug}`;

      let coverUrl = null;
      let photoCount = 0;
      let duration = 0;
      let scrubPaths = [];

      if (isDir) {
        const files = fs.readdirSync(fullPath).filter(f => f.match(/\.(jpe?g|png|webp)$/i));
        photoCount = files.length;
        if (photoCount > 0) {
          const firstPhoto = path.join(fullPath, files[0]);
          const coverDest = path.join(CACHE_DIR, 'sets', setSlug, 'cover.webp');
          generateWebPThumb(firstPhoto, coverDest);
          coverUrl = `/cache/thumbs/sets/${setSlug}/cover.webp`;
        }
      } else if (isVideo) {
        duration = 1800; // default estimated duration
        const coverDest = path.join(CACHE_DIR, 'sets', setSlug, 'cover.webp');
        generateVideoFrame(fullPath, coverDest, 15);
        coverUrl = `/cache/thumbs/sets/${setSlug}/cover.webp`;
        scrubPaths = generate5PointScrubbers(fullPath, setSlug, duration);
      }

      const existing = db.prepare("SELECT id FROM sets WHERE id = ?").get(setId);
      if (!existing) {
        db.prepare(`
          INSERT INTO sets (
            id, model_id, artist_id, artist_name, title, slug, brand, type,
            release_date, shoot_date, cover_image, photo_count, video_duration,
            resolution, folder_path, source_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          setId, model.id, artist.id, artist.name, parsed.title, setSlug, parsed.brand,
          isDir ? 'photos' : 'video', parsed.date, parsed.date, coverUrl, photoCount,
          duration, isVideo ? '4K UHD' : '60MP', entry, mp.id
        );
        db.prepare("INSERT OR IGNORE INTO set_models (set_id, model_id) VALUES (?, ?)").run(setId, model.id);
        console.log(`  + Indexed: [${parsed.brand.toUpperCase()}] ${parsed.title} (${parsed.model})`);
      }
    }
  }

  // Update counts
  db.exec(`
    UPDATE models SET set_count = (SELECT COUNT(*) FROM set_models WHERE model_id = models.id);
    UPDATE artists SET shoot_count = (SELECT COUNT(*) FROM sets WHERE artist_id = artists.id);
  `);
  console.log('[MetArt Scanner] Scan completed successfully.');
}

module.exports = { scanAllMedia, getScanStatus };
if (require.main === module) scanAllMedia();
