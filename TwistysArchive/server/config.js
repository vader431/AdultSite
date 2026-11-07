/**
 * TwistysArchive Storage & Path Configuration
 */
const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');

function getConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    return {
      server: { port: 3000, host: '0.0.0.0' },
      mediaPaths: [{ id: 'primary', name: 'Default Media', path: './media', watch: true, enabled: true }],
      gallery: { name: 'TWISTYS ARCHIVE', theme: 'theme-nexora' },
      metadata: {
        official_sync: true,
        stashdb_endpoint: 'https://stashdb.org/graphql',
        stashdb_api_key: '',
        read_exif: true
      },
      display: {
        theme: 'theme-nexora',
        date_format: 'YYYY-MM-DD',
        show_missing_sets: false,
        zero_crop_hero: false,
        scrubber_mode: 'both',
        silhouette_mode: 'enabled_all',
        silhouette_enabled: true,
        bust_visualizer_enabled: true,
        spider_radar_enabled: true,
        spline_tension: 1.0,
        cup_projection_scale: 1.0,
        hourglass_scale: 1.0,
        upper_pole_mode: 'auto',
        spline_render_style: 'filled_glow'
      },
      ai: {
        execution_provider: 'DirectML',
        worker_threads: 4,
        face_confidence: 0.75
      }
    };
  }
  const loaded = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  return {
    server: { port: 3000, host: '0.0.0.0', ...loaded.server },
    mediaPaths: loaded.mediaPaths || [{ id: 'primary', name: 'Default Media', path: './media', watch: true, enabled: true }],
    gallery: { name: 'TWISTYS ARCHIVE', theme: 'theme-nexora', ...loaded.gallery },
    metadata: {
      official_sync: true,
      stashdb_endpoint: 'https://stashdb.org/graphql',
      stashdb_api_key: '',
      read_exif: true,
      ...loaded.metadata
    },
    display: {
      theme: 'theme-nexora',
      date_format: 'YYYY-MM-DD',
      show_missing_sets: false,
      zero_crop_hero: false,
      scrubber_mode: 'both',
      silhouette_mode: 'enabled_all',
      silhouette_enabled: true,
      bust_visualizer_enabled: true,
      spider_radar_enabled: true,
      spline_tension: 1.0,
      cup_projection_scale: 1.0,
      hourglass_scale: 1.0,
      upper_pole_mode: 'auto',
      spline_render_style: 'filled_glow',
      ...loaded.display
    },
    ai: {
      execution_provider: 'DirectML',
      worker_threads: 4,
      face_confidence: 0.75,
      ...loaded.ai
    }
  };
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
}

function getResolvedMediaPaths() {
  const cfg = getConfig();
  return (cfg.mediaPaths || []).filter(p => p && p.enabled !== false && typeof p.path === 'string').map(p => ({
    ...p,
    resolvedPath: path.isAbsolute(p.path) ? p.path : path.resolve(__dirname, '..', p.path)
  }));
}

module.exports = { getConfig, saveConfig, getResolvedMediaPaths };
