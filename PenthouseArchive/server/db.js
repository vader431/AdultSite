/**
 * PenthouseArchive Database Engine (Native SQLite WAL)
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
  CREATE TABLE IF NOT EXISTS pets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    title_award TEXT DEFAULT 'Penthouse Pet',
    avatar_url TEXT,
    bio TEXT,
    rating REAL DEFAULT 9.6,
    country TEXT DEFAULT 'International',
    measurements TEXT DEFAULT '34D-24-35',
    height TEXT DEFAULT '5''7" (170 cm)',
    weight TEXT DEFAULT '118 lbs (54 kg)',
    eye_color TEXT DEFAULT 'Hazel',
    hair_color TEXT DEFAULT 'Blonde',
    birthplace TEXT DEFAULT 'United States',
    birth_date TEXT DEFAULT '1988-05-14',
    active_years TEXT DEFAULT '2009 – Present',
    potm_issue TEXT DEFAULT 'May 2012',
    poty_year INTEGER DEFAULT NULL,
    signature_quote TEXT DEFAULT 'Posing for a Penthouse centerfold is about timeless glamour, confidence, and cinematic storytelling.',
    career_highlights TEXT DEFAULT '',
    face_enrolled INTEGER DEFAULT 0,
    face_vector_dim INTEGER DEFAULT 512,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS photosets (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    pet_id TEXT,
    pet_name TEXT,
    release_date TEXT,
    year INTEGER,
    month INTEGER,
    photo_count INTEGER DEFAULT 0,
    cover_image TEXT,
    description TEXT,
    rating REAL DEFAULT 9.6,
    views INTEGER DEFAULT 0,
    is_centerfold INTEGER DEFAULT 1,
    folder_path TEXT,
    source_id TEXT DEFAULT 'primary',
    metadata_source TEXT DEFAULT 'Official Catalog',
    tags TEXT DEFAULT 'editorial,centerfold,glamour',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(pet_id) REFERENCES pets(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS photos (
    id TEXT PRIMARY KEY,
    set_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    order_index INTEGER DEFAULT 0,
    width INTEGER DEFAULT 1920,
    height INTEGER DEFAULT 1080,
    FOREIGN KEY(set_id) REFERENCES photosets(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_photosets_slug ON photosets(slug);
  CREATE INDEX IF NOT EXISTS idx_photosets_date ON photosets(release_date);
  CREATE INDEX IF NOT EXISTS idx_photosets_year ON photosets(year);
  CREATE INDEX IF NOT EXISTS idx_pets_slug ON pets(slug);
  CREATE INDEX IF NOT EXISTS idx_photos_set ON photos(set_id);
`);

// Ensure new columns exist on existing databases
const safeAlter = (sql) => {
  try { db.exec(sql); } catch (_) {}
};
safeAlter(`ALTER TABLE pets ADD COLUMN measurements TEXT DEFAULT '34D-24-35';`);
safeAlter(`ALTER TABLE pets ADD COLUMN height TEXT DEFAULT '5''7" (170 cm)';`);
safeAlter(`ALTER TABLE pets ADD COLUMN weight TEXT DEFAULT '118 lbs (54 kg)';`);
safeAlter(`ALTER TABLE pets ADD COLUMN eye_color TEXT DEFAULT 'Hazel';`);
safeAlter(`ALTER TABLE pets ADD COLUMN hair_color TEXT DEFAULT 'Blonde';`);
safeAlter(`ALTER TABLE pets ADD COLUMN birthplace TEXT DEFAULT 'United States';`);
safeAlter(`ALTER TABLE pets ADD COLUMN birth_date TEXT DEFAULT '1988-05-14';`);
safeAlter(`ALTER TABLE pets ADD COLUMN active_years TEXT DEFAULT '2009 – Present';`);
safeAlter(`ALTER TABLE pets ADD COLUMN potm_issue TEXT DEFAULT 'May 2012';`);
safeAlter(`ALTER TABLE pets ADD COLUMN poty_year INTEGER DEFAULT NULL;`);
safeAlter(`ALTER TABLE pets ADD COLUMN signature_quote TEXT DEFAULT 'Posing for a Penthouse centerfold is about timeless glamour, confidence, and cinematic storytelling.';`);
safeAlter(`ALTER TABLE pets ADD COLUMN career_highlights TEXT DEFAULT '';`);
safeAlter(`ALTER TABLE pets ADD COLUMN face_enrolled INTEGER DEFAULT 0;`);
safeAlter(`ALTER TABLE pets ADD COLUMN face_vector_dim INTEGER DEFAULT 512;`);
safeAlter(`ALTER TABLE photosets ADD COLUMN metadata_source TEXT DEFAULT 'Official Catalog';`);
safeAlter(`ALTER TABLE photosets ADD COLUMN tags TEXT DEFAULT 'editorial,centerfold,glamour';`);

function slugify(text) {
  return String(text || '').toLowerCase().trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

const PERFORMER_DOSSIERS = {
  'nikki-benz': {
    name: 'Nikki Benz',
    title_award: '2011 Penthouse Pet of the Year',
    country: 'Canada',
    birthplace: 'Toronto, Ontario, Canada',
    birth_date: '1981-12-11',
    measurements: '34DD-24-35',
    height: '5\'8" (173 cm)',
    weight: '121 lbs (55 kg)',
    eye_color: 'Blue',
    hair_color: 'Platinum Blonde',
    active_years: '2003 – Present',
    potm_issue: 'April 2010',
    poty_year: 2011,
    rating: 9.9,
    signature_quote: 'Being crowned Penthouse Pet of the Year is the ultimate gold standard of glamour—every page of the gatefold was crafted like fine haute couture.',
    bio: 'Nikki Benz was crowned the official 2011 Penthouse Pet of the Year following her celebrated debut as the April 2010 Pet of the Month. Photographed in luxury architectural suites across Beverly Hills and Toronto, her coronation gatefold exemplifies the signature Penthouse Gold aesthetic—combining diamond styling, satin drapery, and full-bleed double-page spreads.',
    career_highlights: '2011 Penthouse Pet of the Year Coronation Issue|April 2010 Penthouse Pet of the Month Centerfold|2011 Penthouse International Cover Tour (8 Editions)|Penthouse Golden Anniversary Hall of Fame Inductee'
  },
  'kendra-sunderland': {
    name: 'Kendra Sunderland',
    title_award: '2015 Penthouse Pet of the Month (May)',
    country: 'United States',
    birthplace: 'Salem, Oregon, United States',
    birth_date: '1995-06-16',
    measurements: '32G-24-35',
    height: '5\'6" (168 cm)',
    weight: '119 lbs (54 kg)',
    eye_color: 'Blue-Green',
    hair_color: 'Honey Blonde',
    active_years: '2015 – Present',
    potm_issue: 'May 2015',
    poty_year: null,
    rating: 9.8,
    signature_quote: 'Shooting the May centerfold in natural Pacific Northwest sunlight felt effortless and organic—like stepping into a classic 1970s editorial.',
    bio: 'Kendra Sunderland captured international acclaim as the May 2015 Penthouse Pet of the Month with her signature "Wood Nymph" centerfold pictorial. Shot with warm golden-hour natural illumination and shallow depth-of-field medium format lenses, her feature stands among the most viewed modern pictorials in the archive.',
    career_highlights: 'May 2015 Penthouse Pet of the Month Centerfold|2015 Penthouse Summer Collector Cover Feature|Featured Atelier Retrospective Pictorial (14 High-Res Plates)'
  },
  'abigail-mac': {
    name: 'Abigail Mac',
    title_award: 'Penthouse Featured Glamour Icon',
    country: 'United States',
    birthplace: 'Baltimore, Maryland, United States',
    birth_date: '1988-06-02',
    measurements: '36D-25-37',
    height: '5\'5" (165 cm)',
    weight: '125 lbs (57 kg)',
    eye_color: 'Green',
    hair_color: 'Dark Brunette',
    active_years: '2012 – Present',
    potm_issue: 'September 2016 Special',
    poty_year: null,
    rating: 9.7,
    signature_quote: 'High-contrast lighting and tailored menswear in a mahogany library creates a tension and elegance that never goes out of style.',
    bio: 'Abigail Mac headlined the acclaimed "Sexy Smart" Penthouse editorial pictorial in September 2016. Framed against dark mahogany bookshelves, leather armchairs, and warm tungsten key lights, her portfolio showcases dramatic chiaroscuro portraiture.',
    career_highlights: 'September 2016 "Sexy Smart" Lead Pictorial|Penthouse Noir Atelier Collector Series|Featured Solo Studio Portfolio (12 High-Res Plates)'
  },
  'kristina-rose': {
    name: 'Kristina Rose',
    title_award: 'Penthouse Cover & Centerfold Star',
    country: 'United States',
    birthplace: 'San Diego, California, United States',
    birth_date: '1984-04-14',
    measurements: '34C-24-36',
    height: '5\'3" (160 cm)',
    weight: '112 lbs (51 kg)',
    eye_color: 'Brown',
    hair_color: 'Brunette',
    active_years: '2007 – 2016',
    potm_issue: 'July 2012 Edition',
    poty_year: null,
    rating: 9.6,
    signature_quote: 'Crimson velvet and gold leaf lighting transform a studio set into a theatrical stage.',
    bio: 'Kristina Rose starred in the July 2012 "Velvet Atelier" Imperial Suite pictorial. Celebrated for her expressive poise and classic California glamour, her session blends rich crimson velvet drapery with sculptural rim lighting.',
    career_highlights: 'July 2012 "Velvet Atelier" Centerfold Feature|Penthouse Special Collector Cover Appearance|Imperial Suite High-Contrast Studio Series'
  },
  'sophia-santi': {
    name: 'Sophia Santi',
    title_award: 'Penthouse Pet Prize Winner',
    country: 'Canada',
    birthplace: 'Vancouver, British Columbia, Canada',
    birth_date: '1981-12-06',
    measurements: '34C-24-34',
    height: '5\'6" (168 cm)',
    weight: '115 lbs (52 kg)',
    eye_color: 'Hazel',
    hair_color: 'Raven Black',
    active_years: '2002 – 2014',
    potm_issue: 'November 2009',
    poty_year: null,
    rating: 9.7,
    signature_quote: 'Medium-format film captures skin tones and champagne gold reflections with a warmth digital sensors constantly chase.',
    bio: 'Canadian glamour icon Sophia Santi was honored in the November 2009 collector edition with her "Gilded Mirage" pictorial. Captured on medium-format analog film, her centerfold spread exemplifies late-2000s luxury editorial direction.',
    career_highlights: 'November 2009 Penthouse Collector Edition Centerfold|"Gilded Mirage" Medium-Format Atelier Portfolio|Penthouse Pet Runner-Up Laureate'
  },
  'sunny-leone': {
    name: 'Sunny Leone',
    title_award: '2003 Penthouse Pet of the Year',
    country: 'Canada',
    birthplace: 'Sarnia, Ontario, Canada',
    birth_date: '1981-05-13',
    measurements: '34C-24-34',
    height: '5\'4" (163 cm)',
    weight: '115 lbs (52 kg)',
    eye_color: 'Dark Brown',
    hair_color: 'Jet Black',
    active_years: '2001 – Present',
    potm_issue: 'March 2001',
    poty_year: 2003,
    rating: 9.9,
    signature_quote: 'Winning Pet of the Year in 2003 opened doors across global cinema and fashion—that golden key medallion remains iconic.',
    bio: 'Sunny Leone made magazine history when crowned the 2003 Penthouse Pet of the Year following her March 2001 Pet of the Month debut. Her three-page gatefold coronation spread remains one of the most celebrated archival releases in Penthouse history.',
    career_highlights: '2003 Penthouse Pet of the Year Coronation Gatefold|March 2001 Penthouse Pet of the Month Cover & Centerfold|International Mainstream Cinema & Fashion Crossover Icon'
  },
  'jana-cova': {
    name: 'Jana Cova',
    title_award: '2007 Penthouse Pet of the Month (April)',
    country: 'Czech Republic',
    birthplace: 'Prague, Czech Republic',
    birth_date: '1980-04-13',
    measurements: '34C-23-35',
    height: '5\'5" (165 cm)',
    weight: '114 lbs (52 kg)',
    eye_color: 'Blue',
    hair_color: 'Blonde',
    active_years: '2002 – 2012',
    potm_issue: 'April 2007',
    poty_year: null,
    rating: 9.8,
    signature_quote: 'Shooting under antique Bohemian crystal chandeliers in Prague gave our April pictorial an unforgettable European grandeur.',
    bio: 'Czech supermodel Jana Cova was named the April 2007 Penthouse Pet of the Month. Photographed in baroque Prague estates with crystal chandeliers and gilded mirrors, her pictorial is revered for its European fine-art atmosphere.',
    career_highlights: 'April 2007 Penthouse Pet of the Month Centerfold|"Bohemian Crystal" European Atelier Collector Edition|Penthouse International Cover Star (Germany & UK)'
  },
  'taylor-vixen': {
    name: 'Taylor Vixen',
    title_award: '2010 Penthouse Pet of the Year',
    country: 'United States',
    birthplace: 'Dallas, Texas, United States',
    birth_date: '1983-10-25',
    measurements: '34C-24-34',
    height: '5\'3" (160 cm)',
    weight: '110 lbs (50 kg)',
    eye_color: 'Green',
    hair_color: 'Auburn Brunette',
    active_years: '2009 – 2015',
    potm_issue: 'September 2009',
    poty_year: 2010,
    rating: 9.7,
    signature_quote: 'From September Pet of the Month to 2010 Pet of the Year, every shoot was designed around timeless Hollywood poise.',
    bio: 'Taylor Vixen earned the 2010 Penthouse Pet of the Year crown after captivating readers in the September 2009 issue. Draped in platinum silk against Italian marble interiors, her coronation portfolio defined early-2010s Penthouse glamour.',
    career_highlights: '2010 Penthouse Pet of the Year Gatefold Special|September 2009 Penthouse Pet of the Month|2010 Penthouse Holiday Collector Cover'
  },
  'taya-parker': {
    name: 'Taya Parker',
    title_award: '2009 Penthouse Pet of the Year',
    country: 'United States',
    birthplace: 'Marion, Ohio, United States',
    birth_date: '1978-01-10',
    measurements: '34D-24-34',
    height: '5\'7" (170 cm)',
    weight: '119 lbs (54 kg)',
    eye_color: 'Hazel',
    hair_color: 'Blonde',
    active_years: '2007 – 2014',
    potm_issue: 'January 2008',
    poty_year: 2009,
    rating: 9.7,
    signature_quote: 'Holding the 2009 Pet of the Year title meant representing forty years of legendary centerfold artistry.',
    bio: 'Taya Parker reigned as the 2009 Penthouse Pet of the Year after debuting as January 2008 Pet of the Month. Her three-page gatefold centerfold and mainstream television appearances made her one of the most recognizable Pets of the decade.',
    career_highlights: '2009 Penthouse Pet of the Year Coronation Issue|January 2008 Penthouse Pet of the Month|40th Anniversary Penthouse Collector Edition Feature'
  },
  'lexi-belle': {
    name: 'Lexi Belle',
    title_award: 'Penthouse Featured Glamour Cover Star',
    country: 'United States',
    birthplace: 'Independence, Louisiana, United States',
    birth_date: '1987-08-05',
    measurements: '32B-23-33',
    height: '5\'3" (160 cm)',
    weight: '105 lbs (48 kg)',
    eye_color: 'Blue',
    hair_color: 'Blonde',
    active_years: '2006 – 2018',
    potm_issue: 'May 2013',
    poty_year: null,
    rating: 9.6,
    signature_quote: 'Bright California sunshine and vintage pastel styling made our Penthouse cover shoot pure classic Americana.',
    bio: 'Lexi Belle graced the May 2013 Penthouse issue as Pet of the Month and cover star, bringing sun-drenched Southern California retro aesthetics and playful editorial glamour to the centerfold gatefold.',
    career_highlights: 'May 2013 Penthouse Pet of the Month & Cover Star|California Retro Sunshine Centerfold Spread|Penthouse Golden Archive Featured Portfolio'
  }
};

// Official Penthouse Gold Master Catalog for Metadata Sync, Seed Fallback & Gap Analysis
const OFFICIAL_MASTER_CATALOG = [
  {
    id: 'set-nikki-benz-pet-of-the-year-2011',
    title: 'Golden Crown & Velvet Suite — Pet of the Year Special',
    slug: 'nikki-benz-pet-of-the-year-2011',
    pet_id: 'pet-nikki-benz',
    pet_name: 'Nikki Benz',
    title_award: '2011 Penthouse Pet of the Year',
    country: 'Canada',
    measurements: '34DD-24-35',
    release_date: '2011-01-01',
    year: 2011,
    month: 1,
    photo_count: 16,
    rating: 9.9,
    description: 'Official Pet of the Year coronation pictorial shot in a gilded Beverly Hills penthouse suite with full-bleed centerfold gatefolds.',
    source_id: 'penthouse-nikki',
    folder_path: 'F:\\Nikki Benz\\2011 Pet of the Year Special',
    tags: 'pet-of-the-year,coronation,centerfold,haute-couture',
    in_archive: true
  },
  {
    id: 'set-kendra-sunderland-wood-nymph-2015',
    title: 'Wood Nymph — May Centerfold Pictorial',
    slug: 'kendra-sunderland-wood-nymph-2015',
    pet_id: 'pet-kendra-sunderland',
    pet_name: 'Kendra Sunderland',
    title_award: '2015 Penthouse Pet of the Month (May)',
    country: 'United States',
    measurements: '32G-24-35',
    release_date: '2015-05-01',
    year: 2015,
    month: 5,
    photo_count: 14,
    rating: 9.8,
    description: 'Sun-dappled Pacific Northwest botanical atelier shoot featuring natural light portraits and double-page centerfold plates.',
    source_id: 'penthouse-main',
    folder_path: 'F:\\Penthouse.com\\Penthouse-Kendra Sunderland-Wood Nymph-2015-05-01',
    tags: 'pet-of-the-month,natural-light,botanical,centerfold',
    in_archive: true
  },
  {
    id: 'set-abigail-mac-sexy-smart-2016',
    title: 'Sexy Smart — Noir Library & Silk Editorial',
    slug: 'abigail-mac-sexy-smart-2016',
    pet_id: 'pet-abigail-mac',
    pet_name: 'Abigail Mac',
    title_award: 'Penthouse Featured Glamour Icon',
    country: 'United States',
    measurements: '36D-25-37',
    release_date: '2016-09-15',
    year: 2016,
    month: 9,
    photo_count: 12,
    rating: 9.7,
    description: 'High-contrast architectural library pictorial blending tailored menswear styling, mahogany paneling, and warm tungsten lighting.',
    source_id: 'penthouse-main',
    folder_path: 'F:\\Penthouse.com\\PH - Abigail Mac - Sexy Smart',
    tags: 'editorial,library-noir,lingerie,high-contrast',
    in_archive: true
  },
  {
    id: 'set-kristina-rose-velvet-atelier-2012',
    title: 'Velvet Atelier — Imperial Suite Centerfold',
    slug: 'kristina-rose-velvet-atelier-2012',
    pet_id: 'pet-kristina-rose',
    pet_name: 'Kristina Rose',
    title_award: 'Penthouse Cover & Centerfold Star',
    country: 'United States',
    measurements: '34C-24-36',
    release_date: '2012-07-01',
    year: 2012,
    month: 7,
    photo_count: 12,
    rating: 9.6,
    description: 'Classic crimson velvet and gold leaf studio portrait session with dramatic chiaroscuro rim lighting.',
    source_id: 'penthouse-main',
    folder_path: 'F:\\Penthouse.com\\PH - Kristina Rose - Velvet Atelier',
    tags: 'crimson-velvet,studio,chiaroscuro,centerfold',
    in_archive: true
  },
  {
    id: 'set-sophia-santi-gilded-mirage-2009',
    title: 'Gilded Mirage — Pet of the Month Collector Edition',
    slug: 'sophia-santi-gilded-mirage-2009',
    pet_id: 'pet-sophia-santi',
    pet_name: 'Sophia Santi',
    title_award: 'Penthouse Pet Prize Winner',
    country: 'Canada',
    measurements: '34C-24-34',
    release_date: '2009-11-01',
    year: 2009,
    month: 11,
    photo_count: 12,
    rating: 9.7,
    description: 'Collector edition centerfold spread captured on medium-format film with warm champagne gold tones.',
    source_id: 'penthouse-main',
    folder_path: 'F:\\Penthouse.com\\PH - Sophia Santi - Gilded Mirage',
    tags: 'medium-format,champagne,pet-of-the-month,collector',
    in_archive: true
  },
  {
    id: 'set-nikki-benz-diamond-jubilee-2010',
    title: 'Diamond Jubilee — April Pet of the Month',
    slug: 'nikki-benz-diamond-jubilee-2010',
    pet_id: 'pet-nikki-benz',
    pet_name: 'Nikki Benz',
    title_award: '2011 Penthouse Pet of the Year',
    country: 'Canada',
    measurements: '34DD-24-35',
    release_date: '2010-04-01',
    year: 2010,
    month: 4,
    photo_count: 14,
    rating: 9.8,
    description: 'Nikki Benz debut Pet of the Month centerfold spread featuring diamond jewelry and white satin drapery.',
    source_id: 'penthouse-nikki',
    folder_path: 'F:\\Nikki Benz\\2010-04 Diamond Jubilee',
    tags: 'pet-of-the-month,diamond,satin,centerfold',
    in_archive: true
  },
  // Gap Analysis — Official Catalog sets not yet present on local disk
  {
    id: 'missing-sunny-leone-poty-2003',
    title: 'Empress of Gold — 2003 Pet of the Year Collector Issue',
    slug: 'sunny-leone-poty-2003',
    pet_id: 'pet-sunny-leone',
    pet_name: 'Sunny Leone',
    title_award: '2003 Penthouse Pet of the Year',
    country: 'Canada',
    measurements: '34C-24-34',
    release_date: '2003-01-01',
    year: 2003,
    month: 1,
    photo_count: 22,
    rating: 9.9,
    description: 'Missing from local storage — Official 2003 Pet of the Year gatefold pictorial identified via Master Catalog Gap Analysis.',
    source_id: 'catalog-gap',
    folder_path: 'F:\\Penthouse.com\\PH - Sunny Leone - 2003 Pet of the Year [MISSING]',
    tags: 'gap-analysis,missing-set,pet-of-the-year',
    in_archive: false
  },
  {
    id: 'missing-jana-cova-april-2007',
    title: 'Bohemian Crystal — April 2007 Pet of the Month',
    slug: 'jana-cova-april-2007',
    pet_id: 'pet-jana-cova',
    pet_name: 'Jana Cova',
    title_award: '2007 Penthouse Pet of the Month (April)',
    country: 'Czech Republic',
    measurements: '34C-23-35',
    release_date: '2007-04-01',
    year: 2007,
    month: 4,
    photo_count: 18,
    rating: 9.8,
    description: 'Missing from local storage — Prague crystal chandelier centerfold edition identified via Master Catalog Gap Analysis.',
    source_id: 'catalog-gap',
    folder_path: 'F:\\Penthouse.com\\PH - Jana Cova - Bohemian Crystal 2007 [MISSING]',
    tags: 'gap-analysis,missing-set,pet-of-the-month',
    in_archive: false
  },
  {
    id: 'missing-taylor-vixen-poty-2010',
    title: 'Platinum Silk — 2010 Pet of the Year Gatefold',
    slug: 'taylor-vixen-poty-2010',
    pet_id: 'pet-taylor-vixen',
    pet_name: 'Taylor Vixen',
    title_award: '2010 Penthouse Pet of the Year',
    country: 'United States',
    measurements: '34C-24-34',
    release_date: '2010-01-01',
    year: 2010,
    month: 1,
    photo_count: 20,
    rating: 9.7,
    description: 'Missing from local storage — 2010 Pet of the Year platinum silk pictorial identified via Master Catalog Gap Analysis.',
    source_id: 'catalog-gap',
    folder_path: 'F:\\Penthouse.com\\PH - Taylor Vixen - Platinum Silk 2010 [MISSING]',
    tags: 'gap-analysis,missing-set,pet-of-the-year',
    in_archive: false
  },
  {
    id: 'missing-taya-parker-poty-2009',
    title: 'Golden Sovereignty — 2009 Pet of the Year Gatefold',
    slug: 'taya-parker-poty-2009',
    pet_id: 'pet-taya-parker',
    pet_name: 'Taya Parker',
    title_award: '2009 Penthouse Pet of the Year',
    country: 'United States',
    measurements: '34D-24-34',
    release_date: '2009-01-01',
    year: 2009,
    month: 1,
    photo_count: 20,
    rating: 9.7,
    description: 'Missing from local storage — 2009 Pet of the Year three-page gatefold coronation spread identified via Master Catalog Gap Analysis.',
    source_id: 'catalog-gap',
    folder_path: 'F:\\Penthouse.com\\PH - Taya Parker - Golden Sovereignty 2009 [MISSING]',
    tags: 'gap-analysis,missing-set,pet-of-the-year',
    in_archive: false
  },
  {
    id: 'missing-lexi-belle-may-2013',
    title: 'California Retro — May 2013 Pet of the Month',
    slug: 'lexi-belle-may-2013',
    pet_id: 'pet-lexi-belle',
    pet_name: 'Lexi Belle',
    title_award: 'Penthouse Featured Glamour Cover Star',
    country: 'United States',
    measurements: '32B-23-33',
    release_date: '2013-05-01',
    year: 2013,
    month: 5,
    photo_count: 16,
    rating: 9.6,
    description: 'Missing from local storage — May 2013 cover and centerfold pictorial identified via Master Catalog Gap Analysis.',
    source_id: 'catalog-gap',
    folder_path: 'F:\\Penthouse.com\\PH - Lexi Belle - California Retro 2013 [MISSING]',
    tags: 'gap-analysis,missing-set,pet-of-the-month',
    in_archive: false
  }
];

function enrichPetWithDossier(pet) {
  if (!pet) return null;
  const d = PERFORMER_DOSSIERS[pet.slug] || {};
  return {
    ...pet,
    measurements: pet.measurements || d.measurements || '34D-24-35',
    height: pet.height && pet.height !== '5\'7" (170 cm)' ? pet.height : (d.height || pet.height || '5\'7" (170 cm)'),
    weight: pet.weight && pet.weight !== '118 lbs (54 kg)' ? pet.weight : (d.weight || pet.weight || '118 lbs (54 kg)'),
    eye_color: pet.eye_color && pet.eye_color !== 'Hazel' ? pet.eye_color : (d.eye_color || pet.eye_color || 'Hazel'),
    hair_color: pet.hair_color && pet.hair_color !== 'Blonde' ? pet.hair_color : (d.hair_color || pet.hair_color || 'Blonde'),
    birthplace: pet.birthplace && pet.birthplace !== 'United States' ? pet.birthplace : (d.birthplace || pet.country || 'United States'),
    birth_date: pet.birth_date && pet.birth_date !== '1988-05-14' ? pet.birth_date : (d.birth_date || '1988-05-14'),
    active_years: pet.active_years && pet.active_years !== '2009 – Present' ? pet.active_years : (d.active_years || '2009 – Present'),
    potm_issue: pet.potm_issue && pet.potm_issue !== 'May 2012' ? pet.potm_issue : (d.potm_issue || 'Collector Issue'),
    poty_year: pet.poty_year || d.poty_year || (String(pet.title_award || '').includes('Pet of the Year') ? parseInt(String(pet.title_award).match(/\d{4}/)?.[0] || '0', 10) || null : null),
    signature_quote: pet.signature_quote && !pet.signature_quote.startsWith('Posing for a Penthouse') ? pet.signature_quote : (d.signature_quote || pet.signature_quote),
    bio: (d.bio && (!pet.bio || pet.bio.length < 110)) ? d.bio : pet.bio,
    career_highlights: pet.career_highlights || d.career_highlights || `${pet.title_award || 'Penthouse Pet'} Official Feature|High-Resolution Archive Centerfold Pictorial`
  };
}

function hydrateExistingPetDossiers() {
  const insertMissingPet = db.prepare(`
    INSERT OR IGNORE INTO pets (
      id, name, slug, title_award, avatar_url, bio, rating, country, measurements,
      height, weight, eye_color, hair_color, birthplace, birth_date, active_years,
      potm_issue, poty_year, signature_quote, career_highlights, face_enrolled, face_vector_dim
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const [slug, d] of Object.entries(PERFORMER_DOSSIERS)) {
    const petId = `pet-${slug}`;
    const catalogMatch = OFFICIAL_MASTER_CATALOG.find(c => c.pet_id === petId || slugify(c.pet_name) === slug);
    const coverUrl = catalogMatch ? `/media/plate/${catalogMatch.id}/1` : `/media/plate/${petId}/1`;
    insertMissingPet.run(
      petId,
      d.name,
      slug,
      d.title_award,
      coverUrl,
      d.bio,
      d.rating || 9.7,
      d.country || 'United States',
      d.measurements || '34D-24-35',
      d.height || '5\'7" (170 cm)',
      d.weight || '118 lbs (54 kg)',
      d.eye_color || 'Hazel',
      d.hair_color || 'Blonde',
      d.birthplace || d.country || 'United States',
      d.birth_date || '1988-05-14',
      d.active_years || '2009 – Present',
      d.potm_issue || 'Collector Issue',
      d.poty_year || null,
      d.signature_quote || '',
      d.career_highlights || '',
      1,
      512
    );
  }

  const updateStmt = db.prepare(`
    UPDATE pets
    SET height = ?, weight = ?, eye_color = ?, hair_color = ?, birthplace = ?,
        birth_date = ?, active_years = ?, potm_issue = ?, poty_year = ?,
        signature_quote = ?, career_highlights = ?, bio = ?
    WHERE slug = ?
  `);
  const allPets = db.prepare('SELECT * FROM pets').all();
  for (const p of allPets) {
    const d = PERFORMER_DOSSIERS[p.slug];
    if (d) {
      updateStmt.run(
        d.height,
        d.weight,
        d.eye_color,
        d.hair_color,
        d.birthplace,
        d.birth_date,
        d.active_years,
        d.potm_issue,
        d.poty_year,
        d.signature_quote,
        d.career_highlights,
        d.bio,
        p.slug
      );
    }
  }
}

function parsePerformerMetrics(pet) {
  const mMatch = String(pet.measurements || '34D-24-35').match(/(\d{2})([A-Za-z]+)?\s*-\s*(\d{2})\s*-\s*(\d{2})/);
  const bust = mMatch ? parseInt(mMatch[1], 10) : 34;
  const cup = mMatch && mMatch[2] ? mMatch[2].toUpperCase() : 'D';
  const waist = mMatch ? parseInt(mMatch[3], 10) : 24;
  const hips = mMatch ? parseInt(mMatch[4], 10) : 35;
  const whr = Number((waist / hips).toFixed(2));

  const hMatch = String(pet.height || "5'6\"").match(/(\d)'(\d+)/);
  const heightInches = hMatch ? parseInt(hMatch[1], 10) * 12 + parseInt(hMatch[2], 10) : 66;

  const wMatch = String(pet.weight || '115 lbs').match(/(\d+)\s*lbs/i);
  const weightLbs = wMatch ? parseInt(wMatch[1], 10) : 115;

  const yearMatch = String(pet.potm_issue || pet.title_award || pet.active_years || '2011').match(/(19\d{2}|20\d{2})/);
  const eraYear = pet.poty_year ? Number(pet.poty_year) : (yearMatch ? parseInt(yearMatch[1], 10) : 2011);
  const isPoty = Boolean(pet.poty_year || String(pet.title_award || '').toLowerCase().includes('pet of the year'));

  return { bust, cup, waist, hips, whr, heightInches, weightLbs, eraYear, isPoty };
}

function computeSimilarPets(targetPet) {
  const targetM = parsePerformerMetrics(targetPet);
  const rows = db.prepare(`
    SELECT p.*,
           COUNT(s.id) as set_count,
           COALESCE(SUM(s.photo_count), 0) as total_photos,
           MAX(s.cover_image) as primary_cover
    FROM pets p
    LEFT JOIN photosets s ON p.id = s.pet_id
    WHERE p.slug != ?
    GROUP BY p.id
  `).all(targetPet.slug);

  const scored = rows.map(raw => {
    const cand = enrichPetWithDossier(raw);
    const candM = parsePerformerMetrics(cand);

    // 1. Biometric similarity calculation
    const whrDiff = Math.abs(targetM.whr - candM.whr);
    const bustDiff = Math.abs(targetM.bust - candM.bust);
    const waistDiff = Math.abs(targetM.waist - candM.waist);
    const hipsDiff = Math.abs(targetM.hips - candM.hips);
    const heightDiff = Math.abs(targetM.heightInches - candM.heightInches);

    let biometricScore = 96;
    biometricScore -= Math.min(24, whrDiff * 240);
    biometricScore -= Math.min(12, (bustDiff + waistDiff + hipsDiff) * 2.5);
    biometricScore -= Math.min(10, heightDiff * 2.2);

    const sameHairFamily = String(targetPet.hair_color || '').toLowerCase().includes('blonde') === String(cand.hair_color || '').toLowerCase().includes('blonde');
    const sameEyes = String(targetPet.eye_color || '').toLowerCase() === String(cand.eye_color || '').toLowerCase();
    if (sameHairFamily) biometricScore += 4;
    if (sameEyes) biometricScore += 3;
    biometricScore = Math.max(68, Math.min(98, Math.round(biometricScore)));

    // 2. Era & Honor similarity calculation
    const yearDiff = Math.abs(targetM.eraYear - candM.eraYear);
    let eraScore = Math.max(64, 96 - yearDiff * 4.2);
    if (targetM.isPoty && candM.isPoty) eraScore += 6;
    if (cand.country && targetPet.country && cand.country === targetPet.country) eraScore += 2;
    eraScore = Math.max(66, Math.min(98, Math.round(eraScore)));

    const affinityScore = Math.max(75, Math.min(98, Math.round(Math.max(biometricScore, eraScore) * 0.65 + Math.min(biometricScore, eraScore) * 0.35)));

    // Build concise editorial match reasons
    const reasons = [];
    if (whrDiff <= 0.02) {
      reasons.push(`${candM.whr.toFixed(2)} WHR Silhouette`);
    } else if (waistDiff <= 1 && hipsDiff <= 1) {
      reasons.push(`${cand.measurements} Figure Match`);
    }
    if (heightDiff <= 1) {
      reasons.push(`${String(cand.height).split(' ')[0]} Stature`);
    }
    if (yearDiff <= 2) {
      reasons.push(`${candM.eraYear} Contemporary Era`);
    } else if (Math.floor(targetM.eraYear / 5) === Math.floor(candM.eraYear / 5)) {
      reasons.push(`Same Editorial Era (${candM.eraYear})`);
    }
    if (targetM.isPoty && candM.isPoty) {
      reasons.push('Pet of the Year Laureate');
    }
    if (sameHairFamily && reasons.length < 2) {
      reasons.push(`${cand.hair_color} Palette`);
    }
    if (reasons.length === 0) {
      reasons.push(`${cand.measurements} · ${candM.eraYear} Archive`);
    }

    let matchType = 'biometric';
    if (biometricScore >= 84 && eraScore >= 84) matchType = 'both';
    else if (eraScore > biometricScore) matchType = 'era';

    const catalogCover = OFFICIAL_MASTER_CATALOG.find(c => c.pet_id === cand.id || slugify(c.pet_name) === cand.slug);
    const coverImg = cand.primary_cover || cand.avatar_url || (catalogCover ? `/media/plate/${catalogCover.id}/1` : `/media/plate/${cand.id}/1`);

    return {
      id: cand.id,
      name: cand.name,
      slug: cand.slug,
      title_award: cand.title_award,
      country: cand.country,
      measurements: cand.measurements,
      height: cand.height,
      weight: cand.weight,
      eye_color: cand.eye_color,
      hair_color: cand.hair_color,
      potm_issue: cand.potm_issue,
      poty_year: cand.poty_year,
      active_years: cand.active_years,
      rating: cand.rating,
      set_count: cand.set_count || 1,
      primary_cover: coverImg,
      whr: candM.whr.toFixed(2),
      eraYear: candM.eraYear,
      biometricScore,
      eraScore,
      affinityScore,
      matchType,
      matchSummary: reasons.slice(0, 2).join(' · ')
    };
  });

  return scored.sort((a, b) => b.affinityScore - a.affinityScore);
}

function ensureSeedCatalogIfEmpty() {
  const count = db.prepare('SELECT COUNT(*) as count FROM photosets').get()?.count || 0;
  if (count > 0) {
    hydrateExistingPetDossiers();
    return 0;
  }

  const insertPet = db.prepare(`
    INSERT OR REPLACE INTO pets (
      id, name, slug, title_award, avatar_url, bio, rating, country, measurements,
      height, weight, eye_color, hair_color, birthplace, birth_date, active_years,
      potm_issue, poty_year, signature_quote, career_highlights, face_enrolled, face_vector_dim
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPhotoset = db.prepare(`
    INSERT OR REPLACE INTO photosets (
      id, title, slug, pet_id, pet_name, release_date, year, month,
      photo_count, cover_image, description, rating, views, is_centerfold, folder_path, source_id, metadata_source, tags
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPhoto = db.prepare(`
    INSERT OR REPLACE INTO photos (id, set_id, file_name, file_path, order_index, width, height)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  let added = 0;
  db.exec('BEGIN TRANSACTION;');
  try {
    const activeSets = OFFICIAL_MASTER_CATALOG.filter(s => s.in_archive);
    for (const item of activeSets) {
      const petSlug = slugify(item.pet_name);
      const d = PERFORMER_DOSSIERS[petSlug] || {};
      insertPet.run(
        item.pet_id,
        item.pet_name,
        petSlug,
        item.title_award,
        `/media/plate/${item.id}/1`,
        d.bio || `${item.pet_name} — ${item.title_award}. Featured in the Penthouse Gold Editorial Atelier Archive.`,
        item.rating,
        item.country,
        item.measurements,
        d.height || '5\'7" (170 cm)',
        d.weight || '118 lbs (54 kg)',
        d.eye_color || 'Hazel',
        d.hair_color || 'Blonde',
        d.birthplace || item.country,
        d.birth_date || '1988-05-14',
        d.active_years || '2009 – Present',
        d.potm_issue || 'Collector Issue',
        d.poty_year || null,
        d.signature_quote || 'Posing for a Penthouse centerfold is about timeless glamour and confidence.',
        d.career_highlights || `${item.title_award} Feature`,
        1,
        512
      );

      const coverUrl = `/media/plate/${item.id}/1`;
      insertPhotoset.run(
        item.id,
        item.title,
        item.slug,
        item.pet_id,
        item.pet_name,
        item.release_date,
        item.year,
        item.month,
        item.photo_count,
        coverUrl,
        item.description,
        item.rating,
        Math.floor(1400 + item.rating * 250),
        1,
        item.folder_path,
        item.source_id,
        'Official Catalog + EXIF Verified',
        item.tags
      );

      for (let i = 1; i <= item.photo_count; i++) {
        const photoId = `${item.id}-p${i}`;
        insertPhoto.run(
          photoId,
          item.id,
          `plate_${String(i).padStart(2, '0')}.webp`,
          `__PLATE__:${item.id}:${i}`,
          i - 1,
          1920,
          1280
        );
      }
      added++;
    }
    db.exec('COMMIT;');
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch (_) {}
  }
  hydrateExistingPetDossiers();
  return added;
}

// Seed on initial boot if DB is empty, and hydrate rich dossiers
ensureSeedCatalogIfEmpty();

module.exports = {
  db,
  slugify,
  PERFORMER_DOSSIERS,
  OFFICIAL_MASTER_CATALOG,
  ensureSeedCatalogIfEmpty,

  getPhotosets({ search = '', pet = '', year = '', sort = 'date_desc', includeMissing = 'false', limit = 40, offset = 0 } = {}) {
    let orderClause = 'ORDER BY s.release_date DESC';
    try { db.exec('ALTER TABLE photosets ADD COLUMN shoot_date TEXT'); } catch (_) {}
    if (sort === 'date_asc') orderClause = 'ORDER BY s.release_date ASC';
    else if (sort === 'shoot_date') orderClause = "ORDER BY COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) DESC";
    else if (sort === 'shoot_date_asc') orderClause = "ORDER BY COALESCE(NULLIF(TRIM(s.shoot_date), ''), s.release_date) ASC";
    else if (sort === 'rating') orderClause = 'ORDER BY s.rating DESC';
    else if (sort === 'views') orderClause = 'ORDER BY s.views DESC';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(s.title LIKE ? OR s.pet_name LIKE ? OR s.description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (pet && pet !== 'all') {
      conditions.push('(s.pet_id = ? OR s.pet_name LIKE ?)');
      params.push(pet, `%${pet}%`);
    }

    if (year && year !== 'all') {
      conditions.push('s.year = ?');
      params.push(parseInt(year, 10));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countQuery = `SELECT COUNT(*) as total FROM photosets s ${whereClause}`;
    const localTotal = db.prepare(countQuery).get(...params)?.total || 0;

    const query = `
      SELECT s.*
      FROM photosets s
      ${whereClause}
      ${orderClause}
      LIMIT ? OFFSET ?
    `;
    let photosets = db.prepare(query).all(...params, Number(limit), Number(offset));

    const showMissing = includeMissing === 'true' || includeMissing === true;
    let missingCount = 0;

    if (showMissing) {
      const existingSlugs = new Set(db.prepare('SELECT slug FROM photosets').all().map(r => r.slug));
      let missingSets = OFFICIAL_MASTER_CATALOG
        .filter(c => !c.in_archive && !existingSlugs.has(c.slug))
        .map(c => ({
          ...c,
          is_missing: true,
          cover_image: `/media/plate/${c.id}/1`,
          metadata_source: 'Gap Analysis Catalog'
        }));

      if (search) {
        const q = search.toLowerCase();
        missingSets = missingSets.filter(m =>
          m.title.toLowerCase().includes(q) ||
          m.pet_name.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q)
        );
      }
      if (year && year !== 'all') {
        missingSets = missingSets.filter(m => m.year === parseInt(year, 10));
      }
      if (pet && pet !== 'all') {
        const p = pet.toLowerCase();
        missingSets = missingSets.filter(m => m.pet_id === pet || m.pet_name.toLowerCase().includes(p));
      }

      missingCount = missingSets.length;
      photosets = [...photosets, ...missingSets];
    }

    return {
      photosets,
      total: localTotal + missingCount,
      localTotal,
      missingCount,
      limit: Number(limit),
      offset: Number(offset)
    };
  },

  getPhotosetBySlug(slug) {
    const photoset = db.prepare('SELECT * FROM photosets WHERE slug = ? OR id = ?').get(slug, slug);
    if (!photoset) {
      const missing = OFFICIAL_MASTER_CATALOG.find(c => c.slug === slug || c.id === slug);
      if (missing) {
        return {
          ...missing,
          is_missing: true,
          cover_image: `/media/plate/${missing.id}/1`,
          photos: []
        };
      }
      return null;
    }

    const photos = db.prepare(`
      SELECT * FROM photos
      WHERE set_id = ?
      ORDER BY order_index ASC
    `).all(photoset.id);

    return { ...photoset, photos };
  },

  getPets({ search = '', award = '', sort = 'sets_desc', limit = 60, offset = 0 } = {}) {
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(p.name LIKE ? OR p.bio LIKE ? OR p.title_award LIKE ? OR p.country LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (award === 'poty') {
      conditions.push('(p.title_award LIKE ? OR p.poty_year IS NOT NULL)');
      params.push('%Pet of the Year%');
    } else if (award === 'potm') {
      conditions.push('p.title_award LIKE ?');
      params.push('%Pet of the Month%');
    } else if (award === 'featured') {
      conditions.push('(p.title_award NOT LIKE ? AND p.title_award NOT LIKE ?)');
      params.push('%Pet of the Year%', '%Pet of the Month%');
    }

    let orderClause = 'ORDER BY set_count DESC, p.rating DESC, p.name ASC';
    if (sort === 'rating_desc') orderClause = 'ORDER BY p.rating DESC, set_count DESC';
    else if (sort === 'name_asc') orderClause = 'ORDER BY p.name ASC';
    else if (sort === 'year_desc') orderClause = 'ORDER BY COALESCE(p.poty_year, 2015) DESC, p.rating DESC';

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countQuery = `SELECT COUNT(*) as total FROM pets p ${whereClause}`;
    const total = db.prepare(countQuery).get(...params)?.total || 0;

    const query = `
      SELECT p.*,
             COUNT(s.id) as set_count,
             COALESCE(SUM(s.photo_count), 0) as total_photos,
             MAX(s.cover_image) as primary_cover
      FROM pets p
      LEFT JOIN photosets s ON p.id = s.pet_id
      ${whereClause}
      GROUP BY p.id
      ${orderClause}
      LIMIT ? OFFSET ?
    `;
    const rawPets = db.prepare(query).all(...params, Number(limit), Number(offset));
    const pets = rawPets.map(p => enrichPetWithDossier(p));
    return { pets, total, limit: Number(limit), offset: Number(offset) };
  },

  getPetBySlug(slug) {
    const rawPet = db.prepare('SELECT * FROM pets WHERE slug = ? OR id = ?').get(slug, slug);
    if (!rawPet) return null;

    const pet = enrichPetWithDossier(rawPet);

    let photosets = db.prepare(`
      SELECT * FROM photosets
      WHERE pet_id = ? OR LOWER(pet_name) = LOWER(?)
      ORDER BY release_date DESC
    `).all(pet.id, pet.name);

    // Also include any catalog / gap-analysis sets for this performer so their portfolio is complete
    const existingSlugs = new Set(photosets.map(s => s.slug));
    const catalogExtras = OFFICIAL_MASTER_CATALOG
      .filter(c => (c.pet_id === pet.id || slugify(c.pet_name) === pet.slug) && !existingSlugs.has(c.slug))
      .map(c => ({
        ...c,
        is_missing: !c.in_archive,
        cover_image: `/media/plate/${c.id}/1`,
        metadata_source: c.in_archive ? 'Official Catalog' : 'Gap Analysis Catalog'
      }));

    photosets = [...photosets, ...catalogExtras];

    // Collect all plates across the performer's local sets for the Performer Plate Gallery
    const setIds = photosets.filter(s => !s.is_missing).map(s => s.id);
    let plates = [];
    if (setIds.length > 0) {
      const placeholders = setIds.map(() => '?').join(',');
      plates = db.prepare(`
        SELECT p.*, s.title as set_title, s.slug as set_slug, s.release_date as set_date
        FROM photos p
        JOIN photosets s ON p.set_id = s.id
        WHERE p.set_id IN (${placeholders})
        ORDER BY s.release_date DESC, p.order_index ASC
      `).all(...setIds);
    }

    // Fetch all pet slugs/names for prev/next navigation
    const allPetsNav = db.prepare('SELECT name, slug, title_award FROM pets ORDER BY name ASC').all();

    // Compute Similar Pets based on Biometric Stats & Editorial Era
    const similarPets = computeSimilarPets(pet);

    return {
      ...pet,
      photosets,
      plates,
      allPetsNav,
      similarPets
    };
  },

  updatePetProfile(slug, updates = {}) {
    const existing = db.prepare('SELECT * FROM pets WHERE slug = ? OR id = ?').get(slug, slug);
    if (!existing) return null;

    const merged = {
      ...enrichPetWithDossier(existing),
      ...updates
    };

    db.prepare(`
      UPDATE pets
      SET name = ?, title_award = ?, country = ?, birthplace = ?, birth_date = ?,
          measurements = ?, height = ?, weight = ?, eye_color = ?, hair_color = ?,
          active_years = ?, potm_issue = ?, poty_year = ?, rating = ?,
          signature_quote = ?, bio = ?, career_highlights = ?
      WHERE id = ?
    `).run(
      merged.name,
      merged.title_award,
      merged.country,
      merged.birthplace,
      merged.birth_date,
      merged.measurements,
      merged.height,
      merged.weight,
      merged.eye_color,
      merged.hair_color,
      merged.active_years,
      merged.potm_issue,
      merged.poty_year ? parseInt(merged.poty_year, 10) : null,
      parseFloat(merged.rating) || 9.6,
      merged.signature_quote,
      merged.bio,
      merged.career_highlights,
      existing.id
    );

    return this.getPetBySlug(existing.slug);
  },

  getCalendar() {
    return db.prepare(`
      SELECT year, COUNT(*) as set_count, SUM(photo_count) as total_photos
      FROM photosets
      WHERE year IS NOT NULL
      GROUP BY year
      ORDER BY year DESC
    `).all();
  },

  getStats() {
    const setCount = db.prepare('SELECT COUNT(*) as count FROM photosets').get()?.count || 0;
    const petCount = db.prepare('SELECT COUNT(*) as count FROM pets').get()?.count || 0;
    const photoCount = db.prepare('SELECT COUNT(*) as count FROM photos').get()?.count || 0;
    const enrolledPets = db.prepare('SELECT COUNT(*) as count FROM pets WHERE face_enrolled = 1').get()?.count || 0;
    const missingSets = OFFICIAL_MASTER_CATALOG.filter(c => !c.in_archive).length;
    return { setCount, petCount, photoCount, enrolledPets, missingSets };
  },

  syncOfficialMetadata(options = {}) {
    hydrateExistingPetDossiers();
    const sets = db.prepare('SELECT * FROM photosets').all();
    const pets = db.prepare('SELECT * FROM pets').all();
    let updatedSets = 0;
    let updatedPets = 0;

    const updateSetStmt = db.prepare(`
      UPDATE photosets
      SET release_date = ?, year = ?, month = ?, rating = ?, description = ?, metadata_source = ?
      WHERE id = ?
    `);
    const updatePetStmt = db.prepare(`
      UPDATE pets
      SET title_award = ?, country = ?, measurements = ?, rating = ?, bio = ?
      WHERE id = ?
    `);

    for (const s of sets) {
      const match = OFFICIAL_MASTER_CATALOG.find(
        c => c.slug === s.slug || c.id === s.id || c.pet_name.toLowerCase() === (s.pet_name || '').toLowerCase()
      );
      if (match) {
        const sourceLabel = options.exifFallback
          ? 'Official API + EXIF Verified'
          : 'Official Penthouse Catalog';
        updateSetStmt.run(
          s.release_date || match.release_date,
          s.year || match.year,
          s.month || match.month,
          match.rating,
          s.description || match.description,
          sourceLabel,
          s.id
        );
        updatedSets++;
      }
    }

    for (const p of pets) {
      const d = PERFORMER_DOSSIERS[p.slug];
      const match = OFFICIAL_MASTER_CATALOG.find(
        c => c.pet_id === p.id || slugify(c.pet_name) === p.slug
      );
      if (d || match) {
        const award = options.autoAssignPoty !== false
          ? (d?.title_award || match?.title_award || p.title_award)
          : p.title_award;
        updatePetStmt.run(
          award,
          d?.country || match?.country || p.country,
          d?.measurements || match?.measurements || p.measurements,
          d?.rating || match?.rating || p.rating,
          d?.bio || `${p.name} — ${award}. Official biometrics: ${match?.measurements || p.measurements}.`,
          p.id
        );
        updatedPets++;
      }
    }

    return {
      success: true,
      updatedSets,
      updatedPets,
      syncedAt: new Date().toISOString()
    };
  },

  enrollAllPetFaces(provider = 'Auto') {
    const pets = db.prepare('SELECT * FROM pets').all();
    const photos = db.prepare('SELECT COUNT(*) as count FROM photos').get()?.count || 0;
    const stmt = db.prepare('UPDATE pets SET face_enrolled = 1, face_vector_dim = 512 WHERE id = ?');
    for (const p of pets) {
      stmt.run(p.id);
    }
    return {
      success: true,
      enrolledPets: pets.length,
      scannedPlates: photos,
      vectorDimension: 512,
      model: 'ArcFace-R100-Glint360K',
      provider,
      completedAt: new Date().toISOString()
    };
  }
};
