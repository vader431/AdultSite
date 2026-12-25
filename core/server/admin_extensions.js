/**
 * Shared Core — Admin Backend Extensions (All 9 Studio Vaults)
 * Provides:
 *  - Atomic per-vault Display / Navigation / Map / Dynamic Picker config
 *  - Allowlisted Cache & Assets disk stats, safe purge, and bounded pre-warm runner
 *  - AI Dead-Letter Queue (DLQ) read/clear
 *  - Security posture readout (status flags only — never exposes secret values)
 *  - Append-only secret-scrubbed Audit Log (JSONL, capped/rotated)
 */
const fs = require('node:fs');
const path = require('node:path');
const { isAdminPasscodeConfigured, isValidAdminPasscode } = require('./auth');

let writeFileAtomic = null;
try {
  ({ writeFileAtomic } = require('../../AdultSite/server/atomic_fs'));
} catch (_) {
  writeFileAtomic = (filePath, data) => {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, data);
    if (fs.existsSync(filePath)) {
      try { fs.copyFileSync(filePath, `${filePath}.bak`); } catch (_) {}
    }
    fs.renameSync(tmp, filePath);
  };
}

const VALID_NAV_MODES = new Set(['auto', 'browse', 'performer']);
const VALID_MAP_THEMES = new Set(['midnight', 'atlas', 'obsidian', 'nautical', 'parchment', 'topographic']);
const MAX_AUDIT_ENTRIES = 500;

const DEFAULT_DISPLAY_CONFIG = Object.freeze({
  chapterThumbsEnabled: true,
  chapterTitlesEnabled: true,
  monochromeCatalogMode: true,
  defaultNavMode: 'auto',
  showNavModeToggle: true,
  defaultMapTheme: 'midnight',
  defaultMapPin: '',
  dynPickerEnabled: true,
  dynPickerShowSetNumber: true,
  dynPickerMonochrome: true
});

const VALID_PERSONAS = new Set(['curator', 'expert', 'playful', 'concise']);
const DEFAULT_ASSISTANT_DEFAULTS = Object.freeze({
  persona: 'curator',
  groundingEnabled: true,
  streamingEnabled: true,
  safetyFilterLevel: true,
  ollamaEndpoint: 'http://127.0.0.1:11434',
  ollamaModel: 'gemma3:4b',
  ttsEnabled: false,
  ttsEndpoint: 'http://127.0.0.1:8880',
  ttsModel: 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice',
  ttsVoice: 'Vivian',
  ttsLanguage: 'English',
  ttsSpeed: 1.0
});

function sanitizeLocalEndpoint(val, fallback) {
  const s = String(val || '').trim();
  if (!s) return fallback;
  try {
    const u = new URL(s);
    if (!['http:', 'https:'].includes(u.protocol)) return fallback;
    const h = u.hostname.toLowerCase();
    if (h !== '127.0.0.1' && h !== 'localhost' && h !== '::1' && h !== '[::1]') return fallback;
    return u.origin + u.pathname.replace(/\/+$/, '');
  } catch (_) {
    return fallback;
  }
}

function sanitizeAssistantDefaults(input = {}, base = DEFAULT_ASSISTANT_DEFAULTS) {
  const out = { ...base };
  if (typeof input.persona === 'string' && VALID_PERSONAS.has(input.persona.trim().toLowerCase())) {
    out.persona = input.persona.trim().toLowerCase();
  }
  for (const k of ['groundingEnabled', 'streamingEnabled', 'safetyFilterLevel', 'ttsEnabled']) {
    if (typeof input[k] === 'boolean') out[k] = input[k];
  }
  if (typeof input.ollamaEndpoint === 'string') {
    out.ollamaEndpoint = sanitizeLocalEndpoint(input.ollamaEndpoint, base.ollamaEndpoint);
  }
  if (typeof input.ollamaModel === 'string' && input.ollamaModel.trim()) {
    out.ollamaModel = input.ollamaModel.trim().replace(/[<>'"]/g, '').slice(0, 120);
  }
  if (typeof input.ttsEndpoint === 'string') {
    out.ttsEndpoint = sanitizeLocalEndpoint(input.ttsEndpoint, base.ttsEndpoint);
  }
  if (typeof input.ttsModel === 'string' && input.ttsModel.trim()) {
    out.ttsModel = input.ttsModel.trim().replace(/[<>'"]/g, '').slice(0, 120);
  }
  if (typeof input.ttsVoice === 'string' && input.ttsVoice.trim()) {
    out.ttsVoice = input.ttsVoice.trim().replace(/[<>'"]/g, '').slice(0, 64);
  }
  if (typeof input.ttsLanguage === 'string' && input.ttsLanguage.trim()) {
    out.ttsLanguage = input.ttsLanguage.trim().replace(/[<>'"]/g, '').slice(0, 40);
  }
  if (input.ttsSpeed != null) {
    const sp = Number(input.ttsSpeed);
    if (Number.isFinite(sp)) out.ttsSpeed = Math.min(2.0, Math.max(0.5, Math.round(sp * 20) / 20));
  }
  return out;
}

function scrubAuditText(input) {
  return String(input == null ? '' : input)
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/(api[_-]?key|passcode|password|secret|token)["'=:\s]+[^\s"',;]+/gi, '$1=[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_KEY]')
    .slice(0, 320);
}

function formatBytes(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function resolveVaultDirs(folder, rootDir) {
  const vaultRoot = path.resolve(rootDir, folder);
  const dataDir = process.env.DATA_DIR && folder === 'AdultSite'
    ? path.resolve(process.env.DATA_DIR)
    : path.join(vaultRoot, 'data');
  const cacheDir = process.env.CACHE_DIR && folder === 'AdultSite'
    ? path.resolve(process.env.CACHE_DIR)
    : path.join(vaultRoot, 'cache');
  return { vaultRoot, dataDir, cacheDir };
}

function createAuditLogger({ dataDir, folder }) {
  const auditPath = path.join(dataDir, 'audit_log.jsonl');

  function append({ category = 'admin', action = 'event', actor = 'admin', status = 'ok', summary = '' }) {
    try {
      if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
      const entry = {
        timestamp: new Date().toISOString(),
        vault: folder,
        category: scrubAuditText(category).slice(0, 32) || 'admin',
        action: scrubAuditText(action).slice(0, 64) || 'event',
        actor: scrubAuditText(actor).slice(0, 32) || 'admin',
        status: status === 'error' || status === 'warning' ? status : 'ok',
        summary: scrubAuditText(summary)
      };
      fs.appendFileSync(auditPath, JSON.stringify(entry) + '\n', 'utf8');

      // Rotate softly if file grows beyond cap + buffer
      const raw = fs.readFileSync(auditPath, 'utf8');
      const lines = raw.split('\n').filter(Boolean);
      if (lines.length > MAX_AUDIT_ENTRIES + 100) {
        writeFileAtomic(auditPath, lines.slice(-MAX_AUDIT_ENTRIES).join('\n') + '\n');
      }
      return entry;
    } catch (_) {
      return null;
    }
  }

  function read({ category = '', limit = 100 } = {}) {
    if (!fs.existsSync(auditPath)) return [];
    const max = Math.min(Math.max(1, Number.parseInt(limit, 10) || 100), MAX_AUDIT_ENTRIES);
    const cat = String(category || '').trim().toLowerCase();
    try {
      const lines = fs.readFileSync(auditPath, 'utf8').split('\n').filter(Boolean);
      const entries = [];
      for (let i = lines.length - 1; i >= 0 && entries.length < max; i--) {
        try {
          const parsed = JSON.parse(lines[i]);
          if (cat && cat !== 'all' && String(parsed.category || '').toLowerCase() !== cat) continue;
          entries.push(parsed);
        } catch (_) {}
      }
      return entries;
    } catch (_) {
      return [];
    }
  }

  function count() {
    if (!fs.existsSync(auditPath)) return 0;
    try {
      return fs.readFileSync(auditPath, 'utf8').split('\n').filter(Boolean).length;
    } catch (_) {
      return 0;
    }
  }

  return { append, read, count, auditPath };
}

function sanitizeDisplayConfig(input = {}, base = DEFAULT_DISPLAY_CONFIG) {
  const out = { ...base };
  const boolKeys = [
    'chapterThumbsEnabled',
    'chapterTitlesEnabled',
    'monochromeCatalogMode',
    'showNavModeToggle',
    'dynPickerEnabled',
    'dynPickerShowSetNumber',
    'dynPickerMonochrome'
  ];
  for (const k of boolKeys) {
    if (typeof input[k] === 'boolean') out[k] = input[k];
  }
  if (typeof input.defaultNavMode === 'string') {
    const nm = input.defaultNavMode.trim().toLowerCase();
    if (VALID_NAV_MODES.has(nm)) out.defaultNavMode = nm;
  }
  if (typeof input.defaultMapTheme === 'string') {
    const mt = input.defaultMapTheme.trim().toLowerCase();
    if (VALID_MAP_THEMES.has(mt)) out.defaultMapTheme = mt;
  }
  if (typeof input.defaultMapPin === 'string') {
    out.defaultMapPin = input.defaultMapPin.trim().replace(/[<>'"]/g, '').slice(0, 80);
  }
  return out;
}

function getCacheBuckets(cacheDir, folder) {
  const base = path.resolve(cacheDir);
  const defs = folder === 'AdultSite'
    ? [
        { id: 'itc_covers', label: 'Catalog Covers', category: 'image', rel: path.join('thumbs', 'itc_covers'), purgeable: true, prewarmable: true },
        { id: 'clip_thumbs', label: 'Clip Thumbnails', category: 'image', rel: path.join('metadata', 'itc_assets', 'clip_thumbs'), purgeable: true, prewarmable: true },
        { id: 'samples', label: 'Sample Stills', category: 'image', rel: path.join('metadata', 'itc_assets', 'samples'), purgeable: true, prewarmable: false },
        { id: 'contact_sheets', label: 'Contact Sheets', category: 'image', rel: path.join('metadata', 'itc_assets', 'contact_sheets'), purgeable: true, prewarmable: false },
        { id: 'upcoming_thumbs', label: 'Upcoming Teasers', category: 'image', rel: path.join('upcoming', 'thumbs'), purgeable: true, prewarmable: false },
        { id: 'collection_details', label: 'Collection Metadata', category: 'metadata', rel: path.join('metadata', 'collection_details'), purgeable: true, prewarmable: false },
        { id: 'stashdb', label: 'StashDB Cache', category: 'metadata', rel: path.join('metadata', 'stashdb'), purgeable: true, prewarmable: false },
        { id: 'wikidata', label: 'Wikidata Bios', category: 'metadata', rel: path.join('metadata', 'wikidata'), purgeable: true, prewarmable: false }
      ]
    : [
        { id: 'vault_thumbs', label: 'Cached Thumbnails', category: 'image', rel: 'thumbs', purgeable: true, prewarmable: false },
        { id: 'upcoming_thumbs', label: 'Upcoming Teasers', category: 'image', rel: path.join('upcoming', 'thumbs'), purgeable: true, prewarmable: false },
        { id: 'stashdb', label: 'StashDB Cache', category: 'metadata', rel: path.join('metadata', 'stashdb'), purgeable: true, prewarmable: false },
        { id: 'wikidata', label: 'Wikidata Bios', category: 'metadata', rel: path.join('metadata', 'wikidata'), purgeable: true, prewarmable: false }
      ];

  return defs
    .map((d) => {
      const fullPath = path.resolve(base, d.rel);
      if (!fullPath.startsWith(base + path.sep)) return null;
      return { ...d, fullPath };
    })
    .filter(Boolean);
}

function measureDirRecursive(dirPath, depth = 0) {
  if (depth > 5 || !fs.existsSync(dirPath)) return { fileCount: 0, totalBytes: 0 };
  let fileCount = 0;
  let totalBytes = 0;
  let entries = [];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (_) {
    return { fileCount: 0, totalBytes: 0 };
  }
  for (const ent of entries) {
    const full = path.join(dirPath, ent.name);
    if (ent.isDirectory()) {
      const sub = measureDirRecursive(full, depth + 1);
      fileCount += sub.fileCount;
      totalBytes += sub.totalBytes;
    } else if (ent.isFile()) {
      try {
        const st = fs.statSync(full);
        fileCount++;
        totalBytes += st.size || 0;
      } catch (_) {}
    }
  }
  return { fileCount, totalBytes };
}

function purgeBucketContents(bucketDir) {
  const resolvedBase = path.resolve(bucketDir);
  if (!fs.existsSync(resolvedBase)) return 0;
  let removed = 0;
  const entries = fs.readdirSync(resolvedBase, { withFileTypes: true });
  for (const ent of entries) {
    const target = path.resolve(resolvedBase, ent.name);
    if (!target.startsWith(resolvedBase + path.sep)) continue;
    try {
      if (ent.isDirectory()) {
        const subStats = measureDirRecursive(target);
        removed += subStats.fileCount;
        fs.rmSync(target, { recursive: true, force: true });
      } else {
        fs.unlinkSync(target);
        removed++;
      }
    } catch (_) {}
  }
  return removed;
}

function attachAdminExtensions(app, { folder = 'AdultSite', studioSitesRoot } = {}) {
  const rootDir = studioSitesRoot || path.resolve(__dirname, '..', '..');
  const { dataDir, cacheDir } = resolveVaultDirs(folder, rootDir);
  const configPath = path.join(dataDir, 'admin_display_config.json');
  const dlqPath = path.join(dataDir, 'ai_dlq.jsonl');
  const audit = createAuditLogger({ dataDir, folder });

  // Expose logger so auth handshake & other modules can append safely
  app.locals.auditLog = audit;

  const hasMap = folder === 'AdultSite';
  const hasItcPrewarm = folder === 'AdultSite';

  function loadDisplayConfig() {
    if (!fs.existsSync(configPath)) return { ...DEFAULT_DISPLAY_CONFIG };
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return sanitizeDisplayConfig(parsed, DEFAULT_DISPLAY_CONFIG);
    } catch (_) {
      return { ...DEFAULT_DISPLAY_CONFIG };
    }
  }

  function saveDisplayConfig(next) {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    writeFileAtomic(configPath, JSON.stringify(next, null, 2) + '\n');
    return next;
  }

  const assistantDefaultsPath = path.join(dataDir, 'admin_assistant_defaults.json');
  function loadAssistantDefaults() {
    if (!fs.existsSync(assistantDefaultsPath)) return { ...DEFAULT_ASSISTANT_DEFAULTS };
    try {
      const parsed = JSON.parse(fs.readFileSync(assistantDefaultsPath, 'utf8'));
      return sanitizeAssistantDefaults(parsed, DEFAULT_ASSISTANT_DEFAULTS);
    } catch (_) {
      return { ...DEFAULT_ASSISTANT_DEFAULTS };
    }
  }
  function saveAssistantDefaults(next) {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    writeFileAtomic(assistantDefaultsPath, JSON.stringify(next, null, 2) + '\n');
    return next;
  }

  // 1. Display, Navigation, Map & Dynamic Photo Picker config
  app.get('/api/public/display-config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      vault: folder,
      capabilities: { hasMap, hasItcPrewarm },
      config: loadDisplayConfig()
    });
  });

  app.get('/api/admin/display-config', (_req, res) => {
    res.json({
      vault: folder,
      capabilities: { hasMap, hasItcPrewarm },
      config: loadDisplayConfig()
    });
  });

  app.post('/api/admin/display-config', (req, res) => {
    try {
      const current = loadDisplayConfig();
      const updated = saveDisplayConfig(sanitizeDisplayConfig(req.body || {}, current));
      audit.append({
        category: 'config',
        action: 'update_display_config',
        status: 'ok',
        summary: `Updated display/nav config (nav=${updated.defaultNavMode}, clipThumbs=${updated.chapterThumbsEnabled}, mono=${updated.monochromeCatalogMode})`
      });
      res.json({ success: true, config: updated });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message || 'Failed to save display config' });
    }
  });

  app.get('/api/admin/assistant-defaults', (_req, res) => {
    res.json({
      vault: folder,
      geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      defaults: loadAssistantDefaults()
    });
  });

  app.post('/api/admin/assistant-defaults', (req, res) => {
    try {
      const current = loadAssistantDefaults();
      const updated = saveAssistantDefaults(sanitizeAssistantDefaults(req.body || {}, current));
      audit.append({
        category: 'ai',
        action: 'update_assistant_defaults',
        status: 'ok',
        summary: `Updated assistant defaults (persona=${updated.persona}, model=${updated.ollamaModel}, voice=${updated.ttsVoice})`
      });
      res.json({ success: true, defaults: updated });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message || 'Failed to save assistant defaults' });
    }
  });

  // 2. Cache & Assets Manager
  const prewarmState = {
    jobId: null,
    status: 'idle',
    targets: [],
    total: 0,
    processed: 0,
    fetched: 0,
    skipped: 0,
    failed: 0,
    currentItem: '',
    startedAt: null,
    finishedAt: null,
    cancelRequested: false
  };

  app.get('/api/admin/cache/stats', (_req, res) => {
    const buckets = getCacheBuckets(cacheDir, folder).map((b) => {
      const exists = fs.existsSync(b.fullPath);
      const { fileCount, totalBytes } = exists ? measureDirRecursive(b.fullPath) : { fileCount: 0, totalBytes: 0 };
      return {
        id: b.id,
        label: b.label,
        category: b.category,
        exists,
        fileCount,
        totalBytes,
        formattedSize: formatBytes(totalBytes),
        purgeable: b.purgeable,
        prewarmable: b.prewarmable
      };
    });
    const totalBytes = buckets.reduce((s, b) => s + b.totalBytes, 0);
    const totalFiles = buckets.reduce((s, b) => s + b.fileCount, 0);
    res.json({
      vault: folder,
      totalBytes,
      formattedTotal: formatBytes(totalBytes),
      totalFiles,
      buckets,
      prewarm: { ...prewarmState }
    });
  });

  app.post('/api/admin/cache/purge', (req, res) => {
    const bucketId = String((req.body && req.body.bucketId) || '').trim();
    const buckets = getCacheBuckets(cacheDir, folder);
    let targets = [];
    if (bucketId === 'all-images') {
      targets = buckets.filter((b) => b.category === 'image' && b.purgeable);
    } else {
      const matched = buckets.find((b) => b.id === bucketId && b.purgeable);
      if (!matched) {
        return res.status(400).json({ success: false, error: 'Invalid or non-purgeable cache bucket id' });
      }
      targets = [matched];
    }

    let removedFiles = 0;
    for (const b of targets) {
      removedFiles += purgeBucketContents(b.fullPath);
    }
    audit.append({
      category: 'cache',
      action: 'purge_cache',
      status: 'ok',
      summary: `Purged cache bucket "${bucketId}" (${removedFiles} files removed)`
    });
    res.json({ success: true, bucketId, removedFiles });
  });

  app.get('/api/admin/cache/prewarm/status', (_req, res) => {
    res.json({ ...prewarmState });
  });

  app.post('/api/admin/cache/prewarm/cancel', (_req, res) => {
    if (prewarmState.status === 'running') {
      prewarmState.cancelRequested = true;
      return res.json({ success: true, status: 'cancelling' });
    }
    return res.json({ success: true, status: prewarmState.status });
  });

  app.post('/api/admin/cache/prewarm/start', (req, res) => {
    if (!hasItcPrewarm) {
      return res.status(400).json({ success: false, error: 'Catalog asset pre-warming is only available on the primary catalog vault.' });
    }
    if (prewarmState.status === 'running') {
      return res.status(409).json({ success: false, error: 'Pre-warm job already running', state: { ...prewarmState } });
    }

    const rawTargets = Array.isArray(req.body?.targets) ? req.body.targets : ['covers', 'clip_thumbs'];
    const targets = rawTargets.filter((t) => t === 'covers' || t === 'clip_thumbs');
    if (!targets.length) {
      return res.status(400).json({ success: false, error: 'Select at least one valid target (covers or clip_thumbs)' });
    }
    const limit = Math.min(Math.max(1, Number.parseInt(req.body?.limit, 10) || 25), 100);

    let metadataSync = null;
    try {
      metadataSync = require('../../AdultSite/server/metadata_sync');
    } catch (err) {
      return res.status(500).json({ success: false, error: 'Metadata sync module unavailable' });
    }

    const detailsDir = path.join(cacheDir, 'metadata', 'collection_details');
    let setNumbers = [];
    if (fs.existsSync(detailsDir)) {
      setNumbers = fs.readdirSync(detailsDir)
        .filter((f) => /^\d+\.json$/.test(f))
        .map((f) => Number.parseInt(f, 10))
        .filter((n) => n > 0)
        .sort((a, b) => b - a)
        .slice(0, limit);
    }

    const work = [];
    for (const setNum of setNumbers) {
      if (targets.includes('covers')) work.push({ kind: 'cover', setNum });
      if (targets.includes('clip_thumbs')) {
        try {
          const detail = JSON.parse(fs.readFileSync(path.join(detailsDir, `${setNum}.json`), 'utf8'));
          const active = Array.isArray(detail?.clips) ? detail.clips.filter((c) => c && c.active !== false) : [];
          active.forEach((_, idx) => work.push({ kind: 'clip_thumb', setNum, clipIdx: idx + 1 }));
        } catch (_) {}
      }
    }

    prewarmState.jobId = `pw_${Date.now()}`;
    prewarmState.status = 'running';
    prewarmState.targets = targets;
    prewarmState.total = work.length;
    prewarmState.processed = 0;
    prewarmState.fetched = 0;
    prewarmState.skipped = 0;
    prewarmState.failed = 0;
    prewarmState.currentItem = '';
    prewarmState.startedAt = new Date().toISOString();
    prewarmState.finishedAt = null;
    prewarmState.cancelRequested = false;

    audit.append({
      category: 'cache',
      action: 'prewarm_start',
      status: 'ok',
      summary: `Started pre-warm (${targets.join(', ')}) for ${work.length} items`
    });

    setImmediate(async () => {
      for (const task of work) {
        if (prewarmState.cancelRequested) {
          prewarmState.status = 'cancelled';
          break;
        }
        try {
          if (task.kind === 'cover') {
            prewarmState.currentItem = `Cover #${task.setNum}`;
            const padded = String(task.setNum).padStart(3, '0');
            const coverFile = path.join(cacheDir, 'thumbs', 'itc_covers', `${padded}.jpg`);
            if (fs.existsSync(coverFile) && fs.statSync(coverFile).size > 500) {
              prewarmState.skipped++;
            } else {
              const buf = await metadataSync.getItcCover(task.setNum);
              if (buf) prewarmState.fetched++;
              else prewarmState.failed++;
            }
          } else {
            prewarmState.currentItem = `Clip #${task.setNum}.${task.clipIdx}`;
            const padded = String(task.setNum).padStart(3, '0');
            const thumbFile = path.join(cacheDir, 'metadata', 'itc_assets', 'clip_thumbs', `${padded}_${task.clipIdx}.jpg`);
            if (fs.existsSync(thumbFile) && fs.statSync(thumbFile).size > 500) {
              prewarmState.skipped++;
            } else {
              const result = await metadataSync.getItcClipThumb(task.setNum, task.clipIdx);
              if (result && result.buffer) prewarmState.fetched++;
              else prewarmState.failed++;
            }
          }
        } catch (_) {
          prewarmState.failed++;
        }
        prewarmState.processed++;
        await new Promise((r) => setTimeout(r, 80));
      }
      if (prewarmState.status === 'running') prewarmState.status = 'completed';
      prewarmState.finishedAt = new Date().toISOString();
      prewarmState.currentItem = '';
      audit.append({
        category: 'cache',
        action: 'prewarm_finish',
        status: prewarmState.failed > 0 ? 'warning' : 'ok',
        summary: `Pre-warm ${prewarmState.status}: fetched=${prewarmState.fetched}, skipped=${prewarmState.skipped}, failed=${prewarmState.failed}`
      });
    });

    res.json({ success: true, state: { ...prewarmState } });
  });

  // 3. AI Dead-Letter Queue (DLQ)
  app.get('/api/admin/ai/dlq', (_req, res) => {
    if (!fs.existsSync(dlqPath)) {
      return res.json({ count: 0, entries: [] });
    }
    try {
      const lines = fs.readFileSync(dlqPath, 'utf8').split('\n').filter(Boolean);
      const entries = [];
      for (let i = lines.length - 1; i >= 0 && entries.length < 100; i--) {
        try {
          const item = JSON.parse(lines[i]);
          entries.push({
            timestamp: item.timestamp || item.ts || null,
            task: scrubAuditText(item.task || item.type || item.jobType || 'ai_job').slice(0, 60),
            error: scrubAuditText(item.error || item.message || 'Unknown failure'),
            setId: item.setId || item.set_id || null
          });
        } catch (_) {}
      }
      res.json({ count: lines.length, entries });
    } catch (err) {
      res.status(500).json({ error: 'Failed to read AI DLQ' });
    }
  });

  app.post('/api/admin/ai/dlq/clear', (_req, res) => {
    try {
      if (fs.existsSync(dlqPath)) {
        writeFileAtomic(dlqPath, '');
      }
      audit.append({
        category: 'ai',
        action: 'clear_dlq',
        status: 'ok',
        summary: 'Cleared AI dead-letter queue log'
      });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message || 'Failed to clear DLQ' });
    }
  });

  // 4. Security Posture Readout (flags only — zero secret values)
  app.get('/api/admin/security/posture', (req, res) => {
    const passcodeRequired = isAdminPasscodeConfigured();
    res.json({
      vault: folder,
      passcodeConfigured: passcodeRequired,
      sessionUnlocked: !passcodeRequired || isValidAdminPasscode(req),
      geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      statelessAgeGateSupported: true,
      cspEnabled: true,
      xPoweredByDisabled: true,
      auditLogCount: audit.count(),
      dlqCount: fs.existsSync(dlqPath)
        ? fs.readFileSync(dlqPath, 'utf8').split('\n').filter(Boolean).length
        : 0
    });
  });

  // 5. Audit Log Read & Export
  app.get('/api/admin/audit', (req, res) => {
    const category = String(req.query.category || '').trim();
    const limit = Number.parseInt(String(req.query.limit || '100'), 10) || 100;
    const entries = audit.read({ category, limit });
    res.json({ vault: folder, count: entries.length, entries });
  });

  app.get('/api/admin/audit/export', (req, res) => {
    const format = String(req.query.format || 'json').trim().toLowerCase();
    const entries = audit.read({ category: String(req.query.category || ''), limit: MAX_AUDIT_ENTRIES });
    if (format === 'csv') {
      const escCsv = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
      const header = 'timestamp,vault,category,action,actor,status,summary';
      const rows = entries.map((e) =>
        [e.timestamp, e.vault, e.category, e.action, e.actor, e.status, e.summary].map(escCsv).join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${folder.toLowerCase()}-audit-log.csv"`);
      return res.send([header, ...rows].join('\n'));
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${folder.toLowerCase()}-audit-log.json"`);
    return res.send(JSON.stringify({ vault: folder, exportedAt: new Date().toISOString(), entries }, null, 2));
  });
}

module.exports = {
  DEFAULT_DISPLAY_CONFIG,
  DEFAULT_ASSISTANT_DEFAULTS,
  sanitizeDisplayConfig,
  sanitizeAssistantDefaults,
  scrubAuditText,
  getCacheBuckets,
  createAuditLogger,
  attachAdminExtensions
};
