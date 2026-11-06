const crypto = require('node:crypto');
const db = require('./db');

function hashKey(key) {
  return crypto.createHash('sha256').update(key).digest('hex');
}

function generateApiKey(name = 'API Key', scopes = 'read:sets,read:performers') {
  const secret = 'itc_live_' + crypto.randomBytes(24).toString('hex');
  const keyPrefix = secret.substring(0, 12);
  const keyHash = hashKey(secret);

  const stmt = db.db.prepare(`
    INSERT INTO api_keys (name, key_prefix, key_hash, scopes, created_at, is_active)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, 1)
  `);
  const result = stmt.run(name, keyPrefix, keyHash, scopes);

  return {
    id: result.lastInsertRowid,
    name,
    keyPrefix,
    scopes,
    secret
  };
}

function verifyApiKey(secret) {
  if (!secret || typeof secret !== 'string') return null;
  const keyHash = hashKey(secret.trim());
  const row = db.db.prepare(`SELECT * FROM api_keys WHERE key_hash = ? AND is_active = 1`).get(keyHash);
  if (!row) return null;

  try {
    db.db.prepare(`UPDATE api_keys SET last_used_at = CURRENT_TIMESTAMP WHERE id = ?`).run(row.id);
  } catch (_) {}

  return row;
}

function listApiKeys() {
  return db.db.prepare(`SELECT id, name, key_prefix, scopes, created_at, last_used_at, is_active FROM api_keys ORDER BY id DESC`).all();
}

function revokeApiKey(id) {
  const numId = parseInt(id, 10);
  if (isNaN(numId)) return false;
  const result = db.db.prepare(`DELETE FROM api_keys WHERE id = ?`).run(numId);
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

  // Also check query param fallback e.g. ?api_key=... for convenience in browser testing
  if (!token && req.query?.api_key) {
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
  generateApiKey,
  verifyApiKey,
  listApiKeys,
  revokeApiKey,
  authenticateApiKey
};
