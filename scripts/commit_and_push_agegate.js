const cp = require('child_process');
const path = require('path');
const fs = require('fs');

const repos = [
  'AdultSite',
  'TwistysArchive',
  'DigitalDesire',
  'GiveMePink',
  'MetArtArchive',
  'Girlsway',
  'CinemaVault',
  'WeLiveTogether',
  'PenthouseArchive',
  'StudioGateway'
];

const basePath = 'C:\\Users\\User\\Desktop';
const commitMsg = 'feat(agegate): adapt universal 18+ adult age-verification gate modal to site themes and brand identities';

console.log('=== COMMITTING AND PUSHING ACROSS ALL SITES ===\n');

for (const repo of repos) {
  const repoDir = path.join(basePath, repo);
  if (!fs.existsSync(repoDir)) {
    console.log(`[SKIP] ${repo} does not exist`);
    continue;
  }

  console.log(`>>> [${repo}]`);
  try {
    const status = cp.execSync('git status --short', { cwd: repoDir, encoding: 'utf8' }).trim();
    const branch = cp.execSync('git branch --show-current', { cwd: repoDir, encoding: 'utf8' }).trim() || 'main';

    if (status) {
      console.log(`Staging and committing in ${repo} (${branch})...`);
      cp.execSync('git add -A', { cwd: repoDir, encoding: 'utf8' });
      const cOut = cp.execSync(`git commit -m "${commitMsg}"`, { cwd: repoDir, encoding: 'utf8' });
      console.log(`Committed: ${cOut.trim().split('\n')[0]}`);
    } else {
      console.log(`Working tree clean in ${repo}`);
    }

    console.log(`Pushing to origin ${branch}...`);
    const pOut = cp.execSync(`git push origin ${branch}`, { cwd: repoDir, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
    console.log(`Push result: ${pOut.trim() || 'Up to date'}\n`);
  } catch (err) {
    const stderr = err.stderr ? err.stderr.toString() : '';
    const stdout = err.stdout ? err.stdout.toString() : '';
    console.error(`[${repo}] Error: ${stderr || stdout || err.message}\n`);
  }
}
