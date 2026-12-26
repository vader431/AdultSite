/**
 * Real End-to-End Integration & Runtime Router Smoke Suite
 *
 * Boots actual Express vaults on ephemeral ports against isolated, seeded SQLite databases
 * and exercises live HTTP endpoints + the real frontend handleRoute() pipeline.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const { spawn } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealthz(baseUrl, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/healthz`);
      if (res.ok) return await res.json();
    } catch (_) {}
    await new Promise(r => setTimeout(r, 120));
  }
  throw new Error(`Server at ${baseUrl} failed to pass /healthz within ${timeoutMs}ms`);
}

function stopChild(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.killed) return resolve();
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch (_) {}
      resolve();
    }, 3000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    try { child.kill('SIGTERM'); } catch (_) { clearTimeout(timer); resolve(); }
  });
}

test('Live Express AdultSite vault boots against seeded SQLite archive and serves core assets, catalog APIs, timelines, context, and auth guards', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-int-adult-'));
  const dataDir = path.join(tmpRoot, 'data');
  const cacheDir = path.join(tmpRoot, 'cache');
  const mediaDir = path.join(tmpRoot, 'media');
  const configPath = path.join(tmpRoot, 'config.json');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.mkdirSync(mediaDir, { recursive: true });

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let stderrBuf = '';

  const child = spawn(process.execPath, [path.join(ROOT, 'AdultSite', 'server', 'app.js')], {
    cwd: path.join(ROOT, 'AdultSite'),
    env: {
      ...process.env,
      APP_PORT: String(port),
      PORT: String(port),
      HOST: '127.0.0.1',
      DATA_DIR: dataDir,
      CACHE_DIR: cacheDir,
      MEDIA_DIR: mediaDir,
      CONFIG_PATH: configPath,
      ADMIN_PASSCODE: 'integration-pass-99',
      NODE_ENV: 'test'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stderr.on('data', (chunk) => { stderrBuf += chunk.toString(); });

  try {
    const health = await waitForHealthz(baseUrl);
    assert.equal(health.status, 'ok', `healthz failed: ${stderrBuf}`);
    assert.equal(health.db, 'ok');

    // Seed realistic archive data into the live server's SQLite database
    const db = new DatabaseSync(path.join(dataDir, 'library.sqlite'));
    try {
      db.exec(`
        INSERT INTO models (id, name, slug, birthdate, country, avatar_url)
        VALUES
          (1, 'Nora Vale', 'nora-vale', '2000-05-10', 'Czech Republic', '/media/avatars/nora.jpg'),
          (2, 'Mira Echo', 'mira-echo', NULL, 'Ukraine', '/media/avatars/mira.jpg');

        INSERT INTO sets (id, model_id, set_number, title, slug, type, release_date, shoot_date, cover_image, photo_count, video_duration, folder_path, description)
        VALUES
          ('101', '1', 1001, '#1001 Debut Session', 'debut-session', 'hybrid', '2020-08-01', '2020-06-15', '/media/covers/1001.jpg', 95, 1845, '/tmp/1001', 'Debut session'),
          ('102', '1', 1002, '#1002 Velvet Studio', 'velvet-studio', 'video', '2022-09-01', '2022-07-20', '/media/covers/1002.jpg', 0, 2355, '/tmp/1002', 'Second session'),
          ('103', '2', 2001, '#2001 Golden Light', 'golden-light', 'photo', '2021-04-01', '2021-03-10', '/media/covers/2001.jpg', 120, 0, '/tmp/2001', 'Photo set');

        INSERT INTO set_models (set_id, model_id) VALUES ('101', '1'), ('102', '1'), ('103', '2');

        INSERT INTO media_items (id, set_id, type, filename, relative_path, width, height, duration, order_index)
        VALUES
          ('1', '101', 'photo', '01_vert.jpg', '/media/stills/1001_vert.jpg', 900, 1350, 0, 1),
          ('2', '101', 'video', 'main.mp4', '/media/videos/1001.mp4', 3840, 2160, 1845, 2),
          ('3', '102', 'video', 'main.mp4', '/media/videos/1002.mp4', 3840, 2160, 2355, 1);
      `);
    } finally {
      db.close();
    }

    // 1. Core shared assets + HTML shell + dynamic service worker + CMS admin
    for (const [routePath, expectedCt, snippet] of [
      ['/', 'text/html', 'app.js?v=7.2'],
      ['/admin', 'text/html', 'adminPrefDynPortraitsEnabled'],
      ['/sw.js', 'javascript', 'cptjack-shell-studiosites-v2'],
      ['/js/app.js', 'javascript', 'window._routeRenderSeq'],
      ['/js/discovery_studio.js', 'javascript', 'DiscoveryStudio'],
      ['/js/theme_prefs.js', 'javascript', 'theme-fluent-dark'],
      ['/js/upcoming_carousel.js', 'javascript', 'initUpcomingCarousel'],
      ['/js/media_player.js', 'javascript', 'hydrateVisibleExactDurations'],
      ['/js/search_engine.js', 'javascript', 'renderAdvancedSearch'],
      ['/js/router.js', 'javascript', 'StudioRouter'],
      ['/js/api_explorer.js', 'javascript', 'escapeApiExplorerHtml'],
      ['/js/ecosystem_bar.js', 'javascript', 'loadDiscoveryStudioAssets'],
      ['/css/styles.css', 'text/css', 'theme-fluent-dark'],
      ['/css/discovery_studio.css', 'text/css', '.ds-roster-table'],
      ['/css/admin.css', 'text/css', 'admin-sidebar']
    ]) {
      const res = await fetch(`${baseUrl}${routePath}`);
      const text = await res.text();
      assert.equal(res.status, 200, `${routePath} status`);
      assert.ok((res.headers.get('content-type') || '').includes(expectedCt), `${routePath} content-type`);
      assert.ok(text.includes(snippet), `${routePath} missing expected content "${snippet}"`);
    }

    // 2. Populated catalog API endpoints
    const setsRes = await fetch(`${baseUrl}/api/sets`);
    assert.equal(setsRes.status, 200);
    const setsPayload = await setsRes.json();
    const setsList = Array.isArray(setsPayload) ? setsPayload : (setsPayload.sets || []);
    assert.equal(setsList.length, 3, 'GET /api/sets returns all 3 seeded releases');

    const detailRes = await fetch(`${baseUrl}/api/sets/debut-session`);
    assert.equal(detailRes.status, 200);
    const detail = await detailRes.json();
    assert.equal(detail.set_number, 1001);
    assert.ok(Array.isArray(detail.media) && detail.media.length === 2, 'release detail includes seeded media');

    const modelsRes = await fetch(`${baseUrl}/api/models`);
    assert.equal(modelsRes.status, 200);
    const modelsPayload = await modelsRes.json();
    const modelsList = Array.isArray(modelsPayload) ? modelsPayload : (modelsPayload.models || []);
    assert.equal(modelsList.length, 2, 'GET /api/models returns both seeded performers');

    const modelRes = await fetch(`${baseUrl}/api/models/nora-vale`);
    assert.equal(modelRes.status, 200);
    const nora = await modelRes.json();
    assert.equal(nora.name, 'Nora Vale');

    // 3. Shared ecosystem bridge services against seeded DB
    const portraitsRes = await fetch(`${baseUrl}/api/performers/nora-vale/portraits`);
    assert.equal(portraitsRes.status, 200);
    const portraits = await portraitsRes.json();
    assert.ok(Array.isArray(portraits.frames) && portraits.frames.length >= 1, 'portraits API resolves seeded vertical still');

    const ageRes = await fetch(`${baseUrl}/api/performers/nora-vale/age-timeline`);
    assert.equal(ageRes.status, 200);
    const ageData = await ageRes.json();
    assert.equal(ageData.mode, 'age');
    assert.deepEqual(ageData.milestones.map(m => m.label), ['Age 20', 'Age 22']);

    const yearRes = await fetch(`${baseUrl}/api/performers/mira-echo/age-timeline`);
    assert.equal(yearRes.status, 200);
    const yearData = await yearRes.json();
    assert.equal(yearData.mode, 'year');
    assert.deepEqual(yearData.milestones.map(m => m.label), ['2021']);

    const ctxRes = await fetch(`${baseUrl}/api/collections/debut-session/context`);
    assert.equal(ctxRes.status, 200);
    const ctxData = await ctxRes.json();
    assert.equal(ctxData.release.set_number, 1001);
    assert.equal(ctxData.performers[0].slug, 'nora-vale');
    assert.equal(ctxData.discography.next.slug, 'velvet-studio');

    // 4. Security & auth guards on live HTTP server
    const ssrf1 = await fetch(`${baseUrl}/api/ai/models?url=http://169.254.169.254/latest/meta-data/`);
    assert.equal(ssrf1.status, 400, '/api/ai/models must block cloud metadata URL');

    const ssrf2 = await fetch(`${baseUrl}/api/config/ai/ollama-models?url=http://169.254.169.254/latest/meta-data/`);
    assert.equal(ssrf2.status, 400, '/api/config/ai/ollama-models must block cloud metadata URL');

    const keysUnauth = await fetch(`${baseUrl}/api/v1/keys`);
    assert.equal(keysUnauth.status, 401, '/api/v1/keys requires auth');

    const keyCreate = await fetch(`${baseUrl}/api/v1/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Passcode': 'integration-pass-99'
      },
      body: JSON.stringify({ name: 'Integration Smoke Key' })
    });
    assert.equal(keyCreate.status, 200, 'creating API key with valid admin passcode succeeds');
    const createdKey = await keyCreate.json();
    assert.ok(createdKey.key && createdKey.key.secret && createdKey.key.secret.startsWith('itc_live_'));

    const v1Sets = await fetch(`${baseUrl}/api/v1/sets`, {
      headers: { 'X-API-Key': createdKey.key.secret }
    });
    assert.equal(v1Sets.status, 200, 'authenticated /api/v1/sets succeeds with issued key');

    // 5. Full write-route + sensitive backup protection when ADMIN_PASSCODE is active
    const authStatusLocked = await (await fetch(`${baseUrl}/api/admin/auth/status`)).json();
    assert.deepEqual(authStatusLocked, { passcodeRequired: true, unlocked: false }, '/api/admin/auth/status reports locked');

    const authStatusUnlocked = await (await fetch(`${baseUrl}/api/admin/auth/status`, {
      headers: { 'X-Admin-Passcode': 'integration-pass-99' }
    })).json();
    assert.deepEqual(authStatusUnlocked, { passcodeRequired: true, unlocked: true }, '/api/admin/auth/status reports unlocked with valid passcode');

    const verifyBad = await fetch(`${baseUrl}/api/admin/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'wrong-passcode' })
    });
    assert.equal(verifyBad.status, 401, '/api/admin/auth/verify rejects invalid passcode');

    const verifyGood = await fetch(`${baseUrl}/api/admin/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'integration-pass-99' })
    });
    assert.equal(verifyGood.status, 200, '/api/admin/auth/verify accepts valid passcode');

    // Public exact-durations lookup POST remains open without passcode
    const exactLookup = await fetch(`${baseUrl}/api/catalog/exact-durations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ setNumbers: [1001] })
    });
    assert.equal(exactLookup.status, 200, 'public catalog exact-durations POST stays open');

    // Sensitive reads and mutations reject without passcode
    for (const [method, endpoint, body] of [
      ['GET', '/api/database/backup', null],
      ['GET', '/api/database/snapshots', null],
      ['PATCH', '/api/models/1', JSON.stringify({ bio: 'Blocked edit' })],
      ['POST', '/api/config/upcoming', JSON.stringify({ enabled: false })]
    ]) {
      const blocked = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : {},
        ...(body ? { body } : {})
      });
      assert.equal(blocked.status, 401, `${method} ${endpoint} must require admin passcode when configured`);
      const blockedBody = await blocked.json();
      assert.equal(blockedBody.code, 'ADMIN_PASSCODE_REQUIRED');
    }

    // With X-Admin-Passcode, writes and backup succeed cleanly
    const patchOk = await fetch(`${baseUrl}/api/models/1`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Passcode': 'integration-pass-99'
      },
      body: JSON.stringify({ country: 'Czechia' })
    });
    assert.equal(patchOk.status, 200, 'PATCH /api/models/1 succeeds with valid X-Admin-Passcode');

    const snapsOk = await fetch(`${baseUrl}/api/database/snapshots`, {
      headers: { 'X-Admin-Passcode': 'integration-pass-99' }
    });
    assert.equal(snapsOk.status, 200, 'GET /api/database/snapshots succeeds with valid X-Admin-Passcode');

  } finally {
    await stopChild(child);
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Live sister vault (MetArtArchive) serves shared core /admin, /js/app.js, studio-scoped /sw.js, and /api/system/storage without errors', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-int-metart-'));
  const dataDir = path.join(tmpRoot, 'data');
  const cacheDir = path.join(tmpRoot, 'cache');
  const configPath = path.join(tmpRoot, 'config.json');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(cacheDir, { recursive: true });

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let stderrBuf = '';

  const child = spawn(process.execPath, [path.join(ROOT, 'MetArtArchive', 'server', 'app.js')], {
    cwd: path.join(ROOT, 'MetArtArchive'),
    env: {
      ...process.env,
      APP_PORT: String(port),
      PORT: String(port),
      HOST: '127.0.0.1',
      DATA_DIR: dataDir,
      CACHE_DIR: cacheDir,
      CONFIG_PATH: configPath,
      NODE_ENV: 'test'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stderr.on('data', (chunk) => { stderrBuf += chunk.toString(); });

  try {
    const health = await waitForHealthz(baseUrl);
    assert.equal(health.status, 'ok', `MetArt healthz failed: ${stderrBuf}`);

    const adminRes = await fetch(`${baseUrl}/admin`);
    assert.equal(adminRes.status, 200, 'MetArt /admin served from shared core');
    assert.ok((await adminRes.text()).includes('adminPrefDynPortraitsEnabled'));

    const appRes = await fetch(`${baseUrl}/js/app.js`);
    assert.equal(appRes.status, 200, 'MetArt /js/app.js served from shared core');

    const swRes = await fetch(`${baseUrl}/sw.js`);
    assert.equal(swRes.status, 200);
    assert.ok((await swRes.text()).includes('cptjack-shell-metart-v2'), 'MetArt /sw.js uses metart cache key');

    const storageRes = await fetch(`${baseUrl}/api/system/storage`);
    assert.equal(storageRes.status, 200, 'MetArt /api/system/storage returns 200 (configManager fixed)');
    const storageJson = await storageRes.json();
    assert.ok(storageJson.database && storageJson.hostDrive);
  } finally {
    await stopChild(child);
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Frontend handleRoute() executes without ReferenceError across primary routes and guarantees /models renders Models Directory even under stale async races', async () => {
  const routerCode = fs.readFileSync(path.join(ROOT, 'core', 'client', 'js', 'router.js'), 'utf8');
  const appCode = fs.readFileSync(path.join(ROOT, 'core', 'client', 'js', 'app.js'), 'utf8');
  const themePrefsCode = fs.readFileSync(path.join(ROOT, 'core', 'client', 'js', 'theme_prefs.js'), 'utf8');
  const upcomingCode = fs.readFileSync(path.join(ROOT, 'core', 'client', 'js', 'upcoming_carousel.js'), 'utf8');
  const mediaPlayerCode = fs.readFileSync(path.join(ROOT, 'core', 'client', 'js', 'media_player.js'), 'utf8');
  const searchEngineCode = fs.readFileSync(path.join(ROOT, 'core', 'client', 'js', 'search_engine.js'), 'utf8');

  function makeEl(tag = 'div', id = '') {
    const classes = new Set();
    const el = {
      tagName: tag.toUpperCase(),
      id,
      innerHTML: '',
      textContent: '',
      value: '',
      style: {},
      dataset: {},
      children: [],
      attributes: new Map(),
      classList: {
        add: (...cs) => cs.forEach(c => classes.add(c)),
        remove: (...cs) => cs.forEach(c => classes.delete(c)),
        toggle: (c, force) => (force === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (force ? classes.add(c) : classes.delete(c))),
        contains: (c) => classes.has(c)
      },
      setAttribute(k, v) { this.attributes.set(k, String(v)); },
      getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; },
      hasAttribute(k) { return this.attributes.has(k); },
      removeAttribute(k) { this.attributes.delete(k); },
      addEventListener() {},
      removeEventListener() {},
      appendChild(child) { this.children.push(child); return child; },
      remove() {},
      closest() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      focus() {},
      scrollIntoView() {}
    };
    return el;
  }

  const mainContent = makeEl('main', 'appMain');
  const elementsById = new Map([['appMain', mainContent]]);
  const storageMap = new Map();

  let releaseFeaturedPromise = null;
  let delayFeaturedOnce = false;

  const mockModels = [
    { id: 1, name: 'Amber Sym', slug: 'amber-sym', set_count: 5, country: 'Czech Republic', avatar_url: '/media/avatars/amber.jpg', birthdate: '1999-04-12' },
    { id: 2, name: 'Nora Vale', slug: 'nora-vale', set_count: 3, country: 'Ukraine', avatar_url: '/media/avatars/nora.jpg', birthdate: '2000-05-10' }
  ];
  const mockSets = [
    { id: 101, set_number: 1001, title: '#1001 Debut', slug: 'debut', type: 'video', release_date: '2024-05-01', cover_image: '/media/covers/1001.jpg', video_duration: 1845, photo_count: 0, models: [mockModels[0]] },
    { id: 102, set_number: 1002, title: '#1002 Photo', slug: 'photo-set', type: 'photo', release_date: '2024-06-01', cover_image: '/media/covers/1002.jpg', video_duration: 0, photo_count: 90, models: [mockModels[1]] }
  ];

  const mockApi = {
    getStats: async () => ({ setCount: 2, modelCount: 2, videoCount: 1, photoSetCount: 1, photoCount: 90, totalDuration: 1845 }),
    getSets: async (params = {}) => {
      const filtered = params.type ? mockSets.filter(s => s.type === params.type) : mockSets;
      return { sets: filtered, total: filtered.length, page: 1, totalPages: 1 };
    },
    getModels: async () => {
      if (delayFeaturedOnce) {
        delayFeaturedOnce = false;
        await new Promise(resolve => { releaseFeaturedPromise = resolve; });
      }
      return mockModels;
    },
    getCountries: async () => [],
    getFeatured: async () => ({ sets: mockSets, models: mockModels }),
    getTags: async () => [],
    getUpcoming: async () => ({ releases: [], config: { enabled: false } }),
    getPermalinksConfig: async () => ({ mode: 'history', bases: { scenes: 'scenes', performers: 'performers' } }),
    getConfig: async () => ({ permalinks: { mode: 'history', bases: { scenes: 'scenes', performers: 'performers' } } })
  };

  const sandbox = {
    console: { log() {}, warn() {}, error() {}, info() {} },
    URL,
    URLSearchParams,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Math,
    Map,
    Set,
    RegExp,
    Promise,
    encodeURIComponent,
    decodeURIComponent,
    parseInt,
    parseFloat,
    isNaN,
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    requestAnimationFrame: (cb) => { cb(); return 1; },
    cancelAnimationFrame() {},
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => '' }),
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k)
    },
    sessionStorage: {
      getItem: () => null,
      setItem() {},
      removeItem() {}
    },
    history: {
      pushState: (_s, _t, u) => {
        const parsed = new URL(u, 'http://127.0.0.1:3000');
        sandbox.window.location.pathname = parsed.pathname;
        sandbox.window.location.search = parsed.search;
        sandbox.window.location.hash = parsed.hash;
      },
      replaceState: (_s, _t, u) => {
        const parsed = new URL(u, 'http://127.0.0.1:3000');
        sandbox.window.location.pathname = parsed.pathname;
        sandbox.window.location.search = parsed.search;
        sandbox.window.location.hash = parsed.hash;
      }
    },
    location: null,
    navigator: { userAgent: 'NodeTest', clipboard: { writeText: async () => {} } },
    document: {
      readyState: 'loading',
      title: 'InTheCrack',
      body: makeEl('body'),
      documentElement: makeEl('html'),
      head: makeEl('head'),
      getElementById: (id) => elementsById.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (tag) => makeEl(tag),
      addEventListener() {},
      removeEventListener() {}
    },
    window: null,
    API: mockApi,
    api: mockApi,
    getCountryFlagImg: () => '',
    getCountryInfo: () => ({ name: 'International', flag: '' }),
    createInTheCrackNationalityPickerHtml: () => '',
    renderWorldMapExplorer: async () => {}
  };

  sandbox.location = { origin: 'http://127.0.0.1:3000', host: '127.0.0.1:3000', port: '3000', href: 'http://127.0.0.1:3000/', pathname: '/', search: '', hash: '' };
  sandbox.innerWidth = 1440;
  sandbox.innerHeight = 900;
  sandbox.scrollTo = () => {};
  sandbox.matchMedia = () => ({ matches: false, addEventListener() {} });
  sandbox.addEventListener = () => {};
  sandbox.removeEventListener = () => {};
  sandbox.dispatchEvent = () => {};
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(routerCode, ctx);
  vm.runInContext(appCode, ctx);
  vm.runInContext(themePrefsCode, ctx);
  vm.runInContext(upcomingCode, ctx);
  vm.runInContext(mediaPlayerCode, ctx);
  vm.runInContext(searchEngineCode, ctx);

  assert.equal(typeof sandbox.window.handleRoute, 'function', 'app.js must expose window.handleRoute');
  assert.equal(typeof sandbox.window.setGalleryTheme, 'function', 'theme_prefs.js must expose window.setGalleryTheme');
  assert.equal(typeof sandbox.window.renderAdvancedSearch, 'function', 'search_engine.js must expose window.renderAdvancedSearch');
  assert.equal(typeof sandbox.window.hydrateVisibleExactDurations, 'function', 'media_player.js must expose window.hydrateVisibleExactDurations');

  // 1. Navigate to /models -> must render Models Directory (NOT Featured!)
  sandbox.window.location.pathname = '/models';
  sandbox.window.location.search = '';
  sandbox.window.location.hash = '';
  await sandbox.window.handleRoute();
  assert.ok(mainContent.innerHTML.includes('Models Directory') || mainContent.innerHTML.includes('Amber Sym'), '/models must render Models Directory');
  assert.ok(!mainContent.innerHTML.includes('Featured Archive'), '/models must never render Featured Archive');

  // 2. Navigate to /sets?type=photo -> must complete cleanly with zero ReferenceError
  sandbox.window.location.pathname = '/sets';
  sandbox.window.location.search = '?type=photo';
  sandbox.window.location.hash = '';
  await sandbox.window.handleRoute();
  assert.ok(mainContent.innerHTML.length > 50, '/sets?type=photo rendered content');

  // 3. Race test: slow /featured started first, then user clicks /models before /featured resolves
  delayFeaturedOnce = true;
  sandbox.window.location.pathname = '/featured';
  sandbox.window.location.search = '';
  sandbox.window.location.hash = '';
  const slowFeaturedPromise = sandbox.window.handleRoute();

  // Immediately navigate to /models while /featured is still awaiting API.getModels()
  sandbox.window.location.pathname = '/models';
  await sandbox.window.handleRoute();
  assert.ok(mainContent.innerHTML.includes('Amber Sym'), '/models rendered immediately');

  // Now let the stale /featured promise resolve — it MUST NOT overwrite /models!
  if (typeof releaseFeaturedPromise === 'function') releaseFeaturedPromise();
  await slowFeaturedPromise;
  assert.ok(!mainContent.innerHTML.includes('Featured Archive'), 'stale /featured must not overwrite active /models page');

  // 4. End-to-end XSS runtime test across app.js detail routes, search_engine.js, and media_player.js
  const evilImg = '<img src=x onerror=alert(1)>';
  const evilScript = '"><script>alert(1)</script>';
  const evilJsUrl = 'javascript:alert(1)';
  const xssSet = {
    id: 777,
    set_number: 777,
    title: `#777 ${evilImg}`,
    slug: 'xss-set',
    type: 'video',
    release_date: '2025-02-01',
    cover_image: evilJsUrl,
    video_duration: 620,
    photo_count: 0,
    description: evilScript,
    tags: [{ id: 1, name: `tag-${evilImg}` }],
    models: [{ id: 9, name: evilScript, slug: 'xss-model', avatar_url: evilJsUrl, country: "Czech');alert(1)//" }],
    media: [{ id: 50, type: 'video', filename: 'main.mp4', relative_path: '/media/videos/777.mp4', width: 1920, height: 1080, duration: 620 }]
  };
  const xssModel = {
    id: 9,
    name: evilScript,
    slug: 'xss-model',
    country: "Czech');alert(1)//",
    aliases: evilImg,
    bio: evilScript,
    avatar_url: evilJsUrl,
    banner_url: evilJsUrl,
    birthdate: '1999-01-01',
    sets: [xssSet]
  };
  mockApi.getSet = async () => xssSet;
  mockApi.getModel = async () => xssModel;
  mockApi.getItcSamples = async () => ({
    samples: [{ index: 1, url: evilJsUrl, cdnUrl: evilJsUrl }]
  });
  mockApi.getItcChapters = async () => ({
    totalDuration: 620,
    clips: [{ scene: 1, clip: 1, startSeconds: 10, duration: 620, title: evilScript, description: evilImg, contactSheetUrl: evilJsUrl }]
  });

  // Set detail view
  sandbox.window.location.pathname = '/sets/xss-set';
  sandbox.window.location.search = '';
  sandbox.window.location.hash = '';
  await sandbox.window.handleRoute();
  for (const leak of ['<img src=x onerror', '<script>alert(1)', 'javascript:alert(1)', "Czech');alert(1)"]) {
    assert.ok(!mainContent.innerHTML.includes(leak), `set detail leaked unescaped payload: ${leak}`);
  }

  // Model detail view
  sandbox.window.location.pathname = '/models/xss-model';
  await sandbox.window.handleRoute();
  for (const leak of ['<img src=x onerror', '<script>alert(1)', 'javascript:alert(1)', "Czech');alert(1)"]) {
    assert.ok(!mainContent.innerHTML.includes(leak), `model detail leaked unescaped payload: ${leak}`);
  }

  // media_player.js preview stills + chapters
  const stillsEl = makeEl('div', 'itcPreviewStillsGrid_777');
  const chBarEl = makeEl('div', 'itcChaptersBarContainer_777');
  const chDrawerEl = makeEl('div', 'itcChaptersDrawerContainer_777');
  elementsById.set('itcPreviewStillsGrid_777', stillsEl);
  elementsById.set('itcChaptersBarContainer_777', chBarEl);
  elementsById.set('itcChaptersDrawerContainer_777', chDrawerEl);
  await sandbox.window.loadSetPreviewStills(777);
  await sandbox.window.loadSetPlayerChapters(777, 620);
  const mediaHtml = `${stillsEl.innerHTML}\n${chBarEl.innerHTML}\n${chDrawerEl.innerHTML}`;
  for (const leak of ['<img src=x onerror', '<script>alert(1)', 'javascript:alert(1)']) {
    assert.ok(!mediaHtml.includes(leak), `media_player leaked unescaped payload: ${leak}`);
  }

  // admin.js table & drawer XSS check
  const adminCode = fs.readFileSync(path.join(ROOT, 'core', 'client', 'js', 'admin.js'), 'utf8');
  const adminTbody = makeEl('tbody', 'adminPathsTbody');
  const drawerBody = makeEl('div', 'drawerBody');
  const adminEls = new Map([
    ['adminPathsTbody', adminTbody],
    ['drawerBody', drawerBody],
    ['drawerTitle', makeEl('div', 'drawerTitle')],
    ['drawerSubtitle', makeEl('div', 'drawerSubtitle')],
    ['drawerSaveBtn', makeEl('button', 'drawerSaveBtn')],
    ['quickEditOverlay', makeEl('div', 'quickEditOverlay')],
    ['quickEditDrawer', makeEl('div', 'quickEditDrawer')],
    ['adminToast', makeEl('div', 'adminToast')]
  ]);
  const adminSandbox = {
    console: { log() {}, warn() {}, error() {} },
    URL,
    URLSearchParams,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Math,
    Map,
    Set,
    Promise,
    encodeURIComponent,
    parseInt,
    parseFloat,
    isNaN,
    setTimeout: () => 1,
    clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { port: '3000', host: '127.0.0.1:3000', pathname: '/admin', search: '', hash: '' },
    fetch: async (url) => {
      if (url === '/api/config') {
        return {
          json: async () => ({
            mediaPaths: [{ id: "id');alert(1)//", name: evilImg, path: "C:\\evil\\');alert(1)//", enabled: true, watch: false }]
          })
        };
      }
      return { ok: true, json: async () => ({ connectedVolumes: [], snapshots: [] }) };
    },
    document: {
      getElementById: (id) => adminEls.get(id) || null,
      querySelectorAll: () => [],
      addEventListener() {}
    },
    window: null
  };
  adminSandbox.window = adminSandbox;
  vm.runInNewContext(adminCode, adminSandbox);
  await adminSandbox.window.loadStorageData();
  await adminSandbox.window.openModelQuickEdit.call(adminSandbox.window, 'xss-model').catch(() => {});
  // Seed cached set & invoke openSetQuickEdit
  adminSandbox.window._cachedSetsMap = new Map([['777', xssSet]]);
  await adminSandbox.window.openSetQuickEdit(777);
  const combinedAdminHtml = `${adminTbody.innerHTML}\n${drawerBody.innerHTML}`;
  for (const leak of ["id');alert(1)", "C:\\evil\\');alert(1)", '<img src=x onerror', '<script>alert(1)', 'javascript:alert(1)']) {
    assert.ok(!combinedAdminHtml.includes(leak), `admin.js leaked unescaped payload: ${leak}`);
  }
});

test('API client retries transient Failed to fetch errors and renderHome recovers without crashing', async () => {
  const vm = require('node:vm');
  const apiCode = fs.readFileSync(path.join(ROOT, 'core', 'client', 'js', 'api.js'), 'utf8');
  let callCount = 0;

  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    URLSearchParams,
    Error,
    TypeError,
    Promise,
    setTimeout: (fn) => { fn(); return 1; },
    encodeURIComponent,
    fetch: async (url) => {
      callCount += 1;
      if (callCount === 1) {
        throw new TypeError('Failed to fetch');
      }
      return {
        ok: true,
        status: 200,
        headers: { get: (h) => (String(h).toLowerCase() === 'content-type' ? 'application/json' : null) },
        json: async () => ([{ id: 1, title: 'Recovered Release', slug: 'recovered-release', url }])
      };
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    window: null
  };
  sandbox.window = sandbox;
  vm.runInNewContext(apiCode, sandbox);

  const res = await sandbox.window.API.getSets({ type: 'video', limit: 5 });
  assert.equal(callCount, 2, 'API.getSets should retry once after transient TypeError: Failed to fetch');
  assert.equal(res.length, 1);
  assert.equal(res[0].slug, 'recovered-release');

  const appCode = fs.readFileSync(path.join(ROOT, 'core', 'client', 'js', 'app.js'), 'utf8');
  assert.ok(appCode.includes("API.getSets({ type: 'video', limit: 5 }).catch("), 'renderHome must guard parallel getSets calls');
  assert.ok(appCode.includes('Retry Loading Vault'), 'renderHome must offer a recovery retry action when offline');
});

test('Assistant drawer slash autocomplete UI, keyboard controls, and allowlisted action dispatcher execute safely', async () => {
  const drawerCode = fs.readFileSync(path.join(ROOT, 'scripts', 'assistant_drawer.js'), 'utf8');
  const elementsById = new Map();
  let appendedNodes = [];
  let navigatedTo = null;
  let switchedTheme = null;
  let fetchCalls = [];

  function makeDomEl(tag = 'div', id = '') {
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      id,
      _innerHTML: '',
      textContent: '',
      value: '',
      hidden: false,
      disabled: false,
      style: {},
      scrollHeight: 40,
      scrollTop: 0,
      children: [],
      attributes: new Map(),
      classList: {
        add: (...cs) => cs.forEach(c => classes.add(c)),
        remove: (...cs) => cs.forEach(c => classes.delete(c)),
        toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (f ? classes.add(c) : classes.delete(c))),
        contains: (c) => classes.has(c)
      },
      setAttribute(k, v) { this.attributes.set(k, String(v)); },
      getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; },
      removeAttribute(k) { this.attributes.delete(k); },
      addEventListener(evt, fn) {
        if (!listeners.has(evt)) listeners.set(evt, []);
        listeners.get(evt).push(fn);
      },
      dispatch(evt, eventObj = {}) {
        const list = listeners.get(evt) || [];
        list.forEach(fn => fn({ preventDefault() {}, stopPropagation() {}, target: el, ...eventObj }));
      },
      appendChild(child) {
        this.children.push(child);
        if (child.id) elementsById.set(child.id, child);
        return child;
      },
      querySelector(sel) {
        if (sel.startsWith('#')) return elementsById.get(sel.slice(1)) || null;
        return null;
      },
      querySelectorAll() { return []; },
      closest() { return null; },
      focus() {},
      setSelectionRange() {},
      scrollIntoView() {}
    };
    Object.defineProperty(el, 'innerHTML', {
      get() { return el._innerHTML; },
      set(val) {
        el._innerHTML = String(val);
        // Index any mounted child ids from drawer template
        const idMatches = String(val).matchAll(/id="([a-zA-Z0-9_-]+)"/g);
        for (const m of idMatches) {
          if (!elementsById.has(m[1])) {
            const subTag = m[1] === 'vaInput' ? 'textarea' : m[1] === 'vaComposer' ? 'form' : 'div';
            elementsById.set(m[1], makeDomEl(subTag, m[1]));
          }
        }
      }
    });
    return el;
  }

  const storage = new Map();
  const bodyEl = makeDomEl('body');
  const headEl = makeDomEl('head');
  const docEl = makeDomEl('html');
  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    JSON,
    Math,
    Promise,
    setTimeout: (fn) => { fn(); return 1; },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    fetch: async (url, opts) => {
      fetchCalls.push({ url, opts });
      if (url === '/api/chat/status') {
        return {
          ok: true,
          json: async () => ({
            vaultId: 'itc',
            studioName: 'InTheCrack',
            geminiAvailable: false,
            labels: {
              releaseSingular: 'set',
              releasePlural: 'sets',
              performerSingular: 'model',
              performerPlural: 'models'
            },
            suggestionSeed: {
              performers: [
                { name: 'Luxe La Fox', slug: 'luxe-la-fox', country: 'United States', releaseCount: 7 },
                { name: 'Elena Vance', slug: 'elena-vance', country: 'Czechia', releaseCount: 5 }
              ],
              tags: [{ name: 'Outdoor', count: 12 }],
              locations: [{ name: 'Prague', count: 8 }]
            },
            commands: [
              { name: 'bust', aliases: ['cup'], syntax: '/bust <cup>', example: '/bust D+', category: 'Attributes', requiresArg: true, description: 'Search by cup size' },
              { name: 'whois', aliases: ['bio'], syntax: '/whois <name>', example: '/whois Elena Vance', category: 'Discovery', requiresArg: true, description: 'Performer dossier' },
              { name: 'open', aliases: ['go'], syntax: '/open <destination|model name>', example: '/open Luxe La Fox', category: 'Navigation', requiresArg: true, description: 'Open model page or view' },
              { name: 'stats', aliases: [], syntax: '/stats', example: '/stats', category: 'Discovery', requiresArg: false, description: 'Vault stats' }
            ]
          })
        };
      }
      if (String(url).startsWith('/api/chat/suggestions')) {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            performers: [
              { name: 'Luxe La Fox', slug: 'luxe-la-fox', country: 'United States', releaseCount: 7 }
            ],
            tags: [{ name: 'Outdoor', count: 12 }],
            locations: [{ name: 'Prague', count: 8 }]
          })
        };
      }
      return {
        ok: true,
        json: async () => ({
          ok: true,
          engine: 'offline',
          commandUsed: '/open',
          reply: 'Opening **World Map**.',
          cards: [],
          actions: [{ type: 'navigate', target: '#/map', label: 'Opened World Map' }]
        })
      };
    },
    document: {
      readyState: 'complete',
      title: 'InTheCrack',
      body: {
        appendChild: (node) => {
          appendedNodes.push(node);
          if (node.id) elementsById.set(node.id, node);
          return node;
        },
        classList: bodyEl.classList
      },
      head: headEl,
      documentElement: docEl,
      getElementById: (id) => elementsById.get(id) || null,
      createElement: (tag) => makeDomEl(tag),
      addEventListener() {}
    },
    location: { hash: '#/' },
    innerWidth: 1280,
    StudioRouter: { navigate: (target) => { navigatedTo = target; } },
    setGalleryTheme: (theme) => { switchedTheme = theme; },
    window: null
  };
  sandbox.window = sandbox;
  vm.runInContext(drawerCode, vm.createContext(sandbox));
  await new Promise(r => setTimeout(r, 15));

  assert.equal(typeof sandbox.window.ArchiveAssistant.dispatchActions, 'function');
  assert.ok(sandbox.window.ArchiveAssistant.getCommands().some(c => c.name === 'bust'));

  // Typing '/' opens slash menu, Tab fills command + trailing space
  const input = elementsById.get('vaInput');
  const slashMenu = elementsById.get('vaSlashMenu');
  input.value = '/bu';
  input.dispatch('input');
  assert.equal(slashMenu.hidden, false, 'typing /bu opens slash menu');
  assert.ok(slashMenu.innerHTML.includes('/bust'), 'slash menu filters to /bust');

  input.dispatch('keydown', { key: 'Tab' });
  assert.equal(input.value, '/bust ', 'Tab fills /bust with space for argument entry');
  assert.equal(slashMenu.hidden, true, 'Tab dismisses slash menu');

  // Strict allowlist verification in dispatchActions
  sandbox.window.ArchiveAssistant.dispatchActions([
    { type: 'navigate', target: '#/admin' },
    { type: 'navigate', target: 'javascript:alert(1)' },
    { type: 'set_theme', theme: 'theme-evil-hack' }
  ]);
  assert.equal(navigatedTo, null, 'dispatchActions blocks restricted #/admin and javascript: routes');
  assert.equal(switchedTheme, null, 'dispatchActions blocks unallowlisted themes');

  sandbox.window.ArchiveAssistant.dispatchActions([
    { type: 'navigate', target: '#/map' },
    { type: 'set_theme', theme: 'theme-fluent-dark' }
  ]);
  assert.equal(navigatedTo, '#/map', 'dispatchActions navigates valid #/ routes via StudioRouter');
  assert.equal(switchedTheme, 'theme-fluent-dark', 'dispatchActions applies allowlisted themes');

  // Dedicated Ollama settings panel: tabs, model selection, temperature/top-p sliders, reset & persistence
  const settingsBtn = elementsById.get('vaSettingsBtn');
  const ollamaPanel = elementsById.get('vaOllamaSettingsPanel');
  const generalPane = elementsById.get('vaSettingsGeneralPane');
  const ollamaTab = elementsById.get('vaSettingsTabOllama');
  const endpointInput = elementsById.get('vaOllamaEndpointInput');
  const modelSelect = elementsById.get('vaOllamaModelSelect');
  const modelInput = elementsById.get('vaOllamaModelInput');
  const tempSlider = elementsById.get('vaOllamaTemperatureSlider');
  const tempVal = elementsById.get('vaOllamaTemperatureValue');
  const topPSlider = elementsById.get('vaOllamaTopPSlider');
  const topPVal = elementsById.get('vaOllamaTopPValue');
  const resetBtn = elementsById.get('vaOllamaResetBtn');

  assert.ok(ollamaPanel && ollamaTab && endpointInput && modelSelect && tempSlider && topPSlider && resetBtn, 'all dedicated Ollama settings controls mount');
  settingsBtn.dispatch('click');
  ollamaTab.dispatch('click');
  assert.equal(ollamaPanel.hidden, false, 'clicking Local Ollama tab reveals Ollama settings panel');
  assert.equal(generalPane.hidden, true, 'General pane hides when Ollama tab is active');
  assert.ok(modelSelect.innerHTML.includes('llama3') && modelSelect.innerHTML.includes('mistral'), 'model dropdown includes llama3 and mistral presets');

  endpointInput.value = 'http://127.0.0.1:11434';
  endpointInput.dispatch('input');
  modelSelect.value = 'mistral';
  modelSelect.dispatch('change');
  tempSlider.value = '1.25';
  tempSlider.dispatch('input');
  topPSlider.value = '0.75';
  topPSlider.dispatch('input');

  const updatedModules = sandbox.window.ArchiveAssistant.getModules();
  assert.equal(updatedModules.ollamaEndpoint, 'http://127.0.0.1:11434');
  assert.equal(updatedModules.ollamaModel, 'mistral');
  assert.equal(modelInput.value, 'mistral', 'model dropdown syncs model tag input');
  assert.equal(updatedModules.ollamaTemperature, 1.25);
  assert.equal(updatedModules.ollamaTopP, 0.75);
  assert.ok(tempVal.textContent.includes('1.25'), 'temperature readout updates live');
  assert.equal(topPVal.textContent, '0.75', 'top-p readout updates live');

  const persisted = JSON.parse(storage.get('cptjack_chat_modules_itc_v1'));
  assert.equal(persisted.ollamaModel, 'mistral', 'persists selected Ollama model to localStorage');
  assert.equal(persisted.ollamaTemperature, 1.25, 'persists temperature to localStorage');
  assert.equal(persisted.ollamaTopP, 0.75, 'persists top-p to localStorage');

  resetBtn.dispatch('click');
  const afterReset = sandbox.window.ArchiveAssistant.getModules();
  assert.equal(afterReset.ollamaEndpoint, 'http://localhost:11434');
  assert.equal(afterReset.ollamaModel, 'llama3:8b');
  assert.equal(afterReset.ollamaTemperature, 0.7);
  assert.equal(afterReset.ollamaTopP, 0.9);

  // Quick-action prompt chips: Summarize Archive Tags & Generate Performer Bio (with route awareness)
  const quickActionsBar = elementsById.get('vaQuickActions');
  const tagChip = elementsById.get('vaQuickTagSummaryBtn');
  const bioChip = elementsById.get('vaQuickPerformerBioBtn');
  assert.ok(quickActionsBar && tagChip && bioChip, 'quick-action prompt chips mount in the Assistant Drawer');

  const chatCallCountBefore = fetchCalls.filter(c => c.url === '/api/chat').length;
  tagChip.dispatch('click');
  await new Promise(r => setTimeout(r, 15));
  const afterTagCalls = fetchCalls.filter(c => c.url === '/api/chat');
  assert.equal(afterTagCalls.length, chatCallCountBefore + 1, 'clicking Summarize Tags chip dispatches /api/chat');
  const tagPayload = JSON.parse(afterTagCalls[afterTagCalls.length - 1].opts.body);
  assert.equal(tagPayload.message, 'Summarize archive tags', 'Summarize Tags chip sends expected prompt');

  // Default performer bio prompt when on home route
  bioChip.dispatch('click');
  await new Promise(r => setTimeout(r, 15));
  const afterTopBioCalls = fetchCalls.filter(c => c.url === '/api/chat');
  assert.equal(afterTopBioCalls.length, chatCallCountBefore + 2, 'clicking Performer Bio chip dispatches /api/chat');
  const topBioPayload = JSON.parse(afterTopBioCalls[afterTopBioCalls.length - 1].opts.body);
  assert.ok(/performer biography/i.test(topBioPayload.message), 'Performer Bio chip sends biography prompt');

  // Context-aware performer bio prompt when viewing a specific performer route
  sandbox.location.hash = '#/models/elena-vance';
  sandbox.window.ArchiveAssistant.open();
  bioChip.dispatch('click');
  await new Promise(r => setTimeout(r, 15));
  const afterRouteBioCalls = fetchCalls.filter(c => c.url === '/api/chat');
  const routeBioPayload = JSON.parse(afterRouteBioCalls[afterRouteBioCalls.length - 1].opts.body);
  assert.equal(routeBioPayload.message, 'Generate a performer biography for Elena Vance', 'Performer Bio chip targets currently viewed performer from route');

  // Write suggestions & Tab autocomplete for /open <Model Name> and natural-language prompts
  const inlineTabHint = elementsById.get('vaInlineTabHint');
  assert.ok(inlineTabHint, 'inline Tab autocomplete hint mounts');

  input.value = '/open Lux';
  input.dispatch('input');
  assert.equal(slashMenu.hidden, false, 'typing /open Lux opens model argument suggestions');
  assert.ok(slashMenu.innerHTML.includes('/open Luxe La Fox'), 'suggests /open Luxe La Fox');
  assert.equal(inlineTabHint.hidden, false, 'inline Tab hint shows completion preview');

  input.dispatch('keydown', { key: 'Tab' });
  assert.equal(input.value, '/open Luxe La Fox', 'Tab autocompletes /open Luxe La Fox');
  assert.equal(slashMenu.hidden, true, 'Tab closes suggestions after completing');

  // Natural-language write suggestions + Tab autocomplete
  input.value = 'Sum';
  input.dispatch('input');
  assert.equal(slashMenu.hidden, false, 'typing Sum shows write suggestions');
  assert.ok(slashMenu.innerHTML.includes('Summarize archive tags'), 'suggests Summarize archive tags');
  input.dispatch('keydown', { key: 'Tab' });
  assert.equal(input.value, 'Summarize archive tags', 'Tab autocompletes write suggestion');

  input.value = 'open Lux';
  input.dispatch('input');
  assert.equal(slashMenu.hidden, false, 'typing open Lux shows natural-language model open suggestion');
  assert.ok(slashMenu.innerHTML.includes('open Luxe La Fox'), 'suggests open Luxe La Fox');
  input.dispatch('keydown', { key: 'Tab' });
  assert.equal(input.value, 'open Luxe La Fox', 'Tab autocompletes natural-language open Luxe La Fox');

  // Local Qwen3-TTS settings tab & persistence
  const ttsTab = elementsById.get('vaSettingsTabTts');
  const ttsPanel = elementsById.get('vaTtsSettingsPanel');
  const ttsEndpointInput = elementsById.get('vaTtsEndpointInput');
  const ttsVoiceSelect = elementsById.get('vaTtsVoiceSelect');
  const ttsSpeedSlider = elementsById.get('vaTtsSpeedSlider');
  const ttsAutoReadToggle = elementsById.get('vaTtsAutoReadToggle');
  assert.ok(ttsTab && ttsPanel && ttsEndpointInput && ttsVoiceSelect && ttsSpeedSlider && ttsAutoReadToggle, 'Local TTS settings tab controls mount');

  ttsTab.dispatch('click');
  assert.equal(ttsPanel.hidden, false, 'clicking Local TTS tab reveals TTS settings panel');
  assert.equal(ollamaPanel.hidden, true, 'Ollama panel hides when Local TTS tab is active');

  ttsEndpointInput.value = 'http://127.0.0.1:8880';
  ttsEndpointInput.dispatch('input');
  ttsVoiceSelect.value = 'Serena';
  ttsVoiceSelect.dispatch('change');
  ttsSpeedSlider.value = '1.2';
  ttsSpeedSlider.dispatch('input');
  ttsAutoReadToggle.checked = true;
  ttsAutoReadToggle.dispatch('change');

  const ttsMods = sandbox.window.ArchiveAssistant.getModules();
  assert.equal(ttsMods.ttsEndpoint, 'http://127.0.0.1:8880');
  assert.equal(ttsMods.ttsVoice, 'Serena');
  assert.equal(ttsMods.ttsSpeed, 1.2);
  assert.equal(ttsMods.ttsAutoRead, true);

  // Aliases tab: add custom alias, verify persistence & live / autocomplete + removal
  const aliasesTab = elementsById.get('vaSettingsTabAliases');
  const aliasesPanel = elementsById.get('vaAliasesSettingsPanel');
  const aliasFromInput = elementsById.get('vaAliasFromInput');
  const aliasToInput = elementsById.get('vaAliasToInput');
  const aliasAddBtn = elementsById.get('vaAliasAddBtn');
  const aliasesList = elementsById.get('vaAliasesList');
  assert.ok(aliasesTab && aliasesPanel && aliasFromInput && aliasToInput && aliasAddBtn && aliasesList, 'Aliases tab controls mount');

  aliasesTab.dispatch('click');
  assert.equal(aliasesPanel.hidden, false, 'clicking Aliases tab reveals Aliases settings panel');
  assert.equal(ttsPanel.hidden, true, 'Local TTS panel hides when Aliases tab is active');

  aliasFromInput.value = '/m';
  aliasToInput.value = '/open';
  aliasAddBtn.dispatch('click');
  assert.ok(aliasesList.innerHTML.includes('/m') && aliasesList.innerHTML.includes('/open'), 'custom alias renders in Aliases list');
  assert.equal(sandbox.window.ArchiveAssistant.getModules().customAliases[0]?.alias, '/m');

  // Custom alias participates in argument autocomplete ("/m Lux" -> "/m Luxe La Fox")
  input.value = '/m Lux';
  input.dispatch('input');
  assert.equal(slashMenu.hidden, false, 'typing custom alias /m Lux shows performer suggestions');
  assert.ok(slashMenu.innerHTML.includes('/m Luxe La Fox'), 'custom alias preserves alias prefix in suggestion');

  // Per-message Speak button renders on assistant replies
  const messagesEl = elementsById.get('vaMessages');
  assert.ok(messagesEl.innerHTML.includes('va-speak-btn'), 'assistant messages render per-message Speak button');

  // Remove custom alias cleanly
  assert.equal(sandbox.window.ArchiveAssistant.removeCustomAlias(0), true);
  assert.equal(sandbox.window.ArchiveAssistant.getModules().customAliases.length, 0);

  // Route-aware quick-action prompt chips, Shift-click edit mode, and Options > Chips tab
  const chipsTab = elementsById.get('vaSettingsTabChips');
  const chipsPanel = elementsById.get('vaChipsSettingsPanel');
  const chipLabelInput = elementsById.get('vaChipLabelInput');
  const chipPromptInput = elementsById.get('vaChipPromptInput');
  const chipScopeSelect = elementsById.get('vaChipScopeSelect');
  const chipAddBtn = elementsById.get('vaChipAddBtn');
  const chipsCustomList = elementsById.get('vaChipsCustomList');
  const chipsPresetsList = elementsById.get('vaChipsPresetsList');
  const chipsResetBtn = elementsById.get('vaChipsResetBtn');
  assert.ok(
    chipsTab && chipsPanel && chipLabelInput && chipPromptInput && chipScopeSelect && chipAddBtn && chipsCustomList && chipsPresetsList && chipsResetBtn,
    'Options > Chips tab controls mount'
  );

  // Contextual chips adapt per active route
  sandbox.location.hash = '#/models/luxe-la-fox';
  sandbox.window.ArchiveAssistant.open();
  let activeChips = sandbox.window.ArchiveAssistant.getActiveQuickChips();
  assert.ok(activeChips.some(c => c.id === 'performer-bio' && c.label === 'Bio: Luxe La Fox'), 'performer route includes Bio: Luxe La Fox');
  assert.ok(activeChips.some(c => c.prompt === '/releases Luxe La Fox'), 'performer route includes /releases contextual chip');
  assert.ok(activeChips.some(c => c.prompt === '/costars Luxe La Fox'), 'performer route includes /costars contextual chip');
  assert.ok(activeChips.some(c => c.prompt === '/collections of Luxe La Fox'), 'performer route includes /collections contextual chip');
  assert.ok(activeChips.some(c => c.id === 'vault-stats' && c.prompt === '/stats'), 'includes expanded Vault Stats preset');
  assert.ok(activeChips.some(c => c.id === 'archive-gaps' && c.prompt === '/gaps'), 'includes expanded Archive Gaps preset');

  sandbox.location.hash = '#/sets?type=photo';
  sandbox.window.ArchiveAssistant.open();
  activeChips = sandbox.window.ArchiveAssistant.getActiveQuickChips();
  assert.ok(activeChips.some(c => c.prompt === '/random photo'), 'photo sets route includes Random Photo contextual chip');

  sandbox.location.hash = '#/sets?type=video';
  sandbox.window.ArchiveAssistant.open();
  activeChips = sandbox.window.ArchiveAssistant.getActiveQuickChips();
  assert.ok(activeChips.some(c => c.prompt === '/random video'), 'videos route includes Random Video contextual chip');
  assert.ok(activeChips.some(c => c.prompt === '/top releases'), 'videos route includes Top Releases contextual chip');

  sandbox.location.hash = '#/map';
  sandbox.window.ArchiveAssistant.open();
  activeChips = sandbox.window.ArchiveAssistant.getActiveQuickChips();
  assert.ok(activeChips.some(c => c.prompt === '/locations'), 'map route includes Top Locations contextual chip');

  sandbox.location.hash = '#/models';
  sandbox.window.ArchiveAssistant.open();
  activeChips = sandbox.window.ArchiveAssistant.getActiveQuickChips();
  assert.ok(activeChips.some(c => c.prompt === '/top performers'), 'models index route includes Top Performers contextual chip');

  sandbox.location.hash = '#/sets/2096-luxe-la-fox';
  sandbox.window.ArchiveAssistant.open();
  activeChips = sandbox.window.ArchiveAssistant.getActiveQuickChips();
  assert.ok(activeChips.some(c => c.prompt === '/search 2096 Luxe La Fox'), 'release detail route includes Similar Sets contextual chip');

  // Shift-click loads chip prompt into #vaInput without calling /api/chat
  const chatCountBeforeShift = fetchCalls.filter(c => c.url === '/api/chat').length;
  input.value = '';
  tagChip.dispatch('click', { shiftKey: true });
  await new Promise(r => setTimeout(r, 10));
  assert.equal(input.value, 'Summarize archive tags', 'Shift-click loads chip prompt into composer input');
  assert.equal(fetchCalls.filter(c => c.url === '/api/chat').length, chatCountBeforeShift, 'Shift-click does not send /api/chat immediately');

  // Options > Chips tab: add custom chips (always & performer-only with {performer} substitution), persist, toggle presets, remove & reset
  chipsTab.dispatch('click');
  assert.equal(chipsPanel.hidden, false, 'clicking Chips tab reveals Chips settings panel');
  assert.equal(aliasesPanel.hidden, true, 'Aliases panel hides when Chips tab is active');
  assert.ok(chipsPresetsList.innerHTML.includes('Vault Stats') && chipsPresetsList.innerHTML.includes('Archive Gaps'), 'built-in preset toggles render in Chips panel');

  chipLabelInput.value = 'Czech 2025';
  chipPromptInput.value = '/search Czechia --year 2025';
  chipScopeSelect.value = 'always';
  chipAddBtn.dispatch('click');

  chipLabelInput.value = 'Compare {performer}';
  chipPromptInput.value = '/compare {performer} & Elena Vance';
  chipScopeSelect.value = 'performer';
  chipAddBtn.dispatch('click');

  assert.equal(sandbox.window.ArchiveAssistant.getModules().customChips.length, 2, 'saves both custom chips');
  assert.ok(chipsCustomList.innerHTML.includes('Czech 2025'), 'custom chip renders in Chips list');

  // On home route, only 'always' custom chip appears
  sandbox.location.hash = '#/';
  sandbox.window.ArchiveAssistant.open();
  activeChips = sandbox.window.ArchiveAssistant.getActiveQuickChips();
  assert.ok(activeChips.some(c => c.label === 'Czech 2025'), 'always-scoped custom chip renders on home route');
  assert.ok(!activeChips.some(c => c.prompt.includes('/compare ')), 'performer-only custom chip hides outside performer pages');

  // On performer route, {performer} substitutes cleanly in label & prompt
  sandbox.location.hash = '#/models/luxe-la-fox';
  sandbox.window.ArchiveAssistant.open();
  activeChips = sandbox.window.ArchiveAssistant.getActiveQuickChips();
  assert.ok(
    activeChips.some(c => c.label === 'Compare Luxe La Fox' && c.prompt === '/compare Luxe La Fox & Elena Vance'),
    'performer-scoped custom chip substitutes {performer} on performer pages'
  );

  // Toggle a built-in preset off and verify persistence + removal from active bar
  sandbox.window.ArchiveAssistant.togglePresetChip('archive-gaps', false);
  activeChips = sandbox.window.ArchiveAssistant.getActiveQuickChips();
  assert.ok(!activeChips.some(c => c.id === 'archive-gaps'), 'disabling Archive Gaps hides it from active chip bar');
  const persistedChips = JSON.parse(storage.get('cptjack_chat_modules_itc_v1'));
  assert.equal(persistedChips.customChips.length, 2, 'persists customChips to localStorage');
  assert.ok(persistedChips.disabledQuickActionIds.includes('archive-gaps'), 'persists disabledQuickActionIds to localStorage');

  // Remove one custom chip and then Reset Defaults
  assert.equal(sandbox.window.ArchiveAssistant.removeCustomChip(0), true);
  assert.equal(sandbox.window.ArchiveAssistant.getModules().customChips.length, 1);
  chipsResetBtn.dispatch('click');
  assert.equal(sandbox.window.ArchiveAssistant.getModules().customChips.length, 0, 'Reset Defaults clears custom chips');
  assert.equal(sandbox.window.ArchiveAssistant.getModules().disabledQuickActionIds.length, 0, 'Reset Defaults re-enables all built-in presets');
  assert.ok(sandbox.window.ArchiveAssistant.getActiveQuickChips().some(c => c.id === 'archive-gaps'), 'Archive Gaps returns after Reset Defaults');

  // Categorized Quick Actions groups & expand toggle (matching Quick Vault Search)
  const groups = sandbox.window.ArchiveAssistant.getQuickChipGroups();
  assert.ok(groups.some(g => g.id === 'context' && g.label === 'This Page'), 'groups performer context chips under This Page');
  assert.ok(groups.some(g => g.id === 'insights' && g.label === 'Insights'), 'groups insight presets under Insights');
  assert.ok(groups.some(g => g.id === 'discover' && g.label === 'Discover'), 'groups discovery presets under Discover');
  assert.ok(groups.some(g => g.id === 'admin' && g.label === 'Admin & Sync'), 'groups slash command chips under Admin & Sync');
  assert.ok(quickActionsBar.innerHTML.includes('data-va-quick-category="context"'), 'renders categorized This Page group in #vaQuickActions');
  assert.ok(quickActionsBar.innerHTML.includes('data-va-quick-category="admin"'), 'renders categorized Admin & Sync group in #vaQuickActions');
  assert.ok(quickActionsBar.innerHTML.includes('/audit'), 'surfaces /audit chip directly in #vaQuickActions');
  assert.ok(quickActionsBar.innerHTML.includes('data-va-quick-expand'), 'renders Categories expand toggle button');
  sandbox.window.ArchiveAssistant.setQuickActionsExpanded(true);
  assert.ok(quickActionsBar.innerHTML.includes('Compact'), 'expanded Quick Actions bar switches toggle label to Compact');
  sandbox.window.ArchiveAssistant.setQuickActionsExpanded(false);

  // Release route surfaces contextual clip navigation command chips
  sandbox.location.hash = '#/sets/2096-luxe-la-fox';
  sandbox.window.ArchiveAssistant.open();
  {
    const releaseChips = sandbox.window.ArchiveAssistant.getActiveQuickChips();
    assert.ok(releaseChips.some(c => c.prompt === '/nextclip'), 'release detail route includes /nextclip quick chip');
    assert.ok(releaseChips.some(c => c.prompt === '/prevclip'), 'release detail route includes /prevclip quick chip');
  }

  // Categorized Quick Discover sections in empty state (including Admin & Sync, Scenes & Clips, Performer Attributes, Voice & Controls)
  sandbox.window.ArchiveAssistant.clearHistory();
  const discoverCats = sandbox.window.ArchiveAssistant.getDiscoverCategories();
  assert.ok(discoverCats.some(c => c.id === 'insights' && c.label === 'Catalog & Insights'), 'empty state exposes Catalog & Insights category');
  assert.ok(discoverCats.some(c => c.id === 'shortcuts' && c.label === 'Studio Shortcuts'), 'empty state exposes Studio Shortcuts category');
  {
    const adminCat = discoverCats.find(c => c.id === 'cmd-admin' && c.label === 'Admin & Sync');
    const scenesCat = discoverCats.find(c => c.id === 'cmd-scenes' && c.label === 'Scenes & Clips');
    const attrsCat = discoverCats.find(c => c.id === 'cmd-attributes' && c.label === 'Performer Attributes');
    const controlsCat = discoverCats.find(c => c.id === 'cmd-controls' && c.label === 'Voice & Controls');
    assert.ok(adminCat, 'empty state exposes Admin & Sync command category');
    assert.ok(adminCat.items.some(i => i.prompt === '/audit' && i.execMode === 'run'), 'Admin & Sync includes /audit run chip');
    assert.ok(adminCat.items.some(i => i.prompt === '/posture' && i.execMode === 'run'), 'Admin & Sync includes /posture run chip');
    assert.ok(adminCat.items.some(i => i.prompt === '/cache status' && i.execMode === 'run'), 'Admin & Sync includes safe /cache status chip');
    assert.ok(adminCat.items.some(i => i.prompt === '/sync status' && i.execMode === 'run'), 'Admin & Sync includes safe /sync status chip');
    assert.ok(adminCat.items.some(i => i.prompt === '/dlq status' && i.execMode === 'run'), 'Admin & Sync includes safe /dlq status chip');
    assert.ok(adminCat.items.some(i => i.prompt === '/admin' && i.execMode === 'run'), 'Admin & Sync includes /admin chip');
    assert.ok(scenesCat && scenesCat.items.some(i => i.prompt === '/scene ' && i.execMode === 'prefill'), 'Scenes & Clips includes /scene prefill chip');
    assert.ok(attrsCat && attrsCat.items.some(i => i.prompt === '/bust ' && i.execMode === 'prefill'), 'Performer Attributes includes /bust prefill chip');
    assert.ok(controlsCat && controlsCat.items.some(i => i.prompt === '/help' && i.execMode === 'run'), 'Voice & Controls includes /help chip');

    assert.ok(messagesEl.innerHTML.includes('va-discover-sections'), 'empty state renders categorized Quick Discover sections');
    assert.ok(messagesEl.innerHTML.includes('data-va-discover-cat="cmd-admin"'), 'empty state renders Admin & Sync command pill section');
    assert.ok(messagesEl.innerHTML.includes('data-va-discover-more="insights"'), 'empty state renders Show more toggle for categories exceeding default limit');
    assert.ok(messagesEl.innerHTML.includes('data-va-discover-more="cmd-admin"'), 'empty state renders Show more toggle for Admin & Sync');

    // Prefill command chip loads into composer with trailing space without immediately sending /api/chat
    const chatCountBeforePrefill = fetchCalls.filter(c => c.url === '/api/chat').length;
    input.value = '';
    sandbox.window.ArchiveAssistant.activateQuickChip({ id: 'test-prefill-bust', prompt: '/bust ', execMode: 'prefill' });
    assert.equal(input.value, '/bust ', 'prefill command chip loads "/bust " into composer ready for argument');
    assert.equal(fetchCalls.filter(c => c.url === '/api/chat').length, chatCountBeforePrefill, 'prefill command chip does not send /api/chat immediately');

    // Run command chip (/audit) sends immediately to /api/chat
    sandbox.window.ArchiveAssistant.activateQuickChip({ id: 'cmd-audit', prompt: '/audit', execMode: 'run' });
    await new Promise(r => setTimeout(r, 15));
    const chatCallsAfterRun = fetchCalls.filter(c => c.url === '/api/chat');
    assert.equal(chatCallsAfterRun.length, chatCountBeforePrefill + 1, 'run command chip sends /audit immediately');
    assert.equal(JSON.parse(chatCallsAfterRun[chatCallsAfterRun.length - 1].opts.body).message, '/audit');
  }
});
