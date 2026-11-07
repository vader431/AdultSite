const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const hubDir = path.resolve(__dirname, '..');
const shortcutsDir = path.join(hubDir, 'Shortcuts');
if (!fs.existsSync(shortcutsDir)) fs.mkdirSync(shortcutsDir, { recursive: true });

const studios = [
  { folder: 'AdultSite', name: 'InTheCrack', port: 3000 },
  { folder: 'DigitalDesire', name: 'DigitalDesire', port: 3001 },
  { folder: 'MetArtArchive', name: 'MetArtArchive', port: 3002 },
  { folder: 'TwistysArchive', name: 'Twistys', port: 3003 },
  { folder: 'GiveMePink', name: 'GiveMePink', port: 3004 },
  { folder: 'Girlsway', name: 'Girlsway', port: 3005 },
  { folder: 'CinemaVault', name: 'CinemaVault', port: 3006 },
  { folder: 'WeLiveTogether', name: 'WeLiveTogether', port: 3007 },
  { folder: 'PenthouseArchive', name: 'Penthouse', port: 3010 }
];

const lines = [
  'Set ws = CreateObject("WScript.Shell")',
  `Set shHubStart = ws.CreateShortcut("${shortcutsDir}\\Start All StudioSites.lnk")`,
  `shHubStart.TargetPath = "${hubDir}\\start_all.bat"`,
  `shHubStart.WorkingDirectory = "${hubDir}"`,
  'shHubStart.Description = "Start All 9 StudioSites Portals (:3000-:3010)"',
  'shHubStart.Save',
  `Set shHubStop = ws.CreateShortcut("${shortcutsDir}\\Stop All StudioSites.lnk")`,
  `shHubStop.TargetPath = "${hubDir}\\stop_all.bat"`,
  `shHubStop.WorkingDirectory = "${hubDir}"`,
  'shHubStop.Description = "Stop All 9 StudioSites Portals"',
  'shHubStop.Save'
];

studios.forEach((st, idx) => {
  const vaultDir = path.join(hubDir, st.folder);
  const startBat = path.join(vaultDir, 'start.bat');
  const stopBat = path.join(vaultDir, 'stop.bat');
  if (fs.existsSync(startBat)) {
    lines.push(
      `Set sStart${idx} = ws.CreateShortcut("${shortcutsDir}\\Start ${st.name}.lnk")`,
      `sStart${idx}.TargetPath = "${startBat}"`,
      `sStart${idx}.WorkingDirectory = "${vaultDir}"`,
      `sStart${idx}.Description = "Start ${st.name} Server (Port ${st.port})"`,
      `sStart${idx}.Save`
    );
  }
  if (fs.existsSync(stopBat)) {
    lines.push(
      `Set sStop${idx} = ws.CreateShortcut("${shortcutsDir}\\Stop ${st.name}.lnk")`,
      `sStop${idx}.TargetPath = "${stopBat}"`,
      `sStop${idx}.WorkingDirectory = "${vaultDir}"`,
      `sStop${idx}.Description = "Stop ${st.name} Server (Port ${st.port})"`,
      `sStop${idx}.Save`
    );
  }
});

const vbsPath = path.join(__dirname, 'temp_hub_shortcuts.vbs');
fs.writeFileSync(vbsPath, lines.join('\r\n'), 'utf8');
try {
  execSync(`cscript //nologo "${vbsPath}"`, { stdio: 'inherit' });
  console.log(`[StudioSites] Created ${studios.length * 2 + 2} shortcuts in ${shortcutsDir}`);
} finally {
  if (fs.existsSync(vbsPath)) fs.unlinkSync(vbsPath);
}
