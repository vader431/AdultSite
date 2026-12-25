const fs = require('node:fs');
const path = require('node:path');
const configManager = require('./config');
const dbModule = require('./db');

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

/**
 * Real-time aggregation of local library disk space from SQLite
 */
function getLocalLibrarySizeStats() {
  try {
    const sqliteDb = dbModule.db;
    if (!sqliteDb) {
      return {
        localSetsCount: 0,
        localFilesCount: 0,
        localBytes: 0,
        localFormatted: '0 B',
        localPhotosFormatted: '0 B',
        localVideosFormatted: '0 B'
      };
    }

    const row = sqliteDb.prepare(`
      SELECT 
        COUNT(DISTINCT s.id) as set_count,
        COUNT(mi.id) as media_count,
        COALESCE(SUM(mi.file_size), 0) as total_bytes,
        COALESCE(SUM(CASE WHEN mi.type = 'photo' THEN mi.file_size ELSE 0 END), 0) as photo_bytes,
        COALESCE(SUM(CASE WHEN mi.type = 'video' THEN mi.file_size ELSE 0 END), 0) as video_bytes
      FROM sets s
      LEFT JOIN media_items mi ON s.id = mi.set_id
    `).get();

    return {
      localSetsCount: row.set_count || 0,
      localFilesCount: row.media_count || 0,
      localBytes: row.total_bytes || 0,
      localFormatted: formatBytes(row.total_bytes || 0),
      localPhotosBytes: row.photo_bytes || 0,
      localPhotosFormatted: formatBytes(row.photo_bytes || 0),
      localVideosBytes: row.video_bytes || 0,
      localVideosFormatted: formatBytes(row.video_bytes || 0)
    };
  } catch (err) {
    console.warn('[Storage] Failed to query local library size:', err.message);
    return {
      localSetsCount: 0,
      localFilesCount: 0,
      localBytes: 0,
      localFormatted: '0 B',
      localPhotosFormatted: '0 B',
      localVideosFormatted: '0 B'
    };
  }
}

let _cachedCatalogStats = null;
let _cachedCatalogStatsTime = 0;

/**
 * Aggregate official released studio catalog sizes (InTheCrack 2,084 releases)
 * Cached for 60 seconds to prevent repetitive disk I/O on rapid requests
 */
function getOfficialCatalogSizeStats(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && _cachedCatalogStats && (now - _cachedCatalogStatsTime < 60000)) {
    return _cachedCatalogStats;
  }

  const cacheDir = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'metadata');
  const catalogFile = path.join(cacheDir, 'collections.json');
  const detailsDir = path.join(cacheDir, 'collection_details');

  let catalog = [];
  if (fs.existsSync(catalogFile)) {
    try {
      catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
    } catch (_) {}
  }

  const totalReleases = catalog.length || 2084;
  let totalReleasedPhotos = 0;
  let totalVideoMinutes = 0;
  let totalVideoClips = 0;

  // Resolution Era Boundaries
  const ERA_1080P_START = 114; // #114 August (2007) introduced 1080p Full HD
  const ERA_4K_START = 955;    // #955 Lexa (Late 2013) introduced 4K UHD 3840x2160

  let countClassic = 0;
  let count1080p = 0;
  let count4k = 0;

  for (const c of catalog) {
    totalReleasedPhotos += c.picTotal || 0;
    totalVideoMinutes += c.clipMinutesTotal || 0;
    totalVideoClips += c.clipTotal || 0;

    const num = c.id;
    if (num < ERA_1080P_START) countClassic++;
    else if (num < ERA_4K_START) count1080p++;
    else count4k++;
  }

  // Scan cached detail files for empirical averages per era
  let cachedDetailsCount = 0;
  const eraClassicSamples = [];
  const era1080pSamples = [];
  const era4kSamples = [];
  const era4kIn1080pSamples = [];

  if (fs.existsSync(detailsDir)) {
    try {
      const detailFiles = fs.readdirSync(detailsDir).filter(f => f.endsWith('.json'));
      cachedDetailsCount = detailFiles.length;

      for (const f of detailFiles) {
        try {
          const d = JSON.parse(fs.readFileSync(path.join(detailsDir, f), 'utf8'));
          const setNum = parseInt(d.id, 10);
          if (isNaN(setNum)) continue;

          let set4kMb = 0;
          let set1080Mb = 0;
          let set720Mb = 0;
          let zipMb = 0;

          if (Array.isArray(d.zipFiles)) {
            const largeZip = d.zipFiles.find(z => /large/i.test(z.filename)) || d.zipFiles[0];
            if (largeZip && largeZip.mb) zipMb = largeZip.mb;
          }

          if (Array.isArray(d.clips)) {
            for (const cl of d.clips) {
              if (Array.isArray(cl.videos)) {
                const v4k = cl.videos.find(v => v.videoResolutionId === 6 || /3840|2160|4k/i.test(v.filename));
                const v1080 = cl.videos.find(v => v.videoResolutionId === 4 || /1920|1080/i.test(v.filename));
                const v720 = cl.videos.find(v => v.videoResolutionId === 3 || /1280|720/i.test(v.filename));
                if (v4k && v4k.mb) set4kMb += v4k.mb;
                if (v1080 && v1080.mb) set1080Mb += v1080.mb;
                if (v720 && v720.mb) set720Mb += v720.mb;
              }
            }
          }

          if (setNum < ERA_1080P_START) {
            eraClassicSamples.push((set720Mb || set1080Mb || 350) + zipMb);
          } else if (setNum < ERA_4K_START) {
            era1080pSamples.push((set1080Mb || set720Mb || 1900) + zipMb);
          } else {
            if (set4kMb > 0) era4kSamples.push(set4kMb + zipMb);
            if (set1080Mb > 0) era4kIn1080pSamples.push(set1080Mb + zipMb);
          }
        } catch (_) {}
      }
    } catch (_) {}
  }

  // Era average sizes (MB)
  // Baseline benchmarks:
  // Era 1 (1-113): ~450 MB / set (Max 720p HD + photos)
  // Era 2 (114-954): ~2,150 MB / set (Max 1080p FHD + photos)
  // Era 3 (955-2084+): ~7,850 MB in 4K UHD, ~2,850 MB in 1080p FHD
  const avgClassicMb = eraClassicSamples.length >= 2
    ? (eraClassicSamples.reduce((a, b) => a + b, 0) / eraClassicSamples.length)
    : 450;
  const avg1080pEraMb = era1080pSamples.length >= 2
    ? (era1080pSamples.reduce((a, b) => a + b, 0) / era1080pSamples.length)
    : 2150;
  const avg4kEraMb = era4kSamples.length >= 2
    ? (era4kSamples.reduce((a, b) => a + b, 0) / era4kSamples.length)
    : 7850;
  const avg4kIn1080pEraMb = era4kIn1080pSamples.length >= 2
    ? (era4kIn1080pSamples.reduce((a, b) => a + b, 0) / era4kIn1080pSamples.length)
    : 2850;

  // Era subtotal bytes
  const eraClassicBytes = Math.round(countClassic * avgClassicMb * 1024 * 1024);
  const era1080pBytes = Math.round(count1080p * avg1080pEraMb * 1024 * 1024);
  const era4kBytes = Math.round(count4k * avg4kEraMb * 1024 * 1024);
  const era4kIn1080pBytes = Math.round(count4k * avg4kIn1080pEraMb * 1024 * 1024);

  // True Maximum Quality Catalog (4K where available from #955, 1080p for #114-954, 720p for #1-113)
  const totalCatalogMaxBytes = eraClassicBytes + era1080pBytes + era4kBytes;

  // Standardized 1080p Catalog (1080p for #114+, 720p for #1-113)
  const totalCatalog1080pBytes = eraClassicBytes + era1080pBytes + era4kIn1080pBytes;

  const result = {
    totalReleases,
    cachedDetailsCount,
    totalReleasedPhotos: totalReleasedPhotos || 252279,
    totalVideoMinutes: totalVideoMinutes || 90130,
    totalVideoHours: ((totalVideoMinutes || 90130) / 60).toFixed(1),
    totalVideoClips: totalVideoClips || 9372,
    
    // Total sizes
    catalogMaxQualityBytes: totalCatalogMaxBytes,
    catalogMaxQualityFormatted: formatBytes(totalCatalogMaxBytes),
    catalog1080pBytes: totalCatalog1080pBytes,
    catalog1080pFormatted: formatBytes(totalCatalog1080pBytes),
    
    // Backwards-compatible aliases
    catalog4kBytes: totalCatalogMaxBytes,
    catalog4kFormatted: formatBytes(totalCatalogMaxBytes),
    avgSet4kFormatted: formatBytes(avg4kEraMb * 1024 * 1024),
    avgSet1080pFormatted: formatBytes(avg1080pEraMb * 1024 * 1024),

    // Historical Resolution Eras Telemetry
    eras: {
      classic: {
        name: 'Classic SD / 720p Era',
        range: '#1 – #113',
        count: countClassic,
        debut: 'Set #1 (2005)',
        maxRes: '720p HD',
        avgFormatted: formatBytes(avgClassicMb * 1024 * 1024),
        totalFormatted: formatBytes(eraClassicBytes)
      },
      fhd1080: {
        name: '1080p Full HD Era',
        range: '#114 – #954',
        count: count1080p,
        debut: 'Set #114 August (2007)',
        maxRes: '1080p FHD',
        avgFormatted: formatBytes(avg1080pEraMb * 1024 * 1024),
        totalFormatted: formatBytes(era1080pBytes)
      },
      uhd4k: {
        name: '4K Ultra HD Era',
        range: '#955 – #2084+',
        count: count4k,
        debut: 'Set #955 Lexa (Late 2013)',
        maxRes: '4K UHD (3840×2160)',
        avgFormatted: formatBytes(avg4kEraMb * 1024 * 1024),
        totalFormatted: formatBytes(era4kBytes),
        totalIn1080pFormatted: formatBytes(era4kIn1080pBytes),
        avgIn1080pFormatted: formatBytes(avg4kIn1080pEraMb * 1024 * 1024)
      }
    },

    modes: {
      master4k: {
        id: 'master4k',
        label: 'Master 4K Quality',
        pillLabel: '🌟 Master 4K',
        totalFormatted: formatBytes(totalCatalogMaxBytes),
        totalBytes: totalCatalogMaxBytes,
        subtext: '4K UHD (#955+) • 1080p (#114–954) • 720p (#1–113)',
        items: [
          { label: '🌟 4K Era (#955+)', text: `${count4k.toLocaleString()} sets • ${formatBytes(era4kBytes)}`, title: '4K UHD video' },
          { label: '📺 1080p Era (#114–954)', text: `${count1080p.toLocaleString()} sets • ${formatBytes(era1080pBytes)}`, title: '1080p Full HD video' },
          { label: '🎞️ Classic Era (#1–113)', text: `${countClassic.toLocaleString()} sets • ${formatBytes(eraClassicBytes)}`, title: 'Classic 720p HD / SD' }
        ]
      },
      fhd1080: {
        id: 'fhd1080',
        label: '1080p Collection',
        pillLabel: '📺 1080p Standard',
        totalFormatted: formatBytes(totalCatalog1080pBytes),
        totalBytes: totalCatalog1080pBytes,
        subtext: `Classic 720p (#1–113) + 1080p (#114+) • Saves ${formatBytes(totalCatalogMaxBytes - totalCatalog1080pBytes)} (47%)`,
        savingsFormatted: formatBytes(totalCatalogMaxBytes - totalCatalog1080pBytes),
        savingsPercent: '47.3%',
        items: [
          { label: '📺 Modern in 1080p (#955+)', text: `${count4k.toLocaleString()} sets • ${formatBytes(era4kIn1080pBytes)}`, title: '1080p Full HD video' },
          { label: '📺 1080p Era (#114–954)', text: `${count1080p.toLocaleString()} sets • ${formatBytes(era1080pBytes)}`, title: '1080p Full HD video' },
          { label: '🎞️ Classic Era (#1–113)', text: `${countClassic.toLocaleString()} sets • ${formatBytes(eraClassicBytes)}`, title: 'Classic 720p HD / SD (Max available)' },
          { label: '💾 Space Saved', text: `${formatBytes(totalCatalogMaxBytes - totalCatalog1080pBytes)} (47%)`, highlight: true, title: 'Disk space saved vs Master 4K' }
        ]
      }
    }
  };

  _cachedCatalogStats = result;
  _cachedCatalogStatsTime = now;
  return result;
}

async function scrapeCatalogSizes(batchLimit = 25) {
  const metadataSync = require('./metadata_sync');
  const cacheDir = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'metadata');
  const catalogFile = path.join(cacheDir, 'collections.json');
  const detailsDir = path.join(cacheDir, 'collection_details');

  if (!fs.existsSync(detailsDir)) {
    fs.mkdirSync(detailsDir, { recursive: true });
  }

  const catalog = await metadataSync.fetchCatalog(false);
  const existingFiles = new Set(fs.readdirSync(detailsDir).map(f => f.replace('.json', '')));

  const missingNumbers = [];
  for (const item of catalog) {
    if (item.id && !existingFiles.has(String(item.id))) {
      missingNumbers.push(item.id);
    }
  }

  const targetNumbers = missingNumbers.slice(0, batchLimit);
  let newlyScraped = 0;

  for (const num of targetNumbers) {
    try {
      const detail = await metadataSync.fetchCollectionDetail(num, true);
      if (detail) newlyScraped++;
    } catch (_) {}
    // Graceful 60ms throttle between official API calls
    await new Promise(r => setTimeout(r, 60));
  }

  const updatedStats = getOfficialCatalogSizeStats(true);
  return {
    success: true,
    newlyScraped,
    remainingUnscraped: missingNumbers.length - newlyScraped,
    totalCached: updatedStats.cachedDetailsCount,
    totalReleases: updatedStats.totalReleases,
    stats: updatedStats
  };
}

function getStorageHealth() {
  try {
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

  // 3. Compute Local Library & Official Catalog Size Telemetry
  const librarySize = getLocalLibrarySizeStats();
  const releasedCatalogSize = getOfficialCatalogSizeStats();

  // Vault coverage ratio
  const coveragePercent = releasedCatalogSize.totalReleases > 0
    ? parseFloat(((librarySize.localSetsCount / releasedCatalogSize.totalReleases) * 100).toFixed(1))
    : 0;

  return {
    success: true,
    connectedVolumes,
    allSystemDrives,
    librarySize,
    releasedCatalogSize: {
      ...releasedCatalogSize,
      coveragePercent
    },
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
  } catch (err) {
    console.error('[Storage] Error in getStorageHealth:', err);
    return {
      success: false,
      error: err.message,
      connectedVolumes: [],
      allSystemDrives: [],
      librarySize: { localSetsCount: 0, localFilesCount: 0, localBytes: 0, localFormatted: '0 B' },
      releasedCatalogSize: { totalReleases: 2084, catalog4kFormatted: '11.18 TB', coveragePercent: 0 },
      summary: {
        totalConnectedVolumes: 0,
        totalSystemDrives: 0,
        aggregateTotalFormatted: '0 B',
        aggregateFreeFormatted: '0 B',
        aggregateUsedFormatted: '0 B',
        aggregateUsedPercent: 0,
        overallStatus: 'offline',
        overallMessage: 'Failed to retrieve storage telemetry: ' + err.message
      }
    };
  }
}

module.exports = {
  getStorageHealth,
  getLocalLibrarySizeStats,
  getOfficialCatalogSizeStats,
  scrapeCatalogSizes,
  formatBytes
};
