const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const { writeFileAtomic } = require('./atomic_fs');

const VAULT_CODE = 'ITC';
const VAULT_NAME = 'InTheCrack Vault';
const BASE32_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function getValidationSalt() {
  return (process.env.LICENSE_VALIDATION_SALT || '').trim();
}

function getDevMasterPassword() {
  return (process.env.LICENSE_DEV_PASSWORD || '').trim().toUpperCase();
}

function safeStringEqual(a, b) {
  if (!a || !b) return false;
  const bufA = crypto.createHash('sha256').update(String(a)).digest();
  const bufB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const LICENSE_FILE = path.join(DATA_DIR, 'license.json');

const TIERS = {
  VIP: { name: 'VIP Lifetime Collector', badge: '🌟 VIP Lifetime', level: 3 },
  STD: { name: 'Standard Edition', badge: '⭐ Standard', level: 2 },
  TRL: { name: '30-Day Evaluation Pass', badge: '⏳ 30-Day Trial', level: 1 },
  DEV: { name: 'Developer Master Bypass', badge: '🛠️ Dev Master', level: 99 }
};

function encodeBase32(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
      value = value & ((1 << bits) - 1);
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function computeSignatureTag(vCode, tCode, entropy, expiryDays) {
  const salt = getValidationSalt();
  if (!salt) return null;
  const payload = `${vCode}:${tCode}:${entropy}:${expiryDays}`;
  const hmac = crypto.createHmac('sha256', salt);
  hmac.update(payload);
  const digest = hmac.digest();
  return encodeBase32(digest).slice(0, 12);
}

/**
 * Verify key offline without any network connectivity
 */
function verifyKey(keyString) {
  if (!keyString || typeof keyString !== 'string') {
    return { valid: false, reason: 'Key is empty or missing' };
  }

  const cleanKey = keyString.trim().toUpperCase();

  // 1. Dev Master Password Bypass (only enabled when LICENSE_DEV_PASSWORD is set)
  const devPassword = getDevMasterPassword();
  if (devPassword && safeStringEqual(cleanKey, devPassword)) {
    return {
      valid: true,
      mode: 'DEV_MASTER_BYPASS',
      vault: 'ALL',
      vaultName: 'All Vaults (Dev Override)',
      tier: 'DEV',
      tierName: TIERS.DEV.name,
      badge: TIERS.DEV.badge,
      recipient: 'Developer Test Station',
      isDevBypass: true,
      isTrial: false,
      expiresAt: null
    };
  }

  // 2. Parse Serial Key: PREFIX-TIER-ENTROPY-SIG1-SIG2-SIG3
  const parts = cleanKey.split('-');
  if (parts.length !== 6) {
    return { valid: false, reason: 'Invalid key format. Expected 6 hyphen-delimited segments (e.g. ITC-VIP-XXXX-YYYY-ZZZZ-WWWW).' };
  }

  const [vCode, tCode, entropy, sig1, sig2, sig3] = parts;

  // Vault check: Must be for InTheCrack (ITC) or Master (ALL)
  if (vCode !== VAULT_CODE && vCode !== 'ALL') {
    return { valid: false, reason: `Serial key is issued for vault "${vCode}", but this installation is "${VAULT_CODE}" (${VAULT_NAME}).` };
  }

  if (!TIERS[tCode]) {
    return { valid: false, reason: `Invalid license tier code: "${tCode}"` };
  }

  const expiryDays = tCode === 'TRL' ? 30 : 0;
  const signatureSegment = `${sig1}${sig2}${sig3}`;
  const expectedSigTag = computeSignatureTag(vCode, tCode, entropy, expiryDays);
  if (!expectedSigTag) {
    return { valid: false, reason: 'Offline license verification salt is not configured (set LICENSE_VALIDATION_SALT).' };
  }

  if (!safeStringEqual(signatureSegment, expectedSigTag)) {
    return { valid: false, reason: 'Cryptographic signature verification failed. Key checksum does not match.' };
  }

  return {
    valid: true,
    mode: 'CRYPTOGRAPHIC_KEY',
    vault: vCode,
    vaultName: vCode === 'ALL' ? 'All-Access Studio Pass' : VAULT_NAME,
    tier: tCode,
    tierName: TIERS[tCode].name,
    badge: TIERS[tCode].badge,
    entropy,
    isDevBypass: false,
    isTrial: tCode === 'TRL',
    expiryDays
  };
}

/**
 * Detect Docker container environment (Docker / NAS / unRAID / TrueNAS)
 * Docker environments run 100% unlocked by default with zero activation gate.
 */
function isDockerEnvironment() {
  if (process.env.DOCKER === 'false' || process.env.DOCKER_CONTAINER === 'false') return false;
  return fs.existsSync('/.dockerenv') || process.env.DOCKER_CONTAINER === 'true' || process.env.DOCKER === 'true';
}

/**
 * Check if the instance was installed via installer distribution or desktop app
 * (Standalone local workspace / folder runs 100% unlocked by default)
 */
function isInstallerEnforced(options = {}) {
  // Docker is ALWAYS 100% unlocked with zero licensing required
  if (isDockerEnvironment()) return false;

  // Desktop client app check (passed via query or header)
  if (options && (options.isDesktop || options.client === 'desktop')) return true;

  if (process.env.ENFORCE_LICENSE === 'true') return true;
  const flagPath = path.join(DATA_DIR, 'installed.flag');
  if (fs.existsSync(flagPath)) return true;
  try {
    const configPath = path.join(__dirname, '..', 'config.json');
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (cfg.requireLicense === true) return true;
    }
  } catch (_) {}
  return false;
}

/**
 * Read saved license and verify integrity
 */
function getLicenseStatus(options = {}) {
  // Docker container environments are 100% unlocked
  if (isDockerEnvironment()) {
    return {
      activated: true,
      vaultCode: VAULT_CODE,
      vaultName: VAULT_NAME,
      key: 'DOCKER-CONTAINER-FULL-ACCESS',
      recipient: 'Docker Container Station',
      activatedAt: new Date().toISOString(),
      tier: 'VIP',
      tierName: 'Docker Unrestricted Container',
      badge: '🐳 DOCKER UNLOCKED',
      mode: 'DOCKER_CONTAINER',
      isDocker: true,
      expiresAt: null
    };
  }

  if (!fs.existsSync(LICENSE_FILE)) {
    // Standalone local workspace / folder: 100% FULLY UNLOCKED BY DEFAULT!
    if (!isInstallerEnforced(options)) {
      return {
        activated: true,
        vaultCode: VAULT_CODE,
        vaultName: VAULT_NAME,
        key: 'STANDALONE-FULL-ACCESS',
        recipient: 'Local Standalone Station',
        activatedAt: new Date().toISOString(),
        tier: 'VIP',
        tierName: 'VIP Standalone Collector',
        badge: '🌟 VIP STANDALONE',
        mode: 'STANDALONE_DIRECT_ACCESS',
        isDevBypass: true,
        isStandalone: true,
        expiresAt: null
      };
    }

    return {
      activated: false,
      showcase: true,
      vaultCode: VAULT_CODE,
      vaultName: VAULT_NAME,
      message: 'Vault running in Desktop Showcase Mode. Product key required to unlock full media.'
    };
  }

  try {
    const raw = fs.readFileSync(LICENSE_FILE, 'utf8');
    const record = JSON.parse(raw);
    const verification = verifyKey(record.key);

    if (!verification.valid) {
      return {
        activated: false,
        vaultCode: VAULT_CODE,
        vaultName: VAULT_NAME,
        reason: 'Stored license failed verification: ' + verification.reason
      };
    }

    // Check trial expiration if applicable
    if (verification.isTrial && record.activatedAt) {
      const activatedTime = new Date(record.activatedAt).getTime();
      const expirationTime = activatedTime + (30 * 24 * 60 * 60 * 1000);
      if (Date.now() > expirationTime) {
        return {
          activated: false,
          expired: true,
          vaultCode: VAULT_CODE,
          vaultName: VAULT_NAME,
          reason: '30-Day Evaluation Pass has expired.'
        };
      }
      verification.expiresAt = new Date(expirationTime).toISOString();
    }

    return {
      activated: true,
      vaultCode: VAULT_CODE,
      vaultName: VAULT_NAME,
      key: record.key,
      recipient: record.recipient || verification.recipient || 'Licensed User',
      activatedAt: record.activatedAt,
      tier: verification.tier,
      tierName: verification.tierName,
      badge: verification.badge,
      mode: verification.mode,
      isDevBypass: verification.isDevBypass,
      expiresAt: verification.expiresAt || null
    };
  } catch (err) {
    return {
      activated: false,
      vaultCode: VAULT_CODE,
      vaultName: VAULT_NAME,
      reason: 'Error reading license: ' + err.message
    };
  }
}

/**
 * Activate the installation with a key or master password
 */
function activateLicense(keyString, recipient = '') {
  const result = verifyKey(keyString);
  if (!result.valid) {
    return { success: false, reason: result.reason };
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const record = {
    key: keyString.trim().toUpperCase(),
    recipient: recipient.trim() || result.recipient || 'Licensed User',
    activatedAt: new Date().toISOString(),
    tier: result.tier,
    vault: result.vault,
    mode: result.mode
  };

  writeFileAtomic(LICENSE_FILE, JSON.stringify(record, null, 2), { encoding: 'utf8', backup: true });

  return {
    success: true,
    license: getLicenseStatus()
  };
}

/**
 * Deactivate installation (for testing / reset)
 */
function deactivateLicense() {
  if (fs.existsSync(LICENSE_FILE)) {
    fs.unlinkSync(LICENSE_FILE);
  }
  return { success: true, activated: false };
}

module.exports = {
  VAULT_CODE,
  VAULT_NAME,
  verifyKey,
  getLicenseStatus,
  activateLicense,
  deactivateLicense
};

