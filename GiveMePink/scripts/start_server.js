const { spawn, exec } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');
const { stopServer } = require('./stop_server');

const PORT = parseInt(process.env.PORT || '3004', 10);
const shouldOpenBrowser = process.argv.includes('--open') || process.env.OPEN_BROWSER !== '0';

console.log('======================================================');
console.log('     GIVEMEPINK CINEMA — Starting Vault Server        ');
console.log('======================================================');
stopServer();

const serverPath = path.join(__dirname, '..', 'server', 'app.js');
const serverProcess = spawn(process.execPath, [serverPath], {
  stdio: 'inherit',
  cwd: path.join(__dirname, '..'),
  env: { ...process.env, PORT: String(PORT) }
});

process.on('SIGINT', () => { serverProcess.kill(); process.exit(0); });
process.on('SIGTERM', () => { serverProcess.kill(); process.exit(0); });

if (shouldOpenBrowser) {
  let attempts = 0;
  const check = setInterval(() => {
    if (++attempts > 30) clearInterval(check);
    http.get(`http://localhost:${PORT}/api/stats`, (res) => {
      if (res.statusCode === 200) {
        clearInterval(check);
        const startCmd = process.platform === 'win32' ? 'start' : 'open';
        exec(`${startCmd} http://localhost:${PORT}`);
      }
    }).on('error', () => {});
  }, 500);
}
