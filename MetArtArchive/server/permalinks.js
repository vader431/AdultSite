const configManager = require('./config');
const { createPermalinks } = require('../../core/server/permalinks');

module.exports = createPermalinks(configManager);
