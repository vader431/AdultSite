/**
 * Clean Start Script for WeLiveTogether (Port 3007)
 */
const { spawn, exec } = require('node:child_process');
const path = require('node:path');
const { stopServer } = require('./stop_server');

const config = require('../server/config').getConfig();
const PORT = parseInt(process.env.PORT || config?.server?.port || '3007', 10);
const shouldOpenBrowser = process.argv.includes('--open') || process.env.OPEN_BROWSER === '1';

stopServer();

setTimeout(() => {
  console.log(`[WeLiveTogether] Starting server on port ${PORT}...`);
  const serverPath = path.resolve(__dirname, '..', 'server', 'app.js');
  const child = spawn(process.execPath, [serverPath], {
    stdio: 'inherit',
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, PORT: String(PORT) }
  });

  child.on('error', (err) => {
    console.error('[WeLiveTogether] Failed to start server:', err);
  });

  child.on('exit', (code, signal) => {
    console.log(`[WeLiveTogether] Server exited with code ${code} ${signal || ''}`);
    process.exit(code || 0);
  });

  if (shouldOpenBrowser) {
    setTimeout(() => {
      exec(`start http://localhost:${PORT}`);
    }, 1200);
  }
}, 800);
