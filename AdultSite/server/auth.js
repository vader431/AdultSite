const crypto = require('node:crypto');
const db = require('./db');

function hashKey(key) {
  return crypto.createHash('sha256').update(String(key)).digest('hex');
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch (_) {
    return false;
  }
}

function isValidAdminPasscode(req) {
  const configured = process.env.ADMIN_PASSCODE;
  if (!configured || !configured.trim()) return false;
  const supplied = req.headers['x-admin-passcode'];
  if (!supplied || typeof supplied !== 'string') return false;
  return timingSafeHexEqual(hashKey(supplied.trim()), hashKey(configured.trim()));
}

function extractApiToken(req) {
  let token = req.headers['x-api-key'];
  if (!token && req.headers['authorization']) {
    const parts = req.headers['authorization'].split(' ');
    if (parts.length === 2 && /^Bearer$/i.test(parts[0])) {
      token = parts[1];
    }
  }
  return token && typeof token === 'string' ? token.trim() : null;
}

function generateApiKey(name = 'API Key', scopes = 'read:sets,read:performers') {
  const safeName = String(name || 'API Key').trim().slice(0, 120) || 'API Key';
  const safeScopes = String(scopes || 'read:sets,read:performers').trim().slice(0, 500) || 'read:sets,read:performers';
  const secret = 'itc_live_' + crypto.randomBytes(24).toString('hex');
  const keyPrefix = secret.substring(0, 12);
  const keyHash = hashKey(secret);

  const stmt = db.db.prepare(`
    INSERT INTO api_keys (name, key_prefix, key_hash, scopes, created_at, is_active)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, 1)
  `);
  const result = stmt.run(safeName, keyPrefix, keyHash, safeScopes);

  return {
    id: result.lastInsertRowid,
    name: safeName,
    keyPrefix,
    scopes: safeScopes,
    secret
  };
}

function verifyApiKey(secret) {
  if (!secret || typeof secret !== 'string') return null;
  const keyHash = hashKey(secret.trim());
  const rows = db.db.prepare(`SELECT * FROM api_keys WHERE is_active = 1`).all();
  let matched = null;
  for (const row of rows) {
    if (timingSafeHexEqual(row.key_hash, keyHash)) {
      matched = row;
      break;
    }
  }
  if (!matched) return null;

  try {
    db.db.prepare(`UPDATE api_keys SET last_used_at = CURRENT_TIMESTAMP WHERE id = ?`).run(matched.id);
  } catch (_) {}

  return matched;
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
  const token = extractApiToken(req);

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
  if (isValidAdminPasscode(req)) {
    req.isAdmin = true;
    return next();
  }
  return authenticateApiKey(req, res, next);
}

function requireAdminIfConfigured(req, res, next) {
  const configured = process.env.ADMIN_PASSCODE;
  if (!configured || !configured.trim()) return next();
  if (isValidAdminPasscode(req)) {
    req.isAdmin = true;
    return next();
  }
  return res.status(401).json({
    success: false,
    error: 'Unauthorized: Valid X-Admin-Passcode header required'
  });
}

module.exports = {
  generateApiKey,
  verifyApiKey,
  listApiKeys,
  revokeApiKey,
  authenticateApiKey,
  authenticateAdminOrApiKey,
  requireAdminIfConfigured
};
