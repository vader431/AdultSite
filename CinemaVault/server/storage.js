const path = require('node:path');
const { createStorageManager } = require('../../core/server/storage');

module.exports = createStorageManager({
  studioRoot: path.join(__dirname, '..'),
  loadVaultDb: () => {
    try {
      const dbMod = require('./db');
      return dbMod.db || dbMod;
    } catch (_) {
      return null;
    }
  }
});
