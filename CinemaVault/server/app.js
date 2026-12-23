/**
 * CinemaVault Theatrical Server — Port 3006
 */
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');

const db = require('./db');
const configManager = require('./config');
const scanner = require('./scanner');
const cinemaVaultProvider = require('./providers/cinemavault');

// Ensure initial vault features are seeded if database is empty
db.seedInitialVaultIfEmpty(cinemaVaultProvider.OFFICIAL_FEATURE_CATALOG);

const auth = require('./auth');
const app = express();
app.disable('x-powered-by');
const config = configManager.getConfig();
const PORT = parseInt(process.env.PORT || '3006', 10);

const _configuredOrigins = new Set((process.env.ALLOWED_ORIGINS || '').split(',').map(o => o.trim()).filter(Boolean));
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    const parsed = new URL(origin);
    const reqHost = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const isSameOrigin = reqHost && parsed.host === reqHost;
    const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1' || parsed.hostname.endsWith('.localhost');
    if (isSameOrigin || isLocalHost || _configuredOrigins.has(origin)) {
      return cors({ origin, credentials: true })(req, res, next);
    }
  } catch (_) {}
  return next();
});
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});
app.get('/healthz', (req, res) => {
  try {
    const raw = auth.getRawDb();
    raw.prepare('SELECT 1').get();
    res.status(200).json({ status: 'ok', uptime: Math.round(process.uptime()), db: 'ok' });
  } catch (err) {
    res.status(503).json({ status: 'error', db: 'error', error: err.message });
  }
});
app.use(express.json());

// Static Client Files with Cache-Control headers
app.use(express.static(path.join(__dirname, '..', 'client'), {
  etag: false,
  setHeaders: (res, p) => {
    if (/\.(html|js|css)$/i.test(p)) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
  }
}));

// Static Thumbnail Cache
app.use('/cache', express.static(path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')))));

// Local Proxy & Generator for Theatrical 2:3 Posters (/api/gap/poster/:id)
app.get('/api/gap/poster/:id', (req, res) => {
  const slugOrId = req.params.id;
  const isBackdrop = req.query.type === 'backdrop';
  const isVault = req.query.vault === '1';

  const localMovie = db.getMovieBySlug(slugOrId);
  const catMovie = cinemaVaultProvider.getCatalogMovieBySlugOrId(slugOrId);
  const movie = localMovie || catMovie || {
    title: slugOrId.replace(/-/g, ' '),
    slug: slugOrId,
    director: 'Theatrical Auteur',
    studio: 'CinemaVault Archive',
    release_year: 2020,
    rating: 9.0,
    resolution: '4K UHD'
  };

  const svg = cinemaVaultProvider.generateTheatricalSvgPoster(movie, {
    isBackdrop,
    isMissing: !localMovie && !isVault
  });

  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(svg);
});

// On-demand 5-Point Video Scrubber Route
app.get('/cache/thumbs/movies/:movieId/:filename', (req, res, next) => {
  const { movieId, filename } = req.params;
  const match = filename.match(/^scrub_([0-4])\.webp$/);
  if (!match) return next();

  const frameIdx = parseInt(match[1], 10);
  const movie = db.db.prepare('SELECT * FROM movies WHERE id = ? OR slug = ?').get(movieId, movieId)
    || cinemaVaultProvider.getCatalogMovieBySlugOrId(movieId);

  if (!movie) return next();

  // If physical video file exists on disk, extract frame via ffmpeg
  if (movie.folder_path && fs.existsSync(movie.folder_path)) {
    const targetDir = path.join((process.env.CACHE_DIR || path.join(__dirname, '..', 'cache')), 'thumbs', 'movies', movie.id);
    const targetFile = path.join(targetDir, filename);

    if (fs.existsSync(targetFile)) return res.sendFile(targetFile);
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

    const totalDur = movie.duration || 6000;
    const offsets = [
      Math.floor(totalDur * 0.05),
      Math.floor(totalDur * 0.25),
      Math.floor(totalDur * 0.50),
      Math.floor(totalDur * 0.75),
      Math.floor(totalDur * 0.90)
    ];

    const sec = offsets[frameIdx] || 300;
    const timeOffset = new Date(sec * 1000).toISOString().substr(11, 8);

    const ffmpeg = spawn('ffmpeg', [
      '-ss', timeOffset,
      '-i', movie.folder_path,
      '-vframes', '1',
      '-vf', 'scale=500:-1',
      '-c:v', 'webp',
      '-quality', '80',
      '-y', targetFile
    ], { stdio: 'ignore' });

    ffmpeg.on('close', (code) => {
      if (code === 0 && fs.existsSync(targetFile)) res.sendFile(targetFile);
      else {
        const svg = cinemaVaultProvider.generateTheatricalSvgPoster(movie, { frameIndex: frameIdx });
        res.setHeader('Content-Type', 'image/svg+xml');
        res.send(svg);
      }
    });
    return;
  }

  // Fallback theatrical keyframe SVG preview for container environments without physical MKV files
  const fullMovie = db.getMovieBySlug(movieId) || movie;
  const svg = cinemaVaultProvider.generateTheatricalSvgPoster(fullMovie, { frameIndex: frameIdx });
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(svg);
});

// Video Streaming Route (HTTP 206 Range Requests for MKV/MP4)
app.get('/video/:id', (req, res) => {
  const movie = db.db.prepare('SELECT * FROM movies WHERE id = ? OR slug = ?').get(req.params.id, req.params.id);
  if (!movie) return res.status(404).send('Movie not found');

  const filePath = movie.folder_path;
  if (!filePath || !fs.existsSync(filePath)) return res.status(404).send('File missing on disk');

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  const isMkv = /\.mkv$/i.test(filePath);
  const contentType = isMkv ? 'video/x-matroska' : 'video/mp4';

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = (end - start) + 1;
    const file = fs.createReadStream(filePath, { start, end });
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType
    });
    file.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': contentType
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

// REST API Routes
app.get('/api/stats', (req, res) => {
  const stats = db.getStats();
  const localMovies = db.getMovies({ limit: 500 }).movies;
  const gapAudit = cinemaVaultProvider.analyzeFilmographyGaps(localMovies);
  res.json({
    ...stats,
    gapSummary: gapAudit.summary
  });
});

app.get('/api/movies', (req, res) => res.json(db.getMovies(req.query)));
app.get('/api/movies/:slug', (req, res) => {
  const movie = db.getMovieBySlug(req.params.slug);
  if (!movie) return res.status(404).json({ error: 'Movie not found' });
  res.json(movie);
});

// Filmography Gap Analysis & Official Provider Endpoints
app.get('/api/gap/audit', (req, res) => {
  const localMovies = db.getMovies({ limit: 500 }).movies;
  const audit = cinemaVaultProvider.analyzeFilmographyGaps(localMovies, req.query);
  res.json(audit);
});

app.get('/api/gap/movie/:slug', (req, res) => {
  const localMovie = db.getMovieBySlug(req.params.slug);
  if (localMovie) return res.json({ ...localMovie, is_missing: false });

  const catMovie = cinemaVaultProvider.getCatalogMovieBySlugOrId(req.params.slug);
  if (!catMovie) return res.status(404).json({ error: 'Catalog movie not found' });
  res.json(catMovie);
});

app.post('/api/gap/import/:slug', (req, res) => {
  const catMovie = cinemaVaultProvider.getCatalogMovieBySlugOrId(req.params.slug);
  if (!catMovie) return res.status(404).json({ error: 'Catalog movie not found' });
  const movieId = db.importCatalogMovie(catMovie);
  const imported = db.getMovieBySlug(catMovie.slug);
  res.json({ success: true, movieId, movie: imported });
});

app.get('/api/providers/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const [algoliaResults, project1Results] = await Promise.all([
    cinemaVaultProvider.queryGammaAlgolia(q, 10),
    cinemaVaultProvider.queryProject1Service(q, 10)
  ]);
  const catalogMatches = cinemaVaultProvider.OFFICIAL_FEATURE_CATALOG.filter(m =>
    !q ||
    m.title.toLowerCase().includes(q.toLowerCase()) ||
    m.director.toLowerCase().includes(q.toLowerCase()) ||
    m.studio.toLowerCase().includes(q.toLowerCase())
  );
  res.json({
    query: q,
    providers: {
      gammaAlgolia: algoliaResults.length,
      project1Service: project1Results.length,
      officialCatalog: catalogMatches.length
    },
    results: [...algoliaResults, ...project1Results, ...catalogMatches]
  });
});

app.get('/api/cast', (req, res) => {
  const castData = db.getPerformers(req.query);
  const localMovies = db.getMovies({ limit: 500 }).movies;
  const audit = cinemaVaultProvider.analyzeFilmographyGaps(localMovies);
  const auditBySlug = new Map(audit.performerAudit.map(p => [p.slug, p]));

  castData.performers = castData.performers.map(p => {
    const gap = auditBySlug.get(p.slug);
    return {
      ...p,
      vault_count: gap ? gap.vault_count : (p.movie_count || 1),
      missing_count: gap ? gap.missing_count : 0,
      total_catalog: gap ? gap.total_catalog : (p.movie_count || 1),
      completion_percent: gap ? gap.completion_percent : 100
    };
  });

  res.json(castData);
});

app.get('/api/cast/:slug', (req, res) => {
  const performer = db.getPerformerBySlug(req.params.slug);
  const localMovies = db.getMovies({ limit: 500 }).movies;
  const audit = cinemaVaultProvider.analyzeFilmographyGaps(localMovies, { performer: req.params.slug });
  const perfAudit = audit.performerAudit.find(p => p.slug === req.params.slug);

  if (!performer && !perfAudit) {
    return res.status(404).json({ error: 'Performer not found' });
  }

  const basePerformer = performer || {
    id: `p-${perfAudit.slug}`,
    name: perfAudit.name,
    slug: perfAudit.slug,
    country: perfAudit.country,
    rating: perfAudit.rating,
    bio: `Acclaimed theatrical performer starring across ${perfAudit.total_catalog} feature films.`,
    movies: []
  };

  res.json({
    ...basePerformer,
    vault_count: perfAudit ? perfAudit.vault_count : basePerformer.movies.length,
    missing_count: perfAudit ? perfAudit.missing_count : 0,
    total_catalog: perfAudit ? perfAudit.total_catalog : basePerformer.movies.length,
    completion_percent: perfAudit ? perfAudit.completion_percent : 100,
    missing_movies: audit.missingMovies,
    complete_filmography: audit.completeFilmography
  });
});

app.get('/api/directors', (req, res) => {
  const localMovies = db.getMovies({ limit: 500 }).movies;
  const audit = cinemaVaultProvider.analyzeFilmographyGaps(localMovies);
  res.json(audit.directorAudit.map(d => ({
    director: d.director,
    movie_count: d.vault_count,
    vault_count: d.vault_count,
    missing_count: d.missing_count,
    total_catalog: d.total_catalog,
    completion_percent: d.completion_percent,
    avg_rating: d.avg_rating,
    studios: d.studios,
    awards: d.awards
  })));
});

app.get('/api/studios', (req, res) => {
  const localMovies = db.getMovies({ limit: 500 }).movies;
  const audit = cinemaVaultProvider.analyzeFilmographyGaps(localMovies);
  res.json(audit.studioAudit.map(s => ({
    studio: s.studio,
    movie_count: s.vault_count,
    vault_count: s.vault_count,
    missing_count: s.missing_count,
    total_catalog: s.total_catalog,
    completion_percent: s.completion_percent,
    avg_rating: s.avg_rating,
    directors: s.directors
  })));
});

app.get('/api/genres', (req, res) => res.json(db.getGenres()));

app.get('/api/config', (req, res) => res.json(configManager.getConfig()));
app.post('/api/config', (req, res) => {
  configManager.save(req.body);
  res.json({ success: true, config: configManager.getConfig() });
});
app.post('/api/config/reset', (req, res) => {
  configManager.reset();
  res.json({ success: true, config: configManager.getConfig() });
});

app.post('/api/scan', (req, res) => {
  const result = scanner.scanAllMedia(req.body);
  res.json(result);
});
app.get('/api/scan/status', (req, res) => res.json(scanner.getScanStatus()));

app.post('/api/database/recreate', auth.requireAdminIfConfigured, (req, res) => {
  db.db.exec('DELETE FROM movie_genres; DELETE FROM scene_performers; DELETE FROM movie_performers; DELETE FROM movie_scenes; DELETE FROM genres; DELETE FROM performers; DELETE FROM movies;');
  db.seedInitialVaultIfEmpty(cinemaVaultProvider.OFFICIAL_FEATURE_CATALOG);
  const result = scanner.scanAllMedia({ force: true });
  res.json({ success: true, recreated: true, ...result });
});


// Multi-Drive Storage Health Engine
const storageEngine = require('./storage');
app.get('/api/system/storage', (req, res) => {
  try {
    const cfgPaths = (typeof loadConfig === 'function' ? (loadConfig().mediaPaths || []) : []);
    res.json(storageEngine.getStorageHealthReport(cfgPaths));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// Standalone WordPress-Style CMS Admin Portal Route
app.get(['/admin', '/admin/'], (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.sendFile(path.join(__dirname, '..', 'client', 'admin.html'));
});

// Upcoming Releases API
try {
  const upcomingManager = require('./upcoming');
  app.get('/api/upcoming', async (req, res) => {
    try {
      const data = await upcomingManager.getUpcoming();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/config/upcoming', (req, res) => {
    try {
      const updated = configManager.updateUpcomingConfig(req.body);
      res.json({ success: true, upcoming: updated });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
} catch (_) {}

// Media Library Paths API
app.post('/api/config/paths', auth.requireAdminIfConfigured, (req, res) => {
  const { name, path: customPath, watch, enabled } = req.body || {};
  if (!customPath) return res.status(400).json({ error: 'Path is required' });
  const entry = configManager.addMediaPath ? configManager.addMediaPath(name, customPath, watch, enabled) : null;
  res.json({ success: true, entry, config: configManager.getConfig() });
});

app.delete('/api/config/paths/:id', auth.requireAdminIfConfigured, (req, res) => {
  const removed = configManager.removeMediaPath ? configManager.removeMediaPath(req.params.id) : null;
  if (!removed) return res.status(404).json({ error: 'Path not found' });
  res.json({ success: true, removed, config: configManager.getConfig() });
});

app.patch('/api/config/paths/:id', auth.requireAdminIfConfigured, (req, res) => {
  const updated = configManager.updateMediaPath ? configManager.updateMediaPath(req.params.id, req.body) : null;
  if (!updated) return res.status(404).json({ error: 'Path not found' });
  res.json({ success: true, updated, config: configManager.getConfig() });
});

// Standalone Offline Cryptographic Licensing API
try {
  const licenseManager = require('./license');
  app.get('/api/license/status', (req, res) => {
    try {
      res.json(licenseManager.getLicenseStatus());
    } catch (err) {
      console.error('[API] /api/license/status error:', err);
      res.status(500).json({ activated: false, error: err.message });
    }
  });

  app.post('/api/license/activate', auth.requireAdminIfConfigured, (req, res) => {
    try {
      const { key, recipient } = req.body || {};
      if (!key) return res.status(400).json({ success: false, reason: 'License key or master password is required' });
      const result = licenseManager.activateLicense(key, recipient);
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (err) {
      console.error('[API] /api/license/activate error:', err);
      res.status(500).json({ success: false, reason: err.message });
    }
  });

  app.post('/api/license/deactivate', auth.requireAdminIfConfigured, (req, res) => {
    try {
      const result = licenseManager.deactivateLicense();
      res.json(result);
    } catch (err) {
      console.error('[API] /api/license/deactivate error:', err);
      res.status(500).json({ success: false, error: err.message });
    }
  });
} catch (e) {
  console.warn('[LicenseAPI] Skip:', e.message);
}

// StudioSites Universal Ecosystem Bridge & Standardized REST API v1
try {
  const apiV1Router = require('./routes/api_v1');
  app.use('/api/v1', apiV1Router);
} catch (_) {}
try {
  const { attachEcosystemBridge } = require(path.join(__dirname, '..', '..', 'scripts', 'ecosystem_bridge'));
  attachEcosystemBridge(app, { folder: 'CinemaVault' });
} catch (e) {
  console.warn('[EcosystemBridge] Skip:', e.message);
}


// Permalinks & Custom URL Structure API
const permalinksEngine = require('./permalinks');

app.get('/api/config/permalinks', (req, res) => {
  try {
    const config = permalinksEngine.getPermalinkConfig();
    const preview = permalinksEngine.getSamplePreview(config);
    res.json({
      success: true,
      config,
      presets: permalinksEngine.PRESETS,
      tokens: permalinksEngine.AVAILABLE_TOKENS,
      defaultBases: permalinksEngine.DEFAULT_BASES,
      preview
    });
  } catch (err) {
    console.error('[API] /api/config/permalinks error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/config/permalinks', (req, res) => {
  try {
    const updated = configManager.updatePermalinksConfig(req.body || {});
    const preview = permalinksEngine.getSamplePreview(updated);
    res.json({
      success: true,
      config: updated,
      presets: permalinksEngine.PRESETS,
      tokens: permalinksEngine.AVAILABLE_TOKENS,
      preview
    });
  } catch (err) {
    console.error('[API] POST /api/config/permalinks error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/config/permalinks/preview', (req, res) => {
  try {
    const preview = permalinksEngine.getSamplePreview(req.body || {});
    res.json({ success: true, preview });
  } catch (err) {
    console.error('[API] POST /api/config/permalinks/preview error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`========================================================`);
  console.log(`  CINEMAVAULT — Theatrical Feature Films Server          `);
  console.log(`  Port: ${PORT} | http://localhost:${PORT}              `);
  console.log(`========================================================`);
});
