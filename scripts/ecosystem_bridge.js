/**
 * StudioSites Shared Ecosystem Bridge
 * Provides:
 *  - GET /api/ecosystem/studios (All 9 StudioSites + 20 SinglePerformers portals with live SQLite counts & port probes)
 *  - GET /api/cross-studio/performer/:slug (Cross-studio appearances & SinglePerformers solo portal deep-links)
 *  - GET /api/cross-studio/performers-index (Unified biometric roster for side-by-side silhouette comparison)
 *  - GET /js/ecosystem_bar.js (Universal Quick-Switcher Bar, Cross-Studio Badges, Biometric Comparison Modal, Unified Hotkeys)
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const { execFile } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
const llmVision = require('./llm_vision_engine');
const { attachArchiveAssistant } = require('./archive_assistant');
const { attachDynamicPortraitsRoutes } = require('./dynamic_portraits_service');
const { attachAgeTimelineRoutes } = require('./age_timeline_service');
const { attachCollectionContextRoutes } = require('./collection_context_service');
const { attachSharedClientAssets } = require('../core/server/shared_assets');

const STUDIO_SITES_ROOT = path.resolve(__dirname, '..');
const DESKTOP_ROOT = path.resolve(STUDIO_SITES_ROOT, '..');
const SINGLE_PERFORMERS_ROOT = path.join(DESKTOP_ROOT, 'SinglePerformers');

const STUDIOS = [
  {
    id: 'itc',
    folder: 'AdultSite',
    name: 'InTheCrack',
    shortName: 'ITC',
    port: 3000,
    accent: '#00e5ff',
    releaseTable: 'sets',
    performerTable: 'models',
    performerRoute: '#/models/'
  },
  {
    id: 'dd',
    folder: 'DigitalDesire',
    name: 'DigitalDesire',
    shortName: 'DD',
    port: 3001,
    accent: '#f59e0b',
    releaseTable: 'sets',
    performerTable: 'models',
    performerRoute: '#/models/'
  },
  {
    id: 'metart',
    folder: 'MetArtArchive',
    name: 'MetArt Archive',
    shortName: 'MetArt',
    port: 3002,
    accent: '#d4af37',
    releaseTable: 'sets',
    performerTable: 'models',
    performerRoute: '#/models/'
  },
  {
    id: 'twistys',
    folder: 'TwistysArchive',
    name: 'Twistys Archive',
    shortName: 'Twistys',
    port: 3003,
    accent: '#ff1493',
    releaseTable: 'sets',
    performerTable: 'models',
    performerRoute: '#/models/'
  },
  {
    id: 'gmp',
    folder: 'GiveMePink',
    name: 'GiveMePink',
    shortName: 'GMP',
    port: 3004,
    accent: '#fb7185',
    releaseTable: 'sets',
    performerTable: 'models',
    performerRoute: '#/models/'
  },
  {
    id: 'gw',
    folder: 'Girlsway',
    name: 'Girlsway',
    shortName: 'Girlsway',
    port: 3005,
    accent: '#c084fc',
    releaseTable: 'sets',
    performerTable: 'models',
    performerRoute: '#/models/'
  },
  {
    id: 'cv',
    folder: 'CinemaVault',
    name: 'CinemaVault',
    shortName: 'Cinema',
    port: 3006,
    accent: '#fbbf24',
    releaseTable: 'movies',
    performerTable: 'performers',
    performerRoute: '#/performers/'
  },
  {
    id: 'wlt',
    folder: 'WeLiveTogether',
    name: 'WeLiveTogether',
    shortName: 'WLT',
    port: 3007,
    accent: '#2dd4bf',
    releaseTable: 'scenes',
    performerTable: 'roommates',
    performerRoute: '#/roommates/'
  },
  {
    id: 'penthouse',
    folder: 'PenthouseArchive',
    name: 'Penthouse Gold',
    shortName: 'Penthouse',
    port: 3010,
    accent: '#eab308',
    releaseTable: 'photosets',
    performerTable: 'pets',
    performerRoute: '#/pets/'
  }
];

const SOLO_PERFORMERS = [
  { slug: 'jennasativa', name: 'Jenna Sativa', port: 3020 },
  { slug: 'anitapearl', name: 'Anita Pearl', port: 3021 },
  { slug: 'evalovia', name: 'Eva Lovia', port: 3022 },
  { slug: 'abigailmac', name: 'Abigail Mac', port: 3023 },
  { slug: 'miamalkova', name: 'Mia Malkova', port: 3024 },
  { slug: 'alinalopez', name: 'Alina Lopez', port: 3025 },
  { slug: 'shylajennings', name: 'Shyla Jennings', port: 3026 },
  { slug: 'kaydenkross', name: 'Kayden Kross', port: 3027 },
  { slug: 'nataliastarr', name: 'Natalia Starr', port: 3028 },
  { slug: 'jadastevens', name: 'Jada Stevens', port: 3029 },
  { slug: 'jessicajaymes', name: 'Jessica Jaymes', port: 3030 },
  { slug: 'cindyhope', name: 'Cindy Hope', port: 3031 },
  { slug: 'lexibelle', name: 'Lexi Belle', port: 3032 },
  { slug: 'terapatrick', name: 'Tera Patrick', port: 3033 },
  { slug: 'milaazul', name: 'Mila Azul', port: 3034 },
  { slug: 'alexistexas', name: 'Alexis Texas', port: 3035 },
  { slug: 'adrianachechik', name: 'Adriana Chechik', port: 3036 },
  { slug: 'zafira', name: 'Zafira', port: 3037 },
  { slug: 'angeldark', name: 'Angel Dark', port: 3038 },
  { slug: 'janacova', name: 'Jana Cova', port: 3039 }
];

function normalizeKey(str) {
  return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function checkPortOnline(port, timeoutMs = 180) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, '127.0.0.1');
  });
}

function getStudioSqlitePath(studio) {
  const p1 = path.join(STUDIO_SITES_ROOT, studio.folder, 'data', 'library.sqlite');
  if (fs.existsSync(p1)) return p1;
  const p2 = path.join(DESKTOP_ROOT, studio.folder, 'data', 'library.sqlite');
  if (fs.existsSync(p2)) return p2;
  return null;
}

function withReadOnlyDb(dbPath, fn) {
  if (!dbPath || !fs.existsSync(dbPath)) return null;
  let db = null;
  try {
    db = new DatabaseSync(dbPath, { open: true, readOnly: true });
    return fn(db);
  } catch (_) {
    return null;
  } finally {
    try { if (db) db.close(); } catch (_) {}
  }
}

let _cachedStudiosSummary = null;
let _cachedStudiosSummaryAt = 0;

function getStudiosInventorySync() {
  const now = Date.now();
  if (_cachedStudiosSummary && (now - _cachedStudiosSummaryAt) < 15000) {
    return _cachedStudiosSummary;
  }
  const results = STUDIOS.map((st) => {
    const dbPath = getStudioSqlitePath(st);
    const counts = withReadOnlyDb(dbPath, (db) => {
      let releases = 0;
      let performers = 0;
      try { releases = db.prepare(`SELECT COUNT(*) as c FROM ${st.releaseTable}`).get()?.c || 0; } catch (_) {}
      try { performers = db.prepare(`SELECT COUNT(*) as c FROM ${st.performerTable}`).get()?.c || 0; } catch (_) {}
      return { releases, performers };
    }) || { releases: 0, performers: 0 };

    return {
      ...st,
      url: `http://localhost:${st.port}`,
      releaseCount: counts.releases,
      performerCount: counts.performers
    };
  });
  _cachedStudiosSummary = results;
  _cachedStudiosSummaryAt = now;
  return results;
}

function findCrossStudioPerformer(slugOrName, currentFolder) {
  const cleanKey = normalizeKey(slugOrName);
  if (!cleanKey) return { query: slugOrName, soloPortal: null, studioAppearances: [] };

  // 1. Check Solo Performer Portals
  const matchedSolo = SOLO_PERFORMERS.find(
    p => normalizeKey(p.slug) === cleanKey || normalizeKey(p.name) === cleanKey
  );
  let soloPortal = null;
  if (matchedSolo) {
    const soloDbPath = path.join(SINGLE_PERFORMERS_ROOT, matchedSolo.slug, 'data', 'library.sqlite');
    const soloReleases = withReadOnlyDb(soloDbPath, (db) => {
      try { return db.prepare('SELECT COUNT(*) as c FROM releases').get()?.c || 0; } catch (_) {}
      try { return db.prepare('SELECT COUNT(*) as c FROM sets').get()?.c || 0; } catch (_) {}
      return 0;
    }) || 0;
    soloPortal = {
      ...matchedSolo,
      url: `http://localhost:${matchedSolo.port}`,
      releaseCount: soloReleases
    };
  }

  // 2. Check all 9 StudioSites SQLite databases
  const studioAppearances = [];
  for (const st of STUDIOS) {
    const dbPath = getStudioSqlitePath(st);
    const match = withReadOnlyDb(dbPath, (db) => {
      const rows = db.prepare(`SELECT * FROM ${st.performerTable}`).all();
      const found = rows.find(r =>
        normalizeKey(r.slug) === cleanKey ||
        normalizeKey(r.name) === cleanKey ||
        (r.aliases && normalizeKey(r.aliases).includes(cleanKey))
      );
      if (!found) return null;

      let releaseCount = found.set_count || found.scene_count || found.movie_count || 0;
      if (!releaseCount) {
        try {
          if (st.id === 'cv') {
            releaseCount = db.prepare('SELECT COUNT(*) as c FROM movie_performers WHERE performer_id = ?').get(found.id)?.c || 0;
          } else if (st.id === 'wlt') {
            releaseCount = db.prepare('SELECT COUNT(*) as c FROM scene_roommates WHERE roommate_id = ?').get(found.id)?.c || 0;
          } else if (st.id === 'penthouse') {
            releaseCount = db.prepare('SELECT COUNT(*) as c FROM photosets WHERE pet_id = ?').get(found.id)?.c || 0;
          } else {
            releaseCount = db.prepare('SELECT COUNT(*) as c FROM sets WHERE model_id = ?').get(found.id)?.c || 0;
          }
        } catch (_) {}
      }

      return {
        studioId: st.id,
        studioFolder: st.folder,
        studioName: st.name,
        shortName: st.shortName,
        port: st.port,
        accent: st.accent,
        performerName: found.name,
        performerSlug: found.slug || slugOrName,
        releaseCount,
        country: found.country || found.nationality || '',
        measurements: found.measurements || (found.bust_size ? `${found.bust_size}-24-35` : ''),
        height: found.height || '',
        isCurrent: st.folder === currentFolder,
        deepLink: `http://localhost:${st.port}/${st.performerRoute}${encodeURIComponent(found.slug || found.id)}`
      };
    });

    if (match) {
      studioAppearances.push(match);
    }
  }

  return {
    query: slugOrName,
    soloPortal,
    studioAppearances
  };
}

let _cachedPerformersIndex = null;
let _cachedPerformersIndexAt = 0;

function getUnifiedPerformersIndex() {
  const now = Date.now();
  if (_cachedPerformersIndex && (now - _cachedPerformersIndexAt) < 20000) {
    return _cachedPerformersIndex;
  }

  const byKey = new Map();
  for (const st of STUDIOS) {
    const dbPath = getStudioSqlitePath(st);
    withReadOnlyDb(dbPath, (db) => {
      let rows = [];
      try { rows = db.prepare(`SELECT * FROM ${st.performerTable} LIMIT 250`).all(); } catch (_) {}
      for (const r of rows) {
        if (!r || !r.name) continue;
        const key = normalizeKey(r.name);
        if (!key) continue;
        const meas = r.measurements || (r.bust_size ? `${r.bust_size}-${r.waist || 24}-${r.hips || 35}` : '34C-24-35');
        const existing = byKey.get(key);
        if (!existing) {
          byKey.set(key, {
            key,
            name: r.name,
            slug: r.slug || key,
            country: r.country || r.nationality || 'International',
            height: r.height || '168 cm (5\'6")',
            weight: r.weight || '54 kg (119 lbs)',
            measurements: meas,
            cup_size: r.cup_size || r.bust_size || '',
            bust_type: r.bust_type || 'Natural',
            hair_color: r.hair_color || '',
            eye_color: r.eye_color || '',
            studios: [{ id: st.id, name: st.shortName, port: st.port, accent: st.accent }]
          });
        } else {
          if (!existing.studios.some(s => s.id === st.id)) {
            existing.studios.push({ id: st.id, name: st.shortName, port: st.port, accent: st.accent });
          }
          if ((!existing.measurements || existing.measurements === '34C-24-35') && r.measurements) {
            existing.measurements = r.measurements;
          }
          if ((!existing.height || existing.height.startsWith('168')) && r.height) {
            existing.height = r.height;
          }
        }
      }
    });
  }

  const list = Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name));
  _cachedPerformersIndex = list;
  _cachedPerformersIndexAt = now;
  return list;
}

function getStudioMeta(folder) {
  return STUDIOS.find(s => s.folder === folder) || STUDIOS[0];
}

function getStudioReleasesSample(folder, limit = 60) {
  const st = getStudioMeta(folder);
  const dbPath = getStudioSqlitePath(st);
  return withReadOnlyDb(dbPath, (db) => {
    let rows = [];
    try {
      rows = db.prepare(`SELECT * FROM ${st.releaseTable} ORDER BY COALESCE(shoot_date, release_date, id) DESC LIMIT ?`).all(limit);
    } catch (_) {
      try { rows = db.prepare(`SELECT * FROM ${st.releaseTable} LIMIT ?`).all(limit); } catch (__) {}
    }

    let perfMap = new Map();
    try {
      const perfs = db.prepare(`SELECT id, name, slug FROM ${st.performerTable}`).all();
      for (const p of perfs) perfMap.set(p.id, p.name);
    } catch (_) {}

    return rows.map(r => {
      const perfId = r.model_id || r.pet_id || r.performer_id || r.roommate_id;
      const performerName = r.model_name || r.pet_name || r.performer_name || perfMap.get(perfId) || st.shortName + ' Performer';
      return {
        id: r.id,
        slug: r.slug || String(r.id),
        title: r.title || `Release #${r.id}`,
        performer: performerName,
        date: r.shoot_date || r.release_date || '',
        resolution: r.resolution || '4K UHD',
        duration: r.video_duration || r.duration || 0,
        cover: r.cover_image || r.poster_image || r.cover_path || r.thumb_path || '',
        description: r.description || r.synopsis || ''
      };
    });
  }) || [];
}

function lookupStudioReleaseRecord(folder, releaseIdOrSlug) {
  const st = getStudioMeta(folder);
  const dbPath = getStudioSqlitePath(st);
  return withReadOnlyDb(dbPath, (db) => {
    let row = null;
    try {
      row = db.prepare(`SELECT * FROM ${st.releaseTable} WHERE id = ? OR slug = ? LIMIT 1`).get(releaseIdOrSlug, releaseIdOrSlug);
    } catch (_) {}
    if (!row) {
      try {
        row = db.prepare(`SELECT * FROM ${st.releaseTable} LIMIT 1`).get();
      } catch (_) {}
    }
    if (!row) return null;

    let performerName = row.model_name || row.pet_name || row.performer_name || '';
    let performerRow = null;
    const perfId = row.model_id || row.pet_id || row.performer_id || row.roommate_id;
    if (perfId) {
      try {
        performerRow = db.prepare(`SELECT * FROM ${st.performerTable} WHERE id = ?`).get(perfId);
        if (!performerName && performerRow?.name) performerName = performerRow.name;
      } catch (_) {}
    }
    if (!performerRow && performerName) {
      try {
        performerRow = db.prepare(`SELECT * FROM ${st.performerTable} WHERE name = ? LIMIT 1`).get(performerName);
      } catch (_) {}
    }

    let biometrics = '';
    if (performerRow) {
      const h = performerRow.height ? `${performerRow.height}` : '168 cm';
      const m = performerRow.measurements || (performerRow.bust_size ? `${performerRow.bust_size}-24-35` : '34C-24-35');
      const cup = performerRow.cup_size || performerRow.bust_size || '';
      biometrics = `${h} • ${m}${cup ? ` (${cup})` : ''}`;
    }

    let tags = [];
    try {
      tags = db.prepare(`
        SELECT t.name, COALESCE(t.category, 'general') as category
        FROM tags t
        JOIN set_tags st ON t.id = st.tag_id
        WHERE st.set_id = ?
      `).all(row.id);
    } catch (_) {}

    return {
      studioMeta: st,
      row,
      performerRow,
      performerName: performerName || 'Featured Performer',
      biometrics,
      tags
    };
  });
}

function saveReleaseDescriptionToStudioDb(folder, releaseId, newText, tagsList = null) {
  const st = getStudioMeta(folder);
  const dbPath = getStudioSqlitePath(st);
  if (!dbPath || !fs.existsSync(dbPath) || !releaseId) return false;
  let db = null;
  try {
    db = new DatabaseSync(dbPath);
    if (typeof newText === 'string' && newText.trim()) {
      const descCol = st.id === 'cv' ? 'synopsis' : 'description';
      db.prepare(`UPDATE ${st.releaseTable} SET ${descCol} = ? WHERE id = ? OR slug = ?`).run(newText, releaseId, releaseId);
    }
    if (Array.isArray(tagsList) && tagsList.length > 0) {
      try {
        const relRow = db.prepare(`SELECT id FROM ${st.releaseTable} WHERE id = ? OR slug = ? LIMIT 1`).get(releaseId, releaseId);
        const numericId = relRow ? relRow.id : releaseId;
        db.exec(`CREATE TABLE IF NOT EXISTS tags (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, slug TEXT, category TEXT DEFAULT 'ai')`);
        db.exec(`CREATE TABLE IF NOT EXISTS set_tags (set_id INTEGER, tag_id INTEGER, PRIMARY KEY (set_id, tag_id))`);
        for (const rawTag of tagsList) {
          const cleanName = String(rawTag || '').trim();
          if (!cleanName) continue;
          const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          db.prepare(`INSERT OR IGNORE INTO tags (name, slug) VALUES (?, ?)`).run(cleanName, slug);
          const tagRow = db.prepare(`SELECT id FROM tags WHERE name = ? LIMIT 1`).get(cleanName);
          if (tagRow && numericId) {
            db.prepare(`INSERT OR IGNORE INTO set_tags (set_id, tag_id) VALUES (?, ?)`).run(numericId, tagRow.id);
          }
        }
      } catch (_) {}
    }
    return true;
  } catch (_) {
    return false;
  } finally {
    try { if (db) db.close(); } catch (_) {}
  }
}

function getStudioConfigPath(folder) {
  return process.env.CONFIG_PATH || path.join(STUDIO_SITES_ROOT, folder, 'config.json');
}

function readStudioAiConfig(folder) {
  try {
    const cfgPath = getStudioConfigPath(folder);
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      return parsed.ai || {};
    }
  } catch (_) {}
  return {};
}

function writeStudioAiConfig(folder, partialAi = {}) {
  try {
    const cfgPath = getStudioConfigPath(folder);
    let parsed = {};
    if (fs.existsSync(cfgPath)) {
      parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    }
    parsed.ai = { ...(parsed.ai || {}), ...partialAi };
    fs.writeFileSync(cfgPath, JSON.stringify(parsed, null, 2), 'utf8');
    return parsed.ai;
  } catch (_) {
    return partialAi;
  }
}

function attachEcosystemBridge(app, options = {}) {
  const currentFolder = options.folder || path.basename(path.resolve(__dirname, '..'));

  app.get('/api/ecosystem/studios', async (req, res) => {
    try {
      const studiosBase = getStudiosInventorySync();
      const studios = await Promise.all(
        studiosBase.map(async (st) => ({
          ...st,
          isCurrent: st.folder === currentFolder,
          online: await checkPortOnline(st.port, 140)
        }))
      );
      const soloPortals = await Promise.all(
        SOLO_PERFORMERS.map(async (sp) => ({
          ...sp,
          url: `http://localhost:${sp.port}`,
          online: await checkPortOnline(sp.port, 90)
        }))
      );
      res.json({
        currentStudio: currentFolder,
        studios,
        soloPortals
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/cross-studio/performer/:slug', async (req, res) => {
    try {
      const target = req.query.name || req.params.slug;
      const result = findCrossStudioPerformer(target, currentFolder);
      if (result.soloPortal) {
        result.soloPortal.online = await checkPortOnline(result.soloPortal.port, 120);
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/cross-studio/performers-index', (req, res) => {
    try {
      res.json({ performers: getUnifiedPerformersIndex() });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // =========================================================================
  // UNIFIED LOCAL LLM & MULTIMODAL VISION ROUTES (ALL 9 STUDIOS)
  // =========================================================================
  const handleModelDiscovery = async (req, res) => {
    try {
      const aiCfg = readStudioAiConfig(currentFolder);
      const rawUrl = String(req.query.url || aiCfg.ollamaUrl || 'http://localhost:11434').trim();
      const targetUrl = llmVision.validateLocalLlmUrl(rawUrl);
      if (!targetUrl) {
        return res.status(400).json({
          success: false,
          online: false,
          models: [],
          modelDetails: [],
          error: 'Invalid endpoint URL: only local Ollama/LM Studio hosts are permitted'
        });
      }
      const discovery = await llmVision.discoverLocalModels(targetUrl);
      const persona = llmVision.resolveStudioPersona(req.query.persona || aiCfg.personaId || currentFolder);
      res.json({
        success: true,
        studio: currentFolder,
        url: targetUrl,
        currentModel: aiCfg.ollamaModel || 'llama3.2-vision:11b',
        modelTiers: llmVision.MODEL_TIERS,
        personaPreset: persona,
        allPersonas: llmVision.STUDIO_PERSONA_PRESETS,
        ...discovery
      });
    } catch (err) {
      res.status(500).json({ success: false, online: false, models: [], modelDetails: [], error: err.message });
    }
  };

  app.get('/api/ai/models', handleModelDiscovery);
  app.get('/api/config/ai/ollama-models', handleModelDiscovery);

  app.get('/api/ai/personas', (req, res) => {
    const aiCfg = readStudioAiConfig(currentFolder);
    const activePersona = llmVision.resolveStudioPersona(req.query.persona || aiCfg.personaId || currentFolder);
    res.json({
      success: true,
      currentStudio: currentFolder,
      activePersona,
      personas: llmVision.STUDIO_PERSONA_PRESETS
    });
  });

  app.post('/api/ai/config', (req, res) => {
    try {
      const { ollamaUrl, ollamaModel, personaId, templateId, customFocus, taggingRules } = req.body || {};
      let validatedOllamaUrl;
      if (ollamaUrl) {
        validatedOllamaUrl = llmVision.validateLocalLlmUrl(String(ollamaUrl).trim());
        if (!validatedOllamaUrl) {
          return res.status(400).json({ success: false, error: 'Invalid Ollama URL: only local hosts are permitted' });
        }
      }
      const updated = writeStudioAiConfig(currentFolder, {
        ...(validatedOllamaUrl ? { ollamaUrl: validatedOllamaUrl } : {}),
        ...(ollamaModel ? { ollamaModel: String(ollamaModel).trim() } : {}),
        ...(personaId ? { personaId: String(personaId).trim() } : {}),
        ...(templateId ? { templateId: String(templateId).trim() } : {}),
        ...(customFocus !== undefined ? { customFocus: String(customFocus).trim() } : {}),
        ...(taggingRules ? { taggingRules } : {})
      });
      res.json({ success: true, ai: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/ai/templates', (req, res) => {
    try {
      const aiCfg = readStudioAiConfig(currentFolder);
      const customTemplates = aiCfg.customTemplates || {};
      const allTemplates = {
        ...llmVision.EDITORIAL_TEMPLATES,
        ...customTemplates
      };
      const activeTemplateId = aiCfg.templateId || 'standard_editorial';
      const taggingRules = {
        ...llmVision.DEFAULT_TAGGING_RULES,
        ...(aiCfg.taggingRules || {})
      };
      res.json({
        ok: true,
        success: true,
        studio: currentFolder,
        activeTemplateId,
        customFocus: aiCfg.customFocus || '',
        builtInTemplates: llmVision.EDITORIAL_TEMPLATES,
        customTemplates,
        templates: allTemplates,
        taggingRules
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/ai/templates', (req, res) => {
    try {
      const body = req.body || {};
      const aiCfg = readStudioAiConfig(currentFolder);
      const customTemplates = { ...(aiCfg.customTemplates || {}) };

      if (body.template && body.template.id) {
        const t = body.template;
        const cleanId = String(t.id).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
        customTemplates[cleanId] = {
          id: cleanId,
          name: String(t.name || cleanId).trim(),
          shortDesc: String(t.shortDesc || 'Custom user editorial prompt template').trim(),
          lengthPreset: String(t.lengthPreset || 'medium'),
          promptTemplate: String(t.promptTemplate || '').trim(),
          isCustom: true
        };
      }

      const nextTaggingRules = body.taggingRules
        ? { ...llmVision.DEFAULT_TAGGING_RULES, ...(aiCfg.taggingRules || {}), ...body.taggingRules }
        : (aiCfg.taggingRules || llmVision.DEFAULT_TAGGING_RULES);

      const updated = writeStudioAiConfig(currentFolder, {
        customTemplates,
        ...(body.activeTemplateId ? { templateId: String(body.activeTemplateId).trim() } : {}),
        ...(body.customFocus !== undefined ? { customFocus: String(body.customFocus).trim() } : {}),
        taggingRules: nextTaggingRules
      });

      res.json({
        ok: true,
        success: true,
        studio: currentFolder,
        activeTemplateId: updated.templateId || 'standard_editorial',
        customFocus: updated.customFocus || '',
        templates: { ...llmVision.EDITORIAL_TEMPLATES, ...customTemplates },
        customTemplates,
        taggingRules: updated.taggingRules
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete('/api/ai/templates/:id', (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const aiCfg = readStudioAiConfig(currentFolder);
      const customTemplates = { ...(aiCfg.customTemplates || {}) };
      delete customTemplates[id];
      const nextActive = aiCfg.templateId === id ? 'standard_editorial' : (aiCfg.templateId || 'standard_editorial');
      const updated = writeStudioAiConfig(currentFolder, {
        customTemplates,
        templateId: nextActive
      });
      res.json({
        ok: true,
        success: true,
        activeTemplateId: updated.templateId,
        templates: { ...llmVision.EDITORIAL_TEMPLATES, ...customTemplates },
        customTemplates
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get('/api/ai/releases-sample', (req, res) => {
    try {
      const limit = Math.min(120, Math.max(5, parseInt(req.query.limit || '50', 10) || 50));
      const releases = getStudioReleasesSample(currentFolder, limit);
      res.json({ success: true, studio: currentFolder, count: releases.length, releases });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/ai/vision-inspect', async (req, res) => {
    try {
      const body = req.body || {};
      const aiCfg = readStudioAiConfig(currentFolder);
      const endpointUrl = body.endpointUrl || body.ollamaUrl || aiCfg.ollamaUrl || 'http://localhost:11434';
      const model = body.model || body.ollamaModel || aiCfg.ollamaModel || 'llama3.2-vision:11b';
      const personaId = body.personaId || aiCfg.personaId || currentFolder;
      const templateId = body.templateId || aiCfg.templateId || 'standard_editorial';
      const customPromptTemplate = body.customPromptTemplate || aiCfg.customTemplates?.[templateId]?.promptTemplate || '';
      const customFocus = body.customFocus !== undefined ? body.customFocus : (aiCfg.customFocus || '');
      const taggingRules = {
        ...llmVision.DEFAULT_TAGGING_RULES,
        ...(aiCfg.taggingRules || {}),
        ...(body.taggingRules || {})
      };

      const lookup = lookupStudioReleaseRecord(currentFolder, body.releaseId || body.slug || '');
      const releaseRow = lookup?.row || {
        id: body.releaseId || 'preview',
        title: body.title || 'Studio Feature Release',
        resolution: '4K UHD'
      };
      const performerName = body.performerName || lookup?.performerName || 'Featured Performer';
      const tags = lookup?.tags || [];
      const imagePathOrUrl = body.imageUrl || releaseRow.cover_image || releaseRow.poster_image || '';
      const biometrics = body.biometrics || lookup?.biometrics || '';
      const intimateProfile = body.intimateProfile || 'Smooth grooming, balanced contour symmetry';
      const bodyMods = body.bodyMods || 'Unadorned natural skin';

      const report = await llmVision.inspectReleaseVision({
        studioFolder: currentFolder,
        personaId,
        templateId,
        customPromptTemplate,
        customFocus,
        taggingRules,
        biometrics,
        intimateProfile,
        bodyMods,
        release: releaseRow,
        performerName,
        tags,
        imagePathOrUrl,
        endpointUrl,
        model
      });

      let savedToDb = false;
      if (body.saveToDb && releaseRow.id && report.visionAnalysis?.editorialSynopsis) {
        savedToDb = saveReleaseDescriptionToStudioDb(
          currentFolder,
          releaseRow.id,
          report.visionAnalysis.editorialSynopsis,
          report.visionAnalysis.suggestedTags
        );
      }

      res.json({ ...report, savedToDb });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/ai/generate-editorial', async (req, res) => {
    try {
      const body = req.body || {};
      const aiCfg = readStudioAiConfig(currentFolder);
      const endpointUrl = body.endpointUrl || body.ollamaUrl || aiCfg.ollamaUrl || 'http://localhost:11434';
      const model = body.model || body.ollamaModel || aiCfg.ollamaModel || 'llama3.2-vision:11b';
      const personaId = body.personaId || aiCfg.personaId || currentFolder;
      const templateId = body.templateId || aiCfg.templateId || 'standard_editorial';
      const customPromptTemplate = body.customPromptTemplate || aiCfg.customTemplates?.[templateId]?.promptTemplate || '';
      const customFocus = body.customFocus !== undefined ? body.customFocus : (aiCfg.customFocus || '');
      const taggingRules = {
        ...llmVision.DEFAULT_TAGGING_RULES,
        ...(aiCfg.taggingRules || {}),
        ...(body.taggingRules || {})
      };

      const lookup = lookupStudioReleaseRecord(currentFolder, body.releaseId || body.slug || '');
      const releaseRow = lookup?.row || {
        id: body.releaseId || 'preview',
        title: body.title || 'Studio Feature Release',
        resolution: '4K UHD'
      };
      const performerName = body.performerName || lookup?.performerName || 'Featured Performer';
      const tags = lookup?.tags || [];
      const biometrics = body.biometrics || lookup?.biometrics || '';
      const intimateProfile = body.intimateProfile || 'Smooth grooming, balanced contour symmetry';
      const bodyMods = body.bodyMods || 'Unadorned natural skin';

      const description = await llmVision.generateDescription({
        set: releaseRow,
        performerName,
        tags,
        videoDuration: releaseRow.video_duration || releaseRow.duration || 0,
        resolution: releaseRow.resolution || '4K UHD',
        studio: currentFolder,
        personaId,
        templateId,
        customPromptTemplate,
        customFocus,
        biometrics,
        intimateProfile,
        bodyMods,
        config: {
          ollamaUrl: endpointUrl,
          ollamaModel: model,
          customTemplates: aiCfg.customTemplates || {}
        }
      });

      const suggestedTags = llmVision.formatTagsWithRules(
        tags.map(t => t.name || t.humanName).filter(Boolean),
        taggingRules,
        {
          biometricsTag: biometrics ? 'hourglass_proportions' : 'athletic_contour',
          intimateTag: intimateProfile.split(',')[0],
          customFocus
        }
      );

      let savedToDb = false;
      if (body.saveToDb !== false && releaseRow.id) {
        savedToDb = saveReleaseDescriptionToStudioDb(currentFolder, releaseRow.id, description, suggestedTags);
      }

      res.json({
        success: true,
        studio: currentFolder,
        releaseId: releaseRow.id,
        title: releaseRow.title,
        performerName,
        templateId,
        persona: llmVision.resolveStudioPersona(personaId),
        description,
        suggestedTags,
        savedToDb
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/ai/save-editorial', (req, res) => {
    try {
      const { releaseId, description, tags } = req.body || {};
      if (!releaseId || (typeof description !== 'string' && !Array.isArray(tags))) {
        return res.status(400).json({ success: false, error: 'releaseId and description or tags are required' });
      }
      const saved = saveReleaseDescriptionToStudioDb(
        currentFolder,
        releaseId,
        typeof description === 'string' ? description.trim() : '',
        Array.isArray(tags) ? tags : null
      );
      res.json({ ok: saved, success: saved, studio: currentFolder, releaseId, savedToDb: saved, tagsSaved: Array.isArray(tags) ? tags.length : 0 });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/ai/embeddings', async (req, res) => {
    try {
      const body = req.body || {};
      const aiCfg = readStudioAiConfig(currentFolder);
      const endpointUrl = body.endpointUrl || aiCfg.ollamaUrl || 'http://localhost:11434';
      const model = body.model || 'nomic-embed-text';
      const embedding = await llmVision.generateEmbeddings({
        ollamaUrl: endpointUrl,
        model,
        text: body.text || ''
      });
      res.json({
        success: true,
        model,
        dimensions: embedding.length,
        embedding
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // FIRST-RUN SETUP & BASIC CONFIG WIZARD ENDPOINTS (ALL 9 STUDIOS)
  // =========================================================================
  app.post('/api/setup/validate-path', (req, res) => {
    try {
      const rawPath = String(req.body?.path || '').trim();
      if (!rawPath) {
        return res.json({ valid: false, exists: false, message: 'Path is empty' });
      }
      const resolved = path.isAbsolute(rawPath)
        ? rawPath
        : path.resolve(STUDIO_SITES_ROOT, currentFolder, rawPath);
      const exists = fs.existsSync(resolved);
      const isDir = exists ? fs.statSync(resolved).isDirectory() : false;
      let itemCount = 0;
      if (isDir) {
        try { itemCount = fs.readdirSync(resolved).length; } catch (_) {}
      }
      res.json({
        valid: isDir,
        exists,
        resolvedPath: resolved,
        itemCount,
        message: isDir ? `Folder found (${itemCount} entries)` : (exists ? 'Path is a file, not a folder' : 'Folder does not exist yet (will be created)')
      });
    } catch (err) {
      res.status(500).json({ valid: false, error: err.message });
    }
  });

  app.get('/api/setup/status', (req, res) => {
    try {
      const cfgPath = getStudioConfigPath(currentFolder);
      let cfg = {};
      if (fs.existsSync(cfgPath)) {
        cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      }
      const st = getStudioMeta(currentFolder);
      const dbPath = process.env.DB_PATH || (process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'library.sqlite') : getStudioSqlitePath(st));
      const releaseCount = withReadOnlyDb(dbPath, (db) => {
        try { return db.prepare(`SELECT COUNT(*) as c FROM ${st.releaseTable}`).get()?.c || 0; } catch (_) { return 0; }
      }) || 0;
      const setupCompleted = Boolean(cfg.setupCompleted);
      const defaultMedia = process.env.MEDIA_DIR || './media';
      res.json({
        success: true,
        studio: currentFolder,
        studioName: st.name,
        setupCompleted,
        enableDemoData: Boolean(cfg.enableDemoData),
        mediaPath: cfg.mediaPaths?.[0]?.path || defaultMedia,
        autoWatch: cfg.scanner?.autoWatch !== false,
        autoSync: cfg.metadata?.autoSyncOnStartup !== false,
        autostart: isAutostartEnabledSync(currentFolder, cfg),
        notificationsEnabled: cfg.notifications?.enabled !== false,
        permalinkPreset: cfg.permalinks?.preset || 'numeric_slug',
        theme: cfg.theme || 'theme-nexora',
        biometricUnit: cfg.biometricUnit || 'metric',
        releaseCount
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/setup/complete', async (req, res) => {
    try {
      const {
        enableDemoData,
        mediaPath,
        autoWatch,
        autoSync,
        autostart,
        notificationsEnabled,
        permalinkPreset,
        theme,
        biometricUnit
      } = req.body || {};

      const cfgPath = getStudioConfigPath(currentFolder);
      let cfg = {};
      if (fs.existsSync(cfgPath)) {
        cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      }

      cfg.setupCompleted = true;
      cfg.enableDemoData = Boolean(enableDemoData);

      if (typeof mediaPath === 'string' && mediaPath.trim()) {
        if (!Array.isArray(cfg.mediaPaths) || cfg.mediaPaths.length === 0) {
          cfg.mediaPaths = [{ id: 'primary', name: 'Default Media Folder', path: mediaPath.trim(), enabled: true, watch: true }];
        } else {
          cfg.mediaPaths[0].path = mediaPath.trim();
          cfg.mediaPaths[0].enabled = true;
        }
      }

      cfg.scanner = { ...(cfg.scanner || {}), autoWatch: autoWatch !== false };
      cfg.metadata = { ...(cfg.metadata || {}), autoSyncOnStartup: autoSync !== false };
      if (typeof autostart === 'boolean') {
        cfg.autostart = autostart;
        await applySystemAutostart(currentFolder, autostart).catch(() => {});
      }
      cfg.notifications = {
        ...(cfg.notifications || {}),
        enabled: notificationsEnabled !== false
      };
      if (permalinkPreset) {
        cfg.permalinks = { ...(cfg.permalinks || {}), preset: String(permalinkPreset) };
      }
      if (theme) cfg.theme = String(theme);
      if (biometricUnit) cfg.biometricUnit = String(biometricUnit);

      const dir = path.dirname(cfgPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
      res.json({ success: true, setupCompleted: true, config: cfg });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // CROSS-PLATFORM AUTOSTART & NATIVE DESKTOP NOTIFICATIONS (ALL 9 STUDIOS)
  // =========================================================================
  function getAutostartMeta(folder) {
    const st = getStudioMeta(folder);
    const appId = process.env.STUDIOSITES_APP_ID || st.id || folder.toLowerCase();
    const appName = process.env.STUDIOSITES_APP_NAME || st.name || folder;
    const exePath = process.env.STUDIOSITES_EXE_PATH || process.execPath;
    const isDocker = fs.existsSync('/.dockerenv') && process.env.DOCKER !== 'false';
    return { appId, appName, exePath, isDocker, platform: process.platform };
  }

  function getLinuxAutostartFile(appId) {
    const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
    return path.join(xdg, 'autostart', `studiosites-${appId}.desktop`);
  }

  function isAutostartEnabledSync(folder, cfg = {}) {
    const meta = getAutostartMeta(folder);
    if (meta.platform === 'linux') {
      if (fs.existsSync(getLinuxAutostartFile(meta.appId))) return true;
    }
    return Boolean(cfg.autostart);
  }

  function applySystemAutostart(folder, enabled) {
    return new Promise((resolve) => {
      const meta = getAutostartMeta(folder);
      if (meta.isDocker) {
        return resolve({ ok: true, supported: false, reason: 'Managed by Docker restart policy' });
      }
      if (meta.platform === 'linux') {
        try {
          const desktopFile = getLinuxAutostartFile(meta.appId);
          if (enabled) {
            fs.mkdirSync(path.dirname(desktopFile), { recursive: true });
            const content = [
              '[Desktop Entry]',
              'Type=Application',
              `Name=${meta.appName}`,
              `Exec="${meta.exePath}"`,
              'Terminal=false',
              'X-GNOME-Autostart-enabled=true'
            ].join('\n') + '\n';
            fs.writeFileSync(desktopFile, content, 'utf8');
          } else if (fs.existsSync(desktopFile)) {
            fs.unlinkSync(desktopFile);
          }
          return resolve({ ok: true, supported: true, platform: 'linux', path: desktopFile });
        } catch (err) {
          return resolve({ ok: false, supported: true, error: err.message });
        }
      }
      if (meta.platform === 'win32') {
        const regKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
        const valName = `StudioSites_${meta.appId}`;
        const args = enabled
          ? ['add', regKey, '/v', valName, '/t', 'REG_SZ', '/d', `"${meta.exePath}"`, '/f']
          : ['delete', regKey, '/v', valName, '/f'];
        execFile('reg.exe', args, { windowsHide: true }, (err) => {
          resolve({ ok: !err || !enabled, supported: true, platform: 'win32', key: valName });
        });
        return;
      }
      resolve({ ok: true, supported: false, platform: meta.platform });
    });
  }

  app.get('/api/setup/autostart', (req, res) => {
    try {
      const cfgPath = getStudioConfigPath(currentFolder);
      let cfg = {};
      if (fs.existsSync(cfgPath)) cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      const meta = getAutostartMeta(currentFolder);
      res.json({
        ok: true,
        supported: !meta.isDocker,
        platform: meta.platform,
        enabled: isAutostartEnabledSync(currentFolder, cfg)
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/setup/autostart', async (req, res) => {
    try {
      const enabled = Boolean(req.body?.enabled);
      const cfgPath = getStudioConfigPath(currentFolder);
      let cfg = {};
      if (fs.existsSync(cfgPath)) cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      cfg.autostart = enabled;
      fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
      fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
      const result = await applySystemAutostart(currentFolder, enabled);
      res.json({ ok: true, enabled, ...result });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  function dispatchNativeOsNotification(title, body) {
    const cleanTitle = String(title || 'StudioSites').replace(/[\r\n\0]+/g, ' ').slice(0, 120);
    const cleanBody = String(body || '').replace(/[\r\n\0]+/g, ' ').slice(0, 260);
    if (process.platform === 'linux') {
      execFile('notify-send', ['-a', 'StudioSites', '--', cleanTitle, cleanBody], () => {});
    } else if (process.platform === 'win32') {
      const psScript = [
        'Add-Type -AssemblyName System.Windows.Forms;',
        '$n = New-Object System.Windows.Forms.NotifyIcon;',
        '$n.Icon = [System.Drawing.SystemIcons]::Information;',
        '$n.Visible = $true;',
        '$n.ShowBalloonTip(4000, $env:SS_NOTIF_TITLE, $env:SS_NOTIF_BODY, [System.Windows.Forms.ToolTipIcon]::Info);',
        'Start-Sleep -Milliseconds 4200; $n.Dispose();'
      ].join(' ');
      execFile(
        'powershell.exe',
        ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', psScript],
        {
          windowsHide: true,
          env: { ...process.env, SS_NOTIF_TITLE: cleanTitle, SS_NOTIF_BODY: cleanBody }
        },
        () => {}
      );
    }
  }

  app.get('/api/notifications/config', (req, res) => {
    try {
      const cfgPath = getStudioConfigPath(currentFolder);
      let cfg = {};
      if (fs.existsSync(cfgPath)) cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      res.json({
        ok: true,
        notifications: {
          enabled: cfg.notifications?.enabled !== false,
          onNewMedia: cfg.notifications?.onNewMedia !== false,
          onBatchAi: cfg.notifications?.onBatchAi !== false,
          onMetadataSync: cfg.notifications?.onMetadataSync !== false
        }
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/notifications/config', (req, res) => {
    try {
      const cfgPath = getStudioConfigPath(currentFolder);
      let cfg = {};
      if (fs.existsSync(cfgPath)) cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      cfg.notifications = {
        enabled: req.body?.enabled !== false,
        onNewMedia: req.body?.onNewMedia !== false,
        onBatchAi: req.body?.onBatchAi !== false,
        onMetadataSync: req.body?.onMetadataSync !== false
      };
      fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
      fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
      res.json({ ok: true, notifications: cfg.notifications });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/notifications/send', (req, res) => {
    try {
      const { title, body } = req.body || {};
      const cfgPath = getStudioConfigPath(currentFolder);
      let cfg = {};
      if (fs.existsSync(cfgPath)) cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (cfg.notifications?.enabled === false) {
        return res.json({ ok: true, dispatched: false, reason: 'disabled' });
      }
      dispatchNativeOsNotification(title || `${getStudioMeta(currentFolder).name}`, body || 'Notification');
      res.json({ ok: true, dispatched: true, platform: process.platform });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // =========================================================================
  // REAL-PHOTO SILHOUETTE ZONES & AUTO-CLASSIFICATION (ALL 9 STUDIOS)
  // =========================================================================
  function getStudioZonesFile(folder) {
    const dataDir = process.env.DATA_DIR || path.join(STUDIO_SITES_ROOT, folder, 'data');
    if (!fs.existsSync(dataDir)) {
      try { fs.mkdirSync(dataDir, { recursive: true }); } catch (_) {}
    }
    return path.join(dataDir, 'silhouette_zones.json');
  }

  function readStudioZonesMap(folder) {
    try {
      const p = getStudioZonesFile(folder);
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf8')) || {};
      }
    } catch (_) {}
    return {};
  }

  function writeStudioZonesMap(folder, map) {
    try {
      const p = getStudioZonesFile(folder);
      fs.writeFileSync(p, JSON.stringify(map, null, 2), 'utf8');
      return true;
    } catch (_) {
      return false;
    }
  }

  app.get('/api/silhouette/zones/:slug', (req, res) => {
    try {
      const slug = String(req.params.slug || '').trim();
      const map = readStudioZonesMap(currentFolder);
      const entry = map[slug] || {};

      // Fallback fullBodyFront to performer avatar if unset
      let avatarFallback = '';
      const st = getStudioMeta(currentFolder);
      const dbPath = process.env.DB_PATH || (process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'library.sqlite') : getStudioSqlitePath(st));
      withReadOnlyDb(dbPath, (db) => {
        try {
          const row = db.prepare(`SELECT avatar_url, banner_url FROM ${st.performerTable} WHERE slug = ? OR CAST(id AS TEXT) = ? LIMIT 1`).get(slug, slug);
          if (row) avatarFallback = row.avatar_url || row.banner_url || '';
        } catch (_) {}
      });

      res.json({
        ok: true,
        success: true,
        studio: currentFolder,
        slug,
        zones: {
          fullBodyFront: entry.fullBodyFront || (avatarFallback ? { imageUrl: avatarFallback, source: 'avatar' } : null),
          fullBodyBack: entry.fullBodyBack || null,
          bust: entry.bust || null,
          thighs: entry.thighs || null,
          intimateResting: entry.intimateResting || entry.intimate || null,
          intimateSpread: entry.intimateSpread || null
        }
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/silhouette/zones/:slug', (req, res) => {
    try {
      const slug = String(req.params.slug || '').trim();
      let { zone, imageUrl, source } = req.body || {};
      if (zone === 'intimate') zone = 'intimateResting';
      const validZones = ['fullBodyFront', 'fullBodyBack', 'bust', 'thighs', 'intimateResting', 'intimateSpread'];
      if (!slug || !validZones.includes(zone)) {
        return res.status(400).json({ success: false, error: 'Valid slug and zone are required' });
      }
      const map = readStudioZonesMap(currentFolder);
      if (!map[slug]) map[slug] = {};
      if (!imageUrl) {
        delete map[slug][zone];
      } else {
        map[slug][zone] = {
          imageUrl: String(imageUrl).trim(),
          source: source || 'manual',
          updatedAt: new Date().toISOString()
        };
      }
      writeStudioZonesMap(currentFolder, map);
      res.json({ ok: true, success: true, slug, zones: map[slug] });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/silhouette/auto-classify/:slug', async (req, res) => {
    try {
      const slug = String(req.params.slug || '').trim();
      const st = getStudioMeta(currentFolder);
      const dbPath = process.env.DB_PATH || (process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'library.sqlite') : getStudioSqlitePath(st));
      const map = readStudioZonesMap(currentFolder);
      if (!map[slug]) map[slug] = {};

      const candidates = [];
      let avatarUrl = '';
      withReadOnlyDb(dbPath, (db) => {
        try {
          const perf = db.prepare(`SELECT id, name, slug, avatar_url, banner_url FROM ${st.performerTable} WHERE slug = ? OR CAST(id AS TEXT) = ? LIMIT 1`).get(slug, slug);
          if (!perf) return;
          avatarUrl = perf.avatar_url || '';
          if (perf.avatar_url) candidates.push({ url: perf.avatar_url, width: 600, height: 900, tags: 'full_body standing portrait' });
          if (perf.banner_url) candidates.push({ url: perf.banner_url, width: 1200, height: 600, tags: 'upper_body breasts cleavage' });

          // Collect set covers & media items with tags
          const sets = db.prepare(`
            SELECT s.id, s.cover_image, s.title
            FROM ${st.releaseTable} s
            WHERE s.model_id = ? OR s.slug LIKE ?
            LIMIT 12
          `).all(perf.id, `%${perf.slug}%`);

          for (const s of sets) {
            let tagText = String(s.title || '').toLowerCase();
            try {
              const tRows = db.prepare('SELECT t.name FROM tags t JOIN set_tags st ON t.id = st.tag_id WHERE st.set_id = ?').all(s.id);
              tagText += ' ' + tRows.map(r => r.name).join(' ').toLowerCase();
            } catch (_) {}
            if (s.cover_image) {
              candidates.push({ url: s.cover_image, width: 800, height: 1200, tags: tagText });
            }
            try {
              const items = db.prepare("SELECT relative_path, thumb_path, width, height FROM media_items WHERE set_id = ? AND media_type = 'photo' LIMIT 24").all(s.id);
              items.forEach((it, idx) => {
                const u = it.thumb_path || it.relative_path;
                if (u) candidates.push({ url: u, width: it.width || 800, height: it.height || 1200, tags: tagText, idx });
              });
            } catch (_) {}
          }
        } catch (_) {}
      });

      const pickForZone = (predicate, fallbackIdx) => {
        const hit = candidates.find(predicate) || candidates[fallbackIdx] || candidates[0];
        return hit ? hit.url : avatarUrl;
      };

      const assigned = {
        fullBodyFront: pickForZone(c => (c.height >= c.width) && (c.tags.includes('full_body') || c.tags.includes('standing')), 0),
        fullBodyBack:  pickForZone(c => c.tags.includes('from_behind') || c.tags.includes('back') || c.tags.includes('ass') || c.tags.includes('glute'), 1),
        bust:          pickForZone(c => c.tags.includes('breast') || c.tags.includes('cleavage') || c.tags.includes('boob') || c.tags.includes('upper_body'), 2),
        thighs:        pickForZone(c => c.tags.includes('thigh') || c.tags.includes('leg') || c.tags.includes('hip') || c.tags.includes('stocking'), 3),
        intimateResting: pickForZone(c => (c.tags.includes('pussy') || c.tags.includes('close-up')) && !c.tags.includes('spread'), 4),
        intimateSpread:  pickForZone(c => c.tags.includes('spread') || c.tags.includes('presenting'), 5)
      };

      const nowIso = new Date().toISOString();
      for (const [zKey, url] of Object.entries(assigned)) {
        if (url && (!map[slug][zKey] || !String(map[slug][zKey].source || '').startsWith('manual'))) {
          map[slug][zKey] = { imageUrl: url, source: 'auto_classified', updatedAt: nowIso };
        }
      }

      writeStudioZonesMap(currentFolder, map);
      res.json({ ok: true, success: true, studio: currentFolder, slug, candidateCount: candidates.length, zones: map[slug] });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get('/api/silhouette/candidates/:slug', (req, res) => {
    try {
      const slug = String(req.params.slug || '').trim();
      const st = getStudioMeta(currentFolder);
      const dbPath = process.env.DB_PATH || (process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'library.sqlite') : getStudioSqlitePath(st));
      const candidates = [];
      const seen = new Set();
      const pushCand = (url, label, tags) => {
        if (!url || seen.has(url)) return;
        seen.add(url);
        candidates.push({ url, label: label || 'Gallery Photo', tags: tags || '' });
      };

      withReadOnlyDb(dbPath, (db) => {
        try {
          const perf = db.prepare(`SELECT id, name, slug, avatar_url, banner_url FROM ${st.performerTable} WHERE slug = ? OR CAST(id AS TEXT) = ? LIMIT 1`).get(slug, slug);
          if (!perf) return;
          if (perf.avatar_url) pushCand(perf.avatar_url, 'Performer Avatar', 'full_body standing portrait');
          if (perf.banner_url) pushCand(perf.banner_url, 'Profile Banner', 'upper_body breasts');

          const sets = db.prepare(`
            SELECT s.id, s.cover_image, s.title
            FROM ${st.releaseTable} s
            WHERE s.model_id = ? OR s.slug LIKE ?
            LIMIT 16
          `).all(perf.id, `%${perf.slug}%`);

          for (const s of sets) {
            let tagText = String(s.title || '').toLowerCase();
            try {
              const tRows = db.prepare('SELECT t.name FROM tags t JOIN set_tags st ON t.id = st.tag_id WHERE st.set_id = ?').all(s.id);
              tagText += ' ' + tRows.map(r => r.name).join(' ').toLowerCase();
            } catch (_) {}
            if (s.cover_image) {
              pushCand(s.cover_image, `${s.title || 'Set'} (Cover)`, tagText);
            }
            try {
              const items = db.prepare("SELECT relative_path, thumb_path FROM media_items WHERE set_id = ? AND media_type = 'photo' LIMIT 16").all(s.id);
              items.forEach((it, idx) => {
                pushCand(it.thumb_path || it.relative_path, `${s.title || 'Set'} #${idx + 1}`, tagText);
              });
            } catch (_) {}
          }
        } catch (_) {}
      });

      res.json({ ok: true, success: true, slug, candidates: candidates.slice(0, 60) });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // INTERACTIVE VIDEO TIMELINE HEATMAP TELEMETRY (ALL 9 STUDIOS)
  // =========================================================================
  function getVideoHeatmapFile() {
    const dataDir = process.env.DATA_DIR || path.join(STUDIO_SITES_ROOT, currentFolder, 'data');
    if (!fs.existsSync(dataDir)) {
      try { fs.mkdirSync(dataDir, { recursive: true }); } catch (_) {}
    }
    return path.join(dataDir, 'video_heatmaps.json');
  }

  function readHeatmapsMap() {
    try {
      const p = getVideoHeatmapFile();
      if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8')) || {};
    } catch (_) {}
    return {};
  }

  function writeHeatmapsMap(map) {
    try {
      fs.writeFileSync(getVideoHeatmapFile(), JSON.stringify(map, null, 2), 'utf8');
      return true;
    } catch (_) {
      return false;
    }
  }

  app.get('/api/video/heatmap', (req, res) => {
    try {
      const key = String(req.query.key || 'default').trim();
      const map = readHeatmapsMap();
      const buckets = Array.isArray(map[key]) && map[key].length === 40
        ? map[key]
        : new Array(40).fill(1);
      res.json({ ok: true, key, buckets });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/video/heatmap', (req, res) => {
    try {
      const key = String(req.body?.key || 'default').trim();
      const bucket = Math.max(0, Math.min(39, parseInt(req.body?.bucket ?? 0, 10) || 0));
      const map = readHeatmapsMap();
      if (!Array.isArray(map[key]) || map[key].length !== 40) {
        map[key] = new Array(40).fill(1);
      }
      map[key][bucket] = (map[key][bucket] || 0) + 1;
      writeHeatmapsMap(map);
      res.json({ ok: true, key, buckets: map[key] });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/js/ecosystem_bar.js', (req, res) => {
    const barPath = path.join(__dirname, 'ecosystem_bar.js');
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.sendFile(barPath);
  });

  app.get('/js/studio_signature.js', (req, res) => {
    const sigPath = path.join(__dirname, 'studio_signature.js');
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.sendFile(sigPath);
  });

  app.get('/api/studio-features/summary', (req, res) => {
    try {
      const st = getStudioMeta(currentFolder);
      const dbPath = process.env.DB_PATH || (process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'library.sqlite') : getStudioSqlitePath(st));
      const payload = withReadOnlyDb(dbPath, (db) => {
        let releases = [];
        let performers = [];
        try {
          releases = db.prepare(`SELECT * FROM ${st.releaseTable} ORDER BY id DESC LIMIT 160`).all();
        } catch (_) {}
        try {
          performers = db.prepare(`SELECT * FROM ${st.performerTable} ORDER BY id DESC LIMIT 160`).all();
        } catch (_) {}

        const perfById = new Map(performers.map(p => [p.id, p]));
        const normReleases = releases.map(r => {
          const pId = r.model_id || r.pet_id || r.performer_id || r.roommate_id;
          const pRow = perfById.get(pId);
          return {
            id: r.id,
            slug: r.slug || String(r.id),
            setNumber: r.set_number || r.issue_number || r.id,
            title: r.title || `Release #${r.id}`,
            performer: r.model_name || r.pet_name || r.performer_name || pRow?.name || 'Featured Performer',
            performerSlug: pRow?.slug || '',
            date: r.shoot_date || r.release_date || r.date_added || '',
            type: r.type || (r.video_duration > 0 ? 'video' : 'photo'),
            resolution: r.resolution || '4K UHD',
            duration: r.video_duration || r.duration || 0,
            photoCount: r.photo_count || r.image_count || 0,
            cover: r.cover_image || r.poster_image || r.cover_path || r.thumb_path || '',
            director: r.director || '',
            photographer: r.photographer || '',
            location: r.location || '',
            series: r.series || r.collection || '',
            rating: r.rating || 0
          };
        });

        const normPerformers = performers.map(p => ({
          id: p.id,
          slug: p.slug || String(p.id),
          name: p.name || 'Performer',
          country: p.country || p.nationality || '',
          measurements: p.measurements || (p.bust_size ? `${p.bust_size}-24-35` : ''),
          avatar: p.avatar_url || p.thumb_url || p.photo_url || '',
          releaseCount: p.set_count || p.scene_count || p.movie_count || 0,
          award: p.award || p.pet_of_the_month || p.treat_of_the_month || ''
        }));

        const totalDurationSec = normReleases.reduce((sum, r) => sum + (Number(r.duration) || 0), 0);
        return { releases: normReleases, performers: normPerformers, totalDurationSec };
      }) || { releases: [], performers: [], totalDurationSec: 0 };

      res.json({
        ok: true,
        studio: {
          id: st.id,
          folder: st.folder,
          name: st.name,
          shortName: st.shortName,
          accent: st.accent,
          performerRoute: st.performerRoute
        },
        stats: {
          releaseCount: payload.releases.length,
          performerCount: payload.performers.length,
          totalDurationSec: payload.totalDurationSec
        },
        releases: payload.releases,
        performers: payload.performers
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // =========================================================================
  // UNIVERSAL SHARED CLIENT ENGINE, CMS ADMIN PORTAL & DYNAMIC SW (ALL 9 STUDIOS)
  // =========================================================================
  attachSharedClientAssets(app, {
    folder: currentFolder,
    studioSitesRoot: STUDIO_SITES_ROOT
  });

  // =========================================================================
  // UNIVERSAL ARCHIVE ASSISTANT CHATBOT (GEMINI AI + 100% OFFLINE CATALOG)
  // =========================================================================
  app.get('/css/assistant_drawer.css', (_req, res) => {
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
    res.sendFile(path.join(__dirname, 'assistant_drawer.css'));
  });

  app.get('/js/assistant_drawer.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.sendFile(path.join(__dirname, 'assistant_drawer.js'));
  });

  attachArchiveAssistant(app, {
    folder: currentFolder,
    studio: getStudioMeta(currentFolder),
    studioSitesRoot: STUDIO_SITES_ROOT
  });

  // =========================================================================
  // UNIVERSAL DYNAMIC PROFILE PICTURES API & CLIENT ASSETS (ALL 9 STUDIOS)
  // =========================================================================
  attachDynamicPortraitsRoutes(app, {
    folder: currentFolder,
    studio: getStudioMeta(currentFolder),
    studioSitesRoot: STUDIO_SITES_ROOT
  });

  // =========================================================================
  // UNIVERSAL STUDIO-ONLY AGE PROGRESSION TIMELINE (ALL 9 STUDIOS)
  // =========================================================================
  attachAgeTimelineRoutes(app, {
    folder: currentFolder,
    studio: getStudioMeta(currentFolder),
    studioSitesRoot: STUDIO_SITES_ROOT
  });

  // =========================================================================
  // UNIVERSAL COLLECTION <-> PERFORMER LINKING CONTEXT (ALL 9 STUDIOS)
  // =========================================================================
  attachCollectionContextRoutes(app, {
    folder: currentFolder,
    studio: getStudioMeta(currentFolder),
    studioSitesRoot: STUDIO_SITES_ROOT
  });

  // Cross-Studio Unified /api/sets and /api/models aliases
  if (currentFolder === 'CinemaVault') {
    app.get('/api/sets', (req, res) => {
      try {
        const dbMod = require(path.join(STUDIO_SITES_ROOT, 'CinemaVault', 'server', 'db'));
        res.json(dbMod.getMovies ? dbMod.getMovies(req.query) : []);
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.get('/api/models', (req, res) => {
      try {
        const dbMod = require(path.join(STUDIO_SITES_ROOT, 'CinemaVault', 'server', 'db'));
        res.json(dbMod.getPerformers ? dbMod.getPerformers(req.query) : []);
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
  } else if (currentFolder === 'WeLiveTogether') {
    app.get('/api/sets', (req, res) => {
      try {
        const dbMod = require(path.join(STUDIO_SITES_ROOT, 'WeLiveTogether', 'server', 'db'));
        res.json(dbMod.getScenes ? dbMod.getScenes(req.query) : []);
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.get('/api/models', (req, res) => {
      try {
        const dbMod = require(path.join(STUDIO_SITES_ROOT, 'WeLiveTogether', 'server', 'db'));
        res.json(dbMod.getRoommates ? dbMod.getRoommates(req.query) : []);
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
  } else if (currentFolder === 'PenthouseArchive') {
    app.get('/api/sets', (req, res) => {
      try {
        const dbMod = require(path.join(STUDIO_SITES_ROOT, 'PenthouseArchive', 'server', 'db'));
        res.json(dbMod.getPhotosets ? dbMod.getPhotosets(req.query) : []);
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.get('/api/models', (req, res) => {
      try {
        const dbMod = require(path.join(STUDIO_SITES_ROOT, 'PenthouseArchive', 'server', 'db'));
        res.json(dbMod.getPets ? dbMod.getPets(req.query) : []);
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
  }
}

module.exports = {
  STUDIOS,
  SOLO_PERFORMERS,
  getStudiosInventorySync,
  findCrossStudioPerformer,
  getUnifiedPerformersIndex,
  attachEcosystemBridge
};

