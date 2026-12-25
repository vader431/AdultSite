const path = require('node:path');
const { createConfigManager } = require('../../core/server/config');

module.exports = createConfigManager(path.join(__dirname, '..'));
