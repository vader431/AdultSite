const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = process.env.APP_ROOT || path.resolve(__dirname, '..');
const CONFIG_PATH = process.env.CONFIG_PATH || path.join(ROOT_DIR, 'config.json');

const DEFAULT_CONFIG = {
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
    host: process.env.HOST || '0.0.0.0'
  },
  mediaPaths: [
    {
      id: 'primary',
      name: 'Default Media Folder',
      path: process.env.MEDIA_DIR || './media',
      enabled: true,
      watch: true
    }
  ],
  scanner: {
    autoWatch: true,
    generateThumbnails: true,
    thumbnailWidth: 600,
    thumbnailQuality: 80
  },
  metadata: {
    exifFallbackEnabled: true,
    stashdbEndpoint: 'https://stashdb.org/graphql',
    autoSyncTour: true,
    lastTourSyncAt: null,
    lastPerformerEnrichAt: null
  },
  display: {
    theme: 'electric-magenta',
    dateFormat: 'MMM D, YYYY',
    showMissingSets: false,
    loupeZoom: 2.5,
    loupeAutoEnable: false,
    heroMode: 'showcase',
    heroFocal: '30%',
    scrubberMode: 'both'
  },
  ai: {
    enabled: true,
    executionProvider: 'auto',
    taggerModel: 'wd-v1-4-convnext-tagger-v2',
    confidenceThreshold: 0.35,
    sampleFrames: 5,
    autoTagOnScan: false,
    ollamaUrl: 'http://localhost:11434',
    ollamaModel: 'llama3.2-vision',
    autoDescribe: true
  }
};

function formatBytesToGB(bytes) {
  if (!bytes || bytes <= 0) return '0.0 GB';
  const gb = bytes / (1024 ** 3);
  if (gb >= 1000) return `${(gb / 1024).toFixed(2)} TB`;
  return `${gb.toFixed(1)} GB`;
}

function getDiskSpaceForPath(targetPath) {
  try {
    const checkPath = fs.existsSync(targetPath) ? targetPath : ROOT_DIR;
    if (typeof fs.statfsSync === 'function') {
      const stats = fs.statfsSync(checkPath);
      const total = stats.blocks * stats.bsize;
      const free = stats.bavail * stats.bsize;
      const used = Math.max(0, total - free);
      const usedPercent = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
      return {
        totalBytes: total,
        freeBytes: free,
        usedBytes: used,
        usedPercent,
        totalFormatted: formatBytesToGB(total),
        freeFormatted: formatBytesToGB(free),
        usedFormatted: formatBytesToGB(used),
        summary: `${formatBytesToGB(free)} free of ${formatBytesToGB(total)} (${usedPercent}% used)`
      };
    }
  } catch (_) {}
  return {
    totalBytes: 0,
    freeBytes: 0,
    usedBytes: 0,
    usedPercent: 0,
    totalFormatted: 'N/A',
    freeFormatted: 'N/A',
    usedFormatted: 'N/A',
    summary: 'Local volume mounted'
  };
}

class ConfigManager {
  constructor() {
    this.config = this.load();
  }

  load() {
    if (!fs.existsSync(CONFIG_PATH)) {
      this.save(DEFAULT_CONFIG);
      return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    }

    try {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      
      // Determine server configuration with environment overrides taking precedence
      const serverConfig = {
        ...DEFAULT_CONFIG.server,
        ...(parsed.server || {})
      };
      if (process.env.PORT) serverConfig.port = parseInt(process.env.PORT, 10);
      if (process.env.HOST) serverConfig.host = process.env.HOST;

      const mediaPaths = (parsed.mediaPaths && parsed.mediaPaths.length > 0)
        ? parsed.mediaPaths
        : DEFAULT_CONFIG.mediaPaths;

      // If MEDIA_DIR is explicitly passed via env, update the primary source path
      if (process.env.MEDIA_DIR) {
        const primarySource = mediaPaths.find(p => p.id === 'primary');
        if (primarySource) {
          primarySource.path = process.env.MEDIA_DIR;
          primarySource.enabled = true;
        }
      }

      return {
        ...DEFAULT_CONFIG,
        ...parsed,
        server: serverConfig,
        scanner: { ...DEFAULT_CONFIG.scanner, ...(parsed.scanner || {}) },
        metadata: { ...DEFAULT_CONFIG.metadata, ...(parsed.metadata || {}) },
        display: { ...DEFAULT_CONFIG.display, ...(parsed.display || {}) },
        ai: { ...DEFAULT_CONFIG.ai, ...(parsed.ai || {}) },
        mediaPaths
      };
    } catch (err) {
      console.error('Error reading config.json, using defaults:', err);
      return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    }
  }

  save(newConfig = this.config) {
    this.config = newConfig;
    try {
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(this.config, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to write config.json:', err);
    }
  }

  getConfig() {
    // Return config with live existence check and disk space telemetry for paths
    const resolvedPaths = this.config.mediaPaths.map(p => {
      const resolved = path.isAbsolute(p.path) ? p.path : path.resolve(ROOT_DIR, p.path);
      const exists = fs.existsSync(resolved);
      const disk = getDiskSpaceForPath(resolved);
      return {
        ...p,
        resolvedPath: resolved,
        exists,
        disk
      };
    });

    return {
      ...this.config,
      mediaPaths: resolvedPaths
    };
  }

  getResolvedMediaPaths(onlyEnabled = true) {
    return this.config.mediaPaths
      .filter(p => !onlyEnabled || p.enabled)
      .map(p => {
        const resolved = path.isAbsolute(p.path) ? p.path : path.resolve(ROOT_DIR, p.path);
        return {
          ...p,
          resolvedPath: resolved,
          exists: fs.existsSync(resolved)
        };
      });
  }

  addMediaPath(name, customPath, watch = true) {
    const trimmedPath = customPath.trim();
    const id = 'source-' + Date.now().toString(36);
    const newEntry = {
      id,
      name: name.trim() || path.basename(trimmedPath) || 'Custom Path',
      path: trimmedPath,
      enabled: true,
      watch: !!watch
    };

    this.config.mediaPaths.push(newEntry);
    this.save();
    return newEntry;
  }

  removeMediaPath(id) {
    const idx = this.config.mediaPaths.findIndex(p => p.id === id);
    if (idx > -1) {
      const removed = this.config.mediaPaths.splice(idx, 1)[0];
      this.save();
      return removed;
    }
    return null;
  }

  updateMediaPath(id, updates = {}) {
    const entry = this.config.mediaPaths.find(p => p.id === id);
    if (!entry) return null;

    if (updates.name !== undefined) entry.name = updates.name;
    if (updates.path !== undefined) entry.path = updates.path;
    if (updates.enabled !== undefined) entry.enabled = updates.enabled;
    if (updates.watch !== undefined) entry.watch = updates.watch;

    this.save();
    return entry;
  }

  updateAiConfig(updates = {}) {
    this.config.ai = {
      ...this.config.ai,
      ...updates
    };
    this.save();
    return this.config.ai;
  }

  updateSettings(partial = {}) {
    if (partial.scanner) {
      this.config.scanner = { ...this.config.scanner, ...partial.scanner };
    }
    if (partial.metadata) {
      this.config.metadata = { ...this.config.metadata, ...partial.metadata };
    }
    if (partial.display) {
      this.config.display = { ...this.config.display, ...partial.display };
    }
    if (partial.ai) {
      this.config.ai = { ...this.config.ai, ...partial.ai };
    }
    if (partial.stashdb) {
      this.config.stashdb = { ...(this.config.stashdb || {}), ...partial.stashdb };
    }
    this.save();
    return this.getConfig();
  }
  updateStashDbConfig({ apiKey, endpoint } = {}) {
    if (!this.config.stashdb) this.config.stashdb = {};
    if (apiKey !== undefined) this.config.stashdb.apiKey = apiKey;
    if (endpoint !== undefined) this.config.stashdb.endpoint = endpoint;
    this.save();
    return this.config.stashdb;
  }
}

const configManager = new ConfigManager();
module.exports = configManager;
