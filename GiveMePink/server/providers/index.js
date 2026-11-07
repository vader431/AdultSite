/**
 * Universal Multi-Studio Metadata Coordinator Engine
 * Auto-detects studio from folder/title and coordinates cascading resolution:
 * meta.json -> Direct Studio API (InTheCrack) -> StashDB GraphQL -> Local EXIF / Video Container
 */

const path = require('node:path');
let itcProvider = null;
try {
  itcProvider = require('./inthecrack');
} catch (_) {
  itcProvider = { getCatalogReleaseSync: () => null };
}
const stashdbProvider = require('./stashdb');
const localMediaProvider = require('./local_media');
const givemepinkProvider = require('./givemepink');

/**
 * Detect studio brand from folder path, title, or tags
 */
function detectStudio(folderPath, title = '') {
  const combined = `${folderPath || ''} ${title || ''}`.toLowerCase();

  if (combined.includes('digital desire') || combined.includes('digitaldesire') || /\b[\[\(]dd[\]\)]\b/.test(combined)) {
    return 'Digital Desire';
  }
  if (combined.includes('twistys') || combined.includes('when girls play') || combined.includes('treat of the month')) {
    return 'Twistys';
  }
  if (combined.includes('metart') || combined.includes('sexart') || combined.includes('vivthomas') || combined.includes('rylsky')) {
    return 'MetArt';
  }
  if (combined.includes('givemepink') || combined.includes('give me pink') || /\b[\[\(]gmp[\]\)]\b/.test(combined)) {
    return 'GiveMePink';
  }

  // Default to InTheCrack for numbered sets or standard studio folders
  return 'InTheCrack';
}

/**
 * Resolve authentic metadata for a set
 */
async function resolveSetMetadata(options = {}) {
  const {
    folderPath,
    setNumber,
    title = '',
    meta = {},
    modelName = ''
  } = options;

  const studio = meta.studio || detectStudio(folderPath, title);

  // 1. Priority 1: User's explicit meta.json if release_date is defined and non-default
  if (meta.release_date && !meta.release_date.startsWith(new Date().toISOString().slice(0, 7))) {
    return {
      studio,
      releaseDate: meta.release_date,
      shootDate: meta.shoot_date || null,
      shootLocation: meta.shoot_location || null,
      metadataSource: 'meta_json',
      description: meta.description || null
    };
  }

  // 2. Priority 2: InTheCrack Direct Official API (if InTheCrack studio)
  if (studio === 'InTheCrack' && setNumber) {
    const itcRelease = itcProvider.getCatalogReleaseSync(setNumber);
    if (itcRelease && itcRelease.releaseDate) {
      return {
        studio: 'InTheCrack',
        releaseDate: itcRelease.releaseDate,
        shootDate: itcRelease.shootDate || null,
        shootLocation: itcRelease.shootLocation || null,
        metadataSource: 'inthecrack_api',
        description: meta.description || (itcRelease.shootLocation ? `Official InTheCrack release filmed in ${itcRelease.shootLocation}.` : null)
      };
    }
  }

  // 3. Priority 3: StashDB GraphQL (for Digital Desire, Twistys, MetArt, GiveMePink, or unnumbered)
  if (studio !== 'InTheCrack' || !setNumber) {
    try {
      const scene = await stashdbProvider.searchScene(studio, title || modelName, setNumber);
      if (scene && scene.releaseDate) {
        return {
          studio: scene.studio || studio,
          releaseDate: scene.releaseDate,
          shootDate: null,
          shootLocation: null,
          metadataSource: 'stashdb',
          description: meta.description || scene.description || null
        };
      }
    } catch (_) {}
  }

  // 4. Priority 4: Local Media Inspector (EXIF DateTimeOriginal -> Video Container creation_time -> Earliest File Mtime)
  if (folderPath) {
    const localInspect = localMediaProvider.inspectFolderMediaDate(folderPath);
    if (localInspect && localInspect.date) {
      return {
        studio,
        releaseDate: localInspect.date,
        shootDate: localInspect.source === 'local_exif' ? localInspect.date : null,
        shootLocation: meta.shoot_location || null,
        metadataSource: localInspect.source,
        description: meta.description || null
      };
    }
  }

  // 5. Fallback: Scan date
  return {
    studio,
    releaseDate: meta.release_date || new Date().toISOString().slice(0, 10),
    shootDate: meta.shoot_date || null,
    shootLocation: meta.shoot_location || null,
    metadataSource: 'scan_default',
    description: meta.description || `Studio release featuring ${modelName}.`
  };
}

/**
 * Synchronous version for the scanner loop (offline/cached only)
 */
function resolveSetMetadataSync(options = {}) {
  const {
    folderPath,
    setNumber,
    title = '',
    meta = {},
    modelName = ''
  } = options;

  const studio = meta.studio || detectStudio(folderPath, title);

  // 1. Explicit meta.json
  if (meta.release_date && !meta.release_date.startsWith(new Date().toISOString().slice(0, 7))) {
    return {
      studio,
      releaseDate: meta.release_date,
      shootDate: meta.shoot_date || null,
      shootLocation: meta.shoot_location || null,
      metadataSource: 'meta_json',
      description: meta.description || null
    };
  }

  // 2. InTheCrack direct catalog (sync)
  if (studio === 'InTheCrack' && setNumber) {
    const itcRelease = itcProvider.getCatalogReleaseSync(setNumber);
    if (itcRelease && itcRelease.releaseDate) {
      return {
        studio: 'InTheCrack',
        releaseDate: itcRelease.releaseDate,
        shootDate: itcRelease.shootDate || null,
        shootLocation: itcRelease.shootLocation || null,
        metadataSource: 'inthecrack_api',
        description: meta.description || (itcRelease.shootLocation ? `Official InTheCrack release filmed in ${itcRelease.shootLocation}.` : null)
      };
    }
  }

  // 3. Local media inspector (EXIF / Container / MTime)
  if (folderPath) {
    const localInspect = localMediaProvider.inspectFolderMediaDate(folderPath);
    if (localInspect && localInspect.date) {
      return {
        studio,
        releaseDate: localInspect.date,
        shootDate: localInspect.source === 'local_exif' ? localInspect.date : null,
        shootLocation: meta.shoot_location || null,
        metadataSource: localInspect.source,
        description: meta.description || null
      };
    }
  }

  // 4. Default scan date fallback
  return {
    studio,
    releaseDate: meta.release_date || new Date().toISOString().slice(0, 10),
    shootDate: meta.shoot_date || null,
    shootLocation: meta.shoot_location || null,
    metadataSource: 'scan_default',
    description: meta.description || `Studio release featuring ${modelName}.`
  };
}

const performersProvider = require('./performers');
const wikidataProvider = require('./wikidata');

module.exports = {
  detectStudio,
  resolveSetMetadata,
  resolveSetMetadataSync,
  itc: itcProvider,
  stashdb: stashdbProvider,
  wikidata: wikidataProvider,
  performers: performersProvider,
  localMedia: localMediaProvider,
  givemepink: givemepinkProvider
};


