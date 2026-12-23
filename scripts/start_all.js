/**
 * Discover and spawn all studio portals in StudioSites on their official ports
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');

const STUDIO_DEFINITIONS = [
  { id: 'itc', name: 'InTheCrack', folder: 'AdultSite', port: 3000 },
  { id: 'dd', name: 'DigitalDesire', folder: 'DigitalDesire', port: 3001 },
  { id: 'metart', name: 'MetArt & MetArtX', folder: 'MetArtArchive', port: 3002 },
  { id: 'twistys', name: 'TwistysArchive', folder: 'TwistysArchive', port: 3003 },
  { id: 'gmp', name: 'GiveMePink', folder: 'GiveMePink', port: 3004 },
  { id: 'gw', name: 'Girlsway Vault', folder: 'Girlsway', port: 3005 },
  { id: 'cv', name: 'CinemaVault', folder: 'CinemaVault', port: 3006 },
  { id: 'wlt', name: 'WeLiveTogether', folder: 'WeLiveTogether', port: 3007 },
  { id: 'penthouse', name: 'Penthouse Gold', folder: 'PenthouseArchive', port: 3010 }
];

const portals = [];

for (const def of STUDIO_DEFINITIONS) {
  const studioDir = path.join(ROOT, def.folder);
  const serverPath = path.join(studioDir, 'server', 'app.js');
  if (fs.existsSync(serverPath)) {
    portals.push({
      ...def,
      dir: studioDir,
      server: serverPath
    });
  }
}

if (portals.length === 0) {
  console.log('[Start All] No studio vaults found in ' + ROOT);
  process.exit(0);
}

console.log('=== STARTING ' + portals.length + ' STUDIO VAULT PORTAL(S) ===\n');

const running = [];

for (const p of portals) {
  console.log(`Launching [${p.name}] (${p.folder}) on port :${p.port}...`);
  const child = spawn(process.execPath, [p.server], {
    cwd: p.dir,
    env: {
      ...process.env,
      PORT: String(p.port),
      HOST: '0.0.0.0'
    },
    stdio: 'inherit'
  });
  running.push({ name: p.name, child });
}

function shutdownAll() {
  console.log('\n[Start All] Shutting down all studio portals...');
  for (const r of running) {
    try { r.child.kill('SIGTERM'); } catch (e) {}
  }
  process.exit(0);
}

process.on('SIGINT', shutdownAll);
process.on('SIGTERM', shutdownAll);
