const os = require('node:os');
const path = require('node:path');

const APP_NAMESPACE = 'studiosites';

/**
 * Resolve XDG-compliant base directories when XDG_* env vars or
 * USE_XDG_PATHS=1 are enabled, falling back to repo-local directories
 * so existing portable/Docker layouts keep working unchanged.
 */
function resolveXdgBase(envVar, fallbackSubdir) {
  const explicit = process.env[envVar];
  if (explicit && explicit.trim()) {
    return path.resolve(explicit.trim());
  }
  if (process.env.USE_XDG_PATHS === '1') {
    return path.join(os.homedir(), fallbackSubdir);
  }
  return null;
}

function sanitizeSegment(name) {
  return String(name || 'default')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^\.+/, '');
}

function getConfigDir(vaultName, fallbackDir) {
  const xdg = resolveXdgBase('XDG_CONFIG_HOME', '.config');
  if (xdg) {
    return path.join(xdg, APP_NAMESPACE, sanitizeSegment(vaultName));
  }
  return fallbackDir || path.resolve(__dirname, '..', sanitizeSegment(vaultName));
}

function getDataDir(vaultName, fallbackDir) {
  const xdg = resolveXdgBase('XDG_DATA_HOME', path.join('.local', 'share'));
  if (xdg) {
    return path.join(xdg, APP_NAMESPACE, sanitizeSegment(vaultName));
  }
  return fallbackDir || path.resolve(__dirname, '..', sanitizeSegment(vaultName), 'data');
}

function getCacheDir(vaultName, fallbackDir) {
  const xdg = resolveXdgBase('XDG_CACHE_HOME', '.cache');
  if (xdg) {
    return path.join(xdg, APP_NAMESPACE, sanitizeSegment(vaultName));
  }
  return fallbackDir || path.resolve(__dirname, '..', sanitizeSegment(vaultName), 'cache');
}

module.exports = {
  APP_NAMESPACE,
  getConfigDir,
  getDataDir,
  getCacheDir
};
