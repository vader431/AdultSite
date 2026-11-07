/**
 * CinemaVault Scaffolder — Step 1: Core Lifecycle & Docker Files
 * Target: C:\Users\User\Desktop\CinemaVault (Port 3006)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/CinemaVault');
console.log(`[Scaffold] Initializing CinemaVault at ${TARGET_DIR}...`);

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
  'cache/thumbs/movies',
  'cache/thumbs/cast',
  'cache/metadata',
  'media',
  'scripts',
  'server/providers',
  'client/css',
  'client/js'
].forEach(ensureDir);

// 2. package.json
writeFile('package.json', JSON.stringify({
  name: 'cinemavault',
  version: '1.0.0',
  description: 'CinemaVault — Feature Films & Multi-Scene Theatrical Archive',
  main: 'server/app.js',
  scripts: {
    prestart: 'node scripts/stop_server.js',
    start: 'node scripts/start_server.js',
    stop: 'node scripts/stop_server.js',
    restart: 'npm start',
    scan: 'node -e "require(\'./server/scanner\').scanAllMedia()"',
    "docker:build": "docker build -t cinemavault:latest .",
    "docker:up": "docker compose up -d",
    "docker:down": "docker compose down",
    "docker:logs": "docker compose logs -f"
  },
  keywords: ['cinemavault', 'theatrical', 'feature-films', 'chapters', '3d-box-art', 'cinema', 'streaming'],
  author: 'Studio Archive Ecosystem',
  license: 'ISC',
  type: 'commonjs',
  dependencies: {
    cors: '^2.8.5',
    express: '^5.0.0'
  }
}, null, 2));

// 3. config.json & config.example.json
const cinemavaultConfig = {
  server: {
    port: 3006,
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
      id: 'filmy-main',
      name: 'Feature Films Archive (D:\\FILMY)',
      path: 'D:\\FILMY',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'CINEMAVAULT',
    tagline: 'Theatrical Feature Films & Multi-Scene Cinema Archive',
    theme: 'theme-gold',
    defaultBoxView: 'front',
    dateFormat: 'YYYY'
  },
  scanner: {
    autoWatch: true,
    generateThumbnails: true,
    extractChapters: true,
    nfoParsing: true
  }
};

writeFile('config.json', JSON.stringify(cinemavaultConfig, null, 2));
writeFile('config.example.json', JSON.stringify(cinemavaultConfig, null, 2));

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
! .env.example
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

EXPOSE 3006

ENV PORT=3006
ENV HOST=0.0.0.0
ENV NODE_ENV=production

CMD ["node", "server/app.js"]
`);

// 6. docker-compose.yml
writeFile('docker-compose.yml', `services:
  cinemavault:
    build: .
    image: cinemavault:latest
    container_name: vault-cinemavault
    restart: unless-stopped
    ports:
      - "3006:3006"
    environment:
      - PORT=3006
      - HOST=0.0.0.0
      - NODE_ENV=production
    volumes:
      - ./data:/app/data
      - ./cache:/app/cache
      - ./config.json:/app/config.json
      - ./media:/app/media:ro
      - D:/FILMY:/media/filmy:ro
`);

// 7. scripts/stop_server.js
writeFile('scripts/stop_server.js', `/**
 * Stop CinemaVault Server and Release Port 3006
 */
const { execSync } = require('node:child_process');
const PORT = parseInt(process.env.PORT || '3006', 10);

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
  console.log(\`[CinemaVault] Checking for running instances on port \${PORT}...\`);
  const portPids = getPidsListeningOnPort(PORT);
  if (portPids.length === 0) {
    console.log(\`[CinemaVault] Port \${PORT} is already free.\`);
    return;
  }

  for (const pid of portPids) {
    try {
      if (process.platform === 'win32') {
        execSync(\`taskkill /F /PID \${pid}\`, { stdio: 'ignore' });
      } else {
        process.kill(pid, 'SIGKILL');
      }
      console.log(\`[CinemaVault] Terminated process \${pid} on port \${PORT}\`);
    } catch (e) {}
  }
}

if (require.main === module) stopServer();
module.exports = { stopServer, getPidsListeningOnPort };
`);

// 8. scripts/start_server.js
writeFile('scripts/start_server.js', `/**
 * Clean Start Script for CinemaVault (Port 3006)
 */
const { spawn, exec } = require('node:child_process');
const path = require('node:path');
const { stopServer } = require('./stop_server');

const PORT = parseInt(process.env.PORT || '3006', 10);
const shouldOpenBrowser = process.argv.includes('--open') || process.env.OPEN_BROWSER === '1';

stopServer();

setTimeout(() => {
  console.log(\`[CinemaVault] Starting server on port \${PORT}...\`);
  const serverPath = path.resolve(__dirname, '..', 'server', 'app.js');
  const child = spawn(process.execPath, [serverPath], {
    stdio: 'inherit',
    cwd: path.resolve(__dirname, '..'),
    env: process.env
  });

  child.on('error', (err) => {
    console.error('[CinemaVault] Failed to start server:', err);
  });

  child.on('exit', (code, signal) => {
    console.log(\`[CinemaVault] Server exited with code \${code} \${signal || ''}\`);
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
 * Create Desktop Shortcuts for CinemaVault
 */
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const desktopPath = 'C:\\\\Users\\\\User\\\\Desktop';
const vaultDir = path.resolve(__dirname, '..');

const vbsContent = [
  'Set ws = CreateObject("WScript.Shell")',
  \`Set s1 = ws.CreateShortcut("\${desktopPath}\\\\Start CinemaVault.lnk")\`,
  \`s1.TargetPath = "\${vaultDir}\\\\start.bat"\`,
  \`s1.WorkingDirectory = "\${vaultDir}"\`,
  's1.Description = "Start CinemaVault Theatrical Server (Port 3006)"',
  's1.Save',
  \`Set s2 = ws.CreateShortcut("\${desktopPath}\\\\Stop CinemaVault.lnk")\`,
  \`s2.TargetPath = "\${vaultDir}\\\\stop.bat"\`,
  \`s2.WorkingDirectory = "\${vaultDir}"\`,
  's2.Description = "Stop CinemaVault Theatrical Server (Port 3006)"',
  's2.Save'
].join('\\r\\n');

const vbsPath = path.join(__dirname, 'temp_shortcuts.vbs');
fs.writeFileSync(vbsPath, vbsContent, 'utf8');
try {
  execSync(\`cscript //nologo "\${vbsPath}"\`, { stdio: 'inherit' });
  console.log('[Shortcuts] Created Start CinemaVault.lnk and Stop CinemaVault.lnk on Desktop');
} finally {
  if (fs.existsSync(vbsPath)) fs.unlinkSync(vbsPath);
}
`);

// 10. start.bat, stop.bat, restart.bat
writeFile('start.bat', `@echo off
title CinemaVault Theatrical Server - Port 3006
cd /d "%~dp0"
echo ========================================================
echo   Starting CinemaVault Theatrical Archive on port 3006...
echo ========================================================
node scripts/start_server.js --open
pause
`);

writeFile('stop.bat', `@echo off
title Stop CinemaVault Server
cd /d "%~dp0"
echo Stopping CinemaVault server...
node scripts/stop_server.js
echo CinemaVault server stopped.
timeout /t 2 >nul
`);

writeFile('restart.bat', `@echo off
cd /d "%~dp0"
call stop.bat
call start.bat
`);

// 11. README.md
writeFile('README.md', `# 🎬 CinemaVault — Theatrical Feature Films & Multi-Scene Cinema Archive

CinemaVault is a dedicated theatrical movie streaming vault and relational scene archive running on dedicated port **3006** (\`http://localhost:3006\` / \`cinemavault.localhost\`).

## 🌟 Highlights
- **Golden Age Theatrical Design System**: Deep midnight noir (\`#08090c\`), cinema gold (\`#f59e0b\`), and velvet burgundy (\`#881337\`) aesthetic.
- **Interactive 3D Box-Art Flip Card**: 1-click flip between Vertical 2:3 One-Sheet Poster, Back Box Art (specs, synopsis, chapter breakdown), and Full Jacket Wrap.
- **Relational Chapter & Scene Splitting**: Divides multi-hour feature films into discrete chapters with preview thumbnails and instant seek.
- **Universal 5-Point Hover Video Scrubber**: Real-time 5-frame preview on movie poster hover.
- **Progressive HTTP 206 Streaming**: Ultra-smooth seeking for massive 10–40GB MKV and MP4 feature films.
- **Comprehensive 4-Tab Settings Modal**: Storage mounting (\`D:\\FILMY\`), clean DB recreation, theatrical theme customization, and metadata synchronizers.

## 🚀 Quick Start
\`\`\`bash
# Install dependencies
npm install

# Scan configured movie folders
npm run scan

# Launch CinemaVault
npm start
\`\`\`
`);

console.log('[Scaffold] Step 1 complete. Core configuration and lifecycle files generated.');

