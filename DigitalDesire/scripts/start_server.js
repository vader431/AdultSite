/**
 * Clean Start Script for DigitalDesire
 * 1. Checks and cleans up any existing process on port 3001 to prevent collisions
 * 2. Launches node server/app.js cleanly
 * 3. Opens default browser once server is responsive
 */

const { spawn, exec } = require('node:child_process');
const path = require('node:path');
const { stopServer } = require('./stop_server');

const PORT = parseInt(process.env.PORT || '3001', 10);
const shouldOpenBrowser = process.argv.includes('--open') || process.env.OPEN_BROWSER !== '0';

console.log('======================================================');
console.log('   DIGITALDESIRE — Editorial Glamour & Cinema Vault   ');
console.log('======================================================');
stopServer();

const serverPath = path.join(__dirname, '..', 'server', 'app.js');
console.log(`\n[DigitalDesire] Launching server on http://localhost:${PORT}...`);

const serverProcess = spawn(process.execPath, [serverPath], {
  stdio: 'inherit',
  cwd: path.join(__dirname, '..'),
  env: process.env
});

function cleanupAndExit() {
  if (serverProcess && !serverProcess.killed) {
    try {
      serverProcess.kill('SIGINT');
    } catch (e) {}
  }
  process.exit(0);
}

process.on('SIGINT', cleanupAndExit);
process.on('SIGTERM', cleanupAndExit);

serverProcess.on('exit', (code, signal) => {
  if (signal) {
    console.log(`\n[DigitalDesire] Server stopped by signal: ${signal}`);
  } else if (code !== 0 && code !== null) {
    console.error(`\n[DigitalDesire] Server exited with code: ${code}`);
  } else {
    console.log('\n[DigitalDesire] Server stopped cleanly.');
  }
  process.exit(code || 0);
});

if (shouldOpenBrowser) {
  let attempts = 0;
  const maxAttempts = 30;

  const checkInterval = setInterval(async () => {
    attempts++;
    try {
      const res = await fetch(`http://localhost:${PORT}`);
      if (res.ok) {
        clearInterval(checkInterval);
        console.log(`\n[DigitalDesire] Server is ready! Opening http://localhost:${PORT}...`);
        if (process.platform === 'win32') {
          exec(`start http://localhost:${PORT}`);
        } else if (process.platform === 'darwin') {
          exec(`open http://localhost:${PORT}`);
        } else {
          exec(`xdg-open http://localhost:${PORT}`);
        }
      }
    } catch (err) {
      if (attempts >= maxAttempts) {
        clearInterval(checkInterval);
      }
    }
  }, 500);
}
