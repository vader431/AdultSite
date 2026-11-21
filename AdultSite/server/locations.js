/**
 * Studio Shoot Location Master Geocoding & Geographic Intelligence Engine
 * Maps 120+ InTheCrack global filming expedition destinations, cities, and territories
 * to precise coordinates [latitude, longitude], country codes, flags, and region IDs.
 */

const fs = require('node:fs');
const path = require('node:path');

const CACHE_CATALOG_FILE = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'metadata', 'collections.json');

const CANONICAL_LOCATIONS = [
  {
    id: 'prague',
    name: 'Prague, Czech Republic',
    city: 'Prague',
    country: 'Czech Republic',
    countryCode: 'CZ',
    flag: '🇨🇿',
    lat: 50.0755,
    lng: 14.4378,
    regionId: 3,
    regionName: 'Czech Republic',
    aliases: ['Prague, Czech Republic', 'Prague, Czech Rep.', 'Prague, Czechia', 'Prague, Czech Repulblic', 'Prague']
  },
  {
    id: 'brno',
    name: 'Brno, Czech Republic',
    city: 'Brno',
    country: 'Czech Republic',
    countryCode: 'CZ',
    flag: '🇨🇿',
    lat: 49.1951,
    lng: 16.6068,
    regionId: 3,
    regionName: 'Czech Republic',
    aliases: ['Brno, Czech Republic', 'Brno']
  },
  {
    id: 'luka-nad-jihlavou',
    name: 'Luka Nad Jihlavou, Czech Republic',
    city: 'Luka nad Jihlavou',
    country: 'Czech Republic',
    countryCode: 'CZ',
    flag: '🇨🇿',
    lat: 49.3739,
    lng: 15.7031,
    regionId: 3,
    regionName: 'Czech Republic',
    aliases: ['Luka Nad Jihlavou, Czech Republic', 'Luka Nad Jihlavou']
  },
  {
    id: 'budapest',
    name: 'Budapest, Hungary',
    city: 'Budapest',
    country: 'Hungary',
    countryCode: 'HU',
    flag: '🇭🇺',
    lat: 47.4979,
    lng: 19.0402,
    regionId: 5,
    regionName: 'Hungary',
    aliases: ['Budapest, Hungary', 'Budapest']
  },
  {
    id: 'los-angeles',
    name: 'Los Angeles, California',
    city: 'Los Angeles',
    country: 'United States',
    countryCode: 'US',
    flag: '🇺🇸',
    lat: 34.0522,
    lng: -118.2437,
    regionId: 1,
    regionName: 'Los Angeles',
    aliases: ['Los Angeles', 'LA', 'Los Angeles, California', 'Los Angeles, CA']
  },
  {
    id: 'malibu',
    name: 'Malibu, California',
    city: 'Malibu',
    country: 'United States',
    countryCode: 'US',
    flag: '🇺🇸',
    lat: 34.0259,
    lng: -118.7798,
    regionId: 1,
    regionName: 'Los Angeles',
    aliases: ['Malibu', 'Malibu, California']
  },
  {
    id: 'palm-springs',
    name: 'Palm Springs, California',
    city: 'Palm Springs',
    country: 'United States',
    countryCode: 'US',
    flag: '🇺🇸',
    lat: 33.8303,
    lng: -116.5453,
    regionId: 31,
    regionName: 'Palm Springs, California',
    aliases: ['Palm Springs, California', 'Palm Springs. California', 'Palm Springs']
  },
  {
    id: 'la-quinta',
    name: 'La Quinta, California',
    city: 'La Quinta',
    country: 'United States',
    countryCode: 'US',
    flag: '🇺🇸',
    lat: 33.6634,
    lng: -116.3100,
    regionId: 31,
    regionName: 'Palm Springs, California',
    aliases: ['La Quinta, California', 'La Quinta']
  },
  {
    id: 'rancho-mirage',
    name: 'Rancho Mirage, California',
    city: 'Rancho Mirage',
    country: 'United States',
    countryCode: 'US',
    flag: '🇺🇸',
    lat: 33.7722,
    lng: -116.4128,
    regionId: 31,
    regionName: 'Palm Springs, California',
    aliases: ['Rancho Mirage, California', 'Rancho Mirage']
  },
  {
    id: 'las-vegas',
    name: 'Las Vegas, Nevada',
    city: 'Las Vegas',
    country: 'United States',
    countryCode: 'US',
    flag: '🇺🇸',
    lat: 36.1699,
    lng: -115.1398,
    regionId: 15,
    regionName: 'Las Vegas',
    aliases: ['Las Vegas, Nevada', 'Las Vegas', 'Vegas']
  },
  {
    id: 'miami',
    name: 'Miami, Florida',
    city: 'Miami',
    country: 'United States',
    countryCode: 'US',
    flag: '🇺🇸',
    lat: 25.7617,
    lng: -80.1918,
    regionId: 10,
    regionName: 'Miami, Florida',
    aliases: ['Miami, Florida', 'Miami']
  },
  {
    id: 'puerto-vallarta',
    name: 'Puerto Vallarta, Mexico',
    city: 'Puerto Vallarta',
    country: 'Mexico',
    countryCode: 'MX',
    flag: '🇲🇽',
    lat: 20.6534,
    lng: -105.2253,
    regionId: 29,
    regionName: 'Puerto Vallarta, Mexico',
    aliases: ['Puerto Vallarta, Mexico', 'Puerto Vallarta', 'Puerto Vallerta, Mexico']
  },
  {
    id: 'tulum',
    name: 'Tulum, Mexico',
    city: 'Tulum',
    country: 'Mexico',
    countryCode: 'MX',
    flag: '🇲🇽',
    lat: 20.2114,
    lng: -87.4654,
    regionId: 26,
    regionName: 'Mayan Riviera, Mexico',
    aliases: ['Tulum, Mexico', 'Tulum']
  },
  {
    id: 'cozumel',
    name: 'Cozumel, Mexico',
    city: 'Cozumel',
    country: 'Mexico',
    countryCode: 'MX',
    flag: '🇲🇽',
    lat: 20.4230,
    lng: -86.9223,
    regionId: 26,
    regionName: 'Mayan Riviera, Mexico',
    aliases: ['Cozumel, Mexico', 'Cozumel']
  },
  {
    id: 'zihuatanejo',
    name: 'Zihuatanejo, Mexico',
    city: 'Zihuatanejo',
    country: 'Mexico',
    countryCode: 'MX',
    flag: '🇲🇽',
    lat: 17.6432,
    lng: -101.5519,
    regionId: 29,
    regionName: 'Mexico',
    aliases: ['Zihuatanejo, Mexico', 'Zihuatanejo. Maxico', 'Zihuatanejo']
  },
  {
    id: 'saint-martin',
    name: 'Saint Martin / Sint Maarten',
    city: 'Saint Martin',
    country: 'Saint Martin',
    countryCode: 'MF',
    flag: '🏝️',
    lat: 18.0708,
    lng: -63.0501,
    regionId: 2,
    regionName: 'Caribbean',
    aliases: ['St Martin', 'Sint Maarten', 'Saint Martin', 'St. Martin', 'St Maarten']
  },
  {
    id: 'st-thomas',
    name: 'St Thomas, US Virgin Islands',
    city: 'St Thomas',
    country: 'US Virgin Islands',
    countryCode: 'VI',
    flag: '🇻🇮',
    lat: 18.3381,
    lng: -64.8941,
    regionId: 2,
    regionName: 'Caribbean',
    aliases: ['St Thomas, Virgin Islands', 'St Thomas, US Virgin Islands', 'St. Thomas, Virgin Islands', 'Hans Lollik, US Virgin Islands', 'St Thomas']
  },
  {
    id: 'st-john',
    name: 'St John, US Virgin Islands',
    city: 'St John',
    country: 'US Virgin Islands',
    countryCode: 'VI',
    flag: '🇻🇮',
    lat: 18.3368,
    lng: -64.7281,
    regionId: 2,
    regionName: 'Caribbean',
    aliases: ['St John, Virgin Islands', 'St John, US Virgin Islands', 'St John. US Virgin Islands', 'St. John, US Virgin Islands', 'St John']
  },
  {
    id: 'bvi',
    name: 'British Virgin Islands',
    city: 'Tortola',
    country: 'British Virgin Islands',
    countryCode: 'VG',
    flag: '🇻🇬',
    lat: 18.4452,
    lng: -64.6980,
    regionId: 2,
    regionName: 'Caribbean',
    aliases: ['Jost Van Dyke, British Virgin Islands', 'Guana Island, British Virgin Islands', 'Great Camanoe, British Virgin Islands', 'Fallen Jerusalem, British Virgin Islands']
  },
  {
    id: 'turks-caicos',
    name: 'Turks & Caicos',
    city: 'Providenciales',
    country: 'Turks & Caicos',
    countryCode: 'TC',
    flag: '🇹🇨',
    lat: 21.6940,
    lng: -71.7979,
    regionId: 2,
    regionName: 'Caribbean',
    aliases: ['Turks & Caicos', 'Turks and Caicos']
  },
  {
    id: 'culebrita',
    name: 'Culebrita, Puerto Rico',
    city: 'Culebrita',
    country: 'Puerto Rico',
    countryCode: 'PR',
    flag: '🇵🇷',
    lat: 18.3142,
    lng: -65.2319,
    regionId: 2,
    regionName: 'Caribbean',
    aliases: ['Culebrita, Puerto Rico', 'Culebrita']
  },
  {
    id: 'eleuthera',
    name: 'Eleuthera, Bahamas',
    city: 'Eleuthera',
    country: 'Bahamas',
    countryCode: 'BS',
    flag: '🇧🇸',
    lat: 25.0805,
    lng: -76.1362,
    regionId: 2,
    regionName: 'Caribbean',
    aliases: ['Eleuthera, Bahamas', 'Eleuthera']
  },
  {
    id: 'montego-bay',
    name: 'Montego Bay, Jamaica',
    city: 'Montego Bay',
    country: 'Jamaica',
    countryCode: 'JM',
    flag: '🇯🇲',
    lat: 18.4762,
    lng: -77.8939,
    regionId: 34,
    regionName: 'Jamaica',
    aliases: ['Montego Bay, Jamaica', 'Montego Bay']
  },
  {
    id: 'trelawny',
    name: 'Trelawny, Jamaica',
    city: 'Trelawny',
    country: 'Jamaica',
    countryCode: 'JM',
    flag: '🇯🇲',
    lat: 18.3533,
    lng: -77.6083,
    regionId: 34,
    regionName: 'Jamaica',
    aliases: ['Trelawny, Jamaica', 'Trelawny']
  },
  {
    id: 'tuscany',
    name: 'Tuscany, Italy',
    city: 'Florence',
    country: 'Italy',
    countryCode: 'IT',
    flag: '🇮🇹',
    lat: 43.7711,
    lng: 11.2486,
    regionId: 16,
    regionName: 'Italy',
    aliases: ['Tuscany, Italy', 'Tuscany']
  },
  {
    id: 'umbria',
    name: 'Umbria, Italy',
    city: 'Perugia',
    country: 'Italy',
    countryCode: 'IT',
    flag: '🇮🇹',
    lat: 42.9380,
    lng: 12.6216,
    regionId: 16,
    regionName: 'Italy',
    aliases: ['Umbria, Italy', 'Passignano Sul Trasimeno, Italy', 'Umbria']
  },
  {
    id: 'cortona',
    name: 'Cortona, Italy',
    city: 'Cortona',
    country: 'Italy',
    countryCode: 'IT',
    flag: '🇮🇹',
    lat: 43.2755,
    lng: 11.9877,
    regionId: 16,
    regionName: 'Italy',
    aliases: ['Cortona, Italy', 'Cortona']
  },
  {
    id: 'orvieto',
    name: 'Orvieto, Italy',
    city: 'Orvieto',
    country: 'Italy',
    countryCode: 'IT',
    flag: '🇮🇹',
    lat: 42.7183,
    lng: 12.1127,
    regionId: 16,
    regionName: 'Italy',
    aliases: ['Orvieto, Italy', 'Orvieto']
  },
  {
    id: 'san-giovanni-dasso',
    name: "San Giovanni D'Asso, Italy",
    city: "San Giovanni D'Asso",
    country: 'Italy',
    countryCode: 'IT',
    flag: '🇮🇹',
    lat: 43.1539,
    lng: 11.5898,
    regionId: 16,
    regionName: 'Italy',
    aliases: ["San Giovanni D'asso, Italy", "San Giovanni D'Asso"]
  },
  {
    id: 'venturina',
    name: 'Venturina, Italy',
    city: 'Venturina Terme',
    country: 'Italy',
    countryCode: 'IT',
    flag: '🇮🇹',
    lat: 43.0298,
    lng: 10.6015,
    regionId: 16,
    regionName: 'Italy',
    aliases: ['Venturina, Italy', 'Venturina']
  },
  {
    id: 'amalfi',
    name: 'Amalfi Coast / Positano, Italy',
    city: 'Amalfi',
    country: 'Italy',
    countryCode: 'IT',
    flag: '🇮🇹',
    lat: 40.6340,
    lng: 14.6027,
    regionId: 16,
    regionName: 'Italy',
    aliases: ['Amalfi, Italy', 'Positano, Italy', 'Amalfi', 'Positano']
  },
  {
    id: 'puglia',
    name: 'Puglia / Lecce, Italy',
    city: 'Lecce',
    country: 'Italy',
    countryCode: 'IT',
    flag: '🇮🇹',
    lat: 40.3515,
    lng: 18.1750,
    regionId: 16,
    regionName: 'Italy',
    aliases: ['Puglia, Italy', 'Lecce, Italy', 'Puglia', 'Lecce']
  },
  {
    id: 'provence',
    name: 'Provence, France',
    city: 'Aix-en-Provence',
    country: 'France',
    countryCode: 'FR',
    flag: '🇫🇷',
    lat: 43.9352,
    lng: 6.0679,
    regionId: 35,
    regionName: 'France',
    aliases: ['Provence, France', 'Provence, France.', 'Provence']
  },
  {
    id: 'barcelona-catalonia',
    name: 'Barcelona / Catalonia, Spain',
    city: 'Barcelona',
    country: 'Spain',
    countryCode: 'ES',
    flag: '🇪🇸',
    lat: 41.3879,
    lng: 2.1699,
    regionId: 32,
    regionName: 'Spain',
    aliases: ['Catalonia, Spain', 'Barcelona, Spain', 'Castelltercol, Catalonia', 'Barcelona', 'Catalonia']
  },
  {
    id: 'dubrovnik',
    name: 'Dubrovnik, Croatia',
    city: 'Dubrovnik',
    country: 'Croatia',
    countryCode: 'HR',
    flag: '🇭🇷',
    lat: 42.6507,
    lng: 18.0944,
    regionId: 37,
    regionName: 'Croatia',
    aliases: ['Dubrovnik, Croatia', 'Dubrovnik']
  },
  {
    id: 'mykonos',
    name: 'Mykonos, Greece',
    city: 'Mykonos',
    country: 'Greece',
    countryCode: 'GR',
    flag: '🇬🇷',
    lat: 37.4467,
    lng: 25.3289,
    regionId: 24,
    regionName: 'Greece',
    aliases: ['Mykonos, Greece', 'Mykonos']
  },
  {
    id: 'santorini',
    name: 'Santorini, Greece',
    city: 'Santorini',
    country: 'Greece',
    countryCode: 'GR',
    flag: '🇬🇷',
    lat: 36.3932,
    lng: 25.4615,
    regionId: 24,
    regionName: 'Greece',
    aliases: ['Santorini, Greece', 'Santorini']
  },
  {
    id: 'zakynthos',
    name: 'Zakynthos, Greece',
    city: 'Zakynthos',
    country: 'Greece',
    countryCode: 'GR',
    flag: '🇬🇷',
    lat: 37.7870,
    lng: 20.8999,
    regionId: 24,
    regionName: 'Greece',
    aliases: ['Zakynthos, Greece', 'Zakynthos']
  },
  {
    id: 'dominical',
    name: 'Dominical, Costa Rica',
    city: 'Dominical',
    country: 'Costa Rica',
    countryCode: 'CR',
    flag: '🇨🇷',
    lat: 9.2536,
    lng: -83.8631,
    regionId: 27,
    regionName: 'Costa Rica',
    aliases: ['Dominical, Costa Rica', 'Domincal, Costa Rica', 'Dominical']
  },
  {
    id: 'malpais',
    name: 'Malpais, Costa Rica',
    city: 'Malpais',
    country: 'Costa Rica',
    countryCode: 'CR',
    flag: '🇨🇷',
    lat: 9.5986,
    lng: -85.1432,
    regionId: 27,
    regionName: 'Costa Rica',
    aliases: ['Malpais, Costa Rica', 'Malpais']
  },
  {
    id: 'quepos',
    name: 'Quepos / Manuel Antonio, Costa Rica',
    city: 'Quepos',
    country: 'Costa Rica',
    countryCode: 'CR',
    flag: '🇨🇷',
    lat: 9.4319,
    lng: -84.1619,
    regionId: 27,
    regionName: 'Costa Rica',
    aliases: ['Quepos, Costa Rica', 'Quepos']
  },
  {
    id: 'tamarindo',
    name: 'Tamarindo / Herradura, Costa Rica',
    city: 'Tamarindo',
    country: 'Costa Rica',
    countryCode: 'CR',
    flag: '🇨🇷',
    lat: 10.2993,
    lng: -85.8400,
    regionId: 27,
    regionName: 'Costa Rica',
    aliases: ['Tamarindo, Costa Rica', 'Herradura, Costa Rica', 'Tamarindo']
  },
  {
    id: 'medellin',
    name: 'Medellin, Colombia',
    city: 'Medellin',
    country: 'Colombia',
    countryCode: 'CO',
    flag: '🇨🇴',
    lat: 6.2442,
    lng: -75.5812,
    regionId: 36,
    regionName: 'Colombia',
    aliases: ['Medellin, Colombia', 'Medellin']
  },
  {
    id: 'calgary',
    name: 'Calgary & Banff, Canada',
    city: 'Calgary',
    country: 'Canada',
    countryCode: 'CA',
    flag: '🇨🇦',
    lat: 51.0447,
    lng: -114.0719,
    regionId: 4,
    regionName: 'Calgary, Canada',
    aliases: ['Calgary, Canada', 'Calgary', 'Banff, Canada', 'Banff National Park, Canada', 'Edmonton, Canada']
  },
  {
    id: 'montreal',
    name: 'Montreal, Canada',
    city: 'Montreal',
    country: 'Canada',
    countryCode: 'CA',
    flag: '🇨🇦',
    lat: 45.5017,
    lng: -73.5673,
    regionId: 8,
    regionName: 'Montreal, Canada',
    aliases: ['Montreal, Canada', 'Montreal']
  },
  {
    id: 'vancouver-nanaimo',
    name: 'Vancouver Island & BC, Canada',
    city: 'Vancouver',
    country: 'Canada',
    countryCode: 'CA',
    flag: '🇨🇦',
    lat: 49.2827,
    lng: -123.1207,
    regionId: 30,
    regionName: 'Vancouver, Canada',
    aliases: ['Vancouver, Canada', 'Nanaimo, Canada', 'Nanaimo, BC, Canada', 'Nanaimo, BC. Canada', 'Nanaimo, BC Canada', 'Kelowna, BC, Canada', 'Kelowna, BC. Canada', 'Ucluelet, BC, Canada', 'Ucluelet, British Columbia, Canada', 'Vancouver']
  },
  {
    id: 'nz-north-island',
    name: 'North Island / Bay of Islands, New Zealand',
    city: 'Auckland',
    country: 'New Zealand',
    countryCode: 'NZ',
    flag: '🇳🇿',
    lat: -36.8485,
    lng: 174.7633,
    regionId: 22,
    regionName: 'New Zealand',
    aliases: ['Auckland, New Zealand', 'Bay of Islands, New Zealand', 'Russell, New Zealand', 'Whangarei, New Zealand', 'Mangonui, New Zealand', 'Karikari Peninsula, New Zealand', 'Kerikeri, New Zealand', 'Great Exhibition Bay, New Zealand', 'Taupo Bay, New Zealand', 'Rotorua, New Zealand', 'Lake Tarawera, New Zealand', 'Matakana, New Zealand', 'Matarangi, New Zealand', 'Great Mercury Island, New Zealand', 'New Zealand']
  },
  {
    id: 'nz-south-island',
    name: 'South Island / Queenstown, New Zealand',
    city: 'Queenstown',
    country: 'New Zealand',
    countryCode: 'NZ',
    flag: '🇳🇿',
    lat: -45.0312,
    lng: 168.6626,
    regionId: 22,
    regionName: 'New Zealand',
    aliases: ['Queenstown, New Zealand', 'Wanaka, New Zealand', 'Picton, New Zealand', 'Punakaiki, New Zealand', 'Macetown, New Zealand', 'Skippers Canyon, New Zealand', 'Fiordland, New Zealand', 'Mount Aspiring National Park, New Zealand', 'Lake Marian, New Zealand', 'Lake Hawea, New Zealand', 'Abel Tasman National Park, New Zealand', 'Kaiteriteri, New Zealand', 'Mahinapua Bay, New Zealand', 'Karamea, New Zealand', 'Kaihoka, New Zealand']
  },
  {
    id: 'palau',
    name: 'Palau, Micronesia',
    city: 'Koror',
    country: 'Palau',
    countryCode: 'PW',
    flag: '🇵🇼',
    lat: 7.5150,
    lng: 134.5825,
    regionId: 25,
    regionName: 'Palau',
    aliases: ['Palau, Micronesia', 'Palau']
  },
  {
    id: 'french-polynesia',
    name: 'Rangiroa, French Polynesia',
    city: 'Rangiroa',
    country: 'French Polynesia',
    countryCode: 'PF',
    flag: '🇵🇫',
    lat: -15.1167,
    lng: -147.6500,
    regionId: 14,
    regionName: 'French Polynesia',
    aliases: ['Rangiroa, French Polynesia', 'French Polynesia']
  },
  {
    id: 'faroe-islands',
    name: 'Faroe Islands',
    city: 'Torshavn',
    country: 'Faroe Islands',
    countryCode: 'FO',
    flag: '🇫🇴',
    lat: 62.0079,
    lng: -6.7900,
    regionId: 33,
    regionName: 'Faroe Islands',
    aliases: ['Faroe Islands']
  },
  {
    id: 'riga-latvia',
    name: 'Riga, Latvia',
    city: 'Riga',
    country: 'Latvia',
    countryCode: 'LV',
    flag: '🇱🇻',
    lat: 56.9496,
    lng: 24.1052,
    regionId: 12,
    regionName: 'Latvia',
    aliases: ['Riga, Latvia', 'Riga']
  }
];

// Fast lookup cache by normalized name or alias
const ALIAS_LOOKUP_MAP = new Map();
for (const loc of CANONICAL_LOCATIONS) {
  ALIAS_LOOKUP_MAP.set(loc.name.toLowerCase().trim(), loc);
  ALIAS_LOOKUP_MAP.set(loc.city.toLowerCase().trim(), loc);
  if (loc.aliases) {
    for (const a of loc.aliases) {
      ALIAS_LOOKUP_MAP.set(a.toLowerCase().trim(), loc);
    }
  }
}

/**
 * Match any raw location string to a canonical location entry
 */
function findLocationForString(rawLocation) {
  if (!rawLocation || typeof rawLocation !== 'string') return null;
  const cleaned = rawLocation.trim().replace(/\.$/, '');
  const lower = cleaned.toLowerCase();

  // 1. Direct exact alias match
  if (ALIAS_LOOKUP_MAP.has(lower)) {
    return ALIAS_LOOKUP_MAP.get(lower);
  }

  // 2. Substring matching against known cities or aliases
  for (const loc of CANONICAL_LOCATIONS) {
    if (lower.includes(loc.city.toLowerCase())) return loc;
    for (const a of loc.aliases) {
      if (lower.includes(a.toLowerCase())) return loc;
    }
  }

  // 3. Fallback: generate a generic location object
  return {
    id: lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name: cleaned,
    city: cleaned.split(',')[0].trim(),
    country: cleaned.split(',')[1] ? cleaned.split(',')[1].trim() : 'Unknown',
    countryCode: 'INT',
    flag: '📍',
    lat: 20.0,
    lng: 0.0,
    regionId: null,
    regionName: 'Other',
    aliases: [cleaned]
  };
}

/**
 * Get all locations with full statistics, vault sets, and catalog counts
 */
function getLocationsWithStats(db) {
  // 1. Query all local vault sets
  const vaultSets = db.db.prepare(`
    SELECT s.id, s.set_number, s.title, s.slug, s.cover_image, s.shoot_location, s.region_id,
           s.release_date, s.type, s.rating, s.user_rating, s.views, s.photo_count, s.video_duration,
           m.name as model_name, m.slug as model_slug
    FROM sets s
    JOIN models m ON s.model_id = m.id
  `).all();

  // 2. Query official InTheCrack collections catalog if cached
  let catalogItems = [];
  try {
    if (fs.existsSync(CACHE_CATALOG_FILE)) {
      catalogItems = JSON.parse(fs.readFileSync(CACHE_CATALOG_FILE, 'utf8'));
    }
  } catch (_) {}

  // 3. Map vault sets to canonical locations
  const locationBuckets = new Map();
  for (const loc of CANONICAL_LOCATIONS) {
    locationBuckets.set(loc.id, {
      ...loc,
      vaultCount: 0,
      catalogCount: 0,
      vaultSets: [],
      performersSet: new Set(),
      yearsSet: new Set()
    });
  }

  // Aggregate vault sets
  for (const set of vaultSets) {
    if (!set.shoot_location) continue;
    const matched = findLocationForString(set.shoot_location);
    if (!matched) continue;

    let bucket = locationBuckets.get(matched.id);
    if (!bucket) {
      bucket = {
        ...matched,
        vaultCount: 0,
        catalogCount: 0,
        vaultSets: [],
        performersSet: new Set(),
        yearsSet: new Set()
      };
      locationBuckets.set(matched.id, bucket);
    }

    bucket.vaultCount++;
    bucket.vaultSets.push(set);
    if (set.model_name) bucket.performersSet.add(set.model_name);
    if (set.release_date) bucket.yearsSet.add(set.release_date.slice(0, 4));
  }

  // Aggregate catalog counts
  for (const item of catalogItems) {
    if (!item.shootLocation) continue;
    const matched = findLocationForString(item.shootLocation);
    if (!matched) continue;

    let bucket = locationBuckets.get(matched.id);
    if (!bucket) {
      bucket = {
        ...matched,
        vaultCount: 0,
        catalogCount: 0,
        vaultSets: [],
        performersSet: new Set(),
        yearsSet: new Set()
      };
      locationBuckets.set(matched.id, bucket);
    }
    bucket.catalogCount++;
  }

  // Transform buckets into final response array
  const results = [];
  for (const bucket of locationBuckets.values()) {
    // Only return locations that have either vault sets or official catalog releases
    if (bucket.vaultCount === 0 && bucket.catalogCount === 0) continue;

    // Sort vault sets by newest first
    bucket.vaultSets.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));

    results.push({
      id: bucket.id,
      name: bucket.name,
      city: bucket.city,
      country: bucket.country,
      countryCode: bucket.countryCode,
      flag: bucket.flag,
      lat: bucket.lat,
      lng: bucket.lng,
      regionId: bucket.regionId,
      regionName: bucket.regionName,
      aliases: bucket.aliases,
      vaultCount: bucket.vaultCount,
      catalogCount: bucket.catalogCount || bucket.vaultCount,
      performers: Array.from(bucket.performersSet),
      years: Array.from(bucket.yearsSet).sort().reverse(),
      sampleSets: bucket.vaultSets.slice(0, 6).map(s => ({
        id: s.id,
        set_number: s.set_number,
        title: s.title,
        slug: s.slug,
        cover_image: s.cover_image,
        release_date: s.release_date,
        type: s.type,
        rating: s.user_rating || s.rating,
        model_name: s.model_name,
        model_slug: s.model_slug
      }))
    });
  }

  // Sort by vault presence first, then total catalog count
  results.sort((a, b) => b.vaultCount - a.vaultCount || b.catalogCount - a.catalogCount);
  return results;
}

module.exports = {
  CANONICAL_LOCATIONS,
  findLocationForString,
  getLocationsWithStats
};

