/**
 * Wikidata Performer Metadata Provider
 * Provides free, unauthenticated fallback for performer birthdates, deathdates, countries, and aliases.
 */

const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');

const CACHE_DIR = path.join(__dirname, '..', '..', 'cache', 'metadata', 'wikidata');
if (!fs.existsSync(CACHE_DIR)) {
  try { fs.mkdirSync(CACHE_DIR, { recursive: true }); } catch (_) {}
}

const COUNTRY_MAP = {
  Q30: 'US', Q142: 'FR', Q183: 'DE', Q159: 'RU', Q213: 'CZ',
  Q218: 'RO', Q28: 'HU', Q36: 'PL', Q145: 'GB', Q16: 'CA',
  Q38: 'IT', Q29: 'ES', Q40: 'AT', Q39: 'CH', Q17: 'JP',
  Q96: 'MX', Q155: 'BR', Q414: 'AR', Q212: 'UA', Q33: 'FI',
  Q34: 'SE', Q20: 'NO', Q55: 'NL', Q31: 'BE', Q408: 'AU',
  Q801: 'IL', Q668: 'IN', Q865: 'TW', Q884: 'KR', Q794: 'IR'
};

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: {
        'User-Agent': 'StudioArchiveLibrary/2.0 (metadata-resolver; contact@studioarchive.local)',
        'Accept': 'application/json'
      },
      timeout: 8000
    }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Failed to parse Wikidata JSON (HTTP ${res.statusCode})`));
        }
      });
    }).on('timeout', () => {
      reject(new Error('Wikidata request timed out'));
    }).on('error', reject);
  });
}

/**
 * Search Wikidata for a performer and extract birthdate, country, aliases
 */
async function searchPerformer(name) {
  if (!name || !name.trim()) return null;
  const cleanName = name.trim();
  const cacheKey = `performer_${cleanName.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}`;
  const cacheFile = path.join(CACHE_DIR, `${cacheKey}.json`);

  if (fs.existsSync(cacheFile)) {
    try {
      const stats = fs.statSync(cacheFile);
      if (Date.now() - stats.mtimeMs < 14 * 24 * 60 * 60 * 1000) { // 14 days
        return JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      }
    } catch (_) {}
  }

  try {
    const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(cleanName)}&language=en&format=json&limit=5`;
    const searchRes = await httpsGet(searchUrl);
    const results = searchRes?.search || [];
    if (results.length === 0) return null;

    // Filter to find adult model / actor / erotic / model description if possible, else take top result
    const adultKeywords = ['pornographic', 'erotic', 'model', 'glamour', 'actress', 'adult'];
    let best = results.find(r => {
      const desc = (r.description || '').toLowerCase();
      return adultKeywords.some(kw => desc.includes(kw));
    });
    if (!best) best = results[0];

    const entityUrl = `https://www.wikidata.org/wiki/Special:EntityData/${best.id}.json`;
    const entityRes = await httpsGet(entityUrl);
    const entity = entityRes?.entities?.[best.id];
    if (!entity) return null;

    // P569: Date of birth (+1996-09-01T00:00:00Z)
    let birthdate = null;
    const p569 = entity.claims?.P569?.[0]?.mainsnak?.datavalue?.value?.time;
    if (p569) {
      const m = p569.match(/([0-9]{4}-[0-9]{2}-[0-9]{2})/);
      if (m) birthdate = m[1];
    }

    // P570: Date of death
    let deathdate = null;
    const p570 = entity.claims?.P570?.[0]?.mainsnak?.datavalue?.value?.time;
    if (p570) {
      const m = p570.match(/([0-9]{4}-[0-9]{2}-[0-9]{2})/);
      if (m) deathdate = m[1];
    }

    // P27: Country of citizenship
    let country = null;
    const p27 = entity.claims?.P27?.[0]?.mainsnak?.datavalue?.value?.id;
    if (p27 && COUNTRY_MAP[p27]) {
      country = COUNTRY_MAP[p27];
    }

    // Aliases
    const aliases = (entity.aliases?.en || []).map(a => a.value).filter(Boolean);

    // P18: Image
    let avatar_url = null;
    const p18 = entity.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
    if (p18) {
      avatar_url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(p18)}?width=400`;
    }

    const result = {
      id: best.id,
      name: best.label,
      disambiguation: best.description || null,
      birthdate,
      deathdate,
      country,
      measurements: null,
      aliases,
      avatar_url,
      hair_color: null,
      eye_color: null,
      height: null,
      source: 'wikidata'
    };

    // Cache to disk
    try {
      fs.writeFileSync(cacheFile, JSON.stringify(result, null, 2), 'utf8');
    } catch (_) {}

    return result;
  } catch (err) {
    return null;
  }
}

module.exports = {
  searchPerformer
};
