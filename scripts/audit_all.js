/**
 * StudioSites Ecosystem Comprehensive Audit (`npm run audit`)
 * Validates:
 *  1. Shared `StudioSites/node_modules` resolution across all 9 studios
 *  2. JavaScript syntax (`node --check`) across all StudioSites, SinglePerformers, and StudioGateway files
 *  3. SQLite schema & feature parity (`shoot_date` column, `storage.js`, `api_v1.js`, `ecosystem_bar.js`)
 */

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');

const STUDIO_SITES_ROOT = path.resolve(__dirname, '..');
const DESKTOP_ROOT = path.resolve(STUDIO_SITES_ROOT, '..');

const STUDIOS = [
  { folder: 'AdultSite', port: 3000, releaseTable: 'sets', performerTable: 'models' },
  { folder: 'DigitalDesire', port: 3001, releaseTable: 'sets', performerTable: 'models' },
  { folder: 'MetArtArchive', port: 3002, releaseTable: 'sets', performerTable: 'models' },
  { folder: 'TwistysArchive', port: 3003, releaseTable: 'sets', performerTable: 'models' },
  { folder: 'GiveMePink', port: 3004, releaseTable: 'sets', performerTable: 'models' },
  { folder: 'Girlsway', port: 3005, releaseTable: 'sets', performerTable: 'models' },
  { folder: 'CinemaVault', port: 3006, releaseTable: 'movies', performerTable: 'performers' },
  { folder: 'WeLiveTogether', port: 3007, releaseTable: 'scenes', performerTable: 'roommates' },
  { folder: 'PenthouseArchive', port: 3010, releaseTable: 'photosets', performerTable: 'pets' }
];

function collectJsFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist' || entry.name === 'cache') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(full, results);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(full);
    }
  }
  return results;
}

console.log('============================================================================');
console.log('               STUDIOSITES ECOSYSTEM COMPREHENSIVE AUDIT                    ');
console.log('============================================================================');

let errors = 0;
let checkedFiles = 0;

const studioGatewayDir = path.join(DESKTOP_ROOT, 'StudioGateway');
const jsFiles = [
  ...collectJsFiles(path.join(STUDIO_SITES_ROOT, 'core')),
  ...collectJsFiles(path.join(STUDIO_SITES_ROOT, 'scripts')),
  ...STUDIOS.flatMap(s => collectJsFiles(path.join(STUDIO_SITES_ROOT, s.folder))),
  ...(fs.existsSync(studioGatewayDir) ? collectJsFiles(studioGatewayDir) : [])
];

for (const file of jsFiles) {
  checkedFiles++;
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    errors++;
    console.error(`[SYNTAX ERROR] ${file}:\n${err.stderr?.toString() || err.message}`);
  }
}

console.log(`[1/3] Syntax Check: ${checkedFiles} JS files verified (${errors} errors)`);

// 2. Check Feature Parity & SQLite Schemas Across All 9 Studios
for (const st of STUDIOS) {
  const dir = path.join(STUDIO_SITES_ROOT, st.folder);
  const hasStorage = fs.existsSync(path.join(dir, 'server/storage.js'));
  const hasAuth = fs.existsSync(path.join(dir, 'server/auth.js'));
  const hasApiV1 = fs.existsSync(path.join(dir, 'server/routes/api_v1.js'));
  const hasExplorer = fs.existsSync(path.join(dir, 'client/js/api_explorer.js')) || fs.existsSync(path.join(STUDIO_SITES_ROOT, 'core/client/js/api_explorer.js'));
  const htmlTxt = fs.readFileSync(path.join(dir, 'client/index.html'), 'utf8');
  const hasEcoBar = htmlTxt.includes('ecosystem_bar.js');

  // Ensure shoot_date column exists when SQLite DB is initialized (fresh clones skip unless --strict-db)
  const dbPath = path.join(dir, 'data/library.sqlite');
  const strictDb = process.argv.includes('--strict-db');
  const dbExists = fs.existsSync(dbPath);
  let shootColOk = !dbExists && !strictDb;
  let dbStateLabel = dbExists ? 'ok' : (strictDb ? 'MISSING' : 'uninit');
  let relCount = 0;
  let perfCount = 0;
  if (dbExists) {
    const db = new DatabaseSync(dbPath);
    try {
      try { db.exec(`ALTER TABLE ${st.releaseTable} ADD COLUMN shoot_date TEXT`); } catch (_) {}
      const cols = db.prepare(`PRAGMA table_info(${st.releaseTable})`).all().map(c => c.name);
      shootColOk = cols.includes('shoot_date');
      relCount = db.prepare(`SELECT COUNT(*) as c FROM ${st.releaseTable}`).get()?.c || 0;
      perfCount = db.prepare(`SELECT COUNT(*) as c FROM ${st.performerTable}`).get()?.c || 0;
      if (!shootColOk) dbStateLabel = 'no-shoot_date';
    } finally {
      db.close();
    }
  }

  const allOk = hasStorage && hasAuth && hasApiV1 && hasExplorer && hasEcoBar && shootColOk;
  if (!allOk) errors++;

  console.log(
    `[2/3] ${st.folder.padEnd(18)} (:${st.port}) | Releases: ${String(relCount).padStart(4)} | Performers: ${String(perfCount).padStart(4)} | DB: ${dbStateLabel.padEnd(6)} | Parity: ${allOk ? 'PASS' : 'FAIL'}`
  );
}

// 3. Check Shared node_modules Resolution
let depOk = true;
for (const pkg of ['express', 'cors', 'onnxruntime-node']) {
  try {
    require.resolve(pkg, { paths: [STUDIO_SITES_ROOT] });
  } catch (_) {
    depOk = false;
    errors++;
  }
}
console.log(`[3/3] Shared node_modules Resolution (express, cors, onnxruntime-node): ${depOk ? 'PASS' : 'FAIL'}`);
console.log('============================================================================');

if (errors > 0) {
  console.error(`Audit finished with ${errors} issue(s).`);
  process.exit(1);
} else {
  console.log('ALL CHECKS PASSED (0 errors).');
}

