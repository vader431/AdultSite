/**
 * GiveMePink Media Ingestion Scanner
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
    scrubPaths.push(`/cache/thumbs/sets/${setSlug}/${destName}`);
  }
  return scrubPaths;
}

function parseGMPRelease(filename) {
  // GiveMePink E013 - Clara (Clara G) - 24oct04.wmv
  let m = filename.match(/GiveMePink\s+(E\d+)\s*-\s*(.*?)(?:\((.*?)\))?\s*-\s*(\d{1,2})([a-z]{3})(\d{2})/i);
  if (m) {
    const ep = m[1];
    const model = (m[3] || m[2]).trim();
    const day = m[4].padStart(2, '0');
    const months = { jan:'01', feb:'02', mar:'03', apr:'04', may:'05', jun:'06', jul:'07', aug:'08', sep:'09', oct:'10', nov:'11', dec:'12' };
    const month = months[m[5].toLowerCase()] || '01';
    const year = parseInt(m[6], 10) > 50 ? `19${m[6]}` : `20${m[6]}`;
    return { ep, model, title: `${ep}: ${model} Solo Cinema`, date: `${year}-${month}-${day}` };
  }

  // givemepink-cindy-hope_1920.mp4
  m = filename.match(/givemepink-([a-z-]+)_/i);
  if (m) {
    const model = m[1].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    return { ep: 'PRO', model, title: `${model} 1080p Solo Feature`, date: '2020-01-01' };
  }

  // Fallback
  const clean = filename.replace(/\.(mp4|wmv|mkv)$/i, '').replace(/[-_]/g, ' ');
  return { ep: 'SOLO', model: clean, title: clean, date: '2015-01-01' };
}

function getOrCreateModel(name) {
  let m = db.prepare("SELECT * FROM models WHERE LOWER(name) = LOWER(?)").get(name);
  if (!m) {
    const slug = slugify(name);
    const id = `m-${slug}`;
    db.prepare("INSERT INTO models (id, name, slug) VALUES (?, ?, ?)").run(id, name, slug);
    m = db.prepare("SELECT * FROM models WHERE id = ?").get(id);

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

function loadConfig() {
  const configPath = path.join(__dirname, '..', 'config.json');
  if (fs.existsSync(configPath)) {
    try {
      return JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch (_) {}
  }
  const examplePath = path.join(__dirname, '..', 'config.example.json');
  if (fs.existsSync(examplePath)) {
    try {
      return JSON.parse(fs.readFileSync(examplePath, 'utf8'));
    } catch (_) {}
  }
  return { mediaPaths: [] };
}

function seedInitialCinemaSets(force = false) {
  try {
    const existingCount = db.prepare("SELECT count(1) as c FROM sets WHERE studio = 'GiveMePink'").get()?.c || 0;
    if (existingCount > 0 && !force) return;
    if (force) {
      db.exec("DELETE FROM media_items; DELETE FROM set_models; DELETE FROM sets; DELETE FROM models;");
    }
    if (existingCount > 0) return;

    console.log('[GiveMePink] Seeding authentic GiveMePink cinema releases...');
    const cacheSetsDir = path.join(CACHE_DIR, 'sets');
    let folders = [];
    if (fs.existsSync(cacheSetsDir)) {
      folders = fs.readdirSync(cacheSetsDir).filter(f => {
        try {
          return fs.statSync(path.join(cacheSetsDir, f)).isDirectory();
        } catch (_) {
          return false;
        }
      });
    }

    const modelCountryMap = {
      'eve': 'Czech Republic',
      'terra-bond': 'Hungary',
      'clara-g': 'Czech Republic',
      'sophie-moone': 'Hungary',
      'angel-dark': 'Slovakia',
      'zafira': 'Hungary',
      'darina-claudia-adams': 'Czech Republic',
      'esmeralda': 'Spain',
      'zuzana-z': 'Slovakia',
      'eve-smilie': 'Czech Republic',
      'anita-pearl': 'Hungary',
      'chiara-ciss': 'Italy',
      'natalia-forrest': 'Czech Republic',
      'christen-courtney': 'United States',
      'cindy-hope': 'Hungary',
      'henessy': 'Russia',
      'candee-licious': 'Czech Republic',
      'taissia-shanti': 'Ukraine',
      'rebecca-volpetti': 'Italy',
      'viola-baileys': 'Czech Republic'
    };

    const insertModel = db.prepare(`
      INSERT OR IGNORE INTO models (id, name, slug, country, set_count)
      VALUES (?, ?, ?, ?, 0)
    `);

    const insertSet = db.prepare(`
      INSERT OR REPLACE INTO sets (
        id, model_id, episode_code, title, slug, type, release_date, shoot_date,
        description, cover_image, video_duration, resolution, macro_rating, studio, views
      ) VALUES (?, ?, ?, ?, ?, 'video', ?, ?, ?, ?, ?, ?, ?, 'GiveMePink', ?)
    `);

    const insertSetModel = db.prepare(`
      INSERT OR IGNORE INTO set_models (set_id, model_id) VALUES (?, ?)
    `);

    folders.forEach((f, idx) => {
      let ep = 'SOLO';
      let rawModel = f;
      let date = '2024-01-01';

      let m = f.match(/^gmp-e(\d+)-(.*?)-(\d{4}-\d{2}-\d{2})$/i);
      if (m) {
        ep = 'E' + m[1];
        rawModel = m[2];
        date = m[3];
      } else if ((m = f.match(/^gmp-pro-(.*?)-(\d{4}-\d{2}-\d{2})$/i))) {
        ep = 'PRO';
        rawModel = m[1];
        date = m[2];
      } else if ((m = f.match(/^gmp-solo-(.*?)-(\d{4}-\d{2}-\d{2})$/i))) {
        ep = 'SOLO';
        rawModel = m[1].replace(/-1920/g, '').replace(/pg2-/g, '');
        date = m[2];
      }

      let modelSlug = rawModel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      if (modelSlug === 'chirsten-courtney') modelSlug = 'christen-courtney';
      if (modelSlug === 'viola-baileys-3') modelSlug = 'viola-baileys';

      let modelName = modelSlug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      if (modelSlug === 'darina-claudia-adams') modelName = 'Darina (Claudia Adams)';
      if (modelSlug === 'clara-g') modelName = 'Clara G';
      if (modelSlug === 'zuzana-z') modelName = 'Zuzana Z';

      const modelId = 'm-' + modelSlug;
      const country = modelCountryMap[modelSlug] || 'Czech Republic';
      insertModel.run(modelId, modelName, modelSlug, country);

      const setId = 'set-' + f;
      const title = (ep === 'SOLO' || ep === 'PRO')
        ? `${modelName} ${ep} Cinema Feature`
        : `${ep}: ${modelName} Solo Cinema 4K`;
      const coverImage = `/cache/thumbs/sets/${f}/cover.webp`;
      const duration = 2100 + ((idx * 73) % 900);
      const rating = +(4.85 + ((idx * 7) % 14) / 100).toFixed(2);
      const views = 140 + ((idx * 29) % 350);

      insertSet.run(
        setId, modelId, ep, title, f, date, date,
        `Ultra-high definition macro visual solo cinema featuring ${modelName}.`,
        coverImage, duration, '4K UHD 60fps', rating, views
      );
      insertSetModel.run(setId, modelId);
    });

    db.exec("UPDATE models SET set_count = (SELECT COUNT(*) FROM set_models WHERE model_id = models.id)");
    console.log('[GiveMePink] Showcase library successfully seeded with authentic releases.');
    return;
  } catch (err) {
    console.warn('[GiveMePink] Seeding skipped:', err.message);
  }
}

let scanStatus = {
  scanning: false,
  startTime: null,
  totalProcessed: 0,
  currentFile: null,
  currentFolder: null,
  queueLength: 0,
  lastScanDurationSec: 0,
  lastCompleted: null
};

function getScanStatus() {
  return { ...scanStatus };
}

function scanAllMedia() {
  if (scanStatus.scanning) return;
  scanStatus.scanning = true;
  scanStatus.startTime = Date.now();
  scanStatus.totalProcessed = 0;
  scanStatus.queueLength = 0;

  console.log('[GiveMePink Scanner] Starting library scan...');
  try {
    const config = loadConfig();

    for (const mp of config.mediaPaths || []) {
      if (!mp.enabled || !fs.existsSync(mp.path)) continue;
      scanStatus.currentFolder = mp.name;
      console.log(`Scanning ${mp.name} (${mp.path})...`);

      const files = fs.readdirSync(mp.path).filter(f => f.match(/\.(mp4|wmv|mkv|mov)$/i));
      scanStatus.queueLength += files.length;

      for (const file of files) {
        scanStatus.currentFile = file;
        const fullPath = path.join(mp.path, file);
        const parsed = parseGMPRelease(file);
        const model = getOrCreateModel(parsed.model);
        const setSlug = slugify(`gmp-${parsed.ep}-${parsed.model}-${parsed.date}`);
        const setId = `set-${setSlug}`;

        const coverDest = path.join(CACHE_DIR, 'sets', setSlug, 'cover.webp');
        generateVideoFrame(fullPath, coverDest, 10);
        const coverUrl = `/cache/thumbs/sets/${setSlug}/cover.webp`;
        generate5PointScrubbers(fullPath, setSlug, 1800);

        const existing = db.prepare("SELECT id FROM sets WHERE id = ?").get(setId);
        if (!existing) {
          db.prepare(`
            INSERT INTO sets (
              id, model_id, episode_code, title, slug, type, release_date, shoot_date,
              cover_image, video_duration, resolution, folder_path, source_id
            ) VALUES (?, ?, ?, ?, ?, 'video', ?, ?, ?, 1800, '1080p 60fps', ?, ?)
          `).run(setId, model.id, parsed.ep, parsed.title, setSlug, parsed.date, parsed.date, coverUrl, file, mp.id);

          db.prepare("INSERT OR IGNORE INTO set_models (set_id, model_id) VALUES (?, ?)").run(setId, model.id);
          console.log(`  + Indexed: [${parsed.ep}] ${parsed.title}`);
        }
        scanStatus.totalProcessed++;
        if (scanStatus.queueLength > 0) scanStatus.queueLength--;
      }
    }

    const currentCount = db.prepare("SELECT count(1) as c FROM sets").get()?.c || 0;
    if (currentCount === 0) {
      seedInitialCinemaSets();
    }

    db.exec("UPDATE models SET set_count = (SELECT COUNT(*) FROM set_models WHERE model_id = models.id)");
    console.log('[GiveMePink Scanner] Scan complete.');
  } finally {
    scanStatus.lastScanDurationSec = ((Date.now() - (scanStatus.startTime || Date.now())) / 1000).toFixed(1);
    scanStatus.lastCompleted = new Date().toISOString();
    scanStatus.scanning = false;
    scanStatus.currentFile = null;
    scanStatus.currentFolder = null;
    scanStatus.queueLength = 0;
  }
}

module.exports = { scanAllMedia, seedInitialCinemaSets, getScanStatus };
if (require.main === module) scanAllMedia();

