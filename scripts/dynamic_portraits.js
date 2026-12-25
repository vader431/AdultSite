/**
 * StudioSites Shared Dynamic Profile Pictures Controller (All 9 Vaults)
 * Features:
 *  - Smooth preload-before-swap cross-fade cycling on performer cards (hover/focus)
 *  - Calm auto-cycling + manual Prev/Next/Play-Pause + Pin controls on VIP Performer Profile hero
 *  - Per-model portrait pinning persisted per vault in localStorage
 *  - Settings synchronization across tabs + prefers-reduced-motion & hidden-tab pause
 */
(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    enabled: 'vault_dynamic_portraits_enabled',
    scope: 'vault_dynamic_portraits_scope',
    cadence: 'vault_dynamic_portraits_cadence',
    source: 'vault_dynamic_portraits_source'
  };

  const VALID_SCOPES = ['both', 'cards', 'profile', 'manual'];
  const VALID_CADENCES = [900, 1400, 2200];
  const VALID_SOURCES = ['all', 'local', 'covers'];
  const ALLOWED_LOCAL_PREFIXES = [
    '/media/',
    '/cache/',
    '/api/',
    '/assets/',
    '/thumbs/',
    '/covers/',
    '/images/',
    '/photos/'
  ];

  const poolCache = new Map();
  const inFlightPools = new Map();
  const loadedUrls = new Set();
  const failedUrls = new Set();
  const cardControllers = new WeakMap();
  const activeCardStops = new Set();

  let profileState = null;
  let mutationTimer = null;
  let observerAttached = false;

  function getVaultPinKey() {
    try {
      const loc = global.location || {};
      const port = loc.port || loc.host || 'default';
      return `vault_pinned_portraits_${String(port).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    } catch (_) {
      return 'vault_pinned_portraits_default';
    }
  }

  function safeGetStorage(key, fallback) {
    try {
      const val = global.localStorage ? global.localStorage.getItem(key) : null;
      return val === null || val === undefined ? fallback : val;
    } catch (_) {
      return fallback;
    }
  }

  function safeSetStorage(key, value) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, String(value));
      }
    } catch (_) {}
  }

  function sanitizePortraitUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > 2048) return null;
    if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;

    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('javascript:') ||
      lower.startsWith('data:') ||
      lower.startsWith('vbscript:') ||
      lower.startsWith('file:') ||
      lower.startsWith('//')
    ) {
      return null;
    }

    if (trimmed.startsWith('/')) {
      const pathOnly = trimmed.split(/[?#]/)[0];
      if (pathOnly.includes('..') || pathOnly.includes('\\')) return null;
      const ok = ALLOWED_LOCAL_PREFIXES.some((p) => lower.startsWith(p));
      return ok ? trimmed : null;
    }

    if (lower.startsWith('https://')) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'https:' || !parsed.hostname) return null;
        if (parsed.username || parsed.password) return null;
        return parsed.href;
      } catch (_) {
        return null;
      }
    }

    return null;
  }

  function isPlaceholderUrl(url) {
    if (!url) return true;
    const lower = url.toLowerCase();
    return lower.includes('default.webp') || lower.includes('default.svg') || lower.includes('placeholder');
  }

  function normalizeSlug(slug) {
    return String(slug || '').trim().toLowerCase();
  }

  function getConfig() {
    const enabled = safeGetStorage(STORAGE_KEYS.enabled, 'true') !== 'false';
    const rawScope = safeGetStorage(STORAGE_KEYS.scope, 'both');
    const scope = VALID_SCOPES.includes(rawScope) ? rawScope : 'both';
    const rawCadence = Number.parseInt(safeGetStorage(STORAGE_KEYS.cadence, '1400'), 10);
    const cadenceMs = VALID_CADENCES.includes(rawCadence) ? rawCadence : 1400;
    const rawSource = safeGetStorage(STORAGE_KEYS.source, 'all');
    const sourceMode = VALID_SOURCES.includes(rawSource) ? rawSource : 'all';
    return { enabled, scope, cadenceMs, sourceMode };
  }

  function updateConfig(patch) {
    const current = getConfig();
    const next = { ...current, ...(patch || {}) };
    if (typeof next.enabled === 'boolean') {
      safeSetStorage(STORAGE_KEYS.enabled, next.enabled ? 'true' : 'false');
    }
    if (VALID_SCOPES.includes(next.scope)) {
      safeSetStorage(STORAGE_KEYS.scope, next.scope);
    }
    const parsedCadence = Number.parseInt(next.cadenceMs, 10);
    if (VALID_CADENCES.includes(parsedCadence)) {
      safeSetStorage(STORAGE_KEYS.cadence, String(parsedCadence));
    }
    if (VALID_SOURCES.includes(next.sourceMode)) {
      safeSetStorage(STORAGE_KEYS.source, next.sourceMode);
    }
    if (next.sourceMode !== current.sourceMode) {
      poolCache.clear();
    }
    refreshActiveSurfaces();
    return getConfig();
  }

  function resetConfig() {
    safeSetStorage(STORAGE_KEYS.enabled, 'true');
    safeSetStorage(STORAGE_KEYS.scope, 'both');
    safeSetStorage(STORAGE_KEYS.cadence, '1400');
    safeSetStorage(STORAGE_KEYS.source, 'all');
    poolCache.clear();
    refreshActiveSurfaces();
    return getConfig();
  }

  function readPinMap() {
    try {
      const raw = safeGetStorage(getVaultPinKey(), '{}');
      const parsed = JSON.parse(raw || '{}');
      if (!parsed || typeof parsed !== 'object') return {};
      const clean = {};
      for (const [k, v] of Object.entries(parsed)) {
        const slug = normalizeSlug(k);
        if (!slug) continue;
        const url = sanitizePortraitUrl(typeof v === 'string' ? v : v?.url);
        if (url) {
          clean[slug] = {
            url,
            source: (typeof v === 'object' && v?.source) || 'cover',
            pinnedAt: (typeof v === 'object' && v?.pinnedAt) || Date.now()
          };
        }
      }
      return clean;
    } catch (_) {
      return {};
    }
  }

  function writePinMap(map) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(getVaultPinKey(), JSON.stringify(map || {}));
      }
    } catch (_) {}
  }

  function getPin(slug) {
    const key = normalizeSlug(slug);
    if (!key) return null;
    const pins = readPinMap();
    return pins[key] || null;
  }

  function setPin(slug, frameOrUrl) {
    const key = normalizeSlug(slug);
    if (!key) return null;
    const rawUrl = typeof frameOrUrl === 'string' ? frameOrUrl : frameOrUrl?.url;
    const safeUrl = sanitizePortraitUrl(rawUrl);
    if (!safeUrl) return null;
    const pins = readPinMap();
    pins[key] = {
      url: safeUrl,
      source: (typeof frameOrUrl === 'object' && frameOrUrl?.source) || 'cover',
      pinnedAt: Date.now()
    };
    writePinMap(pins);
    syncPinnedCardsForSlug(key);
    return pins[key];
  }

  function clearPin(slug) {
    const key = normalizeSlug(slug);
    if (!key) return false;
    const pins = readPinMap();
    if (!pins[key]) return false;
    delete pins[key];
    writePinMap(pins);
    syncPinnedCardsForSlug(key);
    return true;
  }

  function clearAllPins() {
    writePinMap({});
    refreshActiveSurfaces();
  }

  function getPinCount() {
    return Object.keys(readPinMap()).length;
  }

  function prefersReducedMotion() {
    try {
      return Boolean(
        global.matchMedia &&
          global.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    } catch (_) {
      return false;
    }
  }

  function isTabHidden() {
    try {
      return Boolean(global.document && global.document.visibilityState === 'hidden');
    } catch (_) {
      return false;
    }
  }

  function shouldCycleCards(slug) {
    const cfg = getConfig();
    if (!cfg.enabled) return false;
    if (cfg.scope !== 'both' && cfg.scope !== 'cards') return false;
    if (prefersReducedMotion() || isTabHidden()) return false;
    if (slug && getPin(slug)) return false;
    return true;
  }

  function shouldCycleProfile(slug) {
    const cfg = getConfig();
    if (!cfg.enabled) return false;
    if (cfg.scope !== 'both' && cfg.scope !== 'profile') return false;
    if (prefersReducedMotion() || isTabHidden()) return false;
    if (slug && getPin(slug)) return false;
    return true;
  }

  function preloadImage(url) {
    const safeUrl = sanitizePortraitUrl(url);
    if (!safeUrl) return Promise.resolve(false);
    if (loadedUrls.has(safeUrl)) return Promise.resolve(true);
    if (failedUrls.has(safeUrl)) return Promise.resolve(false);
    if (typeof global.Image !== 'function') {
      loadedUrls.add(safeUrl);
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      const img = new global.Image();
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        if (ok) loadedUrls.add(safeUrl);
        else failedUrls.add(safeUrl);
        resolve(ok);
      };
      img.onload = () => done(true);
      img.onerror = () => done(false);
      img.src = safeUrl;
      if (img.complete && img.naturalWidth > 0) done(true);
    });
  }

  function canonicalFrameKey(url) {
    const itcMatch = String(url || '').match(/^\/api\/itc\/(?:portrait|cover)\/(\d+)(?:[?#].*)?$/i);
    if (itcMatch) return `itc:${itcMatch[1]}`;
    return String(url || '').split(/[?#]/)[0];
  }

  function dedupeFrames(list) {
    const out = [];
    const seenIndexByKey = new Map();
    const fallbacks = [];

    for (const item of list || []) {
      const rawUrl = typeof item === 'string' ? item : item?.url;
      const safeUrl = sanitizePortraitUrl(rawUrl);
      if (!safeUrl) continue;
      const normalized = {
        url: safeUrl,
        source: (typeof item === 'object' && item?.source) || 'cover',
        aspect: (typeof item === 'object' && item?.aspect) || 'portrait',
        label: (typeof item === 'object' && item?.label) || 'Portrait',
        ...(typeof item === 'object' && Number(item?.set_number) > 0
          ? { set_number: Number(item.set_number) }
          : (() => {
              const m = safeUrl.match(/^\/api\/itc\/(?:portrait|cover)\/(\d+)(?:[?#].*)?$/i);
              return m ? { set_number: Number(m[1]) } : {};
            })())
      };
      if (isPlaceholderUrl(safeUrl)) {
        fallbacks.push(normalized);
        continue;
      }
      const key = canonicalFrameKey(safeUrl);
      if (seenIndexByKey.has(key)) {
        const existingIdx = seenIndexByKey.get(key);
        const existing = out[existingIdx];
        // Prefer vertical portrait endpoint over cover redirect when both refer to the same ITC set
        const prefersNew = /\/api\/itc\/portrait\//i.test(safeUrl) && /\/api\/itc\/cover\//i.test(existing.url);
        if (prefersNew) out[existingIdx] = normalized;
        continue;
      }
      seenIndexByKey.set(key, out.length);
      out.push(normalized);
    }

    return out.length > 0 ? out : fallbacks.slice(0, 1);
  }

  async function fetchPortraitPool(slug, seedFrames) {
    const cleanSlug = normalizeSlug(slug);
    const cfg = getConfig();
    const seeds = dedupeFrames(seedFrames);
    if (!cleanSlug) return seeds;

    const cacheKey = `${cleanSlug}::${cfg.sourceMode}`;
    if (poolCache.has(cacheKey)) {
      return dedupeFrames([...seeds, ...poolCache.get(cacheKey)]);
    }

    if (typeof global.fetch !== 'function') {
      return seeds;
    }

    if (!inFlightPools.has(cacheKey)) {
      const reqPromise = global
        .fetch(`/api/performers/${encodeURIComponent(cleanSlug)}/portraits?source=${encodeURIComponent(cfg.sourceMode)}&limit=all`)
        .then((res) => (res && res.ok ? res.json() : null))
        .then((data) => {
          const remoteFrames = Array.isArray(data?.frames) ? dedupeFrames(data.frames) : [];
          poolCache.set(cacheKey, remoteFrames);
          return remoteFrames;
        })
        .catch(() => [])
        .finally(() => {
          inFlightPools.delete(cacheKey);
        });
      inFlightPools.set(cacheKey, reqPromise);
    }

    const remote = await inFlightPools.get(cacheKey);
    return dedupeFrames([...seeds, ...remote]);
  }

  const MONO_IMG_CLASSES = ['deceased-monochrome', 'model-missing-avatar', 'itc-missing-thumb'];

  function syncMonochromeClasses(sourceImg, targetImg) {
    if (!targetImg) return;
    MONO_IMG_CLASSES.forEach((cls) => {
      const shouldHave = Boolean(sourceImg && sourceImg.classList && sourceImg.classList.contains(cls));
      if (targetImg.classList) {
        targetImg.classList.toggle(cls, shouldHave);
      }
    });
  }

  function ensureBufferImage(container, baseImg) {
    if (!container) return null;
    let buf = container.querySelector(':scope > .dp-buffer-img');
    if (!buf && global.document) {
      buf = global.document.createElement('img');
      buf.className = 'dp-buffer-img';
      buf.alt = '';
      buf.setAttribute('aria-hidden', 'true');
      syncMonochromeClasses(baseImg, buf);
      container.appendChild(buf);
    } else if (buf) {
      syncMonochromeClasses(baseImg, buf);
    }
    return buf;
  }

  function swapImageSmooth(container, baseImg, nextUrl, onDone) {
    const safeUrl = sanitizePortraitUrl(nextUrl);
    if (!baseImg || !safeUrl) {
      if (typeof onDone === 'function') onDone(false);
      return;
    }
    if (baseImg.getAttribute('src') === safeUrl || baseImg.src === safeUrl) {
      if (typeof onDone === 'function') onDone(true);
      return;
    }

    if (prefersReducedMotion() || !container) {
      baseImg.src = safeUrl;
      if (baseImg.dataset) baseImg.dataset.src = safeUrl;
      if (typeof onDone === 'function') onDone(true);
      return;
    }

    const buf = ensureBufferImage(container, baseImg);
    if (!buf) {
      baseImg.src = safeUrl;
      if (typeof onDone === 'function') onDone(true);
      return;
    }

    syncMonochromeClasses(baseImg, buf);
    buf.classList.remove('dp-visible');
    buf.src = safeUrl;

    const raf = global.requestAnimationFrame || ((fn) => setTimeout(fn, 16));
    raf(() => {
      buf.classList.add('dp-visible');
      setTimeout(() => {
        baseImg.src = safeUrl;
        if (baseImg.dataset) baseImg.dataset.src = safeUrl;
        baseImg.classList.add('loaded');
        raf(() => {
          buf.classList.remove('dp-visible');
          if (typeof onDone === 'function') onDone(true);
        });
      }, 220);
    });
  }

  function extractSlugFromCard(card) {
    if (!card) return '';
    const explicit = card.getAttribute('data-model-slug');
    if (explicit) return normalizeSlug(explicit);
    const link = card.querySelector('.model-avatar-link, .model-card-title-link');
    const href = link ? link.getAttribute('href') || '' : '';
    const match = href.match(/\/(?:models|performers|roommates|pets)\/([^/?#]+)/i);
    return match ? normalizeSlug(decodeURIComponent(match[1])) : '';
  }

  function parseCardSeeds(card, baseImg) {
    const urls = [];
    const restUrl = baseImg?.getAttribute('data-dp-rest') || baseImg?.getAttribute('data-src') || baseImg?.getAttribute('src');
    if (restUrl) urls.push({ url: restUrl, source: 'avatar' });

    const rawSeeds = card?.getAttribute('data-dp-seeds') || '';
    if (rawSeeds) {
      rawSeeds.split('|').forEach((u) => {
        const clean = sanitizePortraitUrl(u);
        if (clean) urls.push({ url: clean, source: 'cover' });
      });
    }

    // Fallback: collect from card filmstrip thumbnails if present
    if (card) {
      const stripImgs = card.querySelectorAll('.model-card-filmstrip img');
      stripImgs.forEach((img) => {
        const src = img.getAttribute('data-src') || img.getAttribute('src');
        const clean = sanitizePortraitUrl(src);
        if (clean) urls.push({ url: clean, source: 'cover' });
      });
    }

    return dedupeFrames(urls);
  }

  function renderCardProgress(wrap, count, activeIndex) {
    if (!wrap || !global.document) return;
    let bar = wrap.querySelector(':scope > .dp-card-progress');
    if (count <= 1) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = global.document.createElement('div');
      bar.className = 'dp-card-progress';
      bar.setAttribute('aria-hidden', 'true');
      wrap.appendChild(bar);
    }
    const visibleCount = Math.min(count, 8);
    const mappedIdx = activeIndex % visibleCount;
    if (bar.children.length !== visibleCount) {
      bar.textContent = '';
      for (let i = 0; i < visibleCount; i++) {
        const seg = global.document.createElement('span');
        seg.className = 'dp-card-seg' + (i === mappedIdx ? ' active' : '');
        bar.appendChild(seg);
      }
    } else {
      for (let i = 0; i < bar.children.length; i++) {
        bar.children[i].classList.toggle('active', i === mappedIdx);
      }
    }
  }

  function updateCardPinMark(wrap) {
    if (!wrap || !global.document) return;
    const stale = wrap.querySelector(':scope > .dp-card-pin-mark');
    if (stale) stale.remove();
  }

  function applyCardRestingPortrait(card, wrap, img, slug) {
    if (!img) return;
    const origRest = img.getAttribute('data-dp-rest') || img.getAttribute('data-src') || img.getAttribute('src') || '';
    if (origRest && !img.getAttribute('data-dp-rest')) {
      img.setAttribute('data-dp-rest', origRest);
    }
    const pin = getPin(slug);
    const targetUrl = pin ? pin.url : sanitizePortraitUrl(img.getAttribute('data-dp-rest'));
    updateCardPinMark(wrap, Boolean(pin));
    if (targetUrl) {
      if (img.dataset) img.dataset.src = targetUrl;
      if (img.classList.contains('loaded') || (img.src && !img.src.startsWith('data:'))) {
        img.src = targetUrl;
      }
    }
  }

  function attachCard(card) {
    if (!card || cardControllers.has(card)) return;
    const wrap = card.querySelector('.model-card-avatar-wrap');
    const link = wrap?.querySelector('.model-avatar-link');
    const img = wrap?.querySelector('.model-avatar-img');
    const slug = extractSlugFromCard(card);
    if (!wrap || !img || !slug) return;

    wrap.classList.add('dp-stage');
    applyCardRestingPortrait(card, wrap, img, slug);

    let timer = null;
    let hovering = false;
    let frames = [];
    let currentIdx = 0;

    const stopCycling = (restoreRest = true) => {
      hovering = false;
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      activeCardStops.delete(stopCycling);
      wrap.classList.remove('dp-cycling');

      if (restoreRest) {
        const pin = getPin(slug);
        const restUrl = pin ? pin.url : sanitizePortraitUrl(img.getAttribute('data-dp-rest'));
        if (restUrl && img.getAttribute('src') !== restUrl) {
          swapImageSmooth(link || wrap, img, restUrl);
        }
      }
    };

    const stepNext = async () => {
      if (!hovering || !shouldCycleCards(slug) || frames.length <= 1) {
        if (!shouldCycleCards(slug)) stopCycling(true);
        return;
      }
      for (let attempt = 1; attempt <= frames.length; attempt++) {
        const nextIdx = (currentIdx + attempt) % frames.length;
        const candidate = frames[nextIdx];
        if (!candidate) continue;
        const ok = await preloadImage(candidate.url);
        if (!hovering) return;
        if (ok) {
          currentIdx = nextIdx;
          swapImageSmooth(link || wrap, img, candidate.url);
          renderCardProgress(wrap, frames.length, currentIdx);
          return;
        }
      }
    };

    const startCycling = async () => {
      if (hovering || !shouldCycleCards(slug)) return;
      hovering = true;
      activeCardStops.add(stopCycling);
      currentIdx = 0;

      const seeds = parseCardSeeds(card, img);
      frames = seeds;
      if (frames.length > 1) {
        wrap.classList.add('dp-cycling');
        renderCardProgress(wrap, frames.length, 0);
      }

      const cfg = getConfig();
      const cadence = cfg.cadenceMs;

      // Lazily hydrate rich pool (stills + covers + catalog)
      fetchPortraitPool(slug, seeds).then((fullPool) => {
        if (!hovering) return;
        if (fullPool.length > 1) {
          frames = fullPool;
          wrap.classList.add('dp-cycling');
          renderCardProgress(wrap, frames.length, currentIdx);
        }
      });

      timer = setInterval(stepNext, cadence);
      // Warm up the immediate next frame so first transition feels snappy
      if (frames.length > 1) {
        preloadImage(frames[1].url);
      }
    };

    card.addEventListener('pointerenter', startCycling);
    card.addEventListener('pointerleave', () => stopCycling(true));
    card.addEventListener('focusin', startCycling);
    card.addEventListener('focusout', (ev) => {
      if (!card.contains(ev.relatedTarget)) stopCycling(true);
    });

    cardControllers.set(card, {
      slug,
      stop: stopCycling,
      syncPin: () => applyCardRestingPortrait(card, wrap, img, slug)
    });
  }

  function attachCards(root) {
    const scope = root || global.document;
    if (!scope || typeof scope.querySelectorAll !== 'function') return;
    const cards = scope.querySelectorAll('.model-card-luxe');
    cards.forEach((card) => attachCard(card));
  }

  function syncPinnedCardsForSlug(slug) {
    if (!global.document) return;
    const cards = global.document.querySelectorAll('.model-card-luxe');
    cards.forEach((card) => {
      const ctrl = cardControllers.get(card);
      if (ctrl && ctrl.slug === slug) {
        ctrl.stop(false);
        ctrl.syncPin();
      }
    });
  }

  function stopProfileTimer() {
    if (profileState && profileState.timer) {
      clearInterval(profileState.timer);
      profileState.timer = null;
    }
  }

  let activePickerBackdrop = null;

  function closePhotoPicker() {
    if (activePickerBackdrop) {
      const opener = activePickerBackdrop._opener;
      if (activePickerBackdrop._onKeyDown && global.document) {
        global.document.removeEventListener('keydown', activePickerBackdrop._onKeyDown);
      }
      activePickerBackdrop.remove();
      activePickerBackdrop = null;
      if (opener && typeof opener.focus === 'function') {
        try { opener.focus(); } catch (_) {}
      }
    }
  }

  function escapeHtmlText(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatSourceCategory(source) {
    const s = String(source || '').toLowerCase();
    if (s === 'avatar' || s === 'portrait') return 'portraits';
    if (s === 'still') return 'stills';
    return 'covers';
  }

  function formatSourceLabel(frameOrSource) {
    const frame = (frameOrSource && typeof frameOrSource === 'object') ? frameOrSource : null;
    const rawNum = frame ? Number(frame.set_number || 0) : 0;
    const urlStr = frame ? String(frame.url || '') : '';
    const urlMatch = !rawNum && urlStr.match(/^\/api\/itc\/(?:portrait|cover)\/(\d+)(?:[?#].*)?$/i);
    const setNum = rawNum > 0 ? rawNum : (urlMatch ? Number(urlMatch[1]) : 0);
    if (setNum > 0) return `#${setNum}`;

    const s = String(frame ? frame.source : frameOrSource || '').toLowerCase();
    if (s === 'avatar' || s === 'portrait') return 'Portrait';
    if (s === 'still') return 'Still';
    if (s === 'catalog') return 'Collection';
    return 'Cover';
  }

  async function openPhotoPicker(modelOrSlug, openerEl) {
    if (!global.document || !global.document.body) return false;
    closePhotoPicker();

    const targetSlug = normalizeSlug(
      typeof modelOrSlug === 'string'
        ? modelOrSlug
        : (modelOrSlug?.slug || modelOrSlug?.name || profileState?.slug || '')
    );
    if (!targetSlug) return false;

    const modelName = (typeof modelOrSlug === 'object' && modelOrSlug?.name)
      ? modelOrSlug.name
      : (profileState?.modelName || targetSlug.replace(/-/g, ' '));
    const isDeceased = Boolean(
      (typeof modelOrSlug === 'object' && modelOrSlug?.deathdate) ||
      profileState?.img?.classList?.contains('deceased-monochrome')
    );
    const isMissingStyle = Boolean(
      profileState?.img?.classList?.contains('model-missing-avatar') ||
      profileState?.img?.classList?.contains('itc-missing-thumb') ||
      global.document.body.classList.contains('catalog-monochrome-mode')
    );

    const seedFrames = (profileState && profileState.slug === targetSlug && Array.isArray(profileState.frames))
      ? profileState.frames.slice()
      : (typeof modelOrSlug === 'object' ? buildModelSeedFrames(modelOrSlug, getConfig().sourceMode) : []);

    const backdrop = global.document.createElement('div');
    backdrop.className = 'dp-picker-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'dpPickerTitle');
    backdrop._opener = openerEl || global.document.activeElement;

    const activePin = getPin(targetSlug);
    const currentUrl = activePin?.url || (profileState && profileState.slug === targetSlug ? profileState.frames[profileState.activeIndex]?.url : '');

    backdrop.innerHTML = `
      <div class="dp-picker-dialog">
        <div class="dp-picker-header">
          <div class="dp-picker-heading">
            <h2 id="dpPickerTitle" class="dp-picker-title">Choose Profile Picture</h2>
            <div class="dp-picker-sub">
              <span>${escapeHtmlText(modelName)}</span>
              <span class="dp-picker-count" id="dpPickerCount">Loading photos…</span>
            </div>
          </div>
          <button type="button" class="dp-picker-close" data-dp-picker="close" aria-label="Close photo picker">&times;</button>
        </div>
        <div class="dp-picker-tabs" id="dpPickerTabs" role="tablist" aria-label="Filter photos"></div>
        <div class="dp-picker-body" id="dpPickerBody">
          <div class="dp-picker-grid" id="dpPickerGrid"></div>
        </div>
        <div class="dp-picker-footer">
          <button type="button" class="dp-picker-btn dp-picker-btn-ghost" data-dp-picker="reset" ${activePin ? '' : 'disabled'}>Use Default Auto</button>
          <div class="dp-picker-footer-right">
            ${typeof global.openPerformerPortraitLightbox === 'function' ? '<button type="button" class="dp-picker-btn dp-picker-btn-ghost" data-dp-picker="gallery">Open Fullscreen Gallery</button>' : ''}
            <button type="button" class="dp-picker-btn dp-picker-btn-primary" data-dp-picker="close">Done</button>
          </div>
        </div>
      </div>
    `;

    const onKeyDown = (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closePhotoPicker();
      }
    };
    backdrop._onKeyDown = onKeyDown;
    global.document.addEventListener('keydown', onKeyDown);

    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) {
        closePhotoPicker();
        return;
      }
      const actionBtn = ev.target.closest('[data-dp-picker]');
      if (!actionBtn) return;
      const action = actionBtn.getAttribute('data-dp-picker');
      if (action === 'close') {
        closePhotoPicker();
      } else if (action === 'gallery') {
        closePhotoPicker();
        if (typeof global.openPerformerPortraitLightbox === 'function') {
          global.openPerformerPortraitLightbox();
        }
      } else if (action === 'reset') {
        clearPin(targetSlug);
        if (profileState && profileState.slug === targetSlug) {
          profileState.activeIndex = 0;
          profileState.isPlaying = shouldCycleProfile(targetSlug) && profileState.frames.length > 1;
          const restUrl = profileState.frames[0]?.url;
          if (restUrl) swapImageSmooth(profileState.box, profileState.img, restUrl);
          if (profileState.isPlaying) startProfileTimer();
          renderProfileControls();
        }
        syncPinnedCardsForSlug(targetSlug);
        if (typeof global.showToast === 'function') {
          global.showToast('Profile picture reset to default');
        }
        renderGrid(allFrames, activeFilter);
        actionBtn.disabled = true;
      }
    });

    global.document.body.appendChild(backdrop);
    activePickerBackdrop = backdrop;

    const closeBtn = backdrop.querySelector('.dp-picker-close');
    if (closeBtn && typeof closeBtn.focus === 'function') closeBtn.focus();

    let allFrames = dedupeFrames(seedFrames);
    let activeFilter = 'all';

    const countEl = backdrop.querySelector('#dpPickerCount');
    const tabsEl = backdrop.querySelector('#dpPickerTabs');
    const gridEl = backdrop.querySelector('#dpPickerGrid');
    const resetBtn = backdrop.querySelector('[data-dp-picker="reset"]');

    const renderTabs = (list) => {
      if (!tabsEl) return;
      const cats = new Set(list.map((f) => formatSourceCategory(f.source)));
      if (cats.size <= 1) {
        tabsEl.style.display = 'none';
        tabsEl.innerHTML = '';
        return;
      }
      tabsEl.style.display = '';
      const defs = [
        { key: 'all', label: 'All', count: list.length },
        { key: 'portraits', label: 'Portraits', count: list.filter((f) => formatSourceCategory(f.source) === 'portraits').length },
        { key: 'covers', label: 'Covers', count: list.filter((f) => formatSourceCategory(f.source) === 'covers').length },
        { key: 'stills', label: 'Stills', count: list.filter((f) => formatSourceCategory(f.source) === 'stills').length }
      ].filter((d) => d.key === 'all' || d.count > 0);
      tabsEl.innerHTML = defs.map((d) => `
        <button type="button" role="tab" aria-selected="${activeFilter === d.key ? 'true' : 'false'}" class="dp-picker-tab${activeFilter === d.key ? ' active' : ''}" data-dp-filter="${d.key}">
          ${d.label} <span class="dp-picker-tab-count">${d.count}</span>
        </button>
      `).join('');
      tabsEl.querySelectorAll('[data-dp-filter]').forEach((tab) => {
        tab.addEventListener('click', () => {
          activeFilter = tab.getAttribute('data-dp-filter') || 'all';
          renderTabs(allFrames);
          renderGrid(allFrames, activeFilter);
        });
      });
    };

    const renderGrid = (list, filterKey) => {
      if (!gridEl) return;
      const saved = getPin(targetSlug);
      const selectedUrl = saved?.url || currentUrl;
      const filtered = filterKey === 'all'
        ? list
        : list.filter((f) => formatSourceCategory(f.source) === filterKey);

      if (countEl) {
        countEl.textContent = `${list.length} ${list.length === 1 ? 'photo' : 'photos'}`;
      }

      if (!filtered.length) {
        gridEl.innerHTML = '<div class="dp-picker-empty">No studio photos available for this filter yet.</div>';
        return;
      }

      const imgCls = [
        'dp-picker-img',
        isMissingStyle ? 'is-missing' : '',
        isDeceased ? 'deceased-monochrome' : ''
      ].filter(Boolean).join(' ');

      gridEl.innerHTML = filtered.map((frame, i) => {
        const isSelected = Boolean(selectedUrl && frame.url === selectedUrl);
        const tileLabel = formatSourceLabel(frame);
        return `
          <button type="button" class="dp-picker-tile is-loading${isSelected ? ' is-selected' : ''}" data-dp-idx="${i}" title="${escapeHtmlText(frame.label || tileLabel)}" aria-pressed="${isSelected ? 'true' : 'false'}">
            <img src="${escapeHtmlText(frame.url)}" alt="${escapeHtmlText(frame.label || modelName)}" class="${imgCls}" referrerpolicy="no-referrer">
            <span class="dp-picker-tile-check" aria-hidden="true">✓</span>
            <span class="dp-picker-tile-label">${escapeHtmlText(tileLabel)}</span>
          </button>
        `;
      }).join('');

      gridEl.querySelectorAll('.dp-picker-img').forEach((imgEl) => {
        const tile = imgEl.closest('.dp-picker-tile');
        const markLoaded = () => {
          if (tile) tile.classList.remove('is-loading');
        };
        if (imgEl.complete && imgEl.naturalWidth > 0) {
          markLoaded();
        } else {
          imgEl.addEventListener('load', markLoaded, { once: true });
        }
        imgEl.addEventListener('error', () => {
          if (tile) tile.remove();
        });
      });

      gridEl.querySelectorAll('.dp-picker-tile').forEach((tile) => {
        tile.addEventListener('click', () => {
          const idx = Number.parseInt(tile.getAttribute('data-dp-idx'), 10);
          const chosen = filtered[idx];
          if (!chosen) return;
          setPin(targetSlug, chosen);
          if (profileState && profileState.slug === targetSlug) {
            const matchIdx = profileState.frames.findIndex((f) => f.url === chosen.url);
            if (matchIdx >= 0) {
              profileState.activeIndex = matchIdx;
            } else {
              profileState.frames = [chosen, ...profileState.frames];
              profileState.activeIndex = 0;
            }
            profileState.isPlaying = false;
            stopProfileTimer();
            swapImageSmooth(profileState.box, profileState.img, chosen.url);
            renderProfileControls();
          }
          syncPinnedCardsForSlug(targetSlug);
          gridEl.querySelectorAll('.dp-picker-tile').forEach((el) => {
            el.classList.remove('is-selected');
            el.setAttribute('aria-pressed', 'false');
          });
          tile.classList.add('is-selected');
          tile.setAttribute('aria-pressed', 'true');
          if (resetBtn) resetBtn.disabled = false;
          if (typeof global.showToast === 'function') {
            global.showToast('Profile photo updated');
          }
        });
      });
    };

    renderTabs(allFrames);
    renderGrid(allFrames, activeFilter);

    const fullPool = await fetchPortraitPool(targetSlug, seedFrames);
    if (activePickerBackdrop !== backdrop) return true;
    allFrames = dedupeFrames(fullPool);
    if (profileState && profileState.slug === targetSlug) {
      profileState.frames = allFrames;
    }
    renderTabs(allFrames);
    renderGrid(allFrames, activeFilter);
    return true;
  }

  function renderProfileControls() {
    if (!profileState || !profileState.box) return;
    const { box, slug, frames } = profileState;
    const scrim = box.querySelector(':scope > .dp-hero-scrim');
    if (!scrim) return;

    const btn = scrim.querySelector('[data-dp-action="pick"]');
    if (btn) {
      const hasCustom = Boolean(getPin(slug));
      const countLabel = frames.length > 1 ? ` (${frames.length})` : '';
      btn.textContent = hasCustom ? 'Change Photo' : `Change Photo${countLabel}`;
      btn.title = 'Choose a profile picture from available studio photos';
      btn.setAttribute('aria-label', btn.title);
    }
  }

  async function showProfileFrame(nextIndex) {
    if (!profileState || !profileState.frames.length) return;
    const total = profileState.frames.length;
    const idx = ((nextIndex % total) + total) % total;
    const frame = profileState.frames[idx];
    if (!frame) return;

    const ok = await preloadImage(frame.url);
    if (!ok && total > 1) {
      // Skip broken frame silently
      const fallbackIdx = (idx + 1) % total;
      if (fallbackIdx !== profileState.activeIndex) {
        profileState.activeIndex = fallbackIdx;
        renderProfileControls();
      }
      return;
    }

    profileState.activeIndex = idx;
    swapImageSmooth(profileState.box, profileState.img, frame.url);
    renderProfileControls();
  }

  function startProfileTimer() {
    stopProfileTimer();
    if (!profileState) return;
    if (!profileState.isPlaying || profileState.frames.length <= 1) return;
    if (profileState.isHovered || !shouldCycleProfile(profileState.slug)) return;

    const cfg = getConfig();
    const intervalMs = Math.max(cfg.cadenceMs * 2, 2200);
    profileState.timer = setInterval(() => {
      if (!profileState || profileState.isHovered || !profileState.isPlaying || isTabHidden()) return;
      showProfileFrame(profileState.activeIndex + 1);
    }, intervalMs);
  }

  function buildModelSeedFrames(model, sourceMode) {
    const seeds = [];
    if (!model) return seeds;

    if (model.portrait_url) {
      seeds.push({ url: model.portrait_url, source: 'avatar', aspect: 'portrait', label: `${model.name} — Portrait` });
    }
    if (model.avatar_url) {
      seeds.push({ url: model.avatar_url, source: 'avatar', aspect: 'portrait', label: `${model.name} — Profile` });
    }
    if ((sourceMode === 'all' || sourceMode === 'local') && Array.isArray(model.vertical_photos)) {
      model.vertical_photos.forEach((vp) => {
        const u = vp?.url || vp?.thumb_path;
        if (u) seeds.push({ url: u, source: 'still', aspect: 'portrait', label: `${model.name} — Still` });
      });
    }
    if (Array.isArray(model.sets)) {
      model.sets.forEach((s) => {
        if (s?.cover_image) {
          const isCatalog = Boolean(s.is_missing);
          if (sourceMode === 'local' && isCatalog) return;
          seeds.push({
            url: s.cover_image,
            source: isCatalog ? 'catalog' : 'cover',
            aspect: 'landscape',
            label: s.title || 'Release Cover',
            ...(Number(s.set_number) > 0 ? { set_number: Number(s.set_number) } : {})
          });
        }
      });
    }
    if (model.banner_url) {
      seeds.push({ url: model.banner_url, source: 'avatar', aspect: 'landscape', label: `${model.name} — Banner` });
    }
    return dedupeFrames(seeds);
  }

  function attachProfileHero(model) {
    stopProfileTimer();
    profileState = null;

    if (!global.document || !model) return;
    const box = global.document.querySelector('.model-vip-avatar-box');
    const img = global.document.getElementById('modelVipAvatarImg') || box?.querySelector('.model-vip-avatar-img');
    const slug = normalizeSlug(model.slug || box?.getAttribute('data-model-slug') || model.name);
    if (!box || !img || !slug) return;

    box.classList.add('dp-stage', 'dp-hero-ready');
    if (!box.hasAttribute('tabindex')) box.setAttribute('tabindex', '0');

    const cfg = getConfig();
    let frames = buildModelSeedFrames(model, cfg.sourceMode);
    const existingPin = getPin(slug);
    let initialIndex = 0;

    if (existingPin) {
      const matchIdx = frames.findIndex((f) => f.url === existingPin.url);
      if (matchIdx >= 0) {
        initialIndex = matchIdx;
      } else {
        frames = [{ url: existingPin.url, source: existingPin.source || 'cover', aspect: 'portrait', label: 'Pinned Portrait' }, ...frames];
        initialIndex = 0;
      }
    }

    const canAutoPlay = !existingPin && shouldCycleProfile(slug) && frames.length > 1;

    profileState = {
      slug,
      modelName: model.name || slug,
      box,
      img,
      frames,
      activeIndex: initialIndex,
      isPlaying: canAutoPlay,
      isHovered: false,
      timer: null
    };

    if (frames[initialIndex]) {
      img.src = frames[initialIndex].url;
    }

    // Mount clean single Change Photo button (replaces old pin bar & slider track)
    const oldScrim = box.querySelector(':scope > .dp-hero-scrim');
    if (oldScrim) oldScrim.remove();

    const scrim = global.document.createElement('div');
    scrim.className = 'dp-hero-scrim';
    scrim.innerHTML = `
      <button type="button" class="dp-hero-change-btn" data-dp-action="pick" title="Choose a profile picture from available studio photos" aria-label="Choose a profile picture">
        Change Photo
      </button>
    `;

    scrim.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const btn = ev.target.closest('[data-dp-action="pick"]');
      if (!btn || !profileState) return;
      openPhotoPicker(model, btn);
    });

    box.appendChild(scrim);
    renderProfileControls();

    // Pause on hover/focus, resume on leave/blur
    if (!box.dataset.dpListeners) {
      box.dataset.dpListeners = '1';
      box.addEventListener('pointerenter', () => {
        if (!profileState) return;
        profileState.isHovered = true;
        stopProfileTimer();
      });
      box.addEventListener('pointerleave', () => {
        if (!profileState) return;
        profileState.isHovered = false;
        if (profileState.isPlaying) startProfileTimer();
      });
      box.addEventListener('keydown', (ev) => {
        if (!profileState) return;
        if (ev.key === 'ArrowLeft') {
          ev.preventDefault();
          showProfileFrame(profileState.activeIndex - 1);
        } else if (ev.key === 'ArrowRight') {
          ev.preventDefault();
          showProfileFrame(profileState.activeIndex + 1);
        }
      });
    }

    if (canAutoPlay) {
      startProfileTimer();
    }

    // Hydrate full server portrait pool in background
    fetchPortraitPool(slug, frames).then((fullPool) => {
      if (!profileState || profileState.slug !== slug) return;
      const currentUrl = profileState.frames[profileState.activeIndex]?.url;
      profileState.frames = fullPool;
      const keptIdx = currentUrl ? fullPool.findIndex((f) => f.url === currentUrl) : 0;
      profileState.activeIndex = keptIdx >= 0 ? keptIdx : 0;
      if (
        !profileState.previewOverride &&
        !getPin(slug) &&
        shouldCycleProfile(slug) &&
        fullPool.length > 1 &&
        !profileState.timer
      ) {
        profileState.isPlaying = true;
        startProfileTimer();
      }
      renderProfileControls();
    });
  }

  function setPreviewOverride(slug, url, label) {
    const safeUrl = sanitizePortraitUrl(url);
    if (!safeUrl) return false;
    const cleanSlug = normalizeSlug(slug);

    if (profileState && (!cleanSlug || profileState.slug === cleanSlug)) {
      profileState.previewOverride = { url: safeUrl, label: String(label || '').trim() };
      stopProfileTimer();
      preloadImage(safeUrl).then(() => {
        if (!profileState || !profileState.previewOverride || profileState.previewOverride.url !== safeUrl) return;
        swapImageSmooth(profileState.box, profileState.img, safeUrl);
        renderProfileControls();
      });
      renderProfileControls();
      return true;
    }

    if (global.document) {
      const img = global.document.getElementById('modelVipAvatarImg');
      const box = global.document.querySelector('.model-vip-avatar-box');
      if (img) {
        swapImageSmooth(box, img, safeUrl);
        return true;
      }
    }
    return false;
  }

  function clearPreviewOverride(slug) {
    const cleanSlug = normalizeSlug(slug);
    if (!profileState || (cleanSlug && profileState.slug !== cleanSlug)) return false;
    if (!profileState.previewOverride) return false;
    profileState.previewOverride = null;

    const pin = getPin(profileState.slug);
    const restoreUrl = pin?.url || profileState.frames[profileState.activeIndex]?.url;
    if (restoreUrl) {
      swapImageSmooth(profileState.box, profileState.img, restoreUrl);
    }
    const shouldResume = !pin && shouldCycleProfile(profileState.slug) && profileState.frames.length > 1;
    profileState.isPlaying = shouldResume;
    if (shouldResume) startProfileTimer();
    else stopProfileTimer();
    renderProfileControls();
    return true;
  }

  function getActiveProfileUrl(slug) {
    if (!profileState) return null;
    if (slug && normalizeSlug(slug) !== profileState.slug) return null;
    if (profileState.previewOverride && profileState.previewOverride.url) {
      return profileState.previewOverride.url;
    }
    return profileState.frames[profileState.activeIndex]?.url || null;
  }

  function refreshActiveSurfaces() {
    activeCardStops.forEach((stopFn) => stopFn(true));
    if (global.document) {
      const cards = global.document.querySelectorAll('.model-card-luxe');
      cards.forEach((card) => {
        const ctrl = cardControllers.get(card);
        if (ctrl) ctrl.syncPin();
        else attachCard(card);
      });
    }
    if (profileState) {
      const pin = getPin(profileState.slug);
      profileState.isPlaying = !profileState.previewOverride && !pin && shouldCycleProfile(profileState.slug) && profileState.frames.length > 1;
      if (profileState.isPlaying) startProfileTimer();
      else stopProfileTimer();
      renderProfileControls();
    }
  }

  function initObserver() {
    if (observerAttached || !global.document || typeof global.MutationObserver !== 'function') return;
    observerAttached = true;

    const root = global.document.getElementById('appMain') || global.document.body;
    if (!root) return;

    const observer = new global.MutationObserver(() => {
      if (mutationTimer) clearTimeout(mutationTimer);
      mutationTimer = setTimeout(() => {
        attachCards(global.document);
      }, 80);
    });
    observer.observe(root, { childList: true, subtree: true });

    global.document.addEventListener('visibilitychange', () => {
      if (isTabHidden()) {
        activeCardStops.forEach((stopFn) => stopFn(false));
        stopProfileTimer();
      } else if (profileState && profileState.isPlaying) {
        startProfileTimer();
      }
    });

    global.addEventListener?.('storage', (ev) => {
      if (!ev || !ev.key) return;
      if (
        ev.key.startsWith('vault_dynamic_portraits_') ||
        ev.key.startsWith('vault_pinned_portraits_')
      ) {
        poolCache.clear();
        refreshActiveSurfaces();
      }
    });
  }

  function boot() {
    attachCards(global.document);
    initObserver();
  }

  if (global.document) {
    if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }

  const api = {
    version: '1.0.0',
    STORAGE_KEYS,
    getVaultPinKey,
    sanitizePortraitUrl,
    getConfig,
    updateConfig,
    resetConfig,
    getPin,
    setPin,
    clearPin,
    clearAllPins,
    getPinCount,
    shouldCycleCards,
    shouldCycleProfile,
    fetchPortraitPool,
    attachCards,
    attachProfileHero,
    openPhotoPicker,
    closePhotoPicker,
    setPreviewOverride,
    clearPreviewOverride,
    getActiveProfileUrl,
    refreshActiveSurfaces
  };

  global.DynamicPortraits = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
