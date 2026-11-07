/**
 * DigitalDesire Metadata Provider Coordinator
 * Coordinates metadata resolution across:
 * 1. Local meta.json
 * 2. StashDB Community GraphQL API (studio: Digital Desire)
 * 3. Local media inspection (JPEG EXIF, MP4 container dates, file timestamps)
 */

const fs = require('node:fs');
const path = require('node:path');
const localMedia = require('./local_media');
const stashdb = require('./stashdb');
const digitaldesire = require('./digitaldesire');
const performers = require('./performers');
const configManager = require('../config');

function resolveSetMetadataSync(folderPath, options = {}) {
  const result = {
    releaseDate: null,
    shootDate: null,
    shootLocation: null,
    studio: options.studio || 'Digital Desire',
    source: 'scan'
  };

  // 1. Check local meta.json if present
  const metaFile = path.join(folderPath, 'meta.json');
  if (fs.existsSync(metaFile)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
      if (meta.release_date || meta.releaseDate) {
        result.releaseDate = meta.release_date || meta.releaseDate;
        result.shootDate = meta.shoot_date || meta.shootDate || result.releaseDate;
        result.shootLocation = meta.shoot_location || meta.location || null;
        result.studio = meta.studio || 'Digital Desire';
        result.source = 'meta_json';
        return result;
      }
    } catch (e) {}
  }

  // 2. Offline EXIF / container / file inspection (if enabled in settings)
  const exifFallbackEnabled = configManager.getConfig().metadata?.exifFallbackEnabled !== false;
  if (exifFallbackEnabled) {
    const mediaResult = localMedia.inspectFolderMediaDate(folderPath);
    if (mediaResult && mediaResult.date) {
      result.releaseDate = mediaResult.date;
      result.shootDate = mediaResult.date;
      result.source = mediaResult.source;
      return result;
    }
  }

  return result;
}

async function resolveSetMetadata(folderPath, options = {}) {
  const syncRes = resolveSetMetadataSync(folderPath, options);
  if (syncRes.releaseDate && syncRes.source !== 'scan') {
    return syncRes;
  }

  // Try StashDB if performer or title provided
  if (options.title || options.modelName) {
    try {
      const matched = await stashdb.searchScene(options.studio || 'Digital Desire', options.title, options.setNumber);
      if (matched && matched.releaseDate) {
        return {
          releaseDate: matched.releaseDate,
          shootDate: matched.releaseDate,
          shootLocation: null,
          studio: matched.studio || 'Digital Desire',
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
  stashdb,
  digitaldesire,
  performers
};
