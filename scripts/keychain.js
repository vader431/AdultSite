/**
 * OS Keychain & BYOK Secret Helper
 * Never persists plaintext API keys to disk. Reads/writes via native OS keychain
 * when available (macOS `security`, Linux `secret-tool`) with process.env fallback.
 */

const { execFileSync } = require('node:child_process');

const DEFAULT_SERVICE = 'studiosites-ecosystem';
const KEY_NAME_RE = /^[A-Z0-9_.-]{1,64}$/i;

function assertValidKeyName(keyName) {
  const k = String(keyName || '').trim();
  if (!KEY_NAME_RE.test(k)) {
    throw new Error(`Invalid keychain key name: ${k}`);
  }
  return k;
}

function getSecret(keyName, envVarName = null) {
  const key = assertValidKeyName(keyName);
  const envKey = envVarName || key;
  if (process.env[envKey]) {
    return { value: process.env[envKey], source: 'env' };
  }

  try {
    if (process.platform === 'darwin') {
      const out = execFileSync(
        'security',
        ['find-generic-password', '-s', DEFAULT_SERVICE, '-a', key, '-w'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2500 }
      ).trim();
      if (out) return { value: out, source: 'macos-keychain' };
    } else if (process.platform === 'linux') {
      const out = execFileSync(
        'secret-tool',
        ['lookup', 'service', DEFAULT_SERVICE, 'account', key],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2500 }
      ).trim();
      if (out) return { value: out, source: 'linux-secret-service' };
    }
  } catch (_) {
    // Keychain tool unavailable or secret not present
  }

  return { value: null, source: 'none' };
}

function setSecret(keyName, secretValue) {
  const key = assertValidKeyName(keyName);
  const value = String(secretValue ?? '');
  if (!value) {
    throw new Error('Secret value cannot be empty');
  }

  if (process.platform === 'darwin') {
    execFileSync(
      'security',
      ['add-generic-password', '-U', '-s', DEFAULT_SERVICE, '-a', key, '-w', value],
      { stdio: ['ignore', 'ignore', 'pipe'], timeout: 3000 }
    );
    return { stored: true, backend: 'macos-keychain' };
  }

  if (process.platform === 'linux') {
    execFileSync(
      'secret-tool',
      ['store', `--label=${DEFAULT_SERVICE}:${key}`, 'service', DEFAULT_SERVICE, 'account', key],
      { input: value, stdio: ['pipe', 'ignore', 'pipe'], timeout: 3000 }
    );
    return { stored: true, backend: 'linux-secret-service' };
  }

  return { stored: false, backend: 'env-only' };
}

module.exports = {
  DEFAULT_SERVICE,
  getSecret,
  setSecret
};
