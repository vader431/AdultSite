/**
 * StudioSites Multi-Studio Tauri v2 Desktop App & Installer Builder
 * Produces self-contained NSIS (.exe), MSI (.msi), and DEB (.deb) installers
 * bundling Node.js sidecar + studio server & client assets.
 *
 * Usage:
 *   node scripts/build_desktop_apps.js --studio itc
 *   node scripts/build_desktop_apps.js --studio hub
 *   node scripts/build_desktop_apps.js --all
 *   node scripts/build_desktop_apps.js --studio itc --debug
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const desktopAppsDir = path.join(root, 'desktop-apps');
const srcTauriDir = path.join(desktopAppsDir, 'src-tauri');
const manifestsPath = path.join(desktopAppsDir, 'studio-manifests.json');
const manifests = JSON.parse(fs.readFileSync(manifestsPath, 'utf8'));

const args = process.argv.slice(2);
const isAll = args.includes('--all');
const isDebug = args.includes('--debug');
const isWinCross = args.includes('--win-cross');
const studioIdx = args.indexOf('--studio');
const targetStudio = studioIdx !== -1 ? args[studioIdx + 1] : null;

if (!isAll && !targetStudio) {
  console.log('Usage:');
  console.log('  node scripts/build_desktop_apps.js --studio <id> [--debug]');
  console.log('  node scripts/build_desktop_apps.js --all [--debug]');
  console.log('\nAvailable studio IDs:', Object.keys(manifests).join(', '));
  process.exit(0);
}

const buildIds = isAll ? Object.keys(manifests) : [targetStudio];
for (const id of buildIds) {
  if (!manifests[id]) {
    console.error(`Unknown studio ID "${id}". Valid IDs: ${Object.keys(manifests).join(', ')}`);
    process.exit(1);
  }
}

function copyDirRecursive(src, dest, excludeSet = new Set(['data', 'media', 'cache', 'node_modules', '.git'])) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (excludeSet.has(entry.name)) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath, excludeSet);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

const NODE_BIN_NAME = (process.platform === 'win32' || isWinCross) ? 'node.exe' : 'node';

function stageNodeBinary() {
  const binDir = path.join(srcTauriDir, 'binaries');
  fs.mkdirSync(binDir, { recursive: true });
  const nodeDest = path.join(binDir, NODE_BIN_NAME);
  if (!fs.existsSync(nodeDest)) {
    if (isWinCross && process.platform !== 'win32') {
      throw new Error(`Missing Windows node.exe sidecar at ${nodeDest} for --win-cross build.`);
    }
    console.log(`  📦 Staging Node.js runtime (${process.execPath} -> ${NODE_BIN_NAME})...`);
    fs.copyFileSync(process.execPath, nodeDest);
    if (process.platform !== 'win32') {
      fs.chmodSync(nodeDest, 0o755);
    }
  }
}

function stageServerBundle(manifest) {
  const bundleDir = path.join(srcTauriDir, 'server-bundle');
  if (fs.existsSync(bundleDir)) {
    fs.rmSync(bundleDir, { recursive: true, force: true });
  }
  fs.mkdirSync(bundleDir, { recursive: true });

  // 1. Copy shared node_modules (exclude heavy optional onnxruntime-node native binaries to keep installers lean)
  const rootNm = path.join(root, 'node_modules');
  if (fs.existsSync(rootNm)) {
    console.log('  📦 Staging shared node_modules...');
    copyDirRecursive(rootNm, path.join(bundleDir, 'node_modules'), new Set(['.cache', '.bin', 'onnxruntime-node']));
  }

  // 2. Copy shared scripts required by studio servers (ecosystem_bridge, ecosystem_bar, llm_vision_engine)
  const scriptsDest = path.join(bundleDir, 'scripts');
  fs.mkdirSync(scriptsDest, { recursive: true });
  for (const sf of ['ecosystem_bridge.js', 'ecosystem_bar.js', 'llm_vision_engine.js']) {
    const sfSrc = path.join(root, 'scripts', sf);
    if (fs.existsSync(sfSrc)) {
      fs.copyFileSync(sfSrc, path.join(scriptsDest, sf));
    }
  }

  // 3. Copy target studio(s) server & client assets
  const foldersToBundle = manifest.isHub && Array.isArray(manifest.allFolders)
    ? manifest.allFolders
    : [manifest.folder];

  for (const folder of foldersToBundle) {
    const srcStudio = path.join(root, folder);
    const destStudio = path.join(bundleDir, folder);
    if (!fs.existsSync(srcStudio)) continue;

    console.log(`  📁 Bundling studio assets: ${folder}...`);
    fs.mkdirSync(destStudio, { recursive: true });
    copyDirRecursive(path.join(srcStudio, 'server'), path.join(destStudio, 'server'));
    copyDirRecursive(path.join(srcStudio, 'client'), path.join(destStudio, 'client'));

    for (const cfgFile of ['package.json', 'config.json']) {
      const fSrc = path.join(srcStudio, cfgFile);
      if (fs.existsSync(fSrc)) fs.copyFileSync(fSrc, path.join(destStudio, cfgFile));
    }
  }
}

function collectInstallers(manifest) {
  const profileDir = isDebug ? 'debug' : 'release';
  const targetSubdir = isWinCross ? path.join('x86_64-pc-windows-msvc', profileDir) : profileDir;
  const bundleOutDir = path.join(srcTauriDir, 'target', targetSubdir, 'bundle');
  const distStudioDir = path.join(root, 'dist', 'desktop', manifest.id);
  fs.mkdirSync(distStudioDir, { recursive: true });

  const collected = [];
  for (const sub of ['nsis', 'msi', 'deb']) {
    const subDir = path.join(bundleOutDir, sub);
    if (!fs.existsSync(subDir)) continue;
    for (const file of fs.readdirSync(subDir)) {
      if (file.endsWith('.exe') || file.endsWith('.msi') || file.endsWith('.deb')) {
        const srcFile = path.join(subDir, file);
        const destFile = path.join(distStudioDir, file);
        fs.copyFileSync(srcFile, destFile);
        collected.push(destFile);
      }
    }
  }
  return collected;
}

const tauriConfPath = path.join(srcTauriDir, 'tauri.conf.json');
const originalTauriConf = fs.readFileSync(tauriConfPath, 'utf8');
const studioConfigPath = path.join(srcTauriDir, 'studio.config.json');
const originalStudioConfig = fs.readFileSync(studioConfigPath, 'utf8');

try {
  stageNodeBinary();

  for (const id of buildIds) {
    const manifest = manifests[id];
    console.log('\n============================================================================');
    console.log(`🔨 Building Desktop App & Installers: ${manifest.name} (${id.toUpperCase()})`);
    console.log('============================================================================');

    // Stage server bundle & configs
    stageServerBundle(manifest);

    fs.writeFileSync(studioConfigPath, JSON.stringify({
      id: manifest.id,
      name: manifest.name,
      folder: manifest.folder,
      port: manifest.port,
      vaultCode: manifest.vaultCode,
      isHub: Boolean(manifest.isHub)
    }, null, 2), 'utf8');

    const conf = JSON.parse(originalTauriConf);
    conf.productName = manifest.productName;
    conf.identifier = manifest.identifier;
    conf.app.windows[0].title = manifest.name;
    conf.bundle.resources = [
      'studio.config.json',
      'server-bundle',
      `binaries/${NODE_BIN_NAME}`
    ];
    if (isWinCross) {
      conf.bundle.targets = ['nsis'];
    }
    fs.writeFileSync(tauriConfPath, JSON.stringify(conf, null, 2), 'utf8');

    const tauriArgs = isWinCross
      ? ['tauri', 'build', '--runner', 'cargo-xwin', '--target', 'x86_64-pc-windows-msvc', '--bundles', 'nsis']
      : ['tauri', 'build'];
    if (isDebug) tauriArgs.push('--debug');
    const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    console.log(`  🚀 Running "${npxBin} ${tauriArgs.join(' ')}"...`);
    execFileSync(npxBin, tauriArgs, { cwd: desktopAppsDir, stdio: 'inherit' });

    const outputs = collectInstallers(manifest);
    console.log(`  ✅ Built installers for [${id}]:`);
    outputs.forEach(o => console.log(`     -> ${o}`));
  }
} finally {
  // Restore clean template configs and remove temporary server-bundle
  fs.writeFileSync(tauriConfPath, originalTauriConf, 'utf8');
  fs.writeFileSync(studioConfigPath, originalStudioConfig, 'utf8');
  const bundleDir = path.join(srcTauriDir, 'server-bundle');
  if (fs.existsSync(bundleDir)) {
    fs.rmSync(bundleDir, { recursive: true, force: true });
  }
}

console.log('\n🎉 Desktop App build pipeline complete! Installers saved in dist/desktop/');
