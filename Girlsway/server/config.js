/**
 * Girlsway Configuration Manager
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'config.json');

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
      id: 'girlsway-main',
      name: 'GirlsWay 4K & HD Cinema',
      path: 'F:\\GirlsWay.com',
      watch: true,
      enabled: true
    },
    {
      id: 'sweetheart-video',
      name: 'Sweetheart Video 1080p',
      path: 'F:\\1.[SweetheartVideo.com] 1080p',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'GIRLSWAY CINEMA',
    tagline: 'Narrative Romance, Chemistry Matrix & Episodic Series',
    theme: 'theme-mauve',
    dateFormat: 'MMM D, YYYY'
  },
  scanner: {
    autoWatch: true,
    generateThumbnails: true,
    thumbnailWidth: 600,
    thumbnailQuality: 82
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
      return { ...DEFAULT_CONFIG, ...parsed };
    } catch (_) {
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
    const cfg = JSON.parse(JSON.stringify(this.config));
    cfg.mediaPaths = cfg.mediaPaths.map(mp => ({
      ...mp,
      exists: fs.existsSync(mp.path),
      resolvedPath: path.resolve(ROOT_DIR, mp.path)
    }));
    return cfg;
  }

  getResolvedMediaPaths(onlyEnabled = true) {
    return this.getConfig().mediaPaths.filter(mp => !onlyEnabled || mp.enabled);
  }
}

module.exports = new ConfigManager();
