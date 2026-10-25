/**
 * Setup SinglePerformers parent workspace and tooling
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = 'C:\\Users\\User\\Desktop\\SinglePerformers';

function writeFile(relPath, content) {
  const full = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  console.log(`+ Created ${relPath}`);
}

// 1. .gitignore
writeFile('.gitignore', `node_modules/
cache/
*.log
.DS_Store
Thumbs.db
data/*.sqlite-shm
data/*.sqlite-wal
`);

// 2. package.json
writeFile('package.json', JSON.stringify({
  name: 'single-performers-ecosystem',
  version: '1.0.0',
  description: 'Single-Performer Solo Vaults & Career Retrospective Microservices',
  main: 'scripts/start_all.js',
  scripts: {
    start: 'node scripts/start_all.js',
    stop: 'node scripts/stop_all.js',
    restart: 'npm run stop && npm start',
    harvest: 'node scripts/harvest_performer.js',
    scaffold: 'node scripts/scaffold_performer_portal.js'
  },
  keywords: ['performer', 'vault', 'retrospective', 'gallery', 'streaming', 'archive'],
  author: 'Studio Archive Ecosystem',
  license: 'ISC',
  dependencies: {
    cors: '^2.8.5',
    express: '^5.0.0'
  }
}, null, 2));

// 3. README.md
writeFile('README.md', `# 🌟 Single-Performer Studio Portals

High-fidelity, performer-centric solo vaults and career retrospectives consolidating multi-studio holdings into bespoke archival showcases.

## 🏛️ Candidate Roster & Port Allocations

| Performer Portal | Directory | Port | Hostname / URL | Status | Primary Archetype |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **Jenna Sativa** | \`jennasativa/\` | \`:3020\` | \`jennasativa.localhost\`<br>\`/performers/jennasativa/\` | 🚀 Flagship | Cross-Studio Flagship (17 releases) |
| **Anita Pearl** | \`anitapearl/\` | \`:3021\` | \`anitapearl.localhost\`<br>\`/performers/anitapearl/\` | 📋 Planned | 43-Set Career Archive (Twistys TOTY) |
| **Eva Lovia** | \`evalovia/\` | \`:3022\` | \`evalovia.localhost\`<br>\`/performers/evalovia/\` | 📋 Planned | Glamour & Magazine Spreads (21 releases) |
| **Abigail Mac** | \`abigailmac/\` | \`:3023\` | \`abigailmac.localhost\`<br>\`/performers/abigailmac/\` | 📋 Planned | Hall of Fame & Penthouse Pet (18 releases) |
| **Mia Malkova** | \`miamalkova/\` | \`:3024\` | \`miamalkova.localhost\`<br>\`/performers/miamalkova/\` | 📋 Planned | Pop Glamour & Cinema (14 releases) |
| **Alina Lopez** | \`alinalopez/\` | \`:3025\` | \`alinalopez.localhost\`<br>\`/performers/alinalopez/\` | 📋 Planned | Sapphic Romance & Cinema (10 releases) |
| **Shyla Jennings** | \`shylajennings/\` | \`:3026\` | \`shylajennings.localhost\`<br>\`/performers/shylajennings/\` | 📋 Planned | Reality Loft & Romance Icon (12 releases) |
| **Kayden Kross** | \`kaydenkross/\` | \`:3027\` | \`kaydenkross.localhost\`<br>\`/performers/kaydenkross/\` | 📋 Planned | Editorial Noir & Glamour (12 releases) |
| **Natalia Starr** | \`nataliastarr/\` | \`:3028\` | \`nataliastarr.localhost\`<br>\`/performers/nataliastarr/\` | 📋 Planned | Pop Glamour & Reality Loft (12 releases) |
| **Jada Stevens** | \`jadastevens/\` | \`:3029\` | \`jadastevens.localhost\`<br>\`/performers/jadastevens/\` | 📋 Planned | InTheCrack Titan (12 releases) |

## 🚀 Lifecycle Scripts

- \`start_all.bat\`: Concurrently starts all active single-performer daemons.
- \`stop_all.bat\`: Cleanly terminates all processes on ports 3020–3029.
- \`restart_all.bat\`: Clean stop and re-launch.
- \`scripts/harvest_performer.js\`: Cross-studio data harvesting pipeline.
- \`scripts/scaffold_performer_portal.js\`: 1-click generator for new performer portals.
`);

// 4. Batch files
writeFile('start_all.bat', `@echo off
title Single-Performer Studio Vaults - Master Spawner
cd /d "%~dp0"
echo ======================================================
echo    SINGLE-PERFORMER VAULTS - Starting All Portals
echo ======================================================
echo.
node scripts\\start_all.js
pause
`);

writeFile('stop_all.bat', `@echo off
title Single-Performer Studio Vaults - Stopper
cd /d "%~dp0"
echo ======================================================
echo    SINGLE-PERFORMER VAULTS - Stopping All Portals
echo ======================================================
echo.
node scripts\\stop_all.js
pause
`);

writeFile('restart_all.bat', `@echo off
title Single-Performer Studio Vaults - Restart
cd /d "%~dp0"
call stop_all.bat
timeout /t 1 /nobreak >nul
call start_all.bat
`);

// 5. scripts/stop_all.js
writeFile('scripts/stop_all.js', `/**
 * Terminate all processes running on single-performer ports (3020-3029)
 */

const { execSync } = require('node:child_process');

const PORT_START = 3020;
const PORT_END = 3029;

console.log('[Stop All] Inspecting ports ' + PORT_START + ' to ' + PORT_END + '...');
const killedPids = new Set();

for (let port = PORT_START; port <= PORT_END; port++) {
  try {
    const stdout = execSync('netstat -ano | findstr :' + port, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
    const lines = stdout.split('\\n').filter(Boolean);
    for (const line of lines) {
      if (line.includes('LISTENING')) {
        const parts = line.trim().split(/\\s+/);
        const pid = parts[parts.length - 1];
        if (pid && !killedPids.has(pid) && parseInt(pid, 10) > 0) {
          try {
            execSync('taskkill /F /PID ' + pid, { stdio: 'ignore' });
            killedPids.add(pid);
            console.log('  - Killed process PID ' + pid + ' (Port ' + port + ')');
          } catch (e) {}
        }
      }
    }
  } catch (e) {}
}

if (killedPids.size === 0) {
  console.log('[Stop All] All single-performer ports are already clean.');
} else {
  console.log('[Stop All] Terminated ' + killedPids.size + ' active process(es).');
}
`);

// 6. scripts/start_all.js
writeFile('scripts/start_all.js', `/**
 * Discover and spawn all active performer subdirectories
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const entries = fs.readdirSync(ROOT, { withFileTypes: true });

const portals = [];

for (const entry of entries) {
  if (entry.isDirectory() && entry.name !== 'node_modules' && entry.name !== 'scripts') {
    const serverPath = path.join(ROOT, entry.name, 'server', 'app.js');
    if (fs.existsSync(serverPath)) {
      portals.push({
        name: entry.name,
        dir: path.join(ROOT, entry.name),
        server: serverPath
      });
    }
  }
}

if (portals.length === 0) {
  console.log('[Start All] No active performer vaults found yet.');
  console.log('Use: node scripts/scaffold_performer_portal.js --slug <slug> --name <name>');
  process.exit(0);
}

console.log('=== STARTING ' + portals.length + ' SINGLE-PERFORMER VAULT(S) ===\\n');

const running = [];

for (const p of portals) {
  console.log('Launching [' + p.name + ']...');
  const child = spawn(process.execPath, [p.server], {
    cwd: p.dir,
    stdio: 'inherit'
  });
  running.push({ name: p.name, child });
}

process.on('SIGINT', () => {
  console.log('\\n[Start All] Shutting down all portals...');
  for (const r of running) {
    try { r.child.kill(); } catch (e) {}
  }
  process.exit(0);
});
`);

console.log('\\nSinglePerformers root scaffolding complete!');
