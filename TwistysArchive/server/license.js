const path = require('node:path');
const { createLicenseManager } = require('../../core/server/license');

module.exports = createLicenseManager({
  studioRoot: path.join(__dirname, '..'),
  vaultCode: 'TW',
  vaultName: 'TwistysArchive Vault'
});
