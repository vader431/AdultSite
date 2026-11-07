/**
 * WeLiveTogether Configuration Manager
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
      id: 'wlt-main',
      name: 'We Live Together 1080p (D:\\WeLiveTogether.com)',
      path: 'D:\\WeLiveTogether.com',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'WE LIVE TOGETHER',
    tagline: 'Miami Reality Loft & All-Girl Cinema Vault',
    theme: 'theme-cyan-coral',
    dateFormat: 'YYYY-MM-DD'
  },
  scrubber: {
    mode: 'both', // 'both' | 'videos' | 'photos' | 'disabled'
    points: 5,
    showTrack: true,
    autoReset: true
  },
  metadata: {
    parseDates: true,
    loftRooms: true,
    officialApiProvider: true
  },
  scanner: {
    autoWatch: true,
    generateThumbnails: true
  }
};

let currentConfig = null;

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      currentConfig = {
        ...DEFAULT_CONFIG,
        ...parsed,
        server: { ...DEFAULT_CONFIG.server, ...(parsed.server || {}) },
        gallery: { ...DEFAULT_CONFIG.gallery, ...(parsed.gallery || {}) },
        scanner: { ...DEFAULT_CONFIG.scanner, ...(parsed.scanner || {}) },
        scrubber: { ...DEFAULT_CONFIG.scrubber, ...(parsed.scrubber || {}) },
        metadata: { ...DEFAULT_CONFIG.metadata, ...(parsed.metadata || {}) }
      };
    } else {
      currentConfig = { ...DEFAULT_CONFIG };
      saveConfig(currentConfig);
    }
  } catch (err) {
    currentConfig = { ...DEFAULT_CONFIG };
  }
  return currentConfig;
}

function saveConfig(cfg) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
    currentConfig = cfg;
    return true;
  } catch (err) {
    return false;
  }
}

module.exports = {
  getConfig() {
    if (!currentConfig) loadConfig();
    return currentConfig;
  },
  save(newConfig) {
    return saveConfig(newConfig);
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
