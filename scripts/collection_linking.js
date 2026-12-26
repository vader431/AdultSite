/**
 * StudioSites Shared Performer <-> Collection Linking Controller (All 9 Vaults)
 * Features:
 *  - Unified canonical URL helpers (zero javascript: dead links)
 *  - Session-scoped origin breadcrumbs & smart Back links
 *  - Context-aware Prev/Next navigation switching between Photo Sets, Videos/Collections, and Performer Discography
 *  - Active browse-list filter/sort snapshot persistence with seamless pagination continuation
 *  - Alt+Left / Alt+Right keyboard navigation following the active mode
 *  - Compact 16:9 monochrome Catalog Studio Chapters thumbnails with sample-still & cover fallback
 *  - Connected "More by Performer" strip
 */
(function (global) {
  'use strict';

  const ORIGIN_STORAGE_KEY = 'vault_nav_origin_v1';
  const BROWSE_CONTEXT_STORAGE_KEY = 'vault_browse_context_v1';
  const MAX_BROWSE_ITEMS = 240;
  const contextCache = new Map();
  let activeDiscographyHotkeys = null;
  let keyboardAttached = false;
  let activeNavState = null;

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeStudioUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > 2048) return null;
    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('http://') ||
      lower.startsWith('https://') ||
      lower.startsWith('//') ||
      lower.startsWith('javascript:') ||
      lower.startsWith('data:') ||
      lower.startsWith('vbscript:')
    ) {
      return null;
    }
    if (!trimmed.startsWith('/')) return null;
    if (trimmed.split(/[?#]/)[0].includes('..')) return null;
    return trimmed;
  }

  function formatDurationSec(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    if (!s) return '';
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  function formatDateDisplay(dateStr) {
    if (!dateStr) return '';
    if (typeof global.formatDate === 'function') {
      try {
        return global.formatDate(dateStr);
      } catch (_) {}
    }
    return String(dateStr).slice(0, 10);
  }

  function getCanonicalSetUrl(set) {
    if (!set) return '/sets';
    const normalized = {
      ...set,
      slug: set.slug || (set.set_number ? `itc-missing-${set.set_number}` : String(set.id || 'release'))
    };
    if (global.StudioRouter && typeof global.StudioRouter.getSetUrl === 'function') {
      return global.StudioRouter.getSetUrl(normalized);
    }
    if (typeof global.getSetUrl === 'function') {
      return global.getSetUrl(normalized);
    }
    return `/sets/${encodeURIComponent(normalized.slug)}`;
  }

  function getCanonicalModelUrl(model) {
    if (!model) return '/models';
    if (global.StudioRouter && typeof global.StudioRouter.getModelUrl === 'function') {
      return global.StudioRouter.getModelUrl(model);
    }
    if (typeof global.getModelUrl === 'function') {
      return global.getModelUrl(model);
    }
    return `/models/${encodeURIComponent(model.slug || '')}`;
  }

  function getPerformersIndexUrl() {
    if (global.StudioRouter && typeof global.StudioRouter.getBase === 'function') {
      const base = global.StudioRouter.getBase('performers') || 'performers';
      return global.StudioRouter.config?.mode === 'hash' ? `#/${base}` : `/${base}`;
    }
    return '/models';
  }

  function getCollectionsIndexUrl() {
    if (global.StudioRouter && typeof global.StudioRouter.getBase === 'function') {
      const base = global.StudioRouter.getBase('scenes') || 'scenes';
      return global.StudioRouter.config?.mode === 'hash' ? `#/${base}` : `/${base}`;
    }
    return '/sets';
  }

  function compactReleaseStub(item) {
    if (!item) return null;
    const setNum = item.set_number ? Number(item.set_number) : null;
    return {
      id: String(item.id || item.slug || setNum || ''),
      slug: String(item.slug || (setNum ? `itc-missing-${setNum}` : item.id || '')),
      set_number: Number.isFinite(setNum) && setNum > 0 ? setNum : null,
      title: String(item.title || (setNum ? `Set #${setNum}` : 'Release')).slice(0, 140),
      cover_image: sanitizeStudioUrl(item.cover_image) || (setNum ? `/api/itc/cover/${setNum}` : null),
      type: item.type || 'hybrid',
      is_missing: Boolean(item.is_missing)
    };
  }

  function recordOrigin(origin) {
    if (!origin || !origin.url) return;
    try {
      if (global.sessionStorage) {
        global.sessionStorage.setItem(
          ORIGIN_STORAGE_KEY,
          JSON.stringify({
            type: origin.type || 'directory',
            label: String(origin.label || '').slice(0, 80),
            url: String(origin.url || ''),
            slug: origin.slug ? String(origin.slug) : null,
            timestamp: Date.now()
          })
        );
      }
    } catch (_) {}
  }

  function getOrigin() {
    try {
      const raw = global.sessionStorage ? global.sessionStorage.getItem(ORIGIN_STORAGE_KEY) : null;
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.url) return null;
      // Ignore stale origins older than 30 minutes
      if (Date.now() - (Number(parsed.timestamp) || 0) > 30 * 60 * 1000) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function clearOrigin() {
    try {
      if (global.sessionStorage) global.sessionStorage.removeItem(ORIGIN_STORAGE_KEY);
    } catch (_) {}
  }

  function recordBrowseContext(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.items)) return;
    try {
      if (!global.sessionStorage) return;
      const seen = new Set();
      const items = [];
      for (const rawItem of snapshot.items) {
        if (items.length >= MAX_BROWSE_ITEMS) break;
        const stub = compactReleaseStub(rawItem);
        if (!stub || (!stub.id && !stub.slug && !stub.set_number)) continue;
        const k = stub.set_number ? `num:${stub.set_number}` : `slug:${stub.slug.toLowerCase()}`;
        if (seen.has(k)) continue;
        seen.add(k);
        items.push(stub);
      }
      const mode = snapshot.mode === 'photo' ? 'photo' : (snapshot.mode === 'video' ? 'video' : 'collections');
      const label = String(snapshot.label || (mode === 'photo' ? 'Photo Sets' : (mode === 'video' ? 'Videos' : 'Collections'))).slice(0, 60);
      const record = {
        mode,
        label,
        originUrl: String(snapshot.originUrl || (mode === 'photo' ? '/sets?type=photo' : '/sets')),
        scope: String(snapshot.scope || 'vault'),
        query: snapshot.query && typeof snapshot.query === 'object' ? snapshot.query : {},
        total: Math.max(items.length, Number(snapshot.total) || items.length),
        offset: Number(snapshot.offset) || items.length,
        hasMore: Boolean(snapshot.hasMore),
        items,
        timestamp: Date.now()
      };
      global.sessionStorage.setItem(BROWSE_CONTEXT_STORAGE_KEY, JSON.stringify(record));
    } catch (_) {}
  }

  function getBrowseContext() {
    try {
      const raw = global.sessionStorage ? global.sessionStorage.getItem(BROWSE_CONTEXT_STORAGE_KEY) : null;
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items)) return null;
      if (Date.now() - (Number(parsed.timestamp) || 0) > 60 * 60 * 1000) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function appendBrowseContextItems(newItems, meta = {}) {
    const existing = getBrowseContext();
    if (!existing || !Array.isArray(newItems) || !newItems.length) return;
    recordBrowseContext({
      ...existing,
      total: typeof meta.total === 'number' ? meta.total : existing.total,
      offset: typeof meta.offset === 'number' ? meta.offset : (existing.offset + newItems.length),
      hasMore: typeof meta.hasMore === 'boolean' ? meta.hasMore : existing.hasMore,
      items: [...existing.items, ...newItems]
    });
  }

  function clearBrowseContext() {
    try {
      if (global.sessionStorage) global.sessionStorage.removeItem(BROWSE_CONTEXT_STORAGE_KEY);
    } catch (_) {}
  }

  function matchesRelease(item, release) {
    if (!item || !release) return false;
    if (release.set_number && item.set_number && Number(item.set_number) === Number(release.set_number)) {
      return true;
    }
    if (item.slug && release.slug && String(item.slug).toLowerCase() === String(release.slug).toLowerCase()) {
      return true;
    }
    if (item.id && release.id && String(item.id) === String(release.id)) {
      return true;
    }
    return false;
  }

  async function fetchCollectionContext(identifier) {
    const key = String(identifier || '').trim();
    if (!key) return null;
    if (contextCache.has(key)) return contextCache.get(key);
    if (typeof global.fetch !== 'function') return null;

    try {
      const res = await global.fetch(`/api/collections/${encodeURIComponent(key)}/context`);
      if (!res || !res.ok) return null;
      const data = await res.json();
      if (!data || !data.release) return null;
      contextCache.set(key, data);
      return data;
    } catch (_) {
      return null;
    }
  }

  function bindDiscographyHotkeys(prevUrl, nextUrl, onNextPaginate = null) {
    activeDiscographyHotkeys = (prevUrl || nextUrl || onNextPaginate) ? { prevUrl, nextUrl, onNextPaginate } : null;
    if (keyboardAttached || !global.document) return;
    keyboardAttached = true;

    global.document.addEventListener('keydown', (ev) => {
      if (!activeDiscographyHotkeys || !ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      const tag = (ev.target && ev.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || ev.target?.isContentEditable) return;

      if (ev.key === 'ArrowLeft' && activeDiscographyHotkeys.prevUrl) {
        ev.preventDefault();
        navigateToUrl(activeDiscographyHotkeys.prevUrl);
      } else if (ev.key === 'ArrowRight') {
        if (activeDiscographyHotkeys.nextUrl) {
          ev.preventDefault();
          navigateToUrl(activeDiscographyHotkeys.nextUrl);
        } else if (typeof activeDiscographyHotkeys.onNextPaginate === 'function') {
          ev.preventDefault();
          activeDiscographyHotkeys.onNextPaginate();
        }
      }
    });
  }

  function clearDiscographyHotkeys() {
    activeDiscographyHotkeys = null;
  }

  function navigateToUrl(url) {
    if (!url) return;
    if (global.StudioRouter && typeof global.StudioRouter.navigate === 'function') {
      global.StudioRouter.navigate(url);
    } else if (global.location) {
      global.location.href = url;
    }
  }

  async function fetchNextPageAndNavigate(browseCtx) {
    if (!browseCtx || !browseCtx.hasMore || !global.API) return;
    const q = browseCtx.query || {};
    const params = {
      ...q,
      limit: 36,
      offset: Number(browseCtx.offset) || browseCtx.items.length
    };
    let batch = null;
    try {
      if (browseCtx.scope === 'unified' && typeof global.API.getUnifiedSets === 'function') {
        batch = await global.API.getUnifiedSets(params);
      } else if (browseCtx.scope === 'missing' && typeof global.API.getMissingSets === 'function') {
        batch = await global.API.getMissingSets(params);
      } else if (typeof global.API.getSets === 'function') {
        batch = await global.API.getSets({ ...params, includeTotal: true });
      }
    } catch (_) {
      return;
    }
    const newSets = Array.isArray(batch) ? batch : (Array.isArray(batch?.sets) ? batch.sets : []);
    if (!newSets.length) return;
    appendBrowseContextItems(newSets, {
      total: typeof batch?.total === 'number' ? batch.total : browseCtx.total,
      offset: (Number(browseCtx.offset) || browseCtx.items.length) + newSets.length,
      hasMore: Boolean(batch?.hasMore)
    });
    const nextItem = compactReleaseStub(newSets[0]);
    if (nextItem) {
      navigateToUrl(getCanonicalSetUrl(nextItem));
    }
  }

  function resolveNavModes(ctx) {
    const release = ctx.release || {};
    const primary = (ctx.performers && ctx.performers[0]) || null;
    const origin = getOrigin();
    const browseCtx = getBrowseContext();

    // 1. Performer discography mode
    const disc = ctx.discography || {};
    const performerMode = (primary && Number(disc.total) > 1)
      ? {
          key: 'performer',
          pillLabel: 'Performer',
          heading: `${primary.name} Discography`,
          prevLabel: '← Older',
          nextLabel: 'Newer →',
          prevEmptyDir: '← Debut',
          prevEmptyTitle: 'First studio shoot',
          nextEmptyDir: 'Latest →',
          nextEmptyTitle: 'Most recent release',
          index: disc.index,
          total: disc.total,
          prev: disc.prev || null,
          next: disc.next || null,
          canPaginateNext: false,
          sourceSnapshot: null
        }
      : null;

    // 2. Browse list mode: prefer active session snapshot (follows exact filters & sort)
    let browseMode = null;
    if (browseCtx && Array.isArray(browseCtx.items) && browseCtx.items.length > 0) {
      const sortedItems = [...browseCtx.items].sort((a, b) => {
        const numA = Number(a.set_number) || 0;
        const numB = Number(b.set_number) || 0;
        if (numA && numB) return numA - numB;
        const da = a.release_date || a.shoot_date || '';
        const db2 = b.release_date || b.shoot_date || '';
        return da.localeCompare(db2);
      });
      const idx = sortedItems.findIndex((it) => matchesRelease(it, release));
      if (idx >= 0) {
        const singular = browseCtx.mode === 'photo'
          ? 'Photo Set'
          : (browseCtx.mode === 'video' ? 'Video' : 'Collection');
        const hasMoreNext = idx === sortedItems.length - 1 && Boolean(browseCtx.hasMore);
        browseMode = {
          key: 'browse',
          pillLabel: browseCtx.mode === 'photo' ? 'Photo Sets' : (browseCtx.mode === 'video' ? 'Videos' : 'Collections'),
          heading: browseCtx.label || (browseCtx.mode === 'photo' ? 'Photo Sets' : (browseCtx.mode === 'video' ? 'Videos' : 'Collections')),
          prevLabel: `← Prev ${singular}`,
          nextLabel: `Next ${singular} →`,
          prevEmptyDir: '← Start',
          prevEmptyTitle: `First ${singular.toLowerCase()} in list`,
          nextEmptyDir: 'End →',
          nextEmptyTitle: `Last ${singular.toLowerCase()} in list`,
          index: idx + 1,
          total: Math.max(browseCtx.total || sortedItems.length, sortedItems.length),
          prev: idx > 0 ? sortedItems[idx - 1] : null,
          next: idx < sortedItems.length - 1 ? sortedItems[idx + 1] : null,
          canPaginateNext: hasMoreNext,
          sourceSnapshot: browseCtx
        };
      }
    }

    // Fallback to server global media-type neighbors when no session snapshot matches
    if (!browseMode && ctx.browseNav && Number(ctx.browseNav.total) > 1) {
      const bn = ctx.browseNav;
      const singular = bn.scope === 'photo'
        ? 'Photo Set'
        : (bn.scope === 'video' ? 'Video' : 'Collection');
      browseMode = {
        key: 'browse',
        pillLabel: bn.label || 'Collections',
        heading: bn.label || 'Collections',
        prevLabel: `← Prev ${singular}`,
        nextLabel: `Next ${singular} →`,
        prevEmptyDir: '← Start',
        prevEmptyTitle: `Newest ${singular.toLowerCase()}`,
        nextEmptyDir: 'End →',
        nextEmptyTitle: `Oldest ${singular.toLowerCase()}`,
        index: bn.index,
        total: bn.total,
        prev: bn.prev || null,
        next: bn.next || null,
        canPaginateNext: false,
        sourceSnapshot: null
      };
    }

    let defaultKey = 'browse';
    if (origin && origin.type === 'performer' && performerMode) {
      defaultKey = 'performer';
    } else if (browseMode) {
      defaultKey = 'browse';
    } else if (performerMode) {
      defaultKey = 'performer';
    }

    return {
      defaultKey,
      modes: {
        browse: browseMode,
        performer: performerMode
      }
    };
  }

  function buildBreadcrumbHtml(ctx) {
    const release = ctx.release || {};
    const primary = (ctx.performers && ctx.performers[0]) || null;
    const origin = getOrigin();
    const performersUrl = getPerformersIndexUrl();
    const collectionsUrl = getCollectionsIndexUrl();

    const crumbs = [];
    if (origin && origin.type === 'directory' && origin.url && origin.label && origin.label !== 'Home') {
      crumbs.push(`<a href="${escapeHtml(origin.url)}" class="cl-crumb-link">${escapeHtml(origin.label)}</a>`);
      crumbs.push(`<span class="cl-crumb-sep" aria-hidden="true">/</span>`);
    } else if (primary) {
      crumbs.push(`<a href="${escapeHtml(performersUrl)}" class="cl-crumb-link">Performers</a>`);
      crumbs.push(`<span class="cl-crumb-sep" aria-hidden="true">/</span>`);
      crumbs.push(
        `<a href="${escapeHtml(getCanonicalModelUrl(primary))}" class="cl-crumb-link">${escapeHtml(primary.name)}</a>`
      );
      crumbs.push(`<span class="cl-crumb-sep" aria-hidden="true">/</span>`);
    } else {
      crumbs.push(`<a href="${escapeHtml(collectionsUrl)}" class="cl-crumb-link">Collections</a>`);
      crumbs.push(`<span class="cl-crumb-sep" aria-hidden="true">/</span>`);
    }
    crumbs.push(`<span class="cl-crumb-current">${escapeHtml(release.title || 'Collection')}</span>`);

    // Determine most intuitive Back target
    let backLabel = primary ? `Back to ${primary.name}` : 'Back to Collections';
    let backUrl = primary ? getCanonicalModelUrl(primary) : collectionsUrl;
    if (origin && origin.url && origin.label) {
      if (origin.type === 'performer' && (!primary || origin.slug === primary.slug)) {
        backLabel = `Back to ${origin.label}`;
        backUrl = origin.url;
      } else if (origin.type === 'directory') {
        backLabel = `Back to ${origin.label}`;
        backUrl = origin.url;
      }
    }

    return `
      <div class="cl-breadcrumb-bar">
        <nav class="cl-breadcrumb-nav" aria-label="Collection breadcrumb">
          ${crumbs.join('')}
        </nav>
        <a href="${escapeHtml(backUrl)}" class="cl-back-link">
          <span aria-hidden="true">←</span>
          <span>${escapeHtml(backLabel)}</span>
        </a>
      </div>
    `;
  }

  function buildNavColInnerHtml(ctx, navState) {
    const active = navState.modes[navState.activeKey];
    if (!active) return '';
    const hasBoth = Boolean(navState.modes.browse && navState.modes.performer);
    const posText = active.index && active.total ? `${active.index} of ${active.total}` : `${active.total} releases`;

    const toggleHtml = hasBoth
      ? `
        <div class="cl-nav-mode-toggle" role="tablist" aria-label="Previous and Next order">
          <button type="button" role="tab" aria-selected="${navState.activeKey === 'browse' ? 'true' : 'false'}" class="cl-nav-mode-btn${navState.activeKey === 'browse' ? ' is-active' : ''}" data-cl-nav-mode="browse">${escapeHtml(navState.modes.browse.pillLabel)}</button>
          <button type="button" role="tab" aria-selected="${navState.activeKey === 'performer' ? 'true' : 'false'}" class="cl-nav-mode-btn${navState.activeKey === 'performer' ? ' is-active' : ''}" data-cl-nav-mode="performer">${escapeHtml(navState.modes.performer.pillLabel)}</button>
        </div>
      `
      : `<span>${escapeHtml(active.heading)}</span>`;

    const prevUrl = active.prev ? getCanonicalSetUrl(active.prev) : null;
    const nextUrl = active.next ? getCanonicalSetUrl(active.next) : null;

    const primary = (ctx.performers && ctx.performers[0]) || null;

    const prevSubTitle = navState.activeKey === 'performer'
      ? (primary?.name || active.prev?.title || 'Model')
      : (active.prev?.title || (active.prev?.set_number ? `Set #${active.prev.set_number}` : 'Collection'));
    const nextSubTitle = navState.activeKey === 'performer'
      ? (primary?.name || active.next?.title || 'Model')
      : (active.next?.title || (active.next?.set_number ? `Set #${active.next.set_number}` : 'Collection'));

    const prevBtn = active.prev
      ? `
        <a href="${escapeHtml(prevUrl)}" class="cl-discog-btn is-prev" title="${escapeHtml(active.prevLabel.replace(/^←\s*/, ''))} (Alt+Left)">
          ${active.prev.cover_image ? `<img src="${escapeHtml(active.prev.cover_image)}" alt="" class="cl-discog-thumb${(active.prev.is_missing || ctx.isCatalogOnly) ? ' cl-is-missing' : ''}" loading="lazy" referrerpolicy="no-referrer">` : ''}
          <div class="cl-discog-text">
            <div class="cl-discog-title">${escapeHtml(prevSubTitle)}</div>
            <div class="cl-discog-dir">${escapeHtml(active.prevLabel)}</div>
          </div>
        </a>
      `
      : `
        <div class="cl-discog-btn is-prev is-disabled" aria-disabled="true">
          <div class="cl-discog-text">
            <div class="cl-discog-title">${escapeHtml(active.prevEmptyTitle)}</div>
            <div class="cl-discog-dir">${escapeHtml(active.prevEmptyDir)}</div>
          </div>
        </div>
      `;

    let nextBtn;
    if (active.next) {
      nextBtn = `
        <a href="${escapeHtml(nextUrl)}" class="cl-discog-btn is-next" title="${escapeHtml(active.nextLabel.replace(/\s*→$/, ''))} (Alt+Right)">
          ${active.next.cover_image ? `<img src="${escapeHtml(active.next.cover_image)}" alt="" class="cl-discog-thumb${(active.next.is_missing || ctx.isCatalogOnly) ? ' cl-is-missing' : ''}" loading="lazy" referrerpolicy="no-referrer">` : ''}
          <div class="cl-discog-text">
            <div class="cl-discog-title">${escapeHtml(nextSubTitle)}</div>
            <div class="cl-discog-dir">${escapeHtml(active.nextLabel)}</div>
          </div>
        </a>
      `;
    } else if (active.canPaginateNext) {
      nextBtn = `
        <button type="button" class="cl-discog-btn is-next" data-cl-next-page="1" title="Load next page (Alt+Right)">
          <div class="cl-discog-text">
            <div class="cl-discog-title">Load next in list</div>
            <div class="cl-discog-dir">${escapeHtml(active.nextLabel)}</div>
          </div>
        </button>
      `;
    } else {
      nextBtn = `
        <div class="cl-discog-btn is-next is-disabled" aria-disabled="true">
          <div class="cl-discog-text">
            <div class="cl-discog-title">${escapeHtml(active.nextEmptyTitle)}</div>
            <div class="cl-discog-dir">${escapeHtml(active.nextEmptyDir)}</div>
          </div>
        </div>
      `;
    }

    return `
      <div class="cl-discog-head">
        ${toggleHtml}
        <span class="cl-discog-pos">${escapeHtml(posText)}</span>
      </div>
      <div class="cl-discog-grid">
        ${prevBtn}
        ${nextBtn}
      </div>
    `;
  }

  function applyActiveNavHotkeys(navState) {
    const active = navState?.modes?.[navState.activeKey];
    if (!active) {
      clearDiscographyHotkeys();
      return;
    }
    const prevUrl = active.prev ? getCanonicalSetUrl(active.prev) : null;
    const nextUrl = active.next ? getCanonicalSetUrl(active.next) : null;
    const onNextPaginate = (!nextUrl && active.canPaginateNext && active.sourceSnapshot)
      ? () => fetchNextPageAndNavigate(active.sourceSnapshot)
      : null;
    bindDiscographyHotkeys(prevUrl, nextUrl, onNextPaginate);
  }

  function wireNavColInteractions(container, ctx, navState) {
    const col = container.querySelector('.cl-discography-col');
    if (!col) return;

    const bindInside = () => {
      col.querySelectorAll('[data-cl-nav-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextMode = btn.getAttribute('data-cl-nav-mode');
          if (!nextMode || !navState.modes[nextMode] || nextMode === navState.activeKey) return;
          navState.activeKey = nextMode;
          col.innerHTML = buildNavColInnerHtml(ctx, navState);
          bindInside();
          applyActiveNavHotkeys(navState);
        });
      });

      const nextPageBtn = col.querySelector('[data-cl-next-page="1"]');
      if (nextPageBtn) {
        nextPageBtn.addEventListener('click', async () => {
          const snap = navState.modes[navState.activeKey]?.sourceSnapshot;
          if (!snap) return;
          nextPageBtn.disabled = true;
          const titleEl = nextPageBtn.querySelector('.cl-discog-title');
          if (titleEl) titleEl.textContent = 'Loading...';
          await fetchNextPageAndNavigate(snap);
        });
      }
    };

    bindInside();
  }

  function wireSwipeNavigation(container, navState) {
    if (!container || !global.document) return;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;

    container.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    }, { passive: true });

    container.addEventListener('touchend', (e) => {
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      touchEndX = e.changedTouches[0].clientX;
      touchEndY = e.changedTouches[0].clientY;

      const diffX = touchEndX - touchStartX;
      const diffY = touchEndY - touchStartY;

      if (Math.abs(diffX) > 60 && Math.abs(diffX) > Math.abs(diffY) * 1.5) {
        const active = navState?.modes?.[navState.activeKey];
        if (!active) return;
        if (diffX < 0) {
          if (active.next) {
            navigateToUrl(getCanonicalSetUrl(active.next));
          } else if (active.canPaginateNext && active.sourceSnapshot) {
            fetchNextPageAndNavigate(active.sourceSnapshot);
          }
        } else {
          if (active.prev) {
            navigateToUrl(getCanonicalSetUrl(active.prev));
          }
        }
      }
    }, { passive: true });
  }

  function buildContextBandHtml(ctx, navState) {
    const performers = Array.isArray(ctx.performers) ? ctx.performers : [];
    const active = navState?.modes?.[navState.activeKey] || null;
    const hasNav = Boolean(active);

    if (performers.length === 0 && !hasNav) return '';

    const performersHtml = performers.map((p, idx) => {
      const profileUrl = getCanonicalModelUrl(p);
      const portrait = sanitizeStudioUrl(p.portraitUrl) || sanitizeStudioUrl(p.fallbackPortraitUrl) || '/assets/demo/avatars/default.webp';
      const metaParts = [];
      if (p.country) metaParts.push(p.country);
      if (p.ageAtShoot != null) metaParts.push(`Age ${p.ageAtShoot} at shoot`);
      if (p.releaseCount) metaParts.push(`${p.releaseCount} ${p.releaseCount === 1 ? 'release' : 'releases'}`);
      const kicker = performers.length > 1
        ? (idx === 0 ? 'Featured Performer' : 'Co-Star')
        : 'Featured Performer';

      const isMissingAvatar = Boolean(ctx.isCatalogOnly || p.is_missing);
      return `
        <div class="cl-performer-row">
          <a href="${escapeHtml(profileUrl)}" class="cl-performer-avatar-link" title="Open ${escapeHtml(p.name)} profile">
            <img
              src="${escapeHtml(portrait)}"
              alt="${escapeHtml(p.name)}"
              class="cl-performer-avatar${isMissingAvatar ? ' cl-is-missing' : ''}"
              loading="lazy"
              referrerpolicy="no-referrer"
              onerror="this.onerror=null;this.src='/assets/demo/avatars/default.webp';"
            >
          </a>
          <div class="cl-performer-info">
            <div class="cl-performer-kicker">${escapeHtml(kicker)}</div>
            <a href="${escapeHtml(profileUrl)}" class="cl-performer-name">${escapeHtml(p.name)}</a>
            ${metaParts.length ? `<div class="cl-performer-meta">${escapeHtml(metaParts.join(' · '))}</div>` : ''}
          </div>
          <a href="${escapeHtml(profileUrl)}" class="cl-performer-cta">
            <span>View Profile</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>
      `;
    }).join('');

    const navColHtml = hasNav
      ? `<div class="cl-discography-col">${buildNavColInnerHtml(ctx, navState)}</div>`
      : '';

    return `
      <div class="cl-context-band ${hasNav && performers.length ? '' : 'cl-single-col'}">
        ${performers.length ? `<div class="cl-performers-list">${performersHtml}</div>` : ''}
        ${navColHtml}
      </div>
    `;
  }

  function buildMoreByPerformerHtml(ctx) {
    const primary = (ctx.performers && ctx.performers[0]) || null;
    const more = Array.isArray(ctx.moreByPerformer) ? ctx.moreByPerformer : [];
    if (!primary || !more.length) return '';

    const profileUrl = getCanonicalModelUrl(primary);
    const totalCount = ctx.discography?.total || primary.releaseCount || more.length;

    const cardsHtml = more.map((item) => {
      const href = getCanonicalSetUrl(item);
      const cover = sanitizeStudioUrl(item.cover_image) || '/assets/demo/covers/default.webp';
      const dateStr = formatDateDisplay(item.shoot_date || item.release_date);
      const runtimeStr = formatDurationSec(item.video_duration);
      const metaBits = [];
      if (dateStr) metaBits.push(dateStr);
      if (runtimeStr) metaBits.push(runtimeStr);
      else if (item.is_missing) metaBits.push('Catalog Preview');

      return `
        <a href="${escapeHtml(href)}" class="cl-more-card">
          <div class="cl-more-thumb-wrap">
            <img
              src="${escapeHtml(cover)}"
              alt="${escapeHtml(item.title)}"
              class="cl-more-thumb${item.is_missing ? ' cl-is-missing' : ''}"
              loading="lazy"
              referrerpolicy="no-referrer"
            >
          </div>
          <div class="cl-more-body">
            <div class="cl-more-title">${escapeHtml(item.title)}</div>
            ${metaBits.length ? `<div class="cl-more-meta">${escapeHtml(metaBits.join(' · '))}</div>` : ''}
          </div>
        </a>
      `;
    }).join('');

    return `
      <section class="cl-section-block" aria-label="More releases by ${escapeHtml(primary.name)}">
        <div class="cl-section-head">
          <h2 class="cl-section-title">More by ${escapeHtml(primary.name)}</h2>
          <a href="${escapeHtml(profileUrl)}" class="cl-section-link">
            View All ${Number(totalCount)} Releases →
          </a>
        </div>
        <div class="cl-more-grid">${cardsHtml}</div>
      </section>
    `;
  }

  function wireChapterThumbnailFallbacks(container, coverUrl, samplePoolRef) {
    const list = container.querySelector('.cl-chapters-list');
    if (!list) return;

    const imgs = list.querySelectorAll('.cl-chapter-thumb');
    imgs.forEach((img) => {
      const wrap = img.closest('.cl-chapter-thumb-wrap');
      const markLoaded = () => {
        if (wrap) {
          wrap.classList.remove('is-loading');
          wrap.classList.add('is-loaded');
        }
        img.classList.add('is-loaded');
      };

      if (img.complete && img.naturalWidth > 0) {
        markLoaded();
      }

      img.addEventListener('load', () => {
        if (img.naturalWidth > 0) markLoaded();
      });

      img.addEventListener('error', () => {
        const step = Number.parseInt(img.getAttribute('data-fallback-step') || '0', 10) || 0;
        const chIdx = Number.parseInt(img.getAttribute('data-chapter-idx') || '0', 10) || 0;
        const samples = Array.isArray(samplePoolRef.list) ? samplePoolRef.list : [];

        if (step === 0 && samples.length > 0) {
          const sampleUrl = sanitizeStudioUrl(samples[chIdx % samples.length]);
          if (sampleUrl && img.getAttribute('src') !== sampleUrl) {
            img.setAttribute('data-fallback-step', '1');
            img.setAttribute('data-thumb-source', 'sample');
            img.src = sampleUrl;
            return;
          }
        }

        if (step < 2) {
          const fallbackCover = sanitizeStudioUrl(img.getAttribute('data-fallback-cover')) || sanitizeStudioUrl(coverUrl);
          if (fallbackCover && img.getAttribute('src') !== fallbackCover) {
            img.setAttribute('data-fallback-step', '2');
            img.setAttribute('data-thumb-source', 'cover');
            img.src = fallbackCover;
            return;
          }
        }

        img.setAttribute('data-fallback-step', '3');
        img.style.display = 'none';
        if (wrap) {
          wrap.classList.remove('is-loading');
          wrap.classList.add('is-empty');
        }
      });
    });
  }

  /**
   * Mounts Breadcrumb Bar, Performer Spotlight + Context-Aware Prev/Next Switcher, and More by Performer
   * onto an already-rendered locally mounted Set Detail page.
   */
  async function mountOnOwnedSet(container, set) {
    if (!container || !set) return;
    const identifier = set.slug || set.set_number || set.id;
    const ctx = await fetchCollectionContext(identifier);
    if (!ctx) return;

    const resolved = resolveNavModes(ctx);
    const navState = { activeKey: resolved.defaultKey, modes: resolved.modes };
    activeNavState = navState;

    const bcMount = container.querySelector('#collectionBreadcrumbMount');
    if (bcMount) bcMount.innerHTML = buildBreadcrumbHtml(ctx);

    const ctxMount = container.querySelector('#collectionContextMount');
    if (ctxMount) {
      ctxMount.innerHTML = buildContextBandHtml(ctx, navState);
      wireNavColInteractions(ctxMount, ctx, navState);
    }

    const moreMount = container.querySelector('#collectionMoreByMount');
    if (moreMount) moreMount.innerHTML = buildMoreByPerformerHtml(ctx);

    applyActiveNavHotkeys(navState);
    wireSwipeNavigation(container, navState);
  }

  /**
   * Renders a complete, full-page Studio Preview Collection Detail Page for catalog / unmounted releases.
   */
  async function renderCatalogCollectionPage(container, identifier) {
    if (!container || !identifier) return false;

    const ctx = await fetchCollectionContext(identifier);
    if (!ctx || !ctx.release) return false;

    const release = ctx.release;
    if (global.StudioRouter && typeof global.StudioRouter.upgradeToCanonical === 'function') {
      global.StudioRouter.upgradeToCanonical(getCanonicalSetUrl(release));
    }

    const resolved = resolveNavModes(ctx);
    const navState = { activeKey: resolved.defaultKey, modes: resolved.modes };
    activeNavState = navState;

    const coverUrl = sanitizeStudioUrl(release.cover_image) || '/assets/demo/covers/default.webp';
    const runtimeStr = formatDurationSec(release.video_duration);
    const metaRows = [];
    if (release.release_date) metaRows.push(`<span>Released <strong>${escapeHtml(formatDateDisplay(release.release_date))}</strong></span>`);
    if (release.shoot_date && release.shoot_date !== release.release_date) {
      metaRows.push(`<span>Filmed <strong>${escapeHtml(formatDateDisplay(release.shoot_date))}</strong></span>`);
    }
    if (release.shoot_location) metaRows.push(`<span>Location <strong>${escapeHtml(release.shoot_location)}</strong></span>`);
    if (runtimeStr) metaRows.push(`<span>Runtime <strong>${escapeHtml(runtimeStr)}</strong></span>`);
    if (release.photo_count > 0) metaRows.push(`<span>Stills <strong>${Number(release.photo_count).toLocaleString()}</strong></span>`);

    const chapters = Array.isArray(release.chapters) ? release.chapters : [];
    const chaptersHtml = chapters.length > 0 ? `
      <section class="cl-section-block" aria-label="Video chapters">
        <div class="cl-section-head">
          <h2 class="cl-section-title">Studio Chapters (${chapters.length})</h2>
        </div>
        <div class="cl-chapters-list">
          ${chapters.map((ch, idx) => {
            const chapterTitle = ch.title || `Clip ${ch.index || idx + 1}`;
            const thumbSrc = sanitizeStudioUrl(ch.thumb_url) || sanitizeStudioUrl(ch.fallback_thumb_url) || coverUrl;
            const fallbackCover = sanitizeStudioUrl(ch.fallback_thumb_url) || coverUrl;
            return `
              <div class="cl-chapter-row">
                <div class="cl-chapter-thumb-wrap is-loading">
                  <img
                    src="${escapeHtml(thumbSrc)}"
                    alt="${escapeHtml(chapterTitle)}"
                    class="cl-chapter-thumb cl-is-missing"
                    data-chapter-idx="${idx}"
                    data-fallback-step="0"
                    data-fallback-cover="${escapeHtml(fallbackCover)}"
                    data-thumb-source="${sanitizeStudioUrl(ch.thumb_url) ? 'clip' : 'cover'}"
                    loading="lazy"
                    decoding="async"
                    referrerpolicy="no-referrer"
                  >
                </div>
                <div class="cl-chapter-label">${escapeHtml(chapterTitle)}</div>
                <div class="cl-chapter-desc">${escapeHtml(ch.description || 'Official studio release chapter.')}</div>
                <div class="cl-chapter-dur">${escapeHtml(formatDurationSec(ch.length) || '—')}</div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    ` : '';

    const kickerParts = [];
    if (release.set_number) kickerParts.push(`Studio Collection #${release.set_number}`);
    kickerParts.push('Catalog Preview');

    container.innerHTML = `
      <div class="cl-catalog-page">
        ${buildBreadcrumbHtml(ctx)}
        ${buildContextBandHtml(ctx, navState)}

        <div class="cl-catalog-hero">
          <div class="cl-catalog-cover-stage" id="clCatalogCoverStage" role="button" tabindex="0" title="Open cover in fullscreen Lightbox">
            <img
              src="${escapeHtml(coverUrl)}"
              alt="${escapeHtml(release.title)}"
              class="cl-catalog-cover-img cl-is-missing"
              referrerpolicy="no-referrer"
            >
            <div class="cl-catalog-cover-scrim">
              <span>${escapeHtml(release.title)}</span>
              <span>${escapeHtml(runtimeStr || (release.photo_count ? `${release.photo_count} stills` : 'Studio Cover'))}</span>
            </div>
          </div>

          <div class="cl-catalog-details">
            <div>
              <div class="cl-catalog-kicker">${escapeHtml(kickerParts.join(' · '))}</div>
              <h1 class="cl-catalog-title">${escapeHtml(release.title)}</h1>
              <div class="cl-catalog-meta-list">${metaRows.join('')}</div>
              <p class="cl-catalog-synopsis">${escapeHtml(release.description || 'Official studio archive release. Mount the corresponding media folder to stream local 4K video clips and browse full-resolution stills.')}</p>
            </div>

            <div class="cl-catalog-archive-footer">
              <span class="cl-catalog-archive-note">Catalog preview · Not mounted locally</span>
              <button type="button" class="btn-primary btn-sm" onclick="if(window.openSettingsModal) window.openSettingsModal('storage');">
                Mount Media Folder
              </button>
            </div>
          </div>
        </div>

        ${chaptersHtml}

        <section class="cl-section-block" id="clSamplesSection" style="display:none;" aria-label="Studio sample stills">
          <div class="cl-section-head">
            <h2 class="cl-section-title">Studio Sample Stills</h2>
          </div>
          <div class="cl-samples-grid" id="clSamplesGrid"></div>
        </section>

        ${buildMoreByPerformerHtml(ctx)}
      </div>
    `;

    wireNavColInteractions(container, ctx, navState);
    applyActiveNavHotkeys(navState);

    const samplePoolRef = { list: [] };
    wireChapterThumbnailFallbacks(container, coverUrl, samplePoolRef);

    // Wire cover click -> Lightbox
    const coverStage = container.querySelector('#clCatalogCoverStage');
    const openCoverLightbox = () => {
      if (global.lightbox && typeof global.lightbox.open === 'function') {
        const items = [{ relative_path: coverUrl, thumb_path: coverUrl, url: coverUrl, is_missing: true }];
        if (release.portrait_image) {
          items.push({ relative_path: release.portrait_image, thumb_path: release.portrait_image, url: release.portrait_image, is_missing: true });
        }
        global.lightbox.open(items, 0, release.title, { isMonochrome: true });
      }
    };
    if (coverStage) {
      coverStage.addEventListener('click', openCoverLightbox);
      coverStage.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          openCoverLightbox();
        }
      });
    }

    // Lazily load studio sample stills if endpoint exists
    if (release.samples_endpoint && typeof global.fetch === 'function') {
      global.fetch(release.samples_endpoint)
        .then((r) => (r && r.ok ? r.json() : null))
        .then((sampleData) => {
          const list = Array.isArray(sampleData?.samples)
            ? sampleData.samples
            : Array.isArray(sampleData)
              ? sampleData
              : [];
          const safeSamples = list
            .map((s) => sanitizeStudioUrl(typeof s === 'string' ? s : (s?.url || s?.thumb)))
            .filter(Boolean)
            .slice(0, 12);
          if (!safeSamples.length) return;
          samplePoolRef.list = safeSamples;

          // Upgrade any chapter thumbnail that fell back to cover before samples arrived
          container.querySelectorAll('.cl-chapter-thumb[data-thumb-source="cover"]').forEach((img) => {
            const chIdx = Number.parseInt(img.getAttribute('data-chapter-idx') || '0', 10) || 0;
            const sampleUrl = safeSamples[chIdx % safeSamples.length];
            if (sampleUrl && img.getAttribute('src') !== sampleUrl) {
              img.setAttribute('data-thumb-source', 'sample');
              img.setAttribute('data-fallback-step', '1');
              img.src = sampleUrl;
            }
          });

          const sec = container.querySelector('#clSamplesSection');
          const grid = container.querySelector('#clSamplesGrid');
          if (!sec || !grid) return;

          sec.style.display = '';
          grid.innerHTML = safeSamples.map((u, idx) => `
            <button type="button" class="cl-sample-tile" data-sample-idx="${idx}" title="View studio sample ${idx + 1} in Lightbox">
              <img src="${escapeHtml(u)}" alt="${escapeHtml(release.title)} sample ${idx + 1}" class="cl-sample-img cl-is-missing" loading="lazy" referrerpolicy="no-referrer">
            </button>
          `).join('');

          grid.addEventListener('click', (ev) => {
            const tile = ev.target.closest('[data-sample-idx]');
            if (!tile || !global.lightbox || typeof global.lightbox.open !== 'function') return;
            const startIdx = Number.parseInt(tile.getAttribute('data-sample-idx'), 10) || 0;
            const lbItems = safeSamples.map((u) => ({ relative_path: u, thumb_path: u, url: u, is_missing: true }));
            global.lightbox.open(lbItems, startIdx, `${release.title} — Studio Samples`, { isMonochrome: true });
          });
        })
        .catch(() => {});
    }

    wireSwipeNavigation(container, navState);
    return true;
  }

  const api = {
    version: '1.1.0',
    getCanonicalSetUrl,
    getCanonicalModelUrl,
    recordOrigin,
    getOrigin,
    clearOrigin,
    recordBrowseContext,
    getBrowseContext,
    appendBrowseContextItems,
    clearBrowseContext,
    resolveNavModes,
    getActiveNavState: () => activeNavState,
    fetchCollectionContext,
    mountOnOwnedSet,
    renderCatalogCollectionPage,
    clearDiscographyHotkeys
  };

  global.CollectionLinking = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
