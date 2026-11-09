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
const net = require('node:net');
const { DatabaseSync } = require('node:sqlite');
const llmVision = require('./llm_vision_engine');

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
    if (!performerName) {
      const perfId = row.model_id || row.pet_id;
      if (perfId) {
        try {
          const p = db.prepare(`SELECT name FROM ${st.performerTable} WHERE id = ?`).get(perfId);
          if (p?.name) performerName = p.name;
        } catch (_) {}
      }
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
      performerName: performerName || 'Featured Performer',
      tags
    };
  });
}

function saveReleaseDescriptionToStudioDb(folder, releaseId, newText) {
  const st = getStudioMeta(folder);
  const dbPath = getStudioSqlitePath(st);
  if (!dbPath || !fs.existsSync(dbPath) || !releaseId || !newText) return false;
  let db = null;
  try {
    db = new DatabaseSync(dbPath);
    const descCol = st.id === 'cv' ? 'synopsis' : 'description';
    db.prepare(`UPDATE ${st.releaseTable} SET ${descCol} = ? WHERE id = ? OR slug = ?`).run(newText, releaseId, releaseId);
    return true;
  } catch (_) {
    return false;
  } finally {
    try { if (db) db.close(); } catch (_) {}
  }
}

function readStudioAiConfig(folder) {
  try {
    const cfgPath = path.join(STUDIO_SITES_ROOT, folder, 'config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      return parsed.ai || {};
    }
  } catch (_) {}
  return {};
}

function writeStudioAiConfig(folder, partialAi = {}) {
  try {
    const cfgPath = path.join(STUDIO_SITES_ROOT, folder, 'config.json');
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
      const targetUrl = String(req.query.url || aiCfg.ollamaUrl || 'http://localhost:11434').trim();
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
      const { ollamaUrl, ollamaModel, personaId } = req.body || {};
      const updated = writeStudioAiConfig(currentFolder, {
        ...(ollamaUrl ? { ollamaUrl: String(ollamaUrl).trim() } : {}),
        ...(ollamaModel ? { ollamaModel: String(ollamaModel).trim() } : {}),
        ...(personaId ? { personaId: String(personaId).trim() } : {})
      });
      res.json({ success: true, ai: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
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

      const lookup = lookupStudioReleaseRecord(currentFolder, body.releaseId || body.slug || '');
      const releaseRow = lookup?.row || {
        id: body.releaseId || 'preview',
        title: body.title || 'Studio Feature Release',
        resolution: '4K UHD'
      };
      const performerName = body.performerName || lookup?.performerName || 'Featured Performer';
      const tags = lookup?.tags || [];
      const imagePathOrUrl = body.imageUrl || releaseRow.cover_image || releaseRow.poster_image || '';

      const report = await llmVision.inspectReleaseVision({
        studioFolder: currentFolder,
        personaId,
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
          report.visionAnalysis.editorialSynopsis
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

      const lookup = lookupStudioReleaseRecord(currentFolder, body.releaseId || body.slug || '');
      const releaseRow = lookup?.row || {
        id: body.releaseId || 'preview',
        title: body.title || 'Studio Feature Release',
        resolution: '4K UHD'
      };
      const performerName = body.performerName || lookup?.performerName || 'Featured Performer';
      const tags = lookup?.tags || [];

      const description = await llmVision.generateDescription({
        set: releaseRow,
        performerName,
        tags,
        videoDuration: releaseRow.video_duration || releaseRow.duration || 0,
        resolution: releaseRow.resolution || '4K UHD',
        studio: currentFolder,
        personaId,
        config: { ollamaUrl: endpointUrl, ollamaModel: model }
      });

      let savedToDb = false;
      if (body.saveToDb !== false && releaseRow.id) {
        savedToDb = saveReleaseDescriptionToStudioDb(currentFolder, releaseRow.id, description);
      }

      res.json({
        success: true,
        studio: currentFolder,
        releaseId: releaseRow.id,
        title: releaseRow.title,
        performerName,
        persona: llmVision.resolveStudioPersona(personaId),
        description,
        savedToDb
      });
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

  app.get('/js/ecosystem_bar.js', (req, res) => {
    const barPath = path.join(__dirname, 'ecosystem_bar.js');
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.sendFile(barPath);
  });

  // =========================================================================
  // UNIFIED STUDIO CMS ADMIN PANEL ROUTES (CROSS-STUDIO HARMONIZATION)
  // =========================================================================
  const studioDef = STUDIOS.find(s => s.folder.toLowerCase() === currentFolder.toLowerCase()) || {
    id: currentFolder.toLowerCase(),
    folder: currentFolder,
    name: currentFolder,
    releaseTable: 'sets',
    performerTable: 'models'
  };

  const studioDbPath = path.join(STUDIO_SITES_ROOT, currentFolder, 'data', 'library.sqlite');
  let _adminDb = null;
  function getAdminDb() {
    if (!fs.existsSync(studioDbPath)) return null;
    if (!_adminDb) {
      try {
        _adminDb = new DatabaseSync(studioDbPath);
        _adminDb.exec('PRAGMA journal_mode = WAL;');
        _adminDb.exec('PRAGMA foreign_keys = ON;');
        _adminDb.exec('PRAGMA busy_timeout = 5000;');
        
        // Ensure tags and set_tags exist
        _adminDb.exec(`
          CREATE TABLE IF NOT EXISTS tags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            slug TEXT NOT NULL UNIQUE,
            category TEXT DEFAULT 'general'
          );
          CREATE TABLE IF NOT EXISTS set_tags (
            set_id TEXT NOT NULL,
            tag_id INTEGER NOT NULL,
            confidence REAL DEFAULT 1.0,
            is_ai_generated INTEGER DEFAULT 0,
            PRIMARY KEY (set_id, tag_id)
          );
        `);

        // Ensure aliases column exists on performers table
        const perfTable = studioDef.performerTable || 'models';
        try {
          _adminDb.exec(`ALTER TABLE ${perfTable} ADD COLUMN aliases TEXT DEFAULT '';`);
        } catch (_) {}
      } catch (e) {
        console.warn(`[Admin Bridge] DB init warning for ${currentFolder}:`, e.message);
      }
    }
    return _adminDb;
  }

  // Admin CSS & JS Fallback Route Handlers
  app.get('/css/admin.css', (req, res, next) => {
    const localCss = path.join(STUDIO_SITES_ROOT, currentFolder, 'client', 'css', 'admin.css');
    if (fs.existsSync(localCss)) return res.sendFile(localCss);
    const masterCss = path.join(STUDIO_SITES_ROOT, 'AdultSite', 'client', 'css', 'admin.css');
    if (fs.existsSync(masterCss)) return res.sendFile(masterCss);
    next();
  });

  app.get('/js/admin_shell.js', (req, res, next) => {
    const localJs = path.join(STUDIO_SITES_ROOT, currentFolder, 'client', 'js', 'admin_shell.js');
    if (fs.existsSync(localJs)) return res.sendFile(localJs);
    const masterJs = path.join(STUDIO_SITES_ROOT, 'AdultSite', 'client', 'js', 'admin_shell.js');
    if (fs.existsSync(masterJs)) return res.sendFile(masterJs);
    next();
  });

  // GET /api/tags
  app.get('/api/tags', (req, res, next) => {
    try {
      const db = getAdminDb();
      if (!db) return next();
      const rows = db.prepare('SELECT * FROM tags ORDER BY name ASC').all();
      res.json(rows);
    } catch (e) {
      next();
    }
  });

  // POST /api/admin/sets/batch-tag
  app.post('/api/admin/sets/batch-tag', (req, res, next) => {
    try {
      const { setIds = [], addTags = [], removeTags = [] } = req.body || {};
      if (!Array.isArray(setIds) || setIds.length === 0) {
        return res.status(400).json({ error: 'setIds array is required' });
      }
      const db = getAdminDb();
      if (!db) return next();

      let modifiedCount = 0;
      for (const setId of setIds) {
        if (Array.isArray(addTags)) {
          for (const t of addTags) {
            const clean = String(t || '').trim();
            if (clean) {
              const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
              try {
                db.prepare('INSERT OR IGNORE INTO tags (name, slug, category) VALUES (?, ?, ?)').run(clean, slug, 'general');
                const tag = db.prepare('SELECT id FROM tags WHERE slug = ? OR name = ?').get(slug, clean);
                if (tag) {
                  db.prepare('INSERT OR REPLACE INTO set_tags (set_id, tag_id, confidence, is_ai_generated) VALUES (?, ?, 1.0, 0)').run(setId, tag.id);
                }
              } catch (_) {}
            }
          }
        }
        if (Array.isArray(removeTags)) {
          for (const t of removeTags) {
            const clean = String(t || '').trim();
            if (clean) {
              const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
              try {
                const tag = db.prepare('SELECT id FROM tags WHERE slug = ? OR name = ?').get(slug, clean);
                if (tag) {
                  db.prepare('DELETE FROM set_tags WHERE set_id = ? AND tag_id = ?').run(setId, tag.id);
                }
              } catch (_) {}
            }
          }
        }
        modifiedCount++;
      }
      res.json({ success: true, modifiedCount });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/sets/:id/storage-inspect
  app.get('/api/sets/:id/storage-inspect', (req, res, next) => {
    try {
      const db = getAdminDb();
      if (!db) return next();
      const relTable = studioDef.releaseTable || 'sets';
      let set = null;
      try {
        set = db.prepare(`SELECT * FROM ${relTable} WHERE id = ? OR slug = ?`).get(req.params.id, req.params.id);
      } catch (_) {}
      if (!set) return res.status(404).json({ error: 'Release not found' });

      const studioDir = path.join(STUDIO_SITES_ROOT, currentFolder);
      const mediaFolders = [path.join(studioDir, 'media')];
      try {
        const cfgFile = path.join(studioDir, 'config.json');
        if (fs.existsSync(cfgFile)) {
          const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
          if (cfg.mediaPaths) {
            for (const mp of cfg.mediaPaths) {
              if (mp.enabled !== false && mp.path) {
                const resolved = path.isAbsolute(mp.path) ? mp.path : path.resolve(studioDir, mp.path);
                if (fs.existsSync(resolved)) mediaFolders.push(resolved);
              }
            }
          }
        }
      } catch (_) {}

      let matchedFolder = null;
      let existsOnDisk = false;
      const folderRel = set.folder_path || set.slug || set.title;

      if (folderRel) {
        for (const mf of mediaFolders) {
          const candidate = path.join(mf, folderRel);
          if (fs.existsSync(candidate)) {
            matchedFolder = candidate;
            existsOnDisk = true;
            break;
          }
        }
      }

      const videoFiles = [];
      let photoFilesCount = 0;
      let totalSizeBytes = 0;

      if (existsOnDisk && matchedFolder) {
        try {
          const items = fs.readdirSync(matchedFolder, { withFileTypes: true });
          for (const it of items) {
            if (it.isFile()) {
              const ext = path.extname(it.name).toLowerCase();
              const fullPath = path.join(matchedFolder, it.name);
              const st = fs.statSync(fullPath);
              totalSizeBytes += st.size;
              if (['.mp4', '.mkv', '.mov', '.wmv', '.webm', '.m4v'].includes(ext)) {
                videoFiles.push({
                  name: it.name,
                  sizeBytes: st.size,
                  sizeMb: (st.size / (1024 * 1024)).toFixed(1)
                });
              } else if (['.jpg', '.jpeg', '.png', '.webp', '.avif'].includes(ext)) {
                photoFilesCount++;
              }
            }
          }
        } catch (_) {}
      }

      res.json({
        success: true,
        setId: set.id,
        title: set.title,
        set_number: set.set_number || set.episode_code || set.episode_number || set.release_year || '',
        folder_path: set.folder_path || folderRel,
        resolved_path: matchedFolder,
        exists_on_disk: existsOnDisk,
        photo_count_disk: photoFilesCount,
        photo_count_db: set.photo_count || 0,
        video_files: videoFiles,
        video_duration: set.video_duration || set.duration || 0,
        resolution: set.resolution || '1080p',
        total_size_mb: (totalSizeBytes / (1024 * 1024)).toFixed(1)
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/models/:id/alias
  app.post('/api/models/:id/alias', (req, res, next) => {
    try {
      const { action = 'add', alias } = req.body || {};
      const cleanAlias = String(alias || '').trim();
      if (!cleanAlias) return res.status(400).json({ error: 'Alias string is required' });

      const db = getAdminDb();
      if (!db) return next();
      const perfTable = studioDef.performerTable || 'models';

      const model = db.prepare(`SELECT * FROM ${perfTable} WHERE id = ? OR slug = ?`).get(req.params.id, req.params.id);
      if (!model) return res.status(404).json({ error: 'Performer not found' });

      let currentAliases = [];
      if (model.aliases) {
        currentAliases = String(model.aliases).split(',').map(s => s.trim()).filter(Boolean);
      }

      if (action === 'add') {
        if (!currentAliases.some(a => a.toLowerCase() === cleanAlias.toLowerCase())) {
          currentAliases.push(cleanAlias);
        }
      } else if (action === 'remove') {
        currentAliases = currentAliases.filter(a => a.toLowerCase() !== cleanAlias.toLowerCase());
      }

      const updatedStr = currentAliases.join(', ');
      try {
        db.prepare(`UPDATE ${perfTable} SET aliases = ? WHERE id = ?`).run(updatedStr, model.id);
      } catch (_) {}
      const updated = db.prepare(`SELECT * FROM ${perfTable} WHERE id = ?`).get(model.id);

      res.json({ success: true, aliases: currentAliases, model: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/models/:id/recalculate-stats
  app.post('/api/models/:id/recalculate-stats', (req, res, next) => {
    try {
      const db = getAdminDb();
      if (!db) return next();
      const perfTable = studioDef.performerTable || 'models';
      const relTable = studioDef.releaseTable || 'sets';
      const model = db.prepare(`SELECT * FROM ${perfTable} WHERE id = ? OR slug = ?`).get(req.params.id, req.params.id);
      if (!model) return res.status(404).json({ error: 'Performer not found' });

      const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name);
      const junctionTable = ['set_models', 'movie_performers', 'scene_roommates'].find(t => tables.includes(t));

      let setCount = 0;
      let totalPhotos = 0;
      let totalVideoDuration = 0;

      if (junctionTable) {
        const idCol = junctionTable === 'movie_performers' ? 'performer_id' : (junctionTable === 'scene_roommates' ? 'roommate_id' : 'model_id');
        const relIdCol = junctionTable === 'movie_performers' ? 'movie_id' : (junctionTable === 'scene_roommates' ? 'scene_id' : 'set_id');
        try {
          const row = db.prepare(`SELECT COUNT(DISTINCT ${relIdCol}) as c FROM ${junctionTable} WHERE ${idCol} = ?`).get(model.id);
          setCount = row ? row.c : 0;
        } catch (_) {}
      } else {
        const relCols = db.prepare(`PRAGMA table_info(${relTable})`).all().map(c => c.name);
        const fkCol = ['model_id', 'pet_id', 'performer_id'].find(c => relCols.includes(c));
        if (fkCol) {
          try {
            const row = db.prepare(`SELECT COUNT(*) as c FROM ${relTable} WHERE ${fkCol} = ?`).get(model.id);
            setCount = row ? row.c : 0;
          } catch (_) {}
        }
      }

      try { db.prepare(`UPDATE ${perfTable} SET set_count = ? WHERE id = ?`).run(setCount, model.id); } catch (_) {}

      res.json({
        success: true,
        model_id: model.id,
        name: model.name,
        set_count: setCount,
        total_photos: totalPhotos,
        total_video_duration: totalVideoDuration
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/models/:id/assign-avatar
  app.post('/api/models/:id/assign-avatar', (req, res, next) => {
    try {
      const db = getAdminDb();
      if (!db) return next();
      const perfTable = studioDef.performerTable || 'models';
      const model = db.prepare(`SELECT * FROM ${perfTable} WHERE id = ? OR slug = ?`).get(req.params.id, req.params.id);
      if (!model) return res.status(404).json({ error: 'Performer not found' });

      const { avatarUrl, bannerUrl, setId } = req.body || {};
      let targetAvatar = avatarUrl;
      let targetBanner = bannerUrl;

      if (setId) {
        const relTable = studioDef.releaseTable || 'sets';
        const rel = db.prepare(`SELECT * FROM ${relTable} WHERE id = ? OR slug = ?`).get(setId, setId);
        if (rel && (rel.cover_image || rel.poster_image)) {
          targetAvatar = rel.cover_image || rel.poster_image;
          if (!targetBanner) targetBanner = targetAvatar;
        }
      }

      if (targetAvatar) {
        try { db.prepare(`UPDATE ${perfTable} SET avatar_url = ? WHERE id = ?`).run(targetAvatar, model.id); } catch (_) {}
      }
      if (targetBanner) {
        try { db.prepare(`UPDATE ${perfTable} SET banner_url = ? WHERE id = ?`).run(targetBanner, model.id); } catch (_) {}
      }

      const updated = db.prepare(`SELECT * FROM ${perfTable} WHERE id = ?`).get(model.id);
      res.json({ success: true, model: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/sets/:id (Metadata Save Fallback)
  app.post('/api/sets/:id', (req, res, next) => {
    try {
      const db = getAdminDb();
      if (!db) return next();
      const relTable = studioDef.releaseTable || 'sets';
      const set = db.prepare(`SELECT * FROM ${relTable} WHERE id = ? OR slug = ?`).get(req.params.id, req.params.id);
      if (!set) return res.status(404).json({ error: 'Release not found' });

      const cols = db.prepare(`PRAGMA table_info(${relTable})`).all().map(c => c.name);
      const updates = [];
      const vals = [];

      const payload = req.body || {};
      const mapFields = ['title', 'description', 'release_date', 'shoot_date', 'rating', 'type', 'resolution', 'folder_path', 'cover_image'];
      for (const f of mapFields) {
        if (payload[f] !== undefined && cols.includes(f)) {
          updates.push(`${f} = ?`);
          vals.push(payload[f]);
        }
      }

      if (updates.length > 0) {
        vals.push(set.id);
        db.prepare(`UPDATE ${relTable} SET ${updates.join(', ')} WHERE id = ?`).run(...vals);
      }

      const updated = db.prepare(`SELECT * FROM ${relTable} WHERE id = ?`).get(set.id);
      res.json({ success: true, set: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/models/:id (Profile Save Fallback)
  app.post('/api/models/:id', (req, res, next) => {
    try {
      const db = getAdminDb();
      if (!db) return next();
      const perfTable = studioDef.performerTable || 'models';
      const model = db.prepare(`SELECT * FROM ${perfTable} WHERE id = ? OR slug = ?`).get(req.params.id, req.params.id);
      if (!model) return res.status(404).json({ error: 'Performer not found' });

      const cols = db.prepare(`PRAGMA table_info(${perfTable})`).all().map(c => c.name);
      const updates = [];
      const vals = [];

      const payload = req.body || {};
      const mapFields = ['name', 'bio', 'country', 'birthdate', 'deathdate', 'height', 'weight', 'cup_size', 'measurements', 'rating', 'itc_rating', 'avatar_url', 'banner_url'];
      for (const f of mapFields) {
        if (payload[f] !== undefined && cols.includes(f)) {
          updates.push(`${f} = ?`);
          vals.push(payload[f]);
        }
      }

      if (updates.length > 0) {
        vals.push(model.id);
        db.prepare(`UPDATE ${perfTable} SET ${updates.join(', ')} WHERE id = ?`).run(...vals);
      }

      const updated = db.prepare(`SELECT * FROM ${perfTable} WHERE id = ?`).get(model.id);
      res.json({ success: true, model: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/sets Fallback for CinemaVault, WeLiveTogether, PenthouseArchive
  app.get('/api/sets', (req, res, next) => {
    try {
      const db = getAdminDb();
      if (!db) return next();
      const relTable = studioDef.releaseTable || 'sets';
      if (relTable === 'sets') return next(); // Already natively handled

      let query = `SELECT * FROM ${relTable} ORDER BY release_date DESC LIMIT 200`;
      if (relTable === 'movies') {
        query = `SELECT id, title, slug, synopsis as description, poster_image as cover_image, release_date, duration as video_duration, 'video' as type, rating FROM movies ORDER BY release_date DESC LIMIT 200`;
      } else if (relTable === 'scenes') {
        query = `SELECT id, title, slug, description, cover_image, release_date, duration as video_duration, 'video' as type, rating FROM scenes ORDER BY release_date DESC LIMIT 200`;
      } else if (relTable === 'photosets') {
        query = `SELECT id, title, slug, description, cover_image, release_date, photo_count, 'photo' as type, rating FROM photosets ORDER BY release_date DESC LIMIT 200`;
      }

      const rows = db.prepare(query).all();
      res.json({ sets: rows, count: rows.length });
    } catch (e) {
      next();
    }
  });

  // GET /api/models Fallback for CinemaVault, WeLiveTogether, PenthouseArchive
  app.get('/api/models', (req, res, next) => {
    try {
      const db = getAdminDb();
      if (!db) return next();
      const perfTable = studioDef.performerTable || 'models';
      if (perfTable === 'models') return next(); // Already natively handled

      let query = `SELECT * FROM ${perfTable} ORDER BY name ASC LIMIT 300`;
      if (perfTable === 'performers') {
        query = `SELECT id, name, slug, bio, avatar_url, country, birthdate, rating, aliases FROM performers ORDER BY name ASC LIMIT 300`;
      } else if (perfTable === 'roommates') {
        query = `SELECT id, name, slug, bio, avatar_url, rating, aliases FROM roommates ORDER BY name ASC LIMIT 300`;
      } else if (perfTable === 'pets') {
        query = `SELECT id, name, slug, bio, avatar_url, country, rating, measurements, aliases FROM pets ORDER BY name ASC LIMIT 300`;
      }

      const rows = db.prepare(query).all();
      res.json({ models: rows, count: rows.length });
    } catch (e) {
      next();
    }
  });
}

module.exports = {
  STUDIOS,
  SOLO_PERFORMERS,
  getStudiosInventorySync,
  findCrossStudioPerformer,
  getUnifiedPerformersIndex,
  attachEcosystemBridge
};

