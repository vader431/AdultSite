const fs = require('node:fs');
const path = 'C:\\Users\\User\\Desktop\\DigitalDesire\\server\\scanner.js';
let sc = fs.readFileSync(path, 'utf8');

const startIdx = sc.indexOf('function generateModelAvatarThumbnail(');
const endIdx = sc.indexOf('function generatePhotoThumbnail(');

if (startIdx !== -1 && endIdx !== -1) {
  const newFn = `function generateModelAvatarThumbnail(imagePath, outputPath, width = 400, height = 600) {
  try {
    if (fs.existsSync(outputPath)) return true;
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const vf = 'scale=' + width + ':' + height + ':force_original_aspect_ratio=increase,crop=' + width + ':' + height;
    const res = spawnSync('ffmpeg', [
      '-y',
      '-i', imagePath,
      '-vf', vf,
      '-c:v', 'libwebp',
      '-q:v', '85',
      outputPath
    ], { stdio: 'ignore', timeout: 30000 });
    return res.status === 0;
  } catch (err) {
    console.error('Error generating model avatar thumbnail:', err.message);
    return false;
  }
}

`;
  sc = sc.slice(0, startIdx) + newFn + sc.slice(endIdx);
  fs.writeFileSync(path, sc, 'utf8');
  console.log('[Fix] Cleanly replaced generateModelAvatarThumbnail');
} else {
  console.error('[Fix] Could not find function boundaries');
}
