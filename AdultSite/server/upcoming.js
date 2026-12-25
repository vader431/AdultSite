const path = require('node:path');
const db = require('./db');
const configManager = require('./config');
const { createUpcomingService } = require('../../core/server/upcoming');

module.exports = createUpcomingService({
  studioRoot: path.join(__dirname, '..'),
  db,
  configManager
});
