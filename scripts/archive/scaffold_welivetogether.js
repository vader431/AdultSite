/**
 * WeLiveTogether Scaffolder — Step 1: Core Configuration & Lifecycle Files
 * Target: C:\Users\User\Desktop\WeLiveTogether (Port 3007)
 */

const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = path.resolve('C:/Users/User/Desktop/WeLiveTogether');
console.log(`[Scaffold] Initializing WeLiveTogether at ${TARGET_DIR}...`);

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
  'cache/thumbs/scenes',
  'cache/thumbs/roommates',
  'cache/metadata',
  'media',
  'scripts',
  'server',
  'client/css',
  'client/js'
].forEach(ensureDir);

// 2. package.json
writeFile('package.json', JSON.stringify({
  name: 'welivetogether-vault',
  version: '1.0.0',
  description: 'We Live Together — Reality Kings All-Girl Loft Archive',
  main: 'server/app.js',
  scripts: {
    prestart: 'node scripts/stop_server.js',
    start: 'node scripts/start_server.js',
    stop: 'node scripts/stop_server.js',
    restart: 'npm start',
    scan: 'node -e "require(\'./server/scanner\').scanAllMedia()"',
    "docker:build": "docker build -t welivetogether:latest .",
    "docker:up": "docker compose up -d",
    "docker:down": "docker compose down",
    "docker:logs": "docker compose logs -f"
  },
  keywords: ['welivetogether', 'wlt', 'reality-kings', 'loft', 'roommates', 'streaming', 'gallery'],
  author: 'Studio Archive Ecosystem',
  license: 'ISC',
  type: 'commonjs',
  dependencies: {
    cors: '^2.8.5',
    express: '^5.0.0'
  }
}, null, 2));

// 3. config.json & config.example.json
const wltConfig = {
  server: {
    port: 3007,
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
      id: 'wlt-main',
      name: 'We Live Together 1080p (D:\\WeLiveTogether.com)',
      path: 'D:\\WeLiveTogether.com',
      watch: true,
      enabled: true
    }
  ],
  gallery: {
    name: 'WE LIVE TOGETHER',
    tagline: 'Miami Reality Loft & All-Girl Cinema Vault',
    theme: 'theme-cyan-coral',
    dateFormat: 'YYYY-MM-DD'
  },
  scanner: {
    autoWatch: true,
    generateThumbnails: true
  }
};

writeFile('config.json', JSON.stringify(wltConfig, null, 2));
writeFile('config.example.json', JSON.stringify(wltConfig, null, 2));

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

EXPOSE 3007

ENV PORT=3007
ENV HOST=0.0.0.0
ENV NODE_ENV=production

CMD ["node", "server/app.js"]
`);

// 6. docker-compose.yml
writeFile('docker-compose.yml', `services:
  welivetogether:
    build: .
    image: welivetogether:latest
    container_name: vault-welivetogether
    restart: unless-stopped
    ports:
      - "3007:3007"
    environment:
      - PORT=3007
      - HOST=0.0.0.0
      - NODE_ENV=production
    volumes:
      - ./data:/app/data
      - ./cache:/app/cache
      - ./config.json:/app/config.json
      - ./media:/app/media:ro
      - D:/WeLiveTogether.com:/media/wlt:ro
`);

// 7. scripts/stop_server.js
writeFile('scripts/stop_server.js', `/**
 * Stop WeLiveTogether Server and Release Port 3007
 */
const { execSync } = require('node:child_process');
const PORT = parseInt(process.env.PORT || '3007', 10);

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
  console.log(\`[WeLiveTogether] Checking for running instances on port \${PORT}...\`);
  const portPids = getPidsListeningOnPort(PORT);
  if (portPids.length === 0) {
    console.log(\`[WeLiveTogether] Port \${PORT} is already free.\`);
    return;
  }

  for (const pid of portPids) {
    try {
      if (process.platform === 'win32') {
        execSync(\`taskkill /F /PID \${pid}\`, { stdio: 'ignore' });
      } else {
        process.kill(pid, 'SIGKILL');
      }
      console.log(\`[WeLiveTogether] Terminated process \${pid} on port \${PORT}\`);
    } catch (e) {}
  }
}

if (require.main === module) stopServer();
module.exports = { stopServer, getPidsListeningOnPort };
`);

// 8. scripts/start_server.js
writeFile('scripts/start_server.js', `/**
 * Clean Start Script for WeLiveTogether (Port 3007)
 */
const { spawn, exec } = require('node:child_process');
const path = require('node:path');
const { stopServer } = require('./stop_server');

const PORT = parseInt(process.env.PORT || '3007', 10);
const shouldOpenBrowser = process.argv.includes('--open') || process.env.OPEN_BROWSER === '1';

stopServer();

setTimeout(() => {
  console.log(\`[WeLiveTogether] Starting server on port \${PORT}...\`);
  const serverPath = path.resolve(__dirname, '..', 'server', 'app.js');
  const child = spawn(process.execPath, [serverPath], {
    stdio: 'inherit',
    cwd: path.resolve(__dirname, '..'),
    env: process.env
  });

  child.on('error', (err) => {
    console.error('[WeLiveTogether] Failed to start server:', err);
  });

  child.on('exit', (code, signal) => {
    console.log(\`[WeLiveTogether] Server exited with code \${code} \${signal || ''}\`);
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
 * Create Desktop Shortcuts for WeLiveTogether
 */
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const desktopPath = 'C:\\\\Users\\\\User\\\\Desktop';
const vaultDir = path.resolve(__dirname, '..');

const vbsContent = [
  'Set ws = CreateObject("WScript.Shell")',
  \`Set s1 = ws.CreateShortcut("\${desktopPath}\\\\Start WeLiveTogether.lnk")\`,
  \`s1.TargetPath = "\${vaultDir}\\\\start.bat"\`,
  \`s1.WorkingDirectory = "\${vaultDir}"\`,
  's1.Description = "Start WeLiveTogether Reality Loft Server (Port 3007)"',
  's1.Save',
  \`Set s2 = ws.CreateShortcut("\${desktopPath}\\\\Stop WeLiveTogether.lnk")\`,
  \`s2.TargetPath = "\${vaultDir}\\\\stop.bat"\`,
  \`s2.WorkingDirectory = "\${vaultDir}"\`,
  's2.Description = "Stop WeLiveTogether Reality Loft Server (Port 3007)"',
  's2.Save'
].join('\\r\\n');

const vbsPath = path.join(__dirname, 'temp_shortcuts.vbs');
fs.writeFileSync(vbsPath, vbsContent, 'utf8');
try {
  execSync(\`cscript //nologo "\${vbsPath}"\`, { stdio: 'inherit' });
  console.log('[Shortcuts] Created Start WeLiveTogether.lnk and Stop WeLiveTogether.lnk on Desktop');
} finally {
  if (fs.existsSync(vbsPath)) fs.unlinkSync(vbsPath);
}
`);

// 10. start.bat, stop.bat, restart.bat
writeFile('start.bat', `@echo off
title WeLiveTogether Loft Server - Port 3007
cd /d "%~dp0"
echo ========================================================
echo   Starting We Live Together Loft Archive on port 3007...
echo ========================================================
node scripts/start_server.js --open
pause
`);

writeFile('stop.bat', `@echo off
title Stop WeLiveTogether Server
cd /d "%~dp0"
echo Stopping WeLiveTogether server...
node scripts/stop_server.js
echo WeLiveTogether server stopped.
timeout /t 2 >nul
`);

writeFile('restart.bat', `@echo off
cd /d "%~dp0"
call stop.bat
call start.bat
`);

// 11. README.md
writeFile('README.md', `# 🌴 We Live Together — Miami Reality Loft & Sapphic Cinema Vault

We Live Together is a dedicated local streaming vault and roommate chemistry archive running on port **3007** (\`http://localhost:3007\` / \`welivetogether.localhost\`).

## 🌟 Highlights
- **Miami Penthouse Loft Theme**: Sun-drenched cyan (\`#06b6d4\`), coral rose (\`#f43f5e\`), and warm gold accents.
- **Loft Floorplan Explorer**: Filter scenes by room location in the luxury Miami penthouse (*Master Bedroom, Pool Deck, Living Room Couch, Kitchen Counter, Bathroom Spa*).
- **Roommate Co-Star Chemistry Matrix**: Track duo roommate shoots, shared scene volume, and chemistry ratings.
- **Chronological Eras Archive**: 2010–2013 Classic Sammie Rhodes Era, 2013–2016 Golden Loft Era, 2016–2020 Modern 1080p Era.
- **Universal 5-Point Hover Video Scrubber**: Real-time 5-frame preview on movie poster hover.
- **Comprehensive 4-Tab Settings Modal**: Clean database recreation, multi-path storage, and roommate pairing telemetry.

## 🚀 Quick Start
\`\`\`bash
npm install
npm run scan
npm start
\`\`\`
`);

console.log('[Scaffold] Step 1 complete. Core configuration generated.');

