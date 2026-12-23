const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../auth');
const metadataSync = require('../metadata_sync');

// Helper to project only requested fields if `fields` query param is supplied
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

// Key Management API routes (Protected by X-Admin-Passcode or existing valid API key)
router.get('/keys', auth.authenticateAdminOrApiKey, (req, res) => {
  try {
    const keys = auth.listApiKeys();
    res.json({ success: true, keys });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to list API keys: ' + err.message });
  }
});

router.post('/keys', auth.authenticateAdminOrApiKey, (req, res) => {
  try {
    const { name = 'API Key', scopes = 'read:sets,read:performers' } = req.body || {};
    const result = auth.generateApiKey(name, scopes);
    res.json({ success: true, key: result });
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

// Protect all public REST API v1 endpoints with API Key auth
router.use(auth.authenticateApiKey);

/**
 * GET /api/v1/sets
 * Paginated media sets list with filtering, sorting, and field selection
 */
router.get('/sets', (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 24));
    const offset = (page - 1) * limit;
    const { sortBy = 'newest', order = 'desc', type, search, lesbian, year, fields } = req.query;

    let whereConditions = [];
    let queryParams = [];

    if (type && type !== 'all') {
      whereConditions.push(`sets.type = ?`);
      queryParams.push(type);
    }

    if (lesbian === '1' || lesbian === 'true') {
      whereConditions.push(`(sets.title LIKE '% lesbian %' OR sets.title LIKE '% & %' OR sets.title LIKE '% and %')`);
    }

    if (year) {
      whereConditions.push(`strftime('%Y', sets.release_date) = ?`);
      queryParams.push(String(year));
    }

    if (search) {
      const cleanSearch = String(search).trim().toLowerCase();
      whereConditions.push(`(sets.title LIKE ? OR sets.set_number = ? OR models.name LIKE ?)`);
      queryParams.push(`%${cleanSearch}%`, parseInt(cleanSearch, 10) || 0, `%${cleanSearch}%`);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    let sortCol = 'sets.release_date';
    if (sortBy === 'set_number') sortCol = 'sets.set_number';
    else if (sortBy === 'title') sortCol = 'sets.title';
    else if (sortBy === 'rating') sortCol = 'sets.rating';

    const sortOrder = order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    // Count Total
    const countSql = `
      SELECT COUNT(*) as total 
      FROM sets 
      JOIN models ON sets.model_id = models.id 
      ${whereClause}
    `;
    const countRow = db.db.prepare(countSql).get(...queryParams);
    const total = countRow ? countRow.total : 0;
    const totalPages = Math.ceil(total / limit) || 1;

    // Fetch Data
    const dataSql = `
      SELECT sets.id, sets.set_number, sets.title, sets.slug, sets.type, sets.release_date,
             sets.cover_image, sets.photo_count, sets.video_duration, sets.rating,
             models.name as model_name, models.slug as model_slug, models.id as model_id
      FROM sets
      JOIN models ON sets.model_id = models.id
      ${whereClause}
      ORDER BY ${sortCol} ${sortOrder}
      LIMIT ? OFFSET ?
    `;

    const rawRows = db.db.prepare(dataSql).all(...queryParams, limit, offset);

    const data = rawRows.map(row => {
      const formatted = {
        id: row.id,
        set_number: row.set_number,
        title: row.title,
        slug: row.slug,
        type: row.type,
        release_date: row.release_date,
        cover_image: row.cover_image || `/api/itc/cover/${row.set_number}`,
        photo_count: row.photo_count || 0,
        video_duration: row.video_duration || 0,
        rating: row.rating || 5.0,
        model: {
          id: row.model_id,
          name: row.model_name,
          slug: row.model_slug
        }
      };
      return filterFields(formatted, fields);
    });

    res.json({
      success: true,
      meta: {
        page,
        limit,
        total,
        totalPages
      },
      data
    });
  } catch (err) {
    console.error('[API v1] /sets error:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve sets: ' + err.message });
  }
});

/**
 * GET /api/v1/sets/:id
 * Single set detail by ID or set number
 */
router.get('/sets/:id', (req, res) => {
  try {
    const param = req.params.id;
    const setNum = parseInt(param, 10);

    let sql = `SELECT sets.*, models.name as model_name, models.slug as model_slug, models.country as model_country
               FROM sets JOIN models ON sets.model_id = models.id `;
    let row;

    if (!isNaN(setNum)) {
      row = db.db.prepare(`${sql} WHERE sets.set_number = ?`).get(setNum);
    }
    if (!row) {
      row = db.db.prepare(`${sql} WHERE sets.id = ? OR sets.slug = ?`).get(param, param);
    }

    if (!row) {
      return res.status(404).json({ success: false, error: `Set '${param}' not found` });
    }

    // Attach tags
    const tags = db.db.prepare(`
      SELECT tags.name, tags.category 
      FROM set_tags JOIN tags ON set_tags.tag_id = tags.id 
      WHERE set_tags.set_id = ?
    `).all(row.id);

    const setDetail = {
      id: row.id,
      set_number: row.set_number,
      title: row.title,
      slug: row.slug,
      type: row.type,
      release_date: row.release_date,
      description: row.description || '',
      cover_image: row.cover_image || `/api/itc/cover/${row.set_number}`,
      photo_count: row.photo_count || 0,
      video_duration: row.video_duration || 0,
      rating: row.rating || 5.0,
      user_rating: row.user_rating,
      views: row.views || 0,
      model: {
        id: row.model_id,
        name: row.model_name,
        slug: row.model_slug,
        country: row.model_country || ''
      },
      tags: tags.map(t => ({ name: t.name, category: t.category })),
      official_url: `https://inthecrack.com/collection/${row.set_number}`
    };

    res.json({ success: true, data: setDetail });
  } catch (err) {
    console.error('[API v1] /sets/:id error:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve set details: ' + err.message });
  }
});

/**
 * GET /api/v1/performers
 * Paginated performer roster
 */
router.get('/performers', (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 24));
    const offset = (page - 1) * limit;
    const { country, search, sortBy = 'name', fields } = req.query;

    let whereConditions = [];
    let queryParams = [];

    if (country && country !== 'all') {
      whereConditions.push(`models.country = ?`);
      queryParams.push(country);
    }

    if (search) {
      whereConditions.push(`(models.name LIKE ? OR models.aliases LIKE ?)`);
      const q = `%${String(search).trim()}%`;
      queryParams.push(q, q);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    let sortCol = 'models.name ASC';
    if (sortBy === 'newest') sortCol = 'models.created_at DESC';
    else if (sortBy === 'rating') sortCol = 'models.name ASC';

    const countRow = db.db.prepare(`SELECT COUNT(*) as total FROM models ${whereClause}`).get(...queryParams);
    const total = countRow ? countRow.total : 0;
    const totalPages = Math.ceil(total / limit) || 1;

    const rows = db.db.prepare(`
      SELECT models.*, 
        (SELECT COUNT(*) FROM sets WHERE sets.model_id = models.id) as sets_count
      FROM models
      ${whereClause}
      ORDER BY ${sortCol}
      LIMIT ? OFFSET ?
    `).all(...queryParams, limit, offset);

    const data = rows.map(r => {
      const item = {
        id: r.id,
        name: r.name,
        slug: r.slug,
        country: r.country || '',
        birthdate: r.birthdate || '',
        avatar_url: r.avatar_url || '',
        banner_url: r.banner_url || '',
        measurements: r.measurements || '',
        sets_count: r.sets_count || 0
      };
      return filterFields(item, fields);
    });

    res.json({
      success: true,
      meta: {
        page,
        limit,
        total,
        totalPages
      },
      data
    });
  } catch (err) {
    console.error('[API v1] /performers error:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve performers: ' + err.message });
  }
});

/**
 * GET /api/v1/performers/:slug
 * Detailed performer profile
 */
router.get('/performers/:slug', (req, res) => {
  try {
    const slug = req.params.slug;
    const model = db.db.prepare(`SELECT * FROM models WHERE slug = ? OR id = ?`).get(slug, slug);

    if (!model) {
      return res.status(404).json({ success: false, error: `Performer '${slug}' not found` });
    }

    const sets = db.db.prepare(`
      SELECT id, set_number, title, slug, type, release_date, cover_image, photo_count, video_duration, rating
      FROM sets WHERE model_id = ? ORDER BY release_date DESC
    `).all(model.id);

    res.json({
      success: true,
      data: {
        id: model.id,
        name: model.name,
        slug: model.slug,
        bio: model.bio || '',
        country: model.country || '',
        birthdate: model.birthdate || '',
        measurements: model.measurements || '',
        aliases: model.aliases || '',
        avatar_url: model.avatar_url || '',
        banner_url: model.banner_url || '',
        sets_count: sets.length,
        sets
      }
    });
  } catch (err) {
    console.error('[API v1] /performers/:slug error:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve performer details: ' + err.message });
  }
});

/**
 * GET /api/v1/search
 * Unified multi-type search across sets and performers
 */
router.get('/search', (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.json({ success: true, data: { sets: [], performers: [] } });
    }

    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const sets = db.db.prepare(`
      SELECT sets.id, sets.set_number, sets.title, sets.slug, sets.type, sets.release_date, sets.cover_image, models.name as model_name
      FROM sets JOIN models ON sets.model_id = models.id
      WHERE sets.title LIKE ? OR sets.set_number = ? OR models.name LIKE ?
      ORDER BY sets.release_date DESC
      LIMIT ?
    `).all(`%${q}%`, parseInt(q, 10) || 0, `%${q}%`, limit);

    const performers = db.db.prepare(`
      SELECT id, name, slug, country, avatar_url
      FROM models
      WHERE name LIKE ? OR aliases LIKE ? OR country LIKE ?
      ORDER BY name ASC
      LIMIT ?
    `).all(`%${q}%`, `%${q}%`, `%${q}%`, limit);

    res.json({
      success: true,
      data: {
        query: q,
        sets,
        performers
      }
    });
  } catch (err) {
    console.error('[API v1] /search error:', err);
    res.status(500).json({ success: false, error: 'Search failed: ' + err.message });
  }
});

/**
 * GET /api/v1/vault/health
 * Vault archival completeness & telemetry metrics
 */
router.get('/vault/health', async (req, res) => {
  try {
    const catalog = await metadataSync.fetchCatalog();
    const localSets = db.db.prepare('SELECT id, set_number FROM sets').all();
    const localSetNumbers = new Set(localSets.map(s => s.set_number).filter(Boolean));

    const officialCatalogCount = (catalog && catalog.length) ? catalog.length : 2083;
    const vaultSetsCount = localSetNumbers.size;
    const coveragePct = Math.round((vaultSetsCount / officialCatalogCount) * 1000) / 10;

    res.json({
      success: true,
      data: {
        officialCatalogCount,
        vaultSetsCount,
        coveragePct,
        unarchivedCount: Math.max(0, officialCatalogCount - vaultSetsCount)
      }
    });
  } catch (err) {
    console.error('[API v1] /vault/health error:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve vault health: ' + err.message });
  }
});

module.exports = router;
