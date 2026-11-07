/**
 * Unified Windows Desktop Shortcut Creator for Studio Archive Ecosystem
 * Generates Start and Stop desktop shortcuts for all active studio vaults.
 */

const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const desktopPath = 'C:\\Users\\User\\Desktop';

const vaults = [
  {
    name: 'InTheCrack',
    dir: 'C:\\Users\\User\\Desktop\\AdultSite',
    port: 3000,
    startBat: 'start.bat',
    stopBat: 'stop.bat'
  },
  {
    name: 'DigitalDesire',
    dir: 'C:\\Users\\User\\Desktop\\DigitalDesire',
    port: 3001,
    startBat: 'start.bat',
    stopBat: 'stop.bat'
  },
  {
    name: 'MetArt',
    dir: 'C:\\Users\\User\\Desktop\\MetArtArchive',
    port: 3002,
    startBat: 'start.bat',
    stopBat: 'stop.bat'
  },
  {
    name: 'Twistys',
    dir: 'C:\\Users\\User\\Desktop\\TwistysArchive',
    port: 3003,
    startBat: 'start.bat',
    stopBat: 'stop.bat'
  },
  {
    name: 'GiveMePink',
    dir: 'C:\\Users\\User\\Desktop\\GiveMePink',
    port: 3004,
    startBat: 'start.bat',
    stopBat: 'stop.bat'
  },
  {
    name: 'Girlsway',
    dir: 'C:\\Users\\User\\Desktop\\Girlsway',
    port: 3005,
    startBat: 'start.bat',
    stopBat: 'stop.bat'
  },
  {
    name: 'StudioGateway',
    dir: 'C:\\Users\\User\\Desktop\\StudioGateway',
    port: 80,
    startBat: 'launch_all_docker.bat',
    stopBat: 'stop_all_docker.bat',
    startName: 'Launch All Studios (Docker)',
    stopName: 'Stop All Studios (Docker)'
  }
];

const lines = ['Set ws = CreateObject("WScript.Shell")'];

for (const v of vaults) {
  if (!fs.existsSync(v.dir)) continue;

  const startName = v.startName || `Start ${v.name}`;
  const stopName = v.stopName || `Stop ${v.name}`;
  const startLnk = path.join(desktopPath, `${startName}.lnk`);
  const stopLnk = path.join(desktopPath, `${stopName}.lnk`);

  lines.push(`Set s_${v.name}_start = ws.CreateShortcut("${startLnk}")`);
  lines.push(`s_${v.name}_start.TargetPath = "${path.join(v.dir, v.startBat)}"`);
  lines.push(`s_${v.name}_start.WorkingDirectory = "${v.dir}"`);
  lines.push(`s_${v.name}_start.Description = "Start ${v.name} Vault (Port ${v.port})"`);
  lines.push(`s_${v.name}_start.Save`);

  lines.push(`Set s_${v.name}_stop = ws.CreateShortcut("${stopLnk}")`);
  lines.push(`s_${v.name}_stop.TargetPath = "${path.join(v.dir, v.stopBat)}"`);
  lines.push(`s_${v.name}_stop.WorkingDirectory = "${v.dir}"`);
  lines.push(`s_${v.name}_stop.Description = "Stop ${v.name} Vault (Port ${v.port})"`);
  lines.push(`s_${v.name}_stop.Save`);
}

const vbsPath = path.join(__dirname, 'temp_shortcuts.vbs');
fs.writeFileSync(vbsPath, lines.join('\r\n'), 'utf8');

try {
  execSync(`cscript //nologo "${vbsPath}"`, { stdio: 'inherit' });
  console.log('[Shortcuts] Successfully created Desktop shortcuts for all active studio vaults.');
} catch (err) {
  console.error('[Shortcuts] Failed to create shortcuts:', err.message);
} finally {
  if (fs.existsSync(vbsPath)) fs.unlinkSync(vbsPath);
}

