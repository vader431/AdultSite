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
  return crypto.createHash('sha256').update(String(key)).digest('hex');
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  try { return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex')); } catch (_) { return false; }
}

function isValidAdminPasscode(req) {
  const configured = process.env.ADMIN_PASSCODE;
  if (!configured || !configured.trim()) return false;
  const supplied = req.headers['x-admin-passcode'];
  if (!supplied || typeof supplied !== 'string') return false;
  return timingSafeHexEqual(hashKey(supplied.trim()), hashKey(configured.trim()));
}

function generateApiKey(name = 'API Key', scopes = 'read:sets,read:performers') {
  const rawDb = ensureApiKeysTable();
  const secret = 'gmp_live_' + crypto.randomBytes(24).toString('hex');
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
  const rows = rawDb.prepare('SELECT * FROM api_keys WHERE is_active = 1').all();
  let matched = null;
  for (const row of rows) {
    if (timingSafeHexEqual(row.key_hash, keyHash)) { matched = row; break; }
  }
  if (!matched) return null;
  try { rawDb.prepare('UPDATE api_keys SET last_used_at = CURRENT_TIMESTAMP WHERE id = ?').run(matched.id); } catch (_) {}
  return matched;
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

function authenticateAdminOrApiKey(req, res, next) {
  if (isValidAdminPasscode(req)) { req.isAdmin = true; return next(); }
  return authenticateApiKey(req, res, next);
}

function requireAdminIfConfigured(req, res, next) {
  const configured = process.env.ADMIN_PASSCODE;
  if (!configured || !configured.trim()) return next();
  if (isValidAdminPasscode(req)) { req.isAdmin = true; return next(); }
  return res.status(401).json({ success: false, error: 'Unauthorized: Valid X-Admin-Passcode header required' });
}

module.exports = {authenticateApiKey,
  authenticateAdminOrApiKey,
  requireAdminIfConfigured
};
