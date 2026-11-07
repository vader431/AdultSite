/**
 * CinemaVault Configuration Manager
 */
const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');

const DEFAULT_CONFIG = {
  server: {
    port: 3000,
    host: '0.0.0.0'
  },
  mediaPaths: [
    {
      id: 'primary',
      name: 'Default Media Folder',
      path: './media',
      watch: true,
      enabled: true
    },
    {
      id: 'filmy-main',
      name: 'Feature Films Archive (D:\\FILMY)',
      path: 'D:\\FILMY',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'CINEMAVAULT',
    tagline: 'THEATRICAL ARCHIVE',
    theme: 'theme-gold',
    defaultBoxView: 'front',
    dateFormat: 'YYYY',
    defaultSort: 'release_date',
    showMissingGaps: true,
    hoverScrubber: true
  },
  scanner: {
    autoWatch: true,
    generateThumbnails: true,
    extractChapters: true,
    defaultChapterCount: 6,
    nfoParsing: true
  },
  providers: {
    gammaAlgolia: true,
    project1Service: true,
    stashDbGraphql: true,
    tmdbEnrichment: true
  },
  ai: {
    executionProvider: 'directml',
    ffmpegQuality: '80',
    maxWorkers: 4,
    sceneCastRecognition: true,
    faststartValidation: true
  }
};

let currentConfig = null;

function mergeConfig(base, override) {
  if (!override || typeof override !== 'object') return { ...base };
  return {
    ...base,
    ...override,
    server: { ...base.server, ...(override.server || {}) },
    mediaPaths: Array.isArray(override.mediaPaths) ? override.mediaPaths : base.mediaPaths,
    gallery: { ...base.gallery, ...(override.gallery || {}) },
    scanner: { ...base.scanner, ...(override.scanner || {}) },
    providers: { ...base.providers, ...(override.providers || {}) },
    ai: { ...base.ai, ...(override.ai || {}) }
  };
}

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      currentConfig = mergeConfig(DEFAULT_CONFIG, JSON.parse(raw));
    } else {
      currentConfig = mergeConfig(DEFAULT_CONFIG, {});
      saveConfig(currentConfig);
    }
  } catch (err) {
    console.error('[Config] Failed to load config.json, using defaults:', err.message);
    currentConfig = mergeConfig(DEFAULT_CONFIG, {});
  }
  return currentConfig;
}

function saveConfig(cfg) {
  try {
    const merged = mergeConfig(DEFAULT_CONFIG, cfg);
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), 'utf8');
    currentConfig = merged;
    return true;
  } catch (err) {
    console.error('[Config] Failed to save config.json:', err.message);
    return false;
  }
}

module.exports = {
  DEFAULT_CONFIG,
  getConfig() {
    if (!currentConfig) loadConfig();
    return currentConfig;
  },
  save(newConfig) {
    return saveConfig(newConfig);
  },
  reset() {
    return saveConfig(DEFAULT_CONFIG);
  },
  getMediaPaths() {
    const cfg = this.getConfig();
    return (cfg.mediaPaths || [])
      .filter(p => p.enabled)
      .map(p => ({
        ...p,
        resolvedPath: path.isAbsolute(p.path) ? p.path : path.resolve(__dirname, '..', p.path)
      }));
  }
};
