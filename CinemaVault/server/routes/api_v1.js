const express = require('express');
const router = express.Router();
const auth = require('../auth');

function detectTables(rawDb) {
  const tables = rawDb.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name);
  const releaseTable = ['sets', 'movies', 'scenes', 'photosets'].find(t => tables.includes(t)) || 'sets';
  const performerTable = ['models', 'performers', 'roommates', 'pets'].find(t => tables.includes(t)) || 'models';
  return { releaseTable, performerTable };
}

function filterFields(obj, fieldsString) {
  if (!fieldsString || typeof fieldsString !== 'string') return obj;
  const requested = fieldsString.split(',').map(f => f.trim()).filter(Boolean);
  if (requested.length === 0) return obj;
  const filtered = {};
  requested.forEach(field => {
    if (Object.prototype.hasOwnProperty.call(obj, field)) {
      filtered[field] = obj[field];
    }
  });
  return filtered;
}

router.get('/keys', auth.authenticateAdminOrApiKey, (req, res) => {
  try {
    res.json({ success: true, keys: auth.listApiKeys() });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to list API keys: ' + err.message });
  }
});

router.post('/keys', auth.authenticateAdminOrApiKey, (req, res) => {
  try {
    const { name = 'API Key', scopes = 'read:sets,read:performers' } = req.body || {};
    res.json({ success: true, key: auth.generateApiKey(name, scopes) });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to generate API key: ' + err.message });
  }
});

router.delete('/keys/:id', auth.authenticateAdminOrApiKey, (req, res) => {
  try {
    const success = auth.revokeApiKey(req.params.id);
    if (!success) return res.status(404).json({ success: false, error: 'API key not found' });
    res.json({ success: true, message: 'API key revoked successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to revoke API key: ' + err.message });
  }
});

router.use(auth.authenticateApiKey);

router.get('/sets', (req, res) => {
  try {
    const rawDb = auth.getRawDb();
    const { releaseTable } = detectTables(rawDb);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 24));
    const offset = (page - 1) * limit;
    const { search, fields, order = 'desc' } = req.query;

    let where = '';
    const params = [];
    if (search) {
      where = 'WHERE title LIKE ? OR slug LIKE ?';
      params.push(`%${search}%`, `%${search}%`);
    }

    const total = rawDb.prepare(`SELECT COUNT(*) as c FROM ${releaseTable} ${where}`).get(...params)?.c || 0;
    const sortDir = String(order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    const rows = rawDb.prepare(`SELECT * FROM ${releaseTable} ${where} ORDER BY release_date ${sortDir} LIMIT ? OFFSET ?`).all(...params, limit, offset);

    res.json({
      success: true,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      data: rows.map(r => filterFields(r, fields))
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/sets/:id', (req, res) => {
  try {
    const rawDb = auth.getRawDb();
    const { releaseTable } = detectTables(rawDb);
    const p = req.params.id;
    const row = rawDb.prepare(`SELECT * FROM ${releaseTable} WHERE id = ? OR slug = ?`).get(p, p);
    if (!row) return res.status(404).json({ success: false, error: 'Release not found' });
    res.json({ success: true, data: row });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/performers', (req, res) => {
  try {
    const rawDb = auth.getRawDb();
    const { performerTable } = detectTables(rawDb);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 24));
    const offset = (page - 1) * limit;
    const { search, fields } = req.query;

    let where = '';
    const params = [];
    if (search) {
      where = 'WHERE name LIKE ? OR slug LIKE ?';
      params.push(`%${search}%`, `%${search}%`);
    }

    const total = rawDb.prepare(`SELECT COUNT(*) as c FROM ${performerTable} ${where}`).get(...params)?.c || 0;
    const rows = rawDb.prepare(`SELECT * FROM ${performerTable} ${where} ORDER BY name ASC LIMIT ? OFFSET ?`).all(...params, limit, offset);

    res.json({
      success: true,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
      data: rows.map(r => filterFields(r, fields))
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/performers/:slug', (req, res) => {
  try {
    const rawDb = auth.getRawDb();
    const { performerTable } = detectTables(rawDb);
    const s = req.params.slug;
    const row = rawDb.prepare(`SELECT * FROM ${performerTable} WHERE slug = ? OR id = ?`).get(s, s);
    if (!row) return res.status(404).json({ success: false, error: 'Performer not found' });
    res.json({ success: true, data: row });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/search', (req, res) => {
  try {
    const rawDb = auth.getRawDb();
    const { releaseTable, performerTable } = detectTables(rawDb);
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ success: true, data: { sets: [], performers: [] } });
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const sets = rawDb.prepare(`SELECT * FROM ${releaseTable} WHERE title LIKE ? OR slug LIKE ? LIMIT ?`).all(`%${q}%`, `%${q}%`, limit);
    const performers = rawDb.prepare(`SELECT * FROM ${performerTable} WHERE name LIKE ? OR slug LIKE ? LIMIT ?`).all(`%${q}%`, `%${q}%`, limit);
    res.json({ success: true, data: { query: q, sets, performers } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/vault/health', (req, res) => {
  try {
    const rawDb = auth.getRawDb();
    const { releaseTable, performerTable } = detectTables(rawDb);
    const vaultSetsCount = rawDb.prepare(`SELECT COUNT(*) as c FROM ${releaseTable}`).get()?.c || 0;
    const performerCount = rawDb.prepare(`SELECT COUNT(*) as c FROM ${performerTable}`).get()?.c || 0;
    res.json({
      success: true,
      data: {
        vaultSetsCount,
        performerCount,
        status: 'online'
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
