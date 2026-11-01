/**
 * Update DigitalDesire Model Thumbnails & Avatar Boxes to 2:3 Aspect Ratio
 */
const fs = require('node:fs');
const path = require('node:path');

const DD_DIR = 'C:\\Users\\User\\Desktop\\DigitalDesire';

// 1. Update client/css/styles.css
const cssPath = path.join(DD_DIR, 'client', 'css', 'styles.css');
if (fs.existsSync(cssPath)) {
  let css = fs.readFileSync(cssPath, 'utf8');
  if (css.includes('.model-avatar-box, .muse-avatar-box {')) {
    css = css.replace(
      /\.model-avatar-box,\s*\.muse-avatar-box\s*\{[\s\S]*?aspect-ratio:\s*1\s*\/\s*1;/m,
      (match) => match.replace('aspect-ratio: 1 / 1;', 'aspect-ratio: 2 / 3;')
    );
    // Also check standalone .model-avatar-box if any
    css = css.replace(/aspect-ratio:\s*1\s*\/\s*1;/g, (match, offset) => {
      // check if inside model-avatar-box
      const snippet = css.substring(Math.max(0, offset - 100), offset);
      if (snippet.includes('model-avatar') || snippet.includes('muse-avatar')) {
        return 'aspect-ratio: 2 / 3;';
      }
      return match;
    });
    fs.writeFileSync(cssPath, css, 'utf8');
    console.log('[DigitalDesire] Updated client/css/styles.css -> aspect-ratio: 2 / 3');
  }
}

// 2. Update server/scanner.js
const scannerPath = path.join(DD_DIR, 'server', 'scanner.js');
if (fs.existsSync(scannerPath)) {
  let sc = fs.readFileSync(scannerPath, 'utf8');
  sc = sc.replace(
    /function generateModelAvatarThumbnail\(imagePath,\s*outputPath,\s*size\s*=\s*400\)\s*\{[\s\S]*?scale=\$\{size\}:\$\{size\}:force_original_aspect_ratio=increase,crop=\$\{size\}:\$\{size\}/m,
    `function generateModelAvatarThumbnail(imagePath, outputPath, width = 400, height = 600) {
  try {
    if (fs.existsSync(outputPath)) return true;
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const res = spawnSync('ffmpeg', [
      '-y',
      '-i', imagePath,
      '-vf', \`scale=\${width}:\${height}:force_original_aspect_ratio=increase,crop=\${width}:\${height}\``
  );
  fs.writeFileSync(scannerPath, sc, 'utf8');
  console.log('[DigitalDesire] Updated server/scanner.js -> 400x600 (2:3)');
}

// 3. Update server/app.js
const appPath = path.join(DD_DIR, 'server', 'app.js');
if (fs.existsSync(appPath)) {
  let app = fs.readFileSync(appPath, 'utf8');
  // SVG demo placeholder sizing
  app = app.replace(
    /const width = isAvatar \? 500 : isBanner \? 1800 : isPhoto \? 1200 : 900;\s*const height = isAvatar \? 500 : isBanner \? 600 : isPhoto \? 800 : 1200;/,
    `const width = isAvatar ? 500 : isBanner ? 1800 : isPhoto ? 1200 : 900;\n  const height = isAvatar ? 750 : isBanner ? 600 : isPhoto ? 800 : 1200;`
  );
  // on-demand avatar call
  app = app.replace(
    /generateModelAvatarThumbnail\(path\.join\(folderPath,\s*firstPhoto\),\s*thumbPath,\s*400\)/,
    `generateModelAvatarThumbnail(path.join(folderPath, firstPhoto), thumbPath, 400, 600)`
  );
  fs.writeFileSync(appPath, app, 'utf8');
  console.log('[DigitalDesire] Updated server/app.js -> 2:3 avatar generator');
}

console.log('[DigitalDesire] All 2:3 aspect ratio updates applied successfully.');
