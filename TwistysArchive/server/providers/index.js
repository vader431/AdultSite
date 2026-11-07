/**
 * Twistys Metadata Provider Coordinator
 * Coordinates metadata resolution across:
 * 1. Local meta.json / .nfo files
 * 2. StashDB Community GraphQL API
 * 3. Local media inspection (JPEG EXIF, MP4 container dates, file timestamps)
 */

const fs = require('node:fs');
const path = require('node:path');
const localMedia = require('./local_media');
const stashdb = require('./stashdb');

function parseNfoDate(folderPath, baseFileName = '') {
  try {
    const files = fs.readdirSync(folderPath);
    let nfoFile = null;
    if (baseFileName) {
      nfoFile = files.find(f => f.toLowerCase() === `${baseFileName.toLowerCase()}.nfo`);
    }
    if (!nfoFile) {
      nfoFile = files.find(f => f.toLowerCase().endsWith('.nfo'));
    }
    if (nfoFile) {
      const content = fs.readFileSync(path.join(folderPath, nfoFile), 'utf8');
      const airedMatch = content.match(/<premiered>([^<]+)<\/premiered>/) || content.match(/<aired>([^<]+)<\/aired>/);
      if (airedMatch && airedMatch[1]) {
        return airedMatch[1].trim();
      }
    }
  } catch (e) {}
  return null;
}

function resolveSetMetadataSync(folderPath, options = {}) {
  const result = {
    releaseDate: null,
    shootDate: null,
    shootLocation: null,
    studio: options.studio || 'Twistys',
    source: 'scan'
  };

  // 1. Check folder .nfo file (e.g. from tinyMediaManager / Kodi)
  const nfoDate = parseNfoDate(folderPath, options.baseFileName || options.title || '');
  if (nfoDate) {
    result.releaseDate = nfoDate;
    result.shootDate = nfoDate;
    result.source = 'nfo';
    return result;
  }

  // 2. Offline EXIF / container / file inspection
  const mediaResult = localMedia.inspectFolderMediaDate(folderPath);
  if (mediaResult && mediaResult.date) {
    result.releaseDate = mediaResult.date;
    result.shootDate = mediaResult.date;
    result.source = mediaResult.source;
    return result;
  }

  return result;
}

async function resolveSetMetadata(folderPath, options = {}) {
  const syncRes = resolveSetMetadataSync(folderPath, options);
  if (syncRes.releaseDate && syncRes.source !== 'scan') {
    return syncRes;
  }

  // Try StashDB if available and performer / title provided
  if (options.title || options.modelName) {
    try {
      const q = [options.modelName, options.title].filter(Boolean).join(' ');
      const stashScenes = await stashdb.searchScenes(q);
      const matched = stashScenes.find(s => {
        const studioName = (s.studio?.name || '').toLowerCase();
        return studioName.includes('twisty') || studioName.includes('when girls play');
      }) || stashScenes[0];

      if (matched && matched.date) {
        return {
          releaseDate: matched.date,
          shootDate: matched.date,
          shootLocation: null,
          studio: matched.studio?.name || 'Twistys',
          source: 'stashdb'
        };
      }
    } catch (e) {}
  }

  return syncRes;
}

module.exports = {
  resolveSetMetadataSync,
  resolveSetMetadata,
  localMedia,
  stashdb
};
