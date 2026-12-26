const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { writeFileAtomic } = require('../AdultSite/server/atomic_fs');
const auth = require('../AdultSite/server/auth');
const license = require('../AdultSite/server/license');
const metadataSync = require('../AdultSite/server/metadata_sync');
const { withRetry } = require('../scripts/http_retry');
const { scrubSensitiveText } = require('../scripts/llm_vision_engine');
const { getConfigDir, getDataDir, getCacheDir } = require('../scripts/paths');
const { formatLine, shouldUseColor } = require('../scripts/logger');
const { buildProblemObject, wantsProblemJson, sendApiError } = require('../scripts/rfc9457');
const keychain = require('../scripts/keychain');

test('atomic_fs writes content, creates .bak, and leaves no temp file', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-atomic-'));
  const target = path.join(tmpDir, 'sample.json');
  try {
    writeFileAtomic(target, '{"v":1}', { encoding: 'utf8', backup: true });
    assert.equal(fs.readFileSync(target, 'utf8'), '{"v":1}');
    assert.equal(fs.existsSync(target + '.bak'), false);

    writeFileAtomic(target, '{"v":2}', { encoding: 'utf8', backup: true });
    assert.equal(fs.readFileSync(target, 'utf8'), '{"v":2}');
    assert.equal(fs.readFileSync(target + '.bak', 'utf8'), '{"v":1}');

    const leftovers = fs.readdirSync(tmpDir).filter(f => f.includes('.tmp'));
    assert.equal(leftovers.length, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('auth middleware rejects query-string api_key and enforces ADMIN_PASSCODE when set', () => {
  let statusCode = null;
  let body = null;
  const fakeRes = {
    status(c) { statusCode = c; return this; },
    json(b) { body = b; return this; }
  };

  let nextCalled = false;
  auth.authenticateApiKey({ headers: {}, query: { api_key: 'sk_live_query_secret' } }, fakeRes, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(statusCode, 401);
  assert.match(body.error, /Header|header/);

  const prevPass = process.env.ADMIN_PASSCODE;
  process.env.ADMIN_PASSCODE = 'test-passcode-123';
  try {
    statusCode = null;
    nextCalled = false;
    auth.requireAdminIfConfigured({ headers: {}, query: {} }, fakeRes, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 401);

    statusCode = null;
    nextCalled = false;
    auth.requireAdminIfConfigured({ headers: { 'x-admin-passcode': 'wrong-passcode' }, query: {} }, fakeRes, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 401);

    nextCalled = false;
    auth.requireAdminIfConfigured({ headers: { 'x-admin-passcode': 'test-passcode-123' }, query: {} }, fakeRes, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
  } finally {
    if (prevPass === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevPass;
  }
});

test('license fails closed without env secrets and supports standalone mode', () => {
  const prevSalt = process.env.LICENSE_VALIDATION_SALT;
  const prevDev = process.env.LICENSE_DEV_PASSWORD;
  delete process.env.LICENSE_VALIDATION_SALT;
  delete process.env.LICENSE_DEV_PASSWORD;
  try {
    const res = license.verifyKey('ITC-VIP-AAAA-BBBB-CCCC-DDDD');
    assert.equal(res.valid, false);
    const status = license.getLicenseStatus({ isDesktop: false });
    assert.equal(status.activated, true);
    assert.equal(status.isStandalone, true);
  } finally {
    if (prevSalt === undefined) delete process.env.LICENSE_VALIDATION_SALT;
    else process.env.LICENSE_VALIDATION_SALT = prevSalt;
    if (prevDev === undefined) delete process.env.LICENSE_DEV_PASSWORD;
    else process.env.LICENSE_DEV_PASSWORD = prevDev;
  }
});

test('http_retry retries transient errors and resolves on success', async () => {
  let attempts = 0;
  const res = await withRetry(async () => {
    attempts++;
    if (attempts < 3) throw new Error('transient');
    return 'recovered';
  }, { retries: 3, baseDelayMs: 1, jitter: false });
  assert.equal(res, 'recovered');
  assert.equal(attempts, 3);
});

test('scrubSensitiveText redacts tokens, API keys, and emails', () => {
  const raw = 'Authorization: Bearer mySecretToken123456789 api_key=sk-1234567890abcdef contact=user@example.com';
  const out = scrubSensitiveText(raw);
  assert.ok(!out.includes('mySecretToken123456789'));
  assert.ok(!out.includes('sk-1234567890abcdef'));
  assert.ok(!out.includes('user@example.com'));
});

test('paths helper honors XDG environment overrides', () => {
  const prev = {
    cfg: process.env.XDG_CONFIG_HOME,
    data: process.env.XDG_DATA_HOME,
    cache: process.env.XDG_CACHE_HOME
  };
  process.env.XDG_CONFIG_HOME = '/tmp/xdg-cfg';
  process.env.XDG_DATA_HOME = '/tmp/xdg-data';
  process.env.XDG_CACHE_HOME = '/tmp/xdg-cache';
  try {
    assert.equal(getConfigDir('AdultSite'), path.resolve('/tmp/xdg-cfg', 'studiosites', 'AdultSite'));
    assert.equal(getDataDir('AdultSite'), path.resolve('/tmp/xdg-data', 'studiosites', 'AdultSite'));
    assert.equal(getCacheDir('AdultSite'), path.resolve('/tmp/xdg-cache', 'studiosites', 'AdultSite'));
  } finally {
    if (prev.cfg === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = prev.cfg;
    if (prev.data === undefined) delete process.env.XDG_DATA_HOME; else process.env.XDG_DATA_HOME = prev.data;
    if (prev.cache === undefined) delete process.env.XDG_CACHE_HOME; else process.env.XDG_CACHE_HOME = prev.cache;
  }
});

test('logger emits ecosystem prefix and honors NO_COLOR', () => {
  const prev = process.env.NO_COLOR;
  process.env.NO_COLOR = '1';
  try {
    assert.equal(shouldUseColor({ isTTY: true }), false);
    const line = formatLine('audit', 'info', 'ready', shouldUseColor({ isTTY: true }));
    assert.equal(line, '[🏴‍☠️ Cpt.Jack/audit] [INFO] ready');
  } finally {
    if (prev === undefined) delete process.env.NO_COLOR; else process.env.NO_COLOR = prev;
  }
});

test('rfc9457 helper supports opt-in problem+json and preserves default json', () => {
  const reqDefault = { headers: {}, originalUrl: '/api/missing' };
  const reqProblem = { headers: { accept: 'application/problem+json' }, originalUrl: '/api/missing' };
  assert.equal(wantsProblemJson(reqDefault), false);
  assert.equal(wantsProblemJson(reqProblem), true);

  const obj = buildProblemObject({ status: 404, title: 'Not Found', detail: 'No route', instance: '/api/missing' });
  assert.equal(obj.status, 404);
  assert.equal(obj.title, 'Not Found');
  assert.equal(obj.detail, 'No route');

  let contentType = null;
  let body = null;
  let status = null;
  const fakeRes = {
    setHeader(k, v) { if (k.toLowerCase() === 'content-type') contentType = v; },
    status(c) { status = c; return this; },
    json(b) { body = b; return this; }
  };
  sendApiError(reqProblem, fakeRes, { status: 404, title: 'Not Found', detail: 'Missing' });
  assert.equal(status, 404);
  assert.match(contentType, /application\/problem\+json/);
  assert.equal(body.detail, 'Missing');

  contentType = null;
  sendApiError(reqDefault, fakeRes, { status: 404, title: 'Not Found', detail: 'Missing' });
  assert.equal(body.error, 'Missing');
});

test('keychain helper reads env fallback and rejects invalid key names', () => {
  const prev = process.env.TEST_STASH_KEY;
  process.env.TEST_STASH_KEY = 'env-secret-val';
  try {
    assert.deepEqual(keychain.getSecret('TEST_STASH_KEY'), { value: 'env-secret-val', source: 'env' });
    assert.throws(() => keychain.getSecret('../bad key!'));
  } finally {
    if (prev === undefined) delete process.env.TEST_STASH_KEY; else process.env.TEST_STASH_KEY = prev;
  }
});

test('metadata_sync exports core helpers and parses PNG dimensions', async () => {
  assert.equal(typeof metadataSync.slugify, 'function');
  assert.equal(metadataSync.slugify('Hello World!'), 'hello-world');

  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52,
    0, 0, 0x04, 0xb0, 0, 0, 0x06, 0x40
  ]);
  assert.deepEqual(metadataSync.parseImageBufferDimensions(pngHeader), { width: 1200, height: 1600 });

  const samples = await metadataSync.getItcSampleList(7);
  assert.equal(samples.setNumber, 7);
  assert.equal(samples.samples.length, 15);
});

test('age_gate validates full Date of Birth, leap years, and exact 18+ boundary', () => {
  const vm = require('node:vm');
  const code = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'age_gate.js'), 'utf8');
  const sandbox = {
    window: { location: { port: '3000', search: '', hash: '', hostname: 'localhost' }, dispatchEvent() {} },
    document: { readyState: 'loading', title: 'InTheCrack', body: { className: '' }, addEventListener() {}, cookie: '' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    CustomEvent: class CustomEvent { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    Date,
    Number,
    String,
    RegExp,
    Boolean,
    JSON,
    Math
  };
  vm.runInNewContext(code, sandbox);
  const { validateDob, getDaysInMonth } = sandbox.window.AgeGate;

  assert.equal(getDaysInMonth(2024, 2), 29);
  assert.equal(getDaysInMonth(2023, 2), 28);
  assert.equal(getDaysInMonth(2024, 4), 30);

  const now = new Date(2026, 11, 23); // Dec 23, 2026
  assert.equal(validateDob('', '5', '10', { now }).code, 'incomplete');
  assert.equal(validateDob('2023', '2', '29', { now }).code, 'invalid_date');
  assert.equal(validateDob('2027', '1', '1', { now }).code, 'future_date');
  assert.equal(validateDob('2008', '12', '24', { now }).code, 'underage'); // 17 (1 day shy)
  assert.equal(validateDob('2008', '12', '23', { now }).valid, true);    // Exactly 18
  assert.equal(validateDob('2008', '12', '23', { now }).age, 18);
  assert.equal(validateDob('1990', '1', '15', { now }).valid, true);
});

test('runtime formatting preserves exact seconds across all vaults without whole-minute rounding', () => {
  const vm = require('node:vm');
  const root = path.join(__dirname, '..');

  const adminCode = fs.readFileSync(path.join(root, 'core', 'client', 'js', 'admin.js'), 'utf8');
  assert.ok(!adminCode.includes('Math.round((s.video_duration || 0) / 60)'), 'core/admin.js must not round runtime to minutes');
  assert.ok(adminCode.includes('function formatDuration(seconds)'), 'core/admin.js missing formatDuration');
  const adminFnMatch = adminCode.match(/function formatDuration\(seconds\)\s*\{[\s\S]*?\n\}/);
  assert.ok(adminFnMatch, 'extract admin formatDuration');
  const formatDuration = vm.runInNewContext(`(${adminFnMatch[0]})`, { Math, Number });
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(42.6), '0:43');
  assert.equal(formatDuration(1845), '30:45');
  assert.equal(formatDuration(3932), '1:05:32');

  const cvCode = fs.readFileSync(path.join(root, 'core', 'client', 'js', 'cv_generator.js'), 'utf8');
  const cvFnMatch = cvCode.match(/function formatCvDuration\(sec\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(cvFnMatch, 'extract formatCvDuration');
  const formatCvDuration = vm.runInNewContext(`(${cvFnMatch[0]})`, { Math, Number });
  assert.equal(formatCvDuration(0), '');
  assert.equal(formatCvDuration(42.6), '43s');
  assert.equal(formatCvDuration(1845), '30m 45s');
  assert.equal(formatCvDuration(3932), '1h 5m 32s');
  assert.equal(formatCvDuration(3600), '1h 0m');

  const aiCode = fs.readFileSync(path.join(root, 'core', 'client', 'js', 'admin_ai_studio.js'), 'utf8');
  const aiFnMatch = aiCode.match(/function formatDur\(sec\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(aiFnMatch, 'extract formatDur');
  const formatDur = vm.runInNewContext(`(${aiFnMatch[0]})`, { Math, Number });
  assert.equal(formatDur(1845), '30:45');
  assert.equal(formatDur(3932), '1:05:32');

  const adultScanner = fs.readFileSync(path.join(root, 'AdultSite', 'server', 'scanner.js'), 'utf8');
  assert.ok(adultScanner.includes('hasExactDuration'), 'AdultSite scanner tracks exact duration');
  const cinemaScanner = fs.readFileSync(path.join(root, 'CinemaVault', 'server', 'scanner.js'), 'utf8');
  assert.ok(cinemaScanner.includes('probeVideoDurationSeconds'), 'CinemaVault scanner probes exact duration');
});

test('StudioRouter ignores javascript:, data:, mailto:, bare #, and cross-origin URLs', () => {
  const vm = require('node:vm');
  const code = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'router.js'), 'utf8');
  const pushed = [];
  const replaced = [];
  let clickHandler = null;
  let handled = 0;

  const sandbox = {
    window: {
      location: { origin: 'https://example.test', href: 'https://example.test/', pathname: '/', search: '', hash: '' },
      history: {
        pushState: (_s, _t, u) => pushed.push(u),
        replaceState: (_s, _t, u) => replaced.push(u)
      },
      addEventListener() {},
      handleRoute: () => { handled++; }
    },
    document: {
      readyState: 'loading',
      addEventListener: (ev, fn) => { if (ev === 'click') clickHandler = fn; }
    },
    URL,
    URLSearchParams,
    console
  };
  vm.runInNewContext(code, sandbox);
  const router = sandbox.window.StudioRouter;
  router.attachGlobalInterceptors();

  for (const bad of ['javascript:void(0)', 'JAVASCRIPT:alert(1)', 'mailto:a@b.com', 'data:text/html,hi', '#', '#section', 'https://other.test/foo']) {
    let prevented = false;
    clickHandler({
      ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, button: 0,
      preventDefault: () => { prevented = true; },
      target: {
        closest: () => ({
          target: '',
          href: bad,
          hasAttribute: () => false,
          getAttribute: (name) => (name === 'href' ? bad : null)
        })
      }
    });
    assert.equal(prevented, false, `click interceptor must skip ${bad}`);
    router.navigate(bad);
    router.upgradeToCanonical(bad);
  }
  assert.equal(pushed.length, 0);
  assert.equal(replaced.length, 0);
  assert.equal(handled, 0);

  // Valid internal navigation still works
  let preventedValid = false;
  clickHandler({
    ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, button: 0,
    preventDefault: () => { preventedValid = true; },
    target: {
      closest: () => ({
        target: '',
        href: 'https://example.test/scenes/123-demo',
        hasAttribute: () => false,
        getAttribute: (name) => (name === 'href' ? '/scenes/123-demo' : null)
      })
    }
  });
  assert.equal(preventedValid, true);
  assert.deepEqual(pushed, ['/scenes/123-demo']);
  assert.equal(handled, 1);
});

test('global search autocomplete highlights matches safely, includes tags/locations/years, SVG empty states, and rolls out to all 9 vaults', async () => {
  const vm = require('node:vm');
  const vaults = [
    'AdultSite', 'DigitalDesire', 'MetArtArchive', 'TwistysArchive',
    'GiveMePink', 'Girlsway', 'CinemaVault', 'WeLiveTogether', 'PenthouseArchive'
  ];
  const appCode = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'app.js'), 'utf8');
  const searchCode = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'search_engine.js'), 'utf8');

  const escapeMatch = appCode.match(/function escapeHtml\(value\)\s*\{[\s\S]*?\n\}/);
  const sanHtmlMatch = appCode.match(/function sanitizeHtmlUrl\(rawUrl,\s*fallback = ''\)\s*\{[\s\S]*?\n\}/);
  const durMatch = appCode.match(/function formatDuration\(seconds\)\s*\{[\s\S]*?\n\}/);
  const acStart = searchCode.indexOf('const _searchSuggestionCache = new Map();');
  const endMarker = 'window.matchSearchFacets = matchSearchFacets;';
  const acEnd = searchCode.indexOf(endMarker);
  assert.ok(escapeMatch && sanHtmlMatch && durMatch && acStart >= 0 && acEnd > acStart, 'extract autocomplete engine');

  let unifiedCalls = 0;
  let modelsCalls = 0;
  const storageMap = new Map();
  const acBlock = searchCode.slice(acStart, acEnd + endMarker.length);
  const sandbox = {
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k)
    },
    window: {
      API: {
        getModels: async () => {
          modelsCalls++;
          return [{ name: 'Luxe & <Fox>', slug: 'luxe-fox', country: 'US', set_count: 5, total_video_duration: 1845 }];
        },
        getSets: async () => [],
        getUnifiedSets: async () => {
          unifiedCalls++;
          return {
            sets: [{ id: 'itc-missing-2096', set_number: 2096, title: '#2096 Luxe La Fox', slug: 'itc-missing-2096', type: 'hybrid', is_missing: true, video_duration: 1845, release_date: '2026-12-20', shoot_location: 'Prague, Czechia' }]
          };
        },
        getTags: async () => [{ name: 'Outdoor <Pro>', count: 12 }],
        getCountries: async () => [{ country: 'United States', count: 292 }, { country: 'Czech Republic', count: 40 }],
        getYears: async () => [{ year: '2026', count: 71 }, { year: '2025', count: 55 }]
      }
    },
    API: null,
    fetch: async (url) => {
      if (String(url).includes('/api/locations')) {
        return {
          ok: true,
          json: async () => [
            { id: 'prague', name: 'Prague', city: 'Prague', country: 'Czech Republic', aliases: ['Praha'], vaultCount: 8 }
          ]
        };
      }
      return { ok: false, json: async () => [] };
    },
    formatDate: (d) => d,
    Map,
    Set,
    Date,
    RegExp,
    Math,
    Number,
    String,
    Array,
    Object,
    Promise,
    URL,
    encodeURIComponent
  };
  sandbox.API = sandbox.window.API;

  vm.runInNewContext(`${escapeMatch[0]}\n${sanHtmlMatch[0]}\n${durMatch[0]}\n${acBlock}`, sandbox);

  // Safe highlighting with HTML escaping
  const highlighted = sandbox.highlightSearchMatch('Luxe & <Fox>', 'fox');
  assert.ok(highlighted.includes('&amp;'), 'ampersand escaped');
  assert.ok(highlighted.includes('&lt;<mark class="search-ac-match">Fox</mark>&gt;'), 'matched token wrapped after escaping');
  assert.ok(!highlighted.includes('<Fox>'), 'raw tag must not appear');

  // Empty-state inline SVGs
  for (const variant of ['idle', 'empty', 'error']) {
    const svg = sandbox.getSearchEmptyStateSvg(variant);
    assert.ok(svg.includes('<svg') && svg.includes('search-empty-svg'), `inline SVG returned for ${variant}`);
  }

  // Unified catalog fallback + caching
  const res1 = await sandbox.fetchSearchSuggestions('#2096', { modelLimit: 5, setLimit: 6 });
  assert.equal(res1.models.length, 1);
  assert.equal(res1.sets.length, 1);
  assert.equal(unifiedCalls, 1);
  assert.equal(modelsCalls, 1);

  const res2 = await sandbox.fetchSearchSuggestions('#2096', { modelLimit: 5, setLimit: 6 });
  assert.equal(res2.sets[0].set_number, 2096);
  assert.equal(unifiedCalls, 1, 'cached suggestion avoids redundant API call');

  // Tags, locations (alias/country/shoot_location), and direct 4-digit year matching
  const tagFacets = sandbox.matchSearchFacets('outdoor', {
    tags: [{ name: 'Outdoor <Pro>', count: 12 }],
    countries: [],
    locations: [],
    years: []
  }, []);
  assert.equal(tagFacets.tags.length, 1);
  assert.equal(tagFacets.tags[0].name, 'Outdoor <Pro>');

  const locFacets = sandbox.matchSearchFacets('praha', {
    tags: [],
    countries: [{ country: 'Czech Republic', count: 40 }],
    locations: [{ name: 'Prague', city: 'Prague', country: 'Czech Republic', aliases: ['Praha'], vaultCount: 8 }],
    years: []
  }, []);
  assert.ok(locFacets.locations.some(l => l.value === 'Prague'), 'alias matches location');

  const yearFacets = sandbox.matchSearchFacets('2024', {
    tags: [],
    countries: [],
    locations: [],
    years: [{ year: '2026', count: 71 }]
  }, []);
  assert.ok(yearFacets.years.some(y => y.year === '2024'), 'direct 4-digit year suggested');

  const lastUnifiedQueries = [];
  sandbox.window.API.getUnifiedSets = async (opts) => {
    lastUnifiedQueries.push(opts);
    return {
      sets: [
        { id: 'itc-missing-2025', set_number: 2025, title: '#2025 Sweet Sophia', slug: 'itc-missing-2025', type: 'hybrid', is_missing: true, video_duration: 1800, release_date: '2025-12-30', shoot_location: 'Turks & <Caicos>' },
        { id: 'itc-missing-2024', set_number: 2024, title: '#2024 Zaawaadi', slug: 'itc-missing-2024', type: 'hybrid', is_missing: true, video_duration: 1740, release_date: '2025-12-25', shoot_location: 'Dubrovnik, Croatia' }
      ]
    };
  };
  const yearSearchRes = await sandbox.fetchSearchSuggestions('2025', { modelLimit: 5, setLimit: 6 });
  assert.equal(lastUnifiedQueries[0]?.year, '2025', '4-digit year query uses year filter on unified catalog');
  assert.equal(yearSearchRes.sets.length, 2, 'year search returns matching release year sets');

  const enrichedModels = [{ name: 'Luxe & <Fox>', slug: 'luxe-fox', country: 'US', set_count: 5, total_video_duration: 1845 }];
  const enrichedSets = [
    { id: 'itc-missing-2025', set_number: 2025, title: '#2025 Sweet Sophia', slug: 'itc-missing-2025', model_name: 'Luxe & <Fox>', model_slug: 'luxe-fox', type: 'hybrid', is_missing: true, video_duration: 1800, release_date: '2025-12-30', shoot_location: 'Turks & <Caicos>' },
    { id: 'itc-missing-2024', set_number: 2024, title: '#2024 Zaawaadi', slug: 'itc-missing-2024', model_name: 'Luxe & <Fox>', model_slug: 'luxe-fox', type: 'hybrid', is_missing: true, video_duration: 1740, release_date: '2023-12-25', shoot_location: 'Dubrovnik, Croatia' }
  ];
  const html = sandbox.buildSearchAutocompleteHtml('2025', enrichedModels, enrichedSets, {
    idPrefix: 'testAc',
    tags: tagFacets.tags,
    locations: locFacets.locations,
    years: yearFacets.years
  });
  assert.ok(html.includes('role="option"'));
  assert.ok(html.includes('href="#/models/luxe-fox"'));
  assert.ok(html.includes('href="#/sets/itc-missing-2025"'));
  assert.ok(html.includes('30:00'), 'exact runtime shown in suggestion');
  assert.ok(html.includes('2023–2025'), 'performer row shows derived release year range');
  assert.ok(html.includes('data-ac-year="2023–2025"'), 'performer row attaches derived year range');
  assert.ok(html.includes('search-ac-meta-year'), 'release year pill rendered on rows');
  assert.ok(html.includes('<mark class="search-ac-match">2025</mark>'), 'matching release year highlighted');
  assert.ok(html.includes('search-ac-meta-loc'), 'shooting location pill rendered on rows');
  assert.ok(html.includes('Turks &amp; &lt;Caicos&gt;') && !html.includes('<Caicos>'), 'shooting location safely escaped');
  assert.ok(html.includes('Dubrovnik, Croatia'), 'second release location rendered');
  assert.ok(html.includes('data-ac-year="2025"'), 'year data attribute attached');
  assert.ok(html.includes('data-ac-location="Dubrovnik, Croatia"'), 'location data attribute attached');
  assert.ok(html.includes('title="Release year (2025-12-30)"'), 'release date tooltip present');
  assert.ok(html.includes('5 sets'), 'uses set_count');
  assert.ok(html.includes('Catalog'), 'flags catalog entry');
  assert.ok(html.includes('data-ac-type="tag"'), 'tag suggestion option rendered');
  assert.ok(html.includes('&lt;pro&gt;') && !html.includes('<Pro>') && !html.includes('<pro>'), 'tag HTML escaped');
  assert.ok(html.includes('data-ac-type="location"'), 'location suggestion option rendered');
  assert.ok(html.includes('data-ac-type="year"'), 'year suggestion option rendered');

  // Recent searches persistence, deduplication, cap, removal, and escaping
  sandbox.clearRecentSearches();
  for (let i = 1; i <= 10; i++) sandbox.saveRecentSearch(`Query ${i}`);
  sandbox.saveRecentSearch('query 5');
  sandbox.saveRecentSearch('<img src=x onerror=alert(1)>');
  const recents = sandbox.getRecentSearches();
  assert.equal(recents.length, 8, 'recent searches capped at 8');
  assert.equal(recents[0].query, '<img src=x onerror=alert(1)>', 'newest search first');
  assert.equal(recents[1].query, 'query 5', 'case-insensitive duplicate moved to front');

  const emptyPanelHtml = sandbox.buildEmptySearchPanelHtml({ idPrefix: 'testEmpty' });
  assert.ok(emptyPanelHtml.includes('Recent Searches'), 'renders recent searches header');
  assert.ok(emptyPanelHtml.includes('data-ac-clear-recent="1"'), 'renders clear all button');
  assert.ok(emptyPanelHtml.includes('data-ac-remove-recent='), 'renders per-item remove button');
  assert.ok(emptyPanelHtml.includes('&lt;img src=x onerror=alert(1)&gt;') && !emptyPanelHtml.includes('<img src=x'), 'escapes recent search HTML');
  assert.ok(emptyPanelHtml.includes('Quick Discover'), 'renders quick discovery chips section');
  assert.ok(emptyPanelHtml.includes('search-ac-quick-chip'), 'renders clickable quick chips');
  assert.ok(emptyPanelHtml.includes('Format &amp; Quality'), 'renders Format & Quality category row');
  assert.ok(emptyPanelHtml.includes('data-discover-category="years"'), 'renders Years category row');
  assert.ok(emptyPanelHtml.includes('data-discover-category="tags"'), 'renders Tags category row');
  assert.ok(emptyPanelHtml.includes('Studio Shortcuts'), 'renders Studio Shortcuts category row');
  assert.ok(emptyPanelHtml.includes('data-ac-toggle-category="tags"'), 'renders Show more toggle when tags exceed default count');
  const expandedPanelHtml = sandbox.buildEmptySearchPanelHtml({ idPrefix: 'testEmptyExp', expandedCategories: ['tags'] });
  assert.ok(expandedPanelHtml.includes('Show less'), 'renders Show less when category is expanded');

  sandbox.removeRecentSearch('<img src=x onerror=alert(1)>');
  assert.equal(sandbox.getRecentSearches().length, 7, 'removeRecentSearch removes single entry');
  sandbox.clearRecentSearches();
  assert.equal(sandbox.getRecentSearches().length, 0, 'clearRecentSearches empties history');

  // Verify shared core JS + per-vault CSS/HTML parity across all 9 studio vaults
  assert.ok(searchCode.includes('id="advSearchAutocomplete"'), 'core search_engine.js missing advSearchAutocomplete');
  assert.ok(searchCode.includes('attachHeaderSearchAutocomplete'), 'core search_engine.js missing attachHeaderSearchAutocomplete');
  assert.ok(searchCode.includes('saveRecentSearch'), 'core search_engine.js missing saveRecentSearch');
  assert.ok(searchCode.includes('buildEmptySearchPanelHtml'), 'core search_engine.js missing buildEmptySearchPanelHtml');
  assert.ok(searchCode.includes('matchSearchFacets'), 'core search_engine.js missing matchSearchFacets');
  assert.ok(searchCode.includes('extractReleaseYear'), 'core search_engine.js missing extractReleaseYear');
  assert.ok(searchCode.includes('search-ac-meta-loc'), 'core search_engine.js missing shooting location pill markup');
  assert.ok(searchCode.includes('getSearchEmptyStateSvg'), 'core search_engine.js missing getSearchEmptyStateSvg');
  assert.ok(searchCode.includes('applyAutocompleteSelection'), 'core search_engine.js missing applyAutocompleteSelection');
  assert.ok(searchCode.includes('wireEmptySearchPanelHandlers'), 'core search_engine.js missing shared wireEmptySearchPanelHandlers helper');
  assert.ok(searchCode.includes('window._headerAcDocClickHandler'), 'core search_engine.js missing guarded _headerAcDocClickHandler');

  for (const vault of vaults) {
    const vCss = fs.readFileSync(path.join(__dirname, '..', vault, 'client', 'css', 'styles.css'), 'utf8');
    const vHtml = fs.readFileSync(path.join(__dirname, '..', vault, 'client', 'index.html'), 'utf8');
    assert.ok(vCss.includes('.search-ac-dropdown'), `${vault} missing .search-ac-dropdown CSS`);
    assert.ok(vCss.includes('.search-ac-host'), `${vault} missing .search-ac-host CSS`);
    assert.ok(vCss.includes('.search-ac-quick-chip'), `${vault} missing .search-ac-quick-chip CSS`);
    assert.ok(vCss.includes('.search-ac-clear-all-btn'), `${vault} missing .search-ac-clear-all-btn CSS`);
    assert.ok(vCss.includes('.search-ac-meta-year'), `${vault} missing .search-ac-meta-year CSS`);
    assert.ok(vCss.includes('.search-ac-meta-loc'), `${vault} missing .search-ac-meta-loc CSS`);
    assert.ok(vCss.includes('@keyframes searchAcSlideDown'), `${vault} missing searchAcSlideDown keyframes`);
    assert.ok(vCss.includes('.search-ac-dropdown:not([hidden])'), `${vault} missing open dropdown animation rule`);
    assert.ok(vCss.includes('prefers-reduced-motion: reduce'), `${vault} missing reduced-motion fallback`);
    assert.ok(vCss.includes('.search-empty-svg'), `${vault} missing .search-empty-svg CSS`);
    assert.equal(vCss.split('.adv-search-input-box {').length - 1, 1, `${vault} must have exactly one .adv-search-input-box rule`);
    assert.equal((vCss.match(/^\.search-ac-item\.active \{/gm) || []).length, 1, `${vault} must have exactly one top-level .search-ac-item.active rule`);
    assert.equal((vCss.match(/^\.adv-search-subtitle \{/gm) || []).length, 1, `${vault} must have exactly one top-level .adv-search-subtitle rule`);
    if (vault === 'AdultSite') {
      assert.equal((vCss.match(/^\.search-box input \{/gm) || []).length, 1, 'AdultSite must have exactly one top-level .search-box input rule');
    }
    assert.ok(vHtml.includes('styles.css?v=5.6'), `${vault} styles.css cache-bust missing`);
    assert.ok(vHtml.includes('app.js?v=7.2'), `${vault} app.js cache-bust missing`);
    assert.ok(vHtml.includes('theme_prefs.js?v=1.0'), `${vault} theme_prefs.js script missing`);
    assert.ok(vHtml.includes('upcoming_carousel.js?v=1.1'), `${vault} upcoming_carousel.js script missing`);
    assert.ok(vHtml.includes('media_player.js?v=1.2'), `${vault} media_player.js script missing`);
    assert.ok(vHtml.includes('search_engine.js?v=1.2'), `${vault} search_engine.js script missing`);
  }
});

test('Windows 11 Fluent Design themes (Dark, Light, System), Mica/Acrylic fallbacks, and BRANDING palette roll out to all 9 vaults', () => {
  const vaults = [
    'AdultSite', 'DigitalDesire', 'MetArtArchive', 'TwistysArchive',
    'GiveMePink', 'Girlsway', 'CinemaVault', 'WeLiveTogether', 'PenthouseArchive'
  ];
  const themeJs = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'theme_prefs.js'), 'utf8');
  assert.ok(themeJs.includes("key: 'theme-fluent-dark'"), 'core theme_prefs.js missing Fluent Dark theme');
  assert.ok(themeJs.includes("key: 'theme-fluent-light'"), 'core theme_prefs.js missing Fluent Light theme');
  assert.ok(themeJs.includes("key: 'theme-fluent-system'"), 'core theme_prefs.js missing Fluent System theme');
  assert.ok(themeJs.includes('prefers-color-scheme: dark'), 'core theme_prefs.js missing OS color-scheme listener');

  for (const vault of vaults) {
    const css = fs.readFileSync(path.join(__dirname, '..', vault, 'client', 'css', 'styles.css'), 'utf8');
    assert.ok(css.includes('body.theme-fluent-dark'), `${vault} missing Fluent Dark CSS`);
    assert.ok(css.includes('body.theme-fluent-light'), `${vault} missing Fluent Light CSS`);
    assert.ok(css.includes('body.theme-fluent-system'), `${vault} missing Fluent System CSS`);
    assert.ok(css.includes('#0f1419') && css.includes('#181f26') && css.includes('#f6f8fa') && css.includes('#3b82f6'), `${vault} missing BRANDING.md palette tokens`);
    assert.ok(css.includes('#e6edf3') && css.includes('#1f2328'), `${vault} missing BRANDING.md text tokens`);
    assert.ok(css.includes('prefers-reduced-transparency: reduce'), `${vault} missing opaque transparency fallback`);
    assert.ok(css.includes('@supports not (backdrop-filter: blur(1px))'), `${vault} missing backdrop-filter fallback`);
    assert.ok(css.includes('font-variant-numeric: tabular-nums'), `${vault} missing tabular-nums`);
    assert.ok(css.includes('Media Card Smooth Hover Elevation & Image Zoom'), `${vault} missing media card hover zoom CSS`);
    assert.ok(css.includes('translate3d(0, -6px, 0)') && css.includes('scale(1.065)'), `${vault} missing card lift or image zoom transform`);
  }
});

test('all 9 vaults ship compliant PWA manifests, maskable icons, offline shell service worker, install UI, and slash shortcut', () => {
  const { renderServiceWorkerScript } = require('../core/server/shared_assets');
  const vaults = [
    'AdultSite', 'DigitalDesire', 'MetArtArchive', 'TwistysArchive',
    'GiveMePink', 'Girlsway', 'CinemaVault', 'WeLiveTogether', 'PenthouseArchive'
  ];
  const requiredIcons = [
    'favicon.svg', 'favicon.ico', 'apple-touch-icon.png',
    'icon-192.png', 'icon-512.png', 'icon-maskable-192.png',
    'icon-maskable-512.png', 'og-card.png'
  ];
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'studio-sites-ecosystem', 'package name preserved as requested');

  const pwa = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'pwa.js'), 'utf8');
  assert.ok(pwa.includes("navigator.serviceWorker.register('/sw.js'"), 'core pwa.js registers sw.js');
  assert.ok(pwa.includes('beforeinstallprompt'), 'core pwa.js handles install prompt');
  assert.ok(pwa.includes("ev.key !== '/'"), 'core pwa.js wires slash shortcut');

  for (const vault of vaults) {
    const manifestPath = path.join(__dirname, '..', vault, 'client', 'manifest.webmanifest');
    const html = fs.readFileSync(path.join(__dirname, '..', vault, 'client', 'index.html'), 'utf8');

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.id, '/', `${vault} manifest.id`);
    assert.equal(manifest.start_url, '/', `${vault} manifest.start_url`);
    assert.equal(manifest.scope, '/', `${vault} manifest.scope`);
    assert.equal(manifest.display, 'standalone', `${vault} manifest.display`);
    assert.ok(manifest.name.includes('🏴‍☠️ Cpt.Jack'), `${vault} canonical ecosystem mark`);
    assert.ok(manifest.short_name && manifest.short_name.length <= 12, `${vault} short_name <= 12 chars`);
    assert.ok(manifest.icons.some(i => i.sizes === '192x192' && i.purpose === 'any'), `${vault} 192 any icon`);
    assert.ok(manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'any'), `${vault} 512 any icon`);
    assert.ok(manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'), `${vault} 512 maskable icon`);
    assert.ok(!manifest.icons.some(i => String(i.purpose || '').includes('any maskable')), `${vault} must separate any & maskable`);

    for (const f of requiredIcons) {
      assert.ok(fs.existsSync(path.join(__dirname, '..', vault, 'client', 'assets', f)), `${vault} missing asset ${f}`);
    }

    const sw = renderServiceWorkerScript(vault);
    assert.ok(sw.includes("url.pathname.startsWith('/api/')"), `${vault} sw.js excludes /api/`);
    assert.ok(sw.includes("url.pathname.startsWith('/stream/')"), `${vault} sw.js excludes /stream/`);
    assert.ok(sw.includes("url.pathname.startsWith('/cache/')"), `${vault} sw.js excludes /cache/`);
    assert.ok(sw.includes("req.mode === 'navigate'"), `${vault} sw.js handles navigation`);

    assert.ok(html.includes('<link rel="manifest" href="/manifest.webmanifest">'), `${vault} links manifest`);
    assert.ok(html.includes('<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">'), `${vault} links PNG apple-touch-icon`);
    assert.ok(html.includes('<script src="/js/pwa.js?v=1.0" defer></script>'), `${vault} loads pwa.js`);
    assert.equal((html.match(/<link rel="manifest"/g) || []).length, 1, `${vault} single manifest link`);
  }
});

test('World Map Explorer ships 6 vector map themes with persistence, grid toggle, and accessible controls', () => {
  const vm = require('node:vm');
  const mapCss = fs.readFileSync(path.join(__dirname, '..', 'AdultSite', 'client', 'css', 'map_explorer.css'), 'utf8');
  const mapJs = fs.readFileSync(path.join(__dirname, '..', 'AdultSite', 'client', 'js', 'map_explorer.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'AdultSite', 'client', 'index.html'), 'utf8');

  const expectedThemes = ['midnight', 'atlas', 'obsidian', 'nautical', 'parchment', 'topographic'];
  for (const id of expectedThemes) {
    assert.ok(mapCss.includes(`[data-map-theme="${id}"]`), `map_explorer.css missing theme ${id}`);
  }
  assert.ok(mapCss.includes('prefers-reduced-motion: reduce'), 'map_explorer.css respects reduced motion');
  assert.ok(mapCss.includes('focus-visible'), 'map_explorer.css includes focus-visible rings');
  assert.ok(mapCss.includes('data-map-grid="off"'), 'map_explorer.css supports hiding graticule grid');

  const storage = new Map();
  const attrs = {};
  const fakeFrame = {
    setAttribute(k, v) { attrs[k] = v; },
    getAttribute(k) { return attrs[k]; }
  };
  const fakeGridBtn = {
    classes: new Set(),
    attrs: {},
    classList: { toggle(name, force) { force ? fakeGridBtn.classes.add(name) : fakeGridBtn.classes.delete(name); } },
    setAttribute(k, v) { fakeGridBtn.attrs[k] = v; }
  };
  const sandbox = {
    window: {},
    document: {
      getElementById(id) {
        if (id === 'itcMapFrame') return fakeFrame;
        if (id === 'itcGridToggleBtn') return fakeGridBtn;
        return null;
      },
      querySelectorAll() { return []; }
    },
    localStorage: {
      getItem: (k) => storage.has(k) ? storage.get(k) : null,
      setItem: (k, v) => storage.set(k, String(v))
    },
    fetch: () => Promise.resolve({ ok: false, status: 404 }),
    console
  };
  vm.runInNewContext(mapJs, sandbox);

  const api = sandbox.window.StudioMapExplorer;
  assert.equal(typeof api.setTheme, 'function');
  assert.equal(typeof api.getTheme, 'function');
  assert.equal(typeof api.getThemes, 'function');
  assert.equal(typeof api.toggleGrid, 'function');
  assert.deepEqual(Array.from(api.getThemes().map(t => t.id)), expectedThemes);
  assert.equal(api.getTheme(), 'midnight');
  assert.equal(api.setTheme('parchment'), true);
  assert.equal(api.getTheme(), 'parchment');
  assert.equal(storage.get('cptjack_map_theme_v1'), 'parchment');
  assert.equal(attrs['data-map-theme'], 'parchment');
  assert.equal(api.setTheme('nonexistent-theme'), false);
  assert.equal(api.getTheme(), 'parchment');

  assert.equal(api.toggleGrid(), false);
  assert.equal(storage.get('cptjack_map_grid_v1'), 'off');
  assert.equal(attrs['data-map-grid'], 'off');
  assert.equal(fakeGridBtn.attrs['aria-pressed'], 'false');

  assert.ok(html.includes('/css/map_explorer.css?v=3.7'), 'index.html loads bumped map_explorer.css');
  assert.ok(html.includes('/js/map_explorer.js?v=3.9'), 'index.html loads bumped map_explorer.js');
});

test('all 9 vaults ship responsive layouts across widescreen, tablet, phone, and compact phone breakpoints', () => {
  const vaults = [
    'AdultSite', 'DigitalDesire', 'MetArtArchive', 'TwistysArchive',
    'GiveMePink', 'Girlsway', 'CinemaVault', 'WeLiveTogether', 'PenthouseArchive'
  ];
  for (const vault of vaults) {
    const css = fs.readFileSync(path.join(__dirname, '..', vault, 'client', 'css', 'styles.css'), 'utf8');
    assert.ok(css.includes('Responsive Layouts — Ecosystem Pass (v5.3)'), `${vault} missing responsive layout block`);
    assert.ok(css.includes('overflow-x: clip'), `${vault} missing overflow-x: clip sticky-safe guard`);
    assert.ok(css.includes('@media (min-width: 1680px)'), `${vault} missing widescreen breakpoint`);
    assert.ok(css.includes('@media (max-width: 1024px)'), `${vault} missing tablet breakpoint`);
    assert.ok(css.includes('@media (max-width: 640px)'), `${vault} missing mobile breakpoint`);
    assert.ok(css.includes('@media (max-width: 420px)'), `${vault} missing compact phone breakpoint`);
    assert.ok(css.includes('env(safe-area-inset-bottom'), `${vault} missing safe-area bottom inset`);
    assert.ok(css.includes('font-size: 16px'), `${vault} missing iOS auto-zoom prevention on search inputs`);
    assert.ok(css.includes('min-height: 44px'), `${vault} missing mobile touch target height`);
  }

  const mapCss = fs.readFileSync(path.join(__dirname, '..', 'AdultSite', 'client', 'css', 'map_explorer.css'), 'utf8');
  const mapJs = fs.readFileSync(path.join(__dirname, '..', 'AdultSite', 'client', 'js', 'map_explorer.js'), 'utf8');
  assert.ok(mapCss.includes('.itc-pin--edge-left::after') && mapCss.includes('.itc-pin--edge-right::after'), 'map edge tooltips missing');
  assert.ok(mapCss.includes('.itc-pin::before'), 'map expanded touch target missing');
  assert.ok(mapCss.includes('@media (max-width: 640px)'), 'map mobile breakpoint missing');
  assert.ok(mapJs.includes('itc-pin--edge-left') && mapJs.includes('itc-pin--edge-right'), 'map JS edge tooltip classes missing');
});

test('Archive Assistant provides dual Gemini AI / Offline Catalog engines, all 6 catalog tools, URL sanitization, and 9-vault rollout wiring', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const {
    TOOL_DECLARATIONS,
    sanitizeCardHref,
    sanitizeImageUrl,
    createArchiveAssistant
  } = require('../scripts/archive_assistant');

  // Verify 14 normalized catalog & parity tools (6 original + 8 command/attribute/UI tools)
  const toolNames = TOOL_DECLARATIONS.map(t => t.name);
  assert.deepEqual(toolNames, [
    'search_releases',
    'get_upcoming_releases',
    'search_performers',
    'get_performer_detail',
    'list_collections',
    'get_vault_stats',
    'search_performers_by_attributes',
    'get_performer_collections',
    'find_performer_costars',
    'compare_performers',
    'discover_random',
    'list_archive_gaps',
    'navigate_ui',
    'change_theme'
  ]);

  // Verify strict URL sanitization blocks unsafe schemes
  assert.equal(sanitizeCardHref('#/sets/demo-1'), '#/sets/demo-1');
  assert.equal(sanitizeCardHref('#/models/alice'), '#/models/alice');
  assert.equal(sanitizeCardHref('javascript:alert(1)'), '');
  assert.equal(sanitizeCardHref('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeCardHref('https://evil.example/phish'), '');
  assert.equal(sanitizeImageUrl('/assets/cover.jpg'), '/assets/cover.jpg');
  assert.equal(sanitizeImageUrl('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeImageUrl('data:image/svg+xml,<svg/>'), '');
  assert.equal(sanitizeImageUrl('//evil.example/x.jpg'), '');

  // Verify deterministic attribute parsers
  const {
    parseMeasurementString,
    parseBustQuery,
    parseHeightQuery,
    parseWeightQuery,
    parseAgeQuery,
    parseTraitsArgs
  } = require('../scripts/assistant_commands');

  assert.equal(parseMeasurementString('34DD-24-35').cupRaw, 'DD');
  assert.equal(parseMeasurementString('34DD-24-35').waist, 24);
  assert.equal(parseBustQuery('D+').minRank, 4);
  assert.equal(parseBustQuery('34C').band, 34);
  assert.equal(parseHeightQuery("5'5\"-5'9\"").min, 165);
  assert.equal(parseHeightQuery("5'5\"-5'9\"").max, 175);
  assert.equal(parseWeightQuery('110-125lbs').min, 50);
  assert.equal(parseAgeQuery('22-28').min, 22);
  assert.deepEqual(parseTraitsArgs('bust:D+ height:165+ ethnicity:Latina'), {
    bust: 'D+',
    height: '165+',
    ethnicity: 'Latina'
  });

  // Build temp SQLite fixture to test catalog tools, slash commands, NL aliases, and Gemini/Offline parity
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-assistant-'));
  const dbPath = path.join(tmpDir, 'library.sqlite');
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE models (
        id INTEGER PRIMARY KEY,
        name TEXT,
        slug TEXT,
        country TEXT,
        measurements TEXT,
        height INTEGER,
        weight INTEGER,
        ethnicity TEXT,
        birthdate TEXT,
        deathdate TEXT,
        aliases TEXT,
        bio TEXT,
        avatar_url TEXT,
        itc_rating REAL
      );
      CREATE TABLE sets (
        id INTEGER PRIMARY KEY,
        model_id INTEGER,
        set_number INTEGER,
        title TEXT,
        slug TEXT,
        type TEXT,
        release_date TEXT,
        shoot_location TEXT,
        cover_image TEXT,
        video_duration INTEGER,
        photo_count INTEGER,
        rating REAL,
        user_rating REAL,
        views INTEGER,
        folder_path TEXT,
        description TEXT
      );
      CREATE TABLE set_models (set_id INTEGER, model_id INTEGER);
      CREATE TABLE tags (id INTEGER PRIMARY KEY, name TEXT, slug TEXT);
      CREATE TABLE set_tags (set_id INTEGER, tag_id INTEGER);

      INSERT INTO models VALUES
        (1, 'Elena Vance', 'elena-vance', 'Czechia', '34D-24-35', 172, 54, 'European', '1999-05-10', '', 'Lena', 'Editorial model.', '/assets/elena.jpg', 9.2),
        (2, 'Maya Sol', 'maya-sol', 'Colombia', '32B-23-34', 162, 49, 'Latina', '2001-08-14', '', 'Sol', 'Studio muse.', '/assets/maya.jpg', 9.0);

      INSERT INTO sets VALUES
        (1, 1, 2040, '#2040 Prague Golden Hour', 'prague-golden-hour', 'video', '2025-07-14', 'Prague, Czechia', '/assets/set1.jpg', 1845, 0, 9.4, 9.6, 1200, '/local/set1', 'Sunset shoot in Prague'),
        (2, 2, 2042, '#2042 Duo Velvet Rooftop', 'duo-velvet-rooftop', 'photo', '2025-08-02', 'Madrid, Spain', '/assets/set2.jpg', 0, 88, 9.1, 9.3, 980, '', 'Rooftop gallery');

      INSERT INTO set_models VALUES (1, 1), (2, 1), (2, 2);
      INSERT INTO tags VALUES (1, 'Outdoor', 'outdoor'), (2, 'Studio', 'studio');
      INSERT INTO set_tags VALUES (1, 1), (2, 2);
    `);
    db.close();

    const assistant = createArchiveAssistant({
      folder: 'AdultSite',
      studioSitesRoot: tmpDir,
      dbPath,
      studio: { id: 'itc', folder: 'AdultSite', name: 'InTheCrack', shortName: 'ITC', releaseTable: 'sets', performerTable: 'models', performerRoute: '#/models/' }
    });

    const status = assistant.getStatus();
    assert.equal(status.offlineAvailable, true);
    assert.equal(status.geminiAvailable, false);
    assert.equal(status.defaultMode, 'offline');
    assert.ok(status.starterPrompts.length >= 4);
    assert.ok(Array.isArray(status.commands) && status.commands.length >= 25, 'status exposes command catalog for slash autocomplete');
    for (const reqCmd of ['bust', 'measurements', 'height', 'weight', 'ethnicity', 'age', 'country', 'traits', 'whois', 'collections', 'costars', 'compare', 'open', 'theme', 'help']) {
      assert.ok(status.commands.some(c => c.name === reqCmd), `missing /${reqCmd} in catalog`);
    }

    // Explicit 503 error when Gemini AI mode is requested without API key on un-commanded query
    await assert.rejects(
      () => assistant.chat({ mode: 'gemini', message: 'Show vault stats' }),
      (err) => err.statusCode === 503 && err.code === 'GEMINI_NOT_CONFIGURED'
    );

    // Offline tool intents
    const statsRes = await assistant.chat({ mode: 'offline', message: 'Give me vault stats' });
    assert.equal(statsRes.engine, 'offline');
    assert.ok(statsRes.toolsUsed.includes('get_vault_stats'));
    assert.ok(statsRes.reply.includes('**2** sets'));

    const upRes = await assistant.chat({ mode: 'offline', message: 'What is upcoming?' });
    assert.ok(upRes.toolsUsed.includes('get_upcoming_releases'));

    const colRes = await assistant.chat({ mode: 'offline', message: 'List popular tags and locations' });
    assert.ok(colRes.toolsUsed.includes('list_collections'));
    assert.ok(colRes.reply.includes('Outdoor'));

    const perfRes = await assistant.chat({ mode: 'offline', message: 'Tell me about Elena Vance' });
    assert.ok(perfRes.toolsUsed.includes('cmd:whois') || perfRes.toolsUsed.includes('get_performer_detail'));
    assert.ok(perfRes.cards.some(c => c.href === '#/models/elena-vance'));

    const relRes = await assistant.chat({ mode: 'offline', message: 'Show sets from 2025 in Prague' });
    assert.ok(relRes.toolsUsed.includes('search_releases'));
    assert.ok(relRes.cards.some(c => c.href === '#/sets/prague-golden-hour'));
    assert.ok(relRes.cards.some(c => c.meta.includes('Prague')));

    // Attribute search commands (performers + recent release previews)
    const bustRes = await assistant.chat({ mode: 'offline', message: '/bust D+' });
    assert.equal(bustRes.commandUsed, '/bust');
    assert.ok(bustRes.reply.includes('Elena Vance'));
    assert.ok(bustRes.cards.some(c => c.kind === 'performer' && c.href === '#/models/elena-vance'));
    assert.ok(bustRes.cards.some(c => c.kind === 'release' && c.href === '#/sets/prague-golden-hour'), '/bust includes recent release preview card');

    const heightRes = await assistant.chat({ mode: 'offline', message: "/height 5'2\"-5'5\"" });
    assert.ok(heightRes.reply.includes('Maya Sol'));
    assert.ok(!heightRes.reply.includes('Elena Vance'));

    const ethRes = await assistant.chat({ mode: 'offline', message: 'latina models' });
    assert.equal(ethRes.commandUsed, '/ethnicity');
    assert.ok(ethRes.reply.includes('Maya Sol'));

    const traitsRes = await assistant.chat({ mode: 'offline', message: '/traits bust:D+ country:Czechia height:170+' });
    assert.equal(traitsRes.commandUsed, '/traits');
    assert.ok(traitsRes.reply.includes('Elena Vance'));

    // Relational & Navigation slash commands
    const colOfRes = await assistant.chat({ mode: 'offline', message: '/collections of Elena Vance' });
    assert.equal(colOfRes.commandUsed, '/collections');
    assert.ok(colOfRes.reply.includes('Outdoor'));
    assert.ok(colOfRes.reply.includes('Prague'));

    const costarsRes = await assistant.chat({ mode: 'offline', message: '/costars Elena Vance' });
    assert.equal(costarsRes.commandUsed, '/costars');
    assert.ok(costarsRes.reply.includes('Maya Sol'));

    const cmpRes = await assistant.chat({ mode: 'offline', message: '/compare Elena Vance & Maya Sol' });
    assert.equal(cmpRes.commandUsed, '/compare');
    assert.ok(cmpRes.reply.includes('Elena Vance') && cmpRes.reply.includes('Maya Sol'));

    const gapsRes = await assistant.chat({ mode: 'offline', message: '/gaps' });
    assert.equal(gapsRes.commandUsed, '/gaps');
    assert.ok(gapsRes.reply.includes('2041'), '/gaps detects missing #2041 between #2040 and #2042');

    const openRes = await assistant.chat({ mode: 'offline', message: '/open map' });
    assert.equal(openRes.commandUsed, '/open');
    assert.deepEqual(openRes.actions, [{ type: 'navigate', target: '#/map', label: 'Navigated to Map' }]);

    const themeRes = await assistant.chat({ mode: 'offline', message: '/theme fluent dark' });
    assert.equal(themeRes.commandUsed, '/theme');
    assert.deepEqual(themeRes.actions, [{ type: 'set_theme', theme: 'theme-fluent-dark', label: 'Theme switched to Fluent Dark' }]);

    // Engine Parity: identical command results when mode is 'gemini'
    process.env.GEMINI_API_KEY = 'AIzaSyFakeParityKey12345';
    const bustGemini = await assistant.chat({ mode: 'gemini', message: '/bust D+' });
    assert.equal(bustGemini.engine, 'gemini');
    assert.deepEqual(bustGemini.cards, bustRes.cards);
    const openGemini = await assistant.chat({ mode: 'gemini', message: 'open world map' });
    assert.equal(openGemini.engine, 'gemini');
    assert.equal(openGemini.actions[0]?.type, 'navigate');
    assert.equal(openGemini.actions[0]?.target, '#/map');

    // Ollama Local LLM mode test: unreachable daemon error handling & drawer UI checks
    await assert.rejects(
      () => assistant.chat({ mode: 'ollama', message: 'Hello local LLM' }),
      (err) => err.statusCode === 503 && err.code === 'OLLAMA_UNREACHABLE'
    );

    // Verify 9-vault bridge & drawer wiring + slash autocomplete + action allowlisting
    const bridge = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'ecosystem_bridge.js'), 'utf8');
    const bar = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'ecosystem_bar.js'), 'utf8');
    const drawerJs = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'assistant_drawer.js'), 'utf8');
    const drawerCss = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'assistant_drawer.css'), 'utf8');

    assert.ok(bridge.includes('attachArchiveAssistant('), 'bridge mounts assistant');
    assert.ok(bridge.includes('/js/assistant_drawer.js') && bridge.includes('/css/assistant_drawer.css'), 'bridge serves drawer assets');
    assert.ok(bar.includes('loadArchiveAssistantScript()'), 'ecosystem_bar auto-loads drawer');
    assert.ok(bar.includes('/js/assistant_drawer.js?v=1.4'), 'ecosystem_bar cache-busts upgraded drawer');
    assert.ok(drawerJs.includes('vaModeGemini') && drawerJs.includes('vaModeOffline') && drawerJs.includes('vaModeOllama'), 'drawer exposes engine toggle with Ollama');
    assert.ok(drawerJs.includes('vaOllamaEndpointInput') && drawerJs.includes('vaOllamaModelInput'), 'drawer exposes Ollama config inputs');
    assert.ok(drawerJs.includes('vaSlashMenu') && drawerJs.includes('applySlashSelection') && drawerJs.includes('dispatchActions'), 'drawer exposes slash autocomplete & action dispatcher');
    assert.ok(drawerJs.includes('ALLOWED_THEMES') && drawerJs.includes('admin|api|media|cache|stream'), 'drawer allowlists themes and blocks restricted route prefixes');
    assert.ok(drawerJs.includes("cptjack_chat_mode_") && drawerJs.includes("cptjack_chat_"), 'drawer persists per-vault mode and history');
    assert.ok(drawerJs.includes("switch-offline"), 'drawer offers one-click switch to Offline Catalog on error');
    assert.ok(drawerCss.includes('va-slash-menu') && drawerCss.includes('va-action-receipt'), 'drawer styles autocomplete palette and action receipts');
    assert.ok(drawerCss.includes('body:has(.pwa-install-btn:not([hidden])) .va-launcher'), 'launcher stacks cleanly above PWA install button');
    assert.ok(drawerCss.includes('prefers-reduced-transparency: reduce') && drawerCss.includes('prefers-reduced-motion: reduce'), 'drawer respects accessibility preferences');
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('video collection runtimes preserve exact hh:mm:ss seconds and Photo Sets display image counts across all 9 vaults', () => {
  const vm = require('node:vm');
  const metadataSync = require('../AdultSite/server/metadata_sync');
  const exact2094 = metadataSync.getCachedExactDurationSeconds(2094);
  assert.equal(exact2094, 2355, 'collection #2094 must return exact clip sum 2355s (39:15), not rounded 2340s (39:00)');

  const serverApp = fs.readFileSync(path.join(__dirname, '..', 'AdultSite', 'server', 'app.js'), 'utf8');
  assert.ok(serverApp.includes('/api/catalog/exact-durations'), 'exact-durations batch endpoint missing');

  const adultJs = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'app.js'), 'utf8');
  const mediaPlayerJs = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'media_player.js'), 'utf8');
  const searchEngineJs = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'search_engine.js'), 'utf8');
  assert.ok(!mediaPlayerJs.includes('const dur = totalRuntime || data.totalDuration'), 'core media_player.js must prefer exact data.totalDuration over rounded totalRuntime');
  assert.ok(adultJs.includes('const exactClipsDuration = enrichedClips.reduce'), 'core app.js must compute exactClipsDuration from clips');
  assert.ok(adultJs.includes('window.state = state;'), 'core app.js must expose window.state for filter drawer');
  assert.ok(adultJs.includes('state.setTypeFilter = null;'), 'core app.js must clear stale setTypeFilter on navigation');
  assert.ok(adultJs.includes("(window.location.pathname + (window.location.search || ''))"), 'core app.js must preserve window.location.search in History Mode routing');
  assert.ok(adultJs.includes("collectionsList.map(s => createSetCardHtml(s)).join('')"), 'core app.js home Collections list row must display releases');
  assert.ok(adultJs.includes("hero-showcase-missing\" data-set-num="), 'core app.js hero showcase missing card must include runtime hydration attrs');
  assert.ok(adultJs.includes('card-photo-count'), 'core app.js must render image count badge on Photo Sets');
  assert.ok(adultJs.includes("const isPhotoView = effectiveViewMode === 'photo';"), 'core app.js missing Photo Sets page-only guard');
  assert.ok(adultJs.includes("const isPhotoCardView = localViewMode === 'photo';"), 'core app.js missing local card Photo Sets page-only guard');
  assert.ok(searchEngineJs.includes("s.type === 'photo'") && searchEngineJs.includes('photos'), 'core search_engine.js autocomplete missing photo count branch');

  // Execute shared core createSetCardHtml for Photo Sets page vs everywhere else
  const escMatch = adultJs.match(/function escapeHtml\(value\)\s*\{[\s\S]*?\n\}/);
  const sanHtmlMatch = adultJs.match(/function sanitizeHtmlUrl\(rawUrl,\s*fallback = ''\)\s*\{[\s\S]*?\n\}/);
  const sanCssMatch = adultJs.match(/function sanitizeCssUrl\(rawUrl,\s*fallback = ''\)\s*\{[\s\S]*?\n\}/);
  const escJsMatch = adultJs.match(/function escJsArg\(value\)\s*\{[\s\S]*?\n\}/);
  const fmtMatch = adultJs.match(/function formatDuration\(seconds\)\s*\{[\s\S]*?\n\}/);
  const routeHelperMatch = adultJs.match(/function getActiveRouteMediaType\(\)\s*\{[\s\S]*?\n\}/);
  const cardStart = adultJs.indexOf('function createSetCardHtml(set, options = {}) {');
  const cardEnd = adultJs.indexOf('\nfunction createModelCardHtml(', cardStart);
  assert.ok(escMatch && sanHtmlMatch && sanCssMatch && escJsMatch && fmtMatch && routeHelperMatch && cardStart > 0 && cardEnd > cardStart, 'extract createSetCardHtml');

  const sandbox = {
    state: { setTypeFilter: 'photo', scrubberMode: 'disabled', setSortBy: 'newest', currentModelSetSort: 'newest' },
    PLACEHOLDER_THUMB_SVG: '',
    formatDate: (d) => d || '',
    calculateAgeAtShoot: () => null,
    isFavorite: () => false,
    window: { location: { hash: '#/sets?type=photo', pathname: '/' }, currentModelData: null, getSetUrl: (s) => `#/sets/${s.slug}`, getModelUrl: (m) => `#/models/${m.slug}` },
    URL,
    URLSearchParams,
    encodeURIComponent,
    Number,
    String,
    Boolean,
    Array,
    Math
  };
  vm.runInNewContext(
    `${escMatch[0]}\n${sanHtmlMatch[0]}\n${sanCssMatch[0]}\n${escJsMatch[0]}\n${fmtMatch[0]}\n${routeHelperMatch[0]}\n${adultJs.slice(cardStart, cardEnd)}`,
    sandbox
  );

  // On Photo Sets page (#/sets?type=photo), show stills count and NO runtime
  const photoHtml = sandbox.createSetCardHtml({
    id: 'p1', set_number: 100, title: '#100 Photo Only', slug: 'p1', type: 'photo',
    photo_count: 142, video_duration: 2340, is_missing: true, cover_image: '/c.jpg', model_name: 'Alice'
  }, { viewMode: 'photo' });
  assert.ok(photoHtml.includes('142 photos'), 'Photo Sets page card shows image count');
  assert.ok(photoHtml.includes('card-photo-count'), 'Photo Sets page corner badge shows photo count');
  assert.ok(!photoHtml.includes('39:00'), 'Photo Sets page card must NOT show video runtime');

  const hybridInPhotoTab = sandbox.createSetCardHtml({
    id: 'h1', set_number: 101, title: '#101 Hybrid', slug: 'h1', type: 'hybrid',
    photo_count: 88, video_duration: 3932, is_missing: false, cover_image: '/c.jpg', model_name: 'Alice'
  }, { viewMode: 'photo' });
  assert.ok(hybridInPhotoTab.includes('88 photos'), 'Hybrid card on Photo Sets page shows image count');
  assert.ok(!hybridInPhotoTab.includes('1:05:32'), 'Hybrid card on Photo Sets page must NOT show video runtime');

  // Route fallback when viewMode omitted on #/sets?type=photo (hash mode)
  sandbox.state.setTypeFilter = null;
  sandbox.window.location.hash = '#/sets?type=photo';
  sandbox.window.location.pathname = '/';
  sandbox.window.location.search = '';
  const hybridViaRouteFallback = sandbox.createSetCardHtml({
    id: 'h3', set_number: 2095, title: '#2095 Leya Desantis', slug: 'h3', type: 'hybrid',
    photo_count: 58, video_duration: 2073, is_missing: true, cover_image: '/c.jpg', model_name: 'Leya'
  });
  assert.ok(hybridViaRouteFallback.includes('58 photos'), 'Hash route fallback treats #/sets?type=photo as photo view');
  assert.ok(!hybridViaRouteFallback.includes('34:33'), 'Hash route fallback suppresses video runtime on Photo Sets page');

  // History mode: /sets?type=photo (empty hash, query string in window.location.search)
  sandbox.window.location.hash = '';
  sandbox.window.location.pathname = '/sets';
  sandbox.window.location.search = '?type=photo';
  const hybridViaHistoryMode = sandbox.createSetCardHtml({
    id: 'h4', set_number: 2096, title: '#2096 Luxe La Fox', slug: 'h4', type: 'hybrid',
    photo_count: 178, video_duration: 1842, is_missing: true, cover_image: '/c.jpg', model_name: 'Luxe'
  });
  assert.ok(hybridViaHistoryMode.includes('178 photos'), 'History mode /sets?type=photo shows stills amount');
  assert.ok(hybridViaHistoryMode.includes('card-photo-count'), 'History mode /sets?type=photo shows photo count badge');
  assert.ok(!hybridViaHistoryMode.includes('30:42'), 'History mode /sets?type=photo suppresses video runtime');

  // On Home Page (#/) even if stale state.setTypeFilter === 'photo', show runtime everywhere
  sandbox.state.setTypeFilter = 'photo';
  sandbox.window.location.hash = '#/';
  sandbox.window.location.pathname = '/';
  sandbox.window.location.search = '';
  const homeMissingCard = sandbox.createSetCardHtml({
    id: 'h2', set_number: 2096, title: '#2096 Luxe La Fox', slug: 'h2', type: 'hybrid',
    photo_count: 178, video_duration: 1842, is_missing: true, cover_image: '/c.jpg', model_name: 'Luxe'
  });
  assert.ok(homeMissingCard.includes('30:42'), 'Main page card displays exact runtime even if state.setTypeFilter was stale');
  assert.ok(!homeMissingCard.includes('card-photo-count'), 'Main page card must NOT show photo badge instead of runtime');

  const homeLocalPhotoTypedWithRuntime = sandbox.createSetCardHtml({
    id: 'lp1', set_number: 102, title: '#102 Set', slug: 'lp1', type: 'photo',
    photo_count: 55, video_duration: 1205, is_missing: false, cover_image: '/c.jpg', model_name: 'Bob'
  });
  assert.ok(homeLocalPhotoTypedWithRuntime.includes('20:05'), 'Non-Photo-Sets page displays runtime whenever video_duration exists');

  sandbox.window.location.hash = '#/sets?type=video';
  sandbox.state.setTypeFilter = 'video';
  const exactVideoHtml = sandbox.createSetCardHtml({
    id: 'v1', set_number: 2094, title: '#2094 Liv Revamped', slug: 'v1', type: 'video',
    photo_count: 0, video_duration: 3932, duration_is_exact: true, is_missing: true, cover_image: '/c.jpg', model_name: 'Liv'
  });
  assert.ok(exactVideoHtml.includes('1:05:32'), 'Video card displays exact H:MM:SS runtime');
});

test('Dynamic Profile Pictures resolves deduplicated sanitized portrait pools, honors per-model pins and reduced motion, and rolls out to all 9 vaults', () => {
  const vm = require('node:vm');
  const { DatabaseSync } = require('node:sqlite');
  const {
    sanitizePortraitUrl,
    resolvePerformerPortraits
  } = require('../scripts/dynamic_portraits_service');

  // 1. Strict URL sanitization
  assert.equal(sanitizePortraitUrl('/media/sets/01/still.jpg'), '/media/sets/01/still.jpg');
  assert.equal(sanitizePortraitUrl('/api/itc/cover/2096'), '/api/itc/cover/2096');
  assert.equal(sanitizePortraitUrl('https://cdn.example.com/portraits/a.webp'), 'https://cdn.example.com/portraits/a.webp');
  assert.equal(sanitizePortraitUrl('javascript:alert(1)'), null);
  assert.equal(sanitizePortraitUrl('data:image/svg+xml,<svg/>'), null);
  assert.equal(sanitizePortraitUrl('//evil.example/x.jpg'), null);
  assert.equal(sanitizePortraitUrl('/media/../../etc/passwd'), null);
  assert.equal(sanitizePortraitUrl('http://insecure.example/a.jpg'), null);

  // 2. Server portrait pool resolution against SQLite fixture (stills + covers + dedup + source filters)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-dyn-portraits-'));
  const dbPath = path.join(tmpDir, 'vault.sqlite');
  try {
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE models (id INTEGER PRIMARY KEY, name TEXT, slug TEXT, avatar_url TEXT, banner_url TEXT);
      CREATE TABLE sets (id INTEGER PRIMARY KEY, set_number INTEGER, title TEXT, release_date TEXT, cover_image TEXT);
      CREATE TABLE set_models (set_id INTEGER, model_id INTEGER);
      CREATE TABLE media_items (id INTEGER PRIMARY KEY, set_id INTEGER, type TEXT, relative_path TEXT, thumb_path TEXT, width INTEGER, height INTEGER, order_index INTEGER);
      INSERT INTO models VALUES (1, 'Clara Nova', 'clara-nova', '/media/avatars/clara.jpg', '/media/banners/clara.jpg');
      INSERT INTO sets VALUES (10, 500, 'Golden Hour', '2026-01-10', '/media/covers/500.jpg');
      INSERT INTO sets VALUES (11, 501, 'Studio Noir', '2026-02-10', '/media/covers/501.jpg');
      INSERT INTO set_models VALUES (10, 1);
      INSERT INTO set_models VALUES (11, 1);
      INSERT INTO media_items VALUES (1, 10, 'photo', '/media/stills/500_v1.jpg', '/cache/500_v1.jpg', 800, 1200, 1);
      INSERT INTO media_items VALUES (2, 10, 'photo', '/media/stills/500_v1.jpg', '/cache/500_v1.jpg', 800, 1200, 2);
      INSERT INTO media_items VALUES (3, 11, 'photo', 'javascript:alert(1)', '', 800, 1200, 3);
      INSERT INTO media_items VALUES (4, 11, 'photo', '/media/stills/501_h1.jpg', '/cache/501_h1.jpg', 1600, 900, 4);
    `);
    db.close();

    const studio = { id: 'itc', folder: 'AdultSite', performerTable: 'models', releaseTable: 'sets' };
    const allRes = resolvePerformerPortraits({ folder: 'AdultSite', studio, dbPath, studioSitesRoot: tmpDir, slug: 'clara-nova', sourceMode: 'all', limit: 12 });
    assert.ok(allRes.frames.some(f => f.url === '/media/stills/500_v1.jpg' && f.source === 'still'), 'includes local vertical still');
    assert.ok(allRes.frames.some(f => f.url === '/media/covers/500.jpg' && f.source === 'cover'), 'includes local cover');
    assert.ok(allRes.frames.some(f => f.url === '/api/itc/portrait/501' && f.source === 'catalog'), 'includes catalog portrait in all mode');
    assert.equal(allRes.frames.filter(f => f.url === '/media/stills/500_v1.jpg').length, 1, 'deduplicates repeated URLs');
    assert.ok(!allRes.frames.some(f => f.url.includes('javascript:')), 'filters unsafe URLs from DB');

    const localRes = resolvePerformerPortraits({ folder: 'AdultSite', studio, dbPath, studioSitesRoot: tmpDir, slug: 'clara-nova', sourceMode: 'local', limit: 12 });
    assert.ok(localRes.frames.some(f => f.source === 'still'), 'local mode keeps stills');
    assert.ok(!localRes.frames.some(f => f.source === 'catalog'), 'local mode excludes catalog previews');

    const coversRes = resolvePerformerPortraits({ folder: 'AdultSite', studio, dbPath, studioSitesRoot: tmpDir, slug: 'clara-nova', sourceMode: 'covers', limit: 12 });
    assert.ok(!coversRes.frames.some(f => f.source === 'still'), 'covers mode excludes local stills');
    assert.ok(coversRes.frames.some(f => f.source === 'cover'), 'covers mode keeps covers');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 3. Client controller: config persistence, per-model pins, reduced motion, tampered pin rejection
  const clientCode = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'dynamic_portraits.js'), 'utf8');
  const storage = new Map();
  let reducedMotion = false;
  const sandbox = {
    window: {
      location: { port: '3000', host: '127.0.0.1:3000' },
      localStorage: {
        getItem: (k) => (storage.has(k) ? storage.get(k) : null),
        setItem: (k, v) => storage.set(k, String(v)),
        removeItem: (k) => storage.delete(k)
      },
      matchMedia: () => ({ matches: reducedMotion })
    },
    localStorage: null,
    URL,
    Map,
    Set,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Math,
    Promise,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };
  sandbox.localStorage = sandbox.window.localStorage;
  vm.runInNewContext(clientCode, sandbox);
  const dp = sandbox.window.DynamicPortraits;

  assert.equal(dp.getConfig().enabled, true);
  assert.equal(dp.getConfig().scope, 'both');
  assert.equal(dp.getConfig().cadenceMs, 1400);
  assert.equal(dp.getConfig().sourceMode, 'all');
  assert.equal(dp.shouldCycleCards('clara-nova'), true);
  assert.equal(dp.shouldCycleProfile('clara-nova'), true);

  // Pinning stops auto-cycling for that performer only
  assert.equal(dp.setPin('clara-nova', 'javascript:alert(1)'), null, 'rejects unsafe pin URL');
  const pin = dp.setPin('clara-nova', { url: '/media/covers/500.jpg', source: 'cover' });
  assert.equal(pin.url, '/media/covers/500.jpg');
  assert.equal(dp.getPinCount(), 1);
  assert.equal(dp.shouldCycleCards('clara-nova'), false, 'pinned performer must not auto-cycle on cards');
  assert.equal(dp.shouldCycleProfile('clara-nova'), false, 'pinned performer must not auto-cycle on profile');
  assert.equal(dp.shouldCycleCards('other-model'), true, 'unpinned performers still cycle');

  // Unpin restores cycling
  assert.equal(dp.clearPin('clara-nova'), true);
  assert.equal(dp.shouldCycleCards('clara-nova'), true);

  // Reduced motion suppresses all auto-cycling
  reducedMotion = true;
  assert.equal(dp.shouldCycleCards('clara-nova'), false);
  assert.equal(dp.shouldCycleProfile('clara-nova'), false);
  reducedMotion = false;

  // Settings update + reset
  dp.updateConfig({ enabled: false, scope: 'cards', cadenceMs: 900, sourceMode: 'local' });
  assert.equal(dp.getConfig().enabled, false);
  assert.equal(dp.shouldCycleCards('clara-nova'), false);
  dp.resetConfig();
  assert.equal(dp.getConfig().enabled, true);
  assert.equal(dp.getConfig().scope, 'both');
  assert.equal(dp.getConfig().cadenceMs, 1400);
  assert.equal(dp.getConfig().sourceMode, 'all');

  // 4. Verify 9-vault rollout parity + bridge/bar wiring
  const bridge = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'ecosystem_bridge.js'), 'utf8');
  const bar = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'ecosystem_bar.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'dynamic_portraits.css'), 'utf8');
  assert.ok(bridge.includes('attachDynamicPortraitsRoutes('), 'bridge wires dynamic portraits routes');
  assert.ok(bar.includes('loadDynamicPortraitsAssets()'), 'ecosystem_bar auto-loads dynamic portraits assets');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), 'dynamic_portraits.css respects reduced motion');
  assert.ok(css.includes('font-variant-numeric: tabular-nums'), 'VIP hero counter uses tabular numerals');

  const coreApp = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'app.js'), 'utf8');
  const coreThemePrefs = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'theme_prefs.js'), 'utf8');
  const coreAdminHtml = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'admin.html'), 'utf8');
  const coreAdminJs = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'admin.js'), 'utf8');
  assert.ok(coreApp.includes('data-model-slug='), 'core app.js card/hero missing data-model-slug');
  assert.ok(coreApp.includes('data-dp-seeds='), 'core app.js card missing data-dp-seeds');
  assert.ok(coreApp.includes('DynamicPortraits.attachProfileHero'), 'core app.js missing attachProfileHero hook');
  assert.ok(coreApp.includes('DynamicPortraits.getActiveProfileUrl'), 'core app.js missing Lightbox active frame sync');
  assert.ok(coreThemePrefs.includes('DynamicPortraits.resetConfig'), 'core theme_prefs.js missing resetConfig hook');
  assert.ok(coreAdminHtml.includes('adminPrefDynPortraitsEnabled'), 'core admin.html missing Dynamic Profile Pictures controls');
  assert.ok(coreAdminJs.includes('vault_dynamic_portraits_enabled') && coreAdminJs.includes('clearAllDynamicPortraitPins'), 'core admin.js missing Dynamic Profile Pictures save/pin handlers');
});

test('Studio-Only Age Progression Timeline enforces studio-only portraits, groups by age or career-year fallback, preserves pins on hero preview, and rolls out to all 9 vaults', () => {
  const vm = require('node:vm');
  const { DatabaseSync } = require('node:sqlite');
  const {
    sanitizeStudioOnlyUrl,
    calculateExactAge,
    resolvePerformerAgeTimeline
  } = require('../scripts/age_timeline_service');

  // 1. Strict studio-only URL sanitization (NEVER allows public web images)
  assert.equal(sanitizeStudioOnlyUrl('/media/sets/10/portrait.jpg'), '/media/sets/10/portrait.jpg');
  assert.equal(sanitizeStudioOnlyUrl('/api/itc/portrait/1679'), '/api/itc/portrait/1679');
  assert.equal(sanitizeStudioOnlyUrl('/cache/thumbs/500.webp'), '/cache/thumbs/500.webp');
  assert.equal(sanitizeStudioOnlyUrl('https://upload.wikimedia.org/wikipedia/commons/a.jpg'), null, 'must reject public Wikimedia/HTTPS URLs');
  assert.equal(sanitizeStudioOnlyUrl('https://cdn.public-site.example/headshot.jpg'), null, 'must reject external HTTPS URLs');
  assert.equal(sanitizeStudioOnlyUrl('http://public.example/a.jpg'), null, 'must reject external HTTP URLs');
  assert.equal(sanitizeStudioOnlyUrl('//public.example/a.jpg'), null, 'must reject protocol-relative URLs');
  assert.equal(sanitizeStudioOnlyUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeStudioOnlyUrl('data:image/png;base64,abc'), null);
  assert.equal(sanitizeStudioOnlyUrl('/media/../../etc/passwd'), null);
  assert.equal(sanitizeStudioOnlyUrl('/assets/demo/avatars/default.webp'), null, 'rejects default placeholder');

  // Exact birthday boundary check
  assert.equal(calculateExactAge('2000-06-15', '2021-06-14'), 20);
  assert.equal(calculateExactAge('2000-06-15', '2021-06-15'), 21);

  // 2. Server timeline resolution: age mode (with vertical portrait priority) + year fallback mode (no birthdate)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-age-timeline-'));
  const dbPath = path.join(tmpDir, 'vault.sqlite');
  try {
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE models (id INTEGER PRIMARY KEY, name TEXT, slug TEXT, birthdate TEXT, avatar_url TEXT);
      CREATE TABLE sets (id INTEGER PRIMARY KEY, set_number INTEGER, title TEXT, shoot_date TEXT, release_date TEXT, cover_image TEXT);
      CREATE TABLE set_models (set_id INTEGER, model_id INTEGER);
      CREATE TABLE media_items (id INTEGER PRIMARY KEY, set_id INTEGER, type TEXT, relative_path TEXT, thumb_path TEXT, width INTEGER, height INTEGER, order_index INTEGER);

      INSERT INTO models VALUES (1, 'Nora Vale', 'nora-vale', '2000-05-10', '/media/avatars/nora.jpg');
      INSERT INTO sets VALUES (101, 1001, 'Debut Set', '2020-06-01', '2020-08-01', '/media/covers/1001.jpg');
      INSERT INTO sets VALUES (102, 1002, 'Second Set', '2022-07-01', '2022-09-01', 'https://public-web.example/blocked.jpg');
      INSERT INTO sets VALUES (103, 1003, 'Third Set', '2022-11-15', '2023-01-10', '/media/covers/1003.jpg');
      INSERT INTO set_models VALUES (101, 1), (102, 1), (103, 1);
      INSERT INTO media_items VALUES (1, 101, 'photo', '/media/stills/1001_land.jpg', '', 1600, 900, 1);
      INSERT INTO media_items VALUES (2, 101, 'photo', '/media/stills/1001_vert.jpg', '', 800, 1200, 2);
      INSERT INTO media_items VALUES (3, 103, 'photo', '/media/stills/1003_vert.jpg', '', 900, 1350, 1);

      INSERT INTO models VALUES (2, 'Mira Echo', 'mira-echo', NULL, '/media/avatars/mira.jpg');
      INSERT INTO sets VALUES (201, 2001, 'Early Studio', '2021-03-10', '2021-04-01', '/media/covers/2001.jpg');
      INSERT INTO sets VALUES (202, 2002, 'Later Studio', '2024-09-12', '2024-10-01', '/media/covers/2002.jpg');
      INSERT INTO set_models VALUES (201, 2), (202, 2);
    `);
    db.close();

    const studio = { id: 'itc', folder: 'AdultSite', performerTable: 'models', releaseTable: 'sets' };
    const ageRes = resolvePerformerAgeTimeline({ folder: 'AdultSite', studio, dbPath, studioSitesRoot: tmpDir, slug: 'nora-vale' });
    assert.equal(ageRes.mode, 'age');
    assert.equal(ageRes.milestones.length, 2);
    assert.equal(ageRes.milestones[0].label, 'Age 20');
    assert.equal(ageRes.milestones[0].isDebut, true);
    assert.equal(ageRes.milestones[0].portraitUrl, '/media/stills/1001_vert.jpg', 'prioritizes local vertical still over landscape still');
    assert.equal(ageRes.milestones[1].label, 'Age 22');
    assert.equal(ageRes.milestones[1].isLatest, true);
    assert.equal(ageRes.milestones[1].releaseCount, 2, 'groups both age-22 shoots even when second released in 2023');
    assert.equal(ageRes.milestones[1].portraitUrl, '/media/stills/1003_vert.jpg');
    assert.ok(!JSON.stringify(ageRes).includes('public-web.example'), 'never leaks blocked public URLs');

    const yearRes = resolvePerformerAgeTimeline({ folder: 'AdultSite', studio, dbPath, studioSitesRoot: tmpDir, slug: 'mira-echo' });
    assert.equal(yearRes.mode, 'year', 'falls back to career years when birthdate is missing');
    assert.deepEqual(yearRes.milestones.map(m => m.label), ['2021', '2024']);
    assert.equal(yearRes.milestones[0].portraitUrl, '/api/itc/portrait/2001');
    assert.equal(yearRes.milestones[0].fallbackCoverUrl, '/media/covers/2001.jpg');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 3. Client controller + DynamicPortraits non-destructive hero preview override
  const ageJs = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'age_timeline.js'), 'utf8');
  const dpJs = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'dynamic_portraits.js'), 'utf8');
  const storage = new Map();
  const sandbox = {
    window: {
      location: { port: '3000', host: '127.0.0.1:3000' },
      localStorage: {
        getItem: (k) => (storage.has(k) ? storage.get(k) : null),
        setItem: (k, v) => storage.set(k, String(v)),
        removeItem: (k) => storage.delete(k)
      },
      matchMedia: () => ({ matches: false })
    },
    localStorage: null,
    URL,
    Map,
    Set,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Math,
    Promise,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };
  sandbox.localStorage = sandbox.window.localStorage;
  vm.runInNewContext(dpJs, sandbox);
  vm.runInNewContext(ageJs, sandbox);

  const at = sandbox.window.AgeTimeline;
  const dp = sandbox.window.DynamicPortraits;

  assert.equal(at.sanitizeStudioOnlyUrl('https://en.wikipedia.org/wiki/img.jpg'), null);
  assert.equal(at.sanitizeStudioOnlyUrl('/api/itc/portrait/1679'), '/api/itc/portrait/1679');

  const seed = at.buildLocalMilestones(
    { slug: 'nora-vale', name: 'Nora Vale', birthdate: '2000-05-10' },
    [
      { id: '1', set_number: 1001, title: 'Set 1', shoot_date: '2020-06-01', cover_image: '/media/covers/1001.jpg' },
      { id: '2', set_number: 1002, title: 'Set 2', shoot_date: '2022-07-01', cover_image: '/media/covers/1002.jpg' }
    ],
    []
  );
  assert.equal(seed.mode, 'age');
  assert.deepEqual(seed.milestones.map(m => m.label), ['Age 20', 'Age 22']);
  assert.equal(at.matchesAgeFilter({ id: '1', set_number: 1001, shoot_date: '2020-06-01' }, seed.milestones[0], '2000-05-10'), true);
  assert.equal(at.matchesAgeFilter({ id: '2', set_number: 1002, shoot_date: '2022-07-01' }, seed.milestones[0], '2000-05-10'), false);

  // Pin stays intact while hero preview override is toggled
  dp.setPin('nora-vale', { url: '/media/covers/pinned.jpg', source: 'cover' });
  assert.equal(dp.getPin('nora-vale').url, '/media/covers/pinned.jpg');
  dp.setPreviewOverride('nora-vale', '/api/itc/portrait/1001', 'Age 20');
  assert.equal(dp.getPin('nora-vale').url, '/media/covers/pinned.jpg', 'preview override must not overwrite saved pin');

  // 4. Verify 9-vault rollout parity + bridge/bar/css wiring
  const bridge = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'ecosystem_bridge.js'), 'utf8');
  const bar = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'ecosystem_bar.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'age_timeline.css'), 'utf8');
  assert.ok(bridge.includes('attachAgeTimelineRoutes('), 'bridge wires age timeline routes');
  assert.ok(bar.includes('loadAgeTimelineAssets()'), 'ecosystem_bar auto-loads age timeline assets');
  assert.ok(css.includes('font-variant-numeric: tabular-nums'), 'age timeline uses tabular numerals');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), 'age timeline respects reduced motion');

  const coreApp = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'app.js'), 'utf8');
  assert.ok(coreApp.includes('id="modelAgeTimelineMount"'), 'core app.js missing #modelAgeTimelineMount above portfolio tabs');
  assert.ok(coreApp.includes('AgeTimeline.mount('), 'core app.js missing AgeTimeline.mount call');
  assert.ok(coreApp.includes('currentModelAgeFilter'), 'core app.js missing currentModelAgeFilter state & filter');
  assert.ok(coreApp.includes('AgeTimeline.matchesAgeFilter'), 'core app.js missing AgeTimeline.matchesAgeFilter filter wiring');
  assert.ok(!coreApp.includes("String(route || '')"), 'core app.js handleRoute must use cleanPath, not undefined route');
  assert.ok(coreApp.includes("if (!cleanPath.startsWith('/models/')"), 'core app.js handleRoute must reset age filter using cleanPath');
});

test('Performer <-> Collection linking resolves owned and catalog context, eliminates dead javascript: links, and rolls out to all 9 vaults', () => {
  const vm = require('node:vm');
  const { DatabaseSync } = require('node:sqlite');
  const {
    parseSetNumberFromIdentifier,
    sanitizeStudioUrl,
    resolveCollectionContext
  } = require('../scripts/collection_context_service');

  // 1. Identifier parsing & strict studio-only URL sanitization
  assert.equal(parseSetNumberFromIdentifier('1656'), 1656);
  assert.equal(parseSetNumberFromIdentifier('itc-missing-1656'), 1656);
  assert.equal(parseSetNumberFromIdentifier('2096-luxe-la-fox'), 2096);
  assert.equal(parseSetNumberFromIdentifier('non-numeric-slug'), null);

  assert.equal(sanitizeStudioUrl('/api/itc/cover/1656'), '/api/itc/cover/1656');
  assert.equal(sanitizeStudioUrl('/media/covers/500.jpg'), '/media/covers/500.jpg');
  assert.equal(sanitizeStudioUrl('https://evil.example/img.jpg'), null);
  assert.equal(sanitizeStudioUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeStudioUrl('data:text/html,<script/>'), null);
  assert.equal(sanitizeStudioUrl('/media/../../etc/passwd'), null);

  // 2. Owned SQLite fixture: performers, chronological prev/next discography, moreByPerformer
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-col-linking-'));
  const dbPath = path.join(tmpDir, 'vault.sqlite');
  try {
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE models (id INTEGER PRIMARY KEY, name TEXT, slug TEXT, avatar_url TEXT, birthdate TEXT, country TEXT);
      CREATE TABLE sets (id INTEGER PRIMARY KEY, set_number INTEGER, title TEXT, slug TEXT, type TEXT, release_date TEXT, shoot_date TEXT, shoot_location TEXT, cover_image TEXT, photo_count INTEGER, video_duration INTEGER, description TEXT);
      CREATE TABLE set_models (set_id INTEGER, model_id INTEGER);
      INSERT INTO models VALUES (1, 'Elena Vance', 'elena-vance', '/media/avatars/elena.jpg', '1998-04-12', 'Czech Republic');
      INSERT INTO sets VALUES (10, 401, '#401 Morning Light', 'morning-light', 'hybrid', '2021-06-01', '2021-05-15', 'Prague', '/media/covers/401.jpg', 90, 1200, 'Debut session');
      INSERT INTO sets VALUES (11, 402, '#402 Velvet Noon', 'velvet-noon', 'video', '2022-07-01', '2022-06-15', 'Prague', '/media/covers/402.jpg', 0, 1800, 'Second session');
      INSERT INTO sets VALUES (12, 403, '#403 Midnight Studio', 'midnight-studio', 'photo', '2023-08-01', '2023-07-15', 'Vienna', '/media/covers/403.jpg', 120, 0, 'Third session');
      INSERT INTO set_models VALUES (10, 1);
      INSERT INTO set_models VALUES (11, 1);
      INSERT INTO set_models VALUES (12, 1);
    `);
    db.close();

    const studio = { id: 'itc', folder: 'AdultSite', performerTable: 'models', releaseTable: 'sets' };
    const ctx = resolveCollectionContext({
      folder: 'AdultSite',
      studio,
      dbPath,
      studioSitesRoot: tmpDir,
      identifier: 'velvet-noon'
    });
    assert.ok(ctx && ctx.release, 'resolves owned release by slug');
    assert.equal(ctx.isCatalogOnly, false);
    assert.equal(ctx.release.set_number, 402);
    assert.equal(ctx.performers.length, 1);
    assert.equal(ctx.performers[0].slug, 'elena-vance');
    assert.equal(ctx.performers[0].ageAtShoot, 24);
    assert.equal(ctx.discography.index, 2);
    assert.equal(ctx.discography.total, 3);
    assert.equal(ctx.discography.prev.slug, 'morning-light');
    assert.equal(ctx.discography.next.slug, 'midnight-studio');
    assert.equal(ctx.moreByPerformer.length, 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 3. Live AdultSite studio catalog resolution (itc-missing-1656 + prefixed canonical slug)
  const rootDir = path.join(__dirname, '..');
  const itcStudio = { id: 'itc', folder: 'AdultSite', performerTable: 'models', releaseTable: 'sets' };
  const lexaCtx = resolveCollectionContext({
    folder: 'AdultSite',
    studio: itcStudio,
    dbPath: path.join(rootDir, 'AdultSite', 'data', 'vault.sqlite'),
    studioSitesRoot: rootDir,
    identifier: 'itc-missing-1656'
  });
  assert.ok(lexaCtx && lexaCtx.release, 'resolves catalog release 1656');
  assert.equal(lexaCtx.release.set_number, 1656);
  assert.ok(lexaCtx.performers.some(p => p.slug === 'lexa'), 'maps numeric catalog performer ID to Lexa profile');
  assert.ok(lexaCtx.discography.total >= 2, 'computes full studio discography for Lexa');

  const prefixedCtx = resolveCollectionContext({
    folder: 'AdultSite',
    studio: itcStudio,
    dbPath: path.join(rootDir, 'AdultSite', 'data', 'vault.sqlite'),
    studioSitesRoot: rootDir,
    identifier: '2096-luxe-la-fox'
  });
  assert.ok(prefixedCtx && prefixedCtx.release && prefixedCtx.release.set_number === 2096, 'resolves prefixed <num>-<slug> canonical URL');

  // 4. Client CollectionLinking controller in vm sandbox
  const clJs = fs.readFileSync(path.join(rootDir, 'scripts', 'collection_linking.js'), 'utf8');
  const sessStore = new Map();
  const sandbox = {
    window: {
      sessionStorage: {
        getItem: (k) => (sessStore.has(k) ? sessStore.get(k) : null),
        setItem: (k, v) => sessStore.set(k, String(v)),
        removeItem: (k) => sessStore.delete(k)
      },
      StudioRouter: {
        config: { mode: 'history' },
        getBase: (k) => k,
        getSetUrl: (s) => `/scenes/${s.set_number || 1}-${s.slug || 'release'}`,
        getModelUrl: (m) => `/performers/${m.slug || 'model'}`
      }
    },
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Map,
    Math,
    encodeURIComponent
  };
  vm.runInNewContext(clJs, sandbox);
  const cl = sandbox.window.CollectionLinking;
  assert.equal(cl.getCanonicalSetUrl({ set_number: 1656, is_missing: true }), '/scenes/1656-itc-missing-1656');
  assert.equal(cl.getCanonicalModelUrl({ slug: 'lexa' }), '/performers/lexa');
  cl.recordOrigin({ type: 'performer', label: 'Lexa', url: '/performers/lexa', slug: 'lexa' });
  assert.equal(cl.getOrigin().label, 'Lexa');
  cl.clearOrigin();
  assert.equal(cl.getOrigin(), null);

  // 5. Verify 9-vault rollout parity + bridge/bar/css wiring
  const bridge = fs.readFileSync(path.join(rootDir, 'scripts', 'ecosystem_bridge.js'), 'utf8');
  const bar = fs.readFileSync(path.join(rootDir, 'scripts', 'ecosystem_bar.js'), 'utf8');
  const css = fs.readFileSync(path.join(rootDir, 'scripts', 'collection_linking.css'), 'utf8');
  assert.ok(bridge.includes('attachCollectionContextRoutes('), 'bridge wires collection context routes');
  assert.ok(bar.includes('loadCollectionLinkingAssets()'), 'ecosystem_bar auto-loads collection linking assets');
  assert.ok(css.includes('.cl-breadcrumb-bar') && css.includes('.cl-context-band') && css.includes('.cl-catalog-hero'), 'collection_linking.css defines required components');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), 'collection_linking.css respects reduced motion');

  const coreApp = fs.readFileSync(path.join(rootDir, 'core', 'client', 'js', 'app.js'), 'utf8');
  assert.ok(!coreApp.includes('javascript:openMissingSetModal'), 'core app.js must not contain dead javascript:openMissingSetModal links');
  assert.ok(!coreApp.includes('href="javascript:void(0)" onclick="openMissingSetModal'), 'core app.js must not contain javascript:void(0) missing set card links');
  assert.ok(coreApp.includes('renderCatalogCollectionPage'), 'core app.js missing catalog collection page fallback in renderSetDetail');
  assert.ok(coreApp.includes('mountOnOwnedSet'), 'core app.js missing mountOnOwnedSet hook in renderSetDetail');
  assert.ok(coreApp.includes('id="collectionBreadcrumbMount"'), 'core app.js missing #collectionBreadcrumbMount');
  assert.ok(coreApp.includes('id="collectionContextMount"'), 'core app.js missing #collectionContextMount');
  assert.ok(coreApp.includes('id="collectionMoreByMount"'), 'core app.js missing #collectionMoreByMount');
  assert.ok(coreApp.includes("cleanPath === '/models' || cleanPath === '/' + perfBase || cleanPath === '/performers'"), 'core app.js handleRoute must support unified /performers index');
  assert.ok(coreApp.includes("modelSortBy: 'name'"), 'core app.js Models directory must default to alphabetical sort');
  assert.ok(coreApp.includes('<a href="#/models" class="home-explore-card">'), 'core app.js Home Resident Performers card must link to #/models');
  assert.ok(coreApp.includes('window._routeRenderSeq'), 'core app.js handleRoute must guard against stale async route overwrites');

  assert.ok(!coreApp.includes('👭 Lesbian</span>'), 'core app.js must not render redundant Lesbian overlay badge on release cards');

  const vaults = [
    'AdultSite', 'DigitalDesire', 'MetArtArchive', 'TwistysArchive',
    'GiveMePink', 'Girlsway', 'CinemaVault', 'WeLiveTogether', 'PenthouseArchive'
  ];
  for (const vault of vaults) {
    const vHtml = fs.readFileSync(path.join(rootDir, vault, 'client', 'index.html'), 'utf8');
    assert.ok(vHtml.includes('app.js?v=7.2'), `${vault} index.html must bump app.js?v=7.2`);
  }
});

test('Security audit safeguards block metadata/remote LLM fetches, confine vision image reads, validate StashDB HTTPS endpoints, and avoid shell execution', async () => {
  const llm = require('../scripts/llm_vision_engine');

  // 1. Local LLM URL validation
  assert.equal(llm.validateLocalLlmUrl('http://localhost:11434'), 'http://localhost:11434');
  assert.equal(llm.validateLocalLlmUrl('http://127.0.0.1:1234/v1/'), 'http://127.0.0.1:1234/v1');
  assert.equal(llm.validateLocalLlmUrl('http://169.254.169.254/latest/meta-data/'), null);
  assert.equal(llm.validateLocalLlmUrl('http://metadata.google.internal/computeMetadata/v1/'), null);
  assert.equal(llm.validateLocalLlmUrl('https://evil.example.com/api'), null);
  assert.equal(llm.validateLocalLlmUrl('file:///etc/passwd'), null);
  assert.equal(llm.validateLocalLlmUrl('http://user:pass@localhost:11434'), null);

  const blockedDisc = await llm.discoverLocalModels('http://169.254.169.254/latest/meta-data/');
  assert.equal(blockedDisc.online, false);
  assert.equal(blockedDisc.provider, 'blocked');

  // 2. Vision image loader blocks remote URLs, path traversal, and non-image files
  const rootDir = path.join(__dirname, '..');
  const adultRoot = path.join(rootDir, 'AdultSite');
  assert.equal(await llm.loadImageAsBase64('http://169.254.169.254/latest/meta-data/', adultRoot), null);
  assert.equal(await llm.loadImageAsBase64('/etc/passwd', adultRoot), null);
  assert.equal(await llm.loadImageAsBase64('../../../package.json', adultRoot), null);
  assert.equal(await llm.loadImageAsBase64('server/app.js', adultRoot), null);

  // 3. No execSync in shared core/server/storage.js or any vault storage.js + safe env passing in ecosystem_bridge.js
  const coreStorageSrc = fs.readFileSync(path.join(rootDir, 'core', 'server', 'storage.js'), 'utf8');
  assert.ok(!coreStorageSrc.includes('execSync('), 'core/server/storage.js must use execFileSync, not execSync');
  assert.ok(coreStorageSrc.includes('execFileSync('), 'core/server/storage.js must use execFileSync');

  const storageVaults = [
    'CinemaVault', 'Girlsway', 'GiveMePink', 'MetArtArchive',
    'PenthouseArchive', 'TwistysArchive', 'WeLiveTogether'
  ];
  for (const v of storageVaults) {
    const src = fs.readFileSync(path.join(rootDir, v, 'server', 'storage.js'), 'utf8');
    assert.ok(!src.includes('execSync('), `${v}/server/storage.js must not use execSync`);
    assert.ok(src.includes("require('../../core/server/storage')"), `${v}/server/storage.js must delegate to shared core/server/storage`);
  }

  const bridgeSrc = fs.readFileSync(path.join(rootDir, 'scripts', 'ecosystem_bridge.js'), 'utf8');
  assert.ok(bridgeSrc.includes('$env:SS_NOTIF_TITLE'), 'Windows notifications must pass text via env vars');
  assert.ok(bridgeSrc.includes("'-a', 'StudioSites', '--'"), 'Linux notifications must separate options with --');

  const phSrc = fs.readFileSync(path.join(rootDir, 'PenthouseArchive', 'server', 'app.js'), 'utf8');
  assert.ok(phSrc.includes('function validateStashDbEndpoint'), 'PenthouseArchive must validate StashDB endpoint URLs');
  assert.ok(phSrc.includes("redirect: 'error'"), 'PenthouseArchive StashDB test must block unsafe redirects');
});

test('Shared Core Engine eliminates 9x client/server duplication while preserving studio-scoped adapters and service workers', () => {
  const rootDir = path.join(__dirname, '..');
  const { renderServiceWorkerScript } = require('../core/server/shared_assets');

  const vaults = [
    { folder: 'AdultSite', code: 'ITC', prefix: 'itc_live_' },
    { folder: 'DigitalDesire', code: 'DD', prefix: 'dd_live_' },
    { folder: 'MetArtArchive', code: 'MET', prefix: 'ma_live_' },
    { folder: 'TwistysArchive', code: 'TW', prefix: 'tw_live_' },
    { folder: 'GiveMePink', code: 'GMP', prefix: 'gmp_live_' },
    { folder: 'Girlsway', code: 'GW', prefix: 'gw_live_' },
    { folder: 'CinemaVault', code: 'CV', prefix: 'cv_live_' },
    { folder: 'WeLiveTogether', code: 'WLT', prefix: 'wlt_live_' },
    { folder: 'PenthouseArchive', code: 'PH', prefix: 'ph_live_' }
  ];

  const sharedClientFiles = [
    'js/app.js', 'js/theme_prefs.js', 'js/upcoming_carousel.js', 'js/media_player.js', 'js/search_engine.js',
    'js/admin.js', 'js/admin_passcode.js', 'js/admin_ai_studio.js', 'js/admin_permalinks.js',
    'js/activation_gate.js', 'js/age_gate.js', 'js/api.js', 'js/api_explorer.js',
    'js/cv_generator.js', 'js/lightbox.js', 'js/pwa.js', 'js/router.js', 'js/silhouette.js',
    'css/admin.css', 'css/age_gate.css', 'css/cv_generator.css', 'css/silhouette.css',
    'admin.html'
  ];

  // 1. Canonical core/client/ files exist once and dead legacy #settingsModal code stays removed
  for (const rel of sharedClientFiles) {
    assert.ok(fs.existsSync(path.join(rootDir, 'core', 'client', rel)), `missing canonical core/client/${rel}`);
  }
  const leanCoreApp = fs.readFileSync(path.join(rootDir, 'core', 'client', 'js', 'app.js'), 'utf8');
  for (const deadSymbol of ['renderVaultHealthSettings', 'renderAiSettings', 'OLLAMA_TIER1_FAST_MODELS', 'renderMetadataSettings', 'switchSettingsTab']) {
    assert.ok(!leanCoreApp.includes(deadSymbol), `dead legacy #settingsModal symbol "${deadSymbol}" must not exist in core/client/js/app.js`);
  }

  // 2. Zero duplicated copies remain inside any of the 9 vaults + auth & passcode rollout verified
  const swCacheNames = new Set();
  for (const v of vaults) {
    for (const rel of [...sharedClientFiles, 'js/ecosystem_bar.js', 'sw.js']) {
      assert.equal(
        fs.existsSync(path.join(rootDir, v.folder, 'client', rel)),
        false,
        `${v.folder}/client/${rel} should be served from shared core, not duplicated`
      );
    }

    const vHtml = fs.readFileSync(path.join(rootDir, v.folder, 'client', 'index.html'), 'utf8');
    assert.ok(vHtml.includes('/js/admin_passcode.js?v=1.0'), `${v.folder} index.html must load admin_passcode.js`);

    const serverAppSrc = fs.readFileSync(path.join(rootDir, v.folder, 'server', 'app.js'), 'utf8');
    assert.ok(serverAppSrc.includes("app.use('/api', auth.requireAdminOnMutations)"), `${v.folder}/server/app.js must mount centralized requireAdminOnMutations guard`);

    // 3. Per-vault thin server adapters delegate to core/server/* and preserve studio identity
    const licMod = require(path.join(rootDir, v.folder, 'server', 'license'));
    assert.equal(licMod.VAULT_CODE, v.code, `${v.folder} license VAULT_CODE`);
    assert.equal(typeof licMod.verifyKey, 'function', `${v.folder} license verifyKey`);

    const authSrc = fs.readFileSync(path.join(rootDir, v.folder, 'server', 'auth.js'), 'utf8');
    assert.ok(authSrc.includes("require('../../core/server/auth')"), `${v.folder} auth.js uses shared core`);
    assert.ok(authSrc.includes(`keyPrefix: '${v.prefix}'`), `${v.folder} auth.js preserves prefix ${v.prefix}`);

    const authMod = require(path.join(rootDir, v.folder, 'server', 'auth'));
    for (const fn of ['generateApiKey', 'verifyApiKey', 'listApiKeys', 'revokeApiKey', 'authenticateApiKey', 'authenticateAdminOrApiKey', 'requireAdminIfConfigured', 'requireAdminOnMutations']) {
      assert.equal(typeof authMod[fn], 'function', `${v.folder} auth exports ${fn}`);
    }

    // 4. Studio-scoped dynamic SW produces unique cache keys
    const sw = renderServiceWorkerScript(v.folder);
    const cacheMatch = sw.match(/CACHE_NAME = '([^']+)'/);
    assert.ok(cacheMatch && cacheMatch[1], `${v.folder} dynamic sw.js cache name`);
    swCacheNames.add(cacheMatch[1]);
  }
  assert.equal(swCacheNames.size, 9, 'all 9 vaults must receive unique SW cache keys');
});

test('XSS hardening sanitizes adversarial metadata, URLs, CSS backdrops, and inline onclick JS string args', () => {
  const vm = require('node:vm');
  const rootDir = path.join(__dirname, '..');
  const coreAppSrc = fs.readFileSync(path.join(rootDir, 'core', 'client', 'js', 'app.js'), 'utf8');

  const escMatch = coreAppSrc.match(/function escapeHtml\(value\)\s*\{[\s\S]*?\n\}/);
  const sanHtmlMatch = coreAppSrc.match(/function sanitizeHtmlUrl\(rawUrl,\s*fallback = ''\)\s*\{[\s\S]*?\n\}/);
  const sanCssMatch = coreAppSrc.match(/function sanitizeCssUrl\(rawUrl,\s*fallback = ''\)\s*\{[\s\S]*?\n\}/);
  const escJsMatch = coreAppSrc.match(/function escJsArg\(value\)\s*\{[\s\S]*?\n\}/);
  const fmtMatch = coreAppSrc.match(/function formatDuration\(seconds\)\s*\{[\s\S]*?\n\}/);
  const routeHelperMatch = coreAppSrc.match(/function getActiveRouteMediaType\(\)\s*\{[\s\S]*?\n\}/);
  const spotlightStart = coreAppSrc.indexOf('function renderModelSignatureSpotlightHtml(');
  const spotlightEnd = coreAppSrc.indexOf('\nwindow.switchModelSpotlightMode =', spotlightStart);
  const cardStart = coreAppSrc.indexOf('function createSetCardHtml(');
  const modelCardStart = coreAppSrc.indexOf('function createModelCardHtml(');
  const modelCardEnd = coreAppSrc.indexOf('\n// Lightbox helper', modelCardStart);

  assert.ok(escMatch && sanHtmlMatch && sanCssMatch && escJsMatch && spotlightStart > 0 && spotlightEnd > spotlightStart && cardStart > 0 && modelCardStart > cardStart && modelCardEnd > modelCardStart);

  const sandbox = {
    state: { setTypeFilter: null, scrubberMode: 'disabled', setSortBy: 'newest', currentModelSetSort: 'newest', activePortraitSlugs: [] },
    PLACEHOLDER_THUMB_SVG: '/assets/demo/cover.webp',
    formatDate: (d) => String(d || ''),
    calculateAge: () => 25,
    calculateAgeAtShoot: () => null,
    isFavorite: () => false,
    isFavoriteModel: () => false,
    getCountryInfo: (c) => ({ name: c, flag: '', code: 'xx' }),
    getCountryFlagImg: () => '',
    window: {
      DynamicPortraits: null,
      currentModelData: null,
      location: { hash: '#/', pathname: '/', search: '' },
      getSetUrl: (s) => `#/sets/${encodeURIComponent(s.slug || '')}`,
      getModelUrl: (m) => `#/models/${encodeURIComponent(m.slug || '')}`
    },
    URL,
    URLSearchParams,
    encodeURIComponent,
    Number,
    String,
    Boolean,
    Array,
    Math
  };

  const script = [
    escMatch[0],
    sanHtmlMatch[0],
    sanCssMatch[0],
    escJsMatch[0],
    fmtMatch[0],
    routeHelperMatch[0],
    coreAppSrc.slice(spotlightStart, spotlightEnd),
    coreAppSrc.slice(cardStart, modelCardStart),
    coreAppSrc.slice(modelCardStart, modelCardEnd)
  ].join('\n');
  vm.runInNewContext(script, sandbox);

  // 1. Direct helper checks
  assert.equal(sandbox.sanitizeHtmlUrl('javascript:alert(1)', '/safe.jpg'), '/safe.jpg');
  assert.equal(sandbox.sanitizeHtmlUrl('  JaVaScRiPt:alert(1)', '/safe.jpg'), '/safe.jpg');
  assert.equal(sandbox.sanitizeHtmlUrl('data:text/html,<script>alert(1)</script>', '/safe.jpg'), '/safe.jpg');
  assert.equal(sandbox.sanitizeHtmlUrl('//evil.example/a.jpg', '/safe.jpg'), '/safe.jpg');
  const sanitizedCss = sandbox.sanitizeCssUrl("https://cdn.example/a.jpg');alert(1);url('", '/safe.jpg');
  assert.equal(sanitizedCss, 'https://cdn.example/a.jpg&#39;;alert1;url&#39;');
  assert.ok(!sanitizedCss.includes("'") && !sanitizedCss.includes('(') && !sanitizedCss.includes(')'), 'sanitizeCssUrl must remove unescaped quotes and parens');
  const escapedArg = sandbox.escJsArg("US');alert(1);//<img src=x onerror=alert(1)>");
  assert.ok(!escapedArg.includes('<img'), 'escJsArg must strip/escape HTML angle brackets');
  assert.ok(!escapedArg.includes("')"), 'escJsArg must neutralize unescaped JS single quotes');

  // 2. Card & spotlight templates with adversarial payloads
  const evilImg = '<img src=x onerror=alert(1)>';
  const evilScript = '"><script>alert(1)</script>';
  const evilJsUrl = 'javascript:alert(1)';
  const evilCssUrl = "https://cdn.example/x.jpg');background:url(javascript:alert(1))";

  const setCardHtml = sandbox.createSetCardHtml({
    id: "id');alert(1)//",
    set_number: 9999,
    title: `#9999 ${evilImg}`,
    slug: 'evil" onclick="alert(1)',
    type: 'video',
    video_duration: 120,
    is_missing: false,
    cover_image: evilJsUrl,
    model_name: evilScript,
    model_slug: 'm1',
    models: [{ name: evilScript, slug: 'm1' }]
  });
  for (const dangerous of ['<img src=x', '<script>', 'javascript:alert', 'onclick="alert(1)"', "id');alert(1)"]) {
    assert.ok(!setCardHtml.includes(dangerous), `createSetCardHtml leaked unescaped payload: ${dangerous}`);
  }
  assert.ok(setCardHtml.includes('&lt;img src=x onerror=alert(1)&gt;'), 'createSetCardHtml must HTML-escape title');

  const modelCardHtml = sandbox.createModelCardHtml({
    id: 1,
    name: evilScript,
    slug: 'evil-model" onfocus="alert(1)',
    country: "US');alert(1)//",
    avatar_url: evilJsUrl,
    set_count: 4
  });
  for (const dangerous of ['<script>', 'javascript:alert', 'onfocus="alert(1)"', "US');alert(1)"]) {
    assert.ok(!modelCardHtml.includes(dangerous), `createModelCardHtml leaked unescaped payload: ${dangerous}`);
  }
  assert.ok(modelCardHtml.includes('&quot;&gt;&lt;script&gt;'), 'createModelCardHtml must HTML-escape name');

  const spotlightHtml = sandbox.renderModelSignatureSpotlightHtml(
    { name: evilScript, slug: 'evil-m', banner_url: evilCssUrl, country: 'Czech Republic', sets: [] },
    { id: 10, set_number: 100, title: evilImg, slug: 'sig-set', cover_image: evilJsUrl, release_date: '2025-01-01', video_duration: 600 },
    'flagship',
    false
  );
  for (const dangerous of ['<img src=x', '<script>', 'javascript:alert']) {
    assert.ok(!spotlightHtml.includes(dangerous), `renderModelSignatureSpotlightHtml leaked unescaped payload: ${dangerous}`);
  }
});

test('DiscoveryStudio module parses biometric attributes, enforces Saved Views allowlist, runs Compare & Quick Peek with Photo Sets rule, and rolls out to all 9 vaults', async () => {
  const vm = require('node:vm');
  const rootDir = path.join(__dirname, '..');
  const dsJs = fs.readFileSync(path.join(rootDir, 'core', 'client', 'js', 'discovery_studio.js'), 'utf8');
  const dsCss = fs.readFileSync(path.join(rootDir, 'core', 'client', 'css', 'discovery_studio.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(rootDir, 'core', 'client', 'js', 'app.js'), 'utf8');
  const ecoBarJs = fs.readFileSync(path.join(rootDir, 'scripts', 'ecosystem_bar.js'), 'utf8');

  // 1. Check UI & rollout wiring in shared app.js and ecosystem_bar.js
  assert.ok(appJs.includes('id="dsAttrPanel"'), 'app.js renders Performer Biometric Attribute Panel');
  assert.ok(appJs.includes('renderModelsSpecRosterHtml'), 'app.js includes Performer Spec Roster view');
  assert.ok(appJs.includes('setCatalogDensity'), 'app.js includes Catalog Grid | Compact density toggle');
  assert.ok(appJs.includes('ds-quick-peek-btn'), 'app.js renders Quick Peek button on release cards');
  assert.ok(appJs.includes('data-ds-compare-slug'), 'app.js renders + Compare button on performer cards and roster');
  assert.ok(ecoBarJs.includes('loadDiscoveryStudioAssets'), 'ecosystem_bar.js auto-loads DiscoveryStudio across all 9 vaults');
  assert.ok(dsCss.includes('.ds-roster-table') && dsCss.includes('tabular-nums') && dsCss.includes('prefers-reduced-motion: reduce'), 'discovery_studio.css includes editorial tokens & reduced motion');

  // 2. Execute DiscoveryStudio inside VM sandbox with full API & DOM mocks
  const store = new Map();
  const elementsById = new Map();
  const makeNode = (tag) => {
    const node = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      innerHTML: '',
      textContent: '',
      style: {},
      children: [],
      attrs: {},
      listeners: {},
      classList: {
        _set: new Set(),
        toggle(c, f) { if (f) this._set.add(c); else this._set.delete(c); },
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); }
      },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] || ''; },
      addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
      querySelector(sel) {
        if (sel === '.ds-modal-body') {
          if (!this._bodyEl) this._bodyEl = makeNode('div');
          return this._bodyEl;
        }
        if (sel === '.ds-modal-title') {
          if (!this._titleEl) this._titleEl = makeNode('h3');
          return this._titleEl;
        }
        return makeNode('div');
      },
      querySelectorAll() { return []; },
      focus() {},
      remove() { if (this.id) elementsById.delete(this.id); }
    };
    return node;
  };

  const sandbox = {
    URL,
    URLSearchParams,
    encodeURIComponent,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    },
    API: {
      getModelBySlug: async (slug) => slug === 'jane-doe'
        ? {
            id: 1, slug: 'jane-doe', name: 'Jane Doe', country: 'Czech Republic',
            measurements: '34DD-24-35', height: 174, weight: 56, ethnicity: 'Czech',
            birthdate: '1999-05-10', sets: [{ id: 10, slug: 'shared-set', title: '#100 Shared Duo', release_date: '2025-04-01' }]
          }
        : {
            id: 2, slug: 'eva-star', name: 'Eva Star', country: 'Hungary',
            measurements: '32B-23-33', height: 158, weight: 48, ethnicity: 'Caucasian',
            birthdate: '2003-07-12', sets: [{ id: 10, slug: 'shared-set', title: '#100 Shared Duo', release_date: '2025-04-01' }]
          },
      getSet: async () => ({
        id: '10', slug: 'demo-release', set_number: 100, title: '#100 Velvet Hour',
        photo_count: 85, video_duration: 1845, release_date: '2025-05-01',
        models: [{ name: 'Jane Doe', slug: 'jane-doe' }], tags: [{ name: 'Outdoor', slug: 'outdoor' }]
      })
    },
    document: {
      readyState: 'complete',
      body: {
        appendChild(node) {
          if (node.id) elementsById.set(node.id, node);
          return node;
        }
      },
      getElementById: (id) => elementsById.get(id) || null,
      createElement: (tag) => makeNode(tag),
      querySelectorAll: () => [],
      addEventListener() {}
    },
    location: { port: '3000', hash: '#/sets', pathname: '/', search: '' },
    window: null
  };
  sandbox.window = sandbox;
  vm.runInContext(dsJs, vm.createContext(sandbox));
  const ds = sandbox.window.DiscoveryStudio;
  assert.ok(ds, 'DiscoveryStudio mounted on window');

  // Biometric parsers & bracket filtering
  assert.equal(ds.parseMeasurement('34DD-24-35').cupRaw, 'DD');
  assert.equal(ds.matchesBustBracket('34DD-24-35', 'busty'), true);
  assert.equal(ds.matchesBustBracket('32B-23-33', 'busty'), false);
  assert.equal(ds.matchesHeightBracket(158, 'petite'), true);
  assert.equal(ds.matchesHeightBracket(174, 'tall'), true);
  assert.equal(ds.matchesAgeBracket('2004-01-15', '', '22-25'), true);

  const roster = [
    { slug: 'jane-doe', name: 'Jane Doe', measurements: '34DD-24-35', height: 174, ethnicity: 'Czech', birthdate: '1999-05-10', set_count: 4 },
    { slug: 'eva-star', name: 'Eva Star', measurements: '32B-23-33', height: 158, ethnicity: 'Caucasian', birthdate: '2004-02-01', set_count: 2 }
  ];
  assert.equal(ds.matchesModelAttributes(roster[0], { bust: 'busty', height: 'tall', ethnicity: 'Czech' }), true);
  assert.equal(ds.matchesModelAttributes(roster[1], { bust: 'busty' }), false);
  assert.deepEqual(Array.from(ds.getDistinctEthnicities(roster).map(e => e.name)), ['Caucasian', 'Czech']);

  // Saved Views allowlist blocks restricted paths
  assert.equal(ds.saveViewEntry('Evil Admin', '#/admin', 'catalog'), false);
  assert.equal(ds.saveViewEntry('Evil JS', 'javascript:alert(1)', 'catalog'), false);
  assert.equal(ds.saveViewEntry('Czech Tall', '#/models?ethnicity=Czech', 'models'), true);
  assert.equal(ds.getSavedViews().length, 1);
  ds.deleteSavedView('Czech Tall');
  assert.equal(ds.getSavedViews().length, 0);

  // 2-Performer Compare Queue & Split Modal co-star overlap
  ds.registerPrefillModels(roster);
  ds.toggleComparePerformer('jane-doe');
  ds.toggleComparePerformer('eva-star');
  assert.equal(ds.getCompareQueue().length, 2);
  await ds.openCompareModal();
  const cmpModal = elementsById.get('dsCompareModal');
  assert.ok(cmpModal && cmpModal.querySelector('.ds-modal-body').innerHTML.includes('#100 Shared Duo'), 'Compare modal highlights shared co-star release');

  // Quick Peek honors Photo Sets stills rule vs video runtime rule
  await ds.openQuickPeek('demo-release', 'video');
  const videoPeekBody = elementsById.get('dsQuickPeekModal').querySelector('.ds-modal-body').innerHTML;
  assert.ok(videoPeekBody.includes('30:45'), 'Quick Peek displays video runtime on video/all views');
  assert.ok(!videoPeekBody.includes('85 photos'), 'Quick Peek hides photo count on non-photo views');

  await ds.openQuickPeek('demo-release', 'photo');
  const photoPeekBody = elementsById.get('dsQuickPeekModal').querySelector('.ds-modal-body').innerHTML;
  assert.ok(photoPeekBody.includes('85 photos'), 'Quick Peek displays photo count strictly on Photo Sets view');
  assert.ok(!photoPeekBody.includes('30:45'), 'Quick Peek hides video runtime on Photo Sets view');
});


test('DiscoveryStudio module parses biometric attributes, enforces Saved Views allowlist, runs Compare & Quick Peek with Photo Sets rule, and rolls out to all 9 vaults', async () => {
  const vm = require('node:vm');
  const rootDir = path.join(__dirname, '..');
  const dsJs = fs.readFileSync(path.join(rootDir, 'core', 'client', 'js', 'discovery_studio.js'), 'utf8');
  const dsCss = fs.readFileSync(path.join(rootDir, 'core', 'client', 'css', 'discovery_studio.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(rootDir, 'core', 'client', 'js', 'app.js'), 'utf8');
  const ecoBarJs = fs.readFileSync(path.join(rootDir, 'scripts', 'ecosystem_bar.js'), 'utf8');

  // 1. Check UI & rollout wiring in shared app.js and ecosystem_bar.js
  assert.ok(appJs.includes('id="dsAttrPanel"'), 'app.js renders Performer Biometric Attribute Panel');
  assert.ok(appJs.includes('renderModelsSpecRosterHtml'), 'app.js includes Performer Spec Roster view');
  assert.ok(appJs.includes('setCatalogDensity'), 'app.js includes Catalog Grid | Compact density toggle');
  assert.ok(appJs.includes('ds-quick-peek-btn'), 'app.js renders Quick Peek button on release cards');
  assert.ok(appJs.includes('data-ds-compare-slug'), 'app.js renders + Compare button on performer cards and roster');
  assert.ok(ecoBarJs.includes('loadDiscoveryStudioAssets'), 'ecosystem_bar.js auto-loads DiscoveryStudio across all 9 vaults');
  assert.ok(dsCss.includes('.ds-roster-table') && dsCss.includes('tabular-nums') && dsCss.includes('prefers-reduced-motion: reduce'), 'discovery_studio.css includes editorial tokens & reduced motion');

  // 2. Execute DiscoveryStudio inside VM sandbox with full API & DOM mocks
  const store = new Map();
  const elementsById = new Map();
  const makeNode = (tag) => {
    const node = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      innerHTML: '',
      textContent: '',
      style: {},
      children: [],
      attrs: {},
      listeners: {},
      classList: {
        _set: new Set(),
        toggle(c, f) { if (f) this._set.add(c); else this._set.delete(c); },
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); }
      },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] || ''; },
      addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
      querySelector(sel) {
        if (sel === '.ds-modal-body') {
          if (!this._bodyEl) this._bodyEl = makeNode('div');
          return this._bodyEl;
        }
        if (sel === '.ds-modal-title') {
          if (!this._titleEl) this._titleEl = makeNode('h3');
          return this._titleEl;
        }
        return makeNode('div');
      },
      querySelectorAll() { return []; },
      focus() {},
      remove() { if (this.id) elementsById.delete(this.id); }
    };
    return node;
  };

  const sandbox = {
    URL,
    URLSearchParams,
    encodeURIComponent,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    },
    API: {
      getModelBySlug: async (slug) => slug === 'jane-doe'
        ? {
            id: 1, slug: 'jane-doe', name: 'Jane Doe', country: 'Czech Republic',
            measurements: '34DD-24-35', height: 174, weight: 56, ethnicity: 'Czech',
            birthdate: '1999-05-10', sets: [{ id: 10, slug: 'shared-set', title: '#100 Shared Duo', release_date: '2025-04-01' }]
          }
        : {
            id: 2, slug: 'eva-star', name: 'Eva Star', country: 'Hungary',
            measurements: '32B-23-33', height: 158, weight: 48, ethnicity: 'Caucasian',
            birthdate: '2003-07-12', sets: [{ id: 10, slug: 'shared-set', title: '#100 Shared Duo', release_date: '2025-04-01' }]
          },
      getSet: async () => ({
        id: '10', slug: 'demo-release', set_number: 100, title: '#100 Velvet Hour',
        photo_count: 85, video_duration: 1845, release_date: '2025-05-01',
        models: [{ name: 'Jane Doe', slug: 'jane-doe' }], tags: [{ name: 'Outdoor', slug: 'outdoor' }]
      })
    },
    document: {
      readyState: 'complete',
      body: {
        appendChild(node) {
          if (node.id) elementsById.set(node.id, node);
          return node;
        }
      },
      getElementById: (id) => elementsById.get(id) || null,
      createElement: (tag) => makeNode(tag),
      querySelectorAll: () => [],
      addEventListener() {}
    },
    location: { port: '3000', hash: '#/sets', pathname: '/', search: '' },
    window: null
  };
  sandbox.window = sandbox;
  vm.runInContext(dsJs, vm.createContext(sandbox));
  const ds = sandbox.window.DiscoveryStudio;
  assert.ok(ds, 'DiscoveryStudio mounted on window');

  // Biometric parsers & bracket filtering
  assert.equal(ds.parseMeasurement('34DD-24-35').cupRaw, 'DD');
  assert.equal(ds.matchesBustBracket('34DD-24-35', 'busty'), true);
  assert.equal(ds.matchesBustBracket('32B-23-33', 'busty'), false);
  assert.equal(ds.matchesHeightBracket(158, 'petite'), true);
  assert.equal(ds.matchesHeightBracket(174, 'tall'), true);
  assert.equal(ds.matchesAgeBracket('2004-01-15', '', '22-25'), true);

  const roster = [
    { slug: 'jane-doe', name: 'Jane Doe', measurements: '34DD-24-35', height: 174, ethnicity: 'Czech', birthdate: '1999-05-10', set_count: 4 },
    { slug: 'eva-star', name: 'Eva Star', measurements: '32B-23-33', height: 158, ethnicity: 'Caucasian', birthdate: '2004-02-01', set_count: 2 }
  ];
  assert.equal(ds.matchesModelAttributes(roster[0], { bust: 'busty', height: 'tall', ethnicity: 'Czech' }), true);
  assert.equal(ds.matchesModelAttributes(roster[1], { bust: 'busty' }), false);
  assert.deepEqual(Array.from(ds.getDistinctEthnicities(roster).map(e => e.name)), ['Caucasian', 'Czech']);

  // Saved Views allowlist blocks restricted paths
  assert.equal(ds.saveViewEntry('Evil Admin', '#/admin', 'catalog'), false);
  assert.equal(ds.saveViewEntry('Evil JS', 'javascript:alert(1)', 'catalog'), false);
  assert.equal(ds.saveViewEntry('Czech Tall', '#/models?ethnicity=Czech', 'models'), true);
  assert.equal(ds.getSavedViews().length, 1);
  ds.deleteSavedView('Czech Tall');
  assert.equal(ds.getSavedViews().length, 0);

  // 2-Performer Compare Queue & Split Modal co-star overlap
  ds.registerPrefillModels(roster);
  ds.toggleComparePerformer('jane-doe');
  ds.toggleComparePerformer('eva-star');
  assert.equal(ds.getCompareQueue().length, 2);
  await ds.openCompareModal();
  const cmpModal = elementsById.get('dsCompareModal');
  assert.ok(cmpModal && cmpModal.querySelector('.ds-modal-body').innerHTML.includes('#100 Shared Duo'), 'Compare modal highlights shared co-star release');

  // Quick Peek honors Photo Sets stills rule vs video runtime rule
  await ds.openQuickPeek('demo-release', 'video');
  const videoPeekBody = elementsById.get('dsQuickPeekModal').querySelector('.ds-modal-body').innerHTML;
  assert.ok(videoPeekBody.includes('30:45'), 'Quick Peek displays video runtime on video/all views');
  assert.ok(!videoPeekBody.includes('85 photos'), 'Quick Peek hides photo count on non-photo views');

  await ds.openQuickPeek('demo-release', 'photo');
  const photoPeekBody = elementsById.get('dsQuickPeekModal').querySelector('.ds-modal-body').innerHTML;
  assert.ok(photoPeekBody.includes('85 photos'), 'Quick Peek displays photo count strictly on Photo Sets view');
  assert.ok(!photoPeekBody.includes('30:45'), 'Quick Peek hides video runtime on Photo Sets view');
});

test('Empty archive local search queries official API fallback and returns remote results', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const { createArchiveAssistant } = require('../scripts/archive_assistant');

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-empty-api-test-'));
  const dbPath = path.join(tmpRoot, 'library.sqlite');
  const db = new DatabaseSync(dbPath);
  try {
    db.exec(`
      CREATE TABLE sets (
        id INTEGER PRIMARY KEY,
        title TEXT,
        release_date TEXT,
        video_duration INTEGER,
        rating REAL
      );
    `);
  } finally {
    db.close();
  }

  const assistant = createArchiveAssistant({
    folder: 'AdultSite',
    studioSitesRoot: tmpRoot,
    dbPath,
    studio: {
      id: 'itc',
      folder: 'AdultSite',
      name: 'InTheCrack',
      shortName: 'ITC',
      releaseTable: 'sets'
    }
  });

  const res = await assistant.executeTool('search_releases', { keyword: 'test search' }, { offlineOnly: true });
  assert.ok(res.data && Array.isArray(res.data.releases), 'returns release data and triggers official API fallback');
  assert.ok(res.data, 'returns data object even on empty local archive');
  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

test('Backend chat bot options and toggleable modules configuration', async () => {
  const { createArchiveAssistant } = require('../scripts/archive_assistant');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-modules-'));
  const dbPath = path.join(tmpDir, 'library.sqlite');
  const db = new (require('node:sqlite').DatabaseSync)(dbPath);
  db.exec(`
    CREATE TABLE sets (id INTEGER PRIMARY KEY, title TEXT, slug TEXT, type TEXT);
    CREATE TABLE models (id INTEGER PRIMARY KEY, name TEXT, slug TEXT);
    INSERT INTO sets VALUES (1, 'Test Release', 'test-release', 'video');
  `);
  db.close();

  const assistant = createArchiveAssistant({
    folder: 'AdultSite',
    studioSitesRoot: tmpDir,
    dbPath,
    studio: { id: 'itc', name: 'InTheCrack', releaseTable: 'sets', performerTable: 'models' }
  });

  const status = assistant.getStatus();
  assert.ok(status.availableModules && Array.isArray(status.availableModules.personas), 'status exposes available personas');
  assert.ok(Array.isArray(status.availableModules.toggles), 'status exposes toggleable options');

  const res = await assistant.chat({
    mode: 'offline',
    message: 'Test message',
    modules: { persona: 'expert', groundingEnabled: false, safetyFilterLevel: 'strict' }
  });
  assert.equal(res.ok, true);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Ollama settings panel options validate localhost endpoints, clamp temperature/top-p, and expose model presets', async () => {
  const {
    createArchiveAssistant,
    sanitizeOllamaOptions,
    DEFAULT_OLLAMA_SETTINGS,
    OLLAMA_MODEL_PRESETS
  } = require('../scripts/archive_assistant');

  assert.equal(DEFAULT_OLLAMA_SETTINGS.ollamaEndpoint, 'http://localhost:11434');
  assert.ok(OLLAMA_MODEL_PRESETS.includes('llama3') && OLLAMA_MODEL_PRESETS.includes('mistral'), 'includes llama3 and mistral presets');

  const valid = sanitizeOllamaOptions({
    ollamaEndpoint: 'http://127.0.0.1:11434/',
    ollamaModel: 'mistral',
    ollamaTemperature: 1.35,
    ollamaTopP: 0.85
  });
  assert.equal(valid.endpoint, 'http://127.0.0.1:11434');
  assert.equal(valid.model, 'mistral');
  assert.equal(valid.temperature, 1.35);
  assert.equal(valid.topP, 0.85);

  const clamped = sanitizeOllamaOptions({
    ollamaEndpoint: 'http://localhost:11434',
    ollamaModel: 'llama3',
    ollamaTemperature: 9.9,
    ollamaTopP: 0.01
  });
  assert.equal(clamped.temperature, 2);
  assert.equal(clamped.topP, 0.1);

  assert.throws(
    () => sanitizeOllamaOptions({ ollamaEndpoint: 'http://169.254.169.254/latest/meta-data/' }),
    (err) => err.statusCode === 400 && err.code === 'INVALID_OLLAMA_ENDPOINT'
  );
  assert.throws(
    () => sanitizeOllamaOptions({ ollamaEndpoint: 'https://evil.example.com' }),
    (err) => err.statusCode === 400 && err.code === 'INVALID_OLLAMA_ENDPOINT'
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-ollama-opts-'));
  const dbPath = path.join(tmpDir, 'library.sqlite');
  const db = new (require('node:sqlite').DatabaseSync)(dbPath);
  db.exec(`CREATE TABLE sets (id INTEGER PRIMARY KEY, title TEXT, slug TEXT); CREATE TABLE models (id INTEGER PRIMARY KEY, name TEXT, slug TEXT);`);
  db.close();

  const assistant = createArchiveAssistant({
    folder: 'AdultSite',
    studioSitesRoot: tmpDir,
    dbPath,
    studio: { id: 'itc', name: 'InTheCrack', releaseTable: 'sets', performerTable: 'models' }
  });

  const status = assistant.getStatus();
  assert.equal(status.ollamaDefaults.ollamaTemperature, 0.7);
  assert.ok(Array.isArray(status.ollamaPresets) && status.ollamaPresets.includes('mistral'));

  await assert.rejects(
    () => assistant.chat({
      mode: 'ollama',
      message: 'Hello',
      modules: { ollamaEndpoint: 'https://remote-untrusted.example.com:11434' }
    }),
    (err) => err.statusCode === 400 && err.code === 'INVALID_OLLAMA_ENDPOINT'
  );

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Assistant quick-action prompts summarize archive tags and generate grounded performer biographies', async () => {
  const { createArchiveAssistant } = require('../scripts/archive_assistant');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-quick-actions-'));
  const dbPath = path.join(tmpDir, 'library.sqlite');
  const db = new (require('node:sqlite').DatabaseSync)(dbPath);
  db.exec(`
    CREATE TABLE sets (
      id INTEGER PRIMARY KEY,
      title TEXT,
      slug TEXT,
      type TEXT,
      release_date TEXT,
      shoot_location TEXT,
      rating REAL,
      model_id INTEGER
    );
    CREATE TABLE models (
      id INTEGER PRIMARY KEY,
      name TEXT,
      slug TEXT,
      country TEXT,
      measurements TEXT,
      height TEXT,
      aliases TEXT,
      bio TEXT,
      rating REAL
    );
    CREATE TABLE tags (id INTEGER PRIMARY KEY, name TEXT, slug TEXT);
    CREATE TABLE set_tags (set_id INTEGER, tag_id INTEGER);

    INSERT INTO models (id, name, slug, country, measurements, height, aliases, bio, rating) VALUES
      (1, 'Elena Vance', 'elena-vance', 'Czechia', '34D-24-35', '170 cm', 'Ellie V.', 'Studio favorite featured in outdoor European productions.', 9.6),
      (2, 'Nora Vale', 'nora-vale', 'Ukraine', '32C-23-34', '166 cm', '', 'Known for portrait studies.', 9.1);

    INSERT INTO sets (id, title, slug, type, release_date, shoot_location, rating, model_id) VALUES
      (101, 'Prague Dawn', 'prague-dawn', 'video', '2024-05-12', 'Prague', 9.7, 1),
      (102, 'Alpine Terrace', 'alpine-terrace', 'video', '2025-02-18', 'Vienna', 9.5, 1),
      (103, 'Studio Portrait', 'studio-portrait', 'photo', '2025-04-03', 'Budapest', 9.2, 2);

    INSERT INTO tags (id, name, slug) VALUES
      (1, 'Outdoor', 'outdoor'),
      (2, 'Natural Light', 'natural-light'),
      (3, 'Portrait', 'portrait');

    INSERT INTO set_tags (set_id, tag_id) VALUES
      (101, 1), (102, 1),
      (101, 2), (103, 2),
      (103, 3);
  `);
  db.close();

  const assistant = createArchiveAssistant({
    folder: 'AdultSite',
    studioSitesRoot: tmpDir,
    dbPath,
    studio: { id: 'itc', name: 'InTheCrack', releaseTable: 'sets', performerTable: 'models' }
  });

  const status = assistant.getStatus();
  assert.ok(Array.isArray(status.quickActions) && status.quickActions.length >= 2, 'status exposes quickActions metadata');
  assert.ok(status.quickActions.some(a => a.id === 'summarize-tags'), 'quickActions includes summarize-tags');
  assert.ok(status.quickActions.some(a => a.id === 'performer-bio'), 'quickActions includes performer-bio');

  // 1. Summarize Archive Tags
  const tagRes = await assistant.chat({
    mode: 'offline',
    message: 'Summarize archive tags'
  });
  assert.equal(tagRes.ok, true);
  assert.ok(tagRes.reply.includes('Archive Tag Summary'), 'tag summary includes structured heading');
  assert.ok(tagRes.reply.includes('Outdoor') && tagRes.reply.includes('Natural Light'), 'tag summary lists top indexed tags');
  assert.ok(Array.isArray(tagRes.cards) && tagRes.cards.length > 0, 'tag summary attaches collection cards');

  // 2. Generate Performer Biography (default top featured performer)
  const topBioRes = await assistant.chat({
    mode: 'offline',
    message: 'Generate a performer biography for the top featured performer'
  });
  assert.equal(topBioRes.ok, true);
  assert.ok(topBioRes.reply.includes('Biography — Elena Vance'), 'top featured performer bio resolves Elena Vance');
  assert.ok(topBioRes.reply.includes('Czechia') && topBioRes.reply.includes('34D-24-35'), 'bio weaves verified country and measurements');
  assert.ok(topBioRes.reply.includes('Prague Dawn'), 'bio highlights standout descriptive catalog releases');
  assert.ok(Array.isArray(topBioRes.cards) && topBioRes.cards.length === 1 && topBioRes.cards[0].kind === 'performer' && topBioRes.cards[0].title === 'Elena Vance', 'bio attaches only the performer profile card without separate release cards');

  // 3. Generate Performer Biography (specific named performer)
  const namedBioRes = await assistant.chat({
    mode: 'offline',
    message: 'Generate a performer biography for Nora Vale'
  });
  assert.equal(namedBioRes.ok, true);
  assert.ok(namedBioRes.reply.includes('Biography — Nora Vale'), 'named performer bio resolves Nora Vale');
  assert.ok(namedBioRes.reply.includes('Ukraine'), 'named performer bio includes verified origin');
  assert.equal(namedBioRes.cards.length, 1, 'named performer bio attaches only the performer profile card');
  assert.equal(namedBioRes.cards[0].kind, 'performer');

  // 4. Generic numbered set titles & boilerplate stub notes are cleaned up in Model Bio
  const db2 = new (require('node:sqlite').DatabaseSync)(dbPath);
  db2.exec(`
    INSERT INTO models (id, name, slug, country, measurements, height, bio, rating) VALUES
      (3, 'Lexa', 'lexa', 'Czech Republic', '', '157', 'Official InTheCrack resident studio performer.', 9.3);
    INSERT INTO sets (id, title, slug, release_date, shoot_location, model_id) VALUES
      (201, '#1679 Lexa', '1679-lexa', '2024-03-10', '', 3),
      (202, '#1656 Lexa', '1656-lexa', '2023-11-02', '', 3);
  `);
  db2.close();

  const lexaBioRes = await assistant.chat({
    mode: 'offline',
    message: 'Generate a model biography for Lexa'
  });
  assert.equal(lexaBioRes.ok, true);
  assert.ok(lexaBioRes.reply.includes("157 cm (5'2\")"), 'formats raw numeric height with cm and feet/inches');
  assert.ok(!lexaBioRes.reply.includes('Archive Notes:'), 'omits boilerplate stub bio notes');
  assert.ok(!lexaBioRes.reply.includes('#1679 Lexa, #1656 Lexa'), 'does not dump generic numbered set titles as a raw list');
  assert.equal(lexaBioRes.cards.length, 1, 'attaches only Lexa profile card without separate set cards');
  assert.equal(lexaBioRes.cards[0].title, 'Lexa');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('/open command opens specific model page by name (e.g. Luxe La Fox) and getSuggestions returns live catalog suggestions', async () => {
  const { createArchiveAssistant } = require('../scripts/archive_assistant');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-open-model-'));
  const dbPath = path.join(tmpDir, 'library.sqlite');
  const db = new (require('node:sqlite').DatabaseSync)(dbPath);
  db.exec(`
    CREATE TABLE sets (id INTEGER PRIMARY KEY, title TEXT, slug TEXT, shoot_location TEXT, model_id INTEGER);
    CREATE TABLE models (id INTEGER PRIMARY KEY, name TEXT, slug TEXT, country TEXT, aliases TEXT, rating REAL);
    CREATE TABLE tags (id INTEGER PRIMARY KEY, name TEXT, slug TEXT);
    CREATE TABLE set_tags (set_id INTEGER, tag_id INTEGER);

    INSERT INTO models (id, name, slug, country, aliases, rating) VALUES
      (1, 'Luxe La Fox', 'luxe-la-fox', 'United States', 'Luxe Fox', 9.8),
      (2, 'Elena Vance', 'elena-vance', 'Czechia', '', 9.4);
    INSERT INTO sets (id, title, slug, shoot_location, model_id) VALUES
      (101, 'Velvet Suite', 'velvet-suite', 'Miami', 1),
      (102, 'Prague Morning', 'prague-morning', 'Prague', 2);
    INSERT INTO tags (id, name, slug) VALUES (1, 'Glamour', 'glamour');
    INSERT INTO set_tags (set_id, tag_id) VALUES (101, 1);
  `);
  db.close();

  const assistant = createArchiveAssistant({
    folder: 'AdultSite',
    studioSitesRoot: tmpDir,
    dbPath,
    studio: { id: 'itc', name: 'InTheCrack', releaseTable: 'sets', performerTable: 'models' }
  });

  // 1. Direct "/open Luxe La Fox" navigates straight to her model page
  const directRes = await assistant.chat({ mode: 'offline', message: '/open Luxe La Fox' });
  assert.equal(directRes.ok, true);
  assert.equal(directRes.actions[0]?.type, 'navigate');
  assert.equal(directRes.actions[0]?.target, '#/models/luxe-la-fox', 'navigates to Luxe La Fox model page');
  assert.ok(directRes.reply.includes('Luxe La Fox'), 'reply confirms opening Luxe La Fox');
  assert.ok(Array.isArray(directRes.cards) && directRes.cards.some(c => c.title === 'Luxe La Fox'), 'attaches performer card');

  // 2. Explicit "/open model Luxe La Fox" navigates straight to her model page
  const prefixedRes = await assistant.chat({ mode: 'offline', message: '/open model Luxe La Fox' });
  assert.equal(prefixedRes.ok, true);
  assert.equal(prefixedRes.actions[0]?.target, '#/models/luxe-la-fox');

  // 3. Natural language alias "open Luxe La Fox" routes to /open and opens model page
  const aliasRes = await assistant.chat({ mode: 'offline', message: 'open Luxe La Fox' });
  assert.equal(aliasRes.ok, true);
  assert.equal(aliasRes.actions[0]?.target, '#/models/luxe-la-fox');

  // 4. Built-in destinations still work ("/open map", "/open models")
  const mapRes = await assistant.chat({ mode: 'offline', message: '/open map' });
  assert.equal(mapRes.actions[0]?.target, '#/map');
  const modelsRes = await assistant.chat({ mode: 'offline', message: '/open models' });
  assert.equal(modelsRes.actions[0]?.target, '#/models');

  // 5. Explicit "/open model <unknown>" reports clean not-found instead of hijacking search
  const missingModelRes = await assistant.chat({ mode: 'offline', message: '/open model Nonexistent Star' });
  assert.equal(missingModelRes.ok, true);
  assert.equal(missingModelRes.actions.length, 0);
  assert.ok(/Could not find/i.test(missingModelRes.reply));

  // 6. Live suggestions endpoint helper & status suggestionSeed
  const status = assistant.getStatus();
  assert.ok(status.suggestionSeed.performers.some(p => p.name === 'Luxe La Fox'), 'status includes Luxe La Fox in suggestionSeed');
  const sug = assistant.getSuggestions({ query: 'Lux', kind: 'performers', limit: 5 });
  assert.equal(sug.ok, true);
  assert.equal(sug.performers[0]?.name, 'Luxe La Fox');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Local Qwen3-TTS config validation, voice commands, /who is multi-word alias, and custom aliases work end to end', async () => {
  const {
    createArchiveAssistant,
    sanitizeTtsOptions,
    stripMarkdownForSpeech
  } = require('../scripts/archive_assistant');
  const {
    sanitizeCustomAliases,
    expandCustomAliases,
    parseSlashCommand
  } = require('../scripts/assistant_commands');

  // 1. Strict localhost-only SSRF validation for Local Qwen3-TTS endpoint
  const validTts = sanitizeTtsOptions({
    ttsEndpoint: 'http://127.0.0.1:8880/',
    ttsModel: 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice',
    ttsVoice: 'Vivian',
    ttsSpeed: 1.35,
    ttsInstructions: 'Warm narrator'
  });
  assert.equal(validTts.endpoint, 'http://127.0.0.1:8880');
  assert.equal(validTts.voice, 'Vivian');
  assert.equal(validTts.speed, 1.35);

  assert.throws(
    () => sanitizeTtsOptions({ ttsEndpoint: 'https://evil.example.com' }),
    (err) => err.statusCode === 400 && err.code === 'INVALID_TTS_ENDPOINT',
    'blocks remote HTTPS TTS endpoint'
  );
  assert.throws(
    () => sanitizeTtsOptions({ ttsEndpoint: 'http://169.254.169.254/latest/meta-data' }),
    (err) => err.statusCode === 400 && err.code === 'INVALID_TTS_ENDPOINT',
    'blocks cloud metadata IP for TTS endpoint'
  );

  // 2. Markdown speech cleaner
  assert.equal(
    stripMarkdownForSpeech('**Luxe La Fox** · `Czechia` — [Profile](#/models/luxe-la-fox)\n- Set 1'),
    'Luxe La Fox, Czechia, Profile Set 1'
  );

  // 3. Built-in /who and /who is multi-word aliases + custom user aliases
  const custom = sanitizeCustomAliases([
    { alias: 'm', target: '/open' },
    { alias: '/tags', target: 'Summarize archive tags' },
    { alias: '/who is', target: '/whois' }
  ]);
  assert.equal(custom.length, 3);
  assert.equal(custom[0].alias, '/m', 'auto-prefixes leading slash on custom aliases');
  assert.equal(expandCustomAliases('/m Luxe La Fox', custom), '/open Luxe La Fox');
  assert.equal(expandCustomAliases('/tags', custom), 'Summarize archive tags');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-tts-alias-'));
  const dbPath = path.join(tmpDir, 'library.sqlite');
  const db = new (require('node:sqlite').DatabaseSync)(dbPath);
  db.exec(`
    CREATE TABLE sets (id INTEGER PRIMARY KEY, title TEXT, slug TEXT, release_date TEXT, shoot_location TEXT, model_id INTEGER);
    CREATE TABLE models (id INTEGER PRIMARY KEY, name TEXT, slug TEXT, country TEXT, measurements TEXT, height INTEGER, weight INTEGER, ethnicity TEXT, aliases TEXT, bio TEXT, rating REAL);
    INSERT INTO models (id, name, slug, country, measurements, height, weight, ethnicity, aliases, bio, rating) VALUES
      (1, 'Luxe La Fox', 'luxe-la-fox', 'United States', '34D-24-35', 168, 53, 'Mixed', 'Luxe', 'Featured studio model.', 9.7);
    INSERT INTO sets (id, title, slug, release_date, shoot_location, model_id) VALUES
      (10, '#2096 Luxe La Fox', '2096-luxe-la-fox', '2025-11-10', 'Miami', 1);
  `);
  db.close();

  const assistant = createArchiveAssistant({
    folder: 'AdultSite',
    studioSitesRoot: tmpDir,
    dbPath,
    studio: { id: 'itc', name: 'InTheCrack', releaseTable: 'sets', performerTable: 'models' }
  });

  // Status exposes TTS presets/voices/languages and voice commands
  const status = assistant.getStatus();
  assert.ok(Array.isArray(status.ttsPresets) && status.ttsPresets.some(p => p.includes('Qwen3-TTS')));
  assert.ok(Array.isArray(status.ttsVoices) && status.ttsVoices.includes('Vivian'));
  assert.ok(status.commands.some(c => c.name === 'speak'));
  assert.ok(status.commands.some(c => c.name === 'mute'));
  assert.ok(status.commands.some(c => c.name === 'voice'));

  const parsedWhoIs = parseSlashCommand('/who is Luxe La Fox', status.commands);
  assert.equal(parsedWhoIs?.command, 'whois');
  assert.equal(parsedWhoIs?.args, 'Luxe La Fox');

  // /who is Luxe La Fox executes /whois dossier directly (single profile card, no separate release cards)
  const whoIsRes = await assistant.chat({ mode: 'offline', message: '/who is Luxe La Fox' });
  assert.equal(whoIsRes.ok, true);
  assert.equal(whoIsRes.commandUsed, '/whois');
  assert.ok(whoIsRes.reply.includes('Luxe La Fox'), '/who is returns performer dossier');
  assert.ok(!whoIsRes.reply.includes('recent sets shown'), '/who is must not show legacy release list header');
  assert.equal(whoIsRes.cards.length, 1, '/who is attaches only the performer profile card');
  assert.equal(whoIsRes.cards[0].kind, 'performer', '/who is card must be performer');
  assert.ok(whoIsRes.cards.some(c => c.href === '#/models/luxe-la-fox'));

  // /who Luxe La Fox also resolves cleanly
  const whoRes = await assistant.chat({ mode: 'offline', message: '/who Luxe La Fox' });
  assert.equal(whoRes.commandUsed, '/whois');
  assert.ok(whoRes.reply.includes('Luxe La Fox'));

  // Custom alias passed in modules.customAliases expands before command execution
  const customAliasRes = await assistant.chat({
    mode: 'offline',
    message: '/m Luxe La Fox',
    modules: { customAliases: [{ alias: '/m', target: '/open' }] }
  });
  assert.equal(customAliasRes.commandUsed, '/open');
  assert.equal(customAliasRes.actions[0]?.target, '#/models/luxe-la-fox');

  // Voice commands return client TTS actions
  const speakRes = await assistant.chat({ mode: 'offline', message: '/speak Hello vault' });
  assert.equal(speakRes.commandUsed, '/speak');
  assert.equal(speakRes.actions[0]?.type, 'tts_speak');
  assert.equal(speakRes.actions[0]?.text, 'Hello vault');

  const muteRes = await assistant.chat({ mode: 'offline', message: '/mute' });
  assert.equal(muteRes.commandUsed, '/mute');
  assert.equal(muteRes.actions[0]?.type, 'tts_stop');

  const voiceRes = await assistant.chat({ mode: 'offline', message: '/voice Serena' });
  assert.equal(voiceRes.commandUsed, '/voice');
  assert.equal(voiceRes.actions[0]?.type, 'tts_voice');
  assert.equal(voiceRes.actions[0]?.voice, 'Serena');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Archive Assistant status exposes all 6 studio-localized quick-action catalog presets', () => {
  const { createArchiveAssistant } = require('../scripts/archive_assistant');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-quick-chips-'));
  const dbPath = path.join(tmpDir, 'library.sqlite');
  const db = new (require('node:sqlite').DatabaseSync)(dbPath);
  db.exec(`
    CREATE TABLE movies (id INTEGER PRIMARY KEY, title TEXT, slug TEXT, release_date TEXT);
    CREATE TABLE performers (id INTEGER PRIMARY KEY, name TEXT, slug TEXT);
  `);
  db.close();

  const assistant = createArchiveAssistant({
    folder: 'CinemaVault',
    studioSitesRoot: tmpDir,
    dbPath,
    studio: { id: 'cv', name: 'CinemaVault', releaseTable: 'movies', performerTable: 'performers' }
  });

  const status = assistant.getStatus();
  assert.ok(Array.isArray(status.quickActions), 'status.quickActions must be an array');
  assert.equal(status.quickActions.length, 6, 'exposes all 6 catalog quick-action presets');

  const ids = status.quickActions.map(q => q.id);
  assert.deepEqual(ids, [
    'summarize-tags',
    'performer-bio',
    'vault-stats',
    'top-rated',
    'random-pick',
    'archive-gaps'
  ]);

  const byId = Object.fromEntries(status.quickActions.map(q => [q.id, q]));
  assert.equal(byId['vault-stats'].prompt, '/stats');
  assert.equal(byId['top-rated'].prompt, '/top');
  assert.equal(byId['random-pick'].prompt, '/random');
  assert.equal(byId['archive-gaps'].prompt, '/gaps');
  assert.ok(byId['vault-stats'].title.includes('CinemaVault'), 'localizes studio name in preset tooltip');
  assert.ok(byId['top-rated'].title.toLowerCase().includes('movies'), 'localizes release table label in preset tooltip');
  assert.ok(status.quickActions.every(q => typeof q.icon === 'string' && q.icon.length > 0), 'every preset includes an icon key');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Release slug normalization and assistant fallback never emit dead official-match links', async () => {
  const { parseSetNumberFromIdentifier } = require('../scripts/collection_context_service');
  assert.equal(parseSetNumberFromIdentifier('itc-missing-1679/'), 1679);
  assert.equal(parseSetNumberFromIdentifier('2096-luxe%20la%20fox/'), 2096);
  assert.equal(parseSetNumberFromIdentifier('official-match'), null);

  const coreApp = fs.readFileSync(path.join(__dirname, '..', 'core', 'client', 'js', 'app.js'), 'utf8');
  assert.ok(coreApp.includes('<h2>Release Not Found</h2>'), 'renderSetDetail must render a graceful Release Not Found state');
  assert.ok(!coreApp.includes("throw new Error('Release not found in local vault or studio catalog')"), 'renderSetDetail must not throw uncaught Route rendering error');

  const { createArchiveAssistant } = require('../scripts/archive_assistant');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-no-dead-links-'));
  const dbPath = path.join(tmpDir, 'library.sqlite');
  const db = new (require('node:sqlite').DatabaseSync)(dbPath);
  db.exec(`
    CREATE TABLE sets (id INTEGER PRIMARY KEY, title TEXT, slug TEXT, release_date TEXT, set_number INTEGER, type TEXT);
    CREATE TABLE models (id INTEGER PRIMARY KEY, name TEXT, slug TEXT);
  `);
  db.close();

  const assistant = createArchiveAssistant({
    folder: 'NoCatalogVault',
    vaultRoot: tmpDir,
    studioSitesRoot: tmpDir,
    dbPath,
    studio: { id: 'nc', name: 'NoCatalogVault', releaseTable: 'sets', performerTable: 'models' }
  });

  const origFetch = global.fetch;
  global.fetch = async () => ({ ok: false, json: async () => ({}) });
  try {
    const res = await assistant.chat({ mode: 'offline', message: '/top' });
    const cards = Array.isArray(res?.cards) ? res.cards : [];
    for (const card of cards) {
      assert.ok(!String(card.href || '').includes('official-match'), 'card href must not point to official-match');
      assert.ok(!String(card.href || '').includes('official-remote'), 'card href must not point to official-remote');
      if (String(card.title || '').includes('Official API Remote Result')) {
        assert.equal(card.href, '', 'synthetic fallback card must be non-navigable');
      }
    }
  } finally {
    global.fetch = origFetch;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Monochrome preview consistency holds across all 9 vaults and widgets, and Profile Picture Picker replaces hero pin bar and slider', () => {
  const root = path.join(__dirname, '..');
  const vaults = [
    'AdultSite', 'DigitalDesire', 'MetArtArchive', 'TwistysArchive',
    'GiveMePink', 'Girlsway', 'CinemaVault', 'WeLiveTogether', 'PenthouseArchive'
  ];

  // Every vault stylesheet must stay strictly 100% grayscale on missing/catalog/monochrome rules
  for (const vault of vaults) {
    const css = fs.readFileSync(path.join(root, vault, 'client', 'css', 'styles.css'), 'utf8');
    const non100 = css.match(/filter:[^;\n]*grayscale\((?!100%)\d+%/g) || [];
    assert.equal(non100.length, 0, `${vault} must not contain partial/color-flash grayscale rules: ${non100.join(', ')}`);
    assert.ok(css.includes('.search-ac-thumb.is-missing-thumb'), `${vault} missing search autocomplete monochrome rule`);
  }

  // Shared widgets mark & style missing/catalog previews consistently
  const dpJs = fs.readFileSync(path.join(root, 'scripts', 'dynamic_portraits.js'), 'utf8');
  const dpCss = fs.readFileSync(path.join(root, 'scripts', 'dynamic_portraits.css'), 'utf8');
  const clJs = fs.readFileSync(path.join(root, 'scripts', 'collection_linking.js'), 'utf8');
  const clCss = fs.readFileSync(path.join(root, 'scripts', 'collection_linking.css'), 'utf8');
  const atJs = fs.readFileSync(path.join(root, 'scripts', 'age_timeline.js'), 'utf8');
  const atCss = fs.readFileSync(path.join(root, 'scripts', 'age_timeline.css'), 'utf8');
  const adJs = fs.readFileSync(path.join(root, 'scripts', 'assistant_drawer.js'), 'utf8');
  const adCss = fs.readFileSync(path.join(root, 'scripts', 'assistant_drawer.css'), 'utf8');
  const searchJs = fs.readFileSync(path.join(root, 'core', 'client', 'js', 'search_engine.js'), 'utf8');

  assert.ok(dpJs.includes("'model-missing-avatar'") && dpJs.includes('syncMonochromeClasses'), 'dynamic_portraits.js must mirror monochrome classes onto buffer image');
  assert.ok(dpJs.includes('openPhotoPicker') && dpJs.includes('dp-hero-change-btn'), 'dynamic_portraits.js must provide Change Photo picker modal');
  assert.ok(!dpJs.includes('dp-hero-track') && !dpJs.includes('data-dp-action="pin"'), 'dynamic_portraits.js must remove hero slider track and pushpin button');
  assert.ok(dpCss.includes('.dp-picker-dialog') && !dpCss.includes('.dp-hero-track') && !dpCss.includes('.dp-card-pin-mark'), 'dynamic_portraits.css must replace slider/pin styles with picker modal styles');

  assert.ok(clJs.includes('cl-is-missing') && clCss.includes('.cl-catalog-cover-img'), 'collection_linking must apply monochrome styles to catalog previews');
  assert.ok(atJs.includes('isMissingPortrait') && atCss.includes('.at-portrait-img.is-missing'), 'age_timeline must support monochrome styling on catalog portraits');
  assert.ok(adJs.includes('va-card-thumb') && adJs.includes('isMissingCard') && adCss.includes('.va-card-thumb.is-missing'), 'assistant_drawer must style missing catalog card thumbs in monochrome');
  assert.ok(searchJs.includes('is-missing-thumb'), 'search_engine.js must mark missing catalog autocomplete thumbnails');

  // Verify portrait/cover dedupe and fullscreen Lightbox monochrome styling
  assert.ok(dpJs.includes('canonicalFrameKey'), 'dynamic_portraits.js must deduplicate /api/itc/portrait and /api/itc/cover by set number');
  const lbJs = fs.readFileSync(path.join(root, 'core', 'client', 'js', 'lightbox.js'), 'utf8');
  assert.ok(lbJs.includes('is-monochrome') && lbJs.includes('isMonochrome'), 'lightbox.js must toggle monochrome mode');
  const adultCss = fs.readFileSync(path.join(root, 'AdultSite', 'client', 'css', 'styles.css'), 'utf8');
  assert.ok(adultCss.includes('#lightboxModal.is-monochrome #lbMainImage'), 'styles.css must render monochrome Lightbox images');
});

test('Catalog Studio Chapters 16:9 monochrome clip thumbnails and context-aware Photo Sets / Video / Performer Prev/Next navigation', () => {
  const root = path.resolve(__dirname, '..');
  const metadataSync = require('../AdultSite/server/metadata_sync');
  const { resolveCollectionContext } = require('../scripts/collection_context_service');

  // 1. Safe clip-thumb stem extraction & extension allowlist
  assert.equal(
    metadataSync.extractClipThumbStem({ videos: [{ filename: '2096_01_higheranassskort1280x720.mp4' }] }),
    '2096_01_higheranassskort'
  );
  assert.equal(
    metadataSync.extractClipThumbStem({ videos: [{ filename: '../evil/path1280x720.mp4' }] }),
    ''
  );
  assert.equal(metadataSync.normalizeClipThumbExt({ thumbnail: 'webp' }), 'webp');
  assert.equal(metadataSync.normalizeClipThumbExt({ thumbnail: 'svg' }), 'jpg');

  // 2. Context API enriches chapters with thumb_url + fallback_thumb_url and returns browseNav
  const ctx = resolveCollectionContext({
    folder: 'AdultSite',
    studio: { id: 'inthecrack', performerTable: 'models', releaseTable: 'sets' },
    studioSitesRoot: root,
    identifier: '2096'
  });
  assert.ok(ctx && ctx.release, 'Context must resolve set #2096');
  assert.ok(Array.isArray(ctx.release.chapters) && ctx.release.chapters.length > 0, 'Chapters must be present');
  assert.equal(ctx.release.chapters[0].thumb_url, '/api/itc/clip-thumb/2096/1');
  assert.equal(ctx.release.chapters[0].fallback_thumb_url, '/api/itc/cover/2096');
  assert.ok(ctx.browseNav && ctx.browseNav.total > 1, 'browseNav fallback must be populated');

  // 3. CollectionLinking switches cleanly between Photo Sets, Video, Performer, and direct browseNav
  const clJs = fs.readFileSync(path.join(root, 'scripts', 'collection_linking.js'), 'utf8');
  const clCss = fs.readFileSync(path.join(root, 'scripts', 'collection_linking.css'), 'utf8');
  assert.ok(clCss.includes('.cl-chapter-thumb-wrap') && clCss.includes('aspect-ratio: 16 / 9'), 'CSS must define 16:9 chapter thumb container');
  assert.ok(clCss.includes('.cl-chapter-thumb') && clCss.includes('.cl-nav-mode-toggle'), 'CSS must include monochrome chapter thumb and mode toggle');
  assert.ok(clJs.includes('data-fallback-cover') && clJs.includes('recordBrowseContext'), 'JS must support fallback chain and browse context persistence');

  const store = new Map();
  const prevSession = global.sessionStorage;
  global.sessionStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  try {
    delete require.cache[require.resolve('../scripts/collection_linking')];
    const cl = require('../scripts/collection_linking');

    // Photo Sets origin with active list snapshot
    cl.recordOrigin({ type: 'directory', label: 'Photo Sets', url: '/sets?type=photo&sort=oldest' });
    cl.recordBrowseContext({
      mode: 'photo',
      label: 'Photo Sets',
      originUrl: '/sets?type=photo&sort=oldest',
      scope: 'missing',
      total: 3,
      offset: 3,
      hasMore: false,
      items: [
        { id: 'itc-missing-2095', slug: 'itc-missing-2095', set_number: 2095, title: '#2095 Prev Photo', type: 'photo', is_missing: true },
        { id: 'itc-missing-2096', slug: 'itc-missing-2096', set_number: 2096, title: '#2096 Current', type: 'hybrid', is_missing: true },
        { id: 'itc-missing-2097', slug: 'itc-missing-2097', set_number: 2097, title: '#2097 Next Photo', type: 'photo', is_missing: true }
      ]
    });

    const fromPhoto = cl.resolveNavModes(ctx);
    assert.equal(fromPhoto.defaultKey, 'browse', 'Must default to Photo Sets list when coming from Photo Sets');
    assert.equal(fromPhoto.modes.browse.prevLabel, '← Prev Photo Set');
    assert.equal(fromPhoto.modes.browse.nextLabel, 'Next Photo Set →');
    assert.equal(fromPhoto.modes.browse.prev.set_number, 2095);
    assert.equal(fromPhoto.modes.browse.next.set_number, 2097);

    // Performer origin switches default back to Performer discography
    cl.recordOrigin({ type: 'performer', label: 'Luxe La Fox', slug: 'luxe-la-fox', url: '/models/luxe-la-fox' });
    const fromPerf = cl.resolveNavModes(ctx);
    assert.equal(fromPerf.defaultKey, 'performer', 'Must default to Performer mode when coming from Performer profile');
    assert.ok(fromPerf.modes.browse && fromPerf.modes.performer, 'Both toggleable modes should remain available');

    // Direct URL visit falls back to server browseNav
    cl.clearOrigin();
    cl.clearBrowseContext();
    const directNav = cl.resolveNavModes(ctx);
    assert.equal(directNav.defaultKey, 'browse', 'Direct visit should default to global media-type browseNav');
    assert.ok(directNav.modes.browse.total > 1);
  } finally {
    global.sessionStorage = prevSession;
  }
});

test('Shared Admin Backend Extensions enforce sanitization, cache confinement, responsive CSS, cache-busting, and replace native alerts/confirms', () => {
  const rootDir = path.join(__dirname, '..');
  const os = require('node:os');
  const ext = require('../core/server/admin_extensions');

  // 1. Display config sanitization & exact Map theme IDs
  const cleanDisp = ext.sanitizeDisplayConfig({
    chapterThumbsEnabled: false,
    defaultNavMode: 'performer',
    defaultMapTheme: 'topographic',
    defaultMapPin: '<script>italy',
    dynPickerMonochrome: false
  });
  assert.equal(cleanDisp.chapterThumbsEnabled, false);
  assert.equal(cleanDisp.defaultNavMode, 'performer');
  assert.equal(cleanDisp.defaultMapTheme, 'topographic');
  assert.equal(cleanDisp.defaultMapPin.includes('<'), false);
  assert.equal(cleanDisp.dynPickerMonochrome, false);

  const invalidDisp = ext.sanitizeDisplayConfig({ defaultNavMode: 'invalid', defaultMapTheme: 'bogus' });
  assert.equal(invalidDisp.defaultNavMode, 'auto');
  assert.equal(invalidDisp.defaultMapTheme, 'midnight');

  // 2. Assistant defaults sanitization blocks non-localhost endpoints
  const cleanAsst = ext.sanitizeAssistantDefaults({
    persona: 'expert',
    ollamaEndpoint: 'http://169.254.169.254/latest/meta-data/',
    ttsEndpoint: 'https://evil.example.com/tts',
    ttsSpeed: 9.5
  });
  assert.equal(cleanAsst.persona, 'expert');
  assert.equal(cleanAsst.ollamaEndpoint, 'http://127.0.0.1:11434');
  assert.equal(cleanAsst.ttsEndpoint, 'http://127.0.0.1:8880');
  assert.equal(cleanAsst.ttsSpeed, 2.0);

  // 3. Audit text scrubbing & append/read roundtrip
  const scrubbed = ext.scrubAuditText('Bearer sk-secret123 api_key=AIzaSyDummy12345678901234567890');
  assert.ok(!scrubbed.includes('sk-secret123'), 'Bearer tokens must be redacted');
  assert.ok(!scrubbed.includes('AIzaSyDummy'), 'API keys must be redacted');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-audit-test-'));
  try {
    const logger = ext.createAuditLogger({ dataDir: tmpDir, folder: 'AdultSite' });
    logger.append({ category: 'cache', action: 'purge_cache', summary: 'Cleared Bearer topsecret' });
    const rows = logger.read({ category: 'cache', limit: 10 });
    assert.equal(rows.length, 1);
    assert.ok(!rows[0].summary.includes('topsecret'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 4. Cache bucket path confinement across primary & sister vaults
  const fakeCache = path.resolve(path.join(os.tmpdir(), 'vault-cache-test'));
  for (const folder of ['AdultSite', 'DigitalDesire']) {
    const buckets = ext.getCacheBuckets(fakeCache, folder);
    assert.ok(buckets.length >= 4, `${folder} must define cache buckets`);
    for (const b of buckets) {
      assert.ok(b.fullPath.startsWith(fakeCache + path.sep), `${folder}:${b.id} must stay confined under cacheDir`);
    }
  }

  // 5. Responsive CSS tokens & @media rules
  const adminCss = fs.readFileSync(path.join(rootDir, 'core', 'client', 'css', 'admin.css'), 'utf8');
  assert.ok(adminCss.includes('--font-sans:'), 'admin.css must define --font-sans');
  assert.ok(adminCss.includes('--font-mono:'), 'admin.css must define --font-mono');
  assert.ok(adminCss.includes('@media (max-width: 1024px)'), 'admin.css must include tablet breakpoint');
  assert.ok(adminCss.includes('@media (max-width: 640px)'), 'admin.css must include mobile breakpoint');
  assert.ok(adminCss.includes('.admin-confirm-overlay'), 'admin.css must style async confirm dialog');

  // 6. Admin HTML tabs, refreshed portrait picker, and cache-busting query strings
  const adminHtml = fs.readFileSync(path.join(rootDir, 'core', 'client', 'admin.html'), 'utf8');
  assert.ok(adminHtml.includes('data-tab="cache"'), 'admin.html must include Cache & Assets nav tab');
  assert.ok(adminHtml.includes('id="panelCache"'), 'admin.html must include panelCache');
  assert.ok(!adminHtml.includes('adminPrefDynPortraitsScope'), 'stale Dynamic Portraits scope select must be replaced');
  assert.ok(!adminHtml.includes('adminPrefDynPortraitsCadence'), 'stale Dynamic Portraits cadence select must be replaced');
  assert.ok(!adminHtml.includes('adminPrefDynPortraitsSource'), 'stale Dynamic Portraits source select must be replaced');
  for (const asset of [
    '/css/admin.css?v=2.1',
    '/js/admin_passcode.js?v=1.1',
    '/js/api_explorer.js?v=1.1',
    '/js/admin_permalinks.js?v=1.1',
    '/js/admin_ai_studio.js?v=1.1',
    '/js/admin.js?v=2.1',
    '/js/admin_extensions.js?v=1.1'
  ]) {
    assert.ok(adminHtml.includes(asset), `admin.html must reference cache-busted ${asset}`);
  }

  // 7. Zero native alert()/confirm() calls in admin client scripts
  for (const rel of ['admin.js', 'admin_permalinks.js', 'admin_ai_studio.js', 'api_explorer.js', 'admin_extensions.js']) {
    const src = fs.readFileSync(path.join(rootDir, 'core', 'client', 'js', rel), 'utf8');
    assert.ok(!/\b(alert|confirm)\s*\(/.test(src), `core/client/js/${rel} must not call native alert() or confirm()`);
  }
});

test('Extended assistant Scene/Clip & Admin/Sync slash commands and Admin Docs tab work end to end', () => {
  const rootDir = path.join(__dirname, '..');
  const extCmd = require('../scripts/assistant_extended_commands');
  const { getCommandCatalog } = require('../scripts/assistant_commands');

  const catalog = getCommandCatalog({ releaseSingular: 'set', releasePlural: 'sets', performerSingular: 'model', performerPlural: 'models' });
  const names = new Set(catalog.map((c) => c.name));
  for (const expected of ['scene', 'clips', 'findclip', 'runtime', 'play', 'seek', 'nextclip', 'prevclip', 'next', 'prev', 'navmode', 'sync', 'cache', 'prewarm', 'posture', 'audit', 'dlq', 'admin']) {
    assert.ok(names.has(expected), `Command catalog must include /${expected}`);
  }

  const h = extCmd.createExtendedCommandHandlers({
    studio: { name: 'AdultSite' },
    vaultRoot: path.join(rootDir, 'AdultSite'),
    labels: { releaseRoute: '#/sets/' }
  });

  // /sync subcommands map to real endpoints
  assert.equal(h.execute('sync', 'models').actions[0].endpoint, '/api/metadata/sync-performers');
  assert.equal(h.execute('sync', 'bios').actions[0].endpoint, '/api/performers/enrich-all');
  assert.equal(h.execute('sync', 'bio Jane Doe').actions[0].endpoint, '/api/performers/lookup?name=Jane%20Doe');
  assert.equal(h.execute('sync', 'model 42').actions[0].endpoint, '/api/models/42/sync-itc');
  assert.equal(h.execute('sync', 'durations').actions[0].endpoint, '/api/catalog/exact-durations');
  assert.equal(h.execute('sync', 'test stashdb').actions[0].endpoint, '/api/stashdb/test');

  // Destructive commands require inline confirmation
  const purge = h.execute('cache', 'purge clip_thumbs').actions[0];
  assert.equal(purge.danger, true);
  assert.ok(purge.confirmMessage && purge.confirmMessage.length > 10);

  const dlqClear = h.execute('dlq', 'clear').actions[0];
  assert.equal(dlqClear.danger, true);
  assert.ok(dlqClear.confirmMessage && dlqClear.confirmMessage.length > 10);

  // Scene/clip player commands & /admin deep link
  assert.equal(h.execute('play', '2.1').actions[0].type, 'play_chapter');
  assert.equal(h.execute('seek', '04:30').actions[0].timestamp, '04:30');
  assert.equal(h.execute('navmode', 'browse').actions[0].mode, 'browse');
  assert.equal(h.execute('admin', 'docs').actions[0].tab, 'docs');

  // Admin Docs tab exists and both validTabs allow cache + docs
  const adminHtml = fs.readFileSync(path.join(rootDir, 'core', 'client', 'admin.html'), 'utf8');
  assert.ok(adminHtml.includes('data-tab="docs"'), 'admin.html must include Docs & Commands nav button');
  assert.ok(adminHtml.includes('id="panelDocs"'), 'admin.html must include panelDocs section');
  assert.ok(adminHtml.includes('id="adminDocsCommandsBody"'), 'panelDocs must render live command table');

  const adminJs = fs.readFileSync(path.join(rootDir, 'core', 'client', 'js', 'admin.js'), 'utf8');
  const matches = adminJs.match(/'cache', 'scrapers', 'ai', 'prefs', 'vaultHealth', 'api', 'docs'/g) || [];
  assert.ok(matches.length >= 2, 'admin.js must include cache and docs in both switchAdminTab and initialTab validTabs');
});

test('Twistys-only /totm and /toty commands filter by year, range, month, performer, and availability', () => {
  const rootDir = path.join(__dirname, '..');
  const extCmd = require('../scripts/assistant_extended_commands');
  const { getCommandCatalog } = require('../scripts/assistant_commands');

  const labels = { releaseSingular: 'set', releasePlural: 'sets', performerSingular: 'model', performerPlural: 'models', releaseRoute: '#/sets/', performerRoute: '#/models/' };

  // Scoped strictly to TwistysArchive
  const twistysNames = new Set(getCommandCatalog(labels, { id: 'twistys', name: 'Twistys Archive' }, path.join(rootDir, 'TwistysArchive')).map((c) => c.name));
  assert.ok(twistysNames.has('totm') && twistysNames.has('toty'), 'Twistys catalog must expose /totm and /toty');

  const adultNames = new Set(getCommandCatalog(labels, { id: 'adultsite', name: 'InTheCrack' }, path.join(rootDir, 'AdultSite')).map((c) => c.name));
  assert.ok(!adultNames.has('totm') && !adultNames.has('toty'), 'Non-Twistys vaults must not expose /totm or /toty');

  const sampleAwards = [
    { type: 'toty', year: 2024, month: 12, model_name: 'Alice Star', model_slug: 'alice-star', title: 'TOTY 2024 Crown', set_slug: 'toty-2024', is_missing: 0 },
    { type: 'totm', year: 2024, month: 6, model_name: 'Bella Sky', model_slug: 'bella-sky', title: 'TOTM June 2024', set_slug: 'totm-jun-2024', is_missing: 1 },
    { type: 'totm', year: 2022, month: 3, model_name: 'Clara Sun', model_slug: 'clara-sun', title: 'TOTM March 2022', set_slug: 'totm-mar-2022', is_missing: 0 },
    { type: 'toty', year: 2020, month: 12, model_name: 'Dana Moon', model_slug: 'dana-moon', title: 'TOTY 2020 Crown', set_slug: 'toty-2020', is_missing: 1 }
  ];

  const h = extCmd.createExtendedCommandHandlers({
    studio: { id: 'twistys', name: 'Twistys Archive' },
    vaultRoot: path.join(rootDir, 'TwistysArchive'),
    labels,
    awardsLoader: () => sampleAwards
  });

  // Year range
  const rangeRes = h.execute('totm', '2022-2024');
  assert.ok(rangeRes.reply.includes('Alice Star') && rangeRes.reply.includes('Bella Sky') && rangeRes.reply.includes('Clara Sun'));
  assert.ok(!rangeRes.reply.includes('Dana Moon'));

  // Specific month + year
  const moRes = h.execute('totm', 'june 2024');
  assert.ok(moRes.reply.includes('Bella Sky'));
  assert.ok(!moRes.reply.includes('Clara Sun'));

  // YYYY-MM shorthand
  const ymRes = h.execute('totm', '2022-03');
  assert.ok(ymRes.reply.includes('Clara Sun'));
  assert.equal(ymRes.cards.length, 1);

  // Availability filter
  const missRes = h.execute('totm', 'missing');
  assert.ok(missRes.reply.includes('Bella Sky') && missRes.reply.includes('Dana Moon'));
  assert.ok(!missRes.reply.includes('Alice Star'));

  // TOTY single year & range
  const totyYear = h.execute('toty', '2024');
  assert.ok(totyYear.reply.includes('Alice Star'));
  assert.ok(!totyYear.reply.includes('Dana Moon'));

  const totyRange = h.execute('toty', '2020-2024');
  assert.ok(totyRange.reply.includes('Alice Star') && totyRange.reply.includes('Dana Moon'));
  assert.ok(!totyRange.reply.includes('Bella Sky'));

  // Performer name filter
  const nameRes = h.execute('totm', 'Bella');
  assert.ok(nameRes.reply.includes('Bella Sky') && !nameRes.reply.includes('Clara Sun'));
});

test('Unified architectural button, chip, and unboxed metadata design system rolls out across vaults, Admin, Search, Assistant, and Ecosystem Bar', () => {
  const rootDir = path.join(__dirname, '..');
  const uiControlsCss = fs.readFileSync(path.join(rootDir, 'core', 'client', 'css', 'ui_controls.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(rootDir, 'core', 'client', 'js', 'app.js'), 'utf8');
  const adminHtml = fs.readFileSync(path.join(rootDir, 'core', 'client', 'admin.html'), 'utf8');
  const adminCss = fs.readFileSync(path.join(rootDir, 'core', 'client', 'css', 'admin.css'), 'utf8');
  const searchRedesignCss = fs.readFileSync(path.join(rootDir, 'core', 'client', 'css', 'search_redesign.css'), 'utf8');
  const discoveryCss = fs.readFileSync(path.join(rootDir, 'core', 'client', 'css', 'discovery_studio.css'), 'utf8');
  const assistantCss = fs.readFileSync(path.join(rootDir, 'scripts', 'assistant_drawer.css'), 'utf8');
  const ecoJs = fs.readFileSync(path.join(rootDir, 'scripts', 'ecosystem_bar.js'), 'utf8');

  // Core shared tokens & unboxed metadata rules
  assert.ok(uiControlsCss.includes('--ui-radius-sm: 6px;'), 'ui_controls.css defines 6px small control radius');
  assert.ok(uiControlsCss.includes('--ui-radius-md: 8px;'), 'ui_controls.css defines 8px standard control radius');
  assert.ok(uiControlsCss.includes('body.theme-fluent-light') && uiControlsCss.includes('body.theme-ruby') && uiControlsCss.includes('body.theme-gold'), 'ui_controls.css defines tokens across gallery themes');
  assert.ok(uiControlsCss.includes('.card-badges') && uiControlsCss.includes('.badge-type'), 'ui_controls.css unboxes static card badges');
  assert.ok(uiControlsCss.includes('prefers-reduced-motion: reduce'), 'ui_controls.css respects reduced motion');

  // Auto-wired to all 9 vaults via core app.js and Admin CMS HTML
  assert.ok(appJs.includes('/css/ui_controls.css?v=1.0'), 'core app.js injects ui_controls.css across all vaults');
  assert.ok(adminHtml.includes('/css/ui_controls.css?v=1.0'), 'Admin CMS links ui_controls.css');

  // Downstream surfaces bind to --ui-* tokens and 6px/8px flat geometry
  assert.ok(adminCss.includes('--ui-radius-sm') && adminCss.includes('--ui-radius-md'), 'admin.css binds controls to --ui-* radius tokens');
  assert.ok(searchRedesignCss.includes('var(--ui-accent'), 'search_redesign.css binds accent to --ui-accent');
  assert.ok(discoveryCss.includes('var(--ui-accent'), 'discovery_studio.css binds accent to --ui-accent');
  assert.ok(assistantCss.includes('var(--ui-accent') && assistantCss.includes('.va-discover-chip-cmd'), 'assistant_drawer.css binds --ui-accent and styles command chips');
  assert.ok(!assistantCss.includes('border-left: 2px solid var(--va-accent);'), 'assistant_drawer.css retires asymmetric left-border accent bars');
  assert.ok(ecoJs.includes('border-radius: var(--ui-radius-sm, 6px);') && !ecoJs.includes('border-radius: 999px;'), 'ecosystem_bar.js replaces capsule pills with 6px flat controls');
});

test('Ecosystem-wide flat surface geometry, typography rhythm, rounded labels, and 10-theme background parity hold across vaults, Admin, and overlays', () => {
  const rootDir = path.join(__dirname, '..');
  const read = (...parts) => fs.readFileSync(path.join(rootDir, ...parts), 'utf8');

  const uiControlsCss = read('core', 'client', 'css', 'ui_controls.css');
  const adminCss = read('core', 'client', 'css', 'admin.css');
  const searchCss = read('core', 'client', 'css', 'search_redesign.css');
  const discoveryCss = read('core', 'client', 'css', 'discovery_studio.css');
  const ageGateCss = read('core', 'client', 'css', 'age_gate.css');
  const assistantCss = read('scripts', 'assistant_drawer.css');
  const timelineCss = read('scripts', 'age_timeline.css');
  const linkingCss = read('scripts', 'collection_linking.css');
  const portraitsCss = read('scripts', 'dynamic_portraits.css');
  const filterDrawerCss = read('AdultSite', 'client', 'css', 'filter_drawer.css');
  const mapCss = read('AdultSite', 'client', 'css', 'map_explorer.css');
  const ecoJs = read('scripts', 'ecosystem_bar.js');

  // 1. Stepped surfaces, radii, and editorial typography tokens in shared core stylesheet
  for (const token of [
    '--ui-canvas:',
    '--ui-surface:',
    '--ui-surface-elevated:',
    '--ui-surface-subtle:',
    '--ui-input-bg:',
    '--ui-backdrop:',
    '--ui-radius-xs: 4px;',
    '--ui-radius-card: 10px;',
    '--ui-radius-modal: 12px;',
    '--ui-font-display:',
    '--ui-font-sans:',
    '--ui-font-mono:'
  ]) {
    assert.ok(uiControlsCss.includes(token), `ui_controls.css missing design token ${token}`);
  }

  for (const themeSel of [
    'body.theme-fluent-dark',
    'body.theme-fluent-light',
    'body.fluent-light-resolved',
    'body.theme-fluent-system',
    'body.theme-light',
    'body.theme-ruby',
    'body.theme-gold',
    'body.theme-emerald',
    'body.theme-cyber',
    'body.theme-nexora',
    'body.theme-sapphire',
    'body.admin-body'
  ]) {
    assert.ok(uiControlsCss.includes(themeSel), `ui_controls.css missing theme parity block ${themeSel}`);
  }

  // 2. Rounded label & badge discipline + theme/density specificity shields (no 0px square labels)
  assert.ok(!/border-radius:\s*0(?:\s|;|!important)/.test(uiControlsCss), 'ui_controls.css must not force square border-radius: 0 on labels or badges');
  assert.ok(!/border-radius:\s*0(?:\s|;|!important)/.test(adminCss), 'admin.css must not force square border-radius: 0 on badges');
  assert.ok(!/border-radius:\s*0(?:\s|;|!important)/.test(searchCss), 'search_redesign.css must not force square border-radius: 0 on badges');
  assert.ok(uiControlsCss.includes('body.theme-nexora .badge-video'), 'ui_controls.css shields nexora badge overrides');
  assert.ok(uiControlsCss.includes('body[data-grid-density="compact"]') && uiControlsCss.includes('body[data-grid-density="dense"]'), 'ui_controls.css shields compact and dense density badge overrides');
  assert.ok(uiControlsCss.includes('.settings-status-badge') && uiControlsCss.includes('.model-badge-rank-vip'), 'ui_controls.css styles framed semantic status and rank badges with rounded corners');
  assert.ok(uiControlsCss.includes('.card-badges > .badge-missing') && uiControlsCss.includes('background: transparent !important;'), 'ui_controls.css keeps .card-badges transparent and styles child overlay badges individually');

  // 3. Downstream overlays & drawers consume stepped --ui-* surfaces and support light/fluent-light themes
  assert.ok(adminCss.includes('--ui-surface-elevated') && adminCss.includes('--ui-radius-modal'), 'admin.css binds panels and dialogs to stepped --ui-* surfaces');
  assert.ok(searchCss.includes('--ui-surface-elevated') && searchCss.includes('--ui-radius-modal'), 'search_redesign.css binds Spotlight dialog to --ui-* tokens');
  assert.ok(discoveryCss.includes('body.fluent-light-resolved') && discoveryCss.includes('--ui-radius-modal'), 'discovery_studio.css aligns surfaces and light theme parity');
  assert.ok(ageGateCss.includes('var(--ui-radius-modal, 12px)') && ageGateCss.includes('body.theme-fluent-light'), 'age_gate.css aligns dialog radius and fluent-light parity');
  assert.ok(assistantCss.includes('var(--ui-surface-elevated') && assistantCss.includes('body.fluent-light-resolved') && !assistantCss.includes('var(--ui-muted'), 'assistant_drawer.css binds --ui-* surfaces and valid --ui-text-muted token');

  for (const [label, css] of [
    ['age_timeline.css', timelineCss],
    ['collection_linking.css', linkingCss],
    ['dynamic_portraits.css', portraitsCss]
  ]) {
    assert.ok(css.includes('var(--ui-surface') && css.includes('var(--ui-accent'), `${label} must bind surfaces and accents to --ui-* tokens`);
    assert.ok(css.includes('body.theme-light') && css.includes('body.fluent-light-resolved'), `${label} must cover theme-light and fluent-light-resolved`);
    assert.ok(!css.includes('rgba(0, 229, 255,'), `${label} must not hardcode legacy cyan tints`);
  }

  assert.ok(filterDrawerCss.includes('var(--ui-surface-elevated') && filterDrawerCss.includes('var(--ui-radius-sm, 6px)'), 'filter_drawer.css binds drawer and chips to --ui-* tokens');
  assert.ok(!filterDrawerCss.includes('#0f1017') && !filterDrawerCss.includes('rgba(255, 42, 95,'), 'filter_drawer.css retires hardcoded dark-only neon styles');
  assert.ok(mapCss.includes('var(--ui-radius-card, 10px)') && mapCss.includes('var(--ui-font-display'), 'map_explorer.css aligns outer frame and header typography to --ui-* tokens');
  assert.ok(ecoJs.includes('body.theme-fluent-light select') && ecoJs.includes('var(--ui-surface-elevated') && ecoJs.includes('var(--ui-radius-modal, 12px)'), 'ecosystem_bar.js aligns bar, selects, and modal cards across light and dark themes');
});

test('Deep UI polish & card layout refinement enforces equal-height cards, corner safe zones, and zero dark-only leaks across themes', () => {
  const rootDir = path.resolve(__dirname, '..');
  const uiControlsCss = fs.readFileSync(path.join(rootDir, 'core/client/css/ui_controls.css'), 'utf8');
  const discoveryCss = fs.readFileSync(path.join(rootDir, 'core/client/css/discovery_studio.css'), 'utf8');
  const adminCss = fs.readFileSync(path.join(rootDir, 'core/client/css/admin.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(rootDir, 'core/client/js/app.js'), 'utf8');
  const ecoJs = fs.readFileSync(path.join(rootDir, 'scripts/ecosystem_bar.js'), 'utf8');

  // 1. Card flex-column anatomy, pinned footers, performer stat strip & neutral dock
  assert.ok(uiControlsCss.includes('.set-card .card-footer') && uiControlsCss.includes('margin-top: auto;'), 'ui_controls.css pins release card footers to bottom');
  assert.ok(uiControlsCss.includes('.model-card-luxe .model-card-stats-row > * + *::before'), 'ui_controls.css renders dot-separated unboxed performer stat strip');
  assert.ok(uiControlsCss.includes('.model-card-luxe .model-card-actions') && uiControlsCss.includes('.model-card-luxe .model-card-util-btn'), 'ui_controls.css defines pinned neutral performer action dock');
  assert.ok(uiControlsCss.includes('.set-card .card-badges') && uiControlsCss.includes('right: 46px;'), 'ui_controls.css reserves top-right safe zone for favorite button');
  assert.ok(discoveryCss.includes('.ds-quick-peek-btn') && discoveryCss.includes('bottom: 8px;') && discoveryCss.includes('left: 8px;'), 'discovery_studio.css anchors Quick Peek button to bottom-left safe zone');

  // 2. Zero dark-only inline style leaks in core gallery cards and spotlight templates
  assert.ok(!appJs.includes('style="color:#d1d5db;"'), 'app.js missing release cards must not hardcode light-gray inline text color');
  assert.ok(!appJs.includes('background:#0c0d12;'), 'app.js spotlight release cards must not hardcode #0c0d12 background');
  assert.ok(!appJs.includes("border-color:rgba(0, 229, 255, 0.3); color:#38bdf8;"), 'app.js performer card CV button must use neutral semantic utility class');
  assert.ok(!appJs.includes("border-color:rgba(245, 158, 11, 0.35); color:#fbbf24;"), 'app.js performer card ID button must use neutral semantic utility class');
  assert.ok(appJs.includes('<div class="model-card-actions">') && appJs.includes('class="model-card-util-btn"'), 'app.js performer cards use structured .model-card-actions dock');

  // 3. Shared ecosystem modals bind to --ui-* classes with zero hardcoded dark hex panels/inputs
  for (const leak of ['background:#090d16', 'background:#070a12', 'background:#060911', 'border-left:3px solid #c084fc']) {
    assert.ok(!ecoJs.includes(leak), `ecosystem_bar.js must not retain hardcoded dark inline style "${leak}"`);
  }
  for (const cls of ['.ss-modal-header', '.ss-modal-section', '.ss-modal-input', '.ss-modal-select', '.ss-modal-kbd', '.ss-modal-cta']) {
    assert.ok(ecoJs.includes(cls), `ecosystem_bar.js defines reusable theme-aware modal class ${cls}`);
  }

  // 4. Admin CMS typography and compact table alignment
  const tileBlock = adminCss.match(/\.admin-tile-title\s*\{[^}]*\}/)?.[0] || '';
  const cardTitleBlock = adminCss.match(/\.admin-card-title\s*\{[^}]*\}/)?.[0] || '';
  const inputBlock = adminCss.match(/\.admin-input\s*\{[^}]*\}/)?.[0] || '';
  const selectBlock = adminCss.match(/\.admin-select\s*\{[^}]*\}/)?.[0] || '';
  for (const [name, blk] of [['.admin-tile-title', tileBlock], ['.admin-card-title', cardTitleBlock], ['.admin-input', inputBlock], ['.admin-select', selectBlock]]) {
    assert.ok(blk.includes('var(--admin-text-main)') && !blk.includes('#ffffff'), `admin.css ${name} must bind color to var(--admin-text-main)`);
  }
  assert.ok(adminCss.includes('.admin-table th.num') && adminCss.includes('.admin-table td.num'), 'admin.css supports right-aligned tabular numeric table columns');
});


