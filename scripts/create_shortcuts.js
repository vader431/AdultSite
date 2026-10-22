const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const desktopPath = 'C:\\Users\\User\\Desktop';
const vaultDir = path.resolve(__dirname, '..');

const vbsContent = [
  'Set ws = CreateObject("WScript.Shell")',
  Set s1 = ws.CreateShortcut("\\Start InTheCrack.lnk"),
  s1.TargetPath = "\\start.bat",
  s1.WorkingDirectory = "",
  's1.Description = "Start InTheCrack Server (Port 3000)"',
  's1.Save',
  Set s2 = ws.CreateShortcut("\\Stop InTheCrack.lnk"),
  s2.TargetPath = "\\stop.bat",
  s2.WorkingDirectory = "",
  's2.Description = "Stop InTheCrack Server (Port 3000)"',
  's2.Save'
].join('\r\n');

const vbsPath = path.join(__dirname, 'temp_shortcuts.vbs');
fs.writeFileSync(vbsPath, vbsContent, 'utf8');
try {
  execSync(cscript //nologo "", { stdio: 'inherit' });
  console.log('[Shortcuts] Created Start InTheCrack.lnk and Stop InTheCrack.lnk on Desktop');
} finally {
  if (fs.existsSync(vbsPath)) fs.unlinkSync(vbsPath);
}
