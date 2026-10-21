/**
 * TwistysArchive Vault Scaffolder
 * Generates the complete standalone TwistysArchive codebase at c:\Users\User\Desktop\TwistysArchive
 * Dedicated Port: 3003
 */

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const TARGET_DIR = path.resolve('c:/Users/User/Desktop/TwistysArchive');

console.log(`[Scaffold] Initializing TwistysArchive at ${TARGET_DIR}...`);

function ensureDir(sub) {
  const p = path.join(TARGET_DIR, sub);
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function writeFile(relPath, content) {
  const p = path.join(TARGET_DIR, relPath);
  ensureDir(path.dirname(relPath));
  fs.writeFileSync(p, content, 'utf8');
  console.log(`  + Created ${relPath}`);
}

// Ensure all root and sub-directories exist
['data', 'cache/thumbs/models', 'cache/thumbs/sets', 'media', 'scripts', 'server/ai', 'client/css', 'client/js'].forEach(ensureDir);

// 1. package.json
writeFile('package.json', JSON.stringify({
  name: 'twistysarchive',
  version: '1.0.0',
  description: 'Twistys Pop Glamour & Awards Hall of Fame Local Media Vault',
  main: 'server/app.js',
  scripts: {
    prestart: 'node scripts/stop_server.js',
    start: 'node scripts/start_server.js',
    stop: 'node scripts/stop_server.js',
    restart: 'npm start',
    scan: 'node -e "require(\'./server/scanner\').scanLocalMediaDirectory()"'
  },
  keywords: ['twistys', 'gallery', 'streaming', 'hall-of-fame', 'totm'],
  author: 'TwistysArchive',
  license: 'ISC',
  type: 'commonjs',
  dependencies: {
    cors: '^2.8.5',
    express: '^5.0.0'
  }
}, null, 2));

// 2. config.json
writeFile('config.json', JSON.stringify({
  server: {
    port: 3003,
    host: '0.0.0.0'
  },
  mediaPaths: [
    {
      id: 'primary',
      name: 'Default Media Folder',
      path: './media',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'TWISTYS ARCHIVE',
    tagline: 'Pop Glamour & Awards Hall of Fame',
    theme: 'theme-plum',
    dateFormat: 'MMM D, YYYY'
  }
}, null, 2));

// 3. scripts/stop_server.js
writeFile('scripts/stop_server.js', `/**
 * Stop TwistysArchive Server and Release Port 3003
 */
const { execSync } = require('node:child_process');
const PORT = parseInt(process.env.PORT || '3003', 10);

function getPidsListeningOnPort(port) {
  const pids = new Set();
  try {
    if (process.platform === 'win32') {
      const output = execSync('netstat -ano -p tcp', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      for (const line of output.split('\\n')) {
        if (line.includes(\`:\${port}\`) && line.includes('LISTENING')) {
          const parts = line.trim().split(/\\s+/);
          const pid = parseInt(parts[parts.length - 1], 10);
          if (!isNaN(pid) && pid > 0 && pid !== process.pid) pids.add(pid);
        }
      }
    } else {
      const output = execSync(\`lsof -ti tcp:\${port}\`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      output.split('\\n').forEach(line => {
        const pid = parseInt(line.trim(), 10);
        if (!isNaN(pid) && pid !== process.pid) pids.add(pid);
      });
    }
  } catch (err) {}
  return Array.from(pids);
}

function getNodeServerPids() {
  const pids = new Set();
  try {
    if (process.platform === 'win32') {
      const psCmd = 'powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\\\\\"Name = \\'node.exe\\'\\\\\\" | Where-Object { $_.CommandLine -like \\'*TwistysArchive*server/app.js*\\' -or $_.CommandLine -like \\'*TwistysArchive*server\\\\\\\\app.js*\\' } | Select-Object -ExpandProperty ProcessId"';
      const output = execSync(psCmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      output.split(/\\r?\\n/).forEach(line => {
        const pid = parseInt(line.trim(), 10);
        if (!isNaN(pid) && pid > 0 && pid !== process.pid) pids.add(pid);
      });
    }
  } catch (err) {}
  return Array.from(pids);
}

function terminatePid(pid) {
  try {
    if (process.platform === 'win32') {
      execSync(\`taskkill /F /PID \${pid}\`, { stdio: 'ignore' });
    } else {
      process.kill(pid, 'SIGKILL');
    }
    return true;
  } catch (err) {
    return false;
  }
}

function stopServer() {
  console.log(\`[TwistysArchive] Checking for running instances on port \${PORT}...\`);
  const portPids = getPidsListeningOnPort(PORT);
  const nodePids = getNodeServerPids();
  const allPids = Array.from(new Set([...portPids, ...nodePids]));

  if (allPids.length === 0) {
    console.log(\`[TwistysArchive] Port \${PORT} is already free.\`);
    return;
  }

  console.log(\`[TwistysArchive] Terminating PID(s): \${allPids.join(', ')}...\`);
  for (const pid of allPids) terminatePid(pid);
  console.log(\`[TwistysArchive] Port \${PORT} released cleanly.\`);
}

if (require.main === module) stopServer();
module.exports = { stopServer, getPidsListeningOnPort };
`);

// 4. scripts/start_server.js
writeFile('scripts/start_server.js', `/**
 * Start Script for TwistysArchive on Port 3003
 */
const { spawn, exec } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');
const { stopServer } = require('./stop_server');

const PORT = parseInt(process.env.PORT || '3003', 10);
const shouldOpenBrowser = process.argv.includes('--open') || process.env.OPEN_BROWSER !== '0';

console.log('======================================================');
console.log('      TWISTYS ARCHIVE — Starting Website Server       ');
console.log('======================================================');
stopServer();

const serverPath = path.join(__dirname, '..', 'server', 'app.js');
console.log(\`\\n[TwistysArchive] Launching node server/app.js on http://localhost:\${PORT}...\`);

const serverProcess = spawn(process.execPath, [serverPath], {
  stdio: 'inherit',
  cwd: path.join(__dirname, '..'),
  env: process.env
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
  if (signal) console.log(\`\\n[TwistysArchive] Server stopped by signal: \${signal}\`);
  else if (code !== 0 && code !== null) console.error(\`\\n[TwistysArchive] Server exited with code: \${code}\`);
  else console.log('\\n[TwistysArchive] Server stopped cleanly.');
  process.exit(code || 0);
});

if (shouldOpenBrowser) {
  let attempts = 0;
  const maxAttempts = 30;
  const checkInterval = setInterval(() => {
    attempts++;
    http.get(\`http://localhost:\${PORT}/api/stats\`, (res) => {
      if (res.statusCode === 200) {
        clearInterval(checkInterval);
        console.log(\`\\n[TwistysArchive] Server ready! Opening http://localhost:\${PORT}...\`);
        const startCmd = process.platform === 'win32' ? 'start' : (process.platform === 'darwin' ? 'open' : 'xdg-open');
        exec(\`\${startCmd} http://localhost:\${PORT}\`);
      }
    }).on('error', () => {
      if (attempts >= maxAttempts) clearInterval(checkInterval);
    });
  }, 500);
}
`);

// 5. Batch Scripts
writeFile('start.bat', `@echo off
title TwistysArchive Server - Port 3003
cd /d "%~dp0"
echo ======================================================
echo       TWISTYS ARCHIVE - Pop Glamour Studio Server     
echo ======================================================
echo.
node scripts/start_server.js --open
pause
`);

writeFile('stop.bat', `@echo off
title Stop TwistysArchive Server
cd /d "%~dp0"
echo ======================================================
echo       TWISTYS ARCHIVE - Stopping Website Server       
echo ======================================================
echo.
node scripts/stop_server.js
echo.
echo TwistysArchive has been completely stopped.
timeout /t 2 >nul
`);

writeFile('restart.bat', `@echo off
title Restart TwistysArchive Server
cd /d "%~dp0"
node scripts/stop_server.js
timeout /t 1 /nobreak >nul
node scripts/start_server.js --open
`);

console.log('[Scaffold] Core scripts and configurations generated successfully.');
