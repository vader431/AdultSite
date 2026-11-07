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
  display: {
    theme: 'laser-pink',
    dateFormat: 'YYYY-MM-DD',
    showMissingEpisodes: false,
    scrubberSensitivity: 'medium',
    heroBackdropMode: 'zero-crop'
  },
  stashdb: {
    apiKey: '',
    endpoint: 'https://stashdb.org/graphql'
  },
  ai: {
    enabled: true,
    taggerModel: 'wd-v1-4-convnext-tagger-v2',
    confidenceThreshold: 0.35,
    sampleFrames: 5,
    autoTagOnScan: false,
    ollamaUrl: 'http://localhost:11434',
    ollamaModel: 'llama3.2-vision',
    autoDescribe: true,
    executionProvider: 'CPUExecutionProvider'
  }
};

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
    // Return config with live existence check for paths
    const resolvedPaths = this.config.mediaPaths.map(p => {
      const resolved = path.isAbsolute(p.path) ? p.path : path.resolve(ROOT_DIR, p.path);
      return {
        ...p,
        resolvedPath: resolved,
        exists: fs.existsSync(resolved)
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

  updateStashDbConfig(updates = {}) {
    this.config.stashdb = {
      ...(this.config.stashdb || DEFAULT_CONFIG.stashdb),
      ...updates
    };
    this.save();
    return this.config.stashdb;
  }

  updateMetadataConfig(updates = {}) {
    this.config.metadata = {
      ...(this.config.metadata || {}),
      ...updates
    };
    this.save();
    return this.config.metadata;
  }

  updateDisplayConfig(updates = {}) {
    this.config.display = {
      ...(this.config.display || DEFAULT_CONFIG.display),
      ...updates
    };
    this.save();
    return this.config.display;
  }

  updateConfig(updates = {}) {
    if (updates.display) this.updateDisplayConfig(updates.display);
    if (updates.stashdb) this.updateStashDbConfig(updates.stashdb);
    if (updates.metadata) this.updateMetadataConfig(updates.metadata);
    if (updates.ai) this.updateAiConfig(updates.ai);
    if (updates.mediaPaths) {
      this.config.mediaPaths = updates.mediaPaths;
      this.save();
    }
    if (updates.server) {
      this.config.server = { ...(this.config.server || DEFAULT_CONFIG.server), ...updates.server };
      this.save();
    }
    if (updates.scanner) {
      this.config.scanner = { ...(this.config.scanner || DEFAULT_CONFIG.scanner), ...updates.scanner };
      this.save();
    }
    return this.getConfig();
  }
}

const configManager = new ConfigManager();
module.exports = configManager;
