/**
 * Safe Start Script for Girlsway (Port 3000)
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const { stopServer } = require('./stop_server');

stopServer();

setTimeout(() => {
  console.log('[Girlsway] Starting server on port 3000...');
  const serverPath = path.resolve(__dirname, '..', 'server', 'app.js');
  const child = spawn(process.execPath, [serverPath], {
    stdio: 'inherit',
    detached: false
  });

  child.on('error', (err) => {
    console.error('[Girlsway] Failed to start server:', err);
  });

  child.on('exit', (code, signal) => {
    console.log(`[Girlsway] Server exited with code ${code} ${signal || ''}`);
  });
}, 800);
