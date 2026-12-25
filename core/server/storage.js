/**
 * Shared Core — Vault Storage Health & Drive Space Factory
 * Uses fs.statfsSync with safe non-shell execFileSync fallback on Windows.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function getDriveSpace(targetPath) {
  try {
    const resolved = path.resolve(targetPath);
    if (typeof fs.statfsSync === 'function') {
      const checkPath = fs.existsSync(resolved) ? resolved : path.parse(resolved).root || __dirname;
      const stats = fs.statfsSync(checkPath);
      const totalBytes = Number(stats.blocks) * Number(stats.bsize);
      const freeBytes = Number(stats.bavail) * Number(stats.bsize);
      const usedBytes = Math.max(0, totalBytes - freeBytes);
      return {
        driveRoot: path.parse(resolved).root || 'C:\\',
        totalBytes,
        freeBytes,
        usedBytes,
        usedPercent: totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 1000) / 10 : 0
      };
    }
  } catch (_) {}

  try {
    const root = (path.parse(path.resolve(targetPath)).root || 'C:\\').replace(/\\+$/, '');
    if (process.platform === 'win32') {
      const driveLetter = root.replace(':', '').trim();
      if (!/^[A-Za-z]$/.test(driveLetter)) throw new Error('Invalid drive letter');
      const out = execFileSync(
        'powershell.exe',
        ['-NoProfile', '-Command', `Get-PSDrive -Name '${driveLetter}' | Select-Object Used,Free | ConvertTo-Json`],
        { encoding: 'utf8', timeout: 3000, windowsHide: true }
      );
      const parsed = JSON.parse(out);
      const usedBytes = Number(parsed.Used || 0);
      const freeBytes = Number(parsed.Free || 0);
      const totalBytes = usedBytes + freeBytes;
      return {
        driveRoot: root + '\\',
        totalBytes,
        freeBytes,
        usedBytes,
        usedPercent: totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 1000) / 10 : 0
      };
    }
  } catch (_) {}

  return {
    driveRoot: path.parse(path.resolve(targetPath)).root || 'C:\\',
    totalBytes: 0,
    freeBytes: 0,
    usedBytes: 0,
    usedPercent: 0
  };
}

function getDirectoryStatsSync(dirPath, maxDepth = 2, currentDepth = 0) {
  let fileCount = 0;
  let sizeBytes = 0;
  try {
    if (!fs.existsSync(dirPath)) return { exists: false, fileCount: 0, sizeBytes: 0 };
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        if (currentDepth < maxDepth) {
          const sub = getDirectoryStatsSync(full, maxDepth, currentDepth + 1);
          fileCount += sub.fileCount;
          sizeBytes += sub.sizeBytes;
        }
      } else if (entry.isFile()) {
        fileCount++;
        try { sizeBytes += fs.statSync(full).size; } catch (_) {}
      }
    }
    return { exists: true, fileCount, sizeBytes };
  } catch (_) {
    return { exists: false, fileCount: 0, sizeBytes: 0 };
  }
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i >= 3 ? 2 : 1)} ${units[i]}`;
}

function safeQueryCount(rawDb, sql, ...params) {
  try {
    if (!rawDb || typeof rawDb.prepare !== 'function') return 0;
    const row = rawDb.prepare(sql).get(...params);
    return row ? (row.c || 0) : 0;
  } catch (_) {
    return 0;
  }
}

function createStorageManager({ studioRoot, loadVaultDb }) {
  function getStorageHealthReport(configuredPaths = []) {
    const projectRoot = path.resolve(studioRoot);
    const dataDir = path.join(projectRoot, 'data');
    const cacheDir = path.join(projectRoot, 'cache');
    const dbPath = path.join(dataDir, 'library.sqlite');
    const walPath = path.join(dataDir, 'library.sqlite-wal');
    const rawDb = typeof loadVaultDb === 'function' ? loadVaultDb() : null;

    let dbSizeBytes = 0;
    let walSizeBytes = 0;
    try { if (fs.existsSync(dbPath)) dbSizeBytes = fs.statSync(dbPath).size; } catch (_) {}
    try { if (fs.existsSync(walPath)) walSizeBytes = fs.statSync(walPath).size; } catch (_) {}

    const thumbsStats = getDirectoryStatsSync(path.join(cacheDir, 'thumbs'), 3);
    const metadataStats = getDirectoryStatsSync(path.join(cacheDir, 'metadata'), 2);
    const previewsStats = getDirectoryStatsSync(path.join(cacheDir, 'previews'), 3);

    const normalizedPaths = Array.isArray(configuredPaths)
      ? configuredPaths.map(p => (typeof p === 'string' ? { path: p, label: path.basename(p) || p, enabled: true } : p)).filter(p => p && p.path)
      : [];

    const releaseTables = ['sets', 'movies', 'scenes', 'photosets'];
    const mountedVolumes = normalizedPaths.map((vol, idx) => {
      const cleanPath = String(vol.path).trim();
      const exists = fs.existsSync(cleanPath);
      const drive = getDriveSpace(cleanPath);

      let indexedSets = 0;
      for (const tbl of releaseTables) {
        indexedSets += safeQueryCount(rawDb, `SELECT COUNT(*) as c FROM ${tbl} WHERE folder_path LIKE ?`, `${cleanPath}%`);
      }
      const indexedMedia =
        safeQueryCount(rawDb, 'SELECT COUNT(*) as c FROM media_items WHERE file_path LIKE ?', `${cleanPath}%`) +
        safeQueryCount(rawDb, 'SELECT COUNT(*) as c FROM photos WHERE file_path LIKE ?', `${cleanPath}%`);

      return {
        id: vol.id || `vol-${idx + 1}`,
        label: vol.label || path.basename(cleanPath) || `Volume #${idx + 1}`,
        path: cleanPath,
        role: vol.role || (idx === 0 ? 'primary' : 'overflow'),
        enabled: vol.enabled !== false,
        online: exists,
        driveRoot: drive.driveRoot,
        totalBytes: drive.totalBytes,
        freeBytes: drive.freeBytes,
        usedBytes: drive.usedBytes,
        usedPercent: drive.usedPercent,
        totalFormatted: formatBytes(drive.totalBytes),
        freeFormatted: formatBytes(drive.freeBytes),
        usedFormatted: formatBytes(drive.usedBytes),
        indexedSets,
        indexedMedia
      };
    });

    const hostDrive = getDriveSpace(projectRoot);
    let totalSets = 0;
    for (const tbl of releaseTables) {
      totalSets += safeQueryCount(rawDb, `SELECT COUNT(*) as c FROM ${tbl}`);
    }

    return {
      timestamp: new Date().toISOString(),
      database: {
        engine: 'SQLite 3 (WAL Mode)',
        dbPath,
        sizeBytes: dbSizeBytes,
        walBytes: walSizeBytes,
        totalBytes: dbSizeBytes + walSizeBytes,
        sizeFormatted: formatBytes(dbSizeBytes + walSizeBytes),
        totalSets,
        totalModels:
          safeQueryCount(rawDb, 'SELECT COUNT(*) as c FROM models') +
          safeQueryCount(rawDb, 'SELECT COUNT(*) as c FROM performers') +
          safeQueryCount(rawDb, 'SELECT COUNT(*) as c FROM roommates') +
          safeQueryCount(rawDb, 'SELECT COUNT(*) as c FROM pets'),
        totalMediaItems:
          safeQueryCount(rawDb, 'SELECT COUNT(*) as c FROM media_items') +
          safeQueryCount(rawDb, 'SELECT COUNT(*) as c FROM photos')
      },
      cache: {
        rootPath: cacheDir,
        totalBytes: thumbsStats.sizeBytes + metadataStats.sizeBytes + previewsStats.sizeBytes,
        totalFormatted: formatBytes(thumbsStats.sizeBytes + metadataStats.sizeBytes + previewsStats.sizeBytes),
        thumbs: { fileCount: thumbsStats.fileCount, sizeBytes: thumbsStats.sizeBytes, sizeFormatted: formatBytes(thumbsStats.sizeBytes) },
        previews: { fileCount: previewsStats.fileCount, sizeBytes: previewsStats.sizeBytes, sizeFormatted: formatBytes(previewsStats.sizeBytes) },
        metadata: { fileCount: metadataStats.fileCount, sizeBytes: metadataStats.sizeBytes, sizeFormatted: formatBytes(metadataStats.sizeBytes) }
      },
      hostDrive: {
        driveRoot: hostDrive.driveRoot,
        totalBytes: hostDrive.totalBytes,
        freeBytes: hostDrive.freeBytes,
        usedBytes: hostDrive.usedBytes,
        usedPercent: hostDrive.usedPercent,
        totalFormatted: formatBytes(hostDrive.totalBytes),
        freeFormatted: formatBytes(hostDrive.freeBytes),
        usedFormatted: formatBytes(hostDrive.usedBytes)
      },
      volumes: mountedVolumes
    };
  }

  return {
    getStorageHealthReport,
    getDriveSpace,
    formatBytes
  };
}

module.exports = {
  createStorageManager,
  getDriveSpace,
  getDirectoryStatsSync,
  formatBytes
};
