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

/**
 * Lookup performer metadata by name across available providers
 */
async function lookupPerformer(name, options = {}) {
  if (!name || !name.trim()) return null;
  const cleanName = name.trim();
  const stashConfig = configManager.getConfig().stashdb || {};
  const hasStashKey = !!(options.apiKey || stashConfig.apiKey);

  let stashMatch = null;
  let stashError = null;

  // 1. Try StashDB first if API key is present
  if (hasStashKey) {
    try {
      stashMatch = await stashdb.searchPerformer(cleanName, options.apiKey);
      // Strictly enforce female only
      if (stashMatch && stashMatch.gender && (stashMatch.gender.toLowerCase() === 'male' || stashMatch.gender.toLowerCase() === 'transgender_male')) {
        stashMatch = null;
      }
    } catch (err) {
      stashError = err.message;
    }
  }

  // If StashDB found a solid female match with birthdate, return it
  if (stashMatch && stashMatch.birthdate) {
    return {
      ...stashMatch,
      gender: 'female',
      countryName: resolveCountryName(stashMatch.country),
      source: 'stashdb'
    };
  }

  // 2. Fall back to / augment with Wikidata (female only)
  let wikiMatch = null;
  try {
    wikiMatch = await wikidata.searchPerformer(cleanName);
    // Strictly enforce female only
    if (wikiMatch && wikiMatch.gender && (wikiMatch.gender.toLowerCase() === 'male' || wikiMatch.gender.toLowerCase() === 'transgender_male')) {
      wikiMatch = null;
    }
  } catch (_) {}

  // If StashDB had a partial match (e.g. measurements or aliases) but no birthdate, merge them
  if (stashMatch) {
    return {
      id: stashMatch.id,
      name: stashMatch.name || wikiMatch?.name || cleanName,
      disambiguation: stashMatch.disambiguation || wikiMatch?.disambiguation || null,
      gender: 'female',
      birthdate: stashMatch.birthdate || wikiMatch?.birthdate || null,
      deathdate: stashMatch.deathdate || wikiMatch?.deathdate || null,
      country: stashMatch.country || wikiMatch?.country || null,
      countryName: resolveCountryName(stashMatch.country || wikiMatch?.country),
      measurements: stashMatch.measurements || null,
      aliases: Array.from(new Set([...(stashMatch.aliases || []), ...(wikiMatch?.aliases || [])])),
      avatar_url: stashMatch.avatar_url || wikiMatch?.avatar_url || null,
      hair_color: stashMatch.hair_color || null,
      eye_color: stashMatch.eye_color || null,
      height: stashMatch.height || null,
      breast_type: stashMatch.breast_type || null,
      source: wikiMatch?.birthdate && !stashMatch.birthdate ? 'stashdb+wikidata' : 'stashdb'
    };
  }

  // If only Wikidata matched
  if (wikiMatch) {
    return {
      ...wikiMatch,
      gender: 'female',
      countryName: resolveCountryName(wikiMatch.country),
      source: 'wikidata',
      note: !hasStashKey ? 'StashDB API key not configured. Used Wikidata fallback.' : undefined
    };
  }

  return null;
}

module.exports = {
  lookupPerformer,
  resolveCountryName
};
