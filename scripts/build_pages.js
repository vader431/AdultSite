/**
 * StudioSites GitLab Pages Static Site Generator
 * Builds public/ from pages-src/, package.json, studio-manifests.json, CHANGELOG.md, and silhouette.js
 */

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'pages-src');
const outDir = path.join(root, 'public');

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version || '1.1.0';
const manifestsRaw = fs.readFileSync(path.join(root, 'desktop-apps', 'studio-manifests.json'), 'utf8');
const changelogPath = path.join(root, 'CHANGELOG.md');
const changelogText = fs.existsSync(changelogPath)
  ? fs.readFileSync(changelogPath, 'utf8')
  : 'No changelog available.';

if (fs.existsSync(outDir)) {
  fs.rmSync(outDir, { recursive: true, force: true });
}
fs.mkdirSync(path.join(outDir, 'css'), { recursive: true });
fs.mkdirSync(path.join(outDir, 'js'), { recursive: true });
fs.mkdirSync(path.join(outDir, 'data'), { recursive: true });
fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });

// 1. Copy CSS, JS, manifests, icon, and silhouette.js
fs.copyFileSync(path.join(srcDir, 'pages.css'), path.join(outDir, 'css', 'pages.css'));
fs.copyFileSync(path.join(srcDir, 'pages.js'), path.join(outDir, 'js', 'pages.js'));
fs.writeFileSync(path.join(outDir, 'data', 'manifests.json'), manifestsRaw, 'utf8');

const iconSrc = path.join(root, 'desktop', 'assets', 'icon.png');
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, path.join(outDir, 'assets', 'icon.png'));
}

const silhouetteSrc = path.join(root, 'AdultSite', 'client', 'js', 'silhouette.js');
if (fs.existsSync(silhouetteSrc)) {
  fs.copyFileSync(silhouetteSrc, path.join(outDir, 'js', 'silhouette.js'));
}

// 2. Render index.html with injected version & changelog
const escapeHtml = (s) => s
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

let html = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8');
html = html.replace(/\{\{VERSION\}\}/g, version);
html = html.replace('{{CHANGELOG_TEXT}}', escapeHtml(changelogText));
fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');

console.log(`✓ GitLab Pages site built cleanly into public/ (v${version})`);
