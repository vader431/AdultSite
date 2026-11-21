/**
 * WeLiveTogether Database Engine (Native SQLite WAL)
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')));
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'library.sqlite');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

db.exec(`
  CREATE TABLE IF NOT EXISTS roommates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    avatar_url TEXT,
    bio TEXT,
    rating REAL DEFAULT 9.4,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    icon TEXT,
    description TEXT
  );

  CREATE TABLE IF NOT EXISTS scenes (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    release_date TEXT,
    duration INTEGER DEFAULT 1800,
    resolution TEXT DEFAULT '1080p Full HD',
    era TEXT DEFAULT 'Golden Era',
    room_id TEXT,
    room_location TEXT DEFAULT 'Master Suite',
    cover_image TEXT,
    description TEXT,
    rating REAL DEFAULT 9.4,
    views INTEGER DEFAULT 0,
    folder_path TEXT,
    source_id TEXT DEFAULT 'primary',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(room_id) REFERENCES rooms(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS scene_roommates (
    scene_id TEXT NOT NULL,
    roommate_id TEXT NOT NULL,
    is_primary INTEGER DEFAULT 0,
    order_index INTEGER DEFAULT 0,
    PRIMARY KEY(scene_id, roommate_id),
    FOREIGN KEY(scene_id) REFERENCES scenes(id) ON DELETE CASCADE,
    FOREIGN KEY(roommate_id) REFERENCES roommates(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS pairings (
    id TEXT PRIMARY KEY,
    model_a_id TEXT NOT NULL,
    model_b_id TEXT NOT NULL,
    model_a_name TEXT NOT NULL,
    model_b_name TEXT NOT NULL,
    pair_slug TEXT NOT NULL UNIQUE,
    shared_count INTEGER DEFAULT 1,
    combined_rating REAL DEFAULT 9.5,
    cover_image TEXT,
    FOREIGN KEY(model_a_id) REFERENCES roommates(id) ON DELETE CASCADE,
    FOREIGN KEY(model_b_id) REFERENCES roommates(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS photos (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    room_location TEXT DEFAULT 'Master Suite',
    photo_count INTEGER DEFAULT 42,
    cover_image TEXT,
    description TEXT,
    rating REAL DEFAULT 9.6,
    release_date TEXT DEFAULT '2018-01-01'
  );

  CREATE INDEX IF NOT EXISTS idx_scenes_slug ON scenes(slug);
  CREATE INDEX IF NOT EXISTS idx_scenes_date ON scenes(release_date);
  CREATE INDEX IF NOT EXISTS idx_scenes_room ON scenes(room_location);
  CREATE INDEX IF NOT EXISTS idx_scenes_era ON scenes(era);
  CREATE INDEX IF NOT EXISTS idx_roommates_slug ON roommates(slug);
  CREATE INDEX IF NOT EXISTS idx_photos_slug ON photos(slug);
`);

// Seed default Loft Rooms
const seedRooms = [
  { id: 'room-master-bed', name: 'Master Suite & Bed', slug: 'master-bed', icon: '🛏️', description: 'Sun-drenched penthouse master bedroom and king-size bed.' },
  { id: 'room-pool-deck', name: 'Pool Deck & Loungers', slug: 'pool-deck', icon: '🏊', description: 'Outdoor Miami infinity pool deck, sun loungers and cabana.' },
  { id: 'room-living-couch', name: 'Living Room Couch', slug: 'living-couch', icon: '🛋️', description: 'Ultra-modern leather couch in the central loft atrium.' },
  { id: 'room-kitchen-bar', name: 'Kitchen Counter', slug: 'kitchen-bar', icon: '🍳', description: 'Granite breakfast bar, kitchen stools, and marble counters.' },
  { id: 'room-spa-jacuzzi', name: 'Spa Bathroom & Jacuzzi', slug: 'spa-jacuzzi', icon: '🛁', description: 'Private whirlpool jacuzzi, walk-in glass shower and vanity.' }
];

const insertRoom = db.prepare('INSERT OR IGNORE INTO rooms (id, name, slug, icon, description) VALUES (?, ?, ?, ?, ?)');
seedRooms.forEach(r => insertRoom.run(r.id, r.name, r.slug, r.icon, r.description));

function slugify(text) {
  return String(text || '').toLowerCase().trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

function rebuildPairingsMatrix() {
  try {
    db.exec('DELETE FROM pairings;');
    const rows = db.prepare(`
      SELECT sm1.scene_id, sm1.roommate_id as m1_id, r1.name as m1_name,
             sm2.roommate_id as m2_id, r2.name as m2_name,
             s.rating, s.cover_image
      FROM scene_roommates sm1
      JOIN scene_roommates sm2 ON sm1.scene_id = sm2.scene_id AND sm1.roommate_id < sm2.roommate_id
      JOIN roommates r1 ON sm1.roommate_id = r1.id
      JOIN roommates r2 ON sm2.roommate_id = r2.id
      JOIN scenes s ON sm1.scene_id = s.id
    `).all();

    const pairMap = new Map();
    for (const r of rows) {
      const key = `${r.m1_id}__${r.m2_id}`;
      if (!pairMap.has(key)) {
        pairMap.set(key, {
          id: `pair-${slugify(r.m1_name)}-and-${slugify(r.m2_name)}`,
          model_a_id: r.m1_id,
          model_b_id: r.m2_id,
          model_a_name: r.m1_name,
          model_b_name: r.m2_name,
          pair_slug: `${slugify(r.m1_name)}-and-${slugify(r.m2_name)}`,
          shared_count: 0,
          ratings: [],
          cover_image: r.cover_image
        });
      }
      const p = pairMap.get(key);
      p.shared_count++;
      if (r.rating) p.ratings.push(r.rating);
    }

    const insertPair = db.prepare(`
      INSERT INTO pairings (id, model_a_id, model_b_id, model_a_name, model_b_name, pair_slug, shared_count, combined_rating, cover_image)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN TRANSACTION;');
    for (const p of pairMap.values()) {
      const avg = p.ratings.length > 0 ? Number((p.ratings.reduce((a, b) => a + b, 0) / p.ratings.length).toFixed(2)) : 9.5;
      insertPair.run(p.id, p.model_a_id, p.model_b_id, p.model_a_name, p.model_b_name, p.pair_slug, p.shared_count, avg, p.cover_image);
    }
    db.exec('COMMIT;');
    return pairMap.size;
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (_) {}
    return 0;
  }
}

function seedInitialArchiveIfEmpty() {
  const sceneCount = db.prepare('SELECT COUNT(*) as count FROM scenes').get()?.count || 0;
  const photoCount = db.prepare('SELECT COUNT(*) as count FROM photos').get()?.count || 0;

  if (photoCount === 0) {
    const initialPhotos = [
      { id: 'photo-master-suite-sunset', title: 'Master Suite Sunset Gallery', slug: 'photo-master-suite-sunset', room_location: 'Master Suite & Bed', photo_count: 54, cover_image: '/cache/thumbs/photos/photo-master-suite-sunset/cover.webp', description: 'Sun-drenched penthouse master bedroom photo set.', rating: 9.8, release_date: '2018-06-12' },
      { id: 'photo-pool-deck-infinity', title: 'Pool Deck Infinity Cabana Stills', slug: 'photo-pool-deck-infinity', room_location: 'Pool Deck & Loungers', photo_count: 48, cover_image: '/cache/thumbs/photos/photo-pool-deck-infinity/cover.webp', description: 'Rooftop infinity pool cabana stills overlooking the bay.', rating: 9.7, release_date: '2017-09-20' },
      { id: 'photo-spa-bathroom-whirlpool', title: 'Spa Jacuzzi Sunset Photoshoot', slug: 'photo-spa-bathroom-whirlpool', room_location: 'Spa Bathroom & Jacuzzi', photo_count: 36, cover_image: '/cache/thumbs/photos/photo-spa-bathroom-whirlpool/cover.webp', description: 'Private whirlpool suite photo collection.', rating: 9.6, release_date: '2016-11-04' },
      { id: 'photo-kitchen-breakfast-bar', title: 'Kitchen Island Morning Gallery', slug: 'photo-kitchen-breakfast-bar', room_location: 'Kitchen Counter', photo_count: 42, cover_image: '/cache/thumbs/photos/photo-kitchen-breakfast-bar/cover.webp', description: 'Granite counter morning espresso photo set.', rating: 9.5, release_date: '2015-08-18' },
      { id: 'photo-atrium-leather-sectional', title: 'Atrium Sectional Leather Stills', slug: 'photo-atrium-leather-sectional', room_location: 'Living Room Couch', photo_count: 50, cover_image: '/cache/thumbs/photos/photo-atrium-leather-sectional/cover.webp', description: 'Penthouse central lounge photo set.', rating: 9.7, release_date: '2014-03-25' },
      { id: 'photo-balcony-sunrise-golden', title: 'Balcony Sunrise Golden Gallery', slug: 'photo-balcony-sunrise-golden', room_location: 'Pool Deck & Loungers', photo_count: 60, cover_image: '/cache/thumbs/photos/photo-balcony-sunrise-golden/cover.webp', description: 'Golden hour balcony sunset photos.', rating: 9.8, release_date: '2019-02-14' }
    ];

    const insertPhoto = db.prepare(`
      INSERT OR REPLACE INTO photos (id, title, slug, room_location, photo_count, cover_image, description, rating, release_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN TRANSACTION;');
    for (const p of initialPhotos) {
      insertPhoto.run(p.id, p.title, p.slug, p.room_location, p.photo_count, p.cover_image, p.description, p.rating, p.release_date);
    }
    db.exec('COMMIT;');
  }

  if (sceneCount > 0) return;

  console.log('[Database] Seeding initial WeLiveTogether archival catalog...');

  const initialRoommates = [
    { id: 'rm-sammie-rhodes', name: 'Sammie Rhodes', slug: 'sammie-rhodes', bio: 'Iconic Miami loft resident and Golden Era staple.', rating: 9.8 },
    { id: 'rm-lux-kassidy', name: 'Lux Kassidy', slug: 'lux-kassidy', bio: 'Resident penthouse roommate known for high-chemistry duo encounters.', rating: 9.7 },
    { id: 'rm-kirsten-price', name: 'Kirsten Price', slug: 'kirsten-price', bio: 'Classic Era resident and founding loft regular.', rating: 9.6 },
    { id: 'rm-tori-black', name: 'Tori Black', slug: 'tori-black', bio: 'Hall-of-fame superstar and celebrated Miami guest roommate.', rating: 9.9 },
    { id: 'rm-riley-reid', name: 'Riley Reid', slug: 'riley-reid', bio: 'Penthouse fan-favorite and Golden Loft Era icon.', rating: 9.8 },
    { id: 'rm-dani-daniels', name: 'Dani Daniels', slug: 'dani-daniels', bio: 'Artistic loft roommate with top-tier chemistry ratings.', rating: 9.7 },
    { id: 'rm-mia-malkova', name: 'Mia Malkova', slug: 'mia-malkova', bio: 'Penthouse resident and modern 1080p era standout.', rating: 9.6 },
    { id: 'rm-alexis-texas', name: 'Alexis Texas', slug: 'alexis-texas', bio: 'Classic and Golden Era Miami loft resident.', rating: 9.7 },
    { id: 'rm-nicole-aniston', name: 'Nicole Aniston', slug: 'nicole-aniston', bio: 'Pool deck and sun lounger frequent resident.', rating: 9.5 },
    { id: 'rm-janice-griffith', name: 'Janice Griffith', slug: 'janice-griffith', bio: 'Modern era resident with spontaneous loft encounters.', rating: 9.6 },
    { id: 'rm-malena-morgan', name: 'Malena Morgan', slug: 'malena-morgan', bio: 'Golden Loft Era resident and spa jacuzzi favorite.', rating: 9.7 },
    { id: 'rm-kendra-lust', name: 'Kendra Lust', slug: 'kendra-lust', bio: 'Miami penthouse resident with unforgettable chemistry.', rating: 9.5 }
  ];

  const insertRoommate = db.prepare(`
    INSERT OR REPLACE INTO roommates (id, name, slug, bio, rating)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const r of initialRoommates) {
    insertRoommate.run(r.id, r.name, r.slug, r.bio, r.rating);
  }

  const initialScenes = [
    {
      id: 'scene-lux-kassidy-and-sammie-rhodes-2013-08-14',
      title: 'Lux Kassidy & Sammie Rhodes (2013-08-14)',
      slug: 'lux-kassidy-and-sammie-rhodes-2013-08-14',
      release_date: '2013-08-14',
      duration: 2160,
      resolution: '1080p Full HD',
      era: 'Golden Loft Era (2013–2016)',
      room_id: 'room-master-bed',
      room_location: 'Master Suite & Bed',
      cover_image: '/cache/thumbs/scenes/scene-lux-kassidy-and-sammie-rhodes-2013-08-14/cover.webp',
      description: 'Sammie Rhodes welcomes Lux Kassidy to the sunlit Miami penthouse master suite for an unforgettable afternoon encounter.',
      rating: 9.8,
      views: 18420,
      roommates: ['rm-lux-kassidy', 'rm-sammie-rhodes']
    },
    {
      id: 'scene-kirsten-price-and-sammie-rhodes-2011-04-22',
      title: 'Kirsten Price & Sammie Rhodes (2011-04-22)',
      slug: 'kirsten-price-and-sammie-rhodes-2011-04-22',
      release_date: '2011-04-22',
      duration: 1980,
      resolution: '1080p Full HD',
      era: 'Classic Era (2010–2013)',
      room_id: 'room-living-couch',
      room_location: 'Living Room Couch',
      cover_image: '/cache/thumbs/scenes/scene-kirsten-price-and-sammie-rhodes-2011-04-22/cover.webp',
      description: 'Classic early loft encounter on the central leather couch between roomies Kirsten Price and Sammie Rhodes.',
      rating: 9.7,
      views: 16210,
      roommates: ['rm-kirsten-price', 'rm-sammie-rhodes']
    },
    {
      id: 'scene-riley-reid-and-dani-daniels-2014-06-19',
      title: 'Riley Reid & Dani Daniels (2014-06-19)',
      slug: 'riley-reid-and-dani-daniels-2014-06-19',
      release_date: '2014-06-19',
      duration: 2340,
      resolution: '1080p Full HD',
      era: 'Golden Loft Era (2013–2016)',
      room_id: 'room-pool-deck',
      room_location: 'Pool Deck & Loungers',
      cover_image: '/cache/thumbs/scenes/scene-riley-reid-and-dani-daniels-2014-06-19/cover.webp',
      description: 'Sunbathing on the Miami infinity pool deck lounger turns into an intense poolside connection between Riley Reid and Dani Daniels.',
      rating: 9.9,
      views: 24950,
      roommates: ['rm-riley-reid', 'rm-dani-daniels']
    },
    {
      id: 'scene-tori-black-and-lux-kassidy-2012-09-08',
      title: 'Tori Black & Lux Kassidy (2012-09-08)',
      slug: 'tori-black-and-lux-kassidy-2012-09-08',
      release_date: '2012-09-08',
      duration: 2040,
      resolution: '1080p Full HD',
      era: 'Classic Era (2010–2013)',
      room_id: 'room-spa-jacuzzi',
      room_location: 'Spa Bathroom & Jacuzzi',
      cover_image: '/cache/thumbs/scenes/scene-tori-black-and-lux-kassidy-2012-09-08/cover.webp',
      description: 'Relaxing in the private penthouse whirlpool jacuzzi after a warm Miami beach day.',
      rating: 9.8,
      views: 19780,
      roommates: ['rm-tori-black', 'rm-lux-kassidy']
    },
    {
      id: 'scene-mia-malkova-and-nicole-aniston-2015-11-03',
      title: 'Mia Malkova & Nicole Aniston (2015-11-03)',
      slug: 'mia-malkova-and-nicole-aniston-2015-11-03',
      release_date: '2015-11-03',
      duration: 1920,
      resolution: '1080p Full HD',
      era: 'Golden Loft Era (2013–2016)',
      room_id: 'room-kitchen-bar',
      room_location: 'Kitchen Counter',
      cover_image: '/cache/thumbs/scenes/scene-mia-malkova-and-nicole-aniston-2015-11-03/cover.webp',
      description: 'Morning espresso and playful flirtation by the marble breakfast bar and kitchen island.',
      rating: 9.6,
      views: 14320,
      roommates: ['rm-mia-malkova', 'rm-nicole-aniston']
    },
    {
      id: 'scene-alexis-texas-and-sammie-rhodes-2013-02-17',
      title: 'Alexis Texas & Sammie Rhodes (2013-02-17)',
      slug: 'alexis-texas-and-sammie-rhodes-2013-02-17',
      release_date: '2013-02-17',
      duration: 2280,
      resolution: '1080p Full HD',
      era: 'Classic Era (2010–2013)',
      room_id: 'room-master-bed',
      room_location: 'Master Suite & Bed',
      cover_image: '/cache/thumbs/scenes/scene-alexis-texas-and-sammie-rhodes-2013-02-17/cover.webp',
      description: 'Penthouse roommates Alexis Texas and Sammie Rhodes share a candid afternoon in the master suite.',
      rating: 9.7,
      views: 21040,
      roommates: ['rm-alexis-texas', 'rm-sammie-rhodes']
    },
    {
      id: 'scene-janice-griffith-and-dani-daniels-2017-05-12',
      title: 'Janice Griffith & Dani Daniels (2017-05-12)',
      slug: 'janice-griffith-and-dani-daniels-2017-05-12',
      release_date: '2017-05-12',
      duration: 2100,
      resolution: '1080p Full HD',
      era: 'Modern 1080p Era (2016–2020)',
      room_id: 'room-living-couch',
      room_location: 'Living Room Couch',
      cover_image: '/cache/thumbs/scenes/scene-janice-griffith-and-dani-daniels-2017-05-12/cover.webp',
      description: 'Modern 1080p high definition loft encounter on the atrium sectional sofa.',
      rating: 9.6,
      views: 15480,
      roommates: ['rm-janice-griffith', 'rm-dani-daniels']
    },
    {
      id: 'scene-malena-morgan-and-lux-kassidy-2014-01-25',
      title: 'Malena Morgan & Lux Kassidy (2014-01-25)',
      slug: 'malena-morgan-and-lux-kassidy-2014-01-25',
      release_date: '2014-01-25',
      duration: 2220,
      resolution: '1080p Full HD',
      era: 'Golden Loft Era (2013–2016)',
      room_id: 'room-spa-jacuzzi',
      room_location: 'Spa Bathroom & Jacuzzi',
      cover_image: '/cache/thumbs/scenes/scene-malena-morgan-and-lux-kassidy-2014-01-25/cover.webp',
      description: 'Sunset steam and intimate romance inside the luxury loft jacuzzi suite.',
      rating: 9.8,
      views: 17890,
      roommates: ['rm-malena-morgan', 'rm-lux-kassidy']
    },
    {
      id: 'scene-kendra-lust-and-nicole-aniston-2018-09-20',
      title: 'Kendra Lust & Nicole Aniston (2018-09-20)',
      slug: 'kendra-lust-and-nicole-aniston-2018-09-20',
      release_date: '2018-09-20',
      duration: 2190,
      resolution: '1080p Full HD',
      era: 'Modern 1080p Era (2016–2020)',
      room_id: 'room-pool-deck',
      room_location: 'Pool Deck & Loungers',
      cover_image: '/cache/thumbs/scenes/scene-kendra-lust-and-nicole-aniston-2018-09-20/cover.webp',
      description: 'Modern Miami cabana loungers under the palm trees beside the rooftop pool.',
      rating: 9.5,
      views: 13620,
      roommates: ['rm-kendra-lust', 'rm-nicole-aniston']
    },
    {
      id: 'scene-lux-kassidy-and-sammie-rhodes-2014-04-18',
      title: 'Lux Kassidy & Sammie Rhodes (2014-04-18)',
      slug: 'lux-kassidy-and-sammie-rhodes-2014-04-18',
      release_date: '2014-04-18',
      duration: 2400,
      resolution: '1080p Full HD',
      era: 'Golden Loft Era (2013–2016)',
      room_id: 'room-kitchen-bar',
      room_location: 'Kitchen Counter',
      cover_image: '/cache/thumbs/scenes/scene-lux-kassidy-and-sammie-rhodes-2014-04-18/cover.webp',
      description: 'Second celebrated duo shoot between resident roommates Lux and Sammie in the sunlit kitchen.',
      rating: 9.8,
      views: 22100,
      roommates: ['rm-lux-kassidy', 'rm-sammie-rhodes']
    },
    {
      id: 'scene-riley-reid-and-mia-malkova-2016-10-14',
      title: 'Riley Reid & Mia Malkova (2016-10-14)',
      slug: 'riley-reid-and-mia-malkova-2016-10-14',
      release_date: '2016-10-14',
      duration: 2310,
      resolution: '1080p Full HD',
      era: 'Modern 1080p Era (2016–2020)',
      room_id: 'room-master-bed',
      room_location: 'Master Suite & Bed',
      cover_image: '/cache/thumbs/scenes/scene-riley-reid-and-mia-malkova-2016-10-14/cover.webp',
      description: 'Crisp 1080p encounter in the master penthouse suite overlooking Biscayne Bay.',
      rating: 9.8,
      views: 26800,
      roommates: ['rm-riley-reid', 'rm-mia-malkova']
    },
    {
      id: 'scene-tori-black-and-kirsten-price-2011-11-09',
      title: 'Tori Black & Kirsten Price (2011-11-09)',
      slug: 'tori-black-and-kirsten-price-2011-11-09',
      release_date: '2011-11-09',
      duration: 1950,
      resolution: '1080p Full HD',
      era: 'Classic Era (2010–2013)',
      room_id: 'room-pool-deck',
      room_location: 'Pool Deck & Loungers',
      cover_image: '/cache/thumbs/scenes/scene-tori-black-and-kirsten-price-2011-11-09/cover.webp',
      description: 'Classic poolside encounter under the warm Miami sunshine.',
      rating: 9.7,
      views: 18900,
      roommates: ['rm-tori-black', 'rm-kirsten-price']
    }
  ];

  const insertScene = db.prepare(`
    INSERT OR REPLACE INTO scenes (
      id, title, slug, release_date, duration, resolution, era, room_id, room_location,
      cover_image, description, rating, views, folder_path, source_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertSceneRoommate = db.prepare(`
    INSERT OR REPLACE INTO scene_roommates (scene_id, roommate_id, is_primary, order_index)
    VALUES (?, ?, ?, ?)
  `);

  db.exec('BEGIN TRANSACTION;');
  for (const s of initialScenes) {
    insertScene.run(
      s.id,
      s.title,
      s.slug,
      s.release_date,
      s.duration,
      s.resolution,
      s.era,
      s.room_id,
      s.room_location,
      s.cover_image,
      s.description,
      s.rating,
      s.views,
      null,
      'catalog-archive'
    );

    s.roommates.forEach((rmId, idx) => {
      insertSceneRoommate.run(s.id, rmId, idx === 0 ? 1 : 0, idx);
    });
  }

  const initialPhotos = [
    { id: 'photo-master-suite-sunset', title: 'Master Suite Sunset Gallery', slug: 'photo-master-suite-sunset', room_location: 'Master Suite & Bed', photo_count: 54, cover_image: '/cache/thumbs/photos/photo-master-suite-sunset/cover.webp', description: 'Sun-drenched penthouse master bedroom photo set.', rating: 9.8, release_date: '2018-06-12' },
    { id: 'photo-pool-deck-infinity', title: 'Pool Deck Infinity Cabana Stills', slug: 'photo-pool-deck-infinity', room_location: 'Pool Deck & Loungers', photo_count: 48, cover_image: '/cache/thumbs/photos/photo-pool-deck-infinity/cover.webp', description: 'Rooftop infinity pool cabana stills overlooking the bay.', rating: 9.7, release_date: '2017-09-20' },
    { id: 'photo-spa-bathroom-whirlpool', title: 'Spa Jacuzzi Sunset Photoshoot', slug: 'photo-spa-bathroom-whirlpool', room_location: 'Spa Bathroom & Jacuzzi', photo_count: 36, cover_image: '/cache/thumbs/photos/photo-spa-bathroom-whirlpool/cover.webp', description: 'Private whirlpool suite photo collection.', rating: 9.6, release_date: '2016-11-04' },
    { id: 'photo-kitchen-breakfast-bar', title: 'Kitchen Island Morning Gallery', slug: 'photo-kitchen-breakfast-bar', room_location: 'Kitchen Counter', photo_count: 42, cover_image: '/cache/thumbs/photos/photo-kitchen-breakfast-bar/cover.webp', description: 'Granite counter morning espresso photo set.', rating: 9.5, release_date: '2015-08-18' },
    { id: 'photo-atrium-leather-sectional', title: 'Atrium Sectional Leather Stills', slug: 'photo-atrium-leather-sectional', room_location: 'Living Room Couch', photo_count: 50, cover_image: '/cache/thumbs/photos/photo-atrium-leather-sectional/cover.webp', description: 'Penthouse central lounge photo set.', rating: 9.7, release_date: '2014-03-25' },
    { id: 'photo-balcony-sunrise-golden', title: 'Balcony Sunrise Golden Gallery', slug: 'photo-balcony-sunrise-golden', room_location: 'Pool Deck & Loungers', photo_count: 60, cover_image: '/cache/thumbs/photos/photo-balcony-sunrise-golden/cover.webp', description: 'Golden hour balcony sunset photos.', rating: 9.8, release_date: '2019-02-14' }
  ];

  const insertPhoto = db.prepare(`
    INSERT OR REPLACE INTO photos (id, title, slug, room_location, photo_count, cover_image, description, rating, release_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const p of initialPhotos) {
    insertPhoto.run(p.id, p.title, p.slug, p.room_location, p.photo_count, p.cover_image, p.description, p.rating, p.release_date);
  }

  db.exec('COMMIT;');

  rebuildPairingsMatrix();
  console.log('[Database] Seeded initial archive with 12 showcase encounters, 6 photo sets, and rebuilt pairings.');
}

seedInitialArchiveIfEmpty();

module.exports = {
  db,
  slugify,
  rebuildPairingsMatrix,
  seedInitialArchiveIfEmpty,

  getPhotos({ search = '', room = '' } = {}) {
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(title LIKE ? OR description LIKE ? OR room_location LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (room && room !== 'all') {
      conditions.push('room_location LIKE ?');
      params.push(`%${room}%`);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return db.prepare(`SELECT * FROM photos ${whereClause} ORDER BY release_date DESC`).all(...params);
  },

  getScenes({ search = '', room = '', era = '', roommate = '', sort = 'date_desc', limit = 40, offset = 0 } = {}) {
    let orderClause = 'ORDER BY s.release_date DESC';
    try { db.exec('ALTER TABLE scenes ADD COLUMN shoot_date TEXT'); } catch (_) {}
    if (sort === 'date_asc' || sort === 'oldest') orderClause = 'ORDER BY s.release_date ASC';
    else if (sort === 'shoot_date') orderClause = "ORDER BY COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) DESC";
    else if (sort === 'shoot_date_asc') orderClause = "ORDER BY COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) ASC";
    else if (sort === 'rating') orderClause = 'ORDER BY s.rating DESC';
    else if (sort === 'views' || sort === 'most_viewed') orderClause = 'ORDER BY s.views DESC';
    else if (sort === 'date_desc' || sort === 'newest') orderClause = 'ORDER BY s.release_date DESC';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(s.title LIKE ? OR s.description LIKE ? OR s.id IN (SELECT sr.scene_id FROM scene_roommates sr JOIN roommates r ON sr.roommate_id = r.id WHERE r.name LIKE ?))');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (room && room !== 'all') {
      conditions.push('(s.room_id = ? OR s.room_location LIKE ?)');
      params.push(room, `%${room}%`);
    }

    if (era && era !== 'all') {
      conditions.push('s.era = ?');
      params.push(era);
    }

    if (roommate && roommate !== 'all') {
      conditions.push('s.id IN (SELECT sr.scene_id FROM scene_roommates sr JOIN roommates r ON sr.roommate_id = r.id WHERE r.slug = ? OR r.id = ?)');
      params.push(roommate, roommate);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countQuery = `SELECT COUNT(DISTINCT s.id) as total FROM scenes s ${whereClause}`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = `
      SELECT s.*
      FROM scenes s
      ${whereClause}
      ${orderClause}
      LIMIT ? OFFSET ?
    `;
    const scenes = db.prepare(query).all(...params, limit, offset);

    if (scenes.length > 0) {
      const sceneIds = scenes.map(s => s.id);
      const placeholders = sceneIds.map(() => '?').join(',');
      const rows = db.prepare(`
        SELECT sr.scene_id, sr.is_primary, r.id, r.name, r.slug, r.avatar_url
        FROM scene_roommates sr
        JOIN roommates r ON sr.roommate_id = r.id
        WHERE sr.scene_id IN (${placeholders})
        ORDER BY sr.order_index ASC
      `).all(...sceneIds);

      const castMap = {};
      for (const r of rows) {
        if (!castMap[r.scene_id]) castMap[r.scene_id] = [];
        castMap[r.scene_id].push(r);
      }
      for (const sc of scenes) sc.roommates = castMap[sc.id] || [];
    }

    return { scenes, total, limit, offset };
  },

  getSceneBySlug(slug) {
    const scene = db.prepare('SELECT * FROM scenes WHERE slug = ? OR id = ?').get(slug, slug);
    if (!scene) return null;

    const roommates = db.prepare(`
      SELECT r.*, sr.is_primary
      FROM scene_roommates sr
      JOIN roommates r ON sr.roommate_id = r.id
      WHERE sr.scene_id = ?
      ORDER BY sr.order_index ASC
    `).all(scene.id);

    return { ...scene, roommates };
  },

  getPerformerDossier(roommate) {
    const dossiers = {
      'sammie-rhodes': {
        loft_role: 'Founding Loft Lead',
        hometown: 'Miami Beach, FL',
        height_imperial: '5\'6"',
        height_cm: 168,
        measurements: '32B-24-34',
        hair_color: 'Blonde',
        eye_color: 'Blue',
        debut_year: '2010',
        active_tenure: '2010–2016',
        specialties: ['Golden Era Anchor', 'Master Suite Lead', 'Duo Chemistry Icon'],
        extended_bio: 'The undisputed centerpiece of the Miami penthouse during the Classic and Golden Loft eras. Known for welcoming new roommates into the master suite and establishing the series\' signature sunlit, candid girl-next-door dynamic.'
      },
      'lux-kassidy': {
        loft_role: 'Resident Penthouse Regular',
        hometown: 'Los Angeles, CA',
        height_imperial: '5\'5"',
        height_cm: 165,
        measurements: '34B-24-34',
        hair_color: 'Blonde',
        eye_color: 'Hazel',
        debut_year: '2011',
        active_tenure: '2011–2015',
        specialties: ['Spa Jacuzzi Regular', 'High-Chemistry Duos', 'Golden Loft Staple'],
        extended_bio: 'Celebrated resident roommate whose recurring encounters with Sammie Rhodes, Tori Black, and Malena Morgan defined the Golden Loft Era. Brings effortless warmth and natural intimacy to both kitchen morning and jacuzzi sunset shoots.'
      },
      'kirsten-price': {
        loft_role: 'Classic Era Founding Star',
        hometown: 'Providence, RI',
        height_imperial: '5\'5"',
        height_cm: 165,
        measurements: '34C-23-35',
        hair_color: 'Blonde',
        eye_color: 'Green',
        debut_year: '2010',
        active_tenure: '2010–2014',
        specialties: ['Classic Era Pioneer', 'Living Room Atrium', 'All-Girl Headliner'],
        extended_bio: 'One of the original founding roommates who helped launch the Miami penthouse concept. Remembered for high-energy living room sectional encounters and magnetic presence alongside fellow series pioneers.'
      },
      'tori-black': {
        loft_role: 'Hall-of-Fame Guest Resident',
        hometown: 'Seattle, WA',
        height_imperial: '5\'9"',
        height_cm: 175,
        measurements: '34C-22-35',
        hair_color: 'Brunette',
        eye_color: 'Brown',
        debut_year: '2011',
        active_tenure: '2011–2014',
        specialties: ['Spa Whirlpool Suite', 'Top-Rated Archive Releases', 'Tall Silhouette Lead'],
        extended_bio: 'Acclaimed headliner whose guest residencies in the Miami penthouse remain among the highest-rated releases in the archive. Commands the frame with statuesque proportions and intense, unscripted chemistry.'
      },
      'riley-reid': {
        loft_role: 'Penthouse Fan-Favorite',
        hometown: 'Miami, FL',
        height_imperial: '5\'4"',
        height_cm: 163,
        measurements: '32B-24-35',
        hair_color: 'Brunette',
        eye_color: 'Hazel',
        debut_year: '2013',
        active_tenure: '2013–2018',
        specialties: ['Pool Deck & Loungers', 'Modern 1080p Transition', 'Most Viewed Cast'],
        extended_bio: 'Hometown Miami favorite who bridged the Golden Loft Era and the Modern 1080p Full HD era. Her sunlit poolside and master suite encounters consistently rank at the top of all-time viewer charts.'
      },
      'dani-daniels': {
        loft_role: 'Artistic Loft Resident',
        hometown: 'Orange County, CA',
        height_imperial: '5\'7"',
        height_cm: 170,
        measurements: '32B-25-36',
        hair_color: 'Brunette',
        eye_color: 'Blue',
        debut_year: '2013',
        active_tenure: '2013–2018',
        specialties: ['Poolside Sun Loungers', 'Atrium Sectional', 'High-Retention Cinema'],
        extended_bio: 'Charismatic resident known for playful banter and unhurried, deeply sensual pacing across both rooftop infinity pool shoots and modern 1080p living room encounters.'
      },
      'mia-malkova': {
        loft_role: 'Modern 1080p Era Standout',
        hometown: 'Palm Springs, CA',
        height_imperial: '5\'7"',
        height_cm: 170,
        measurements: '34C-26-38',
        hair_color: 'Blonde',
        eye_color: 'Hazel',
        debut_year: '2014',
        active_tenure: '2014–2019',
        specialties: ['Kitchen Breakfast Bar', 'Master Suite 1080p', 'Athletic Curves'],
        extended_bio: 'Defining star of the late Golden and Modern 1080p eras, bringing sun-kissed California energy to the Miami penthouse kitchen island and master bedroom overlooks.'
      },
      'alexis-texas': {
        loft_role: 'All-Star Loft Resident',
        hometown: 'Castroville, TX',
        height_imperial: '5\'8"',
        height_cm: 173,
        measurements: '34C-24-40',
        hair_color: 'Blonde',
        eye_color: 'Blue-Green',
        debut_year: '2011',
        active_tenure: '2011–2015',
        specialties: ['Master Suite Classic', 'Signature Hourglass', 'Archive Perennial'],
        extended_bio: 'Celebrated veteran resident whose afternoon master suite sessions with Sammie Rhodes remain cornerstone entries in the Classic Era catalog.'
      },
      'nicole-aniston': {
        loft_role: 'Pool Deck & Kitchen Regular',
        hometown: 'San Diego, CA',
        height_imperial: '5\'3"',
        height_cm: 160,
        measurements: '34D-23-35',
        hair_color: 'Blonde',
        eye_color: 'Brown',
        debut_year: '2014',
        active_tenure: '2014–2019',
        specialties: ['Rooftop Cabana', 'Kitchen Espresso Bar', 'Modern Era Duo'],
        extended_bio: 'Frequent penthouse resident across both the Golden and Modern 1080p eras, celebrated for bright morning kitchen counter encounters and sunlit rooftop cabana shoots.'
      },
      'janice-griffith': {
        loft_role: 'Modern Era Resident',
        hometown: 'New York, NY',
        height_imperial: '5\'3"',
        height_cm: 160,
        measurements: '32B-23-33',
        hair_color: 'Brunette',
        eye_color: 'Brown',
        debut_year: '2015',
        active_tenure: '2015–2019',
        specialties: ['Petite Silhouette', 'Atrium Couch', 'Modern 1080p Vault'],
        extended_bio: 'Spirited modern-era roommate bringing spontaneous energy and sharp chemistry to the central atrium leather sectional.'
      },
      'malena-morgan': {
        loft_role: 'Golden Era Glamour Lead',
        hometown: 'Sarasota, FL',
        height_imperial: '5\'6"',
        height_cm: 168,
        measurements: '32B-24-34',
        hair_color: 'Brunette',
        eye_color: 'Green',
        debut_year: '2012',
        active_tenure: '2012–2015',
        specialties: ['Spa Bathroom & Jacuzzi', 'Editorial Glamour', 'All-Girl Exclusive'],
        extended_bio: 'Florida native and dedicated all-girl performer whose candlelit whirlpool jacuzzi and sunlit bedroom shoots exemplify the aesthetic peak of the Golden Loft Era.'
      },
      'kendra-lust': {
        loft_role: 'Penthouse Mentor & Co-Star',
        hometown: 'Madison Heights, MI',
        height_imperial: '5\'4"',
        height_cm: 163,
        measurements: '34D-25-36',
        hair_color: 'Brunette',
        eye_color: 'Brown',
        debut_year: '2015',
        active_tenure: '2015–2020',
        specialties: ['Pool Deck Cabana', 'Modern 1080p HD', 'High-Intensity Duos'],
        extended_bio: 'Commanding presence in the Modern 1080p penthouse catalog, known for outdoor poolside lounger encounters overlooking Biscayne Bay.'
      }
    };

    const slug = roommate.slug || '';
    if (dossiers[slug]) return dossiers[slug];

    return {
      loft_role: 'Miami Loft Resident',
      hometown: 'Miami, FL',
      height_imperial: '5\'6"',
      height_cm: 168,
      measurements: '34C-24-35',
      hair_color: 'Brunette',
      eye_color: 'Hazel',
      debut_year: '2014',
      active_tenure: '2014–2018',
      specialties: ['Penthouse Resident', '1080p Full HD', 'Loft Ensemble'],
      extended_bio: roommate.bio || 'Resident performer featured in the We Live Together Miami penthouse archive.'
    };
  },

  getRoommates({ search = '', limit = 60, offset = 0 } = {}) {
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(name LIKE ? OR bio LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countQuery = `SELECT COUNT(*) as total FROM roommates ${whereClause}`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = `
      SELECT r.*, COUNT(DISTINCT sr.scene_id) as scene_count, COALESCE(SUM(s.views), 0) as total_views
      FROM roommates r
      LEFT JOIN scene_roommates sr ON r.id = sr.roommate_id
      LEFT JOIN scenes s ON sr.scene_id = s.id
      ${whereClause}
      GROUP BY r.id
      ORDER BY scene_count DESC, r.name ASC
      LIMIT ? OFFSET ?
    `;
    const rows = db.prepare(query).all(...params, limit, offset);
    const roommates = rows.map(r => ({
      ...r,
      dossier: this.getPerformerDossier(r)
    }));
    return { roommates, total, limit, offset };
  },

  getRoommateBySlug(slug) {
    const roommate = db.prepare('SELECT * FROM roommates WHERE slug = ? OR id = ?').get(slug, slug);
    if (!roommate) return null;

    const dossier = this.getPerformerDossier(roommate);

    const scenes = db.prepare(`
      SELECT s.*
      FROM scene_roommates sr
      JOIN scenes s ON sr.scene_id = s.id
      WHERE sr.roommate_id = ?
      ORDER BY s.release_date DESC
    `).all(roommate.id);

    // Hydrate roommates cast on each scene
    if (scenes.length > 0) {
      const sceneIds = scenes.map(s => s.id);
      const placeholders = sceneIds.map(() => '?').join(',');
      const castRows = db.prepare(`
        SELECT sr.scene_id, sr.is_primary, r.id, r.name, r.slug, r.avatar_url, r.rating
        FROM scene_roommates sr
        JOIN roommates r ON sr.roommate_id = r.id
        WHERE sr.scene_id IN (${placeholders})
        ORDER BY sr.order_index ASC
      `).all(...sceneIds);

      const castMap = {};
      for (const c of castRows) {
        if (!castMap[c.scene_id]) castMap[c.scene_id] = [];
        castMap[c.scene_id].push(c);
      }
      for (const sc of scenes) {
        sc.roommates = castMap[sc.id] || [];
      }
    }

    // Build complete co-star chemistry list from shared scenes
    const coStarMap = new Map();
    for (const sc of scenes) {
      for (const member of (sc.roommates || [])) {
        if (member.id === roommate.id) continue;
        if (!coStarMap.has(member.id)) {
          const memberDossier = this.getPerformerDossier(member);
          coStarMap.set(member.id, {
            id: member.id,
            name: member.name,
            slug: member.slug,
            rating: member.rating || 9.6,
            shared_count: 0,
            total_views: 0,
            ratings: [],
            shared_scenes: [],
            height_imperial: memberDossier.height_imperial,
            height_cm: memberDossier.height_cm,
            measurements: memberDossier.measurements,
            loft_role: memberDossier.loft_role,
            hair_color: memberDossier.hair_color
          });
        }
        const entry = coStarMap.get(member.id);
        entry.shared_count += 1;
        entry.total_views += (sc.views || 0);
        if (sc.rating) entry.ratings.push(sc.rating);
        entry.shared_scenes.push({
          id: sc.id,
          title: sc.title,
          slug: sc.slug,
          release_date: sc.release_date,
          room_location: sc.room_location,
          rating: sc.rating
        });
      }
    }

    const coStars = Array.from(coStarMap.values())
      .map(cs => ({
        ...cs,
        combined_rating: cs.ratings.length > 0
          ? Number((cs.ratings.reduce((a, b) => a + b, 0) / cs.ratings.length).toFixed(2))
          : cs.rating
      }))
      .sort((a, b) => b.shared_count - a.shared_count || b.combined_rating - a.combined_rating);

    // Room breakdown
    const roomCountMap = {};
    const eraCountMap = {};
    let totalViews = 0;
    let totalDuration = 0;
    const ratingsList = [];

    for (const sc of scenes) {
      const rm = sc.room_location || 'Master Suite & Bed';
      roomCountMap[rm] = (roomCountMap[rm] || 0) + 1;
      const er = sc.era || 'Golden Loft Era (2013–2016)';
      eraCountMap[er] = (eraCountMap[er] || 0) + 1;
      totalViews += (sc.views || 0);
      totalDuration += (sc.duration || 1800);
      if (sc.rating) ratingsList.push(sc.rating);
    }

    const roomBreakdown = Object.entries(roomCountMap)
      .map(([room_location, count]) => ({
        room_location,
        count,
        percentage: scenes.length > 0 ? Math.round((count / scenes.length) * 100) : 0
      }))
      .sort((a, b) => b.count - a.count);

    const eraBreakdown = Object.entries(eraCountMap)
      .map(([era, count]) => ({ era, count }))
      .sort((a, b) => b.count - a.count);

    const dates = scenes.map(s => s.release_date).filter(Boolean).sort();
    const firstAppearance = dates[0] || `${dossier.debut_year}-01-01`;
    const latestAppearance = dates[dates.length - 1] || firstAppearance;
    const avgSceneRating = ratingsList.length > 0
      ? Number((ratingsList.reduce((a, b) => a + b, 0) / ratingsList.length).toFixed(2))
      : (roommate.rating || 9.6);

    // Prev / Next roommate navigation in alphabetical order
    const allRoommates = db.prepare('SELECT id, name, slug FROM roommates ORDER BY name ASC').all();
    const currentIdx = allRoommates.findIndex(r => r.id === roommate.id);
    const prevRoommate = currentIdx > 0 ? allRoommates[currentIdx - 1] : allRoommates[allRoommates.length - 1];
    const nextRoommate = currentIdx >= 0 && currentIdx < allRoommates.length - 1 ? allRoommates[currentIdx + 1] : allRoommates[0];

    // Matching photo sets (by room location or cast)
    const topRooms = roomBreakdown.map(r => r.room_location);
    let relatedPhotos = [];
    if (topRooms.length > 0) {
      const phPlaceholders = topRooms.map(() => '?').join(',');
      relatedPhotos = db.prepare(`SELECT * FROM photos WHERE room_location IN (${phPlaceholders}) ORDER BY rating DESC LIMIT 4`).all(...topRooms);
    }
    if (relatedPhotos.length === 0) {
      relatedPhotos = db.prepare('SELECT * FROM photos ORDER BY rating DESC LIMIT 4').all();
    }

    const frequentRoommates = db.prepare(`
      SELECT p.model_a_name, p.model_b_name, p.shared_count, p.pair_slug
      FROM pairings p
      WHERE p.model_a_id = ? OR p.model_b_id = ?
      ORDER BY p.shared_count DESC
      LIMIT 8
    `).all(roommate.id, roommate.id);

    return {
      ...roommate,
      dossier,
      scenes,
      coStars,
      frequentRoommates,
      roomBreakdown,
      eraBreakdown,
      relatedPhotos,
      navigation: {
        prev: prevRoommate,
        next: nextRoommate,
        index: currentIdx + 1,
        total: allRoommates.length
      },
      stats: {
        scene_count: scenes.length,
        co_star_count: coStars.length,
        total_views: totalViews,
        total_duration: totalDuration,
        avg_rating: avgSceneRating,
        first_appearance: firstAppearance,
        latest_appearance: latestAppearance,
        signature_room: roomBreakdown[0]?.room_location || 'Master Suite & Bed',
        primary_era: eraBreakdown[0]?.era || 'Golden Loft Era (2013–2016)'
      }
    };
  },

  getPairings({ limit = 40 } = {}) {
    return db.prepare(`
      SELECT * FROM pairings
      ORDER BY shared_count DESC, combined_rating DESC
      LIMIT ?
    `).all(limit);
  },

  getRooms() {
    return db.prepare(`
      SELECT r.*, COUNT(s.id) as scene_count
      FROM rooms r
      LEFT JOIN scenes s ON s.room_id = r.id
      GROUP BY r.id
      ORDER BY scene_count DESC, r.name ASC
    `).all();
  },

  getEras() {
    return db.prepare(`
      SELECT era, COUNT(*) as scene_count
      FROM scenes
      GROUP BY era
      ORDER BY MIN(release_date) ASC
    `).all();
  },

  getMissingScenes({ search = '', room = '', era = '', roommate = '', sort = 'date_desc', limit, offset = 0 } = {}) {
    const wltProvider = require('./providers/welivetogether');
    const gap = wltProvider.analyzeGaps({ db });
    let items = gap.missingScenes || [];

    if (search) {
      const q = search.toLowerCase().trim();
      items = items.filter(s =>
        (s.title && s.title.toLowerCase().includes(q)) ||
        (s.description && s.description.toLowerCase().includes(q)) ||
        (s.roommates && s.roommates.some(r => r.name && r.name.toLowerCase().includes(q)))
      );
    }

    if (room && room !== 'all') {
      const rLow = room.toLowerCase();
      items = items.filter(s => s.room_location && s.room_location.toLowerCase().includes(rLow));
    }

    if (era && era !== 'all') {
      const eLow = era.toLowerCase();
      items = items.filter(s => s.era && s.era.toLowerCase().includes(eLow));
    }

    if (roommate && roommate !== 'all') {
      const rmLow = roommate.toLowerCase();
      items = items.filter(s =>
        s.roommates && s.roommates.some(r =>
          (r.slug && r.slug.toLowerCase() === rmLow) ||
          (r.name && r.name.toLowerCase().includes(rmLow))
        )
      );
    }

    // Sort
    items.sort((a, b) => {
      if (sort === 'date_asc' || sort === 'oldest') {
        return (a.release_date || '').localeCompare(b.release_date || '');
      } else if (sort === 'shoot_date') {
        return (b.shoot_date || b.release_date || '').localeCompare(a.shoot_date || a.release_date || '');
      } else if (sort === 'shoot_date_asc') {
        return (a.shoot_date || a.release_date || '').localeCompare(b.shoot_date || b.release_date || '');
      } else if (sort === 'rating') {
        return (b.rating || 0) - (a.rating || 0);
      } else if (sort === 'views' || sort === 'most_viewed') {
        return (b.views || 0) - (a.views || 0);
      } else if (sort === 'title') {
        return (a.title || '').localeCompare(b.title || '');
      } else {
        // Default: newest
        return (b.release_date || '').localeCompare(a.release_date || '');
      }
    });

    const total = items.length;
    const parsedLimit = limit === 'all' || limit === -1 ? total : (limit ? parseInt(limit, 10) : total);
    const parsedOffset = parseInt(offset, 10) || 0;
    const paginated = parsedLimit > 0 ? items.slice(parsedOffset, parsedOffset + parsedLimit) : items;

    return {
      total,
      scenes: paginated,
      items: paginated,
      vaultCount: gap.vaultCount,
      missingCount: gap.missingCount,
      completionPct: gap.completionPct,
      offset: parsedOffset,
      limit: parsedLimit,
      hasMore: (parsedOffset + paginated.length) < total
    };
  },

  getUnifiedScenes({ search = '', room = '', era = '', roommate = '', sort = 'date_desc', limit, offset = 0, availability = 'all' } = {}) {
    const isMissingOnly = availability === 'missing' || availability === 'gaps';
    const isVaultOnly = availability === 'vault' || availability === 'available';

    // 1. Vault Scenes
    let vaultScenes = [];
    if (!isMissingOnly) {
      // Query local scenes without pagination so we can sort merged results
      const res = module.exports.getScenes({
        search,
        room,
        era,
        roommate,
        sort,
        limit: 5000,
        offset: 0
      });
      vaultScenes = res.scenes || [];
      vaultScenes.forEach(s => {
        s.in_vault = true;
        s.is_gap = false;
        s.is_missing = false;
      });
    }

    // 2. Missing Gap Scenes
    let missingScenes = [];
    if (!isVaultOnly) {
      const res = module.exports.getMissingScenes({
        search,
        room,
        era,
        roommate,
        sort,
        limit: 5000,
        offset: 0
      });
      missingScenes = res.scenes || [];
    }

    // 3. Merge
    const merged = [...vaultScenes, ...missingScenes];

    // 4. Sort unified array
    merged.sort((a, b) => {
      if (sort === 'date_asc' || sort === 'oldest') {
        return (a.release_date || '').localeCompare(b.release_date || '');
      } else if (sort === 'shoot_date') {
        return (b.shoot_date || b.release_date || '').localeCompare(a.shoot_date || a.release_date || '');
      } else if (sort === 'shoot_date_asc') {
        return (a.shoot_date || a.release_date || '').localeCompare(b.shoot_date || b.release_date || '');
      } else if (sort === 'rating') {
        return (b.rating || 0) - (a.rating || 0);
      } else if (sort === 'views' || sort === 'most_viewed') {
        return (b.views || 0) - (a.views || 0);
      } else if (sort === 'title') {
        return (a.title || '').localeCompare(b.title || '');
      } else {
        // Default: newest
        return (b.release_date || '').localeCompare(a.release_date || '');
      }
    });

    const total = merged.length;
    const parsedLimit = limit === 'all' || limit === -1 ? total : (limit ? parseInt(limit, 10) : total);
    const parsedOffset = parseInt(offset, 10) || 0;
    const paginated = parsedLimit > 0 ? merged.slice(parsedOffset, parsedOffset + parsedLimit) : merged;

    const wltProvider = require('./providers/welivetogether');
    const gap = wltProvider.analyzeGaps({ db });

    return {
      total,
      scenes: paginated,
      items: paginated,
      vaultCount: gap.vaultCount,
      missingCount: gap.missingCount,
      completionPct: gap.completionPct,
      offset: parsedOffset,
      limit: parsedLimit,
      hasMore: (parsedOffset + paginated.length) < total
    };
  },

  getGapStatus() {
    const wltProvider = require('./providers/welivetogether');
    const gap = wltProvider.analyzeGaps({ db });

    // Calculate room breakdown
    const roomGaps = {};
    const eraGaps = {};

    for (const s of gap.missingScenes) {
      const rm = s.room_location || 'Loft Living Room';
      roomGaps[rm] = (roomGaps[rm] || 0) + 1;
      const er = s.era || 'Contemporary Era';
      eraGaps[er] = (eraGaps[er] || 0) + 1;
    }

    return {
      total: gap.total,
      vaultCount: gap.vaultCount,
      vaultScenes: gap.vaultCount,
      missingCount: gap.missingCount,
      missingScenes: gap.missingCount,
      completionPct: gap.completionPct,
      roomGaps,
      eraGaps,
      officialCatalogTotal: gap.total
    };
  },

  getRoommateCompletion(slug) {
    const clean = String(slug || '').toLowerCase().trim();
    const wltProvider = require('./providers/welivetogether');
    const gap = wltProvider.analyzeGaps({ db });

    const localScenes = module.exports.getScenes({ roommate: clean, limit: 500 }).scenes || [];
    const missingScenes = (gap.missingScenes || []).filter(s =>
      s.roommates && s.roommates.some(r =>
        (r.slug && r.slug.toLowerCase() === clean) ||
        (r.name && r.name.toLowerCase().includes(clean))
      )
    );

    const total = localScenes.length + missingScenes.length;
    const vaultCount = localScenes.length;
    const missingCount = missingScenes.length;
    const completionPct = total > 0 ? Math.round((vaultCount / total) * 100) : 100;

    return {
      slug: clean,
      total,
      vaultCount,
      missingCount,
      completionPct,
      missingScenes,
      vaultScenes: localScenes
    };
  },

  getStats() {
    const sceneCount = db.prepare('SELECT COUNT(*) as count FROM scenes').get()?.count || 0;
    const roommateCount = db.prepare('SELECT COUNT(*) as count FROM roommates').get()?.count || 0;
    const pairingCount = db.prepare('SELECT COUNT(*) as count FROM pairings').get()?.count || 0;
    const totalDuration = db.prepare('SELECT SUM(duration) as total FROM scenes').get()?.total || 0;
    return { sceneCount, roommateCount, pairingCount, totalDuration };
  }
};
