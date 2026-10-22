/**
 * PenthouseArchive Scaffolder — Step 1: Core Configuration & Lifecycle Files
 * Target: C:\Users\User\Desktop\PenthouseArchive (Port 3010)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/PenthouseArchive');
console.log(`[Scaffold] Initializing PenthouseArchive at ${TARGET_DIR}...`);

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

// 1. Directories
[
  'data',
  'cache/thumbs/sets',
  'cache/thumbs/pets',
  'cache/metadata',
  'media',
  'scripts',
  'server',
  'client/css',
  'client/js'
].forEach(ensureDir);

// 2. package.json
writeFile('package.json', JSON.stringify({
  name: 'penthouse-archive',
  version: '1.0.0',
  description: 'Penthouse Gold — Legacy Pet of the Year & Editorial Atelier Archive',
  main: 'server/app.js',
  scripts: {
    prestart: 'node scripts/stop_server.js',
    start: 'node scripts/start_server.js',
    stop: 'node scripts/stop_server.js',
    restart: 'npm start',
    scan: 'node -e "require(\'./server/scanner\').scanAllMedia()"',
    "docker:build": "docker build -t penthousearchive:latest .",
    "docker:up": "docker compose up -d",
    "docker:down": "docker compose down",
    "docker:logs": "docker compose logs -f"
  },
  keywords: ['penthouse', 'penthouse-gold', 'pet-of-the-month', 'magazine-reader', 'centerfold', 'editorial'],
  author: 'Studio Archive Ecosystem',
  license: 'ISC',
  type: 'commonjs',
  dependencies: {
    cors: '^2.8.5',
    express: '^5.0.0'
  }
}, null, 2));

// 3. config.json & config.example.json
const penthouseConfig = {
  server: {
    port: 3010,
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
      id: 'penthouse-main',
      name: 'Penthouse Photo Sets (F:\\Penthouse.com)',
      path: 'F:\\Penthouse.com',
      watch: true,
      enabled: true
    },
    {
      id: 'penthouse-nikki',
      name: 'Penthouse Pet Portfolio (F:\\Nikki Benz)',
      path: 'F:\\Nikki Benz',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'PENTHOUSE GOLD',
    tagline: 'Legacy Pet of the Year & Editorial Atelier Archive',
    theme: 'theme-penthouse-gold',
    dateFormat: 'YYYY-MM-DD'
  },
  scanner: {
    autoWatch: true,
    generateThumbnails: true
  }
};

writeFile('config.json', JSON.stringify(penthouseConfig, null, 2));
writeFile('config.example.json', JSON.stringify(penthouseConfig, null, 2));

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

writeFile('.dockerignore', `node_modules
data/*.sqlite*
cache/*
media/*
.git
.github
*.log
`);

// 5. Dockerfile
writeFile('Dockerfile', `FROM node:22-alpine

RUN apk add --no-cache ffmpeg

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

EXPOSE 3010

ENV PORT=3010
ENV HOST=0.0.0.0
ENV NODE_ENV=production

CMD ["node", "server/app.js"]
`);

// 6. docker-compose.yml
writeFile('docker-compose.yml', `services:
  penthousearchive:
    build: .
    image: penthousearchive:latest
    container_name: vault-penthouse
    restart: unless-stopped
    ports:
      - "3010:3010"
    environment:
      - PORT=3010
      - HOST=0.0.0.0
      - NODE_ENV=production
    volumes:
      - ./data:/app/data
      - ./cache:/app/cache
      - ./config.json:/app/config.json
      - ./media:/app/media:ro
      - F:/Penthouse.com:/media/penthouse:ro
      - "F:/Nikki Benz:/media/nikki:ro"
`);

// 7. scripts/stop_server.js
writeFile('scripts/stop_server.js', `/**
 * Stop PenthouseArchive Server and Release Port 3010
 */
const { execSync } = require('node:child_process');
const PORT = parseInt(process.env.PORT || '3010', 10);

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

function stopServer() {
  console.log(\`[Penthouse] Checking for running instances on port \${PORT}...\`);
  const portPids = getPidsListeningOnPort(PORT);
  if (portPids.length === 0) {
    console.log(\`[Penthouse] Port \${PORT} is already free.\`);
    return;
  }

  for (const pid of portPids) {
    try {
      if (process.platform === 'win32') {
        execSync(\`taskkill /F /PID \${pid}\`, { stdio: 'ignore' });
      } else {
        process.kill(pid, 'SIGKILL');
      }
      console.log(\`[Penthouse] Terminated process \${pid} on port \${PORT}\`);
    } catch (e) {}
  }
}

if (require.main === module) stopServer();
module.exports = { stopServer, getPidsListeningOnPort };
`);

// 8. scripts/start_server.js
writeFile('scripts/start_server.js', `/**
 * Clean Start Script for PenthouseArchive (Port 3010)
 */
const { spawn, exec } = require('node:child_process');
const path = require('node:path');
const { stopServer } = require('./stop_server');

const PORT = parseInt(process.env.PORT || '3010', 10);
const shouldOpenBrowser = process.argv.includes('--open') || process.env.OPEN_BROWSER === '1';

stopServer();

setTimeout(() => {
  console.log(\`[Penthouse] Starting server on port \${PORT}...\`);
  const serverPath = path.resolve(__dirname, '..', 'server', 'app.js');
  const child = spawn(process.execPath, [serverPath], {
    stdio: 'inherit',
    cwd: path.resolve(__dirname, '..'),
    env: process.env
  });

  child.on('error', (err) => {
    console.error('[Penthouse] Failed to start server:', err);
  });

  child.on('exit', (code, signal) => {
    console.log(\`[Penthouse] Server exited with code \${code} \${signal || ''}\`);
    process.exit(code || 0);
  });

  if (shouldOpenBrowser) {
    setTimeout(() => {
      exec(\`start http://localhost:\${PORT}\`);
    }, 1200);
  }
}, 800);
`);

// 9. scripts/create_shortcuts.js
writeFile('scripts/create_shortcuts.js', `/**
 * Create Desktop Shortcuts for PenthouseArchive
 */
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const desktopPath = 'C:\\\\Users\\\\User\\\\Desktop';
const vaultDir = path.resolve(__dirname, '..');

const vbsContent = [
  'Set ws = CreateObject("WScript.Shell")',
  \`Set s1 = ws.CreateShortcut("\${desktopPath}\\\\Start Penthouse.lnk")\`,
  \`s1.TargetPath = "\${vaultDir}\\\\start.bat"\`,
  \`s1.WorkingDirectory = "\${vaultDir}"\`,
  's1.Description = "Start Penthouse Gold Atelier Server (Port 3010)"',
  's1.Save',
  \`Set s2 = ws.CreateShortcut("\${desktopPath}\\\\Stop Penthouse.lnk")\`,
  \`s2.TargetPath = "\${vaultDir}\\\\stop.bat"\`,
  \`s2.WorkingDirectory = "\${vaultDir}"\`,
  's2.Description = "Stop Penthouse Gold Atelier Server (Port 3010)"',
  's2.Save'
].join('\\r\\n');

const vbsPath = path.join(__dirname, 'temp_shortcuts.vbs');
fs.writeFileSync(vbsPath, vbsContent, 'utf8');
try {
  execSync(\`cscript //nologo "\${vbsPath}"\`, { stdio: 'inherit' });
  console.log('[Shortcuts] Created Start Penthouse.lnk and Stop Penthouse.lnk on Desktop');
} finally {
  if (fs.existsSync(vbsPath)) fs.unlinkSync(vbsPath);
}
`);

// 10. start.bat, stop.bat, restart.bat
writeFile('start.bat', `@echo off
title Penthouse Gold Server - Port 3010
cd /d "%~dp0"
echo ========================================================
echo   Starting Penthouse Gold Archive on port 3010...
echo ========================================================
node scripts/start_server.js --open
pause
`);

writeFile('stop.bat', `@echo off
title Stop Penthouse Server
cd /d "%~dp0"
echo Stopping Penthouse server...
node scripts/stop_server.js
echo Penthouse server stopped.
timeout /t 2 >nul
`);

writeFile('restart.bat', `@echo off
cd /d "%~dp0"
call stop.bat
call start.bat
`);

// 11. README.md
writeFile('README.md', `# 👑 Penthouse Gold — Legacy Pet of the Year & Editorial Atelier Archive

Penthouse Gold is a dedicated editorial glamour and centerfold magazine reader running on port **3010** (\`http://localhost:3010\` / \`penthouse.localhost\`).

## 🌟 Highlights
- **Black & Penthouse Gold Theme**: Editorial luxury aesthetic (\`#08080a\` and \`#d4af37\`).
- **Double-Page Centerfold Reader**: Smooth two-page magazine layout and high-res horizontal pan & zoom.
- **Pet of the Month / Pet of the Year Calendar**: Chronological archive timeline.
- **High-Res Photo Sets**: Instant caching and thumbnail generation for Penthouse shoots.
- **Comprehensive 4-Tab Settings Modal**: Clean database recreation, multi-path storage, and reader preferences.

## 🚀 Quick Start
\`\`\`bash
npm install
npm run scan
npm start
\`\`\`
`);

console.log('[Scaffold] Step 1 complete. Core configuration generated.');

