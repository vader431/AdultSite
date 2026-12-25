/**
 * Shared Core — Timing-safe API Key & Admin Passcode Authentication Factory
 * Shared by all 9 studio vaults with per-studio key prefixes and DB bindings.
 */
const crypto = require('node:crypto');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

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

function isAdminPasscodeConfigured() {
  const configured = process.env.ADMIN_PASSCODE;
  return Boolean(configured && configured.trim());
}

function verifySuppliedPasscode(supplied) {
  const configured = process.env.ADMIN_PASSCODE;
  if (!configured || !configured.trim()) return false;
  if (!supplied || typeof supplied !== 'string') return false;
  return timingSafeHexEqual(hashKey(supplied.trim()), hashKey(configured.trim()));
}

function isValidAdminPasscode(req) {
  return verifySuppliedPasscode(req && req.headers ? req.headers['x-admin-passcode'] : '');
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

const PUBLIC_BROWSING_POST_PATHS = new Set([
  '/api/catalog/exact-durations',
  '/api/assistant/chat',
  '/api/video/heatmap',
  '/api/admin/auth/verify'
]);

const SENSITIVE_ADMIN_GET_PATHS = new Set([
  '/api/database/backup',
  '/api/database/snapshots',
  '/api/admin/audit',
  '/api/admin/audit/export',
  '/api/admin/cache/stats',
  '/api/admin/cache/prewarm/status',
  '/api/admin/ai/dlq',
  '/api/admin/security/posture',
  '/api/admin/display-config',
  '/api/admin/assistant-defaults'
]);

function requireAdminOnMutations(req, res, next) {
  if (!isAdminPasscodeConfigured()) return next();

  const rawPath = ((req.baseUrl || '') + (req.path || '')).replace(/\/+$/, '') || '/';

  // REST API v1 suite manages its own token/admin auth (authenticateApiKey / authenticateAdminOrApiKey)
  if (rawPath === '/api/v1' || rawPath.startsWith('/api/v1/')) {
    return next();
  }

  // Handshake endpoints must stay reachable to check status or verify passcode
  if (rawPath === '/api/admin/auth/status' || rawPath === '/api/admin/auth/verify') {
    return next();
  }

  const method = String(req.method || 'GET').toUpperCase();

  // Protect sensitive backup / snapshot reads when ADMIN_PASSCODE is active
  if (method === 'GET' || method === 'HEAD') {
    if (SENSITIVE_ADMIN_GET_PATHS.has(rawPath)) {
      if (isValidAdminPasscode(req)) {
        req.isAdmin = true;
        return next();
      }
      return res.status(401).json({
        success: false,
        code: 'ADMIN_PASSCODE_REQUIRED',
        error: 'Unauthorized: Valid X-Admin-Passcode header required'
      });
    }
    return next();
  }

  if (method === 'OPTIONS') return next();

  // Preserve lightweight public catalog lookup & playback telemetry POSTs
  if (method === 'POST' && PUBLIC_BROWSING_POST_PATHS.has(rawPath)) {
    return next();
  }

  // All remaining state-changing API routes require a valid admin passcode
  if (isValidAdminPasscode(req)) {
    req.isAdmin = true;
    return next();
  }

  return res.status(401).json({
    success: false,
    code: 'ADMIN_PASSCODE_REQUIRED',
    error: 'Unauthorized: Valid X-Admin-Passcode header required'
  });
}

function createAuth({ studioRoot, loadDb, keyPrefix = 'st_live_' }) {
  let fallbackDb = null;

  function getRawDb() {
    if (typeof loadDb === 'function') {
      try {
        const dbMod = loadDb();
        if (dbMod && typeof dbMod.prepare === 'function') return dbMod;
        if (dbMod && dbMod.db && typeof dbMod.db.prepare === 'function') return dbMod.db;
      } catch (_) {}
    }
    if (!fallbackDb) {
      const dbPath = path.join(process.env.DATA_DIR || path.join(studioRoot, 'data'), 'library.sqlite');
      fallbackDb = new DatabaseSync(dbPath);
    }
    return fallbackDb;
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

  function generateApiKey(name = 'API Key', scopes = 'read:sets,read:performers') {
    const rawDb = ensureApiKeysTable();
    const safeName = String(name || 'API Key').trim().slice(0, 120) || 'API Key';
    const safeScopes = String(scopes || 'read:sets,read:performers').trim().slice(0, 500) || 'read:sets,read:performers';
    const secret = keyPrefix + crypto.randomBytes(24).toString('hex');
    const prefix = secret.substring(0, 12);
    const keyHash = hashKey(secret);

    const stmt = rawDb.prepare(`
      INSERT INTO api_keys (name, key_prefix, key_hash, scopes, created_at, is_active)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, 1)
    `);
    const result = stmt.run(safeName, prefix, keyHash, safeScopes);

    return {
      id: Number(result.lastInsertRowid),
      name: safeName,
      keyPrefix: prefix,
      scopes: safeScopes,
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
      if (timingSafeHexEqual(row.key_hash, keyHash)) {
        matched = row;
        break;
      }
    }
    if (!matched) return null;
    try {
      rawDb.prepare('UPDATE api_keys SET last_used_at = CURRENT_TIMESTAMP WHERE id = ?').run(matched.id);
    } catch (_) {}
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
    if (!isAdminPasscodeConfigured()) return next();
    if (isValidAdminPasscode(req)) {
      req.isAdmin = true;
      return next();
    }
    return res.status(401).json({
      success: false,
      code: 'ADMIN_PASSCODE_REQUIRED',
      error: 'Unauthorized: Valid X-Admin-Passcode header required'
    });
  }

  return {
    getRawDb,
    generateApiKey,
    verifyApiKey,
    listApiKeys,
    revokeApiKey,
    authenticateApiKey,
    authenticateAdminOrApiKey,
    requireAdminIfConfigured,
    requireAdminOnMutations
  };
}

module.exports = {
  createAuth,
  isAdminPasscodeConfigured,
  isValidAdminPasscode,
  verifySuppliedPasscode,
  requireAdminOnMutations
};
