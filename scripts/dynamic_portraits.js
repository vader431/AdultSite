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

  function dedupeFrames(list) {
    const out = [];
    const seen = new Set();
    const fallbacks = [];

    for (const item of list || []) {
      const rawUrl = typeof item === 'string' ? item : item?.url;
      const safeUrl = sanitizePortraitUrl(rawUrl);
      if (!safeUrl || seen.has(safeUrl)) continue;
      seen.add(safeUrl);
      const normalized = {
        url: safeUrl,
        source: (typeof item === 'object' && item?.source) || 'cover',
        aspect: (typeof item === 'object' && item?.aspect) || 'portrait',
        label: (typeof item === 'object' && item?.label) || 'Portrait'
      };
      if (isPlaceholderUrl(safeUrl)) {
        fallbacks.push(normalized);
      } else {
        out.push(normalized);
      }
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
        .fetch(`/api/performers/${encodeURIComponent(cleanSlug)}/portraits?source=${encodeURIComponent(cfg.sourceMode)}&limit=12`)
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

  function ensureBufferImage(container, baseImg) {
    if (!container) return null;
    let buf = container.querySelector(':scope > .dp-buffer-img');
    if (!buf && global.document) {
      buf = global.document.createElement('img');
      buf.className = 'dp-buffer-img';
      buf.alt = '';
      buf.setAttribute('aria-hidden', 'true');
      if (baseImg && baseImg.classList.contains('deceased-monochrome')) {
        buf.classList.add('deceased-monochrome');
      }
      container.appendChild(buf);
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

  function updateCardPinMark(wrap, isPinned) {
    if (!wrap || !global.document) return;
    let mark = wrap.querySelector(':scope > .dp-card-pin-mark');
    if (isPinned) {
      if (!mark) {
        mark = global.document.createElement('span');
        mark.className = 'dp-card-pin-mark';
        mark.title = 'Pinned profile portrait';
        mark.setAttribute('aria-label', 'Pinned profile portrait');
        mark.textContent = '📌';
        wrap.appendChild(mark);
      }
    } else if (mark) {
      mark.remove();
    }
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

  function renderProfileControls() {
    if (!profileState || !profileState.box) return;
    const { box, slug, frames, activeIndex, isPlaying } = profileState;
    const scrim = box.querySelector(':scope > .dp-hero-scrim');
    if (!scrim) return;

    const total = Math.max(1, frames.length);
    const counterEl = scrim.querySelector('.dp-hero-counter');
    if (counterEl) {
      counterEl.textContent = profileState.previewOverride && profileState.previewOverride.label
        ? profileState.previewOverride.label
        : `${Math.min(activeIndex + 1, total)} / ${total}`;
    }

    const playBtn = scrim.querySelector('[data-dp-action="toggle"]');
    if (playBtn) {
      playBtn.textContent = isPlaying ? '⏸' : '▶';
      playBtn.title = isPlaying ? 'Pause portrait cycling' : 'Play portrait cycling';
      playBtn.setAttribute('aria-label', playBtn.title);
    }

    const pin = getPin(slug);
    const activeFrame = frames[activeIndex];
    const isCurrentPinned = Boolean(pin && activeFrame && pin.url === activeFrame.url);
    const pinBtn = scrim.querySelector('[data-dp-action="pin"]');
    if (pinBtn) {
      pinBtn.classList.toggle('dp-pinned', isCurrentPinned);
      pinBtn.textContent = isCurrentPinned ? '📌' : '📍';
      pinBtn.title = isCurrentPinned
        ? 'Unpin this portrait (resume dynamic cycling)'
        : 'Pin this portrait as permanent profile photo';
      pinBtn.setAttribute('aria-label', pinBtn.title);
      pinBtn.setAttribute('aria-pressed', isCurrentPinned ? 'true' : 'false');
    }

    const track = scrim.querySelector('.dp-hero-track');
    if (track && global.document) {
      const segCount = Math.min(total, 12);
      const mappedIdx = activeIndex % segCount;
      if (track.children.length !== segCount) {
        track.textContent = '';
        for (let i = 0; i < segCount; i++) {
          const seg = global.document.createElement('span');
          seg.className = 'dp-hero-seg' + (i === mappedIdx ? ' active' : '');
          track.appendChild(seg);
        }
      } else {
        for (let i = 0; i < track.children.length; i++) {
          track.children[i].classList.toggle('active', i === mappedIdx);
        }
      }
    }

    const navButtons = scrim.querySelectorAll('[data-dp-action="prev"], [data-dp-action="next"], [data-dp-action="toggle"]');
    navButtons.forEach((btn) => {
      btn.style.display = total > 1 ? 'inline-flex' : 'none';
    });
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
            label: s.title || 'Release Cover'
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

    // Mount scrim controls cleanly (remove stale if re-rendered)
    const oldScrim = box.querySelector(':scope > .dp-hero-scrim');
    if (oldScrim) oldScrim.remove();

    const scrim = global.document.createElement('div');
    scrim.className = 'dp-hero-scrim';
    scrim.innerHTML = `
      <div class="dp-hero-bar">
        <div class="dp-hero-nav">
          <button type="button" class="dp-hero-btn" data-dp-action="prev" title="Previous portrait" aria-label="Previous portrait">‹</button>
          <button type="button" class="dp-hero-btn" data-dp-action="toggle" title="Pause portrait cycling" aria-label="Pause portrait cycling">⏸</button>
          <button type="button" class="dp-hero-btn" data-dp-action="next" title="Next portrait" aria-label="Next portrait">›</button>
        </div>
        <span class="dp-hero-counter">1 / ${Math.max(1, frames.length)}</span>
        <button type="button" class="dp-hero-btn" data-dp-action="pin" title="Pin this portrait" aria-label="Pin this portrait" aria-pressed="false">📍</button>
      </div>
      <div class="dp-hero-track" aria-hidden="true"></div>
    `;

    scrim.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const btn = ev.target.closest('[data-dp-action]');
      if (!btn || !profileState) return;
      const action = btn.getAttribute('data-dp-action');

      if (action === 'prev') {
        showProfileFrame(profileState.activeIndex - 1);
      } else if (action === 'next') {
        showProfileFrame(profileState.activeIndex + 1);
      } else if (action === 'toggle') {
        if (getPin(profileState.slug)) {
          clearPin(profileState.slug);
        }
        profileState.isPlaying = !profileState.isPlaying;
        renderProfileControls();
        if (profileState.isPlaying) startProfileTimer();
        else stopProfileTimer();
      } else if (action === 'pin') {
        const activeFrame = profileState.frames[profileState.activeIndex];
        if (!activeFrame) return;
        const currentPin = getPin(profileState.slug);
        if (currentPin && currentPin.url === activeFrame.url) {
          clearPin(profileState.slug);
          profileState.isPlaying = shouldCycleProfile(profileState.slug);
          renderProfileControls();
          if (profileState.isPlaying) startProfileTimer();
          if (typeof global.showToast === 'function') {
            global.showToast('Portrait unpinned — dynamic cycling resumed');
          }
        } else {
          setPin(profileState.slug, activeFrame);
          profileState.isPlaying = false;
          stopProfileTimer();
          renderProfileControls();
          if (typeof global.showToast === 'function') {
            global.showToast('📌 Portrait pinned for this performer');
          }
        }
      }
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
