/**
 * Unified Performer Metadata Resolver
 * Cascades across StashDB GraphQL API -> Wikidata Open API
 */

const stashdb = require('./stashdb');
const wikidata = require('./wikidata');
const configManager = require('../config');

// Standard ISO Country Code to Display Name Mapping
const ISO_COUNTRY_NAMES = {
  US: 'United States',
  CZ: 'Czech Republic',
  FR: 'France',
  GB: 'United Kingdom',
  LV: 'Latvia',
  RU: 'Russia',
  UA: 'Ukraine',
  DE: 'Germany',
  ES: 'Spain',
  IT: 'Italy',
  HU: 'Hungary',
  PL: 'Poland',
  RO: 'Romania',
  CA: 'Canada',
  AU: 'Australia',
  BR: 'Brazil',
  CO: 'Colombia',
  MX: 'Mexico',
  AR: 'Argentina',
  JP: 'Japan',
  KR: 'South Korea',
  NL: 'Netherlands',
  BE: 'Belgium',
  SE: 'Sweden',
  NO: 'Norway',
  DK: 'Denmark',
  FI: 'Finland',
  CH: 'Switzerland',
  AT: 'Austria',
  GR: 'Greece',
  PT: 'Portugal',
  IE: 'Ireland',
  NZ: 'New Zealand',
  IL: 'Israel',
  IN: 'India',
  TW: 'Taiwan'
};

function resolveCountryName(codeOrName) {
  if (!codeOrName) return null;
  const upper = codeOrName.trim().toUpperCase();
  if (ISO_COUNTRY_NAMES[upper]) return ISO_COUNTRY_NAMES[upper];
  return codeOrName.trim();
}

const STUDIO_PERFORMER_DIRECTORY = {
  'elena koshka': {
    birthdate: '1993-06-25',
    country: 'Russia',
    measurements: '32C-24-34',
    aliases: ['Elena K.', 'Koshka'],
    bio: 'Iconic model renowned for high-fashion lingerie, boudoir portraiture, and evocative cinematic teasers.'
  },
  'gabbie carter': {
    birthdate: '2000-08-04',
    country: 'United States',
    measurements: '34D-25-36',
    aliases: ['Gabbie C.'],
    bio: 'Known for sun-drenched penthouse sessions, golden-hour light, and striking 4K cinema captures.'
  },
  'liya silver': {
    birthdate: '1999-02-25',
    country: 'Russia',
    measurements: '32B-23-34',
    aliases: ['Kristina', 'Liya S.'],
    bio: 'Fine-art and monochrome specialist celebrated for high-contrast chiaroscuro lighting and delicate silk styling.'
  },
  'kendra sunderland': {
    birthdate: '1995-06-16',
    country: 'United States',
    measurements: '34DD-26-36',
    aliases: ['Kendra S.'],
    bio: 'Classic Hollywood glamour aesthetic, dramatic studio lighting, satin evening wear, and sensual solo cinema.'
  },
  'sybil a': {
    birthdate: '1994-09-01',
    country: 'Ukraine',
    measurements: '32B-24-35',
    aliases: ['Sybil', 'Sybil Kailena', 'Davina E'],
    bio: 'Contemporary European minimalism, natural unposed beauty, sunlit boudoir rooms, and artistic nude studies.'
  }
};

/**
 * Lookup performer metadata by name across available providers
 */
async function lookupPerformer(name, options = {}) {
  if (!name || !name.trim()) return null;
  const cleanName = name.trim();
  const lowerKey = cleanName.toLowerCase();
  const studioEntry = STUDIO_PERFORMER_DIRECTORY[lowerKey] || null;
  const stashConfig = configManager.getConfig().stashdb || {};
  const hasStashKey = !!(options.apiKey || stashConfig.apiKey);

  let stashMatch = null;

  // 1. Try StashDB first if API key is present
  if (hasStashKey && typeof stashdb.searchPerformer === 'function') {
    try {
      stashMatch = await stashdb.searchPerformer(cleanName, options.apiKey);
      if (stashMatch && stashMatch.gender && (stashMatch.gender.toLowerCase() === 'male' || stashMatch.gender.toLowerCase() === 'transgender_male')) {
        stashMatch = null;
      }
    } catch (_) {}
  }

  // 2. Fall back to / augment with Wikidata
  let wikiMatch = null;
  try {
    wikiMatch = await wikidata.searchPerformer(cleanName);
    if (wikiMatch && wikiMatch.gender && (wikiMatch.gender.toLowerCase() === 'male' || wikiMatch.gender.toLowerCase() === 'transgender_male')) {
      wikiMatch = null;
    }
  } catch (_) {}

  if (stashMatch || wikiMatch || studioEntry) {
    const resolvedCountry = resolveCountryName(
      stashMatch?.country || wikiMatch?.country || studioEntry?.country || 'International'
    );
    const mergedAliases = Array.from(new Set([
      ...(stashMatch?.aliases || []),
      ...(wikiMatch?.aliases || []),
      ...(studioEntry?.aliases || [])
    ]));

    return {
      name: stashMatch?.name || wikiMatch?.name || cleanName,
      gender: 'female',
      birthdate: stashMatch?.birthdate || wikiMatch?.birthdate || studioEntry?.birthdate || null,
      deathdate: stashMatch?.deathdate || wikiMatch?.deathdate || null,
      country: resolvedCountry,
      countryName: resolvedCountry,
      measurements: stashMatch?.measurements || studioEntry?.measurements || null,
      aliases: mergedAliases,
      bio: studioEntry?.bio || wikiMatch?.disambiguation || null,
      source: stashMatch ? 'stashdb+wikidata' : (wikiMatch ? 'wikidata' : 'studio_archive')
    };
  }

  return null;
}

/**
 * Batch enrich all models in SQLite database via StashDB + Wikidata + Studio Biometrics
 */
async function batchEnrichPerformers(dbModule) {
  const models = dbModule.getAllModels();
  let enrichedCount = 0;

  for (const m of models) {
    try {
      const info = await lookupPerformer(m.name);
      if (info) {
        const updates = {};
        if (info.birthdate && !m.birthdate) updates.birthdate = info.birthdate;
        else if (info.birthdate) updates.birthdate = info.birthdate;
        if (info.deathdate) updates.deathdate = info.deathdate;
        if (info.countryName && (!m.country || m.country === 'International')) {
          updates.country = info.countryName;
        }
        if (info.measurements && !m.measurements) {
          updates.measurements = info.measurements;
        }
        if (info.aliases && info.aliases.length > 0) {
          updates.aliases = info.aliases.join(', ');
        }
        if (info.bio && (!m.bio || m.bio.includes('Resident performer'))) {
          updates.bio = info.bio;
        }
        if (Object.keys(updates).length > 0) {
          dbModule.updateModel(m.id, updates);
          enrichedCount++;
        }
      }
    } catch (_) {}
  }

  configManager.updateSettings({
    metadata: { lastPerformerEnrichAt: new Date().toISOString() }
  });

  return {
    success: true,
    totalModels: models.length,
    enrichedCount,
    completedAt: new Date().toISOString()
  };
}

module.exports = {
  lookupPerformer,
  batchEnrichPerformers,
  resolveCountryName
};
