/**
 * Clean Start Script for Studio Archive
 * 1. Checks and cleans up any existing process on port 3000 to prevent collisions
 * 2. Launches node server/app.js cleanly
 * 3. Optionally opens default browser once server is responsive
 */

const { spawn, exec } = require('node:child_process');
const path = require('node:path');
const { stopServer, getPidsListeningOnPort } = require('./stop_server');

const PORT = parseInt(process.env.PORT || '3000', 10);
const shouldOpenBrowser = process.argv.includes('--open') || process.env.OPEN_BROWSER === '1';

// Step 1: Guarantee no lingering or overlapping process
console.log('======================================================');
console.log('       STUDIO ARCHIVE — Starting Website Server       ');
console.log('======================================================');
stopServer();

// Step 2: Spawn server process
const serverPath = path.join(__dirname, '..', 'server', 'app.js');
console.log(`\n[Studio Archive] Launching node server/app.js on http://localhost:${PORT}...`);

const serverProcess = spawn(process.execPath, [serverPath], {
  stdio: 'inherit',
  cwd: path.join(__dirname, '..'),
  env: process.env
});

// Step 3: Handle exit signals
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
    console.log(`\n[Studio Archive] Server stopped by signal: ${signal}`);
  } else if (code !== 0 && code !== null) {
    console.error(`\n[Studio Archive] Server exited with code: ${code}`);
  } else {
    console.log('\n[Studio Archive] Server stopped cleanly.');
  }
  process.exit(code || 0);
});

// Step 4: Open browser if requested
if (shouldOpenBrowser) {
  let attempts = 0;
  const maxAttempts = 30; // 15 seconds

  const checkInterval = setInterval(async () => {
    attempts++;
    try {
      const res = await fetch(`http://localhost:${PORT}`);
      if (res.ok) {
        clearInterval(checkInterval);
        console.log(`\n[Studio Archive] Server is ready! Opening http://localhost:${PORT} in your browser...`);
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
