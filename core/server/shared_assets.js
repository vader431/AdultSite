/**
 * Shared Core — Universal Client Engine & Dynamic Service Worker Middleware
 *
 * Serves the single canonical frontend bundle from /core/client/ for all 9 studio vaults
 * while automatically allowing any vault to keep studio-specific overrides in <Vault>/client/.
 */
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { isAdminPasscodeConfigured, isValidAdminPasscode, verifySuppliedPasscode } = require('./auth');
const { attachAdminExtensions } = require('./admin_extensions');

const CORE_CLIENT_DIR = path.resolve(__dirname, '..', 'client');

const STUDIO_SW_META = {
  AdultSite: { slug: 'studiosites', label: 'StudioSites' },
  DigitalDesire: { slug: 'digitaldesire', label: 'DD Vault' },
  MetArtArchive: { slug: 'metart', label: 'MetArt Vault' },
  TwistysArchive: { slug: 'twistys', label: 'Twistys Vault' },
  GiveMePink: { slug: 'givemepink', label: 'GMP Vault' },
  Girlsway: { slug: 'girlsway', label: 'Girlsway Vault' },
  CinemaVault: { slug: 'cinemavault', label: 'CinemaVault' },
  WeLiveTogether: { slug: 'welivetogether', label: 'WLT Vault' },
  PenthouseArchive: { slug: 'penthouse', label: 'Penthouse Vault' }
};

function renderServiceWorkerScript(studioFolder) {
  const meta = STUDIO_SW_META[studioFolder] || { slug: 'studiosites', label: 'StudioSites' };
  const cachePrefix = `cptjack-shell-${meta.slug}-`;
  const cacheName = `${cachePrefix}v2`;

  return `/* [🏴‍☠️ Cpt.Jack/SW] Lightweight offline shell service worker for ${meta.label} */
const CACHE_NAME = '${cacheName}';
const SHELL_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/assets/favicon.svg',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k.startsWith('${cachePrefix}') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // Only handle same-origin requests and never cache API or streaming media routes
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/stream/') || url.pathname.startsWith('/cache/')) return;

  // Navigation / HTML: network-first with cached shell fallback
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('/', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // App scripts & styles: network-first with offline cache fallback so updates show immediately
  if (/\\.(?:css|js)$/i.test(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Static shell icons/images/manifest: stale-while-revalidate
  if (/\\.(?:svg|png|ico|webp|webmanifest)$/i.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkPromise = fetch(req)
            .then((res) => {
              if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
              return res;
            })
            .catch(() => cached);
          return cached || networkPromise;
        })
      )
    );
  }
});
`;
}

function attachSharedClientAssets(app, { folder = 'AdultSite', studioSitesRoot } = {}) {
  const rootDir = studioSitesRoot || path.resolve(__dirname, '..', '..');

  // 1. Dynamic studio-scoped PWA service worker (single canonical template, zero 9x duplication)
  app.get('/sw.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.send(renderServiceWorkerScript(folder));
  });

  // 1a. Shared Admin Backend Extensions (Config, Cache & Assets, DLQ, Security Posture, Audit Log)
  attachAdminExtensions(app, { folder, studioSitesRoot: rootDir });

  // 1b. Admin passcode status & verification handshake (safe when ADMIN_PASSCODE is unset or set)
  app.get('/api/admin/auth/status', (req, res) => {
    const passcodeRequired = isAdminPasscodeConfigured();
    res.json({
      passcodeRequired,
      unlocked: !passcodeRequired || isValidAdminPasscode(req)
    });
  });

  app.post('/api/admin/auth/verify', (req, res) => {
    if (!isAdminPasscodeConfigured()) {
      return res.json({ success: true, passcodeRequired: false, unlocked: true });
    }
    const candidate = (req.headers['x-admin-passcode'] || (req.body && req.body.passcode) || '');
    if (verifySuppliedPasscode(candidate)) {
      if (app.locals.auditLog) {
        app.locals.auditLog.append({ category: 'security', action: 'passcode_verify', status: 'ok', summary: 'Admin session unlocked' });
      }
      return res.json({ success: true, passcodeRequired: true, unlocked: true });
    }
    if (app.locals.auditLog) {
      app.locals.auditLog.append({ category: 'security', action: 'passcode_failed', status: 'warning', summary: 'Invalid admin passcode attempt' });
    }
    return res.status(401).json({
      success: false,
      code: 'INVALID_ADMIN_PASSCODE',
      error: 'Invalid admin passcode'
    });
  });

  // 2. Universal Admin Portal HTML (prefers vault-local override if present, otherwise /core/client/admin.html)
  app.get(['/admin', '/admin/'], (_req, res) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');

    const localAdmin = path.join(rootDir, folder, 'client', 'admin.html');
    if (fs.existsSync(localAdmin)) {
      return res.sendFile(localAdmin);
    }
    return res.sendFile(path.join(CORE_CLIENT_DIR, 'admin.html'));
  });

  // 3. Canonical shared JS & CSS engine (mounted after studio's own express.static so per-vault overrides always win)
  app.use('/js', express.static(path.join(CORE_CLIENT_DIR, 'js'), {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    }
  }));

  app.use('/css', express.static(path.join(CORE_CLIENT_DIR, 'css'), {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    }
  }));
}

module.exports = {
  CORE_CLIENT_DIR,
  STUDIO_SW_META,
  renderServiceWorkerScript,
  attachSharedClientAssets
};
