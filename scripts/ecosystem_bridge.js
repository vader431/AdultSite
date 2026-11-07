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

  app.get('/js/ecosystem_bar.js', (req, res) => {
    const barPath = path.join(__dirname, 'ecosystem_bar.js');
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.sendFile(barPath);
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

