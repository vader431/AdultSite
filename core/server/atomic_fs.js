/**
 * Shared Core — Atomic filesystem write helpers with temp-file + fsync + rename and optional .bak rotation.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function writeFileAtomic(filePath, content, options = {}) {
  const { encoding = 'utf8', backup = false, mode } = options;
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const suffix = `${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}`;
  const tempPath = `${filePath}.${suffix}.tmp`;

  try {
    const fd = fs.openSync(tempPath, 'w', mode);
    try {
      if (Buffer.isBuffer(content)) {
        fs.writeSync(fd, content);
      } else {
        fs.writeSync(fd, content, 0, encoding);
      }
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }

    if (backup && fs.existsSync(filePath)) {
      try {
        fs.copyFileSync(filePath, `${filePath}.bak`);
      } catch (_) {}
    }

    fs.renameSync(tempPath, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch (_) {}
    throw err;
  }
}

module.exports = {
  writeFileAtomic
};
