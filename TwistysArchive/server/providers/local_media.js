/**
 * Local Media Metadata Inspector
 * Extracts shoot timestamps from JPEG EXIF headers, MP4 video container tags,
 * and filesystem timestamps with zero network requests (100% offline).
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

/**
 * Fast zero-dependency JPEG EXIF DateTimeOriginal extractor
 * Reads the first 64KB APP1 marker to locate EXIF date tags.
 */
function extractJpegExifDate(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(65536);
    const bytesRead = fs.readSync(fd, buffer, 0, buffer.length, 0);
    fs.closeSync(fd);

    if (bytesRead < 4 || buffer[0] !== 0xFF || buffer[1] !== 0xD8) return null;

    let offset = 2;
    while (offset < bytesRead - 4) {
      if (buffer[offset] !== 0xFF) break;
      const marker = buffer[offset + 1];
      const length = buffer.readUInt16BE(offset + 2);

      // APP1 Marker (0xE1) contains EXIF metadata
      if (marker === 0xE1) {
        const exifSlice = buffer.subarray(offset, Math.min(bytesRead, offset + length + 2));
        const str = exifSlice.toString('latin1');
        // Match EXIF date pattern "YYYY:MM:DD HH:MM:SS"
        const dateMatch = str.match(/\b(19\d\d|20\d\d):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})\b/);
        if (dateMatch) {
          const year = dateMatch[1];
          const month = dateMatch[2];
          const day = dateMatch[3];
          if (parseInt(month, 10) >= 1 && parseInt(month, 10) <= 12 && parseInt(day, 10) >= 1 && parseInt(day, 10) <= 31) {
            return `${year}-${month}-${day}`;
          }
        }
      }
      offset += 2 + length;
    }
  } catch (err) {
    // Non-fatal if read fails
  }
  return null;
}

/**
 * Extract video container creation timestamp using ffprobe
 */
function extractVideoContainerDate(videoPath) {
  try {
    const res = spawnSync('ffprobe', [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      videoPath
    ], { encoding: 'utf8', timeout: 6000 });

    if (res.status === 0 && res.stdout) {
      const data = JSON.parse(res.stdout);
      const tags = data.format?.tags || {};
      const creationTime = tags.creation_time || tags['quicktime:creation_date'] || tags.date;
      if (creationTime) {
        const match = creationTime.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
          return match[0];
        }
        const parsed = new Date(creationTime);
        if (!isNaN(parsed.getTime())) {
          return parsed.toISOString().slice(0, 10);
        }
      }
    }
  } catch (err) {}
  return null;
}

/**
 * Inspect a set folder to resolve the authentic shoot/release date locally
 * Cascades: EXIF DateTimeOriginal -> Video Container Date -> Earliest File Mtime
 */
function inspectFolderMediaDate(folderPath) {
  if (!folderPath || !fs.existsSync(folderPath)) return null;

  try {
    const entries = fs.readdirSync(folderPath);
    const photoFiles = entries.filter(f => f.match(/\.(jpg|jpeg)$/i));
    const videoFiles = entries.filter(f => f.match(/\.(mp4|mkv|webm|mov)$/i));

    // 1. Try first 5 photos for EXIF DateTimeOriginal
    for (let i = 0; i < Math.min(5, photoFiles.length); i++) {
      const pPath = path.join(folderPath, photoFiles[i]);
      const exifDate = extractJpegExifDate(pPath);
      if (exifDate) {
        return {
          date: exifDate,
          source: 'local_exif',
          file: photoFiles[i]
        };
      }
    }

    // 2. Try video container tags
    for (let i = 0; i < Math.min(2, videoFiles.length); i++) {
      const vPath = path.join(folderPath, videoFiles[i]);
      const videoDate = extractVideoContainerDate(vPath);
      if (videoDate) {
        return {
          date: videoDate,
          source: 'video_container',
          file: videoFiles[i]
        };
      }
    }

    // 3. Fallback to earliest file modification timestamp (if reasonably in the past)
    let earliestTime = null;
    let earliestFile = null;
    const mediaFiles = [...photoFiles, ...videoFiles];

    for (let i = 0; i < Math.min(10, mediaFiles.length); i++) {
      const fPath = path.join(folderPath, mediaFiles[i]);
      try {
        const stat = fs.statSync(fPath);
        const t = Math.min(stat.mtimeMs, stat.birthtimeMs || Infinity);
        if (t > 0 && (earliestTime === null || t < earliestTime)) {
          earliestTime = t;
          earliestFile = mediaFiles[i];
        }
      } catch (e) {}
    }

    if (earliestTime !== null) {
      const dateStr = new Date(earliestTime).toISOString().slice(0, 10);
      return {
        date: dateStr,
        source: 'file_timestamp',
        file: earliestFile
      };
    }
  } catch (err) {}

  return null;
}

module.exports = {
  extractJpegExifDate,
  extractVideoContainerDate,
  inspectFolderMediaDate
};
