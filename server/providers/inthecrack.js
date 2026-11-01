/**
 * InTheCrack Direct Official API Provider
 * Connects directly to api.inthecrack.com/Collection for 2,083 releases (zero API key required).
 */

const metadataSync = require('../metadata_sync');

async function fetchCatalog(forceRefresh = false) {
  return metadataSync.fetchCatalog(forceRefresh);
}

function getCatalogReleaseSync(setNumber) {
  return metadataSync.getCatalogReleaseSync(setNumber);
}

async function syncSetReleaseDates(options = {}) {
  return metadataSync.syncSetReleaseDates(options);
}

async function getStatus() {
  return metadataSync.getStatus();
}

function getCatalogPerformersSync(setNumber) {
  return metadataSync.getCatalogPerformersSync ? metadataSync.getCatalogPerformersSync(setNumber) : [];
}

module.exports = {
  name: 'InTheCrack Official API',
  fetchCatalog,
  getCatalogReleaseSync,
  getCatalogPerformersSync,
  syncSetReleaseDates,
  getStatus
};
