const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const desktopPath = 'C:\\Users\\User\\Desktop';
const vaultDir = path.resolve(__dirname, '..');

const vbsContent = [
  'Set ws = CreateObject("WScript.Shell")',
  `Set s1 = ws.CreateShortcut("${desktopPath}\\Start DigitalDesire.lnk")`,
  `s1.TargetPath = "${vaultDir}\\start.bat"`,
  `s1.WorkingDirectory = "${vaultDir}"`,
  's1.Description = "Start DigitalDesire Server (Port 3001)"',
  's1.Save',
  `Set s2 = ws.CreateShortcut("${desktopPath}\\Stop DigitalDesire.lnk")`,
  `s2.TargetPath = "${vaultDir}\\stop.bat"`,
  `s2.WorkingDirectory = "${vaultDir}"`,
  's2.Description = "Stop DigitalDesire Server (Port 3001)"',
  's2.Save'
].join('\r\n');

const vbsPath = path.join(__dirname, 'temp_shortcuts.vbs');
fs.writeFileSync(vbsPath, vbsContent, 'utf8');
try {
  execSync(`cscript //nologo "${vbsPath}"`, { stdio: 'inherit' });
  console.log('[Shortcuts] Created Start DigitalDesire.lnk and Stop DigitalDesire.lnk on Desktop');
} finally {
  if (fs.existsSync(vbsPath)) fs.unlinkSync(vbsPath);
}
