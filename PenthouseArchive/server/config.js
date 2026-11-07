/**
 * PenthouseArchive Configuration Manager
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
      id: 'penthouse-main',
      name: 'Penthouse Photo Sets (F:\\Penthouse.com)',
      path: 'F:\\Penthouse.com',
      watch: true,
      enabled: true
    },
    {
      id: 'penthouse-nikki',
      name: 'Penthouse Pet Portfolio (F:\\Nikki Benz)',
      path: 'F:\\Nikki Benz',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'PENTHOUSE GOLD',
    tagline: 'Legacy Pet of the Year & Editorial Atelier Archive',
    theme: 'theme-penthouse-gold',
    dateFormat: 'YYYY-MM-DD'
  },
  scanner: {
    autoWatch: true,
    generateThumbnails: true,
    defaultMode: 'incremental'
  },
  metadata: {
    autoSyncOfficial: true,
    autoAssignPoty: true,
    preferOfficialCovers: true,
    exifFallback: true,
    stashdbEndpoint: 'https://stashdb.org/graphql',
    stashdbApiKey: ''
  },
  display: {
    theme: 'theme-penthouse-gold',
    dateFormat: 'YYYY-MM-DD',
    readerView: 'double',
    showMissingSets: false,
    heroBannerMode: 'showcase',
    backdropFitMode: 'mosaic',
    backdropFocalY: 22
  },
  ai: {
    executionProvider: 'Auto',
    wd14Confidence: 0.35,
    ollamaEndpoint: 'http://localhost:11434',
    ollamaModel: 'llama3.2-vision:11b',
    enableFaceIndex: true
  }
};

let currentConfig = null;

function resolveMediaPath(rawPath) {
  if (!rawPath) return '';
  const isWinDrive = /^[a-zA-Z]:[\\/]/.test(rawPath);
  if (isWinDrive || path.isAbsolute(rawPath)) {
    return rawPath;
  }
  return path.resolve(__dirname, '..', rawPath);
}

function enrichPathsWithStatus(mediaPaths = []) {
  return mediaPaths.map(p => {
    const resolvedPath = resolveMediaPath(p.path);
    let exists = false;
    try {
      exists = fs.existsSync(resolvedPath);
    } catch (_) {
      exists = false;
    }
    return {
      ...p,
      resolvedPath,
      exists
    };
  });
}

function mergeConfig(base, override = {}) {
  const merged = {
    ...base,
    ...override,
    server: { ...base.server, ...(override.server || {}) },
    gallery: { ...base.gallery, ...(override.gallery || {}) },
    scanner: { ...base.scanner, ...(override.scanner || {}) },
    metadata: { ...base.metadata, ...(override.metadata || {}) },
    display: { ...base.display, ...(override.display || {}) },
    ai: { ...base.ai, ...(override.ai || {}) },
    mediaPaths: Array.isArray(override.mediaPaths) ? override.mediaPaths : base.mediaPaths
  };
  // Keep gallery.theme and gallery.dateFormat synced with display
  merged.gallery.theme = merged.display.theme || merged.gallery.theme;
  merged.gallery.dateFormat = merged.display.dateFormat || merged.gallery.dateFormat;
  return merged;
}

function loadConfig() {
  try {
    const defaultMediaDir = path.resolve(__dirname, '..', 'media');
    if (!fs.existsSync(defaultMediaDir)) {
      fs.mkdirSync(defaultMediaDir, { recursive: true });
    }
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      currentConfig = mergeConfig(DEFAULT_CONFIG, parsed);
    } else {
      currentConfig = mergeConfig(DEFAULT_CONFIG, {});
      saveConfig(currentConfig);
    }
  } catch (err) {
    currentConfig = mergeConfig(DEFAULT_CONFIG, {});
  }
  return currentConfig;
}

function saveConfig(cfg) {
  try {
    const merged = mergeConfig(currentConfig || DEFAULT_CONFIG, cfg);
    // Strip transient runtime properties before saving to disk
    const cleanToSave = {
      ...merged,
      mediaPaths: (merged.mediaPaths || []).map(({ exists, resolvedPath, ...rest }) => rest)
    };
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(cleanToSave, null, 2), 'utf8');
    currentConfig = cleanToSave;
    return true;
  } catch (err) {
    return false;
  }
}

module.exports = {
  getConfig() {
    if (!currentConfig) loadConfig();
    return {
      ...currentConfig,
      mediaPaths: enrichPathsWithStatus(currentConfig.mediaPaths)
    };
  },
  save(newConfig) {
    return saveConfig(newConfig);
  },
  verifyPath(inputPath) {
    const resolvedPath = resolveMediaPath(inputPath);
    let exists = false;
    try {
      exists = fs.existsSync(resolvedPath);
    } catch (_) {
      exists = false;
    }
    return { path: inputPath, resolvedPath, exists };
  },
  getMediaPaths() {
    const cfg = this.getConfig();
    return (cfg.mediaPaths || []).filter(p => p.enabled);
  }
};
