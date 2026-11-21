const crypto = require('node:crypto');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function getRawDb() {
  try {
    const dbMod = require('./db');
    if (dbMod && typeof dbMod.prepare === 'function') return dbMod;
    if (dbMod && dbMod.db && typeof dbMod.db.prepare === 'function') return dbMod.db;
  } catch (_) {}
  const dbPath = path.join((process.env.DATA_DIR || path.join(__dirname, '..', 'data')), 'library.sqlite');
  return new DatabaseSync(dbPath);
}

function ensureApiKeysTable() {
  const rawDb = getRawDb();
  rawDb.exec(`
    CREATE TABLE IF NOT EXISTS api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      key_prefix TEXT NOT NULL,
      key_hash TEXT NOT NULL UNIQUE,
      scopes TEXT DEFAULT 'read:sets,read:performers',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      last_used_at TEXT,
      is_active INTEGER DEFAULT 1
    );
  `);
  return rawDb;
}

function hashKey(key) {
  return crypto.createHash('sha256').update(key).digest('hex');
}

function generateApiKey(name = 'API Key', scopes = 'read:sets,read:performers') {
  const rawDb = ensureApiKeysTable();
  const secret = 'wlt_live_' + crypto.randomBytes(24).toString('hex');
  const keyPrefix = secret.substring(0, 12);
  const keyHash = hashKey(secret);

  const stmt = rawDb.prepare(`
    INSERT INTO api_keys (name, key_prefix, key_hash, scopes, created_at, is_active)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, 1)
  `);
  const result = stmt.run(name, keyPrefix, keyHash, scopes);

  return {
    id: Number(result.lastInsertRowid),
    name,
    keyPrefix,
    scopes,
    secret
  };
}

function verifyApiKey(secret) {
  if (!secret || typeof secret !== 'string') return null;
  const rawDb = ensureApiKeysTable();
  const keyHash = hashKey(secret.trim());
  const row = rawDb.prepare('SELECT * FROM api_keys WHERE key_hash = ? AND is_active = 1').get(keyHash);
  if (!row) return null;

  try {
    rawDb.prepare('UPDATE api_keys SET last_used_at = CURRENT_TIMESTAMP WHERE id = ?').run(row.id);
  } catch (_) {}

  return row;
}

function listApiKeys() {
  const rawDb = ensureApiKeysTable();
  return rawDb.prepare('SELECT id, name, key_prefix, scopes, created_at, last_used_at, is_active FROM api_keys ORDER BY id DESC').all();
}

function revokeApiKey(id) {
  const rawDb = ensureApiKeysTable();
  const numId = parseInt(id, 10);
  if (isNaN(numId)) return false;
  const result = rawDb.prepare('DELETE FROM api_keys WHERE id = ?').run(numId);
  return result.changes > 0;
}

function authenticateApiKey(req, res, next) {
  let token = req.headers['x-api-key'];
  if (!token && req.headers['authorization']) {
    const parts = req.headers['authorization'].split(' ');
    if (parts.length === 2 && /^Bearer$/i.test(parts[0])) {
      token = parts[1];
    }
  }
  if (!token && req.query && req.query.api_key) {
    token = req.query.api_key;
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Missing X-API-Key or Authorization Bearer header'
    });
  }

  const keyRecord = verifyApiKey(token);
  if (!keyRecord) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Invalid or revoked API key'
    });
  }

  req.apiKey = keyRecord;
  next();
}

module.exports = {
  getRawDb,
  generateApiKey,
  verifyApiKey,
  listApiKeys,
  revokeApiKey,
  authenticateApiKey
};
