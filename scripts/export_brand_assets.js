/**
 * Export crisp platform icon, favicon, PWA, and banner PNG/ICO assets
 * matching docs/assets/icon.svg and docs/assets/banner.svg using ImageMagick.
 * Uses execFileSync argument arrays (no shell interpolation) and works offline
 * even when ImageMagick lacks an external rsvg-convert delegate.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createLogger } = require('./logger');

const log = createLogger('Hub');
const ROOT = path.resolve(__dirname, '..');
const DOCS_ASSETS = path.join(ROOT, 'docs', 'assets');
const CLIENT_ASSETS = path.join(ROOT, 'AdultSite', 'client', 'assets');

fs.mkdirSync(DOCS_ASSETS, { recursive: true });
fs.mkdirSync(CLIENT_ASSETS, { recursive: true });

function renderIconPng(destPng, size = 512) {
  execFileSync('convert', [
    '-size', '512x512', 'xc:none',
    // Outer rounded badge
    '-fill', '#0F1419',
    '-stroke', '#3B82F6',
    '-strokewidth', '16',
    '-draw', 'roundrectangle 16,16 496,496 104,104',
    // Inner vault frame
    '-fill', '#181F26',
    '-stroke', '#60A5FA',
    '-strokewidth', '20',
    '-draw', 'roundrectangle 96,108 416,404 40,40',
    // Status dot
    '-fill', '#3B82F6',
    '-stroke', 'none',
    '-draw', 'circle 152,164 170,164',
    // Play triangle
    '-fill', '#E6EDF3',
    '-stroke', 'none',
    '-draw', 'polygon 216,188 340,256 216,324',
    '-resize', `${size}x${size}!`,
    destPng
  ], { stdio: 'inherit' });
}

function pickFont(candidates) {
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const FONT_BOLD = pickFont([
  '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/System/Library/Fonts/Helvetica.ttc'
]);

const FONT_REGULAR = pickFont([
  '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  '/System/Library/Fonts/Helvetica.ttc'
]);

function renderBannerPng(destPng, width = 1280, height = 640) {
  const args = [
    '-size', '1280x640', 'xc:#0F1419',
    // Outer accent frame
    '-fill', '#141B23',
    '-stroke', '#3B82F6',
    '-strokewidth', '3',
    '-draw', 'roundrectangle 44,44 1236,596 28,28',
    // Centered icon mark (144x144 at x=568,y=118)
    '-fill', '#181F26',
    '-stroke', '#3B82F6',
    '-strokewidth', '6',
    '-draw', 'roundrectangle 568,118 712,262 30,30',
    '-fill', '#0F1419',
    '-stroke', '#60A5FA',
    '-strokewidth', '6',
    '-draw', 'roundrectangle 594,148 686,232 12,12',
    '-fill', '#3B82F6',
    '-stroke', 'none',
    '-draw', 'circle 610,164 615,164',
    '-fill', '#E6EDF3',
    '-draw', 'polygon 630,171 664,190 630,209',
    // Eyebrow & title typography
    '-gravity', 'North',
    ...(FONT_BOLD ? ['-font', FONT_BOLD] : []),
    '-fill', '#60A5FA',
    '-stroke', 'none',
    '-pointsize', '24',
    '-annotate', '+0+296', 'CPT.JACK ECOSYSTEM',
    '-fill', '#E6EDF3',
    '-pointsize', '68',
    '-annotate', '+0+340', 'StudioSites Hub',
    ...(FONT_REGULAR ? ['-font', FONT_REGULAR] : []),
    '-fill', '#94A3B8',
    '-pointsize', '26',
    '-annotate', '+0+434', 'Local-First Multi-Studio Archive & Streaming Vaults',
    // Status pills (canvas center 640,320; pill band y=504..544 center=524 => dy=+204)
    '-gravity', 'NorthWest',
    '-fill', '#181F26',
    '-stroke', '#22C55E',
    '-strokewidth', '2',
    '-draw', 'roundrectangle 410,504 546,544 20,20',
    '-fill', '#22C55E',
    '-stroke', 'none',
    '-draw', 'circle 430,524 435,524',
    '-fill', '#181F26',
    '-stroke', '#3B82F6',
    '-strokewidth', '2',
    '-draw', 'roundrectangle 572,504 708,544 20,20',
    '-fill', '#181F26',
    '-stroke', '#F59E0B',
    '-strokewidth', '2',
    '-draw', 'roundrectangle 734,504 870,544 20,20',
    '-gravity', 'Center',
    ...(FONT_BOLD ? ['-font', FONT_BOLD] : []),
    '-fill', '#E6EDF3',
    '-stroke', 'none',
    '-pointsize', '16',
    '-annotate', '-154+204', '9 Vaults',
    '-annotate', '+0+204', 'Node 22',
    '-annotate', '+162+204', 'Offline First',
    '-resize', `${width}x${height}!`,
    destPng
  ];
  execFileSync('convert', args, { stdio: 'inherit' });
}

const iconMasterPng = path.join(DOCS_ASSETS, 'icon.png');
renderIconPng(iconMasterPng, 512);
renderBannerPng(path.join(DOCS_ASSETS, 'banner.png'), 1280, 640);
renderBannerPng(path.join(DOCS_ASSETS, 'og-card.png'), 1200, 630);

fs.copyFileSync(path.join(DOCS_ASSETS, 'icon.svg'), path.join(CLIENT_ASSETS, 'favicon.svg'));
renderIconPng(path.join(CLIENT_ASSETS, 'apple-touch-icon.png'), 180);
renderIconPng(path.join(CLIENT_ASSETS, 'icon-192.png'), 192);
fs.copyFileSync(iconMasterPng, path.join(CLIENT_ASSETS, 'icon-512.png'));
fs.copyFileSync(path.join(DOCS_ASSETS, 'og-card.png'), path.join(CLIENT_ASSETS, 'og-card.png'));

execFileSync('convert', [
  iconMasterPng,
  '-define', 'icon:auto-resize=16,32,48',
  path.join(CLIENT_ASSETS, 'favicon.ico')
], { stdio: 'inherit' });

log.ok('Exported icon.png (512x512), banner.png (1280x640), og-card.png (1200x630), favicon.ico, favicon.svg, and PWA icons.');
