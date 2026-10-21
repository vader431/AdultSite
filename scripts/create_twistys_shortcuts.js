const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const desktopPath = 'C:\\Users\\User\\Desktop';
const twistysDir = 'C:\\Users\\User\\Desktop\\TwistysArchive';

const vbsContent = [
  'Set ws = CreateObject("WScript.Shell")',
  `Set s1 = ws.CreateShortcut("${desktopPath}\\Start Twistys.lnk")`,
  `s1.TargetPath = "${twistysDir}\\start.bat"`,
  `s1.WorkingDirectory = "${twistysDir}"`,
  's1.Description = "Start Twistys Archive Server (Port 3003)"',
  's1.Save',
  `Set s2 = ws.CreateShortcut("${desktopPath}\\Stop Twistys.lnk")`,
  `s2.TargetPath = "${twistysDir}\\stop.bat"`,
  `s2.WorkingDirectory = "${twistysDir}"`,
  's2.Description = "Stop Twistys Archive Server (Port 3003)"',
  's2.Save'
].join('\r\n');

const vbsPath = path.join(__dirname, 'temp_shortcuts.vbs');
fs.writeFileSync(vbsPath, vbsContent, 'utf8');
try {
  execSync(`cscript //nologo "${vbsPath}"`, { stdio: 'inherit' });
  console.log('[Shortcuts] Created Start Twistys.lnk and Stop Twistys.lnk on Desktop');
} finally {
  if (fs.existsSync(vbsPath)) fs.unlinkSync(vbsPath);
}
