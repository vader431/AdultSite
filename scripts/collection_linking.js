/**
 * StudioSites Shared Performer <-> Collection Linking Controller (All 9 Vaults)
 * Features:
 *  - Unified canonical URL helpers (zero javascript: dead links)
 *  - Session-scoped origin breadcrumbs & smart Back links
 *  - Performer Spotlight Card(s) + chronological Prev/Next discography switcher
 *  - Alt+Left / Alt+Right keyboard discography navigation
 *  - Full studio-preview Collection Detail Page for catalog / unmounted releases
 *  - Connected "More by Performer" strip
 */
(function (global) {
  'use strict';

  const ORIGIN_STORAGE_KEY = 'vault_nav_origin_v1';
  const contextCache = new Map();
  let activeDiscographyHotkeys = null;
  let keyboardAttached = false;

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

  function bindDiscographyHotkeys(prevUrl, nextUrl) {
    activeDiscographyHotkeys = (prevUrl || nextUrl) ? { prevUrl, nextUrl } : null;
    if (keyboardAttached || !global.document) return;
    keyboardAttached = true;

    global.document.addEventListener('keydown', (ev) => {
      if (!activeDiscographyHotkeys || !ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      const tag = (ev.target && ev.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || ev.target?.isContentEditable) return;

      if (ev.key === 'ArrowLeft' && activeDiscographyHotkeys.prevUrl) {
        ev.preventDefault();
        navigateToUrl(activeDiscographyHotkeys.prevUrl);
      } else if (ev.key === 'ArrowRight' && activeDiscographyHotkeys.nextUrl) {
        ev.preventDefault();
        navigateToUrl(activeDiscographyHotkeys.nextUrl);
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

  function buildBreadcrumbHtml(ctx) {
    const release = ctx.release || {};
    const primary = (ctx.performers && ctx.performers[0]) || null;
    const origin = getOrigin();
    const performersUrl = getPerformersIndexUrl();
    const collectionsUrl = getCollectionsIndexUrl();

    const crumbs = [];
    if (primary) {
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

  function buildContextBandHtml(ctx) {
    const performers = Array.isArray(ctx.performers) ? ctx.performers : [];
    const disc = ctx.discography || {};
    const primary = performers[0] || null;
    const hasDiscog = Boolean(primary && disc.total > 1);

    if (performers.length === 0 && !hasDiscog) return '';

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

    let discogHtml = '';
    if (hasDiscog) {
      const prevUrl = disc.prev ? getCanonicalSetUrl(disc.prev) : null;
      const nextUrl = disc.next ? getCanonicalSetUrl(disc.next) : null;
      const posText = disc.index && disc.total ? `${disc.index} of ${disc.total}` : `${disc.total} releases`;

      const prevBtn = disc.prev
        ? `
          <a href="${escapeHtml(prevUrl)}" class="cl-discog-btn is-prev" title="Older release by ${escapeHtml(primary.name)} (Alt+Left)">
            ${disc.prev.cover_image ? `<img src="${escapeHtml(disc.prev.cover_image)}" alt="" class="cl-discog-thumb${(disc.prev.is_missing || ctx.isCatalogOnly) ? ' cl-is-missing' : ''}" loading="lazy" referrerpolicy="no-referrer">` : ''}
            <div class="cl-discog-text">
              <div class="cl-discog-dir">← Older</div>
              <div class="cl-discog-title">${escapeHtml(disc.prev.title)}</div>
            </div>
          </a>
        `
        : `
          <div class="cl-discog-btn is-prev is-disabled" aria-disabled="true">
            <div class="cl-discog-text">
              <div class="cl-discog-dir">← Debut</div>
              <div class="cl-discog-title">First studio shoot</div>
            </div>
          </div>
        `;

      const nextBtn = disc.next
        ? `
          <a href="${escapeHtml(nextUrl)}" class="cl-discog-btn is-next" title="Newer release by ${escapeHtml(primary.name)} (Alt+Right)">
            ${disc.next.cover_image ? `<img src="${escapeHtml(disc.next.cover_image)}" alt="" class="cl-discog-thumb${(disc.next.is_missing || ctx.isCatalogOnly) ? ' cl-is-missing' : ''}" loading="lazy" referrerpolicy="no-referrer">` : ''}
            <div class="cl-discog-text">
              <div class="cl-discog-dir">Newer →</div>
              <div class="cl-discog-title">${escapeHtml(disc.next.title)}</div>
            </div>
          </a>
        `
        : `
          <div class="cl-discog-btn is-next is-disabled" aria-disabled="true">
            <div class="cl-discog-text">
              <div class="cl-discog-dir">Latest →</div>
              <div class="cl-discog-title">Most recent release</div>
            </div>
          </div>
        `;

      discogHtml = `
        <div class="cl-discography-col">
          <div class="cl-discog-head">
            <span>${escapeHtml(primary.name)} Discography</span>
            <span>${escapeHtml(posText)}</span>
          </div>
          <div class="cl-discog-grid">
            ${prevBtn}
            ${nextBtn}
          </div>
        </div>
      `;
    }

    return `
      <div class="cl-context-band ${hasDiscog && performers.length ? '' : 'cl-single-col'}">
        ${performers.length ? `<div class="cl-performers-list">${performersHtml}</div>` : ''}
        ${discogHtml}
      </div>
    `;
  }

  function buildMoreByPerformerHtml(ctx) {
    const primary = (ctx.performers && ctx.performers[0]) || null;
    const more = Array.isArray(ctx.moreByPerformer) ? ctx.moreByPerformer : [];
    if (!primary || more.length === 0) return '';

    const profileUrl = getCanonicalModelUrl(primary);
    const totalCount = ctx.discography?.total || primary.releaseCount || more.length;

    const cardsHtml = more.map((item) => {
      const href = getCanonicalSetUrl(item);
      const cover = sanitizeStudioUrl(item.cover_image) || '/assets/demo/covers/default.webp';
      const metaParts = [];
      if (item.release_date) metaParts.push(String(item.release_date).slice(0, 4));
      if (item.video_duration > 0) metaParts.push(formatDurationSec(item.video_duration));
      if (item.is_missing) metaParts.push('Catalog');
      else metaParts.push('In Vault');

      const isMissingItem = Boolean(item.is_missing || ctx.isCatalogOnly);
      return `
        <a href="${escapeHtml(href)}" class="cl-more-card${isMissingItem ? ' is-missing' : ''}">
          <div class="cl-more-thumb-wrap">
            <img
              src="${escapeHtml(cover)}"
              alt="${escapeHtml(item.title)}"
              class="cl-more-thumb${isMissingItem ? ' cl-is-missing' : ''}"
              loading="lazy"
              referrerpolicy="no-referrer"
            >
          </div>
          <div class="cl-more-body">
            <div class="cl-more-title">${escapeHtml(item.title)}</div>
            <div class="cl-more-meta">${escapeHtml(metaParts.join(' · '))}</div>
          </div>
        </a>
      `;
    }).join('');

    return `
      <section class="cl-section-block" aria-label="More by ${escapeHtml(primary.name)}">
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

  /**
   * Mounts Breadcrumb Bar, Performer Spotlight + Prev/Next Discography, and More by Performer
   * onto an already-rendered locally mounted Set Detail page.
   */
  async function mountOnOwnedSet(container, set) {
    if (!container || !set) return;
    const identifier = set.slug || set.set_number || set.id;
    const ctx = await fetchCollectionContext(identifier);
    if (!ctx) return;

    const bcMount = container.querySelector('#collectionBreadcrumbMount');
    if (bcMount) bcMount.innerHTML = buildBreadcrumbHtml(ctx);

    const ctxMount = container.querySelector('#collectionContextMount');
    if (ctxMount) ctxMount.innerHTML = buildContextBandHtml(ctx);

    const moreMount = container.querySelector('#collectionMoreByMount');
    if (moreMount) moreMount.innerHTML = buildMoreByPerformerHtml(ctx);

    const prevUrl = ctx.discography?.prev ? getCanonicalSetUrl(ctx.discography.prev) : null;
    const nextUrl = ctx.discography?.next ? getCanonicalSetUrl(ctx.discography.next) : null;
    bindDiscographyHotkeys(prevUrl, nextUrl);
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
          ${chapters.map((ch) => `
            <div class="cl-chapter-row">
              <div class="cl-chapter-label">${escapeHtml(ch.title || `Clip ${ch.index}`)}</div>
              <div class="cl-chapter-desc">${escapeHtml(ch.description || 'Official studio release chapter.')}</div>
              <div class="cl-chapter-dur">${escapeHtml(formatDurationSec(ch.length) || '—')}</div>
            </div>
          `).join('')}
        </div>
      </section>
    ` : '';

    const kickerParts = [];
    if (release.set_number) kickerParts.push(`Studio Collection #${release.set_number}`);
    kickerParts.push('Catalog Preview');

    container.innerHTML = `
      <div class="cl-catalog-page">
        ${buildBreadcrumbHtml(ctx)}
        ${buildContextBandHtml(ctx)}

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

    const prevUrl = ctx.discography?.prev ? getCanonicalSetUrl(ctx.discography.prev) : null;
    const nextUrl = ctx.discography?.next ? getCanonicalSetUrl(ctx.discography.next) : null;
    bindDiscographyHotkeys(prevUrl, nextUrl);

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

    return true;
  }

  const api = {
    version: '1.0.0',
    getCanonicalSetUrl,
    getCanonicalModelUrl,
    recordOrigin,
    getOrigin,
    clearOrigin,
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
