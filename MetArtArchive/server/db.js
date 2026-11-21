/**
 * MetArt & MetArtX Atelier Database Engine
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')));
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'library.sqlite'));
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS models (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    avatar_url TEXT,
    banner_url TEXT,
    bio TEXT,
    country TEXT,
    birthdate TEXT,
    deathdate TEXT,
    aliases TEXT DEFAULT '',
    measurements TEXT,
    set_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS artists (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    bio TEXT,
    avatar_url TEXT,
    camera_body TEXT,
    lens_spec TEXT,
    shoot_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sets (
    id TEXT PRIMARY KEY,
    model_id TEXT,
    artist_id TEXT,
    artist_name TEXT,
    set_number TEXT,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    brand TEXT NOT NULL DEFAULT 'metart',  -- 'metart' | 'metartx'
    type TEXT NOT NULL DEFAULT 'photos',   -- 'photos' | 'video' | 'hybrid'
    release_date TEXT,
    shoot_date TEXT,
    shoot_location TEXT,
    description TEXT,
    cover_image TEXT,
    photo_count INTEGER DEFAULT 0,
    video_duration INTEGER DEFAULT 0,
    resolution TEXT,
    aspect_ratio TEXT DEFAULT 'portrait',  -- 'portrait' | 'landscape'
    rating REAL DEFAULT 5.0,
    views INTEGER DEFAULT 0,
    folder_path TEXT,
    source_id TEXT,
    is_gap INTEGER DEFAULT 0,
    exif_camera TEXT,
    exif_lens TEXT,
    exif_iso TEXT,
    exif_focal TEXT,
    exif_aperture TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE SET NULL,
    FOREIGN KEY(artist_id) REFERENCES artists(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS set_models (
    set_id TEXT NOT NULL,
    model_id TEXT NOT NULL,
    PRIMARY KEY(set_id, model_id),
    FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE CASCADE,
    FOREIGN KEY(model_id) REFERENCES models(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS media_items (
    id TEXT PRIMARY KEY,
    set_id TEXT NOT NULL,
    type TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    thumb_path TEXT,
    scrub_paths TEXT,
    width INTEGER DEFAULT 0,
    height INTEGER DEFAULT 0,
    duration INTEGER DEFAULT 0,
    size_bytes INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(set_id) REFERENCES sets(id) ON DELETE CASCADE
  );
`);

// Dynamic column migrations if SQLite database existed previously
try { db.exec("ALTER TABLE sets ADD COLUMN is_gap INTEGER DEFAULT 0;"); } catch (_) {}
try { db.exec("ALTER TABLE sets ADD COLUMN exif_camera TEXT;"); } catch (_) {}
try { db.exec("ALTER TABLE sets ADD COLUMN exif_lens TEXT;"); } catch (_) {}
try { db.exec("ALTER TABLE sets ADD COLUMN exif_iso TEXT;"); } catch (_) {}
try { db.exec("ALTER TABLE sets ADD COLUMN exif_focal TEXT;"); } catch (_) {}
try { db.exec("ALTER TABLE sets ADD COLUMN exif_aperture TEXT;"); } catch (_) {}

// Performer Dossier column migrations
try { db.exec("ALTER TABLE models ADD COLUMN height TEXT;"); } catch (_) {}
try { db.exec("ALTER TABLE models ADD COLUMN hair_color TEXT;"); } catch (_) {}
try { db.exec("ALTER TABLE models ADD COLUMN eye_color TEXT;"); } catch (_) {}
try { db.exec("ALTER TABLE models ADD COLUMN favorite INTEGER DEFAULT 0;"); } catch (_) {}

function createPortraitSvg(name, subtitle, accentColor = '#c29b62', bgStart = '#1f1916', bgEnd = '#0c0a09') {
  const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgStart}"/>
        <stop offset="100%" stop-color="${bgEnd}"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="38%" r="48%">
        <stop offset="0%" stop-color="${accentColor}" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="${accentColor}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="600" height="800" fill="url(#bg)"/>
    <rect width="600" height="800" fill="url(#glow)"/>
    <rect x="28" y="28" width="544" height="744" fill="none" stroke="${accentColor}" stroke-opacity="0.32" stroke-width="1.5"/>
    <rect x="40" y="40" width="520" height="720" fill="none" stroke="${accentColor}" stroke-opacity="0.14" stroke-width="1"/>
    <circle cx="300" cy="300" r="115" fill="none" stroke="${accentColor}" stroke-opacity="0.35" stroke-width="1.5"/>
    <path d="M 190 540 C 190 445, 410 445, 410 540" fill="none" stroke="${accentColor}" stroke-opacity="0.28" stroke-width="1.5"/>
    <text x="300" y="322" text-anchor="middle" fill="${accentColor}" font-family="Cinzel, Georgia, serif" font-size="68" font-weight="700" letter-spacing="6">${initials}</text>
    <text x="300" y="640" text-anchor="middle" fill="#f5f3ef" font-family="Cinzel, Georgia, serif" font-size="28" font-weight="700" letter-spacing="4">${name.toUpperCase()}</text>
    <text x="300" y="676" text-anchor="middle" fill="${accentColor}" font-family="Cormorant Garamond, Georgia, serif" font-style="italic" font-size="20" letter-spacing="2">${subtitle}</text>
    <text x="300" y="725" text-anchor="middle" fill="#a8a29e" font-family="Inter, sans-serif" font-size="11" letter-spacing="3">RESIDENT ATELIER MUSE MONOGRAPH</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const ENRICHED_MUSE_DOSSIERS = [
  {
    id: 'm-claire-roos',
    name: 'Claire Roos',
    slug: 'claire-roos',
    country: 'France',
    birthdate: '1998-04-12',
    measurements: '34B-24-35',
    height: '170 cm (5\'7")',
    hair_color: 'Chestnut Brown',
    eye_color: 'Hazel Green',
    aliases: 'Claire R., Clara Roos',
    favorite: 1,
    avatar_url: createPortraitSvg('Claire Roos', 'Parisian Architectural Figure Muse', '#c29b62', '#231b14', '#0b0908'),
    bio: 'Classical Parisian muse celebrated for natural figure studies in Haussmannian architectural daylight and historic French salons. Her work emphasizes classical contrapposto posture, soft linen textures, and unretouched tonal gradations.'
  },
  {
    id: 'm-mila-azul',
    name: 'Mila Azul',
    slug: 'mila-azul',
    country: 'Ukraine',
    birthdate: '1997-10-22',
    measurements: '32C-23-34',
    height: '168 cm (5\'6")',
    hair_color: 'Dark Auburn',
    eye_color: 'Sapphire Blue',
    aliases: 'Mila A., Milena Azul',
    favorite: 1,
    avatar_url: createPortraitSvg('Mila Azul', 'Principal MetArt & 4K Cinema Muse', '#a855f7', '#1e1528', '#09080b'),
    bio: 'Renowned principal resident muse featuring across both MetArt outdoor natural studies and director-driven MetArtX 4K cinema releases. Known for expressive coastal sessions and golden-hour Mediterranean light.'
  },
  {
    id: 'm-sybil-a',
    name: 'Sybil A',
    slug: 'sybil-a',
    country: 'Czech Republic',
    birthdate: '1996-07-15',
    measurements: '34C-25-36',
    height: '169 cm (5\'6.5")',
    hair_color: 'Espresso Brunette',
    eye_color: 'Amber Brown',
    aliases: 'Sybil, Kailena, Davina E',
    favorite: 1,
    avatar_url: createPortraitSvg('Sybil A', 'Chiaroscuro & Tuscan Villa Studies', '#d4af37', '#211c13', '#0a0908'),
    bio: 'Acclaimed central European figure model featured in high-contrast chiaroscuro portraiture, Tuscan stone villa sessions, and sunlit woodland exhibitions. Recognized for sculptural poise and timeless editorial presence.'
  },
  {
    id: 'm-elena',
    name: 'Elena',
    slug: 'elena',
    country: 'Italy',
    birthdate: '1999-02-08',
    measurements: '33B-24-35',
    height: '172 cm (5\'8")',
    hair_color: 'Raven Black',
    eye_color: 'Deep Brown',
    aliases: 'Elena K., Elena Roma',
    favorite: 0,
    avatar_url: createPortraitSvg('Elena', 'Mediterranean Cliff & Studio Portraiture', '#c29b62', '#1b2024', '#090a0c'),
    bio: 'Classical Italian beauty captured across Amalfi and Mediterranean sea cliff galleries as well as minimalist studio portraiture. Her exhibitions pair classical sculpture lines with dramatic coastal horizons.'
  },
  {
    id: 'm-aleska-a',
    name: 'Aleska A',
    slug: 'aleska-a',
    country: 'Slovakia',
    birthdate: '1995-11-03',
    measurements: '34B-23-35',
    height: '174 cm (5\'8.5")',
    hair_color: 'Honey Blonde',
    eye_color: 'Emerald Green',
    aliases: 'Aleska, Alexa A.',
    favorite: 0,
    avatar_url: createPortraitSvg('Aleska A', 'Medium-Format Loft & Daylight Muse', '#e6ca65', '#201d15', '#0b0a08'),
    bio: 'Elegantly expressive resident muse specializing in architectural glass lofts and soft-focus Hasselblad medium-format photography. Her portfolio spans intimate black-and-white silver gelatin studies and 4K motion portraits.'
  },
  {
    id: 'm-romy',
    name: 'Romy',
    slug: 'romy',
    country: 'Germany',
    birthdate: '2000-01-19',
    measurements: '32B-24-34',
    height: '166 cm (5\'5.5")',
    hair_color: 'Golden Blonde',
    eye_color: 'Ice Blue',
    aliases: 'Romy I., Romy Berlin',
    favorite: 0,
    avatar_url: createPortraitSvg('Romy', 'Contemporary Botanical & Cinema Muse', '#a855f7', '#1a1624', '#09080c'),
    bio: 'Contemporary muse featured in modern fine-art cinema, sun-drenched private botanical gardens, and classical marble bath studies.'
  }
];

function backfillMuseDossiers() {
  try {
    const updateStmt = db.prepare(`
      UPDATE models
      SET height = COALESCE(NULLIF(height, ''), ?),
          hair_color = COALESCE(NULLIF(hair_color, ''), ?),
          eye_color = COALESCE(NULLIF(eye_color, ''), ?),
          aliases = COALESCE(NULLIF(aliases, ''), ?),
          avatar_url = COALESCE(NULLIF(avatar_url, ''), ?),
          bio = ?
      WHERE id = ? OR slug = ?
    `);
    for (const m of ENRICHED_MUSE_DOSSIERS) {
      updateStmt.run(m.height, m.hair_color, m.eye_color, m.aliases, m.avatar_url, m.bio, m.id, m.slug);
    }
  } catch (e) {
    console.warn('[MetArt DB] Muse dossier backfill warning:', e.message);
  }
}

// Seed function to populate demo data if empty
function seedIfEmpty() {
  const count = db.prepare("SELECT count(1) as c FROM sets").get().c;
  if (count > 0) {
    backfillMuseDossiers();
    return;
  }

  console.log('[MetArt DB] Seeding initial Atelier Vault catalog...');

  const insertModel = db.prepare(`
    INSERT OR IGNORE INTO models (id, name, slug, avatar_url, country, birthdate, measurements, height, hair_color, eye_color, aliases, favorite, bio, set_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `);
  for (const m of ENRICHED_MUSE_DOSSIERS) {
    insertModel.run(
      m.id, m.name, m.slug, m.avatar_url, m.country, m.birthdate,
      m.measurements, m.height, m.hair_color, m.eye_color, m.aliases, m.favorite, m.bio
    );
  }

  // Seed Artists
  const artists = [
    {
      id: 'art-sandra-shine',
      name: 'Sandra Shine',
      slug: 'sandra-shine',
      camera_body: 'Sony A7R V',
      lens_spec: 'FE 85mm f/1.4 GM',
      bio: 'Master of natural studio lighting and serene figure compositions with soft highlights.'
    },
    {
      id: 'art-james-allen',
      name: 'James Allen',
      slug: 'james-allen',
      camera_body: 'Hasselblad H6D-100c',
      lens_spec: 'HC 100mm f/2.2',
      bio: 'Director of high-definition 4K erotic cinema and bold chiaroscuro figure studies.'
    },
    {
      id: 'art-leonardo',
      name: 'Leonardo',
      slug: 'leonardo',
      camera_body: 'Canon EOS R5',
      lens_spec: 'RF 50mm f/1.2 L USM',
      bio: 'MetArt veteran photographer capturing classic outdoor sea cliff and Tuscan villa figure exhibitions.'
    },
    {
      id: 'art-arkisi',
      name: 'Arkisi',
      slug: 'arkisi',
      camera_body: 'Nikon Z9',
      lens_spec: 'NIKKOR Z 105mm f/1.4 S',
      bio: 'Architectural figure specialist framing subjects within geometric modern lofts.'
    }
  ];

  const insertArtist = db.prepare(`
    INSERT OR IGNORE INTO artists (id, name, slug, camera_body, lens_spec, bio, shoot_count)
    VALUES (?, ?, ?, ?, ?, ?, 0)
  `);
  for (const a of artists) {
    insertArtist.run(a.id, a.name, a.slug, a.camera_body, a.lens_spec, a.bio);
  }

  // Helper for generating SVG cover previews
  const generateSvgCover = (title, brand, muse, bg1, bg2) => {
    const isX = brand === 'metartx';
    const accent = isX ? '#a855f7' : '#c29b62';
    const tag = isX ? 'METARTX 4K CINEMA' : 'METART FINE-ART';
    return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="640" height="400" fill="url(%23g)"/><circle cx="320" cy="180" r="110" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.3"/><circle cx="320" cy="180" r="70" fill="none" stroke="${accent}" stroke-width="1" opacity="0.2"/><text x="320" y="160" font-family="serif" font-size="14" fill="${accent}" text-anchor="middle" letter-spacing="4">${tag}</text><text x="320" y="200" font-family="serif" font-size="24" font-weight="bold" fill="%23ffffff" text-anchor="middle" letter-spacing="1">${title.replace(/'/g, "&apos;")}</text><text x="320" y="235" font-family="sans-serif" font-size="14" fill="%23a8a29e" text-anchor="middle">MUSE: ${muse.toUpperCase()}</text></svg>`;
  };

  // Seed Sets
  const sets = [
    {
      id: 'set-metart-2024-06-03-claire-roos-presenting-claire-roos',
      model_id: 'm-claire-roos',
      artist_id: 'art-sandra-shine',
      artist_name: 'Sandra Shine',
      set_number: 'MA-9402',
      title: 'Presenting Claire Roos',
      slug: 'metart-2024-06-03-claire-roos-presenting-claire-roos',
      brand: 'metart',
      type: 'photos',
      release_date: '2024-06-03',
      shoot_date: '2024-05-18',
      shoot_location: 'Parisian Apartment, France',
      description: 'An intimate debut figure exhibition captured in soft morning light through tall French windows.',
      cover_image: generateSvgCover('Presenting Claire Roos', 'metart', 'Claire Roos', '#1a1612', '#0a0908'),
      photo_count: 86,
      video_duration: 0,
      resolution: '60MP',
      aspect_ratio: 'portrait',
      rating: 4.95,
      is_gap: 0,
      exif_camera: 'Sony A7R V',
      exif_lens: '85mm f/1.4 GM',
      exif_iso: 'ISO 100',
      exif_focal: '85mm',
      exif_aperture: 'f/1.8'
    },
    {
      id: 'set-metartx-2024-05-05-mila-azul-forfeit-1',
      model_id: 'm-mila-azul',
      artist_id: 'art-james-allen',
      artist_name: 'James Allen',
      set_number: 'MX-4021',
      title: 'Forfeit Scene 1',
      slug: 'metartx-2024-05-05-mila-azul-forfeit-1',
      brand: 'metartx',
      type: 'video',
      release_date: '2024-05-05',
      shoot_date: '2024-04-20',
      shoot_location: 'Modernist Villa, Barcelona',
      description: 'High-intensity 4K cinema release featuring director-driven erotic encounter and dramatic lighting.',
      cover_image: generateSvgCover('Forfeit Scene 1', 'metartx', 'Mila Azul', '#1e1028', '#09080b'),
      photo_count: 0,
      video_duration: 2160,
      resolution: '4K UHD',
      aspect_ratio: 'landscape',
      rating: 4.98,
      is_gap: 0,
      exif_camera: 'RED V-Raptor 8K',
      exif_lens: 'Cooke Anamorphic 50mm',
      exif_iso: 'ISO 800',
      exif_focal: '50mm',
      exif_aperture: 'f/2.0'
    },
    {
      id: 'set-metart-2024-04-12-sybil-a-tuscan-sunlight',
      model_id: 'm-sybil-a',
      artist_id: 'art-leonardo',
      artist_name: 'Leonardo',
      set_number: 'MA-9380',
      title: 'Tuscan Sunlight',
      slug: 'metart-2024-04-12-sybil-a-tuscan-sunlight',
      brand: 'metart',
      type: 'photos',
      release_date: '2024-04-12',
      shoot_date: '2024-03-29',
      shoot_location: 'Chianti Stone Villa, Italy',
      description: 'Golden hour figure study capturing warm tones against historic stone brickwork.',
      cover_image: generateSvgCover('Tuscan Sunlight', 'metart', 'Sybil A', '#241a10', '#0a0908'),
      photo_count: 112,
      video_duration: 0,
      resolution: '60MP',
      aspect_ratio: 'portrait',
      rating: 4.92,
      is_gap: 0,
      exif_camera: 'Canon EOS R5',
      exif_lens: 'RF 50mm f/1.2 L',
      exif_iso: 'ISO 200',
      exif_focal: '50mm',
      exif_aperture: 'f/1.4'
    },
    {
      id: 'set-metartx-2024-03-22-sybil-a-spring-in-the-air',
      model_id: 'm-sybil-a',
      artist_id: 'art-james-allen',
      artist_name: 'James Allen',
      set_number: 'MX-3980',
      title: 'Spring Is In The Air',
      slug: 'metartx-2024-03-22-sybil-a-spring-in-the-air',
      brand: 'metartx',
      type: 'video',
      release_date: '2024-03-22',
      shoot_date: '2024-03-01',
      shoot_location: 'Glass Solarium, Prague',
      description: 'Sensual cinematic 4K film in a sun-drenched conservatory.',
      cover_image: generateSvgCover('Spring Is In The Air', 'metartx', 'Sybil A', '#2b1035', '#09080b'),
      photo_count: 0,
      video_duration: 1840,
      resolution: '4K UHD',
      aspect_ratio: 'landscape',
      rating: 4.89,
      is_gap: 0,
      exif_camera: 'RED V-Raptor 8K',
      exif_lens: 'Sigma Cine 35mm',
      exif_iso: 'ISO 400',
      exif_focal: '35mm',
      exif_aperture: 'f/1.8'
    },
    {
      id: 'set-metart-2024-02-18-elena-mediterranean-cliff',
      model_id: 'm-elena',
      artist_id: 'art-leonardo',
      artist_name: 'Leonardo',
      set_number: 'MA-9290',
      title: 'Mediterranean Sea Cliff',
      slug: 'metart-2024-02-18-elena-mediterranean-cliff',
      brand: 'metart',
      type: 'photos',
      release_date: '2024-02-18',
      shoot_date: '2024-02-02',
      shoot_location: 'Amalfi Coast, Italy',
      description: 'Dramatic outdoor natural study with ocean spray and azure horizon views.',
      cover_image: generateSvgCover('Mediterranean Sea Cliff', 'metart', 'Elena', '#142024', '#080d10'),
      photo_count: 94,
      video_duration: 0,
      resolution: '60MP',
      aspect_ratio: 'landscape',
      rating: 4.96,
      is_gap: 0,
      exif_camera: 'Canon EOS R5',
      exif_lens: 'RF 85mm f/1.2 L',
      exif_iso: 'ISO 100',
      exif_focal: '85mm',
      exif_aperture: 'f/2.0'
    },
    {
      id: 'set-metart-2024-01-10-aleska-a-architectural-loft',
      model_id: 'm-aleska-a',
      artist_id: 'art-arkisi',
      artist_name: 'Arkisi',
      set_number: 'MA-9210',
      title: 'Architectural Loft Study',
      slug: 'metart-2024-01-10-aleska-a-architectural-loft',
      brand: 'metart',
      type: 'photos',
      release_date: '2024-01-10',
      shoot_date: '2023-12-19',
      shoot_location: 'Minimalist Penthouse, Bratislava',
      description: 'Geometric shadow plays and high-contrast lines framing fine figure posture.',
      cover_image: generateSvgCover('Architectural Loft Study', 'metart', 'Aleska A', '#1e1c18', '#0a0908'),
      photo_count: 78,
      video_duration: 0,
      resolution: '60MP',
      aspect_ratio: 'portrait',
      rating: 4.91,
      is_gap: 0,
      exif_camera: 'Nikon Z9',
      exif_lens: '105mm f/1.4 S',
      exif_iso: 'ISO 160',
      exif_focal: '105mm',
      exif_aperture: 'f/2.5'
    },
    {
      id: 'set-metartx-2023-11-20-romy-velvet-darkness',
      model_id: 'm-romy',
      artist_id: 'art-james-allen',
      artist_name: 'James Allen',
      set_number: 'MX-3850',
      title: 'Velvet Darkness',
      slug: 'metartx-2023-11-20-romy-velvet-darkness',
      brand: 'metartx',
      type: 'video',
      release_date: '2023-11-20',
      shoot_date: '2023-11-04',
      shoot_location: 'Studio Noir, Berlin',
      description: 'Low-key erotic cinema release featuring velvet backdrops and spot lighting.',
      cover_image: generateSvgCover('Velvet Darkness', 'metartx', 'Romy', '#1c0c24', '#09080b'),
      photo_count: 0,
      video_duration: 1950,
      resolution: '4K UHD',
      aspect_ratio: 'landscape',
      rating: 4.94,
      is_gap: 0,
      exif_camera: 'RED V-Raptor 8K',
      exif_lens: 'Cooke Anamorphic 85mm',
      exif_iso: 'ISO 800',
      exif_focal: '85mm',
      exif_aperture: 'f/2.2'
    },
    // Seed GAP items for Gap Analysis
    {
      id: 'gap-metart-2024-07-01-claire-roos-solitude',
      model_id: 'm-claire-roos',
      artist_id: 'art-sandra-shine',
      artist_name: 'Sandra Shine',
      set_number: 'MA-9450',
      title: 'Solitude',
      slug: 'gap-metart-2024-07-01-claire-roos-solitude',
      brand: 'metart',
      type: 'photos',
      release_date: '2024-07-01',
      shoot_date: '2024-06-15',
      shoot_location: 'Provence Villa, France',
      description: 'Official MetArt release - Not currently in local disk vault.',
      cover_image: generateSvgCover('Solitude [GAP]', 'metart', 'Claire Roos', '#333333', '#111111'),
      photo_count: 90,
      video_duration: 0,
      resolution: '60MP',
      aspect_ratio: 'portrait',
      rating: 4.88,
      is_gap: 1
    },
    {
      id: 'gap-metartx-2024-06-15-mila-azul-desire-2',
      model_id: 'm-mila-azul',
      artist_id: 'art-james-allen',
      artist_name: 'James Allen',
      set_number: 'MX-4090',
      title: 'Desire Scene 2',
      slug: 'gap-metartx-2024-06-15-mila-azul-desire-2',
      brand: 'metartx',
      type: 'video',
      release_date: '2024-06-15',
      shoot_date: '2024-06-01',
      shoot_location: 'Ibiza Coastal Estate',
      description: 'Official MetArtX 4K release - Not currently in local disk vault.',
      cover_image: generateSvgCover('Desire Scene 2 [GAP]', 'metartx', 'Mila Azul', '#333333', '#111111'),
      photo_count: 0,
      video_duration: 2100,
      resolution: '4K UHD',
      aspect_ratio: 'landscape',
      rating: 4.97,
      is_gap: 1
    }
  ];

  const insertSet = db.prepare(`
    INSERT OR IGNORE INTO sets (
      id, model_id, artist_id, artist_name, set_number, title, slug, brand, type,
      release_date, shoot_date, shoot_location, description, cover_image, photo_count,
      video_duration, resolution, aspect_ratio, rating, is_gap,
      exif_camera, exif_lens, exif_iso, exif_focal, exif_aperture
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertSetModel = db.prepare(`
    INSERT OR IGNORE INTO set_models (set_id, model_id) VALUES (?, ?)
  `);

  const insertMediaItem = db.prepare(`
    INSERT OR IGNORE INTO media_items (id, set_id, type, filename, file_path, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const s of sets) {
    insertSet.run(
      s.id, s.model_id, s.artist_id, s.artist_name, s.set_number, s.title, s.slug,
      s.brand, s.type, s.release_date, s.shoot_date, s.shoot_location, s.description,
      s.cover_image, s.photo_count, s.video_duration, s.resolution, s.aspect_ratio,
      s.rating, s.is_gap, s.exif_camera || null, s.exif_lens || null, s.exif_iso || null,
      s.exif_focal || null, s.exif_aperture || null
    );
    insertSetModel.run(s.id, s.model_id);

    // Create dummy photo items for detail gallery lightbox viewing if photo set
    if (s.type === 'photos') {
      for (let p = 1; p <= 6; p++) {
        const itemId = `item-${s.slug}-${p}`;
        const itemSvg = generateSvgCover(`${s.title} — Still #${p}`, s.brand, s.title, '#1f1915', '#0c0a08');
        insertMediaItem.run(itemId, s.id, 'image', `photo_${p}.jpg`, itemSvg, p);
      }
    }
  }

  // Update set counts on models and artists
  db.exec(`
    UPDATE models SET set_count = (SELECT COUNT(*) FROM set_models WHERE model_id = models.id);
    UPDATE artists SET shoot_count = (SELECT COUNT(*) FROM sets WHERE artist_id = artists.id);
  `);

  console.log('[MetArt DB] Seed completed successfully!');
}

seedIfEmpty();

module.exports = { db, seedIfEmpty };
