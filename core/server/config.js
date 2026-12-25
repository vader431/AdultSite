/**
 * Shared Core — Studio ConfigManager factory
 * Parameterized per studio root so all 9 vaults share one canonical implementation.
 */
const fs = require('node:fs');
const path = require('node:path');
const { writeFileAtomic } = require('./atomic_fs');

function buildDefaultConfig() {
  return {
    server: {
      port: 3000,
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
    ai: {
      enabled: true,
      taggerModel: 'wd-v1-4-convnext-tagger-v2',
      confidenceThreshold: 0.35,
      sampleFrames: 5,
      autoTagOnScan: false,
      ollamaUrl: 'http://localhost:11434',
      ollamaModel: 'llama3.2-vision',
      autoDescribe: true,
      executionProvider: 'auto',
      faceDetectionThreshold: 0.65,
      faceMatchThreshold: 0.52,
      maxFaceVectorsPerModel: 5
    },
    upcoming: {
      enabled: true,
      limit: 12,
      autoRefreshHours: 1,
      autoAdvance: true,
      autoAdvanceSpeed: 5,
      showOnlyVaultPerformers: false,
      countdownEnabled: true,
      showHeaderCountdown: true,
      cardCountdownScope: 'all',
      countdownFormat: 'units',
      dropHourUtc: 0,
      dropTimezoneMode: 'utc',
      autoScanOnZero: true,
      monochromeCovers: false
    },
    metadata: {
      scrapeContactSheets: true,
      scrapeSampleStills: true,
      autoSyncOnStartup: true,
      autoSyncIntervalHours: 6,
      autoSyncDatesAndLocations: true,
      lastAutoSyncTime: null
    },
    permalinks: {
      mode: 'history',
      preset: 'scene_number',
      structure: '/%scenes%/%set_number%-%slug%',
      performerStructure: '/%performers%/%slug%',
      trailingSlash: false,
      bases: {
        scenes: 'scenes',
        performers: 'performers',
        collections: 'collections',
        tags: 'tags',
        map: 'map',
        search: 'search',
        favorites: 'favorites'
      }
    }
  };
}

class ConfigManager {
  constructor(studioRoot) {
    this.rootDir = process.env.APP_ROOT || path.resolve(studioRoot);
    this.configPath = process.env.CONFIG_PATH || path.join(this.rootDir, 'config.json');
    this.defaultConfig = buildDefaultConfig();
    this.config = this.load();
  }

  load() {
    const DEFAULT_CONFIG = this.defaultConfig;
    if (!fs.existsSync(this.configPath)) {
      this.save(JSON.parse(JSON.stringify(DEFAULT_CONFIG)));
      return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    }

    try {
      const raw = fs.readFileSync(this.configPath, 'utf8');
      const parsed = JSON.parse(raw);

      const serverConfig = {
        ...DEFAULT_CONFIG.server,
        ...(parsed.server || {})
      };
      if (process.env.APP_PORT) {
        serverConfig.port = parseInt(process.env.APP_PORT, 10);
      } else if (process.env.PORT && process.env.PORT !== '8080') {
        serverConfig.port = parseInt(process.env.PORT, 10);
      } else {
        serverConfig.port = 3000;
      }
      if (process.env.HOST) serverConfig.host = process.env.HOST;

      const mediaPaths = (parsed.mediaPaths && parsed.mediaPaths.length > 0)
        ? parsed.mediaPaths
        : DEFAULT_CONFIG.mediaPaths;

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
        upcoming: { ...DEFAULT_CONFIG.upcoming, ...(parsed.upcoming || {}) },
        metadata: { ...DEFAULT_CONFIG.metadata, ...(parsed.metadata || {}) },
        permalinks: {
          ...DEFAULT_CONFIG.permalinks,
          ...(parsed.permalinks || {}),
          bases: {
            ...DEFAULT_CONFIG.permalinks.bases,
            ...((parsed.permalinks && parsed.permalinks.bases) || {})
          }
        },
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
      writeFileAtomic(this.configPath, JSON.stringify(this.config, null, 2), { encoding: 'utf8', backup: true });
    } catch (err) {
      console.error('Failed to write config.json:', err);
    }
  }

  getConfig() {
    const resolvedPaths = this.config.mediaPaths.map(p => {
      const resolved = path.isAbsolute(p.path) ? p.path : path.resolve(this.rootDir, p.path);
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
        const resolved = path.isAbsolute(p.path) ? p.path : path.resolve(this.rootDir, p.path);
        return {
          ...p,
          resolvedPath: resolved,
          exists: fs.existsSync(resolved)
        };
      });
  }

  addMediaPath(name, customPath, watch = true, enabled = true) {
    const trimmedPath = customPath.trim();
    const id = 'source-' + Date.now().toString(36);
    const newEntry = {
      id,
      name: name.trim() || path.basename(trimmedPath) || 'Custom Path',
      path: trimmedPath,
      enabled: enabled !== false,
      watch: !!watch
    };

    this.config.mediaPaths.push(newEntry);
    this.save();
    return newEntry;
  }

  removeMediaPath(id) {
    const idx = this.config.mediaPaths.findIndex(p => p.id === id || p.path === id);
    if (idx > -1) {
      const removed = this.config.mediaPaths.splice(idx, 1)[0];
      this.save();
      return removed;
    }
    return null;
  }

  updateMediaPath(id, updates = {}) {
    const entry = this.config.mediaPaths.find(p => p.id === id || p.path === id);
    if (!entry) return null;

    if (updates.name !== undefined) entry.name = updates.name;
    if (updates.path !== undefined) entry.path = updates.path;
    if (updates.enabled !== undefined) entry.enabled = Boolean(updates.enabled);
    if (updates.watch !== undefined) entry.watch = Boolean(updates.watch);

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

  updateUpcomingConfig(updates = {}) {
    this.config.upcoming = {
      ...(this.config.upcoming || this.defaultConfig.upcoming),
      ...updates
    };
    this.save();
    return this.config.upcoming;
  }

  updateStashDbConfig(updates = {}) {
    this.config.stashdb = {
      ...(this.config.stashdb || {}),
      ...updates
    };
    this.save();
    return this.config.stashdb;
  }

  updateMetadataConfig(updates = {}) {
    this.config.metadata = {
      ...(this.config.metadata || this.defaultConfig.metadata),
      ...updates
    };
    this.save();
    return this.config.metadata;
  }

  updatePermalinksConfig(updates = {}) {
    const current = this.config.permalinks || this.defaultConfig.permalinks;
    this.config.permalinks = {
      ...current,
      ...updates,
      bases: {
        ...(current.bases || this.defaultConfig.permalinks.bases),
        ...(updates.bases || {})
      }
    };
    this.save();
    return this.config.permalinks;
  }
}

function createConfigManager(studioRoot) {
  return new ConfigManager(studioRoot);
}

module.exports = {
  ConfigManager,
  createConfigManager
};
