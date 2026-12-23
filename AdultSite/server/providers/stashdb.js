/**
 * StashDB GraphQL Metadata Provider
 * Queries stashdb.org for scenes, performers, and release dates across
 * Digital Desire, Twistys, MetArt, GiveMePink, and 500+ studios.
 */

const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const { writeFileAtomic } = require('../atomic_fs');
const configManager = require('../config');

const CACHE_DIR = path.join(__dirname, '..', '..', 'cache', 'metadata', 'stashdb');
if (!fs.existsSync(CACHE_DIR)) {
  try { fs.mkdirSync(CACHE_DIR, { recursive: true }); } catch (_) {}
}

const STASHDB_ENDPOINT = 'https://stashdb.org/graphql';

/**
 * Execute GraphQL request against StashDB
 */
function graphqlRequest(query, variables = {}, apiKey = null) {
  return new Promise((resolve, reject) => {
    const key = apiKey || configManager.getConfig().stashdb?.apiKey;
    if (!key) {
      return reject(new Error('StashDB API key is not configured. Add your API key in Settings -> Official Metadata & Dates.'));
    }

    const payload = JSON.stringify({ query, variables });
    const req = https.request(STASHDB_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'StudioArchive/2.0 (Windows NT 10.0)',
        'ApiKey': key.trim(),
        'Content-Length': Buffer.byteLength(payload)
      },
      timeout: 10000
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.errors && parsed.errors.length > 0) {
            return reject(new Error(parsed.errors[0].message || 'StashDB GraphQL error'));
          }
          resolve(parsed.data);
        } catch (err) {
          reject(new Error(`Invalid response from StashDB (HTTP ${res.statusCode})`));
        }
      });
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('StashDB request timed out'));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

/**
 * Test StashDB connection with provided or saved API key
 */
async function testConnection(apiKey = null) {
  const query = `query {
    queryScenes(input: { page: 1, per_page: 1 }) {
      count
    }
  }`;

  try {
    const data = await graphqlRequest(query, {}, apiKey);
    return {
      success: true,
      authenticated: true,
      totalScenes: data?.queryScenes?.count || 0
    };
  } catch (err) {
    return {
      success: false,
      authenticated: false,
      error: err.message
    };
  }
}

/**
 * Search StashDB for a scene by studio and query text
 */
async function searchScene(studio, title, setNumber = null) {
  // Check disk cache first
  const cacheKey = `${studio}_${setNumber || ''}_${title}`.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
  const cacheFile = path.join(CACHE_DIR, `${cacheKey}.json`);

  if (fs.existsSync(cacheFile)) {
    try {
      const stats = fs.statSync(cacheFile);
      if (Date.now() - stats.mtimeMs < 7 * 24 * 60 * 60 * 1000) { // 7 days
        return JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      }
    } catch (_) {}
  }

  const searchTerm = setNumber ? `${title || ''} ${setNumber}`.trim() : title;
  const query = `query SearchScenes($term: String) {
    queryScenes(input: { text: $term, per_page: 5 }) {
      count
      scenes {
        id
        title
        date
        details
        studio {
          id
          name
        }
        performers {
          performer {
            id
            name
            birthdate
            country
          }
        }
      }
    }
  }`;

  try {
    const data = await graphqlRequest(query, { term: searchTerm });
    const scenes = data?.queryScenes?.scenes || [];
    if (scenes.length === 0) return null;

    // Filter by studio name if provided
    let match = null;
    if (studio) {
      const normStudio = studio.toLowerCase();
      match = scenes.find(s => s.studio?.name?.toLowerCase().includes(normStudio));
    }
    if (!match) match = scenes[0];

    const result = {
      id: match.id,
      title: match.title,
      releaseDate: match.date,
      description: match.details,
      studio: match.studio?.name,
      performers: (match.performers || []).map(p => ({
        name: p.performer?.name,
        birthdate: p.performer?.birthdate,
        country: p.performer?.country
      }))
    };

    // Cache result
    try {
      writeFileAtomic(cacheFile, JSON.stringify(result, null, 2), { encoding: 'utf8' });
    } catch (_) {}

    return result;
  } catch (err) {
    return null;
  }
}

/**
 * Format measurements from StashDB performer
 */
function formatMeasurements(p) {
  if (!p) return null;
  const parts = [];
  const bust = `${p.band_size || ''}${p.cup_size || ''}`.trim();
  if (bust) parts.push(bust);
  if (p.waist_size) parts.push(p.waist_size);
  if (p.hip_size) parts.push(p.hip_size);
  return parts.length > 0 ? parts.join('-') : null;
}

/**
 * Search StashDB for a performer by name/query
 */
async function searchPerformer(name, apiKey = null) {
  if (!name || !name.trim()) return null;
  const cleanName = name.trim();
  const cacheKey = `performer_${cleanName.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}`;
  const cacheFile = path.join(CACHE_DIR, `${cacheKey}.json`);

  if (fs.existsSync(cacheFile)) {
    try {
      const stats = fs.statSync(cacheFile);
      if (Date.now() - stats.mtimeMs < 7 * 24 * 60 * 60 * 1000) {
        const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        const g = (cached.gender || '').toUpperCase();
        if (g !== 'MALE' && g !== 'TRANSGENDER_MALE') {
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

  const query = `query SearchPerformers($term: String!) {
    searchPerformers(term: $term, limit: 25) {
      count
      performers {
        id
        name
        disambiguation
        aliases
        gender
        birth_date
        death_date
        country
        hair_color
        eye_color
        height
        band_size
        cup_size
        waist_size
        hip_size
        breast_type
        career_start_year
        career_end_year
        images {
          url
        }
      }
    }
  }`;

  try {
    const data = await graphqlRequest(query, { term: cleanName }, apiKey);
    const performers = data?.searchPerformers?.performers || [];
    if (performers.length === 0) return null;

    // Filter strictly to female performers (solo glamour site)
    const femaleCandidates = performers.filter(p => {
      const g = (p.gender || '').toUpperCase();
      if (g === 'MALE' || g === 'TRANSGENDER_MALE') return false;
      if (g === 'FEMALE' || g === 'TRANSGENDER_FEMALE') return true;
      // In absence of explicit gender, require clear female physical indicators
      return !p.gender && !!(p.cup_size || p.breast_type || p.band_size);
    });

    if (femaleCandidates.length === 0) return null;

    // Best match: exact match on name, or exact match on alias (female only)
    const normTarget = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
    let match = femaleCandidates.find(p => {
      const pNorm = (p.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      return pNorm === normTarget;
    });
    if (!match) {
      match = femaleCandidates.find(p => {
        return (p.aliases || []).some(a => (a || '').toLowerCase().replace(/[^a-z0-9]/g, '') === normTarget);
      });
    }

    if (!match) return null;

    const matchGender = (match.gender || '').toUpperCase();
    if (matchGender === 'MALE' || matchGender === 'TRANSGENDER_MALE') {
      return null;
    }

    const result = {
      id: match.id,
      name: match.name,
      disambiguation: match.disambiguation || null,
      gender: 'female',
      birthdate: match.birth_date || null,
      deathdate: match.death_date || null,
      country: match.country || null,
      measurements: formatMeasurements(match),
      aliases: (match.aliases || []).filter(Boolean),
      avatar_url: match.images?.[0]?.url || null,
      hair_color: match.hair_color || null,
      eye_color: match.eye_color || null,
      height: match.height || null,
      breast_type: match.breast_type || null,
      candidatesCount: femaleCandidates.length,
      source: 'stashdb'
    };

    // Cache result
    try {
      writeFileAtomic(cacheFile, JSON.stringify(result, null, 2), { encoding: 'utf8' });
    } catch (_) {}

    return result;
  } catch (err) {
    throw err;
  }
}

module.exports = {
  graphqlRequest,
  testConnection,
  searchScene,
  searchPerformer
};

