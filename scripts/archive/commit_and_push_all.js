const cp = require('child_process');
const path = require('path');
const fs = require('fs');

const repos = [
  'AdultSite',
  'CinemaVault',
  'DigitalDesire',
  'Girlsway',
  'GiveMePink',
  'MetArtArchive',
  'PenthouseArchive',
  'TwistysArchive',
  'WeLiveTogether',
  'StudioGateway',
  'StudioPortalDesktop',
  'SinglePerformers'
];

const basePath = 'C:\\Users\\User\\Desktop';
const commitMsg = 'docs(roadmap): add 18+ adult age-verification gate modal with persistent expiration storage';

console.log('=== COMMITTING AND PUSHING ALL REPOSITORIES ===\n');

const results = [];

for (const name of repos) {
  const repoDir = path.join(basePath, name);
  if (!fs.existsSync(repoDir)) {
    console.warn(`[${name}] Directory not found!`);
    results.push({ name, status: 'DIR_NOT_FOUND' });
    continue;
  }

  console.log(`\n----------------------------------------`);
  console.log(`Processing: ${name}`);
  console.log(`----------------------------------------`);

  try {
    const gitStatus = cp.execSync('git status --short', { cwd: repoDir, encoding: 'utf8' }).trim();
    if (!gitStatus) {
      console.log(`[${name}] Clean working tree. Checking for unpushed commits...`);
    } else {
      console.log(`[${name}] Staging changes:\n${gitStatus}`);
      cp.execSync('git add -A', { cwd: repoDir, encoding: 'utf8' });
      const commitOut = cp.execSync(`git commit -m "${commitMsg}"`, { cwd: repoDir, encoding: 'utf8' });
      console.log(`[${name}] Committed successfully:\n${commitOut.trim()}`);
    }

    console.log(`[${name}] Pushing to origin main...`);
    const pushOut = cp.execSync('git push origin main', { cwd: repoDir, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
    console.log(`[${name}] Pushed successfully:\n${pushOut.trim() || 'Up-to-date / Pushed'}`);
    results.push({ name, status: 'SUCCESS' });
  } catch (err) {
    const errText = (err.stderr ? err.stderr.toString() : '') + (err.stdout ? err.stdout.toString() : '') + err.message;
    console.error(`[${name}] Error:`, errText.trim());
    results.push({ name, status: 'ERROR', error: errText.trim() });
  }
}

console.log('\n================ SUMMARY ================');
for (const r of results) {
  console.log(`${r.name.padEnd(22)}: ${r.status}`);
}
