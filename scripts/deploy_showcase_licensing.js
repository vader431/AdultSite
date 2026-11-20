/**
 * Automated Showcase Licensing Deployment Script across all Studio Vaults
 * Enforces Option B (Card-Click Gating on Desktop, 100% Unlocked in Docker/Browser)
 */

const fs = require('fs');
const path = require('path');

const studios = [
  'DigitalDesire',
  'MetArtArchive',
  'TwistysArchive',
  'GiveMePink',
  'Girlsway',
  'CinemaVault',
  'WeLiveTogether',
  'PenthouseArchive'
];

const root = path.resolve(__dirname, '..');
const adultSite = path.join(root, 'AdultSite');

// Master files from AdultSite
const masterActivationGate = fs.readFileSync(path.join(adultSite, 'client', 'js', 'activation_gate.js'), 'utf8');

console.log('============================================================================');
console.log('       DEPLOYING SHOWCASE LICENSING ENGINE ACROSS ALL 9 VAULTS              ');
console.log('============================================================================');

for (const studio of studios) {
  const studioDir = path.join(root, studio);
  if (!fs.existsSync(studioDir)) continue;
  console.log(`\n📦 Processing [${studio}]...`);

  // A. Deploy client/js/activation_gate.js
  const actGatePath = path.join(studioDir, 'client', 'js', 'activation_gate.js');
  fs.writeFileSync(actGatePath, masterActivationGate, 'utf8');
  console.log(`  ✓ Deployed client/js/activation_gate.js`);

  // B. Update server/license.js
  const serverLicensePath = path.join(studioDir, 'server', 'license.js');
  if (fs.existsSync(serverLicensePath)) {
    let licContent = fs.readFileSync(serverLicensePath, 'utf8');

    // Replace isInstallerEnforced and getLicenseStatus
    const targetPattern = /\/\*\*[\s\S]*?function isInstallerEnforced\(\)[\s\S]*?function getLicenseStatus\(\)[\s\S]*?if \(!fs\.existsSync\(LICENSE_FILE\)\) \{[\s\S]*?message: 'Vault not activated[\s\S]*?\};[\s\S]*?\}/;

    const replacement = `/**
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
  }`;

    if (targetPattern.test(licContent)) {
      licContent = licContent.replace(targetPattern, replacement);
      fs.writeFileSync(serverLicensePath, licContent, 'utf8');
      console.log(`  ✓ Updated server/license.js with Docker & Desktop detection`);
    } else {
      console.log(`  ℹ server/license.js pattern did not match directly, skipping`);
    }
  }

  // C. Update server/app.js
  const serverAppPath = path.join(studioDir, 'server', 'app.js');
  if (fs.existsSync(serverAppPath)) {
    let appContent = fs.readFileSync(serverAppPath, 'utf8');
    if (!appContent.includes("const isDesktop = req.query.client === 'desktop'")) {
      appContent = appContent.replace(
        /const status = licenseManager\.getLicenseStatus\(\);/,
        `const isDesktop = req.query.client === 'desktop' || req.query.platform === 'desktop' || req.headers['x-studiosites-client'] === 'desktop';\n    const status = licenseManager.getLicenseStatus({ isDesktop });`
      );
      fs.writeFileSync(serverAppPath, appContent, 'utf8');
      console.log(`  ✓ Updated server/app.js license endpoint`);
    }
  }

  // D. Update client/js/api.js
  const clientApiPath = path.join(studioDir, 'client', 'js', 'api.js');
  if (fs.existsSync(clientApiPath)) {
    let apiContent = fs.readFileSync(clientApiPath, 'utf8');
    if (!apiContent.includes("new URLSearchParams(window.location.search).get('client') === 'desktop'")) {
      apiContent = apiContent.replace(
        /async getLicenseStatus\(\) \{\s*const res = await fetch\('\/api\/license\/status'\);/,
        `async getLicenseStatus() {
    const isDesktop = Boolean(
      window.__TAURI__ ||
      window.electronAPI ||
      new URLSearchParams(window.location.search).get('client') === 'desktop' ||
      localStorage.getItem('vault_client_mode') === 'desktop'
    );
    const url = isDesktop ? '/api/license/status?client=desktop' : '/api/license/status';
    const res = await fetch(url);`
      );
      fs.writeFileSync(clientApiPath, apiContent, 'utf8');
      console.log(`  ✓ Updated client/js/api.js`);
    }
  }

  // E. Update client/js/app.js
  const clientAppPath = path.join(studioDir, 'client', 'js', 'app.js');
  if (fs.existsSync(clientAppPath)) {
    let appJsContent = fs.readFileSync(clientAppPath, 'utf8');
    if (!appJsContent.includes("window.ActivationGate.openModal(true, `This release requires")) {
      appJsContent = appJsContent.replace(
        /(\} else if \(cleanPath\.startsWith\('\/sets\/'\)[\s\S]*?await renderSetDetail\(main, slug, urlParams\);)/,
        `    } else if (cleanPath.startsWith('/sets/') || cleanPath.startsWith('/' + scenesBase + '/') || cleanPath.startsWith('/scenes/')) {
      if (window.ActivationGate && typeof window.ActivationGate.isActivated === 'function' && !window.ActivationGate.isActivated()) {
        const vName = (window.ActivationGate.getStatus && window.ActivationGate.getStatus()?.vaultName) || 'Studio';
        window.ActivationGate.openModal(true, \`This release requires an activated \${vName} VIP License. Enter your serial key below to unlock full 4K streaming.\`);
        return;
      }
      const slug = routePath.replace(new RegExp(\`^\\\\/(?:sets|\${scenesBase}|scenes)\\\\/\`, 'i'), '');
      await renderSetDetail(main, slug, urlParams);`
      );

      appJsContent = appJsContent.replace(
        /(\} else if \(cleanPath\.startsWith\('\/models\/'\)[\s\S]*?await renderModelDetail\(main, slug\);)/,
        `    } else if (cleanPath.startsWith('/models/') || cleanPath.startsWith('/' + perfBase + '/') || cleanPath.startsWith('/performers/')) {
      if (window.ActivationGate && typeof window.ActivationGate.isActivated === 'function' && !window.ActivationGate.isActivated()) {
        const vName = (window.ActivationGate.getStatus && window.ActivationGate.getStatus()?.vaultName) || 'Studio';
        window.ActivationGate.openModal(true, \`This performer profile requires an activated \${vName} VIP License. Enter your serial key below to unlock full archive access.\`);
        return;
      }
      const slug = routePath.replace(new RegExp(\`^\\\\/(?:models|\${perfBase}|performers)\\\\/\`, 'i'), '');
      await renderModelDetail(main, slug);`
      );

      fs.writeFileSync(clientAppPath, appJsContent, 'utf8');
      console.log(`  ✓ Injected card-click gating interceptors into client/js/app.js`);
    }
  }
}

console.log('\n============================================================================');
console.log('DEPLOYMENT COMPLETE: Showcase licensing active across all 9 portals!');
console.log('============================================================================');
