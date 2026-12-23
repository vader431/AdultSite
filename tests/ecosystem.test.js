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
  const code = fs.readFileSync(path.join(__dirname, '..', 'AdultSite', 'client', 'js', 'age_gate.js'), 'utf8');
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
  const vaults = [
    'AdultSite', 'DigitalDesire', 'MetArtArchive', 'TwistysArchive',
    'GiveMePink', 'Girlsway', 'CinemaVault', 'WeLiveTogether', 'PenthouseArchive'
  ];

  for (const v of vaults) {
    const admin = fs.readFileSync(path.join(root, v, 'client', 'js', 'admin.js'), 'utf8');
    assert.ok(!admin.includes('Math.round((s.video_duration || 0) / 60)'), `${v}/admin.js must not round runtime to minutes`);
    assert.ok(admin.includes('function formatDuration(seconds)'), `${v}/admin.js missing formatDuration`);
  }

  const adminCode = fs.readFileSync(path.join(root, 'AdultSite', 'client', 'js', 'admin.js'), 'utf8');
  const adminFnMatch = adminCode.match(/function formatDuration\(seconds\)\s*\{[\s\S]*?\n\}/);
  assert.ok(adminFnMatch, 'extract admin formatDuration');
  const formatDuration = vm.runInNewContext(`(${adminFnMatch[0]})`, { Math, Number });
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(42.6), '0:43');
  assert.equal(formatDuration(1845), '30:45');
  assert.equal(formatDuration(3932), '1:05:32');

  const cvCode = fs.readFileSync(path.join(root, 'AdultSite', 'client', 'js', 'cv_generator.js'), 'utf8');
  const cvFnMatch = cvCode.match(/function formatCvDuration\(sec\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(cvFnMatch, 'extract formatCvDuration');
  const formatCvDuration = vm.runInNewContext(`(${cvFnMatch[0]})`, { Math, Number });
  assert.equal(formatCvDuration(0), '');
  assert.equal(formatCvDuration(42.6), '43s');
  assert.equal(formatCvDuration(1845), '30m 45s');
  assert.equal(formatCvDuration(3932), '1h 5m 32s');
  assert.equal(formatCvDuration(3600), '1h 0m');

  const aiCode = fs.readFileSync(path.join(root, 'AdultSite', 'client', 'js', 'admin_ai_studio.js'), 'utf8');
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
  const code = fs.readFileSync(path.join(__dirname, '..', 'AdultSite', 'client', 'js', 'router.js'), 'utf8');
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
  const appCode = fs.readFileSync(path.join(__dirname, '..', 'AdultSite', 'client', 'js', 'app.js'), 'utf8');

  const escapeMatch = appCode.match(/function escapeHtml\(value\)\s*\{[\s\S]*?\n\}/);
  const durMatch = appCode.match(/function formatDuration\(seconds\)\s*\{[\s\S]*?\n\}/);
  const acStart = appCode.indexOf('const _searchSuggestionCache = new Map();');
  const endMarker = 'window.matchSearchFacets = matchSearchFacets;';
  const acEnd = appCode.indexOf(endMarker);
  assert.ok(escapeMatch && durMatch && acStart > 0 && acEnd > acStart, 'extract autocomplete engine');

  let unifiedCalls = 0;
  let modelsCalls = 0;
  const storageMap = new Map();
  const acBlock = appCode.slice(acStart, acEnd + endMarker.length);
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
    encodeURIComponent
  };
  sandbox.API = sandbox.window.API;

  vm.runInNewContext(`${escapeMatch[0]}\n${durMatch[0]}\n${acBlock}`, sandbox);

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

  sandbox.removeRecentSearch('<img src=x onerror=alert(1)>');
  assert.equal(sandbox.getRecentSearches().length, 7, 'removeRecentSearch removes single entry');
  sandbox.clearRecentSearches();
  assert.equal(sandbox.getRecentSearches().length, 0, 'clearRecentSearches empties history');

  // Verify rollout parity across all 9 studio vaults
  for (const vault of vaults) {
    const vJs = fs.readFileSync(path.join(__dirname, '..', vault, 'client', 'js', 'app.js'), 'utf8');
    const vCss = fs.readFileSync(path.join(__dirname, '..', vault, 'client', 'css', 'styles.css'), 'utf8');
    const vHtml = fs.readFileSync(path.join(__dirname, '..', vault, 'client', 'index.html'), 'utf8');
    assert.ok(vJs.includes('id="advSearchAutocomplete"'), `${vault} missing advSearchAutocomplete`);
    assert.ok(vJs.includes('attachHeaderSearchAutocomplete'), `${vault} missing attachHeaderSearchAutocomplete`);
    assert.ok(vJs.includes('saveRecentSearch'), `${vault} missing saveRecentSearch`);
    assert.ok(vJs.includes('buildEmptySearchPanelHtml'), `${vault} missing buildEmptySearchPanelHtml`);
    assert.ok(vJs.includes('matchSearchFacets'), `${vault} missing matchSearchFacets`);
    assert.ok(vJs.includes('extractReleaseYear'), `${vault} missing extractReleaseYear`);
    assert.ok(vJs.includes('search-ac-meta-loc'), `${vault} missing shooting location pill markup`);
    assert.ok(vJs.includes('getSearchEmptyStateSvg'), `${vault} missing getSearchEmptyStateSvg`);
    assert.ok(vJs.includes('applyAutocompleteSelection'), `${vault} missing applyAutocompleteSelection`);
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
    assert.ok(vHtml.includes('styles.css?v=4.8'), `${vault} styles.css cache-bust missing`);
    assert.ok(vHtml.includes('app.js?v=4.8'), `${vault} app.js cache-bust missing`);
  }
});
