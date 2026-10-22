/**
 * Girlsway Romance & Cinema Vault Scaffolder
 * Generates the complete standalone Girlsway codebase at C:\Users\User\Desktop\Girlsway
 * Dedicated Port: 3005
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/Girlsway');
console.log(`[Scaffold] Initializing Girlsway at ${TARGET_DIR}...`);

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

// 1. Ensure Directories
[
  'data',
  'cache/thumbs/models',
  'cache/thumbs/sets',
  'cache/metadata',
  'media',
  'scripts',
  'server/providers',
  'server/ai',
  'client/css',
  'client/js'
].forEach(ensureDir);

// 2. package.json
writeFile('package.json', JSON.stringify({
  name: 'girlsway-vault',
  version: '1.0.0',
  description: 'Girlsway Narrative Romance & Cinema Vault',
  main: 'server/app.js',
  scripts: {
    prestart: 'node scripts/stop_server.js',
    start: 'node scripts/start_server.js',
    stop: 'node scripts/stop_server.js',
    restart: 'npm start',
    scan: 'node -e "require(\'./server/scanner\').scanLocalMediaDirectory()"'
  },
  keywords: ['girlsway', 'romance', 'cinema', 'chemistry-matrix', 'streaming', 'gallery'],
  author: 'Studio Archive Ecosystem',
  license: 'ISC',
  type: 'commonjs',
  dependencies: {
    cors: '^2.8.5',
    express: '^5.0.0'
  }
}, null, 2));

// 3. config.json & config.example.json
const girlswayConfig = {
  server: {
    port: 3005,
    host: '0.0.0.0'
  },
  mediaPaths: [
    {
      id: 'primary',
      name: 'Default Media Folder',
      path: './media',
      watch: true,
      enabled: true
    },
    {
      id: 'girlsway-main',
      name: 'GirlsWay 4K & HD Cinema',
      path: 'F:\\GirlsWay.com',
      watch: true,
      enabled: true
    },
    {
      id: 'sweetheart-video',
      name: 'Sweetheart Video 1080p',
      path: 'F:\\1.[SweetheartVideo.com] 1080p',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'GIRLSWAY CINEMA',
    tagline: 'Narrative Romance, Chemistry Matrix & Episodic Series',
    theme: 'theme-mauve',
    dateFormat: 'MMM D, YYYY'
  },
  scanner: {
    autoWatch: true,
    generateThumbnails: true,
    thumbnailWidth: 600,
    thumbnailQuality: 82
  }
};
writeFile('config.json', JSON.stringify(girlswayConfig, null, 2));

const girlswayExampleConfig = {
  ...girlswayConfig,
  mediaPaths: [
    {
      id: 'primary',
      name: 'Default Media Folder',
      path: './media',
      watch: true,
      enabled: true
    }
  ]
};
writeFile('config.example.json', JSON.stringify(girlswayExampleConfig, null, 2));

// 4. .gitignore & .dockerignore
writeFile('.gitignore', `# Node dependencies & logs
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*
.pnpm-debug.log*
*.log

# Environment & local runtime configuration
.env
.env.*
!.env.example
config.json

# Local SQLite databases & WAL journals
data/
*.sqlite
*.sqlite-shm
*.sqlite-wal
*.db

# Generated thumbnails, metadata caches & AI models
cache/
*.onnx

# Local media archives
media/

# Scratch & editor directories
scratch/
.continue/
.DS_Store
Thumbs.db
`);

writeFile('.dockerignore', `node_modules/
npm-debug.log*
.git/
.gitignore
data/
cache/
media/
*.md
.env*
scratch/
!package*.json
`);

// 5. Dockerfile & docker-compose.yml
writeFile('Dockerfile', `FROM node:22-alpine

RUN apk add --no-cache ffmpeg

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY server/ ./server/
COPY client/ ./client/
COPY scripts/ ./scripts/
COPY config.example.json ./config.example.json

RUN mkdir -p data cache media && chown -R node:node /app

USER node

EXPOSE 3005

ENV PORT=3005 \\
    NODE_ENV=production \\
    DB_PATH=/app/data/library.sqlite \\
    DATA_DIR=/app/data \\
    CACHE_DIR=/app/cache \\
    MEDIA_DIR=/app/media

CMD ["node", "server/app.js"]
`);

writeFile('docker-compose.yml', `services:
  girlsway:
    build: .
    container_name: vault-girlsway
    restart: unless-stopped
    ports:
      - "3005:3005"
    environment:
      - PORT=3005
      - NODE_ENV=production
    volumes:
      - ./data:/app/data
      - ./cache:/app/cache
      - "F:/GirlsWay.com:/media/girlsway:ro"
      - "F:/1.[SweetheartVideo.com] 1080p:/media/sweetheart:ro"
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3005/api/stats"]
      interval: 30s
      timeout: 10s
      retries: 3
`);

// 6. Scripts (start_server.js, stop_server.js, batch files)
writeFile('scripts/stop_server.js', `/**
 * Stop Girlsway Server and Release Port 3005
 */
const { execSync } = require('node:child_process');
const PORT = parseInt(process.env.PORT || '3005', 10);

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
      const psCmd = 'powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\\\\\"Name = \\'node.exe\\'\\\\\\" | Where-Object { $_.CommandLine -like \\'*Girlsway*server/app.js*\\' -or $_.CommandLine -like \\'*Girlsway*server\\\\\\\\app.js*\\' } | Select-Object -ExpandProperty ProcessId"';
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
  console.log(\`[Girlsway] Checking for running instances on port \${PORT}...\`);
  const portPids = getPidsListeningOnPort(PORT);
  const nodePids = getNodeServerPids();
  const allPids = Array.from(new Set([...portPids, ...nodePids]));

  if (allPids.length === 0) {
    console.log(\`[Girlsway] Port \${PORT} is already free.\`);
    return;
  }

  console.log(\`[Girlsway] Terminating PID(s): \${allPids.join(', ')}...\`);
  for (const pid of allPids) terminatePid(pid);
  console.log(\`[Girlsway] Port \${PORT} released cleanly.\`);
}

if (require.main === module) stopServer();
module.exports = { stopServer };
`);

writeFile('scripts/start_server.js', `/**
 * Safe Start Script for Girlsway (Port 3005)
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const { stopServer } = require('./stop_server');

stopServer();

setTimeout(() => {
  console.log('[Girlsway] Starting server on port 3005...');
  const serverPath = path.resolve(__dirname, '..', 'server', 'app.js');
  const child = spawn(process.execPath, [serverPath], {
    stdio: 'inherit',
    detached: false
  });

  child.on('error', (err) => {
    console.error('[Girlsway] Failed to start server:', err);
  });

  child.on('exit', (code, signal) => {
    console.log(\`[Girlsway] Server exited with code \${code} \${signal || ''}\`);
  });
}, 800);
`);

writeFile('start.bat', `@echo off
title Girlsway Cinema Vault - Port 3005
cd /d "%~dp0"
echo ========================================================
echo   Starting Girlsway Cinema Vault on port 3005...
echo ========================================================
node scripts/start_server.js
pause
`);

writeFile('stop.bat', `@echo off
title Stop Girlsway Server
cd /d "%~dp0"
node scripts/stop_server.js
echo Girlsway server stopped.
timeout /t 2 >nul
`);

writeFile('restart.bat', `@echo off
cd /d "%~dp0"
call stop.bat
call start.bat
`);

// 7. README.md
writeFile('README.md', `# Girlsway — Narrative Romance, Chemistry Matrix & Cinema Vault

Romantic narrative cinema vault and 4K streaming gallery running on dedicated port 3005. Powered by native SQLite WAL with relational Duo Chemistry Matrix, episodic mini-series explorer, and universal 5-point hover video scrubber.

---

## ✨ Features

- **Twilight Mauve & Velvet Romance Design System**: Deep carbon violet (\`#0a0812\`), twilight mauve (\`#9333ea\`), luminous orchid (\`#c084fc\`), and blush rose (\`#fb7185\`) accents with romantic editorial typography (*Playfair Display* + *Outfit*).
- **Duo & Co-Star Chemistry Matrix (\`#/pairings\`)**: Relational co-star pairing grid calculating mutual screen time, shared releases, and duo ratings for favorite pairings (*Charlotte Stokely & Kenna James*, *Abigail Mac & Riley Reid*, *Bree Daniels & Dana DeArmond*).
- **Episodic Mini-Series & Story Arc Explorer (\`#/series\`)**: Organizes releases into episodic narrative series (*The Real Me*, *Vampires*, *First Love*, *Besties*, *Girls In White*, *Sweet Sin*, *Girls Kissing Girls*).
- **Continuous Binge Player & Story Player Mode**: Auto-plays the next chapter/episode in sequence upon video completion with customizable countdown.
- **5-Point Hover Video Scrubber**: Equidistant 5-zone keyframe preview on video cards with smooth position progress bar.
- **Multi-Path Storage Manager**: Dynamic storage mapping across \`GirlsWay.com\` and \`Sweetheart Video\` libraries.

---

## 🚀 Quick Start

\`\`\`bash
npm install
npm start
# Server starts on http://localhost:3005
\`\`\`

Or use Windows batch scripts: \`start.bat\`, \`stop.bat\`, \`restart.bat\`.

---

## 🗺️ Documentation

- **[TODO.md](./TODO.md)** — Girlsway Vault Roadmap & Specifications
`);

console.log('[Scaffold] Step 1 complete. Core configuration and project scaffolding generated.');

