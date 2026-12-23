/**
 * Wikidata Performer Metadata Provider
 * Provides free, unauthenticated fallback for performer birthdates, deathdates, countries, and aliases.
 */

const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const { writeFileAtomic } = require('../atomic_fs');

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

const FEMALE_GENDERS = new Set(['Q6581072', 'Q1052281']); // female, transgender female
const MALE_GENDERS = new Set(['Q6581097', 'Q2449503']);   // male, transgender male

/**
 * Search Wikidata for a female performer and extract birthdate, country, aliases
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
        const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        const g = (cached.gender || '').toLowerCase();
        if (g !== 'male' && g !== 'transgender_male') {
          const targetNorm = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
          const cNameNorm = (cached.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const cAliasesNorm = (cached.aliases || []).map(a => (a || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
          if (cNameNorm === targetNorm || cAliasesNorm.includes(targetNorm)) {
            return cached;
          }
        }
      }
    } catch (_) {}
  }

  try {
    const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(cleanName)}&language=en&format=json&limit=7`;
    const searchRes = await httpsGet(searchUrl);
    const results = searchRes?.search || [];
    if (results.length === 0) return null;

    const ids = results.map(r => r.id).filter(Boolean);
    if (ids.length === 0) return null;

    const entitiesUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids.join('|')}&props=claims|labels|descriptions|aliases&languages=en&format=json`;
    const entitiesRes = await httpsGet(entitiesUrl);
    const entities = entitiesRes?.entities || {};

    const adultKeywords = ['pornographic', 'erotic', 'model', 'glamour', 'actress', 'adult', 'playboy', 'penthouse'];
    const femaleCandidates = [];

    for (const r of results) {
      const entity = entities[r.id];
      if (!entity) continue;

      const p21Claims = (entity.claims?.P21 || []).map(c => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
      const isMale = p21Claims.some(id => MALE_GENDERS.has(id));
      if (isMale) continue; // Exclude all males

      const isExplicitFemale = p21Claims.some(id => FEMALE_GENDERS.has(id));
      const desc = (entity.descriptions?.en?.value || r.description || '').toLowerCase();
      const label = (entity.labels?.en?.value || r.label || '').toLowerCase();
      const hasFemaleKeyword = /\b(actress|female model|playmate|glamour girl|camgirl|woman)\b/i.test(desc);

      if (!isExplicitFemale && !hasFemaleKeyword) {
        continue; // Must be female
      }

      // Verify name or aliases match the requested performer name
      const targetNorm = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
      const labelNorm = (entity.labels?.en?.value || r.label || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const aliasesNorm = (entity.aliases?.en || []).map(a => (a.value || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
      const isNameMatch = labelNorm === targetNorm || aliasesNorm.includes(targetNorm);
      if (!isNameMatch) {
        continue;
      }

      let score = 0;
      if (labelNorm === targetNorm) score += 100;
      if (entity.claims?.P569) score += 30; // Has birthdate
      if (adultKeywords.some(kw => desc.includes(kw))) score += 50;

      femaleCandidates.push({ id: r.id, entity, label: entity.labels?.en?.value || r.label, desc, score });
    }

    if (femaleCandidates.length === 0) return null;

    femaleCandidates.sort((a, b) => b.score - a.score);
    const bestCandidate = femaleCandidates[0];
    const entity = bestCandidate.entity;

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
      id: bestCandidate.id,
      name: bestCandidate.label,
      disambiguation: bestCandidate.desc || null,
      gender: 'female',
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
      writeFileAtomic(cacheFile, JSON.stringify(result, null, 2), { encoding: 'utf8' });
    } catch (_) {}

    return result;
  } catch (err) {
    return null;
  }
}

module.exports = {
  searchPerformer
};
