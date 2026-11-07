const fs = require('node:fs');
const path = require('node:path');
const configManager = require('./config');
const { scanLocalMediaDirectory } = require('./scanner');

let activeWatchers = [];
let debounceTimer = null;

function triggerDebouncedScan(changedPath) {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    console.log(`⚡ Detected media directory change (${changedPath}). Running live sync scan...`);
    try {
      scanLocalMediaDirectory();
    } catch (err) {
      console.error('Error during live sync scan:', err);
    }
  }, 2500);
}

/**
 * Start watching all configured media directories
 */
function startMediaWatcher() {
  // Close any existing watchers
  for (const w of activeWatchers) {
    try { w.close(); } catch (e) {}
  }
  activeWatchers = [];

  const sources = configManager.getResolvedMediaPaths(true);

  for (const source of sources) {
    if (!source.watch) continue;

    if (!fs.existsSync(source.resolvedPath)) {
      if (source.id === 'primary') {
        try { fs.mkdirSync(source.resolvedPath, { recursive: true }); } catch (_) {}
      } else {
        continue;
      }
    }

    try {
      const watcher = fs.watch(source.resolvedPath, { recursive: true }, (eventType, filename) => {
        if (!filename) return;
        if (filename.startsWith('.') || filename.endsWith('.tmp') || filename.includes('cache')) return;
        triggerDebouncedScan(path.join(source.name, filename));
      });

      watcher.on('error', (err) => {
        console.warn(`[Watcher Warning] ${source.name}:`, err.message);
      });

      activeWatchers.push(watcher);
      console.log(`👁️ Watching [${source.name}]: ${source.resolvedPath}`);
    } catch (err) {
      console.warn(`Could not watch directory "${source.resolvedPath}":`, err.message);
    }
  }
}

module.exports = { startMediaWatcher };
