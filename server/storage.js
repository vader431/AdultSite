const fs = require('node:fs');
const path = require('node:path');
const configManager = require('./config');

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getVolumeStats(targetPath) {
  try {
    const stat = fs.statfsSync(targetPath);
    const totalBytes = stat.bsize * stat.blocks;
    const freeBytes = stat.bsize * stat.bavail;
    const usedBytes = Math.max(0, totalBytes - freeBytes);
    const usedPercent = totalBytes > 0 ? parseFloat(((usedBytes / totalBytes) * 100).toFixed(1)) : 0;
    
    let status = 'healthy';
    // Warning if > 85% full or < 40 GB free; Critical if > 92% full or < 15 GB free
    if (usedPercent >= 92 || freeBytes < 15 * 1024 * 1024 * 1024) {
      status = 'critical';
    } else if (usedPercent >= 82 || freeBytes < 40 * 1024 * 1024 * 1024) {
      status = 'warning';
    }

    return {
      totalBytes,
      freeBytes,
      usedBytes,
      totalFormatted: formatBytes(totalBytes),
      freeFormatted: formatBytes(freeBytes),
      usedFormatted: formatBytes(usedBytes),
      usedPercent,
      status
    };
  } catch (err) {
    return {
      error: err.message,
      status: 'offline'
    };
  }
}

function getStorageHealth() {
  const rootDir = process.env.APP_ROOT || path.resolve(__dirname, '..');
  const cfg = configManager.getConfig();

  // 1. Gather connected storage volumes (Active library paths & App root)
  const connectedRoots = new Map();

  // App Root
  const appDrive = path.parse(rootDir).root;
  if (appDrive) {
    const key = appDrive.toUpperCase();
    connectedRoots.set(key, {
      drive: appDrive,
      driveLetter: key.replace(/[^A-Z]/g, ''),
      label: 'Core System & SQLite Database',
      isAppRoot: true,
      paths: [
        {
          id: 'app-root',
          name: 'InTheCrack Application & DB',
          path: rootDir,
          enabled: true,
          exists: true
        }
      ]
    });
  }

  // Media Library Paths
  for (const mp of (cfg.mediaPaths || [])) {
    const resolved = mp.resolvedPath || (path.isAbsolute(mp.path) ? mp.path : path.resolve(rootDir, mp.path));
    const driveRoot = path.parse(resolved).root;
    if (!driveRoot) continue;
    const key = driveRoot.toUpperCase();
    if (!connectedRoots.has(key)) {
      connectedRoots.set(key, {
        drive: driveRoot,
        driveLetter: key.replace(/[^A-Z]/g, ''),
        label: `Vault Storage Volume (${driveRoot})`,
        isAppRoot: false,
        paths: []
      });
    }
    const entry = connectedRoots.get(key);
    entry.paths.push({
      id: mp.id,
      name: mp.name,
      path: resolved,
      enabled: mp.enabled !== false,
      exists: mp.exists
    });
  }

  const connectedVolumes = [];
  let aggregateTotalBytes = 0;
  let aggregateFreeBytes = 0;

  for (const [key, item] of connectedRoots.entries()) {
    // Select the best existing path to probe
    let probePath = item.drive;
    for (const p of item.paths) {
      if (p.exists && fs.existsSync(p.path)) {
        probePath = p.path;
        break;
      }
    }

    const stats = getVolumeStats(probePath);
    if (!stats.error) {
      aggregateTotalBytes += stats.totalBytes;
      aggregateFreeBytes += stats.freeBytes;
    }

    connectedVolumes.push({
      drive: item.drive,
      driveLetter: item.driveLetter,
      label: item.label,
      isAppRoot: item.isAppRoot,
      probePath,
      pathsCount: item.paths.length,
      paths: item.paths,
      ...stats
    });
  }

  // Sort connected: App root first, then by drive letter
  connectedVolumes.sort((a, b) => {
    if (a.isAppRoot) return -1;
    if (b.isAppRoot) return 1;
    return a.drive.localeCompare(b.drive);
  });

  // 2. Scan all system drive letters (Windows C: through Z:)
  const allSystemDrives = [];
  const letters = 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  for (const l of letters) {
    const root = l + ':\\';
    try {
      if (fs.existsSync(root)) {
        const stats = getVolumeStats(root);
        const isConnected = connectedRoots.has(root.toUpperCase());
        allSystemDrives.push({
          drive: root,
          driveLetter: l,
          isConnected,
          ...stats
        });
      }
    } catch (_) {}
  }

  const aggregateUsedBytes = Math.max(0, aggregateTotalBytes - aggregateFreeBytes);
  const aggregateUsedPercent = aggregateTotalBytes > 0 
    ? parseFloat(((aggregateUsedBytes / aggregateTotalBytes) * 100).toFixed(1)) 
    : 0;

  const hasCritical = connectedVolumes.some(v => v.status === 'critical');
  const hasWarning = connectedVolumes.some(v => v.status === 'warning');

  let overallStatus = 'healthy';
  let overallMessage = 'All vault storage volumes have adequate free space';
  if (hasCritical) {
    overallStatus = 'critical';
    const criticalVol = connectedVolumes.find(v => v.status === 'critical');
    overallMessage = `CRITICAL: Volume ${criticalVol.drive} is nearly full (${criticalVol.freeFormatted} free). Seek or thumbnail writes may fail.`;
  } else if (hasWarning) {
    overallStatus = 'warning';
    const warnVol = connectedVolumes.find(v => v.status === 'warning');
    overallMessage = `WARNING: Volume ${warnVol.drive} has high disk allocation (${warnVol.usedPercent}% used, ${warnVol.freeFormatted} free).`;
  }

  return {
    success: true,
    connectedVolumes,
    allSystemDrives,
    summary: {
      totalConnectedVolumes: connectedVolumes.length,
      totalSystemDrives: allSystemDrives.length,
      aggregateTotalFormatted: formatBytes(aggregateTotalBytes),
      aggregateFreeFormatted: formatBytes(aggregateFreeBytes),
      aggregateUsedFormatted: formatBytes(aggregateUsedBytes),
      aggregateUsedPercent,
      overallStatus,
      overallMessage
    }
  };
}

module.exports = {
  getStorageHealth,
  formatBytes
};
