/**
 * StudioSites Ecosystem Doctor (`npm run doctor`)
 * Checks runtime prerequisites, native tools, SQLite access, env vars, and optional live healthz.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const STUDIOS = [
  'AdultSite', 'DigitalDesire', 'MetArtArchive', 'TwistysArchive',
  'GiveMePink', 'Girlsway', 'CinemaVault', 'WeLiveTogether', 'PenthouseArchive'
];

let warnings = 0;
let failures = 0;

function check(label, ok, detail, isWarn = false) {
  const icon = ok ? 'PASS' : (isWarn ? 'WARN' : 'FAIL');
  if (!ok && isWarn) warnings++;
  if (!ok && !isWarn) failures++;
  console.log(`[${icon}] ${label}${detail ? ' — ' + detail : ''}`);
}

const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
check('Node.js >= 22', nodeMajor >= 22, `v${process.versions.node}`);

for (const bin of ['ffmpeg', 'ffprobe']) {
  try {
    const out = execFileSync(bin, ['-version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n')[0];
    check(`Binary: ${bin}`, true, out.slice(0, 48));
  } catch (_) {
    check(`Binary: ${bin}`, false, 'not found in PATH', true);
  }
}

for (const pkg of ['express', 'cors', 'onnxruntime-node']) {
  try {
    require.resolve(pkg, { paths: [ROOT] });
    check(`Package: ${pkg}`, true);
  } catch (_) {
    check(`Package: ${pkg}`, false, 'missing from node_modules');
  }
}

for (const s of STUDIOS) {
  const dbPath = path.join(ROOT, s, 'data', 'library.sqlite');
  if (!fs.existsSync(dbPath)) {
    check(`DB: ${s}`, true, 'not initialized yet (ok on fresh clone)');
    continue;
  }
  try {
    const db = new DatabaseSync(dbPath, { readOnly: true });
    const row = db.prepare('PRAGMA quick_check').get();
    db.close();
    const ok = row && row.quick_check === 'ok';
    check(`DB: ${s}`, ok, ok ? 'quick_check ok' : JSON.stringify(row));
  } catch (err) {
    check(`DB: ${s}`, false, err.message);
  }
}

check('Lockfile: package-lock.json', fs.existsSync(path.join(ROOT, 'package-lock.json')), 'recommended for npm ci', true);
check('Env: ADMIN_PASSCODE set', Boolean((process.env.ADMIN_PASSCODE || '').trim()), 'recommended for shared/LAN deployments', true);
check('Env: LICENSE_VALIDATION_SALT set', Boolean((process.env.LICENSE_VALIDATION_SALT || '').trim()), 'required only for enforced desktop licensing', true);

(async () => {
  try {
    const res = await fetch('http://127.0.0.1:3000/healthz', { signal: AbortSignal.timeout(1500) });
    check('Live /healthz (:3000)', res.ok, `HTTP ${res.status}`, true);
  } catch (_) {
    check('Live /healthz (:3000)', false, 'server not currently listening', true);
  }

  console.log(`\nDoctor summary: ${failures} failure(s), ${warnings} warning(s).`);
  process.exit(failures > 0 ? 1 : 0);
})();
