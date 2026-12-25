const path = require('node:path');
const { createAuth } = require('../../core/server/auth');

module.exports = createAuth({
  studioRoot: path.join(__dirname, '..'),
  loadDb: () => require('./db'),
  keyPrefix: 'wlt_live_'
});
