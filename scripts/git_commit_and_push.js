const cp = require('child_process');
const path = require('path');
const fs = require('fs');

const repos = [
  {
    name: 'AdultSite',
    msg: 'feat(ui): resolve banner overlap, excise radar chart, standardize silhouette visualizer, and update roadmaps'
  },
  {
    name: 'TwistysArchive',
    msg: 'feat(silhouette): deploy unified silhouette visualizer and mount in model detail'
  },
  {
    name: 'DigitalDesire',
    msg: 'feat(silhouette): deploy unified silhouette visualizer and mount in model profile'
  },
  {
    name: 'GiveMePink',
    msg: 'feat: deploy unified silhouette visualizer and sync server schema scanner'
  },
  {
    name: 'MetArtArchive',
    msg: 'feat(silhouette): link unified silhouette spline visualizer engine and styles'
  },
  {
    name: 'Girlsway',
    msg: 'feat(silhouette): link unified silhouette spline visualizer engine and styles'
  },
  {
    name: 'CinemaVault',
    msg: 'feat(silhouette): link unified silhouette spline visualizer engine and styles'
  },
  {
    name: 'WeLiveTogether',
    msg: 'feat(silhouette): link unified silhouette spline visualizer engine and styles'
  },
  {
    name: 'PenthouseArchive',
    msg: 'feat(silhouette): link unified silhouette spline visualizer engine and styles'
  },
  {
    name: 'StudioGateway',
    msg: 'chore: sync repo'
  },
  {
    name: 'StudioPortalDesktop',
    msg: 'chore: sync repo'
  }
];

const basePath = 'C:\\Users\\User\\Desktop';

console.log('=== STEP 1: COMMITTING CHANGES ===');
for (const r of repos) {
  const repoDir = path.join(basePath, r.name);
  if (!fs.existsSync(repoDir)) continue;
  try {
    const status = cp.execSync('git status --short', { cwd: repoDir, encoding: 'utf8' }).trim();
    if (!status) {
      console.log(`[${r.name}] Working tree clean, nothing to commit.`);
      continue;
    }
    cp.execSync('git add -A', { cwd: repoDir, encoding: 'utf8' });
    const out = cp.execSync(`git commit -m "${r.msg}"`, { cwd: repoDir, encoding: 'utf8' });
    console.log(`[${r.name}] Committed:\n${out.trim()}`);
  } catch (err) {
    console.error(`[${r.name}] Commit error:`, err.stdout ? err.stdout.toString() : err.message);
  }
}
