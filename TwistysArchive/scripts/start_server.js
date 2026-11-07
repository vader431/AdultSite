/**
 * Start Script for TwistysArchive on Port 3003
 */
const { spawn, exec } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');
const { stopServer } = require('./stop_server');

const PORT = parseInt(process.env.PORT || '3003', 10);
const shouldOpenBrowser = process.argv.includes('--open') || process.env.OPEN_BROWSER === '1';

console.log('======================================================');
console.log('      TWISTYS ARCHIVE — Starting Website Server       ');
console.log('======================================================');
stopServer();

const serverPath = path.join(__dirname, '..', 'server', 'app.js');
console.log(`\n[TwistysArchive] Launching node server/app.js on http://localhost:${PORT}...`);

const serverProcess = spawn(process.execPath, [serverPath], {
  stdio: 'inherit',
  cwd: path.join(__dirname, '..'),
  env: { ...process.env, PORT: String(PORT) }
});

function cleanupAndExit() {
  if (serverProcess && !serverProcess.killed) {
    try { serverProcess.kill('SIGINT'); } catch (e) {}
  }
  process.exit(0);
}

process.on('SIGINT', cleanupAndExit);
process.on('SIGTERM', cleanupAndExit);

serverProcess.on('exit', (code, signal) => {
  if (signal) console.log(`\n[TwistysArchive] Server stopped by signal: ${signal}`);
  else if (code !== 0 && code !== null) console.error(`\n[TwistysArchive] Server exited with code: ${code}`);
  else console.log('\n[TwistysArchive] Server stopped cleanly.');
  process.exit(code || 0);
});

if (shouldOpenBrowser) {
  let attempts = 0;
  const maxAttempts = 30;
  const checkInterval = setInterval(() => {
    attempts++;
    http.get(`http://localhost:${PORT}/api/stats`, (res) => {
      if (res.statusCode === 200) {
        clearInterval(checkInterval);
        console.log(`\n[TwistysArchive] Server ready! Opening http://localhost:${PORT}...`);
        const startCmd = process.platform === 'win32' ? 'start' : (process.platform === 'darwin' ? 'open' : 'xdg-open');
        exec(`${startCmd} http://localhost:${PORT}`);
      }
    }).on('error', () => {
      if (attempts >= maxAttempts) clearInterval(checkInterval);
    });
  }, 500);
}
