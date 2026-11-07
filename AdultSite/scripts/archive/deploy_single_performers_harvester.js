/**
 * Deploy Harvester & Scaffolder Scripts to SinglePerformers parent workspace
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = 'C:\\Users\\User\\Desktop\\SinglePerformers\\scripts';
fs.mkdirSync(TARGET_DIR, { recursive: true });

// Read the harvester content and write to SinglePerformers/scripts/harvest_performer.js
const harvesterCode = `/**
 * Universal Cross-Studio Performer Harvester & Normalizer
 * Extracts release records, co-stars, biometrics, and media assets
 * from the 9 primary studio vaults into a targeted single-performer SQLite WAL database.
 * 
 * Usage:
 *   node scripts/harvest_performer.js --name "Jenna Sativa" --slug jennasativa
 */

const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
let performerName = '';
let performerSlug = '';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--name' && args[i + 1]) performerName = args[++i];
  else if (args[i] === '--slug' && args[i + 1]) performerSlug = args[++i];
}

if (!performerName) {
  console.error('Error: Performer name is required. Example: --name "Jenna Sativa" --slug jennasativa');
  process.exit(1);
}

if (!performerSlug) {
  performerSlug = performerName.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

const DESKTOP = 'C:\\\\Users\\\\User\\\\Desktop';
const TARGET_DIR = path.join(DESKTOP, 'SinglePerformers', performerSlug);
const TARGET_DB_PATH = path.join(TARGET_DIR, 'data', 'library.sqlite');

console.log('======================================================');
console.log(' HARVESTING PORTAL: ' + performerName.toUpperCase());
console.log(' Target Directory: ' + TARGET_DIR);
console.log('======================================================\\n');

// Ensure directories
fs.mkdirSync(path.join(TARGET_DIR, 'data'), { recursive: true });
fs.mkdirSync(path.join(TARGET_DIR, 'cache', 'thumbs'), { recursive: true });
fs.mkdirSync(path.join(TARGET_DIR, 'cache', 'scrubbers'), { recursive: true });

// Initialize Target SQLite DB with WAL mode
const targetDb = new DatabaseSync(TARGET_DB_PATH);
targetDb.exec('PRAGMA journal_mode = WAL;');
targetDb.exec('PRAGMA synchronous = NORMAL;');

// Create Target Schema
targetDb.exec(\`
  CREATE TABLE IF NOT EXISTS performer_profile (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    aliases TEXT,
    bio TEXT,
    birthdate TEXT,
    deathdate TEXT,
    country TEXT,
    ethnicity TEXT,
    height TEXT,
    weight TEXT,
    measurements TEXT,
    bust_cup TEXT,
    bust_band TEXT,
    waist TEXT,
    hips TEXT,
    is_natural INTEGER DEFAULT 1,
    avatar_url TEXT,
    banner_url TEXT,
    debut_date TEXT,
    latest_date TEXT,
    total_releases INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS studios (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    color_accent TEXT,
    vault_port INTEGER,
    release_count INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS co_stars (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    avatar_url TEXT,
    country TEXT,
    measurements TEXT,
    height TEXT,
    scene_count INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS releases (
    id TEXT PRIMARY KEY,
    studio_code TEXT NOT NULL,
    studio_name TEXT NOT NULL,
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    release_date TEXT,
    shoot_date TEXT,
    shoot_location TEXT,
    type TEXT DEFAULT 'video',
    cover_image TEXT,
    video_path TEXT,
    scrubber_path TEXT,
    photo_count INTEGER DEFAULT 0,
    video_duration INTEGER DEFAULT 0,
    rating REAL DEFAULT 0,
    user_rating REAL DEFAULT 0,
    description TEXT,
    is_favorite INTEGER DEFAULT 0,
    raw_source_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS release_co_stars (
    release_id TEXT NOT NULL,
    co_star_id TEXT NOT NULL,
    PRIMARY KEY (release_id, co_star_id)
  );

  CREATE TABLE IF NOT EXISTS milestones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    date TEXT,
    category TEXT,
    description TEXT,
    badge_icon TEXT
  );
\`);

console.log('[Schema] Target SQLite WAL database initialized.');

// Helper: Slugify
function slugify(text) {
  return String(text || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Global Performer Aggregated Biometrics
let bioData = {
  id: 'p-' + performerSlug,
  name: performerName,
  slug: performerSlug,
  aliases: '',
  bio: '',
  birthdate: '',
  deathdate: '',
  country: '',
  ethnicity: '',
  height: '',
  weight: '',
  measurements: '',
  avatar_url: '',
  banner_url: ''
};

const allReleases = [];
const coStarsMap = new Map();
const studioCounts = {};

function registerStudio(code, name, color, port) {
  targetDb.prepare(\`
    INSERT INTO studios (id, name, code, color_accent, vault_port, release_count)
    VALUES (?, ?, ?, ?, ?, 0)
    ON CONFLICT(id) DO UPDATE SET name = excluded.name, color_accent = excluded.color_accent, vault_port = excluded.vault_port
  \`).run(code, name, code, color, port);
}

registerStudio('itc', 'InTheCrack', '#e50914', 3000);
registerStudio('dd', 'DigitalDesire', '#00d2ff', 3001);
registerStudio('metart', 'MetArt', '#d4af37', 3002);
registerStudio('twistys', 'Twistys', '#ff1493', 3003);
registerStudio('gmp', 'GiveMePink', '#ff69b4', 3004);
registerStudio('gw', 'Girlsway', '#8a2be2', 3005);
registerStudio('cv', 'CinemaVault', '#e6b800', 3006);
registerStudio('wlt', 'WeLiveTogether', '#00ffcc', 3007);
registerStudio('penthouse', 'Penthouse', '#ffd700', 3010);

// 1. InTheCrack (AdultSite)
try {
  const dbPath = path.join(DESKTOP, 'AdultSite', 'data', 'library.sqlite');
  if (fs.existsSync(dbPath)) {
    const itcDb = new DatabaseSync(dbPath);
    const model = itcDb.prepare("SELECT * FROM models WHERE name LIKE ?").all(\`%\${performerName}%\`)[0];
    if (model) {
      if (!bioData.country && model.country) bioData.country = model.country;
      if (!bioData.birthdate && model.birthdate) bioData.birthdate = model.birthdate;
      if (!bioData.ethnicity && model.ethnicity) bioData.ethnicity = model.ethnicity;
      if (!bioData.height && model.height) bioData.height = model.height;
      if (!bioData.weight && model.weight) bioData.weight = model.weight;
      if (!bioData.measurements && model.measurements) bioData.measurements = model.measurements;
      if (!bioData.bio && model.bio) bioData.bio = model.bio;
      if (!bioData.avatar_url && model.avatar_url) bioData.avatar_url = model.avatar_url;
      if (!bioData.banner_url && model.banner_url) bioData.banner_url = model.banner_url;

      const sets = itcDb.prepare(\`
        SELECT s.* FROM sets s
        JOIN set_models sm ON s.id = sm.set_id
        WHERE sm.model_id = ?
        ORDER BY s.release_date DESC, s.set_number DESC
      \`).all(model.id);

      console.log(\`[AdultSite] Found \${sets.length} release(s) for \${model.name}\`);
      for (const s of sets) {
        allReleases.push({
          id: \`itc-\${s.set_number || s.id}\`,
          studio_code: 'itc',
          studio_name: 'InTheCrack',
          title: s.title || \`#\${s.set_number} \${model.name}\`,
          slug: slugify(s.title || \`itc-\${s.set_number}\`),
          release_date: s.release_date || null,
          shoot_date: s.shoot_date || null,
          shoot_location: s.shoot_location || null,
          type: s.type || 'photo',
          cover_image: s.cover_image || \`/api/itc/cover/\${s.set_number}\`,
          video_path: null,
          scrubber_path: \`/cache/thumbs/sets/\${s.slug}/scrub_%d.webp\`,
          photo_count: s.photo_count || 0,
          video_duration: s.video_duration || 0,
          rating: s.rating || 0,
          user_rating: s.user_rating || 0,
          description: s.description || null,
          raw_source_id: String(s.id),
          co_stars: []
        });
        studioCounts['itc'] = (studioCounts['itc'] || 0) + 1;
      }
    }
  }
} catch (e) {
  console.warn('[AdultSite] Extraction warning:', e.message);
}

// 2. WeLiveTogether
try {
  const dbPath = path.join(DESKTOP, 'WeLiveTogether', 'data', 'library.sqlite');
  if (fs.existsSync(dbPath)) {
    const wltDb = new DatabaseSync(dbPath);
    const rm = wltDb.prepare("SELECT * FROM roommates WHERE name LIKE ?").all(\`%\${performerName}%\`)[0];
    if (rm) {
      if (!bioData.measurements && rm.measurements) bioData.measurements = rm.measurements;
      if (!bioData.height && rm.height) bioData.height = rm.height;
      if (!bioData.avatar_url && rm.avatar_url) bioData.avatar_url = rm.avatar_url;

      const scenes = wltDb.prepare(\`
        SELECT s.* FROM scenes s
        JOIN scene_roommates sr ON s.id = sr.scene_id
        WHERE sr.roommate_id = ?
        ORDER BY s.release_date DESC
      \`).all(rm.id);

      console.log(\`[WeLiveTogether] Found \${scenes.length} scene(s) for \${rm.name}\`);
      for (const sc of scenes) {
        const otherRoommates = wltDb.prepare(\`
          SELECT r.* FROM roommates r
          JOIN scene_roommates sr ON r.id = sr.roommate_id
          WHERE sr.scene_id = ? AND r.id != ?
        \`).all(sc.id, rm.id);

        const coStarList = [];
        for (const co of otherRoommates) {
          const coSlug = slugify(co.name);
          if (!coStarsMap.has(coSlug)) {
            coStarsMap.set(coSlug, {
              id: 'cs-' + coSlug,
              name: co.name,
              slug: coSlug,
              avatar_url: co.avatar_url || null,
              country: co.country || null,
              measurements: co.measurements || null,
              height: co.height || null,
              scene_count: 0
            });
          }
          coStarsMap.get(coSlug).scene_count++;
          coStarList.push(coStarsMap.get(coSlug).id);
        }

        allReleases.push({
          id: \`wlt-\${sc.id}\`,
          studio_code: 'wlt',
          studio_name: 'WeLiveTogether',
          title: sc.title,
          slug: slugify(sc.title),
          release_date: sc.release_date || null,
          shoot_date: null,
          shoot_location: sc.room_name || 'Miami Penthouse Loft',
          type: 'video',
          cover_image: sc.cover_image || null,
          video_path: sc.video_path || null,
          scrubber_path: \`/cache/thumbs/scenes/\${sc.slug}/scrub_%d.webp\`,
          photo_count: 0,
          video_duration: sc.duration || 0,
          rating: sc.rating || 0,
          user_rating: sc.user_rating || 0,
          description: sc.synopsis || null,
          raw_source_id: String(sc.id),
          co_stars: coStarList
        });
        studioCounts['wlt'] = (studioCounts['wlt'] || 0) + 1;
      }
    }
  }
} catch (e) {
  console.warn('[WeLiveTogether] Extraction warning:', e.message);
}

// 3. Girlsway
try {
  const dbPath = path.join(DESKTOP, 'Girlsway', 'data', 'library.sqlite');
  if (fs.existsSync(dbPath)) {
    const gwDb = new DatabaseSync(dbPath);
    const model = gwDb.prepare("SELECT * FROM models WHERE name LIKE ?").all(\`%\${performerName}%\`)[0];
    if (model) {
      const sets = gwDb.prepare(\`
        SELECT s.* FROM sets s
        JOIN set_models sm ON s.id = sm.set_id
        WHERE sm.model_id = ?
        ORDER BY s.release_date DESC
      \`).all(model.id);

      console.log(\`[Girlsway] Found \${sets.length} release(s) for \${model.name}\`);
      for (const s of sets) {
        const others = gwDb.prepare(\`
          SELECT m.* FROM models m
          JOIN set_models sm ON m.id = sm.model_id
          WHERE sm.set_id = ? AND m.id != ?
        \`).all(s.id, model.id);

        const coStarList = [];
        for (const co of others) {
          const coSlug = slugify(co.name);
          if (!coStarsMap.has(coSlug)) {
            coStarsMap.set(coSlug, {
              id: 'cs-' + coSlug,
              name: co.name,
              slug: coSlug,
              avatar_url: co.avatar_url || null,
              country: co.country || null,
              measurements: co.measurements || null,
              height: co.height || null,
              scene_count: 0
            });
          }
          coStarsMap.get(coSlug).scene_count++;
          coStarList.push(coStarsMap.get(coSlug).id);
        }

        allReleases.push({
          id: \`gw-\${s.id}\`,
          studio_code: 'gw',
          studio_name: 'Girlsway',
          title: s.title,
          slug: slugify(s.title),
          release_date: s.release_date || null,
          shoot_date: null,
          shoot_location: null,
          type: 'video',
          cover_image: s.cover_image || null,
          video_path: s.video_path || null,
          scrubber_path: \`/cache/thumbs/sets/\${s.slug}/scrub_%d.webp\`,
          photo_count: s.photo_count || 0,
          video_duration: s.video_duration || 0,
          rating: s.rating || 0,
          user_rating: s.user_rating || 0,
          description: s.description || null,
          raw_source_id: String(s.id),
          co_stars: coStarList
        });
        studioCounts['gw'] = (studioCounts['gw'] || 0) + 1;
      }
    }
  }
} catch (e) {
  console.warn('[Girlsway] Extraction warning:', e.message);
}

// 4. DigitalDesire
try {
  const dbPath = path.join(DESKTOP, 'DigitalDesire', 'data', 'library.sqlite');
  if (fs.existsSync(dbPath)) {
    const ddDb = new DatabaseSync(dbPath);
    const model = ddDb.prepare("SELECT * FROM models WHERE name LIKE ?").all(\`%\${performerName}%\`)[0];
    if (model) {
      if (!bioData.measurements && model.measurements) bioData.measurements = model.measurements;

      const sets = ddDb.prepare(\`
        SELECT s.* FROM sets s
        JOIN set_models sm ON s.id = sm.set_id
        WHERE sm.model_id = ?
        ORDER BY s.release_date DESC
      \`).all(model.id);

      console.log(\`[DigitalDesire] Found \${sets.length} pictorial(s) for \${model.name}\`);
      for (const s of sets) {
        allReleases.push({
          id: \`dd-\${s.id}\`,
          studio_code: 'dd',
          studio_name: 'DigitalDesire',
          title: s.title || \`DigitalDesire - \${model.name}\`,
          slug: slugify(s.title || \`dd-\${s.id}\`),
          release_date: s.release_date || null,
          shoot_date: null,
          shoot_location: null,
          type: 'photo',
          cover_image: s.cover_image || null,
          video_path: null,
          scrubber_path: null,
          photo_count: s.photo_count || 0,
          video_duration: 0,
          rating: s.rating || 0,
          user_rating: s.user_rating || 0,
          description: s.description || null,
          raw_source_id: String(s.id),
          co_stars: []
        });
        studioCounts['dd'] = (studioCounts['dd'] || 0) + 1;
      }
    }
  }
} catch (e) {
  console.warn('[DigitalDesire] Extraction warning:', e.message);
}

// 5. TwistysArchive
try {
  const dbPath = path.join(DESKTOP, 'TwistysArchive', 'data', 'library.sqlite');
  if (fs.existsSync(dbPath)) {
    const twDb = new DatabaseSync(dbPath);
    const model = twDb.prepare("SELECT * FROM models WHERE name LIKE ?").all(\`%\${performerName}%\`)[0];
    if (model) {
      const sets = twDb.prepare(\`
        SELECT s.* FROM sets s
        JOIN set_models sm ON s.id = sm.set_id
        WHERE sm.model_id = ?
        ORDER BY s.release_date DESC
      \`).all(model.id);

      console.log(\`[Twistys] Found \${sets.length} release(s) for \${model.name}\`);
      for (const s of sets) {
        allReleases.push({
          id: \`tw-\${s.id}\`,
          studio_code: 'twistys',
          studio_name: 'Twistys',
          title: s.title,
          slug: slugify(s.title || \`tw-\${s.id}\`),
          release_date: s.release_date || null,
          shoot_date: null,
          shoot_location: null,
          type: s.type || 'photo',
          cover_image: s.cover_image || null,
          video_path: s.video_path || null,
          scrubber_path: \`/cache/thumbs/sets/\${s.slug}/scrub_%d.webp\`,
          photo_count: s.photo_count || 0,
          video_duration: s.video_duration || 0,
          rating: s.rating || 0,
          user_rating: s.user_rating || 0,
          description: s.description || null,
          raw_source_id: String(s.id),
          co_stars: []
        });
        studioCounts['twistys'] = (studioCounts['twistys'] || 0) + 1;
      }
    }
  }
} catch (e) {
  console.warn('[Twistys] Extraction warning:', e.message);
}

// Enrich from itc_models.json if available
try {
  const itcModelsPath = path.join(DESKTOP, 'AdultSite', 'cache', 'metadata', 'itc_models.json');
  if (fs.existsSync(itcModelsPath)) {
    const list = JSON.parse(fs.readFileSync(itcModelsPath, 'utf8'));
    const matched = list.find(x => x.name && x.name.toLowerCase() === performerName.toLowerCase());
    if (matched) {
      if (!bioData.birthdate && matched.birthdate) bioData.birthdate = matched.birthdate;
      if (!bioData.ethnicity && matched.ethnicity) bioData.ethnicity = matched.ethnicity;
      if (!bioData.height && matched.height) bioData.height = String(matched.height);
      if (!bioData.weight && matched.weight) bioData.weight = String(matched.weight);
      if (!bioData.country && matched.countries && matched.countries[0]) bioData.country = matched.countries[0].name;
    }
  }
} catch (e) {}

// Known candidate physical biometrics registry for parametric silhouette spline
const KNOWN_BIOMETRICS = {
  jennasativa: { measurements: '34B-25-34', bust_band: '34', bust_cup: 'B', waist: '25', hips: '34', is_natural: 1, height: '160', weight: '48', country: 'United States' },
  anitapearl: { measurements: '32B-24-34', bust_band: '32', bust_cup: 'B', waist: '24', hips: '34', is_natural: 1, height: '158', weight: '46', country: 'Hungary' },
  evalovia: { measurements: '32B-24-34', bust_band: '32', bust_cup: 'B', waist: '24', hips: '34', is_natural: 1, height: '163', weight: '50', country: 'United States' },
  abigailmac: { measurements: '34D-25-36', bust_band: '34', bust_cup: 'D', waist: '25', hips: '36', is_natural: 0, height: '173', weight: '57', country: 'United States' },
  miamalkova: { measurements: '34D-26-36', bust_band: '34', bust_cup: 'D', waist: '26', hips: '36', is_natural: 0, height: '170', weight: '55', country: 'United States' }
};

if (KNOWN_BIOMETRICS[performerSlug]) {
  const kb = KNOWN_BIOMETRICS[performerSlug];
  if (!bioData.measurements) bioData.measurements = kb.measurements;
  if (!bioData.bust_band) bioData.bust_band = kb.bust_band;
  if (!bioData.bust_cup) bioData.bust_cup = kb.bust_cup;
  if (!bioData.waist) bioData.waist = kb.waist;
  if (!bioData.hips) bioData.hips = kb.hips;
  if (bioData.is_natural === undefined) bioData.is_natural = kb.is_natural;
  if (!bioData.height) bioData.height = kb.height;
  if (!bioData.weight) bioData.weight = kb.weight;
  if (!bioData.country) bioData.country = kb.country;
}

// Parse Anthropometrics if not yet set
if (bioData.measurements && (!bioData.bust_cup || !bioData.waist)) {
  const m = bioData.measurements.match(/^(\\d{2})([A-Za-z]+)-(\\d{2})-(\\d{2})$/);
  if (m) {
    bioData.bust_band = m[1];
    bioData.bust_cup = m[2].toUpperCase();
    bioData.waist = m[3];
    bioData.hips = m[4];
  }
}

// Sort all releases by release_date descending
allReleases.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || '') || b.id.localeCompare(a.id));

if (allReleases.length > 0) {
  bioData.latest_date = allReleases[0].release_date;
  bioData.debut_date = allReleases[allReleases.length - 1].release_date;
  bioData.total_releases = allReleases.length;
}

// Insert Performer Profile
targetDb.prepare(\`
  INSERT INTO performer_profile (
    id, name, slug, aliases, bio, birthdate, deathdate, country, ethnicity,
    height, weight, measurements, bust_cup, bust_band, waist, hips,
    is_natural, avatar_url, banner_url, debut_date, latest_date, total_releases
  ) VALUES (
    ?, ?, ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?
  )
  ON CONFLICT(id) DO UPDATE SET
    birthdate = excluded.birthdate, country = excluded.country, height = excluded.height,
    measurements = excluded.measurements, debut_date = excluded.debut_date, latest_date = excluded.latest_date,
    total_releases = excluded.total_releases
\`).run(
  bioData.id ?? null,
  bioData.name ?? null,
  bioData.slug ?? null,
  bioData.aliases ?? null,
  bioData.bio ?? null,
  bioData.birthdate ?? null,
  bioData.deathdate ?? null,
  bioData.country ?? null,
  bioData.ethnicity ?? null,
  bioData.height ?? null,
  bioData.weight ?? null,
  bioData.measurements ?? null,
  bioData.bust_cup ?? null,
  bioData.bust_band ?? null,
  bioData.waist ?? null,
  bioData.hips ?? null,
  bioData.is_natural ?? 1,
  bioData.avatar_url ?? null,
  bioData.banner_url ?? null,
  bioData.debut_date ?? null,
  bioData.latest_date ?? null,
  bioData.total_releases ?? 0
);

// Insert Co-Stars
const insertCoStar = targetDb.prepare(\`
  INSERT INTO co_stars (id, name, slug, avatar_url, country, measurements, height, scene_count)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(slug) DO UPDATE SET scene_count = excluded.scene_count
\`);

for (const cs of coStarsMap.values()) {
  insertCoStar.run(
    cs.id ?? null,
    cs.name ?? null,
    cs.slug ?? null,
    cs.avatar_url ?? null,
    cs.country ?? null,
    cs.measurements ?? null,
    cs.height ?? null,
    cs.scene_count ?? 0
  );
}

// Insert Releases & Co-Star links
const insertRelease = targetDb.prepare(\`
  INSERT INTO releases (
    id, studio_code, studio_name, title, slug, release_date, shoot_date,
    shoot_location, type, cover_image, video_path, scrubber_path, photo_count,
    video_duration, rating, user_rating, description, raw_source_id
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    title = excluded.title, release_date = excluded.release_date, cover_image = excluded.cover_image,
    photo_count = excluded.photo_count, video_duration = excluded.video_duration
\`);

const insertLink = targetDb.prepare(\`
  INSERT OR IGNORE INTO release_co_stars (release_id, co_star_id) VALUES (?, ?)
\`);

for (const rel of allReleases) {
  insertRelease.run(
    rel.id ?? null,
    rel.studio_code ?? null,
    rel.studio_name ?? null,
    rel.title ?? null,
    rel.slug ?? null,
    rel.release_date ?? null,
    rel.shoot_date ?? null,
    rel.shoot_location ?? null,
    rel.type ?? 'video',
    rel.cover_image ?? null,
    rel.video_path ?? null,
    rel.scrubber_path ?? null,
    rel.photo_count ?? 0,
    rel.video_duration ?? 0,
    rel.rating ?? 0,
    rel.user_rating ?? 0,
    rel.description ?? null,
    rel.raw_source_id ?? null
  );

  for (const csId of rel.co_stars) {
    insertLink.run(rel.id, csId);
  }
}

// Update studio counts
for (const [code, count] of Object.entries(studioCounts)) {
  targetDb.prepare("UPDATE studios SET release_count = ? WHERE code = ?").run(count, code);
}

// Add Milestones
targetDb.prepare("DELETE FROM milestones").run();
const addMilestone = targetDb.prepare(\`
  INSERT INTO milestones (title, date, category, description, badge_icon)
  VALUES (?, ?, ?, ?, ?)
\`);

if (bioData.debut_date) {
  addMilestone.run('Career Debut', bioData.debut_date, 'career', 'First documented multi-studio release appearance.', '🌟');
}
for (const [code, count] of Object.entries(studioCounts)) {
  const sRow = targetDb.prepare("SELECT name FROM studios WHERE code = ?").get(code);
  addMilestone.run(\`\${sRow ? sRow.name : code} Vault Holdings\`, bioData.latest_date, 'studio', \`\${count} release(s) archived from \${sRow ? sRow.name : code}.\`, '🏛️');
}

console.log('\\n================ HARVEST SUMMARY ================');
console.log('Performer:        ' + bioData.name + ' (' + (bioData.measurements || 'Measurements pending') + ')');
console.log('Career Horizon:   ' + bioData.debut_date + ' ───► ' + bioData.latest_date);
console.log('Total Releases:   ' + allReleases.length);
console.log('Studio Breakdown: ' + JSON.stringify(studioCounts));
console.log('Co-Stars Linked:  ' + coStarsMap.size);
console.log('Database Path:    ' + TARGET_DB_PATH);
console.log('=================================================\\n');
`;

fs.writeFileSync(path.join(TARGET_DIR, 'harvest_performer.js'), harvesterCode, 'utf8');
console.log('+ Deployed harvest_performer.js to SinglePerformers/scripts/');
