/**
 * StudioSites Master Git Sync CLI (`npm run sync`)
 * Fetches, inspects status, and optionally commits & pushes across the unified StudioSites
 * monorepo, SinglePerformers, StudioGateway, and StudioPortalDesktop.
 *
 * Usage:
 *   node scripts/git_sync_all.js                  (Fetch all remotes + report status table)
 *   node scripts/git_sync_all.js --commit "msg"   (Stage & commit dirty repos)
 *   node scripts/git_sync_all.js --push           (Push ahead commits to origin)
 */

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const STUDIO_SITES_ROOT = path.resolve(__dirname, '..');
const DESKTOP_ROOT = path.resolve(STUDIO_SITES_ROOT, '..');

const REPOS = [
  { name: 'StudioSites (9 Studios)', dir: STUDIO_SITES_ROOT },
  { name: 'SinglePerformers', dir: path.join(DESKTOP_ROOT, 'SinglePerformers') },
  { name: 'StudioGateway', dir: path.join(DESKTOP_ROOT, 'StudioGateway') },
  { name: 'StudioPortalDesktop', dir: path.join(DESKTOP_ROOT, 'StudioPortalDesktop') }
];

const args = process.argv.slice(2);
const commitIdx = args.indexOf('--commit');
const commitMsg = commitIdx >= 0 ? (args[commitIdx + 1] || 'chore: ecosystem sync') : null;
const doPush = args.includes('--push');
const noFetch = args.includes('--no-fetch');

function runGit(cwd, cmd) {
  try {
    return execSync(`git ${cmd}`, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 45000 }).trim();
  } catch (err) {
    return null;
  }
}

console.log('============================================================================');
console.log('                 STUDIOSITES ECOSYSTEM GIT SYNC & STATUS                    ');
console.log('============================================================================');

for (const repo of REPOS) {
  if (!fs.existsSync(path.join(repo.dir, '.git'))) {
    console.log(`[SKIP] ${repo.name.padEnd(24)} -> No .git repository at ${repo.dir}`);
    continue;
  }

  if (!noFetch) {
    runGit(repo.dir, 'fetch origin --prune');
  }

  const branch = runGit(repo.dir, 'rev-parse --abbrev-ref HEAD') || 'main';
  let statusLines = (runGit(repo.dir, 'status --porcelain') || '').split(/\r?\n/).filter(Boolean);

  if (commitMsg && statusLines.length > 0) {
    runGit(repo.dir, 'add -A');
    runGit(repo.dir, `commit -m "${commitMsg.replace(/"/g, '\\"')}"`);
    statusLines = (runGit(repo.dir, 'status --porcelain') || '').split(/\r?\n/).filter(Boolean);
  }

  if (doPush) {
    runGit(repo.dir, `push origin ${branch}`);
  }

  const shortSha = runGit(repo.dir, 'rev-parse --short HEAD') || '-------';
  const dirtyBadge = statusLines.length === 0 ? 'CLEAN' : `${statusLines.length} modified`;
  const originUrl = runGit(repo.dir, 'remote get-url origin') || 'local-only';

  console.log(
    `[REPO] ${repo.name.padEnd(24)} | ${branch.padEnd(6)} @ ${shortSha} | ${dirtyBadge.padEnd(14)} | ${originUrl}`
  );
}

console.log('============================================================================');
