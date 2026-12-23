/**
 * Studio Archive Main Application Controller
 */

// State
const state = {
  currentRoute: '',
  gridSize: 'size-md',
  searchQuery: '',
  stats: null,
  favorites: JSON.parse(localStorage.getItem('vault_favorites') || '[]'),
  favoriteModels: JSON.parse(localStorage.getItem('vault_favorite_models') || '[]'),
  modelSearchQuery: '',
  modelSortBy: 'sets',
  modelFilterLetter: 'all',
  modelFilterType: 'all',
  modelFilterCountry: 'all',
  modelFilterAge: 'all',
  currentModelTab: 'all',
  currentModelSetSearch: '',
  currentModelSetSort: 'newest',
  currentModelSetYear: 'all',
  modelTimelineSort: 'chronological',
  setFilterYear: 'all',
  setFilterCountry: 'all',
  setSortBy: 'newest',
  setSearchQuery: '',
  nationalitiesSelectedCountry: 'all',
  nationalitiesActiveTab: 'models',
  ageCollectionSelectedAge: 'all',
  ageCollectionActiveTab: 'models',
  favActiveTab: 'releases', // 'releases' | 'performers'
  dateFormat: localStorage.getItem('vault_date_format') || 'MMM D, YYYY',
  theme: localStorage.getItem('vault_theme') || 'theme-nexora',
  showMissingSets: localStorage.getItem('vault_show_missing_sets') === 'true',
  catalogScope: localStorage.getItem('vault_catalog_scope') || (localStorage.getItem('vault_show_missing_sets') === 'true' ? 'missing' : 'vault'), // 'vault' | 'missing' | 'unified'
  heroBannerStyle: localStorage.getItem('vault_hero_banner_style') || 'showcase', // 'showcase' | 'classic'
  vipBackdropStyle: localStorage.getItem('vault_vip_backdrop_style') || 'mosaic', // 'mosaic' | 'fit' | 'focal' | 'classic'
  staggerAnimations: localStorage.getItem('vault_stagger_animations') !== 'false',
  gridDensity: localStorage.getItem('vault_grid_density') || 'comfortable', // 'comfortable' | 'compact' | 'dense'
  gridDensityScope: localStorage.getItem('vault_grid_density_scope') || 'all', // 'all' | 'page'
  gridDensityPages: (function() { try { const p = JSON.parse(localStorage.getItem('vault_grid_density_pages')); return (p && typeof p === 'object') ? p : {}; } catch(e) { return {}; } })(),
  scrubberMode: localStorage.getItem('vault_scrubber_mode') || 'both', // 'both' | 'photos' | 'videos' | 'disabled'
  scrubberSteps: parseInt(localStorage.getItem('vault_scrubber_steps'), 10) || 10,
  clipLabelFormat: localStorage.getItem('vault_clip_label_format') || 'scene_clip' // 'scene_clip' | 'scene_part' | 'clip_num' | 'clip_pad' | 'part_num' | 'part_pad' | 'chapter_num' | 'decimal'
};

function formatClipLabel(sceneNum = 1, clipNum = 1, totalClips = 1, formatKey = null) {
  const format = formatKey || state?.clipLabelFormat || localStorage.getItem('vault_clip_label_format') || 'scene_clip';
  const s = Number(sceneNum) || 1;
  const c = Number(clipNum) || 1;
  const padC = String(c).padStart(2, '0');

  if (totalClips <= 1) {
    if (format === 'clip_pad') return `Clip #01`;
    if (format === 'clip_num') return `Clip 1`;
    if (format === 'part_pad') return `Part #01`;
    if (format === 'part_num') return `Part 1`;
    if (format === 'chapter_num') return `Chapter 1`;
    return `Scene ${s}`;
  }

  switch (format) {
    case 'scene_part':
      return `Scene ${s} • Part ${c}`;
    case 'clip_num':
      return `Clip ${c}`;
    case 'clip_pad':
      return `Clip #${padC}`;
    case 'part_num':
      return `Part ${c}`;
    case 'part_pad':
      return `Part #${padC}`;
    case 'chapter_num':
      return `Chapter ${c}`;
    case 'decimal':
      return `Scene ${s}.${c}`;
    case 'scene_clip':
    default:
      return `Scene ${s} Clip ${c}`;
  }
}
window.formatClipLabel = formatClipLabel;

// Utilities
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
window.escapeHtml = escapeHtml;

function showToast(message, duration = 3000) {
  const toast = document.getElementById('toastNotification');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

// InTheCrack Missing Sets & Gap Analysis Global Handlers
window.toggleMissingSetsEnabled = function(customVal) {
  if (typeof customVal === 'boolean') {
    state.showMissingSets = customVal;
  } else {
    state.showMissingSets = !state.showMissingSets;
  }
  localStorage.setItem('vault_show_missing_sets', state.showMissingSets ? 'true' : 'false');
  
  const chk = document.getElementById('missingSetsToggleCheckbox');
  if (chk) chk.checked = state.showMissingSets;

  showToast(state.showMissingSets ? 'InTheCrack Missing Sets: Enabled (Grayscale)' : 'InTheCrack Missing Sets: Disabled (Vault Only)');

  if (!state.showMissingSets) {
    state.catalogScope = 'vault';
  } else {
    if (state.catalogScope === 'vault') {
      state.catalogScope = 'missing';
    }
  }

  handleRoute();
};

window.switchCatalogScope = function(scope) {
  const valid = ['vault', 'missing', 'unified'];
  state.catalogScope = valid.includes(scope) ? scope : 'vault';
  localStorage.setItem('vault_catalog_scope', state.catalogScope);

  if (state.catalogScope === 'missing' || state.catalogScope === 'unified') {
    state.showMissingSets = true;
    localStorage.setItem('vault_show_missing_sets', 'true');
  } else {
    state.showMissingSets = false;
    localStorage.setItem('vault_show_missing_sets', 'false');
  }

  const chk = document.getElementById('missingSetsToggleCheckbox');
  if (chk) chk.checked = Boolean(state.showMissingSets);

  const labels = {
    vault: '🏛️ Scope Filter: Showing Available Sets Only (In Vault)',
    missing: '⚠️ Scope Filter: Showing Missing Sets Only (Gaps to Acquire)',
    unified: '🌐 Scope Filter: Showing All Catalog Releases (Unified Vault + Missing)'
  };
  showToast(labels[state.catalogScope] || `Catalog Scope: ${state.catalogScope}`);
  handleRoute();
};

// Staggered Card Fade-In Animation Controller (.media-grid & .models-grid-luxe)
window.syncStaggerAnimUI = function() {
  const enabled = Boolean(state.staggerAnimations);
  if (document.body) {
    document.body.classList.toggle('stagger-anim-enabled', enabled);
    document.body.classList.toggle('stagger-anim-disabled', !enabled);
  }

  const headerBtn = document.getElementById('staggerAnimToggleBtn');
  const headerIcon = document.getElementById('staggerAnimToggleIcon');
  const headerText = document.getElementById('staggerAnimToggleText');
  if (headerBtn) headerBtn.classList.toggle('active', enabled);
  if (headerIcon) headerIcon.textContent = enabled ? '✨' : '▫';
  if (headerText) headerText.textContent = enabled ? 'Motion: ON' : 'Motion: OFF';

  const settingsChk = document.getElementById('staggerAnimToggleCheckbox');
  if (settingsChk) settingsChk.checked = enabled;

  document.querySelectorAll('.stagger-toolbar-toggle').forEach(btn => {
    btn.classList.toggle('active', enabled);
    const valEl = btn.querySelector('.stagger-status-val');
    if (valEl) {
      valEl.textContent = enabled ? 'ON' : 'OFF';
      valEl.style.color = enabled ? 'var(--accent-gold)' : 'var(--text-muted)';
    }
  });
};

const PLACEHOLDER_THUMB_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 10'%3E%3Crect width='16' height='10' fill='%23111827'/%3E%3C/svg%3E";

window.initLazyImages = function(root = document) {
  const container = root || document;
  if (!container || typeof container.querySelectorAll !== 'function') return;

  const lazyImgs = container.querySelectorAll('img.lazy-thumb:not([data-lazy-observed])');
  if (!lazyImgs.length) return;

  const WRAPPER_SELECTOR = '.card-media, .itc-clip-card-thumb-wrap, .photo-thumb-card, .itc-preview-still-card, .model-card-banner-wrap, .model-card-avatar-wrap, .model-filmstrip-thumb, .itc-chapter-cs-thumb-wrap, .timeline-card-thumb-wrap';

  const loadImg = (img) => {
    const realSrc = img.getAttribute('data-src');
    if (!realSrc) {
      img.classList.add('loaded');
      const wrap = img.closest(WRAPPER_SELECTOR);
      if (wrap) wrap.classList.remove('lazy-loading');
      return;
    }
    img.removeAttribute('data-src');

    const temp = new Image();
    temp.onload = () => {
      img.src = realSrc;
      img.classList.add('loaded');
      const wrap = img.closest(WRAPPER_SELECTOR);
      if (wrap) wrap.classList.remove('lazy-loading');
    };
    temp.onerror = () => {
      img.src = realSrc;
      img.classList.add('loaded');
      const wrap = img.closest(WRAPPER_SELECTOR);
      if (wrap) wrap.classList.remove('lazy-loading');
    };
    temp.src = realSrc;
  };

  if ('IntersectionObserver' in window) {
    if (!window._thumbLazyObserver) {
      window._thumbLazyObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            const img = entry.target;
            observer.unobserve(img);
            loadImg(img);
          }
        });
      }, {
        rootMargin: '350px 0px 350px 0px',
        threshold: 0.01
      });
    }

    lazyImgs.forEach(img => {
      img.setAttribute('data-lazy-observed', '1');
      window._thumbLazyObserver.observe(img);
    });
  } else {
    lazyImgs.forEach(img => loadImg(img));
  }
};

const DENSITY_PAGES = [
  { key: 'home', label: 'Home Page', icon: '🏠' },
  { key: 'sets', label: 'All Releases (Sets)', icon: '📦' },
  { key: 'photos', label: 'Photos Only', icon: '📸' },
  { key: 'videos', label: '4K Videos Only', icon: '🎬' },
  { key: 'models', label: 'Models Directory', icon: '👑' },
  { key: 'model_detail', label: 'Model Profile / Portfolio', icon: '👤' },
  { key: 'favorites', label: 'Favorites', icon: '★' },
  { key: 'featured', label: 'Featured', icon: '✨' },
  { key: 'lesbian', label: 'Lesbian Collection', icon: '👭' },
  { key: 'age', label: 'Age Collection', icon: '🎂' },
  { key: 'nationalities', label: 'Nationalities', icon: '🌍' },
  { key: 'destinations', label: 'Destinations', icon: '🌴' },
  { key: 'map', label: 'World Map Releases', icon: '🗺️' }
];

window.getCurrentDensityPageKey = function() {
  const hash = window.location.hash || '#/';
  const [routePart, queryPart] = hash.slice(1).split('?');
  const path = (routePart || '/').toLowerCase().replace(/^\/+/, '');
  const params = new URLSearchParams(queryPart || '');

  if (!path || path === '') return 'home';
  if (path === 'featured') return 'featured';
  if (path === 'favorites') return 'favorites';
  if (path === 'models') return 'models';
  if (path.startsWith('models/')) return 'model_detail';
  if (path === 'sets') {
    const type = (params.get('type') || '').toLowerCase();
    if (type === 'photo') return 'photos';
    if (type === 'video') return 'videos';
    return 'sets';
  }
  if (path === 'lesbian') return 'lesbian';
  if (path === 'age') return 'age';
  if (path === 'nationalities') return 'nationalities';
  if (path === 'destinations' || path === 'regions') return 'destinations';
  if (path === 'map') return 'map';
  if (path === 'collections' || path === 'collection') return 'sets';
  return path;
};

window.getDensityPageLabel = function(pageKey) {
  const found = DENSITY_PAGES.find(p => p.key === pageKey);
  if (found) return found.label;
  return pageKey ? (pageKey.charAt(0).toUpperCase() + pageKey.slice(1)) : 'Page';
};

window.getEffectiveGridDensity = function(pageKey = window.getCurrentDensityPageKey()) {
  const pages = state.gridDensityPages || {};
  if (pages[pageKey] && ['comfortable', 'compact', 'dense'].includes(pages[pageKey])) {
    return pages[pageKey];
  }
  return state.gridDensity || 'comfortable';
};

window.hasPageDensityOverride = function(pageKey = window.getCurrentDensityPageKey()) {
  const pages = state.gridDensityPages || {};
  return Boolean(pages[pageKey] && ['comfortable', 'compact', 'dense'].includes(pages[pageKey]));
};

window.setGridDensity = function(density, scope = 'all', targetPageKey = null) {
  const validDensities = ['comfortable', 'compact', 'dense'];
  const newDensity = validDensities.includes(density) ? density : 'comfortable';
  const labelMap = { comfortable: 'Comfortable (3-4 cols)', compact: 'Compact (4-5 cols)', dense: 'Dense (6-8 cols)' };

  if (scope === 'page') {
    const pageKey = targetPageKey || window.getCurrentDensityPageKey();
    if (!state.gridDensityPages) state.gridDensityPages = {};
    state.gridDensityPages[pageKey] = newDensity;
    localStorage.setItem('vault_grid_density_pages', JSON.stringify(state.gridDensityPages));
    showToast(`Density (${window.getDensityPageLabel(pageKey)}): ${labelMap[newDensity] || newDensity} [Page Override]`);
  } else {
    state.gridDensity = newDensity;
    localStorage.setItem('vault_grid_density', newDensity);
    showToast(`Site-Wide Default Density: ${labelMap[newDensity] || newDensity}`);
  }

  window.syncGridDensityUI();
};

window.resetPageDensity = function(pageKey = window.getCurrentDensityPageKey()) {
  if (state.gridDensityPages && state.gridDensityPages[pageKey]) {
    delete state.gridDensityPages[pageKey];
    localStorage.setItem('vault_grid_density_pages', JSON.stringify(state.gridDensityPages));
  }
  window.syncGridDensityUI();
  const labelMap = { comfortable: 'Comfortable', compact: 'Compact', dense: 'Dense' };
  showToast(`${window.getDensityPageLabel(pageKey)} reset to Site Default (${labelMap[state.gridDensity] || state.gridDensity})`);
};

window.resetAllPageDensities = function() {
  state.gridDensityPages = {};
  localStorage.removeItem('vault_grid_density_pages');
  window.syncGridDensityUI();
  const labelMap = { comfortable: 'Comfortable', compact: 'Compact', dense: 'Dense' };
  showToast(`All pages reset to Site Default (${labelMap[state.gridDensity] || state.gridDensity})`);
};

window.handlePerPageDensitySelectChange = function(pageKey, val) {
  if (val === 'default') {
    window.resetPageDensity(pageKey);
  } else {
    window.setGridDensity(val, 'page', pageKey);
  }
};

window.syncGridDensityUI = function() {
  const currentPageKey = window.getCurrentDensityPageKey();
  const effectiveDensity = window.getEffectiveGridDensity(currentPageKey);

  // Apply effective density to body for the active route/page
  document.body.dataset.gridDensity = effectiveDensity;

  // Sync settings modal site-wide default cards
  ['comfortable', 'compact', 'dense'].forEach(d => {
    const card = document.getElementById(`densityOpt${d.charAt(0).toUpperCase() + d.slice(1)}`);
    if (card) {
      card.classList.toggle('active', d === state.gridDensity);
    }
  });

  // Sync settings modal per-page overrides list
  const listEl = document.getElementById('perPageDensityList');
  if (listEl) {
    const pages = state.gridDensityPages || {};
    const overrideKeys = Object.keys(pages).filter(k => ['comfortable', 'compact', 'dense'].includes(pages[k]));
    const badgeEl = document.getElementById('perPageOverrideCountBadge');
    if (badgeEl) {
      badgeEl.textContent = `${overrideKeys.length} Custom ${overrideKeys.length === 1 ? 'Override' : 'Overrides'}`;
      badgeEl.style.display = overrideKeys.length > 0 ? 'inline-block' : 'none';
    }

    listEl.innerHTML = DENSITY_PAGES.map(p => {
      const pageVal = pages[p.key] || 'default';
      const isCustom = pageVal !== 'default';
      return `
        <div class="per-page-density-row" style="display:flex; align-items:center; justify-content:space-between; padding:8px 12px; background:rgba(255,255,255,0.02); border:1px solid ${isCustom ? 'rgba(0,229,255,0.3)' : 'rgba(255,255,255,0.05)'}; border-radius:6px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-size:1.05rem;">${p.icon}</span>
            <span style="font-weight:600; font-size:0.83rem; color:var(--text-main);">${p.label}</span>
            ${isCustom ? `<span class="badge" style="font-size:0.65rem; padding:2px 6px; border-radius:4px; background:rgba(0,229,255,0.15); color:var(--accent-cyan); border:1px solid rgba(0,229,255,0.3); font-weight:700;">PAGE OVERRIDE</span>` : ''}
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <select class="per-page-density-select" onchange="handlePerPageDensitySelectChange('${p.key}', this.value)" style="background:var(--bg-surface, #1e1e24); color:var(--text-main, #fff); border:1px solid var(--border-light); border-radius:6px; padding:4px 8px; font-size:0.78rem;">
              <option value="default" ${pageVal === 'default' ? 'selected' : ''}>🌐 Use Site Default (${state.gridDensity})</option>
              <option value="comfortable" ${pageVal === 'comfortable' ? 'selected' : ''}>⊞ Comfortable (3-4 cols)</option>
              <option value="compact" ${pageVal === 'compact' ? 'selected' : ''}>⊟ Compact (4-5 cols)</option>
              <option value="dense" ${pageVal === 'dense' ? 'selected' : ''}>▦ Dense (6-8 cols)</option>
            </select>
            ${isCustom ? `
              <button type="button" onclick="resetPageDensity('${p.key}')" title="Reset to site default" style="background:none; border:none; color:var(--text-muted); cursor:pointer; font-size:0.9rem; padding:2px 4px;">&times;</button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  }
};

window.applyGridStaggerAnimations = function(root = document, forceReplay = false) {
  const container = root || document;
  if (!container || typeof container.querySelectorAll !== 'function') return;

  if (typeof window.initLazyImages === 'function') {
    window.initLazyImages(container);
  }

  const grids = container.querySelectorAll('.media-grid, .models-grid-luxe, .sets-grid');
  grids.forEach(grid => {
    const children = Array.from(grid.children);
    if (forceReplay) {
      children.forEach(card => {
        card.classList.remove('stagger-card-enter');
        delete card.dataset.staggerReady;
      });
      void grid.offsetWidth;
    }

    let batchIdx = 0;
    children.forEach(card => {
      if (!card.dataset.staggerReady) {
        card.dataset.staggerReady = '1';
        const cappedIdx = Math.min(batchIdx, 20);
        card.style.setProperty('--stagger-idx', String(cappedIdx));
        if (state.staggerAnimations) {
          card.classList.add('stagger-card-enter');
        } else {
          card.classList.remove('stagger-card-enter');
        }
        batchIdx++;
      }
    });
  });
};

window.toggleStaggerAnimations = function(customVal) {
  if (typeof customVal === 'boolean') {
    state.staggerAnimations = customVal;
  } else {
    state.staggerAnimations = !state.staggerAnimations;
  }
  localStorage.setItem('vault_stagger_animations', state.staggerAnimations ? 'true' : 'false');
  window.syncStaggerAnimUI();

  if (state.staggerAnimations) {
    window.applyGridStaggerAnimations(document, true);
    showToast('✨ Staggered Card Fade-In Animation: Enabled');
  } else {
    document.querySelectorAll('.stagger-card-enter').forEach(el => el.classList.remove('stagger-card-enter'));
    showToast('Staggered Card Fade-In Animation: Disabled');
  }
};

// Hero Banner & VIP Performer Backdrop Layout Configuration Handlers
window.syncBannerPrefsUI = function() {
  const heroSel = document.getElementById('heroBannerStyleSelect');
  const vipSel = document.getElementById('vipBackdropStyleSelect');
  const masterChk = document.getElementById('zeroCropBannersToggleCheckbox');

  if (heroSel) heroSel.value = state.heroBannerStyle || 'showcase';
  if (vipSel) vipSel.value = state.vipBackdropStyle || 'mosaic';
  if (masterChk) {
    masterChk.checked = !(state.heroBannerStyle === 'classic' && state.vipBackdropStyle === 'classic');
  }
};

window.setHeroBannerStyle = function(style) {
  state.heroBannerStyle = style === 'classic' ? 'classic' : 'showcase';
  localStorage.setItem('vault_hero_banner_style', state.heroBannerStyle);
  window.syncBannerPrefsUI();
  showToast(state.heroBannerStyle === 'classic' ? 'Home Hero: Classic Full-Bleed Cover' : 'Home Hero: Uncropped Dual-Layer Showcase');
  if (state.currentRoute === '/' || state.currentRoute === '') {
    handleRoute();
  }
};

window.toggleHeroBannerStyle = function() {
  const next = state.heroBannerStyle === 'classic' ? 'showcase' : 'classic';
  window.setHeroBannerStyle(next);
};

window.setVipBackdropStyle = function(style) {
  const valid = ['mosaic', 'fit', 'focal', 'classic'];
  state.vipBackdropStyle = valid.includes(style) ? style : 'mosaic';
  localStorage.setItem('vault_vip_backdrop_style', state.vipBackdropStyle);
  window.syncBannerPrefsUI();
  const labels = {
    mosaic: 'Performer Backdrop: Panoramic Multi-Set Mosaic',
    fit: 'Performer Backdrop: Uncropped Right Stage',
    focal: 'Performer Backdrop: Adjustable Y-Axis Focal Point',
    classic: 'Performer Backdrop: Classic Full-Bleed Cover'
  };
  showToast(labels[state.vipBackdropStyle] || 'Backdrop style updated');
  if (state.currentRoute && state.currentRoute.startsWith('/models/')) {
    handleRoute();
  }
};

window.updateModelBannerFocalY = function(modelId, val) {
  const clamped = Math.max(0, Math.min(100, Number(val) || 22));
  localStorage.setItem(`vault_vip_focal_y_${modelId}`, String(clamped));
  const img = document.getElementById('vipFocalBannerImg');
  const lbl = document.getElementById('vipFocalYValLabel');
  if (img) img.style.objectPosition = `center ${clamped}%`;
  if (lbl) lbl.textContent = `${clamped}%`;
};

window.toggleZeroCropOverhaul = function(enabled) {
  if (enabled) {
    state.heroBannerStyle = 'showcase';
    state.vipBackdropStyle = 'mosaic';
    localStorage.setItem('vault_hero_banner_style', 'showcase');
    localStorage.setItem('vault_vip_backdrop_style', 'mosaic');
    showToast('Zero-Crop Banner & Backdrop Overhaul: Enabled ✓');
  } else {
    state.heroBannerStyle = 'classic';
    state.vipBackdropStyle = 'classic';
    localStorage.setItem('vault_hero_banner_style', 'classic');
    localStorage.setItem('vault_vip_backdrop_style', 'classic');
    showToast('Reverted to Classic Full-Bleed Banner Styles');
  }
  window.syncBannerPrefsUI();
  handleRoute();
};

// Upcoming Releases Scraper & Carousel Settings Handlers
window.updateUpcomingSettingsPreviewPill = function(cfg = {}) {
  const pill = document.getElementById('upcomingCountdownPreviewPill');
  if (!pill) return;

  const countdownEnabled = cfg.countdownEnabled !== false;
  const format = cfg.countdownFormat || 'units';
  const tzMode = cfg.dropTimezoneMode === 'local' ? 'local' : 'utc';
  const dropHour = cfg.dropHourUtc !== undefined ? parseInt(cfg.dropHourUtc, 10) : 0;
  const dropLabel = tzMode === 'local'
    ? `${String(isNaN(dropHour) ? 0 : dropHour).padStart(2, '0')}:00 Local`
    : `${String(isNaN(dropHour) ? 0 : dropHour).padStart(2, '0')}:00 UTC`;

  if (!countdownEnabled) {
    pill.textContent = `📅 Static Mode (In 4 days • ${dropLabel})`;
    pill.style.opacity = '0.75';
    return;
  }

  pill.style.opacity = '1';
  let sampleClock = '04d 16h 05m 38s';
  if (format === 'colons') sampleClock = '04:16:05:38';
  else if (format === 'short') sampleClock = '04d 16h 05m';

  // If we have an active upcoming release, compute real live preview
  if (window._upcomingCarouselState && Array.isArray(window._upcomingCarouselState.releases) && window._upcomingCarouselState.releases.length > 0) {
    const nextRel = pickHeaderCountdownRelease(window._upcomingCarouselState.releases);
    if (nextRel) {
      const live = formatLiveCountdown(nextRel.targetTimestamp, nextRel.releaseDate, true, cfg);
      sampleClock = live.headerClockText || sampleClock;
    }
  }

  pill.textContent = `⏱️ ${sampleClock} (${dropLabel})`;
};

window.syncUpcomingPrefsUI = async function(cfg) {
  let config = cfg;
  if (config && config.upcoming && typeof config.upcoming === 'object') {
    config = config.upcoming;
  }
  if (!config || config.enabled === undefined) {
    try {
      const data = await API.getUpcoming();
      config = data?.config || {};
    } catch (e) {
      config = config || {};
    }
  }

  window._activeUpcomingConfig = { ...(window._activeUpcomingConfig || {}), ...config };

  const enabledChk = document.getElementById('upcomingEnabledToggleCheckbox');
  const limitSel = document.getElementById('upcomingLimitSelect');
  const refreshSel = document.getElementById('upcomingRefreshHoursSelect');
  const speedSel = document.getElementById('upcomingAutoAdvanceSpeedSelect');
  const dropHourSel = document.getElementById('upcomingDropHourSelect');
  const formatSel = document.getElementById('upcomingCountdownFormatSelect');
  const scopeSel = document.getElementById('upcomingCardCountdownScopeSelect');
  const countdownEnabledChk = document.getElementById('upcomingCountdownEnabledCheckbox');
  const headerCountdownChk = document.getElementById('upcomingHeaderCountdownCheckbox');
  const autoScanZeroChk = document.getElementById('upcomingAutoScanZeroCheckbox');
  const vaultChk = document.getElementById('upcomingVaultOnlyCheckbox');
  const statusLbl = document.getElementById('upcomingConfigStatusLabel');

  const tzMode = config.dropTimezoneMode === 'local' ? 'local' : 'utc';
  const dropHour = config.dropHourUtc !== undefined ? parseInt(config.dropHourUtc, 10) : 0;
  const dropKey = `${tzMode}:${isNaN(dropHour) ? 0 : dropHour}`;
  const countdownEnabled = config.countdownEnabled !== false;
  const showHeaderCountdown = config.showHeaderCountdown !== false;
  const autoScanOnZero = config.autoScanOnZero !== false;
  const countdownFormat = config.countdownFormat || 'units';
  const cardCountdownScope = config.cardCountdownScope || 'all';
  const monochromeCovers = Boolean(config.monochromeCovers);

  document.body.classList.toggle('upcoming-monochrome-active', monochromeCovers);

  if (enabledChk) enabledChk.checked = config.enabled !== false;
  if (limitSel) limitSel.value = String(config.limit !== undefined ? config.limit : 12);
  if (refreshSel) refreshSel.value = String(config.autoRefreshHours !== undefined ? config.autoRefreshHours : 1);
  if (speedSel) speedSel.value = String(config.autoAdvance === false ? 0 : (config.autoAdvanceSpeed || 5));
  if (dropHourSel) {
    if ([...dropHourSel.options].some(o => o.value === dropKey)) {
      dropHourSel.value = dropKey;
    } else {
      dropHourSel.value = 'utc:0';
    }
  }
  if (formatSel) formatSel.value = countdownFormat;
  if (scopeSel) scopeSel.value = cardCountdownScope;
  if (countdownEnabledChk) countdownEnabledChk.checked = countdownEnabled;
  if (headerCountdownChk) headerCountdownChk.checked = showHeaderCountdown;
  if (autoScanZeroChk) autoScanZeroChk.checked = autoScanOnZero;
  if (vaultChk) vaultChk.checked = Boolean(config.showOnlyVaultPerformers);
  const monochromeChk = document.getElementById('upcomingMonochromeCheckbox');
  if (monochromeChk) monochromeChk.checked = monochromeCovers;

  window.updateUpcomingSettingsPreviewPill(config);

  if (statusLbl) {
    const dropLabel = tzMode === 'local'
      ? `${String(isNaN(dropHour) ? 0 : dropHour).padStart(2, '0')}:00 Local`
      : `${String(isNaN(dropHour) ? 0 : dropHour).padStart(2, '0')}:00 UTC`;
    const tickerLabel = countdownEnabled ? `Live Clock (${countdownFormat.toUpperCase()})` : 'Static Days';
    statusLbl.textContent = `✓ ${config.enabled !== false ? 'Carousel Active' : 'Carousel Disabled'} • ${tickerLabel} • Drop: ${dropLabel} • ${monochromeCovers ? 'Monochrome Teasers ON' : 'Color Teasers'}`;
  }
};

window.saveUpcomingSettingsFromUI = async function() {
  const enabledChk = document.getElementById('upcomingEnabledToggleCheckbox');
  const limitSel = document.getElementById('upcomingLimitSelect');
  const refreshSel = document.getElementById('upcomingRefreshHoursSelect');
  const speedSel = document.getElementById('upcomingAutoAdvanceSpeedSelect');
  const dropHourSel = document.getElementById('upcomingDropHourSelect');
  const formatSel = document.getElementById('upcomingCountdownFormatSelect');
  const scopeSel = document.getElementById('upcomingCardCountdownScopeSelect');
  const countdownEnabledChk = document.getElementById('upcomingCountdownEnabledCheckbox');
  const headerCountdownChk = document.getElementById('upcomingHeaderCountdownCheckbox');
  const autoScanZeroChk = document.getElementById('upcomingAutoScanZeroCheckbox');
  const vaultChk = document.getElementById('upcomingVaultOnlyCheckbox');
  const monochromeChk = document.getElementById('upcomingMonochromeCheckbox');

  const enabled = enabledChk ? enabledChk.checked : true;
  const limit = limitSel ? parseInt(limitSel.value, 10) : 12;
  const autoRefreshHours = refreshSel ? parseFloat(refreshSel.value) : 1;
  const speedVal = speedSel ? parseInt(speedSel.value, 10) : 5;
  const autoAdvance = speedVal > 0;
  const autoAdvanceSpeed = speedVal > 0 ? speedVal : 5;
  const showOnlyVaultPerformers = vaultChk ? vaultChk.checked : false;
  const countdownEnabled = countdownEnabledChk ? countdownEnabledChk.checked : true;
  const showHeaderCountdown = headerCountdownChk ? headerCountdownChk.checked : true;
  const autoScanOnZero = autoScanZeroChk ? autoScanZeroChk.checked : true;
  const monochromeCovers = monochromeChk ? monochromeChk.checked : false;
  const countdownFormat = formatSel ? formatSel.value : 'units';
  const cardCountdownScope = scopeSel ? scopeSel.value : 'all';

  let dropTimezoneMode = 'utc';
  let dropHourUtc = 0;
  if (dropHourSel && dropHourSel.value) {
    const [modePart, hourPart] = String(dropHourSel.value).split(':');
    dropTimezoneMode = modePart === 'local' ? 'local' : 'utc';
    const parsedHr = parseInt(hourPart, 10);
    dropHourUtc = !isNaN(parsedHr) && parsedHr >= 0 && parsedHr <= 23 ? parsedHr : 0;
  }

  const payload = {
    enabled,
    limit,
    autoRefreshHours,
    autoAdvance,
    autoAdvanceSpeed,
    showOnlyVaultPerformers,
    countdownEnabled,
    showHeaderCountdown,
    cardCountdownScope,
    countdownFormat,
    dropHourUtc,
    dropTimezoneMode,
    autoScanOnZero,
    monochromeCovers
  };

  window._activeUpcomingConfig = { ...(window._activeUpcomingConfig || {}), ...payload };
  window.updateUpcomingSettingsPreviewPill(payload);

  try {
    const res = await API.updateUpcomingConfig(payload);
    showToast('Upcoming releases configuration saved! ✓');
    window.syncUpcomingPrefsUI(res.upcoming || res.config?.upcoming || payload);
    if (document.getElementById('upcomingSection')) {
      const freshData = await API.getUpcoming();
      if (freshData) updateUpcomingSectionDOM(freshData);
    } else if (state.currentRoute === '/' || state.currentRoute === '') {
      handleRoute();
    }
  } catch (err) {
    showToast('Failed to save upcoming preferences: ' + err.message);
  }
};

window.resetUpcomingCountdownSettings = async function() {
  const defaults = {
    enabled: true,
    limit: 12,
    autoRefreshHours: 1,
    autoAdvance: true,
    autoAdvanceSpeed: 5,
    showOnlyVaultPerformers: false,
    countdownEnabled: true,
    showHeaderCountdown: true,
    cardCountdownScope: 'all',
    countdownFormat: 'units',
    dropHourUtc: 0,
    dropTimezoneMode: 'utc',
    autoScanOnZero: true,
    monochromeCovers: false
  };
  try {
    const res = await API.updateUpcomingConfig(defaults);
    window._activeUpcomingConfig = { ...defaults };
    await window.syncUpcomingPrefsUI(res.upcoming || defaults);
    showToast('↺ Upcoming countdown settings reset to studio defaults');
    if (document.getElementById('upcomingSection')) {
      const freshData = await API.getUpcoming();
      if (freshData) updateUpcomingSectionDOM(freshData);
    }
  } catch (err) {
    showToast('Failed to reset countdown settings: ' + err.message);
  }
};

window.toggleUpcomingEnabled = async function(enabled) {
  try {
    const res = await API.updateUpcomingConfig({ enabled });
    showToast(enabled ? 'Upcoming Releases Carousel: Enabled ✓' : 'Upcoming Releases Carousel: Disabled');
    window.syncUpcomingPrefsUI(res.upcoming || res.config?.upcoming || res.config);
    if (state.currentRoute === '/' || state.currentRoute === '') {
      handleRoute();
    }
  } catch (err) {
    showToast('Failed to toggle upcoming carousel: ' + err.message);
  }
};

window.toggleUpcomingVaultOnly = async function(vaultOnly, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  try {
    const res = await API.updateUpcomingConfig({ showOnlyVaultPerformers: Boolean(vaultOnly) });
    const updatedCfg = res.upcoming || res.config?.upcoming || {};
    window.syncUpcomingPrefsUI(updatedCfg);
    showToast(vaultOnly ? 'Upcoming Drops: Filtering by Vault Performers' : 'Upcoming Drops: Showing All Scheduled Releases');
    const freshData = await API.getUpcoming();
    if (freshData) {
      updateUpcomingSectionDOM(freshData);
    }
  } catch (err) {
    showToast('Failed to update filter: ' + err.message);
  }
};

window.toggleUpcomingAutoPlay = async function(event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const btn = document.getElementById('upcomingAutoPlayBtn');
  const currentlyActive = btn ? btn.getAttribute('data-autoplay') === 'true' : true;
  const nextAutoAdvance = !currentlyActive;
  try {
    const res = await API.updateUpcomingConfig({ autoAdvance: nextAutoAdvance });
    const updatedCfg = res.upcoming || res.config?.upcoming || {};
    window.syncUpcomingPrefsUI(updatedCfg);
    showToast(nextAutoAdvance ? `▶ Carousel Auto-Advance: Resumed (${updatedCfg.autoAdvanceSpeed || 5}s)` : '⏸ Carousel Auto-Advance: Paused');
    if (window._upcomingCarouselState && Array.isArray(window._upcomingCarouselState.releases)) {
      initUpcomingCarousel(window._upcomingCarouselState.releases, updatedCfg, window._upcomingCarouselState.currentIndex || 0);
    }
  } catch (err) {
    showToast('Failed to toggle auto-advance: ' + err.message);
  }
};

window.handleUpcomingThumbLoad = function(imgEl) {
  if (!imgEl) return;
  const container = imgEl.closest('.upcoming-thumb-container');
  if (!container) return;
  const w = imgEl.naturalWidth || 0;
  const h = imgEl.naturalHeight || 0;
  if (w > 0 && h > 0) {
    if (h > w * 1.05) {
      container.classList.add('is-portrait');
      container.classList.remove('is-landscape');
    } else {
      container.classList.add('is-landscape');
      container.classList.remove('is-portrait');
    }
  }
};

window.handleUpcomingThumbError = function(imgEl, remoteUrl, fallbackAvatar) {
  if (!imgEl) return;
  const step = parseInt(imgEl.getAttribute('data-fallback-step') || '0', 10);
  const container = imgEl.closest('.upcoming-thumb-container');

  if (step === 0 && remoteUrl && imgEl.src !== remoteUrl) {
    imgEl.setAttribute('data-fallback-step', '1');
    imgEl.src = remoteUrl;
    if (container) {
      const ambient = container.querySelector('.upcoming-thumb-ambient');
      if (ambient) ambient.style.backgroundImage = `url('${remoteUrl}')`;
    }
    return;
  }

  if (step <= 1 && fallbackAvatar && !fallbackAvatar.includes('default.webp')) {
    imgEl.setAttribute('data-fallback-step', '2');
    imgEl.src = fallbackAvatar;
    if (container) {
      const ambient = container.querySelector('.upcoming-thumb-ambient');
      if (ambient) ambient.style.backgroundImage = `url('${fallbackAvatar}')`;
    }
    return;
  }

  imgEl.onerror = null;
  imgEl.style.display = 'none';
  if (container) {
    container.classList.add('has-thumb-fallback');
  }
};

window.openMissingSetModal = async function(setNumber) {
  const modal = document.getElementById('missingSetModal');
  const titleEl = document.getElementById('msModalTitle');
  const bodyEl = document.getElementById('msModalBody');
  if (!modal || !titleEl || !bodyEl) return;

  titleEl.textContent = `Set #${setNumber}`;
  bodyEl.innerHTML = '<div class="loader-container" style="padding:40px;"><div class="spinner"></div><p>Loading official release details...</p></div>';
  modal.style.display = 'flex';

  try {
    const res = await API.getMissingSets({ search: String(setNumber), type: state.setTypeFilter || undefined, limit: 1 });
    const set = (res && res.sets && res.sets.length > 0) ? res.sets[0] : null;

    if (!set) {
      bodyEl.innerHTML = `<div class="loader-container"><p>Release #${setNumber} not found in catalog.</p></div>`;
      return;
    }

    titleEl.textContent = set.title;

    const isMissingVideoOnly = Boolean(set.has_local_photos && !set.has_local_video);
    const isMissingPhotosOnly = Boolean(set.has_local_video && !set.has_local_photos);

    bodyEl.innerHTML = `
      <div class="missing-modal-grid">
        <div>
          <div class="missing-cover-wrapper">
            <img id="msModalCoverImg" src="/api/itc/cover/${set.set_number}" alt="${set.title}" class="missing-cover-img is-grayscale">
          </div>
          <button class="btn-scan" onclick="toggleMissingModalCoverColor()" style="width:100%; margin-top:10px; font-size:12px; justify-content:center;">
            🌓 Toggle Grayscale / Color
          </button>
        </div>

        <div style="min-width: 0; max-width: 100%;">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
            <span class="badge-type badge-missing" style="${isMissingVideoOnly || isMissingPhotosOnly ? 'background:rgba(234, 179, 8, 0.22); color:#facc15; border:1px solid rgba(234, 179, 8, 0.45);' : ''}">
              ${isMissingVideoOnly ? '⚠️ MISSING VIDEO (PHOTOS IN VAULT)' : (isMissingPhotosOnly ? '⚠️ MISSING PHOTOS (VIDEO IN VAULT)' : '⚠️ UNARCHIVED RELEASE')}
            </span>
            ${isMissingVideoOnly ? `
              <span class="badge-studio" style="background:rgba(16, 185, 129, 0.2); color:#34d399; border:1px solid rgba(16, 185, 129, 0.4); border-radius:4px; padding:3px 8px; font-size:0.75rem; font-weight:700;">📷 Photos Archived in Vault</span>
            ` : ''}
          </div>

          <h3 style="font-size:18px; color:#fff; font-weight:800; margin-bottom:4px;">${set.title}</h3>
          <div style="font-size:13px; color:var(--text-muted); margin-bottom:14px; line-height:1.4;">
            ${isMissingVideoOnly
              ? `You already have the high-resolution photo set archived in your vault (${set.photo_count} photos), but the official ${formatDuration(set.video_duration)} video has not yet been acquired.`
              : (isMissingPhotosOnly
                ? `You already have the video archived in your vault, but the official high-resolution photo set (${set.photo_count} photos) has not yet been acquired.`
                : 'This release is part of the authentic 2,083 InTheCrack collection catalog, but has not yet been imported into your local media vault.')
            }
          </div>

          <table class="missing-meta-table">
            <tr>
              <td class="missing-meta-label">Official Set Number</td>
              <td class="missing-meta-value" style="color:var(--accent-cyan); font-family:var(--font-mono);">#${set.set_number}</td>
            </tr>
            <tr>
              <td class="missing-meta-label">Primary Performer</td>
              <td class="missing-meta-value">
                <a href="#/sets?search=${encodeURIComponent(set.model_name)}" onclick="closeMissingSetModal()" style="color:var(--accent-gold); text-decoration:underline;">${set.model_name}</a>
              </td>
            </tr>
            ${set.release_date ? `
              <tr>
                <td class="missing-meta-label">Official Release Date</td>
                <td class="missing-meta-value">${formatDate(set.release_date)}</td>
              </tr>
            ` : ''}
            ${set.shoot_date ? `
              <tr>
                <td class="missing-meta-label">Production Shoot Date</td>
                <td class="missing-meta-value">${formatDate(set.shoot_date)}</td>
              </tr>
            ` : ''}
            ${set.shoot_location ? `
              <tr>
                <td class="missing-meta-label">Filming Location</td>
                <td class="missing-meta-value">📍 ${set.shoot_location}</td>
              </tr>
            ` : ''}
            ${set.photo_count ? `
              <tr>
                <td class="missing-meta-label">Photo Stills Count</td>
                <td class="missing-meta-value">${set.photo_count} Ultra-HD Photos ${set.has_local_photos ? '<strong style="color:#34d399;">(Archived in Vault)</strong>' : ''}</td>
              </tr>
            ` : ''}
            ${set.video_duration ? `
              <tr>
                <td class="missing-meta-label">Video Runtime</td>
                <td class="missing-meta-value">${formatDuration(set.video_duration)} ${set.has_local_video ? '<strong style="color:#34d399;">(Archived in Vault)</strong>' : '<strong style="color:#f87171;">(Missing from Vault)</strong>'}</td>
              </tr>
            ` : ''}
          </table>

          <div style="display:flex; gap:10px; margin-top:16px; flex-wrap:wrap;">
            ${(set.local_set_slug || set.local_set_id) ? `
              <a href="#/sets/${set.local_set_slug || set.local_set_id}" onclick="closeMissingSetModal()" class="btn-primary" style="padding:8px 16px; font-size:12px; background:linear-gradient(135deg, #10b981 0%, #059669 100%); text-decoration:none;">
                📷 View Vault Photo Set
              </a>
            ` : ''}
            <button class="btn-primary" onclick="copyMissingSetInfo('InTheCrack - Set ${set.set_number} - ${set.model_name}')" style="padding:8px 16px; font-size:12px;">
              📋 Copy Release Name
            </button>
            <a href="https://inthecrack.com/collection/${set.set_number}" target="_blank" rel="noopener noreferrer" class="btn-scan" style="padding:8px 16px; font-size:12px; text-decoration:none;">
              🔗 View on InTheCrack.com ↗
            </a>
          </div>

          <!-- Official Preview Stills & Scene Breakdown for Unarchived Release -->
          <div id="msModalSamplesContainer_${set.set_number}" style="margin-top:20px; border-top:1px solid rgba(255,255,255,0.08); padding-top:16px;">
            <div style="font-weight:700; font-size:13px; color:#fff; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">
              <span>📸 Official Preview Stills (15 Photos)</span>
              <button type="button" class="btn-secondary" style="font-size:11px; padding:3px 8px;" onclick="openOfficialSamplesLightbox(${set.set_number})">
                🔍 Fullscreen Stills
              </button>
            </div>
            <div class="itc-preview-stills-grid" id="itcPreviewStillsGrid_${set.set_number}" style="grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap:8px;">
              <div style="color:var(--text-dim); font-size:12px;">Loading official stills...</div>
            </div>
          </div>
          <div id="itcChaptersDrawerContainer_${set.set_number}" style="margin-top:16px;"></div>
        </div>
      </div>
    `;

    setTimeout(() => {
      loadSetPreviewStills(set.set_number);
      loadSetPlayerChapters(set.set_number, set.video_duration);
    }, 50);
  } catch (err) {
    bodyEl.innerHTML = `<div class="loader-container"><p style="color:#f87171;">Failed to load set details: ${err.message}</p></div>`;
  }
};

window.closeMissingSetModal = function() {
  const modal = document.getElementById('missingSetModal');
  if (modal) modal.style.display = 'none';
};

window.toggleMissingModalCoverColor = function() {
  const img = document.getElementById('msModalCoverImg');
  if (img) img.classList.toggle('is-grayscale');
};

window.copyMissingSetInfo = function(text) {
  navigator.clipboard.writeText(text).then(() => {
    showToast('Copied to clipboard: ' + text);
  }).catch(() => {
    showToast('Release info: ' + text);
  });
};

function formatDuration(seconds) {
  if (!seconds) return '00:00';
  const totalSec = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function formatDate(dateStr, customFormat) {
  if (!dateStr) return '';
  // Support both YYYY-MM-DD and full ISO strings without timezone day-shift
  const dateParts = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  let d;
  if (dateParts) {
    d = new Date(parseInt(dateParts[1], 10), parseInt(dateParts[2], 10) - 1, parseInt(dateParts[3], 10));
  } else {
    d = new Date(dateStr);
  }
  if (isNaN(d.getTime())) return dateStr;

  const fmt = customFormat || state.dateFormat || localStorage.getItem('vault_date_format') || 'MMM D, YYYY';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const monthNamesShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthNamesLong = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const mShort = monthNamesShort[d.getMonth()];
  const mLong = monthNamesLong[d.getMonth()];

  switch (fmt) {
    case 'YYYY-MM-DD':
      return `${year}-${month}-${day}`;
    case 'DD-MM-YYYY':
      return `${day}-${month}-${year}`;
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`;
    case 'MM-DD-YYYY':
      return `${month}-${day}-${year}`;
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`;
    case 'D MMMM YYYY':
      return `${d.getDate()} ${mLong} ${year}`;
    case 'MMM D, YYYY':
    default:
      return `${mShort} ${d.getDate()}, ${year}`;
  }
}

function calculateAge(birthdateStr, deathdateStr = null) {
  if (!birthdateStr) return null;
  const birth = new Date(birthdateStr);
  const end = deathdateStr ? new Date(deathdateStr) : new Date();
  if (isNaN(birth.getTime()) || isNaN(end.getTime())) return null;
  if (end < birth) return null;

  let age = end.getFullYear() - birth.getFullYear();
  const m = end.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && end.getDate() < birth.getDate())) {
    age--;
  }
  return (age >= 0 && age < 125) ? age : null;
}

function calculateAgeAtShoot(birthdateStr, releaseDateStr) {
  if (!birthdateStr || !releaseDateStr) return null;
  const birth = new Date(birthdateStr);
  const release = new Date(releaseDateStr);
  if (isNaN(birth.getTime()) || isNaN(release.getTime())) return null;
  if (release < birth) return null;

  let age = release.getFullYear() - birth.getFullYear();
  const m = release.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && release.getDate() < birth.getDate())) {
    age--;
  }
  return (age >= 0 && age < 125) ? age : null;
}

window.calculateAge = calculateAge;
window.calculateAgeAtShoot = calculateAgeAtShoot;

window.updateEditModelAgePreview = function(birthdateOverride, deathdateOverride) {
  const birthInput = document.getElementById('editModelBirthdate');
  const deathInput = document.getElementById('editModelDeathdate');
  const badge = document.getElementById('editModelAgeBadge');
  const deceasedBadge = document.getElementById('editModelDeceasedBadge');

  const birthStr = birthdateOverride !== undefined ? birthdateOverride : (birthInput ? birthInput.value : '');
  const deathStr = deathdateOverride !== undefined ? deathdateOverride : (deathInput ? deathInput.value : '');

  if (deceasedBadge) {
    deceasedBadge.style.display = deathStr ? 'inline-block' : 'none';
  }

  const avPreview = document.getElementById('avatarPreviewImg');
  if (avPreview) {
    if (deathStr) {
      avPreview.classList.add('deceased-monochrome');
    } else {
      avPreview.classList.remove('deceased-monochrome');
    }
  }

  if (!badge) return;
  const age = calculateAge(birthStr, deathStr);
  if (age !== null) {
    if (deathStr) {
      badge.textContent = `🕊️ Passed at ${age} years`;
      badge.style.background = 'rgba(239, 68, 68, 0.15)';
      badge.style.borderColor = 'rgba(239, 68, 68, 0.35)';
      badge.style.color = '#fca5a5';
    } else {
      badge.textContent = `🎂 ${age} years`;
      badge.style.background = 'rgba(244, 196, 48, 0.15)';
      badge.style.borderColor = 'rgba(244, 196, 48, 0.35)';
      badge.style.color = 'var(--accent-gold)';
    }
    badge.style.display = 'inline-block';
  } else {
    badge.style.display = 'none';
  }
};

// Favorites Management
function isFavorite(setId) {
  return state.favorites.includes(setId);
}

window.toggleFavorite = function(setId, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  const idx = state.favorites.indexOf(setId);
  if (idx > -1) {
    state.favorites.splice(idx, 1);
    showToast('Removed from Favorites');
  } else {
    state.favorites.push(setId);
    showToast('Saved to Favorites ★');
  }

  localStorage.setItem('vault_favorites', JSON.stringify(state.favorites));

  // Update heart buttons in DOM
  document.querySelectorAll(`.btn-fav[data-id="${setId}"]`).forEach(btn => {
    btn.classList.toggle('active', isFavorite(setId));
    btn.textContent = isFavorite(setId) ? '★' : '☆';
  });

  // If currently on favorites page, re-render
  if (state.currentRoute === '/favorites') {
    handleRoute();
  }
};

function isFavoriteModel(modelId) {
  return state.favoriteModels.includes(modelId);
}

window.toggleFavoriteModel = function(modelId, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  const idx = state.favoriteModels.indexOf(modelId);
  if (idx > -1) {
    state.favoriteModels.splice(idx, 1);
    showToast('Removed model from favorites');
  } else {
    state.favoriteModels.push(modelId);
    showToast('Saved performer to favorites ★');
  }

  localStorage.setItem('vault_favorite_models', JSON.stringify(state.favoriteModels));

  // Update star buttons in DOM
  document.querySelectorAll(`.btn-model-fav[data-id="${modelId}"]`).forEach(btn => {
    const isFav = isFavoriteModel(modelId);
    btn.classList.toggle('active', isFav);
    btn.textContent = isFav ? '★' : '☆';
  });

  const detailFavBtn = document.getElementById('detailModelFavBtn');
  if (detailFavBtn) {
    const isFav = isFavoriteModel(modelId);
    detailFavBtn.classList.toggle('active', isFav);
    detailFavBtn.innerHTML = isFav ? '★ Favorited Performer' : '☆ Save to Favorites';
  }

  if (state.currentRoute === '/favorites') {
    handleRoute();
  }
};

// Router
async function handleRoute() {
  if (window.setsScrollObserver) {
    window.setsScrollObserver.disconnect();
    window.setsScrollObserver = null;
  }
  if (typeof cleanupUpcomingCarousel === 'function') {
    cleanupUpcomingCarousel();
  }

  // Parse raw URL, handling hash (#/path) or direct path (/path)
  let raw = window.location.hash ? window.location.hash.slice(1) : window.location.pathname;
  if (!raw || raw === '') raw = '/';
  if (!raw.startsWith('/')) raw = '/' + raw;

  const [routePath, queryString] = raw.split('?');
  const urlParams = new URLSearchParams(queryString || '');
  let cleanPath = routePath.replace(/\/+/g, '/').toLowerCase();
  if (cleanPath.length > 1 && cleanPath.endsWith('/')) {
    cleanPath = cleanPath.slice(0, -1);
  }
  const main = document.getElementById('appMain');
  state.currentRoute = cleanPath;

  // Sync card grid density for the navigated page
  if (typeof window.syncGridDensityUI === 'function') {
    window.syncGridDensityUI();
  }

  // Update Nav links
  const activeTypeParam = (urlParams.get('type') || '').toLowerCase();
  const activeTagParam = (urlParams.get('tag') || '').toLowerCase();
  const isLesbianRoute = cleanPath === '/lesbian' || cleanPath === '/collections/7' || cleanPath === '/collection/7' || activeTagParam === 'lesbian';
  const scenesBase = window.StudioRouter ? window.StudioRouter.getBase('scenes') : 'scenes';
  const perfBase = window.StudioRouter ? window.StudioRouter.getBase('performers') : 'performers';
  const isScenesCatalog = cleanPath === '/sets' || cleanPath === '/' + scenesBase || cleanPath === '/scenes';
  const isPerformersRoute = cleanPath === '/models' || cleanPath === '/' + perfBase || cleanPath === '/performers' || cleanPath.startsWith('/models/') || cleanPath.startsWith('/' + perfBase + '/') || cleanPath.startsWith('/performers/');

  document.querySelectorAll('.nav-item').forEach(el => {
    const navType = el.dataset.nav;
    if (cleanPath === '/' && navType === 'home') el.classList.add('active');
    else if (cleanPath === '/featured' && navType === 'featured') el.classList.add('active');
    else if (isLesbianRoute && navType === 'lesbian') el.classList.add('active');
    else if (!isLesbianRoute && isScenesCatalog && activeTypeParam === 'photo' && navType === 'photos') el.classList.add('active');
    else if (!isLesbianRoute && isScenesCatalog && activeTypeParam === 'video' && navType === 'videos') el.classList.add('active');
    else if (isPerformersRoute && navType === 'models') el.classList.add('active');
    else if (cleanPath === '/map' && navType === 'map') el.classList.add('active');
    else if ((cleanPath === '/search' || cleanPath.startsWith('/search')) && navType === 'search') el.classList.add('active');
    else if (cleanPath === '/favorites' && navType === 'favorites') el.classList.add('active');
    else el.classList.remove('active');
  });

  // Scroll to top
  window.scrollTo(0, 0);

  try {
    // Automatic redirects for legacy numbered collection routes
    const colMatch = cleanPath.match(/^\/(?:collections|collection)(?:\/(\d+))?$/);
    if (colMatch) {
      const colId = colMatch[1];
      if (colId === '1') {
        window.location.replace('#/sets?type=photo');
        return;
      } else if (colId === '2') {
        window.location.replace('#/sets?type=video');
        return;
      } else if (colId === '3') {
        window.location.replace('#/models');
        return;
      } else if (colId === '4') {
        const age = urlParams.get('age');
        window.location.replace(age ? `#/age?age=${encodeURIComponent(age)}` : '#/age');
        return;
      } else if (colId === '5') {
        const country = urlParams.get('country');
        window.location.replace(country ? `#/nationalities?country=${encodeURIComponent(country)}` : '#/nationalities');
        return;
      } else if (colId === '6') {
        const location = urlParams.get('location') || urlParams.get('city') || urlParams.get('q');
        const region = urlParams.get('region');
        if (location) {
          window.location.replace(`#/map?location=${encodeURIComponent(location)}`);
        } else if (region) {
          window.location.replace(`#/map?region=${encodeURIComponent(region)}`);
        } else {
          window.location.replace('#/map');
        }
        return;
            } else if (colId === '7') {
        await renderLesbianCollection(main, urlParams);
        return;
      } else if (colId && parseInt(colId, 10) > 7) {
        const num = parseInt(colId, 10);
        const matches = await API.getSets({ search: `#${num}`, limit: 20 });
        const exact = (matches || []).find(s => Number(s.set_number) === num);
        if (exact) {
          await renderSetDetail(main, exact.slug, urlParams);
          return;
        } else {
          await renderSets(main, null, `#${num}`, null, 'all', 'newest', 'all');
          setTimeout(() => {
            if (typeof window.openMissingSetModal === 'function') {
              window.openMissingSetModal(num);
            }
          }, 150);
          return;
        }
      } else {
        await renderCollectionsHub(main);
        return;
      }
    } else if (cleanPath === '/' || cleanPath === '') {
      await renderHome(main);
    } else if (cleanPath === '/featured') {
      await renderFeatured(main);
    } else if (cleanPath === '/collections' || cleanPath === '/collection') {
      await renderCollectionsHub(main);
    } else if (cleanPath === '/lesbian') {
      await renderLesbianCollection(main, urlParams);
    } else if (cleanPath === '/map' || cleanPath.startsWith('/map')) {
      if (typeof renderWorldMapExplorer === 'function') {
        await renderWorldMapExplorer(main, urlParams);
      } else if (window.StudioMapExplorer && typeof window.StudioMapExplorer.render === 'function') {
        await window.StudioMapExplorer.render(main, urlParams);
      }
    } else if (cleanPath.startsWith('/destinations') || cleanPath.startsWith('/regions')) {
      const region = urlParams.get('region') || null;
      await renderDestinationsCollection(main, region);
    } else if (cleanPath === '/age') {
      const age = urlParams.get('age') || null;
      await renderAgeCollection(main, age);
    } else if (cleanPath.startsWith('/nationalities')) {
      const country = urlParams.get('country') || null;
      await renderNationalities(main, country);
    } else if (cleanPath.startsWith('/sets?') || cleanPath === '/sets' || cleanPath.startsWith('/' + scenesBase + '?') || cleanPath === '/' + scenesBase || cleanPath.startsWith('/scenes?') || cleanPath === '/scenes') {
      const type = urlParams.get('type') || null;
      const search = urlParams.get('search') || '';
      const tag = urlParams.get('tag') || null;
      const year = urlParams.get('year') || 'all';
      const sort = urlParams.get('sort') || 'newest';
      const country = urlParams.get('country') || 'all';
      if (window.syncFilterStateFromUrl) window.syncFilterStateFromUrl(urlParams);
      window.lastBrowseMediaType = type || null;
      await renderSets(main, type, search, tag, year, sort, country);
    } else if (cleanPath.startsWith('/sets/') || cleanPath.startsWith('/' + scenesBase + '/') || cleanPath.startsWith('/scenes/')) {
      if (window.ActivationGate && typeof window.ActivationGate.isActivated === 'function' && !window.ActivationGate.isActivated()) {
        const vName = (window.ActivationGate.getStatus && window.ActivationGate.getStatus()?.vaultName) || 'Studio';
        window.ActivationGate.openModal(true, `This release requires an activated ${vName} VIP License. Enter your serial key below to unlock full 4K streaming.`);
        return;
      }
      const slug = routePath.replace(new RegExp(`^\\/(?:sets|${scenesBase}|scenes)\\/`, 'i'), '');
      await renderSetDetail(main, slug, urlParams);
    } else if (cleanPath === '/models' || cleanPath === '/' + perfBase || cleanPath === '/performers') {
      await renderModels(main);
    } else if (cleanPath.startsWith('/models/') || cleanPath.startsWith('/' + perfBase + '/') || cleanPath.startsWith('/performers/')) {
      if (window.ActivationGate && typeof window.ActivationGate.isActivated === 'function' && !window.ActivationGate.isActivated()) {
        const vName = (window.ActivationGate.getStatus && window.ActivationGate.getStatus()?.vaultName) || 'Studio';
        window.ActivationGate.openModal(true, `This performer profile requires an activated ${vName} VIP License. Enter your serial key below to unlock full archive access.`);
        return;
      }
      const slug = routePath.replace(new RegExp(`^\\/(?:models|${perfBase}|performers)\\/`, 'i'), '');
      await renderModelDetail(main, slug);
    } else if (cleanPath === '/search' || cleanPath.startsWith('/search')) {
      await renderAdvancedSearch(main, urlParams);
    } else if (cleanPath === '/favorites') {
      await renderFavorites(main);
    } else {
      await renderHome(main);
    }
  } catch (err) {
    console.error('Route rendering error:', err);
    showToast('Failed to load page content');
    main.innerHTML = `
      <div class="loader-container">
        <h2>Content Not Found</h2>
        <p style="margin-top:10px;">${err.message || 'Unable to load page'}</p>
        <a href="#/" class="btn-primary" style="margin-top:20px; display:inline-block;">Return to Home</a>
      </div>
    `;
  } finally {
    window.applyGridStaggerAnimations(main);
    if (typeof window.initLazyImages === 'function') {
      window.initLazyImages(main);
    }
    setTimeout(attachScrubberEvents, 100);
  }
}

// Views

/**
 * 1. Home View - Latest Banner, 5 Photo Sets, 5 Videos, and Archive Overview
 */
async function renderHome(container) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading Home Vault...</p></div>';

  let [allSets, latestPhotos, latestVideos, stats, upcomingData] = await Promise.all([
    API.getSets({ limit: 16 }),
    API.getSets({ type: 'photo', limit: 5 }),
    API.getSets({ type: 'video', limit: 5 }),
    API.getStats(),
    API.getUpcoming().catch(err => {
      console.warn('Could not load upcoming releases:', err);
      return { releases: [] };
    })
  ]);

  const isLibraryEmpty = !allSets || allSets.length === 0;

  if (isLibraryEmpty) {
    try {
      const unifiedRes = await API.getUnifiedSets({ limit: 16 });
      const catalogSets = (unifiedRes && Array.isArray(unifiedRes.sets)) ? unifiedRes.sets : [];
      if (catalogSets.length > 0) {
        allSets = catalogSets;
        latestPhotos = catalogSets.slice(1, 6);
        latestVideos = catalogSets.slice(6, 11);
        if (latestVideos.length === 0) {
          latestVideos = catalogSets.slice(1, 6);
        }

        if (!stats || !stats.setCount) {
          stats = {
            ...stats,
            modelCount: stats?.modelCount || 679,
            setCount: unifiedRes.total || catalogSets.length,
            photoCount: stats?.photoCount || 252604,
            videoCount: stats?.videoCount || (unifiedRes.total || catalogSets.length)
          };
        }
      }
    } catch (err) {
      console.warn('Could not load unified catalog preview:', err);
    }
  }

  if (!allSets || allSets.length === 0) {
    container.innerHTML = `
      <div class="loader-container">
        <h2>Your Library is Empty</h2>
        <p>Drop your photo sets and videos into the <code>media/</code> folder, then click Scan Library.</p>
        <button onclick="triggerScan()" class="btn-primary" style="margin-top:20px;">Scan Media Folder</button>
      </div>
    `;
    return;
  }

  const featured = allSets[0];
  const photoSets = (latestPhotos && latestPhotos.length > 0)
    ? latestPhotos.slice(0, 5)
    : allSets.filter(s => s.type === 'photo' || s.type === 'hybrid' || (s.photo_count || 0) > 0).slice(0, 5);
  const videoSets = (latestVideos && latestVideos.length > 0)
    ? latestVideos.slice(0, 5)
    : allSets.filter(s => s.type === 'video' || s.type === 'hybrid' || (s.video_duration || 0) > 0).slice(0, 5);
  const upcomingConfig = upcomingData?.config || {};
  const isUpcomingEnabled = upcomingConfig.enabled !== false;
  const upcomingReleases = (upcomingData && Array.isArray(upcomingData.releases))
    ? upcomingData.releases
    : [];

  const monochromeCovers = upcomingConfig.monochromeCovers !== undefined
    ? Boolean(upcomingConfig.monochromeCovers)
    : (localStorage.getItem('itc_upcoming_monochrome') === 'true');
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('upcoming-monochrome-active', monochromeCovers);
  }

  const isHeroClassic = state.heroBannerStyle === 'classic';
  const isFeaturedVideoOrHybrid = featured.type === 'video' || featured.type === 'hybrid';
  const isFeaturedHybrid = featured.type === 'hybrid' || ((featured.photo_count || 0) > 0 && (featured.video_duration || 0) > 0);

  const emptyLibraryBannerHtml = isLibraryEmpty ? `
    <div class="empty-library-grayscale-banner">
      <div class="el-icon">📁</div>
      <div class="el-content">
        <div class="el-title">
          <span>Catalog Preview Mode (Grayscale)</span>
          <span class="badge-type badge-missing" style="font-size:0.7rem; padding:2px 8px;">0 Sets in Vault</span>
        </div>
        <div class="el-desc">No local media folder has been mounted yet. All official studio releases are displayed in grayscale preview mode. Mount your media folder in Settings or drop media into the folder to unlock full color, instant 4K playback, and offline browsing.</div>
      </div>
      <div class="el-actions">
        <button onclick="openSettingsModal(); if(window.switchSettingsTab) window.switchSettingsTab('storage');" class="btn-primary btn-sm">📁 Mount Media Folder</button>
        <button onclick="triggerScan()" class="btn-secondary btn-sm">🔄 Scan Library</button>
      </div>
    </div>
  ` : '';

  container.innerHTML = `
    ${emptyLibraryBannerHtml}

    <!-- Hero Banner (Latest Studio Release) -->
    <section class="hero-banner ${isHeroClassic ? 'hero-mode-classic' : 'hero-mode-showcase'} ${featured.is_missing ? 'is-missing hero-missing' : ''}">
      <button type="button" class="hero-style-toggle-pill" onclick="toggleHeroBannerStyle()" title="Switch between Uncropped Dual-Layer Showcase and Classic Full-Bleed Cover">
        ${isHeroClassic ? '🏛️ Hero: Classic Cover (Switch to Uncropped)' : '✨ Hero: Uncropped Showcase (Switch to Classic)'}
      </button>

      ${isHeroClassic ? `
        <img src="${featured.cover_image}" alt="${featured.title}" class="hero-backdrop ${featured.is_missing ? 'itc-missing-thumb' : ''}" onerror="this.onerror=null; this.src='/api/itc/cover/${featured.set_number}';">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
            <span class="hero-tag" style="margin-bottom:0; ${featured.is_missing ? 'background:rgba(234, 179, 8, 0.2); color:#facc15; border:1px solid rgba(234, 179, 8, 0.45);' : ''}">
              ${featured.is_missing ? '⚠️ Catalog Release Preview • Set #' + (featured.set_number || 1) : '★ Latest Studio Release'}
            </span>
            ${featured.is_missing ? `<span class="badge-type badge-missing" style="padding:4px 10px;">Unindexed (Grayscale)</span>` : ''}
          </div>
          <h1 class="hero-title">${featured.title}</h1>
          <div class="hero-meta">
            <span>By ${(featured.models && featured.models.length > 0 ? featured.models : [{ name: featured.model_name, slug: featured.model_slug }]).map(m => `<a href="${featured.is_missing ? '#/sets?search=' + encodeURIComponent(m.name) : '#/models/' + m.slug}" style="color:#fff; font-weight:700; text-decoration:none;">${m.name}</a>`).join(' & ')}</span>
            <span>•</span>
            <span>Set #${featured.set_number || 1}</span>
            ${isFeaturedVideoOrHybrid && featured.resolution ? `
              <span>•</span>
              <span>${featured.resolution}</span>
            ` : (featured.photo_count ? `
              <span>•</span>
              <span>${featured.photo_count} Stills</span>
            ` : '')}
            ${featured.video_duration ? `
              <span>•</span>
              <span style="color:var(--accent-cyan); font-weight:600;">🎬 ${formatDuration(featured.video_duration)}</span>
            ` : ''}
            <span>•</span>
            <span>${formatDate(featured.release_date)}</span>
          </div>
          <div class="hero-actions">
            ${featured.is_missing ? `
              <button class="btn-primary" onclick="openMissingSetModal(${featured.set_number})">
                👁 View Release Details
              </button>
              <button class="btn-secondary" onclick="openSettingsModal(); if(window.switchSettingsTab) window.switchSettingsTab('storage');">
                📁 Mount Library Folder
              </button>
            ` : `
              <a href="#/sets/${featured.slug}" class="btn-primary">
                ${featured.type === 'video' ? '▶ Watch Video' : '👁 View Photo Set'}
              </a>
            `}
            ${(featured.models && featured.models.length > 0 ? featured.models : [{ name: featured.model_name, slug: featured.model_slug }]).map(m => `
              <a href="${featured.is_missing ? '#/sets?search=' + encodeURIComponent(m.name) : '#/models/' + m.slug}" class="btn-secondary">
                ${(featured.models && featured.models.length > 1) ? 'Profile: ' + m.name : (featured.is_missing ? 'Search Performer' : 'View Performer Profile')}
              </a>
            `).join('')}
            <button class="btn-secondary" onclick="toggleFavorite('${featured.id}', event)">
              ${isFavorite(featured.id) ? '★ Favorited' : '☆ Save to Favorites'}
            </button>
          </div>
        </div>
      ` : `
        <div class="hero-backdrop-ambient" style="background-image: url('${featured.cover_image}');"></div>
        <div class="hero-overlay hero-overlay-directional"></div>

        <div class="hero-showcase-grid">
          <div class="hero-content">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
              <span class="hero-tag" style="margin-bottom:0; ${featured.is_missing ? 'background:rgba(234, 179, 8, 0.2); color:#facc15; border:1px solid rgba(234, 179, 8, 0.45);' : ''}">
                ${featured.is_missing ? '⚠️ Catalog Release Preview • Collection #' + (featured.set_number || 1) : '★ Latest Studio Release'}
              </span>
              ${featured.is_missing ? `<span class="badge-type badge-missing" style="padding:4px 10px;">Unindexed (Grayscale)</span>` : ''}
              ${isFeaturedHybrid ? `<span class="badge-type badge-hybrid" style="padding:4px 10px;">⚡ Complete Collection</span>` : ''}
            </div>
            <h1 class="hero-title">${featured.title}</h1>
            <div class="hero-meta" style="flex-wrap:wrap;">
              <span>By ${(featured.models && featured.models.length > 0 ? featured.models : [{ name: featured.model_name, slug: featured.model_slug }]).map(m => `<a href="${featured.is_missing ? '#/sets?search=' + encodeURIComponent(m.name) : '#/models/' + m.slug}" style="color:#fff; font-weight:700; text-decoration:none;">${m.name}</a>`).join(' & ')}</span>
              <span>•</span>
              <span>Collection #${featured.set_number || 1}</span>
              ${featured.photo_count > 0 ? `
                <span>•</span>
                <span>📸 ${featured.photo_count} Stills</span>
              ` : ''}
              ${isFeaturedVideoOrHybrid && featured.video_duration ? `
                <span>•</span>
                <span style="color:var(--accent-cyan); font-weight:600;">🎬 ${formatDuration(featured.video_duration)}</span>
              ` : ''}
              ${isFeaturedVideoOrHybrid && featured.resolution ? `
                <span>•</span>
                <span>${featured.resolution}</span>
              ` : ''}
              <span>•</span>
              <span>${formatDate(featured.release_date)}</span>
            </div>
            <div class="hero-actions" style="flex-wrap:wrap;">
              ${featured.is_missing ? `
                <button class="btn-primary" onclick="openMissingSetModal(${featured.set_number})">
                  👁 View Release Details
                </button>
                <button class="btn-secondary" onclick="openSettingsModal(); if(window.switchSettingsTab) window.switchSettingsTab('storage');">
                  📁 Mount Library Folder
                </button>
              ` : `
                ${isFeaturedVideoOrHybrid ? `
                  <a href="#/sets/${featured.slug}?tab=videos" class="btn-primary">
                    ▶ Watch 4K Feature
                  </a>
                ` : ''}
                ${(featured.photo_count || 0) > 0 || featured.type === 'photo' ? `
                  <a href="#/sets/${featured.slug}?tab=photos" class="${isFeaturedVideoOrHybrid ? 'btn-secondary' : 'btn-primary'}">
                    📸 ${featured.photo_count || ''} Photo Stills
                  </a>
                ` : ''}
              `}
              ${(featured.models && featured.models.length > 0 ? featured.models : [{ name: featured.model_name, slug: featured.model_slug }]).map(m => `
                <a href="${featured.is_missing ? '#/sets?search=' + encodeURIComponent(m.name) : '#/models/' + m.slug}" class="btn-secondary">
                  ${(featured.models && featured.models.length > 1) ? '👑 ' + m.name : (featured.is_missing ? '👑 Search Performer' : '👑 Performer Profile')}
                </a>
              `).join('')}
              <button class="btn-secondary" onclick="toggleFavorite('${featured.id}', event)">
                ${isFavorite(featured.id) ? '★ Favorited' : '☆ Save'}
              </button>
            </div>
          </div>

          <div class="hero-showcase-media-col">
            ${featured.is_missing ? `
              <a href="javascript:void(0)" onclick="openMissingSetModal(${featured.set_number})" class="card-media hero-showcase-frame hero-showcase-missing" title="View details for missing Set #${featured.set_number}">
                <img src="${featured.cover_image}" alt="${featured.title}" class="card-thumb hero-showcase-img itc-missing-thumb" onerror="this.onerror=null; this.src='/api/itc/cover/${featured.set_number}';">
                <div class="card-badges">
                  <span class="badge-type badge-missing">⚠️ Missing from Vault</span>
                  ${isFeaturedHybrid ? '<span class="badge-type badge-hybrid">Photos + Video</span>' : ''}
                </div>
              </a>
            ` : `
              <a href="#/sets/${featured.slug}" class="card-media hero-showcase-frame" ${isFeaturedVideoOrHybrid ? 'data-has-scrubber="true" data-slug="' + featured.slug + '" data-id="' + featured.id + '" data-cover="' + featured.cover_image + '"' : ''}>
                <img src="${featured.cover_image}" alt="${featured.title}" class="card-thumb hero-showcase-img">
                <div class="card-badges">
                  <span class="badge-type ${isFeaturedHybrid ? 'badge-hybrid' : (isFeaturedVideoOrHybrid ? 'badge-video' : 'badge-photo')}">
                    ${isFeaturedHybrid ? 'Photos + Video' : (isFeaturedVideoOrHybrid ? '4K Video' : 'Photo Set')}
                  </span>
                  ${isFeaturedVideoOrHybrid && featured.resolution ? '<span class="badge-res">' + featured.resolution + '</span>' : ''}
                </div>
                ${isFeaturedVideoOrHybrid && featured.video_duration ? '<span class="card-duration">' + formatDuration(featured.video_duration) + '</span>' : ''}
                ${isFeaturedVideoOrHybrid ? `
                  <div class="si-indicator">
                    <div class="si-segment active"></div>
                    <div class="si-segment"></div>
                    <div class="si-segment"></div>
                    <div class="si-segment"></div>
                    <div class="si-segment"></div>
                  </div>
                ` : ''}
              </a>
            `}
          </div>
        </div>
      `}
    </section>

    <!-- Latest Photo Sets (5 Items) -->
    <section>
      <div class="section-header">
        <h2 class="section-title">Latest High-Res Photo Sets <span class="section-count">${isLibraryEmpty ? 'Catalog Previews (Grayscale)' : 'Ultra-HD Stills'}</span></h2>
        <a href="#/sets?type=photo" class="filter-pill">View All Photo Sets &rarr;</a>
      </div>
      <div class="media-grid">
        ${photoSets.map(s => createSetCardHtml(s)).join('')}
      </div>
    </section>

    <!-- Latest 4K Videos (5 Items) -->
    <section>
      <div class="section-header">
        <h2 class="section-title">Latest 4K 60fps Videos <span class="section-count">${isLibraryEmpty ? 'Catalog Previews (Grayscale)' : 'Cinema Releases'}</span></h2>
        <a href="#/sets?type=video" class="filter-pill">View All Videos &rarr;</a>
      </div>
      <div class="media-grid">
        ${videoSets.map(s => createSetCardHtml(s)).join('')}
      </div>
    </section>

    <!-- InTheCrack Coming Soon / Upcoming Releases Carousel -->
    ${isUpcomingEnabled && (upcomingReleases.length > 0 || (upcomingData?.totalScraped || 0) > 0) ? renderUpcomingSectionHtml(upcomingData) : ''}

    <!-- Archive Overview & Explore Shortcuts -->
    <section>
      <div class="section-header">
        <h2 class="section-title">Archive Overview <span class="section-count">${isLibraryEmpty ? 'Catalog Previews' : 'Studio Directory'}</span></h2>
        <a href="#/featured" class="filter-pill">Featured Stars &rarr;</a>
      </div>
      <div class="home-explore-strip">
        <a href="#/featured" class="home-explore-card">
          <div class="home-explore-card-icon">👑</div>
          <div>
            <div class="home-explore-card-num">${stats?.modelCount || 0}</div>
            <div class="home-explore-card-lbl">Resident Performers</div>
          </div>
          <div class="home-explore-card-arrow">${isLibraryEmpty ? 'Explore Performers &rarr;' : 'View Featured Leaderboard &rarr;'}</div>
        </a>
        <a href="#/sets" class="home-explore-card">
          <div class="home-explore-card-icon">🎬</div>
          <div>
            <div class="home-explore-card-num">${stats?.setCount || 0}</div>
            <div class="home-explore-card-lbl">${isLibraryEmpty ? 'Catalog Releases' : 'Studio Releases'}</div>
          </div>
          <div class="home-explore-card-arrow">Explore Full Catalog &rarr;</div>
        </a>
        <a href="#/sets?type=photo" class="home-explore-card">
          <div class="home-explore-card-icon">📸</div>
          <div>
            <div class="home-explore-card-num">${Number(stats?.photoCount || 0).toLocaleString()}</div>
            <div class="home-explore-card-lbl">Ultra-HD Photo Stills</div>
          </div>
          <div class="home-explore-card-arrow">Browse Photo Sets &rarr;</div>
        </a>
        <a href="#/sets?type=video" class="home-explore-card">
          <div class="home-explore-card-icon">📽️</div>
          <div>
            <div class="home-explore-card-num">${stats?.videoCount || 0}</div>
            <div class="home-explore-card-lbl">${isLibraryEmpty ? 'Official 4K Releases' : 'Cinema Video Vault'}</div>
          </div>
          <div class="home-explore-card-arrow">Watch 4K Videos &rarr;</div>
        </a>
      </div>
    </section>
  `;

  // Initialize interactive upcoming carousel
  if (isUpcomingEnabled && upcomingReleases.length > 0) {
    initUpcomingCarousel(upcomingReleases, upcomingConfig);
  }

  if (typeof window.initLazyImages === 'function') {
    window.initLazyImages(container);
  }
}


/**
 * Calculates live ticking countdown components for a target release date/timestamp
 * Pairs releaseDate (YYYY-MM-DD) with the configured studio drop hour (default 00:00:00 UTC)
 * and formats according to countdown configuration (units, colons, short, cardCountdownScope, countdownEnabled).
 */
function formatLiveCountdown(targetTimestamp, releaseDateStr = null, isNextImminent = false, customCfg = null) {
  const cfg = customCfg || window._activeUpcomingConfig || (window._upcomingCarouselState && window._upcomingCarouselState.config) || {};
  const countdownEnabled = cfg.countdownEnabled !== false;
  const format = cfg.countdownFormat || 'units';
  const cardScope = cfg.cardCountdownScope || 'all';

  let ts = typeof targetTimestamp === 'string' ? parseInt(targetTimestamp, 10) : targetTimestamp;
  if ((!ts || isNaN(ts)) && releaseDateStr) {
    const parts = String(releaseDateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (parts) ts = Date.parse(`${parts[1]}-${parts[2]}-${parts[3]}T00:00:00Z`);
    else ts = new Date(releaseDateStr).getTime();
  }
  if (!ts || isNaN(ts)) {
    return {
      text: 'Coming Soon',
      fullText: 'Coming Soon',
      headerClockText: 'Coming Soon',
      badgeClass: '',
      diffMs: null,
      isPast: false,
      isToday: false,
      isReleasingNow: false,
      isImminent: false
    };
  }

  const now = Date.now();
  const diffMs = ts - now;

  // Zero-State Transition: when timer hits 00:00:00 (or is within the 24h drop window)
  if (diffMs <= 0) {
    if (diffMs > -86400000) {
      return {
        text: '🎉 RELEASING NOW',
        fullText: '🎉 RELEASING NOW',
        headerClockText: '🎉 RELEASING NOW',
        badgeClass: 'today',
        diffMs,
        isPast: false,
        isToday: true,
        isReleasingNow: true,
        isImminent: true,
        days: 0, hours: 0, minutes: 0, seconds: 0
      };
    }
    return {
      text: '✓ JUST RELEASED',
      fullText: '✓ Released',
      headerClockText: '✓ Released',
      badgeClass: 'released',
      diffMs,
      isPast: true,
      isToday: false,
      isReleasingNow: false,
      isImminent: false,
      days: 0, hours: 0, minutes: 0, seconds: 0
    };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = n => String(n).padStart(2, '0');

  let clockStr = '';
  if (format === 'colons') {
    clockStr = days > 0
      ? `${pad(days)}:${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  } else if (format === 'short') {
    clockStr = days > 0
      ? `${pad(days)}d ${pad(hours)}h ${pad(minutes)}m`
      : `${pad(hours)}h ${pad(minutes)}m`;
  } else {
    clockStr = days > 0
      ? `${pad(days)}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
      : `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  }

  const headerClockText = clockStr;

  // Determine whether this card should display a live ticking clock or static day count
  const useStaticBadge = !countdownEnabled ||
    cardScope === 'static' ||
    (cardScope === 'next_only' && !isNextImminent) ||
    (cardScope === 'imminent_5d' && days > 5 && !isNextImminent);

  if (useStaticBadge) {
    const calendarDays = Math.max(1, Math.ceil(diffMs / 86400000));
    if (days === 0) {
      return {
        text: '⚡ RELEASING TODAY',
        fullText: clockStr,
        headerClockText,
        badgeClass: 'today',
        diffMs,
        isPast: false,
        isToday: true,
        isReleasingNow: false,
        isImminent: true,
        days, hours, minutes, seconds
      };
    } else if (calendarDays === 1) {
      return {
        text: '⚡ TOMORROW',
        fullText: clockStr,
        headerClockText,
        badgeClass: 'tomorrow',
        diffMs,
        isPast: false,
        isToday: false,
        isReleasingNow: false,
        isImminent: true,
        days, hours, minutes, seconds
      };
    } else if (calendarDays <= 5) {
      return {
        text: `🔥 IN ${calendarDays} DAYS`,
        fullText: clockStr,
        headerClockText,
        badgeClass: 'soon',
        diffMs,
        isPast: false,
        isToday: false,
        isReleasingNow: false,
        isImminent: true,
        days, hours, minutes, seconds
      };
    } else {
      return {
        text: `🗓️ IN ${calendarDays} DAYS`,
        fullText: clockStr,
        headerClockText,
        badgeClass: '',
        diffMs,
        isPast: false,
        isToday: false,
        isReleasingNow: false,
        isImminent: false,
        days, hours, minutes, seconds
      };
    }
  }

  if (days === 0) {
    return {
      text: `⏱️ ${clockStr}`,
      fullText: clockStr,
      headerClockText,
      badgeClass: 'today',
      diffMs,
      isPast: false,
      isToday: true,
      isReleasingNow: false,
      isImminent: true,
      days, hours, minutes, seconds
    };
  } else if (days === 1) {
    return {
      text: `⚡ ${clockStr}`,
      fullText: clockStr,
      headerClockText,
      badgeClass: 'tomorrow',
      diffMs,
      isPast: false,
      isToday: false,
      isReleasingNow: false,
      isImminent: true,
      days, hours, minutes, seconds
    };
  } else if (days <= 5 || isNextImminent) {
    return {
      text: `⏱️ ${clockStr}`,
      fullText: clockStr,
      headerClockText,
      badgeClass: 'soon',
      diffMs,
      isPast: false,
      isToday: false,
      isReleasingNow: false,
      isImminent: true,
      days, hours, minutes, seconds
    };
  } else {
    return {
      text: `🗓️ ${clockStr}`,
      fullText: clockStr,
      headerClockText,
      badgeClass: '',
      diffMs,
      isPast: false,
      isToday: false,
      isReleasingNow: false,
      isImminent: false,
      days, hours, minutes, seconds
    };
  }
}

/**
 * Selects the primary release for the Header Countdown Pill:
 * Prioritizes the next imminent future countdown (targetTimestamp > Date.now()),
 * or falls back to a release dropping today.
 */
function pickHeaderCountdownRelease(upcomingReleases = []) {
  if (!Array.isArray(upcomingReleases) || upcomingReleases.length === 0) return null;
  const now = Date.now();
  const nextFuture = upcomingReleases.find(r => {
    const ts = r.targetTimestamp || (r.releaseDate ? Date.parse(`${r.releaseDate}T00:00:00Z`) : 0);
    return ts > now;
  });
  if (nextFuture) return nextFuture;
  const releasingToday = upcomingReleases.find(r => {
    const ts = r.targetTimestamp || (r.releaseDate ? Date.parse(`${r.releaseDate}T00:00:00Z`) : 0);
    return (ts - now) <= 0 && (ts - now) > -86400000;
  });
  return releasingToday || upcomingReleases[0];
}

/**
 * Renders the full Upcoming Releases section wrapper (supports both populated track & Vault-Only empty state)
 */
function renderUpcomingSectionHtml(upcomingData = {}) {
  const upcomingReleases = Array.isArray(upcomingData.releases) ? upcomingData.releases : [];
  const upcomingConfig = upcomingData.config || window._activeUpcomingConfig || {};
  window._activeUpcomingConfig = { ...(window._activeUpcomingConfig || {}), ...upcomingConfig };

  const monochromeCovers = upcomingConfig.monochromeCovers !== undefined
    ? Boolean(upcomingConfig.monochromeCovers)
    : (localStorage.getItem('itc_upcoming_monochrome') === 'true');

  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('upcoming-monochrome-active', monochromeCovers);
  }

  const totalScraped = upcomingData.totalScraped || upcomingReleases.length;
  const vaultMatchCount = upcomingData.vaultMatchCount !== undefined
    ? upcomingData.vaultMatchCount
    : upcomingReleases.filter(r => r.in_archive).length;
  const isVaultOnly = Boolean(upcomingConfig.showOnlyVaultPerformers);
  const isAutoPlay = upcomingConfig.autoAdvance !== false;
  const speedSec = upcomingConfig.autoAdvanceSpeed || 5;
  const showHeaderCountdown = upcomingConfig.showHeaderCountdown !== false && upcomingConfig.countdownEnabled !== false;

  const headerTargetRelease = pickHeaderCountdownRelease(upcomingReleases);
  const headerCountdown = headerTargetRelease
    ? formatLiveCountdown(headerTargetRelease.targetTimestamp, headerTargetRelease.releaseDate, true, upcomingConfig)
    : null;
  const nextImminentId = headerTargetRelease ? headerTargetRelease.id : null;

  return `
    <section class="upcoming-carousel-section ${monochromeCovers ? 'is-monochrome' : ''}" id="upcomingSection">
      <div class="section-header upcoming-header">
        <div class="upcoming-title-group">
          <div class="upcoming-badge-pill">
            <span class="pulsing-dot"></span>
            <span>COMING SOON</span>
          </div>
          <h2 class="section-title">
            Upcoming Releases
            <span class="section-count">${isVaultOnly ? `Vault Performers (${upcomingReleases.length})` : `InTheCrack Schedule (${upcomingReleases.length})`}</span>
          </h2>
          ${showHeaderCountdown && headerTargetRelease && headerCountdown ? `
            <div class="upcoming-live-timer-pill" id="upcomingHeaderCountdownPill"
                 data-target-ts="${headerTargetRelease.targetTimestamp || ''}"
                 data-release-date="${escapeHtml(headerTargetRelease.releaseDate || '')}"
                 data-set-id="${escapeHtml(headerTargetRelease.id)}"
                 data-set-title="${escapeHtml(headerTargetRelease.title || '')}"
                 title="Live Studio Drop Countdown (${upcomingConfig.dropTimezoneMode === 'local' ? 'Local Drop' : `${String(upcomingConfig.dropHourUtc ?? 0).padStart(2, '0')}:00 UTC`})">
              <span class="timer-flame">⏱️</span>
              <span class="timer-sub">Next Release:</span>
              <span class="timer-model" id="upcomingHeaderTimerModel">${escapeHtml(headerTargetRelease.title)} (#${escapeHtml(headerTargetRelease.id)})</span>
              <span class="timer-sep" id="upcomingHeaderTimerSep">${headerCountdown.isReleasingNow ? '•' : 'in'}</span>
              <span class="timer-digits" id="upcomingHeaderTimerDigits">${escapeHtml(headerCountdown.headerClockText)}</span>
            </div>
          ` : ''}
        </div>

        <div class="upcoming-controls">
          <div class="upcoming-scope-pills" role="group" aria-label="Upcoming Releases Filter">
            <button type="button" class="upcoming-scope-pill ${!isVaultOnly ? 'active' : ''}" onclick="toggleUpcomingVaultOnly(false, event)" title="Show all scheduled InTheCrack drops">
              All Drops <span class="upcoming-pill-num">${totalScraped}</span>
            </button>
            <button type="button" class="upcoming-scope-pill ${isVaultOnly ? 'active' : ''}" onclick="toggleUpcomingVaultOnly(true, event)" title="Show only upcoming drops from performers already in your local vault">
              ★ In Vault <span class="upcoming-pill-num">${vaultMatchCount}</span>
            </button>
          </div>

          ${upcomingReleases.length > 0 ? `
            <div class="upcoming-nav-group">
              <button type="button" class="upcoming-nav-btn" id="upcomingPrevBtn" title="Previous Slide (Left Arrow)" aria-label="Previous">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"></polyline></svg>
              </button>
              <div class="upcoming-counter" id="upcomingCounter">1–${Math.min(4, upcomingReleases.length)} of ${upcomingReleases.length}</div>
              <button type="button" class="upcoming-nav-btn" id="upcomingNextBtn" title="Next Slide (Right Arrow)" aria-label="Next">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </button>
            </div>

            <button type="button" class="upcoming-autoplay-btn ${isAutoPlay ? 'active' : ''}" id="upcomingAutoPlayBtn" data-autoplay="${isAutoPlay ? 'true' : 'false'}" onclick="toggleUpcomingAutoPlay(event)" title="${isAutoPlay ? `Auto-Advancing every ${speedSec}s (Click to Pause)` : 'Auto-Advance Paused (Click to Resume)'}">
              <span class="autoplay-icon">${isAutoPlay ? '⏸' : '▶'}</span>
              <span class="autoplay-label">${isAutoPlay ? `${speedSec}s` : 'Paused'}</span>
            </button>
          ` : ''}

          <button type="button" class="upcoming-refresh-btn" id="upcomingRefreshBtn" onclick="handleRefreshUpcoming(event)" title="Refresh Live Schedule from InTheCrack">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
          </button>
        </div>
      </div>

      ${upcomingReleases.length > 0 ? `
        <div class="upcoming-carousel-viewport" id="upcomingViewport">
          <div class="upcoming-track" id="upcomingTrack">
            ${upcomingReleases.map((item, idx) => createUpcomingCardHtml(item, idx, item.id === nextImminentId)).join('')}
          </div>
        </div>

        <!-- Carousel Pagination Dots -->
        <div class="upcoming-dots" id="upcomingDots"></div>
      ` : `
        <div class="upcoming-empty-state">
          <div class="upcoming-empty-icon">🗓️</div>
          <div class="upcoming-empty-text">
            <strong>No upcoming drops match your "In Vault Performers Only" filter</strong>
            <span>There are currently ${totalScraped} scheduled studio releases queued on InTheCrack featuring new or unindexed performers.</span>
          </div>
          <button type="button" class="btn-primary" style="padding:8px 16px; font-size:12.5px;" onclick="toggleUpcomingVaultOnly(false, event)">
            Show All ${totalScraped} Scheduled Drops
          </button>
        </div>
      `}
    </section>
  `;
}

/**
 * Updates #upcomingSection in-place without reloading the entire Home page
 */
function updateUpcomingSectionDOM(upcomingData) {
  const existingSection = document.getElementById('upcomingSection');
  if (!existingSection) {
    if (state.currentRoute === '/' || state.currentRoute === '') {
      handleRoute();
    }
    return;
  }
  const newHtml = renderUpcomingSectionHtml(upcomingData);
  const wrapper = document.createElement('div');
  wrapper.innerHTML = newHtml.trim();
  const nextSection = wrapper.firstElementChild;
  if (nextSection) {
    existingSection.replaceWith(nextSection);
    const releases = Array.isArray(upcomingData.releases) ? upcomingData.releases : [];
    if (releases.length > 0) {
      initUpcomingCarousel(releases, upcomingData.config || {});
    }
  }
}

/**
 * Creates individual preview card for an upcoming scheduled release
 */
function createUpcomingCardHtml(item, idx, isNextImminent = false) {
  const liveState = formatLiveCountdown(item.targetTimestamp, item.releaseDate, isNextImminent);
  const countdownClass = liveState.badgeClass || '';
  const countdownText = liveState.text || item.countdownText || 'Coming Soon';

  const formattedDate = formatDate(item.releaseDate);
  const safeTitle = escapeHtml(item.title || `Release #${item.id}`);
  const safeImageUrl = escapeHtml(item.imageUrl || `/api/upcoming/image/${item.id}`);
  const safeRemoteUrl = escapeHtml(item.remoteImageUrl || `https://api.inthecrack.com/FileStore/images/coming_soon/${item.id}.jpg`);
  const safeAvatar = escapeHtml(item.model_avatar || '');

  const primaryHref = item.set_in_vault && item.set_slug
    ? `#/sets/${encodeURIComponent(item.set_slug)}`
    : (item.in_archive && item.model_slug
      ? `#/models/${encodeURIComponent(item.model_slug)}`
      : `#/sets?search=${encodeURIComponent(item.title || '')}`);

  const initials = (item.title || 'ITC')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('');

  const matchedModels = Array.isArray(item.models) && item.models.length > 0
    ? item.models
    : (item.in_archive && item.model_slug ? [{ name: item.model_name || item.title, slug: item.model_slug, country: item.model_country }] : []);

  const countryFlagHtml = item.model_country && typeof getCountryFlagImg === 'function'
    ? `<span class="upcoming-country-flag" title="${escapeHtml(item.model_country)}">${getCountryFlagImg(item.model_country, '16x12')}</span>`
    : '';

  return `
    <div class="upcoming-card upcoming-card-enter" data-idx="${idx}" data-set-id="${escapeHtml(item.id)}" style="--upcoming-idx: ${idx};" onanimationend="this.classList.remove('upcoming-card-enter')">
      <a href="${primaryHref}" class="upcoming-thumb-container" title="${safeTitle} — Set #${escapeHtml(item.id)} (${escapeHtml(formattedDate)})">
        <div class="upcoming-thumb-ambient" style="background-image: url('${safeImageUrl}');"></div>
        <img 
          src="${safeImageUrl}" 
          alt="${safeTitle}" 
          class="upcoming-thumb" 
          loading="lazy"
          onload="handleUpcomingThumbLoad(this)"
          onerror="handleUpcomingThumbError(this, '${safeRemoteUrl}', '${safeAvatar}')"
        >
        <div class="upcoming-thumb-fallback">
          <div class="upcoming-fallback-initials">${escapeHtml(initials)}</div>
          <div class="upcoming-fallback-sub">STUDIO TEASER #${escapeHtml(item.id)}</div>
        </div>
        <div class="upcoming-thumb-overlay"></div>
        <div class="upcoming-set-badge">SET #${escapeHtml(item.id)}</div>
        <div class="upcoming-countdown-badge ${countdownClass}"
             data-target-ts="${item.targetTimestamp || ''}"
             data-release-date="${escapeHtml(item.releaseDate || '')}"
             data-set-id="${escapeHtml(item.id)}"
             data-set-title="${safeTitle}"
             data-set-in-vault="${item.set_in_vault ? 'true' : 'false'}"
             data-imminent="${isNextImminent ? 'true' : 'false'}"
             data-countdown-state="${liveState.isReleasingNow ? 'releasing_now' : (liveState.isPast ? 'released' : 'counting')}"
             data-was-future="${liveState.diffMs !== null && liveState.diffMs > 0 ? 'true' : 'false'}">
          ${escapeHtml(countdownText)}
        </div>
      </a>

      <div class="upcoming-card-body">
        <div class="upcoming-card-meta">
          <div class="upcoming-model-header-row">
            <h3 class="upcoming-model-name" title="${safeTitle}">
              ${matchedModels.length > 0
                ? matchedModels.map(m => `<a href="#/models/${encodeURIComponent(m.slug)}" class="upcoming-model-link">${escapeHtml(m.name)}</a>`).join('<span class="card-model-sep"> &amp; </span>')
                : `<a href="${primaryHref}" class="upcoming-model-link">${safeTitle}</a>`
              }
            </h3>
            ${countryFlagHtml}
          </div>
          <div class="upcoming-date-row">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="upcoming-cal-icon">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            <span class="upcoming-date-val">${escapeHtml(formattedDate)}</span>
          </div>
        </div>

        <div class="upcoming-card-status" id="upcomingStatusChip_${escapeHtml(item.id)}">
          ${item.set_in_vault ? `
            <div class="upcoming-archive-chip in-vault">
              <span class="chip-dot"></span>
              <span>✓ Release Archived in Vault</span>
            </div>
          ` : item.in_archive ? `
            <div class="upcoming-archive-chip in-vault">
              <span class="chip-dot"></span>
              <span>⭐ In Vault: ${item.model_sets} ${item.model_sets === 1 ? 'Release' : 'Releases'}${item.model_rating ? ` • ★ ${Number(item.model_rating).toFixed(2)}` : ''}</span>
            </div>
          ` : `
            <div class="upcoming-archive-chip new-model">
              <span>✨ Debut Performer Drop</span>
            </div>
          `}
        </div>

        <div class="upcoming-actions-row" id="upcomingActionsRow_${escapeHtml(item.id)}">
          ${item.set_in_vault && item.set_slug ? `
            <a href="#/sets/${encodeURIComponent(item.set_slug)}" class="upcoming-card-btn primary">
              🎬 Open Release
            </a>
          ` : item.in_archive && item.model_slug ? `
            <a href="#/models/${encodeURIComponent(item.model_slug)}" class="upcoming-card-btn primary">
              👑 Performer Profile
            </a>
            <a href="#/sets?search=${encodeURIComponent(item.title)}" class="upcoming-card-btn secondary" title="Search Vault Sets for ${safeTitle}">
              🔍 Sets
            </a>
          ` : `
            <a href="#/sets?search=${encodeURIComponent(item.title)}" class="upcoming-card-btn primary" title="Search Vault Archive for ${safeTitle}">
              🔍 Search Vault
            </a>
          `}
          <a href="https://inthecrack.com/collection/${encodeURIComponent(item.id)}" target="_blank" rel="noopener noreferrer" class="upcoming-card-btn secondary upcoming-ext-btn" title="View Set #${escapeHtml(item.id)} on InTheCrack.com">
            ↗
          </a>
        </div>
      </div>
    </div>
  `;
}

/**
 * Zero-State Transition & Automatic Background Media Scan Mechanism:
 * Detects when an upcoming release countdown hits 00:00:00, changes badge text to '🎉 RELEASING NOW',
 * and triggers an automatic background scan of local media directories to see if the new set has been detected.
 */
const _zeroStateCheckedIds = new Set();
const _zeroStateScanningIds = new Set();

window.triggerUpcomingZeroStateScan = async function(setId, setTitle = '', badgeEl = null, manualRetry = false) {
  const key = String(setId || '');
  if (!key || _zeroStateScanningIds.has(key)) return;
  if (!manualRetry && _zeroStateCheckedIds.has(key)) return;

  _zeroStateCheckedIds.add(key);
  _zeroStateScanningIds.add(key);

  if (badgeEl) {
    badgeEl.textContent = '🎉 RELEASING NOW';
    badgeEl.className = 'upcoming-countdown-badge today';
    badgeEl.setAttribute('data-countdown-state', 'releasing_now');
  }

  const statusChipEl = document.getElementById(`upcomingStatusChip_${key}`);
  if (statusChipEl) {
    statusChipEl.innerHTML = `
      <div class="upcoming-archive-chip in-vault" style="border-color:rgba(56,189,248,0.45); background:rgba(56,189,248,0.12); color:var(--accent-cyan);">
        <span class="chip-dot" style="background:var(--accent-cyan); box-shadow:0 0 8px var(--accent-cyan);"></span>
        <span>🔍 Scanning local media directories for #${escapeHtml(key)}...</span>
      </div>
    `;
  }

  try {
    if (manualRetry) {
      showToast(`🔍 Scanning local media directories for Set #${key} (${setTitle || 'New Drop'})...`);
    } else {
      showToast(`🎉 Set #${key} (${setTitle || 'New Drop'}) hit 00:00:00! Scanning local media directories...`);
    }

    const scanRes = await API.checkUpcomingReleaseScan(key, setTitle);
    const detectedSet = scanRes && scanRes.detected && scanRes.set ? scanRes.set : null;
    const releaseObj = scanRes && scanRes.release ? scanRes.release : null;
    const isNowInVault = Boolean(detectedSet || (releaseObj && releaseObj.set_in_vault));
    const resolvedSlug = (detectedSet && detectedSet.slug) || (releaseObj && releaseObj.set_slug) || null;

    if (isNowInVault) {
      if (badgeEl) {
        badgeEl.setAttribute('data-set-in-vault', 'true');
      }
      const cardEl = document.querySelector(`.upcoming-card[data-set-id="${CSS.escape(key)}"]`);
      if (cardEl && resolvedSlug) {
        const thumbLink = cardEl.querySelector('.upcoming-thumb-container');
        if (thumbLink) thumbLink.setAttribute('href', `#/sets/${encodeURIComponent(resolvedSlug)}`);
      }
      if (statusChipEl) {
        statusChipEl.innerHTML = `
          <div class="upcoming-archive-chip in-vault">
            <span class="chip-dot"></span>
            <span>✓ Detected in Local Media &amp; Archived in Vault</span>
          </div>
        `;
      }
      const actionsRowEl = document.getElementById(`upcomingActionsRow_${key}`);
      if (actionsRowEl && resolvedSlug) {
        actionsRowEl.innerHTML = `
          <a href="#/sets/${encodeURIComponent(resolvedSlug)}" class="upcoming-card-btn primary">
            🎬 Open Release
          </a>
          <a href="https://inthecrack.com/collection/${encodeURIComponent(key)}" target="_blank" rel="noopener noreferrer" class="upcoming-card-btn secondary upcoming-ext-btn" title="View Set #${escapeHtml(key)} on InTheCrack.com">
            ↗
          </a>
        `;
      }
      if (window._upcomingCarouselState && Array.isArray(window._upcomingCarouselState.releases)) {
        const memItem = window._upcomingCarouselState.releases.find(r => String(r.id) === key);
        if (memItem) {
          memItem.set_in_vault = true;
          if (resolvedSlug) memItem.set_slug = resolvedSlug;
        }
      }
      showToast(`✓ Set #${key} (${setTitle}) detected in local media directories and indexed!`);
    } else {
      // Not yet found in local media folders; show status & allow re-scan or auto-retry
      if (statusChipEl) {
        const inArchivePerformer = releaseObj && releaseObj.in_archive;
        statusChipEl.innerHTML = `
          <div class="upcoming-archive-chip ${inArchivePerformer ? 'in-vault' : 'new-model'}"
               style="cursor:pointer;"
               title="Click to re-scan local media directories for Set #${escapeHtml(key)}"
               onclick="window.triggerUpcomingZeroStateScan('${escapeHtml(key)}', '${escapeHtml(setTitle)}', null, true)">
            <span class="chip-dot"></span>
            <span>📡 Local Media Scanned • Awaiting #${escapeHtml(key)} Folder (Click to Re-Scan)</span>
          </div>
        `;
      }
    }
  } catch (err) {
    console.warn('[Upcoming] Zero-state local media directory scan warning:', err.message);
  } finally {
    _zeroStateScanningIds.delete(key);
  }
};

/**
 * Interactive controller for Upcoming Releases Carousel
 * Supports responsive visible counts, sliding transitions, drag/touch gestures,
 * navigation buttons, dot indicators, pause-on-hover auto-advance, and live 1-second countdown ticker.
 */
let upcomingCarouselTimer = null;
let upcomingLiveClockTimer = null;
let upcomingCleanupFns = [];

function cleanupUpcomingCarousel() {
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.remove('upcoming-monochrome-active');
  }
  if (upcomingCarouselTimer) {
    clearInterval(upcomingCarouselTimer);
    upcomingCarouselTimer = null;
  }
  if (upcomingLiveClockTimer) {
    clearInterval(upcomingLiveClockTimer);
    upcomingLiveClockTimer = null;
  }
  if (upcomingCleanupFns.length > 0) {
    upcomingCleanupFns.forEach(fn => {
      try { fn(); } catch (e) {}
    });
    upcomingCleanupFns = [];
  }
}

function initUpcomingCarousel(releases, config = {}, initialIndex = 0) {
  cleanupUpcomingCarousel();

  window._activeUpcomingConfig = { ...(window._activeUpcomingConfig || {}), ...config };

  const monochromeCovers = window._activeUpcomingConfig.monochromeCovers !== undefined
    ? Boolean(window._activeUpcomingConfig.monochromeCovers)
    : (localStorage.getItem('itc_upcoming_monochrome') === 'true');

  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('upcoming-monochrome-active', monochromeCovers);
  }
  const sectionEl = document.getElementById('upcomingSection');
  if (sectionEl) {
    sectionEl.classList.toggle('is-monochrome', monochromeCovers);
  }

  const viewport = document.getElementById('upcomingViewport');
  const track = document.getElementById('upcomingTrack');
  const prevBtn = document.getElementById('upcomingPrevBtn');
  const nextBtn = document.getElementById('upcomingNextBtn');
  const counter = document.getElementById('upcomingCounter');
  const dotsContainer = document.getElementById('upcomingDots');

  if (!viewport || !track || releases.length === 0) return;

  // Live 1-Second State-Check & Countdown Ticker for Header Countdown Pill & Card Countdown Badges
  const tickUpcomingCountdowns = () => {
    if (!document.body.contains(track)) {
      if (upcomingLiveClockTimer) {
        clearInterval(upcomingLiveClockTimer);
        upcomingLiveClockTimer = null;
      }
      return;
    }

    const activeCfg = window._activeUpcomingConfig || config || {};
    const autoScanOnZero = activeCfg.autoScanOnZero !== false;

    // 1. Evaluate state-check & update all card countdown badges
    const badges = track.querySelectorAll('.upcoming-countdown-badge[data-target-ts]');
    badges.forEach(badge => {
      const ts = parseInt(badge.getAttribute('data-target-ts'), 10);
      const relDate = badge.getAttribute('data-release-date') || '';
      const isImminent = badge.getAttribute('data-imminent') === 'true';
      const wasFuture = badge.getAttribute('data-was-future') === 'true';
      const prevState = badge.getAttribute('data-countdown-state') || 'counting';
      const setInVault = badge.getAttribute('data-set-in-vault') === 'true';
      const setId = badge.getAttribute('data-set-id');
      const setTitle = badge.getAttribute('data-set-title') || '';

      const live = formatLiveCountdown(ts, relDate, isImminent, activeCfg);
      const nextState = live.isReleasingNow ? 'releasing_now' : (live.isPast ? 'released' : 'counting');

      // When countdown hits 00:00:00 (or is in Releasing Now zero-state), enforce '🎉 RELEASING NOW'
      const nextBadgeText = live.isReleasingNow ? '🎉 RELEASING NOW' : live.text;
      if (badge.textContent.trim() !== nextBadgeText) {
        badge.textContent = nextBadgeText;
      }
      badge.className = `upcoming-countdown-badge ${live.badgeClass || ''}`.trim();
      badge.setAttribute('data-countdown-state', nextState);

      // State-check trigger:
      // 1) Countdown just crossed 00:00:00 (from future/counting -> releasing_now), OR
      // 2) Release is currently in 'releasing_now' state, not yet in vault, and hasn't been background-scanned this session
      const hitZeroTransition = (wasFuture || prevState === 'counting') && live.isReleasingNow;
      const needsInitialZeroStateScan = live.isReleasingNow && !setInVault && !_zeroStateCheckedIds.has(String(setId));

      if ((hitZeroTransition || needsInitialZeroStateScan) && autoScanOnZero) {
        badge.setAttribute('data-was-future', 'false');
        window.triggerUpcomingZeroStateScan(setId, setTitle, badge, false);
      }
    });

    // 2. Update Header Countdown Pill & Settings Preview Pill
    const headerPill = document.getElementById('upcomingHeaderCountdownPill');
    if (headerPill) {
      const targetRel = pickHeaderCountdownRelease(releases);
      if (targetRel) {
        const liveHeader = formatLiveCountdown(targetRel.targetTimestamp, targetRel.releaseDate, true, activeCfg);
        const modelEl = document.getElementById('upcomingHeaderTimerModel');
        const sepEl = document.getElementById('upcomingHeaderTimerSep');
        const digitsEl = document.getElementById('upcomingHeaderTimerDigits');

        const expectedModel = `${targetRel.title} (#${targetRel.id})`;
        if (modelEl && modelEl.textContent !== expectedModel) {
          modelEl.textContent = expectedModel;
        }
        if (sepEl) {
          sepEl.textContent = liveHeader.isReleasingNow ? '•' : 'in';
        }
        const headerText = liveHeader.isReleasingNow ? '🎉 RELEASING NOW' : liveHeader.headerClockText;
        if (digitsEl && digitsEl.textContent !== headerText) {
          digitsEl.textContent = headerText;
        }
      }
    }

    if (document.getElementById('upcomingCountdownPreviewPill')) {
      window.updateUpcomingSettingsPreviewPill(activeCfg);
    }
  };

  tickUpcomingCountdowns();
  upcomingLiveClockTimer = setInterval(tickUpcomingCountdowns, 1000);

  let currentIndex = initialIndex || 0;
  let isHovered = false;

  window._upcomingCarouselState = {
    releases,
    config,
    currentIndex
  };

  function getInnerViewportWidth() {
    const style = window.getComputedStyle(viewport);
    const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    return Math.max(220, (viewport.clientWidth || window.innerWidth) - padX);
  }

  function getVisibleCount() {
    const width = viewport.clientWidth || window.innerWidth;
    if (width < 580) return 1;
    if (width < 940) return 2;
    if (width < 1320) return 3;
    return 4;
  }

  function getMaxIndex() {
    const visible = getVisibleCount();
    return Math.max(0, releases.length - visible);
  }

  function getCardMetrics() {
    const visible = getVisibleCount();
    const gap = 16;
    const innerWidth = getInnerViewportWidth();
    const cardWidth = Math.max(180, (innerWidth - (gap * (visible - 1))) / visible);
    return { visible, gap, cardWidth };
  }

  function updateLayout() {
    if (!document.body.contains(viewport)) {
      cleanupUpcomingCarousel();
      return;
    }
    const { cardWidth } = getCardMetrics();

    const cards = track.querySelectorAll('.upcoming-card');
    cards.forEach(c => {
      c.style.flex = `0 0 ${cardWidth}px`;
      c.style.maxWidth = `${cardWidth}px`;
    });

    renderDots();
    updatePosition();
  }

  function renderDots() {
    if (!dotsContainer) return;
    const maxIdx = getMaxIndex();
    const dotCount = maxIdx + 1;
    if (dotCount <= 1) {
      dotsContainer.innerHTML = '';
      return;
    }

    let dotsHtml = '';
    for (let i = 0; i <= maxIdx; i++) {
      dotsHtml += `<button type="button" class="upcoming-dot ${i === currentIndex ? 'active' : ''}" data-idx="${i}" title="Go to slide ${i + 1}" aria-label="Slide ${i + 1}"></button>`;
    }
    dotsContainer.innerHTML = dotsHtml;

    dotsContainer.querySelectorAll('.upcoming-dot').forEach(btn => {
      btn.addEventListener('click', (e) => {
        currentIndex = parseInt(e.currentTarget.dataset.idx, 10) || 0;
        updatePosition();
      });
    });
  }

  function updatePosition() {
    const maxIdx = getMaxIndex();
    if (currentIndex > maxIdx) currentIndex = maxIdx;
    if (currentIndex < 0) currentIndex = 0;

    if (window._upcomingCarouselState) {
      window._upcomingCarouselState.currentIndex = currentIndex;
    }

    const { visible, gap, cardWidth } = getCardMetrics();
    const offset = Math.round(currentIndex * (cardWidth + gap));

    track.style.transform = `translate3d(-${offset}px, 0, 0)`;

    // Update counter
    if (counter) {
      const start = currentIndex + 1;
      const end = Math.min(currentIndex + visible, releases.length);
      counter.textContent = `${start}–${end} of ${releases.length}`;
    }

    // Only disable prev/next when all cards fit in a single viewport (maxIdx === 0);
    // otherwise allow seamless looping at ends
    if (prevBtn) prevBtn.disabled = maxIdx === 0;
    if (nextBtn) nextBtn.disabled = maxIdx === 0;

    // Update dots
    if (dotsContainer) {
      dotsContainer.querySelectorAll('.upcoming-dot').forEach((d, idx) => {
        d.classList.toggle('active', idx === currentIndex);
      });
    }
  }

  function nextSlide() {
    const maxIdx = getMaxIndex();
    if (maxIdx <= 0) return;
    if (currentIndex >= maxIdx) {
      currentIndex = 0; // Loop back to start
    } else {
      currentIndex++;
    }
    updatePosition();
  }

  function prevSlide() {
    const maxIdx = getMaxIndex();
    if (maxIdx <= 0) return;
    if (currentIndex <= 0) {
      currentIndex = maxIdx; // Loop to end
    } else {
      currentIndex--;
    }
    updatePosition();
  }

  if (nextBtn) nextBtn.onclick = () => nextSlide();
  if (prevBtn) prevBtn.onclick = () => prevSlide();
  window.nextUpcomingSlide = nextSlide;
  window.prevUpcomingSlide = prevSlide;

  // Auto-advance slideshow with configurable speed and pause on hover
  const autoAdvance = config.autoAdvance !== false;
  const autoAdvanceSpeed = Math.max(2, Number(config.autoAdvanceSpeed) || 5) * 1000;

  if (autoAdvance && releases.length > getVisibleCount()) {
    upcomingCarouselTimer = setInterval(() => {
      if (!isHovered && document.visibilityState === 'visible') {
        nextSlide();
      }
    }, autoAdvanceSpeed);
  }

  viewport.onmouseenter = () => { isHovered = true; };
  viewport.onmouseleave = () => { isHovered = false; };

  // Touch Swipe & Mouse Drag Support
  let startX = 0;
  let isDragging = false;

  const onTouchStart = (e) => {
    if (e.touches && e.touches[0]) {
      startX = e.touches[0].clientX;
    }
  };
  const onTouchEnd = (e) => {
    if (e.changedTouches && e.changedTouches[0]) {
      const endX = e.changedTouches[0].clientX;
      const diff = startX - endX;
      if (Math.abs(diff) > 40) {
        if (diff > 0) nextSlide();
        else prevSlide();
      }
    }
  };
  const onMouseDown = (e) => {
    if (e.button !== 0 || e.target.closest('a') || e.target.closest('button')) return;
    startX = e.clientX;
    isDragging = true;
    track.style.cursor = 'grabbing';
  };
  const onMouseUp = (e) => {
    if (!isDragging) return;
    isDragging = false;
    track.style.cursor = '';
    const diff = startX - e.clientX;
    if (Math.abs(diff) > 50) {
      if (diff > 0) nextSlide();
      else prevSlide();
    }
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') {
      nextSlide();
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      prevSlide();
      e.preventDefault();
    }
  };

  let resizeTimeout;
  const onResize = () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(updateLayout, 80);
  };

  viewport.addEventListener('touchstart', onTouchStart, { passive: true });
  viewport.addEventListener('touchend', onTouchEnd, { passive: true });
  viewport.addEventListener('mousedown', onMouseDown);
  viewport.setAttribute('tabindex', '0');
  viewport.addEventListener('keydown', onKeyDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('resize', onResize);

  upcomingCleanupFns.push(() => {
    clearTimeout(resizeTimeout);
    viewport.removeEventListener('touchstart', onTouchStart);
    viewport.removeEventListener('touchend', onTouchEnd);
    viewport.removeEventListener('mousedown', onMouseDown);
    viewport.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('resize', onResize);
  });

  // Initial layout pass
  requestAnimationFrame(updateLayout);
  setTimeout(updateLayout, 60);
}

/**
 * Handle manual schedule refresh from InTheCrack
 */
async function handleRefreshUpcoming(event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const btn = event?.currentTarget || document.getElementById('upcomingRefreshBtn');
  if (btn) btn.classList.add('spinning');

  try {
    showToast('Syncing live upcoming schedule from InTheCrack...');
    const result = await API.refreshUpcoming();
    if (result && Array.isArray(result.releases)) {
      if (result.releases.length > 0) {
        showToast(`✓ Upcoming schedule synced! (${result.releases.length} scheduled drops)`);
      } else {
        showToast('✓ Upcoming schedule is up to date.');
      }
      if (result.config) window.syncUpcomingPrefsUI(result.config);
      if (document.getElementById('upcomingSection')) {
        updateUpcomingSectionDOM(result);
      } else if (state.currentRoute === '/' || state.currentRoute === '') {
        handleRoute();
      }
    }
  } catch (err) {
    console.error('Failed to refresh upcoming:', err);
    showToast('Could not refresh upcoming schedule: ' + err.message);
  } finally {
    if (btn) btn.classList.remove('spinning');
  }
}

/**
 * 2. Featured View - Performers with Most Releases Leaderboard & #1 Spotlight
 */
/**
 * Helper to render consistent spotlight showcase card for top featured stars
 */
function renderFeaturedSpotlightCard(m, rank) {
  const mSets = m.recent_sets || [];
  const rankClass = `rank-${rank}`;
  const isMissing = Boolean(m.is_missing);
  
  let rankIcon = '★';
  let rankLabel = `#${rank} Featured Performer`;
  if (rank === 1) {
    rankIcon = '👑';
    rankLabel = '#1 Most Featured Performer';
  } else if (rank === 2) {
    rankIcon = '🥈';
    rankLabel = '#2 Featured Performer';
  } else if (rank === 3) {
    rankIcon = '🥉';
    rankLabel = '#3 Featured Performer';
  }

  return `
    <div class="featured-spotlight-card ${rankClass} ${isMissing ? 'is-missing missing-spotlight' : ''}">
      <img src="${m.banner_url || m.avatar_url || '/assets/demo/banners/default.webp'}" alt="${m.name}" class="featured-spotlight-banner-bg" loading="lazy">
      <div class="featured-spotlight-tint"></div>
      <div class="featured-spotlight-body">
        <div class="featured-spotlight-top-badge ${rankClass}">
          <span>${rankIcon}</span>
          <span>${rankLabel}</span>
        </div>

        <div class="featured-spotlight-profile-row">
          <div class="featured-spotlight-avatar-box ${rankClass} ${m.deathdate ? 'deceased' : ''}">
            <img src="${m.avatar_url || '/assets/demo/avatars/default.webp'}" alt="${m.name}" class="featured-spotlight-avatar ${m.deathdate ? 'deceased-monochrome' : ''}" loading="lazy">
          </div>

          <div class="featured-spotlight-details">
            <h2 class="featured-spotlight-name">${m.name}</h2>
            <div class="featured-spotlight-meta-row">
              <span class="model-meta-country clickable" onclick="filterByPerformerCountry('${(m.country || 'International').replace(/'/g, "\\'")}', event)" title="Filter directory by ${m.country || 'International'}">
                ${getCountryFlagImg(m.country || 'International', '18x14')}
                <span style="font-weight:600; color:#fff;">${m.country || 'International'}</span>
              </span>
              ${m.birthdate && calculateAge(m.birthdate, m.deathdate) !== null ? `
                <span>•</span>
                <span>${m.deathdate ? `🕊️ ${formatDate(m.birthdate)} – ${formatDate(m.deathdate)} (Aged ${calculateAge(m.birthdate, m.deathdate)})` : `🎂 Born: ${formatDate(m.birthdate)} (${calculateAge(m.birthdate)} years)`}</span>
              ` : ''}
              ${m.measurements ? `
                <span>•</span>
                <span>📏 ${m.measurements}</span>
              ` : ''}
            </div>

            <p class="featured-spotlight-bio">${m.bio || 'Resident studio star featured across exclusive photo sets and 4K cinema releases.'}</p>

            <div class="featured-spotlight-stats-strip">
              <div class="featured-spotlight-stat-box ${rankClass}">
                <span class="stat-val">${m.set_count || 0}</span>
                <span class="stat-lbl">Catalog Releases</span>
              </div>
              <div class="featured-spotlight-stat-box">
                <span class="stat-val">${m.total_photos ? Number(m.total_photos).toLocaleString() : '0'}</span>
                <span class="stat-lbl">Ultra-HD Stills</span>
              </div>
              ${m.total_video_duration ? `
                <div class="featured-spotlight-stat-box">
                  <span class="stat-val">${formatDuration(m.total_video_duration)}</span>
                  <span class="stat-lbl">4K Cinema Footage</span>
                </div>
              ` : ''}
            </div>

            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
              <a href="#/models/${m.slug}" class="btn-primary">
                View ${m.name}'s Complete Archive &rarr;
              </a>
              <button class="btn-secondary" style="border-color:rgba(245, 158, 11, 0.5); color:#fbbf24; font-weight:700;" onclick="openPerformerCertificateModal('${m.slug}')" title="Generate Official #${rank} Featured Star Hall of Fame Award Certificate">
                🏆 #${rank} Award Certificate
              </button>
              <button class="btn-secondary" style="border-color:rgba(0, 229, 255, 0.35); color:#38bdf8;" onclick="openPerformerIdCardModal('${m.slug}')" title="Generate VIP Studio ID / Work Card">
                🪪 Studio ID
              </button>
              <button class="btn-secondary" style="border-color:rgba(244, 63, 94, 0.45); color:#fb7185;" onclick="openPerformerMagazineModal('${m.slug}')" title="Generate Luxury Editorial Magazine Cover">
                📰 Magazine Cover
              </button>
              <button class="btn-secondary" onclick="openPerformerCvModal('${m.slug}', 'comp-card')" title="Generate Talent CV & Comp Card">
                📄 Talent CV
              </button>
              <button class="btn-secondary" onclick="toggleFavoriteModel('${m.id}', event)">
                ${isFavoriteModel(m.id) ? '★ In Favorites' : '☆ Add to Favorites'}
              </button>
            </div>
          </div>
        </div>

        ${mSets.length > 0 ? `
          <div style="margin-top: 14px; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 18px;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
              <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: var(--text-dim);">
                Recent Spotlight Releases <span style="color: var(--text-secondary); font-weight: 600;">(${Math.min(mSets.length, 16)}${(m.set_count || 0) > 16 ? ` of ${m.set_count}` : ''})</span>
              </div>
              <a href="#/models/${m.slug}" style="font-size: 11.5px; font-weight: 700; color: var(--accent-cyan, #00e5ff); text-decoration: none;">
                Explore All ${m.set_count || mSets.length} Releases &rarr;
              </a>
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px;">
              ${mSets.slice(0, 16).map(s => `
                <a href="#/sets/${s.slug}" style="position:relative; aspect-ratio:16/10; border-radius:var(--radius-sm); overflow:hidden; border:1px solid var(--border-light); background:#0c0d12; display:block; transition:transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;" title="${escapeHtml(s.title || '')}" onmouseover="this.style.borderColor='var(--accent-gold)'; this.style.transform='translateY(-2px) scale(1.03)'; this.style.boxShadow='0 8px 20px rgba(0,0,0,0.55)';" onmouseout="this.style.borderColor='var(--border-light)'; this.style.transform='none'; this.style.boxShadow='none';">
                  <img src="${s.cover_image}" alt="${escapeHtml(s.title || '')}" style="width:100%; height:100%; object-fit:cover; object-position:center 20%; display:block;" loading="lazy">
                  <div style="position:absolute; inset:auto 0 0 0; padding:16px 7px 5px; background:linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.45) 60%, transparent 100%); display:flex; align-items:center; justify-content:space-between; gap:6px; pointer-events:none;">
                    <span style="font-size:10.5px; font-weight:700; color:#f1f5f9; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${s.set_number ? '#' + s.set_number : escapeHtml(s.title || '')}</span>
                    <span style="background:rgba(0,0,0,0.75); border:1px solid rgba(255,255,255,0.14); font-size:9.5px; font-weight:700; padding:1px 5px; border-radius:3px; color:#fff; flex-shrink:0;">${(s.type === 'video' || s.type === 'hybrid' || s.video_duration > 0) ? '▶ 4K' : ('📷 ' + (s.photo_count || ''))}</span>
                  </div>
                </a>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

/**
 * 2. Featured View - Top 5 Performers by Most Releases with Consistent Spotlight Cards
 */
async function renderFeatured(container) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading Featured Stars...</p></div>';

  const [models, stats] = await Promise.all([
    API.getModels({ sortBy: 'sets' }),
    API.getStats()
  ]);

  if (!models || models.length === 0) {
    container.innerHTML = `
      <div class="loader-container">
        <h2>No Performers Found</h2>
        <p>Performers will automatically appear as media sets are scanned into your library.</p>
        <button onclick="triggerScan()" class="btn-primary" style="margin-top:20px;">Scan Media Folder</button>
      </div>
    `;
    return;
  }

  // Filter performers with at least 1 release and limit to Top 5
  const activeModels = models.filter(m => (m.set_count || 0) > 0);
  const topFive = (activeModels.length > 0 ? activeModels : models).slice(0, 5);

  const isFeaturedEmpty = topFive.length > 0 && Boolean(topFive[0].is_missing);

  const emptyFeaturedBannerHtml = isFeaturedEmpty ? `
    <div class="empty-library-grayscale-banner">
      <div class="el-icon">⭐</div>
      <div class="el-content">
        <div class="el-title">
          <span>Featured Stars Leaderboard Preview (Grayscale)</span>
          <span class="badge-type badge-missing" style="font-size:0.7rem; padding:2px 8px;">0 Performers in Vault</span>
        </div>
        <div class="el-desc">No local media folder has been mounted yet. All-time studio headliners are displayed in grayscale preview mode ranked by official catalog releases. Mount your media folder in Settings to unlock full color profiles.</div>
      </div>
      <div class="el-actions">
        <button onclick="openSettingsModal(); if(window.switchSettingsTab) window.switchSettingsTab('storage');" class="btn-primary btn-sm">📁 Mount Media Folder</button>
        <button onclick="triggerScan()" class="btn-secondary btn-sm">🔄 Scan Library</button>
      </div>
    </div>
  ` : '';

  container.innerHTML = `
    ${emptyFeaturedBannerHtml}

    <!-- Featured Page Header -->
    <div class="page-header" style="margin-bottom: 32px;">
      <div>
        <h1 class="page-title">Featured Stars</h1>
        <p class="page-subtitle">The top 5 resident studio headliners ranked by exclusive catalog releases, photo stills, and cinema footage.</p>
      </div>
      <div class="header-actions" style="display:flex; gap:10px; align-items:center;">
        <button type="button" class="btn-secondary" style="padding:8px 16px; font-size:12.5px; font-weight:700; border-color:rgba(245, 158, 11, 0.5); color:#fbbf24;" onclick="openPerformerCertificateModal('${topFive[0]?.slug || ''}')">
          🏆 Top 5 Hall of Fame Certificates
        </button>
        <a href="#/models" class="filter-pill">Alphabetical Directory (${models.length}) &rarr;</a>
      </div>
    </div>

    <!-- Top 5 Consistent Showcase Cards -->
    <div class="featured-showcase-list">
      ${topFive.map((m, idx) => renderFeaturedSpotlightCard(m, idx + 1)).join('')}
    </div>

    <!-- Explore All Performers Callout -->
    <div style="text-align:center; padding:36px 20px 48px; border-top:1px solid rgba(255,255,255,0.06); margin-top:20px;">
      <h3 style="font-size:20px; font-weight:800; color:#fff; margin-bottom:8px;">Discover the Complete Resident Roster</h3>
      <p style="color:var(--text-dim); font-size:14px; margin-bottom:20px;">Explore all ${models.length} resident performers across all studio collections.</p>
      <a href="#/models" class="btn-primary" style="display:inline-block; padding:12px 28px; font-size:14px;">
        Browse All Performers in Directory &rarr;
      </a>
    </div>
  `;
}

/**
 * Helper to construct Sets catalog URLs with preserved and updated filters
 */
function getSetFilterUrl(overrides = {}) {
  const hash = window.location.hash.slice(1) || '/sets';
  const urlParts = hash.split('?');
  const basePath = (urlParts[0] || '/sets').toLowerCase();
  const params = new URLSearchParams(urlParts[1] || '');

  const isLesbianBase = basePath === '/lesbian' || basePath === '/collections/7' || basePath === '/collection/7';
  if (isLesbianBase && !('tag' in overrides) && !params.has('tag')) {
    params.set('tag', 'lesbian');
  }

  for (const [k, v] of Object.entries(overrides)) {
    if (v === null || v === undefined || v === 'all' || v === '') {
      params.delete(k);
    } else {
      params.set(k, v);
    }
  }

  if (isLesbianBase && params.get('tag') === 'lesbian' && !('tag' in overrides)) {
    params.delete('tag');
    const qs = params.toString();
    return `#/lesbian${qs ? '?' + qs : ''}`;
  }

  const qs = params.toString();
  return `#/sets${qs ? '?' + qs : ''}`;
}

window.setReleaseYear = function(year) {
  state.setFilterYear = year;
  window.location.hash = getSetFilterUrl({ year: year === 'all' ? null : year });
};

window.setSetSort = function(sort) {
  state.setSortBy = sort;
  const updates = { sort };
  if (sort !== 'country') {
    updates.country = null;
    state.setFilterCountry = 'all';
  }
  window.location.hash = getSetFilterUrl(updates);
};

window.clearSetSearch = function() {
  state.setSearchQuery = '';
  window.location.hash = getSetFilterUrl({ search: null });
};

window.toggleSetCountryFilter = function(country) {
  const current = (state.setFilterCountry || 'all').toLowerCase();
  const next = current === country.toLowerCase() ? null : country;
  state.setFilterCountry = next || 'all';
  window.location.hash = getSetFilterUrl({ country: next });
};

window.clearSetCountryFilter = function() {
  state.setFilterCountry = 'all';
  window.location.hash = getSetFilterUrl({ country: null });
};

window.resetSetFilters = function() {
  state.setFilterYear = 'all';
  state.setSearchQuery = '';
  state.setFilterCountry = 'all';
  const hash = window.location.hash.slice(1) || '/sets';
  const urlParts = hash.split('?');
  const basePath = (urlParts[0] || '/sets').toLowerCase();
  const params = new URLSearchParams(urlParts[1] || '');
  const type = params.get('type');
  if (basePath === '/lesbian' || basePath === '/collections/7' || basePath === '/collection/7') {
    window.location.hash = type ? `#/lesbian?type=${type}` : `#/lesbian`;
    return;
  }
  window.location.hash = type ? `#/sets?type=${type}` : `#/sets`;
};

/**
 * 2. Sets Listing View (with Year Jump Bar, Search & Tag Filters)
 */
async function renderSets(container, typeFilter = null, search = '', tagFilter = null, yearFilter = 'all', sortBy = 'newest', countryFilter = 'all') {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading studio archive...</p></div>';

  if (window.setsScrollObserver) {
    window.setsScrollObserver.disconnect();
    window.setsScrollObserver = null;
  }

  state.setTypeFilter = typeFilter;
  state.setTagFilter = tagFilter;
  state.setFilterYear = yearFilter;
  state.setSortBy = sortBy;
  state.setSearchQuery = search;
  state.setFilterCountry = countryFilter;

  const shouldShowGaps = Boolean(state.showMissingSets);
  let scope = state.catalogScope || 'vault';
  if (!shouldShowGaps) scope = 'vault';

  let sets = [];
  let totalSetsCount = 0;
  let hasMore = false;
  let countVault = 0;
  let countMissing = 0;
  let countAll = 0;
  let setsData = null;
  let missingData = null;
  let allTags = [];
  let yearStats = [];
  let countriesData = [];

  const fs = window.filterState || {};
  const activeCountry = (fs.country && fs.country !== 'all') ? fs.country : (countryFilter !== 'all' ? countryFilter : undefined);
  const facetQuery = {
    minRating: fs.minRating || undefined,
    maxRating: fs.maxRating || undefined,
    minAge: fs.minAge || undefined,
    maxAge: fs.maxAge || undefined,
    cast: fs.cast && fs.cast !== 'all' ? fs.cast : undefined,
    regionId: fs.regionId && fs.regionId !== 'all' ? fs.regionId : undefined,
    country: activeCountry,
    resolution: fs.resolution && fs.resolution !== 'all' ? fs.resolution : undefined,
    tags: fs.tags && fs.tags.length > 0 ? fs.tags : undefined,
    tagMode: fs.tagMode || 'and'
  };

  if (scope === 'unified') {
    const promises = [
      API.getUnifiedSets({
        type: typeFilter,
        search,
        tag: tagFilter,
        year: yearFilter !== 'all' ? yearFilter : undefined,
        country: activeCountry,
        sortBy,
        limit: 36,
        offset: 0,
        ...facetQuery
      }),
      API.getTags(),
      API.getYears({ type: typeFilter, tag: tagFilter, lesbian: (tagFilter && tagFilter.toLowerCase() === 'lesbian'), scope }),
      API.getCountries().catch(() => [])
    ];

    const [unifiedData, tags, years, countries] = await Promise.all(promises);
    allTags = tags;
    yearStats = years;
    countriesData = countries;
    sets = unifiedData.sets || [];
    totalSetsCount = unifiedData.total || 0;
    hasMore = Boolean(unifiedData.hasMore);
    countVault = unifiedData.localCount || 0;
    countMissing = unifiedData.missingCount || 0;
    countAll = unifiedData.total || 0;
    setsData = { total: countVault, sets };
    missingData = { total: countMissing };
  } else if (scope === 'missing') {
    const promises = [
      API.getMissingSets({
        type: typeFilter,
        search,
        tag: tagFilter,
        year: yearFilter !== 'all' ? yearFilter : undefined,
        country: activeCountry,
        sortBy,
        limit: 36,
        offset: 0,
        ...facetQuery
      }),
      API.getSets({
        type: typeFilter,
        search,
        tag: tagFilter,
        year: yearFilter !== 'all' ? yearFilter : undefined,
        country: activeCountry,
        sortBy,
        limit: 1,
        offset: 0,
        includeTotal: true,
        ...facetQuery
      }),
      API.getTags(),
      API.getYears({ type: typeFilter, tag: tagFilter, lesbian: (tagFilter && tagFilter.toLowerCase() === 'lesbian'), scope }),
      API.getCountries().catch(() => [])
    ];

    const [mResult, sResult, tags, years, countries] = await Promise.all(promises);
    missingData = mResult;
    setsData = sResult;
    allTags = tags;
    yearStats = years;
    countriesData = countries;
    sets = missingData.sets || [];
    totalSetsCount = missingData.total || 0;
    hasMore = Boolean(missingData.hasMore);
    countVault = setsData.total || 0;
    countMissing = missingData.total || 0;
    countAll = countVault + countMissing;
  } else {
    const promises = [
      API.getSets({
        type: typeFilter,
        search,
        tag: tagFilter,
        year: yearFilter !== 'all' ? yearFilter : undefined,
        country: activeCountry,
        sortBy,
        limit: 36,
        offset: 0,
        includeTotal: true,
        ...facetQuery
      }),
      API.getMissingSets({
        type: typeFilter,
        search,
        tag: tagFilter,
        year: yearFilter !== 'all' ? yearFilter : undefined,
        country: activeCountry,
        sortBy,
        limit: 1,
        offset: 0,
        ...facetQuery
      }).catch(() => ({ sets: [], total: 0 })),
      API.getTags(),
      API.getYears({ type: typeFilter, tag: tagFilter, lesbian: (tagFilter && tagFilter.toLowerCase() === 'lesbian'), scope }),
      API.getCountries().catch(() => [])
    ];

    const [sResult, mResult, tags, years, countries] = await Promise.all(promises);
    setsData = sResult;
    missingData = mResult;
    allTags = tags;
    yearStats = years;
    countriesData = countries;
    sets = Array.isArray(setsData) ? setsData : (setsData.sets || []);
    totalSetsCount = (setsData && typeof setsData.total === 'number') ? setsData.total : sets.length;
    hasMore = Boolean(setsData && setsData.hasMore);
    countVault = setsData.total || 0;
    countMissing = missingData.total || 0;
    countAll = countVault + countMissing;
  }

  const setsCountryCounts = {};
  if (Array.isArray(countriesData)) {
    countriesData.forEach(item => {
      if (item.country) {
        setsCountryCounts[item.country] = item.set_count || item.count || 0;
      }
    });
  }

  window.currentSetsList = sets;
  window.currentSetsTotal = totalSetsCount;
  window.currentSetsHasMore = hasMore;
  window.currentSetsOffset = sets.length;
  window.currentSetsLoading = false;

  const topTags = (allTags || []).slice(0, 16);

  // Generate Year Range (from current/latest 2026 all the way back to studio founding year 2001/2003)
  const currentYear = new Date().getFullYear();
  const dbYears = (yearStats || []).map(y => String(y.year)).filter(Boolean);
  const yearSet = new Set(dbYears);

  const isLesbianFilter = Boolean(tagFilter && (tagFilter.toLowerCase() === 'lesbian' || tagFilter.toLowerCase() === 'duo' || tagFilter.toLowerCase() === 'trio'));
  const earliestFoundingYear = isLesbianFilter ? 2003 : 2001;

  for (let y = Math.max(currentYear, 2026); y >= earliestFoundingYear; y--) {
    yearSet.add(String(y));
  }
  const availableYears = Array.from(yearSet).sort((a, b) => b.localeCompare(a));

  const yearCountMap = {};
  (yearStats || []).forEach(y => {
    yearCountMap[String(y.year)] = y.count;
  });



  const pageTitle = search 
    ? `Search results for "${search}"` 
    : isLesbianFilter
      ? 'Lesbian & Multi-Performer Collection'
      : tagFilter 
        ? `Releases tagged #${tagFilter}` 
        : typeFilter === 'photo' 
          ? 'Ultra-HD Photo Sets Catalog' 
          : typeFilter === 'video' 
            ? 'Cinema 4K Video Archive' 
            : (scope === 'missing' ? 'Missing InTheCrack Releases' : (scope === 'unified' ? 'Unified Official Archive' : 'All Studio Media Sets'));

  const pageDesc = isLesbianFilter
    ? 'Automatically indexing all studio releases featuring 2 or more performers.'
    : scope === 'missing'
      ? 'Official InTheCrack catalog releases not yet archived locally, presented in grayscale with authentic metadata.'
      : (typeFilter === 'photo'
        ? 'High-resolution photo galleries and still captures filtered by release year, model, or tags.'
        : typeFilter === 'video'
          ? 'Cinema-grade 4K 60fps video releases and extended studio features filtered by release year.'
          : 'Comprehensive studio archive of photo sets and video releases organized by release year.');

  container.innerHTML = `
    <!-- Catalog Header Banner -->
    <section class="models-header-banner" style="margin-bottom: 24px;">
      <div class="models-header-content">
        <div class="models-title-group">
          <h1>
            <span>${pageTitle}</span>
            <span class="logo-badge">${scope === 'missing' ? 'UNARCHIVED' : (scope === 'unified' ? 'UNIFIED' : (typeFilter === 'photo' ? 'STILLS' : typeFilter === 'video' ? '4K 60FPS' : 'VAULT'))}</span>
          </h1>
          <p class="models-title-desc">${pageDesc}</p>
        </div>

        <div class="models-header-stats">
          <div class="model-header-stat-box">
            <div class="num" id="headerSetsTotalCount">${totalSetsCount}</div>
            <div class="lbl">${scope === 'missing' ? 'Missing Releases' : (scope === 'unified' ? 'Unified Releases' : (yearFilter !== 'all' ? `Releases in ${yearFilter}` : 'Available Releases'))}</div>
          </div>
          ${yearFilter !== 'all' ? `
            <div class="model-header-stat-box">
              <div class="num" style="color:var(--accent-ruby);">${yearFilter}</div>
              <div class="lbl">Filter Year</div>
            </div>
          ` : `
            <div class="model-header-stat-box">
              <div class="num">${availableYears.length}</div>
              <div class="lbl">Archive Years</div>
            </div>
          `}
        </div>
      </div>
    </section>

    <!-- Toolbar: Search, Type Pills, Sort & Year Jump Bar -->
    <div class="sets-toolbar">
      <div class="sets-toolbar-row">
        <!-- Live Search -->
        <div class="sets-search-wrap">
          <svg class="sets-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="setSearchInput" class="sets-search-input" placeholder="Search title, performer, tags..." value="${search || ''}">
          ${search ? `<button class="sets-search-clear" onclick="clearSetSearch()">&times;</button>` : ''}
        </div>

        <!-- Filter Pills & Sort Selector -->
        <div class="sets-toolbar-controls">
          <!-- Acquisition Availability Filter (All Sets | Available Sets | Missing Sets) -->
          <div class="acquisition-filter-group" role="group" aria-label="Acquisition Availability Scope Filter">
            <div class="acquisition-pills-wrap">
              <button type="button" class="acquisition-pill ${scope === 'unified' ? 'active' : ''}" onclick="switchCatalogScope('unified')" title="Show all catalog releases (vault archived + missing gaps)">
                <span class="acquisition-pill-icon">🌐</span>
                <span>All Sets</span>
                <span class="acquisition-pill-count">${countAll}</span>
              </button>
              <button type="button" class="acquisition-pill ${scope === 'vault' ? 'active' : ''}" onclick="switchCatalogScope('vault')" title="Show only sets available in your local media vault">
                <span class="acquisition-pill-icon">🏛️</span>
                <span>Available Sets</span>
                <span class="acquisition-pill-count">${countVault}</span>
              </button>
              <button type="button" class="acquisition-pill acquisition-pill-missing ${scope === 'missing' ? 'active' : ''}" onclick="switchCatalogScope('missing')" title="Show only unarchived sets missing from your library to prioritize acquisition">
                <span class="acquisition-pill-icon">⚠️</span>
                <span>Missing Sets</span>
                <span class="acquisition-pill-count">${countMissing}</span>
              </button>
            </div>
          </div>

          <!-- Advanced Discovery Filters Trigger Button -->
          <button type="button" class="btn-filter-trigger ${(window.getActiveFiltersCount && window.getActiveFiltersCount() > 0) ? 'has-active-filters' : ''}" id="filterDrawerTriggerBtn" onclick="openFilterDrawer()" title="Open Advanced Multi-Facet Filter Drawer">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px; height:14px;">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
            </svg>
            <span>Filters</span>
            ${(window.getActiveFiltersCount && window.getActiveFiltersCount() > 0) ? `<span class="filter-badge-count">${window.getActiveFiltersCount()}</span>` : ''}
          </button>

          <div class="sets-select-wrap">
            <span>Sort by:</span>
            <select class="sets-sort-select" onchange="setSetSort(this.value)">
              <option value="newest" ${sortBy === 'newest' ? 'selected' : ''}>Newest First</option>
              <option value="oldest" ${sortBy === 'oldest' ? 'selected' : ''}>Oldest First</option>
              <option value="shoot_date" ${sortBy === 'shoot_date' ? 'selected' : ''}>🎬 Production Shoot Date (Newest)</option>
              <option value="shoot_date_asc" ${sortBy === 'shoot_date_asc' ? 'selected' : ''}>🎬 Production Shoot Date (Oldest)</option>
              <option value="user_rating" ${(sortBy === 'user_rating' || sortBy === 'userRating') ? 'selected' : ''}>★ My Star Rating (Highest First)</option>
              <option value="country" ${sortBy === 'country' ? 'selected' : ''}>🌍 Nationality / Origin</option>
              <option value="rating" ${sortBy === 'rating' ? 'selected' : ''}>Highest Studio Rating</option>
              <option value="views" ${sortBy === 'views' ? 'selected' : ''}>Most Views</option>
              <option value="title" ${sortBy === 'title' ? 'selected' : ''}>Title (A → Z)</option>
              ${typeFilter === 'photo' ? `<option value="photos" ${sortBy === 'photos' ? 'selected' : ''}>Most Stills</option>` : ''}
            </select>
          </div>
        </div>
      </div>

      <!-- Year Quick Jump Bar (Release Years) -->
      <div class="year-jump-bar">
        <span class="alphabet-jump-label">Release Year:</span>
        <button class="year-btn ${yearFilter === 'all' ? 'active' : ''}" onclick="setReleaseYear('all')">ALL</button>
        ${availableYears.map(yr => {
          const count = yearCountMap[yr];
          const hasSets = Boolean(count && count > 0);
          return `
            <button class="year-btn ${yearFilter === yr ? 'active' : ''}" onclick="setReleaseYear('${yr}')" title="${hasSets ? `${count} releases in ${yr}` : `Filter by ${yr}`}">
              ${yr}
            </button>
          `;
        }).join('')}
      </div>

      <!-- Popular Tags Sub-row -->
      ${topTags.length > 0 ? `
        <div class="catalog-tags-subbar">
          <span class="alphabet-jump-label">Tags:</span>
          <div class="catalog-tags-tray">
            <a href="${getSetFilterUrl({ tag: null })}" class="catalog-tag-filter ${!tagFilter ? 'active' : ''}">All</a>
            ${topTags.map(t => {
              const isActive = tagFilter === t.slug || tagFilter === t.name;
              return `
                <a href="${getSetFilterUrl({ tag: isActive ? null : (t.slug || t.name) })}" class="catalog-tag-filter ${isActive ? 'active' : ''}">
                  #${t.name} <span style="opacity:0.6; font-size:10px;">(${t.set_count})</span>
                </a>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <!-- InTheCrack Signature Nationality Picker Bar for Sets (Visible when sorting by nationality or country filtered) -->
      ${(sortBy === 'country' || (countryFilter && countryFilter !== 'all')) ? `
        <div style="margin-top: 14px;">
          ${createInTheCrackNationalityPickerHtml({
            activeCountry: countryFilter,
            countryCounts: setsCountryCounts,
            onSelectFnName: 'toggleSetCountryFilter',
            onClearFnName: 'clearSetCountryFilter',
            idPrefix: 'sets',
            title: 'FILTER RELEASES BY NATIONALITY:'
          })}
        </div>
      ` : ''}
    </div>

    <!-- Active Filter Chips Ribbon (Multi-Facet Discovery) -->
    <div id="activeFilterChipsRibbon" class="filter-chips-ribbon" style="display:none;"></div>

    <!-- Active Filter summary -->
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; font-size:13px; color:var(--text-dim); flex-wrap:wrap; gap:8px;">
      <div>
        Showing <strong id="setsLoadedCount">${sets.length}</strong> of <strong>${totalSetsCount}</strong> releases
        ${typeFilter ? ` • <strong>${typeFilter === 'photo' ? 'Photo Sets' : 'Videos'}</strong>` : ''}
        ${yearFilter !== 'all' ? ` • Year <strong>${yearFilter}</strong>` : ''}
        ${tagFilter ? ` • Tag <strong>#${tagFilter}</strong>` : ''}
        ${countryFilter && countryFilter !== 'all' ? ` • Origin: <strong>${getCountryFlagImg(countryFilter, '16x12')} ${countryFilter}</strong>` : ''}
        ${search ? ` • Matching "<strong>${search}</strong>"` : ''}
      </div>
      ${(yearFilter !== 'all' || tagFilter || search || (countryFilter && countryFilter !== 'all')) ? `
        <button onclick="resetSetFilters()" style="color:var(--accent-ruby); font-size:12px; font-weight:700; cursor:pointer; background:none; border:none;">
          ✕ Reset all filters
        </button>
      ` : ''}
    </div>

    <!-- Sets Grid -->
    ${sets.length === 0 ? `
      <div class="loader-container">
        <h3>No matching releases found</h3>
        <p style="margin-top:8px;">${yearFilter !== 'all' ? `No studio releases archived for year <strong>${yearFilter}</strong>.` : 'Try clearing your search query or tag filter.'}</p>
        <button onclick="resetSetFilters()" class="btn-primary" style="margin-top:16px;">Show All Releases</button>
      </div>
    ` : `
      <div class="media-grid" id="setsMediaGrid">
        ${sets.map(s => createSetCardHtml(s)).join('')}
      </div>

      <div id="infiniteScrollSentinel" class="infinite-scroll-sentinel">
        ${hasMore ? `
          <div class="infinite-scroll-status" id="infiniteScrollStatus">
            <div class="spinner-sm"></div>
            <span>Loading more studio releases (${sets.length} of ${totalSetsCount})...</span>
          </div>
          <button type="button" class="btn-load-more" id="btnLoadMoreManual" onclick="loadMoreSets()">
            Load More Releases (${sets.length} of ${totalSetsCount})
          </button>
        ` : (totalSetsCount > 0 ? `
          <div class="infinite-scroll-end">
            <span>✓ All ${totalSetsCount} releases loaded</span>
          </div>
        ` : '')}
      </div>
    `}
  `;

  // Attach search input listener
  const inputEl = document.getElementById('setSearchInput');
  if (inputEl) {
    let timer;
    inputEl.addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const val = e.target.value.trim();
        window.location.hash = getSetFilterUrl({ search: val || null });
      }, 300);
    });
  }

  // Attach IntersectionObserver for automated infinite scroll
  const sentinel = document.getElementById('infiniteScrollSentinel');
  if (sentinel && window.IntersectionObserver && hasMore) {
    window.setsScrollObserver = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.isIntersecting && window.currentSetsHasMore && !window.currentSetsLoading) {
        window.loadMoreSets();
      }
    }, {
      rootMargin: '400px 0px 400px 0px',
      threshold: 0.01
    });
    window.setsScrollObserver.observe(sentinel);
  }

  // Update active filter chips ribbon and trigger badge
  if (window.renderActiveFilterChips) {
    window.renderActiveFilterChips();
  }

  if (typeof window.initLazyImages === 'function') {
    window.initLazyImages(container);
  }
}

window.loadMoreSets = async function() {
  if (!window.currentSetsHasMore || window.currentSetsLoading) return;
  window.currentSetsLoading = true;

  const sentinel = document.getElementById('infiniteScrollSentinel');
  const btn = document.getElementById('btnLoadMoreManual');
  const status = document.getElementById('infiniteScrollStatus');
  if (btn) btn.style.display = 'none';
  if (status) status.style.display = 'flex';

  try {
    let nextBatch;
    const fs = window.filterState || {};
    const activeCountry = (fs.country && fs.country !== 'all') ? fs.country : (state.setFilterCountry !== 'all' ? state.setFilterCountry : undefined);
    const facetQuery = {
      minRating: fs.minRating || undefined,
      maxRating: fs.maxRating || undefined,
      minAge: fs.minAge || undefined,
      maxAge: fs.maxAge || undefined,
      cast: fs.cast && fs.cast !== 'all' ? fs.cast : undefined,
      regionId: fs.regionId && fs.regionId !== 'all' ? fs.regionId : undefined,
      country: activeCountry,
      resolution: fs.resolution && fs.resolution !== 'all' ? fs.resolution : undefined,
      tags: fs.tags && fs.tags.length > 0 ? fs.tags : undefined,
      tagMode: fs.tagMode || 'and'
    };

    if (state.catalogScope === 'unified') {
      nextBatch = await API.getUnifiedSets({
        type: state.setTypeFilter,
        search: state.setSearchQuery,
        tag: state.setTagFilter,
        year: state.setFilterYear !== 'all' ? state.setFilterYear : undefined,
        country: activeCountry,
        sortBy: state.setSortBy,
        limit: 36,
        offset: window.currentSetsOffset,
        ...facetQuery
      });
    } else if (state.showMissingSets && state.catalogScope === 'missing') {
      nextBatch = await API.getMissingSets({
        type: state.setTypeFilter,
        search: state.setSearchQuery,
        tag: state.setTagFilter,
        year: state.setFilterYear !== 'all' ? state.setFilterYear : undefined,
        country: activeCountry,
        sortBy: state.setSortBy,
        limit: 36,
        offset: window.currentSetsOffset,
        ...facetQuery
      });
    } else {
      nextBatch = await API.getSets({
        type: state.setTypeFilter,
        search: state.setSearchQuery,
        tag: state.setTagFilter,
        year: state.setFilterYear !== 'all' ? state.setFilterYear : undefined,
        country: activeCountry,
        sortBy: state.setSortBy,
        limit: 36,
        offset: window.currentSetsOffset,
        includeTotal: true,
        ...facetQuery
      });
    }

    const newSets = Array.isArray(nextBatch) ? nextBatch : (nextBatch.sets || []);
    if (Array.isArray(window.currentSetsList)) {
      window.currentSetsList.push(...newSets);
    }
    window.currentSetsTotal = (nextBatch && typeof nextBatch.total === 'number') ? nextBatch.total : window.currentSetsTotal;
    window.currentSetsOffset += newSets.length;
    window.currentSetsHasMore = Boolean(nextBatch && nextBatch.hasMore);

    const grid = document.getElementById('setsMediaGrid');
    if (grid && newSets.length > 0) {
      const fragment = document.createRange().createContextualFragment(
        newSets.map(s => createSetCardHtml(s)).join('')
      );
      grid.appendChild(fragment);
      window.applyGridStaggerAnimations(grid.parentElement || document);
      if (typeof window.initLazyImages === 'function') {
        window.initLazyImages(grid);
      }
    }

    const countLabel = document.getElementById('setsLoadedCount');
    if (countLabel) {
      countLabel.textContent = window.currentSetsOffset;
    }

    if (sentinel) {
      if (window.currentSetsHasMore) {
        sentinel.innerHTML = `
          <div class="infinite-scroll-status" id="infiniteScrollStatus">
            <div class="spinner-sm"></div>
            <span>Loading more studio releases (${window.currentSetsOffset} of ${window.currentSetsTotal})...</span>
          </div>
          <button type="button" class="btn-load-more" id="btnLoadMoreManual" onclick="loadMoreSets()">
            Load More Releases (${window.currentSetsOffset} of ${window.currentSetsTotal})
          </button>
        `;
      } else {
        sentinel.innerHTML = `
          <div class="infinite-scroll-end">
            <span>✓ All ${window.currentSetsTotal} releases loaded</span>
          </div>
        `;
        if (window.setsScrollObserver) {
          window.setsScrollObserver.disconnect();
          window.setsScrollObserver = null;
        }
      }
    }
  } catch (err) {
    console.error('Failed to load more sets:', err);
    if (btn) {
      btn.style.display = 'inline-block';
      btn.textContent = 'Retry Loading More';
    }
  } finally {
    window.currentSetsLoading = false;
  }
};

/**
 * Helper to derive a clean clip title from a video filename (e.g. "1019_01_knickerflick.mp4")
 */
function humanizeClipFilename(filename, fallbackNum = 1) {
  if (!filename) return `Clip #${String(fallbackNum).padStart(2, '0')}`;
  const base = filename.replace(/\.[^/.]+$/, '');
  const m = base.match(/^(\d+)_(\d+)(?:_(.+))?$/);
  if (m && m[3]) {
    return m[3]
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());
  }
  return base.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * 3. Set Detail View (InTheCrack Tabbed Collection System: Photos + Multi-Clip Videos)
 */
async function renderSetDetail(container, slug, urlParams = null) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading release details...</p></div>';

  const set = await API.getSet(slug);
  if (window.StudioRouter && typeof window.StudioRouter.upgradeToCanonical === 'function') {
    window.StudioRouter.upgradeToCanonical(window.StudioRouter.getSetUrl(set));
  }
  const photos = set.media.filter(m => m.type === 'photo');
  const rawVideos = set.media.filter(m => m.type === 'video');
  const video = rawVideos[0] || null;
  const isVideoSet = Boolean(rawVideos.length > 0 || set.type === 'video' || set.type === 'hybrid');
  const isHybridSet = Boolean(photos.length > 0 && rawVideos.length > 0);
  const synopsisVisible = localStorage.getItem('vault_synopsis_visible') !== 'false';

  // Enrich each video clip with NFO / API scenes metadata
  const parsedScenes = Array.isArray(set.scenes) ? set.scenes : [];
  const enrichedClips = rawVideos.map((v, idx) => {
    const clipNum = v.clip_number || (idx + 1);
    const matchedScene = parsedScenes[idx] || 
      parsedScenes.find(s => Number(s.clipIndex) === clipNum || Number(s.clip) === clipNum) || 
      parsedScenes.find(s => Number(s.scene) === clipNum) || null;
    const clipCode = String(clipNum).padStart(2, '0');

    // Configurable scene & clip labeling (e.g. "Scene 1 Clip 1", "Clip 1", "Part #01")
    const sceneLabel = formatClipLabel(matchedScene?.scene || 1, matchedScene?.clip || clipNum, rawVideos.length);

    const rawTitle = v.title || matchedScene?.rawTitle || matchedScene?.title || humanizeClipFilename(v.filename, clipNum);
    const cleanRawTitle = rawTitle.replace(/^Scene\s+\d+(\s+Clip\s+\d+)?\s*:\s*/i, '').trim();
    const title = (cleanRawTitle && !cleanRawTitle.toLowerCase().startsWith('scene ') && !cleanRawTitle.toLowerCase().startsWith('clip ') && !cleanRawTitle.toLowerCase().startsWith('part ') && rawVideos.length > 1)
      ? `${sceneLabel}: ${cleanRawTitle}`
      : (cleanRawTitle || sceneLabel);

    const description = v.description || matchedScene?.description || '';
    const duration = v.duration || matchedScene?.length || 0;
    const releaseDate = v.release_date || matchedScene?.releaseDate || set.release_date || null;
    const resolution = v.height >= 2160 ? '4K UHD' : (v.height >= 1440 ? '2K QHD' : (v.height >= 1080 ? '1080p Full HD' : (set.resolution || '1080p Full HD')));
    const fileSizeMb = v.file_size ? Math.round(v.file_size / (1024 * 1024)) : null;

    return {
      ...v,
      idx,
      clipNum,
      clipCode,
      sceneLabel,
      rawTitle: cleanRawTitle || rawTitle,
      title,
      description,
      duration,
      releaseDate,
      resolution,
      fileSizeMb,
      thumbUrl: v.thumb_path || set.cover_image
    };
  });

  let accumSeconds = 0;
  const scenesWithTimestamps = parsedScenes.map((sc, idx) => {
    const startSec = accumSeconds;
    accumSeconds += (sc.length || 0);
    const sceneLabel = formatClipLabel(sc.scene || 1, sc.clip || (idx + 1), parsedScenes.length);
    return { ...sc, idx, clipNum: idx + 1, sceneLabel, startSec };
  });

  // Determine initial active collection tab ('photos', 'videos', or 'both') and active clip index
  let initialTab = 'photos';
  let initialClipIdx = 0;
  if (urlParams && urlParams.get('clip')) {
    const reqClip = parseInt(urlParams.get('clip'), 10);
    if (!isNaN(reqClip) && reqClip >= 1) {
      initialTab = 'videos';
      initialClipIdx = Math.min(Math.max(0, reqClip - 1), Math.max(0, enrichedClips.length - 1));
    }
  } else if (urlParams && (urlParams.get('tab') === 'videos' || urlParams.get('tab') === 'video')) {
    initialTab = 'videos';
  } else if (urlParams && (urlParams.get('tab') === 'photos' || urlParams.get('tab') === 'photo')) {
    initialTab = 'photos';
  } else if (urlParams && urlParams.get('tab') === 'both') {
    initialTab = 'both';
  } else if (enrichedClips.length > 0 && photos.length === 0) {
    initialTab = 'videos';
  } else if (photos.length > 0 && enrichedClips.length === 0) {
    initialTab = 'photos';
  } else if (window.lastBrowseMediaType === 'video' && enrichedClips.length > 0) {
    initialTab = 'videos';
  } else {
    initialTab = 'photos';
  }

  const activeClip = enrichedClips[initialClipIdx] || enrichedClips[0] || null;

  // Calculate performer age(s) when released (shoot date)
  const modelsWithAge = (set.models || []).map(m => {
    const age = calculateAgeAtShoot(m.birthdate || set.model_birthdate, set.release_date);
    return { name: m.name, age };
  }).filter(m => m.age !== null);

  const shootAgeSummary = modelsWithAge.length === 1
    ? `${modelsWithAge[0].age} years`
    : modelsWithAge.length > 1
      ? modelsWithAge.map(m => `${m.name} (${m.age} years)`).join(', ')
      : null;

  container.innerHTML = `
    <!-- Set Header Bar -->
    <div class="set-header">
      <div class="set-top-meta">
        <div>
          <div class="card-model-links-wrap" style="margin-bottom:6px;">
            ${(set.models && set.models.length > 0 ? set.models : [{ name: set.model_name, slug: set.model_slug }]).map(m => `
              <a href="#/models/${m.slug}" class="card-model-link" style="font-size:14px;">${m.name}</a>
            `).join('<span class="card-model-sep" style="font-size:14px; margin:0 6px;">&</span>')}
          </div>
          <div class="set-title-row" id="setTitleDisplayRow">
            <h1 class="set-title-lg" id="setTitleHeading">${set.title}</h1>
            <button type="button" class="btn-inline-edit" id="btnEditTitle" onclick="toggleSetTitleEditor(true)" title="Edit Set Title">✏</button>
          </div>
          <div id="setTitleEditor" class="set-title-inline-form" style="display:none;">
            <input type="text" id="setTitleInput" class="set-title-input" value="${set.title.replace(/"/g, '&quot;')}" onkeydown="if(event.key==='Enter')saveSetTitle('${set.id}'); else if(event.key==='Escape')toggleSetTitleEditor(false);">
            <button type="button" class="btn-date-save" onclick="saveSetTitle('${set.id}')" title="Save Title">✓</button>
            <button type="button" class="btn-date-cancel" onclick="toggleSetTitleEditor(false)" title="Cancel">✕</button>
          </div>
          <div style="color:var(--text-dim); font-size:13px; display:flex; gap:16px; margin-top:4px; flex-wrap:wrap; align-items:center;">
            <div class="set-date-editable-wrapper" id="setDateEditableContainer">
              <span>Released:</span>
              <span class="set-date-badge" id="setDateBadge" onclick="toggleSetDateEditor(true)" title="Click to edit release date">
                <strong id="setDateDisplay">${set.release_date ? formatDate(set.release_date) : 'Set Date'}</strong>
                <span class="set-date-edit-btn">✏</span>
              </span>
              <div id="setDateEditor" class="set-date-inline-form" style="display:none;">
                <input type="date" id="setDateInput" class="set-date-input" value="${(set.release_date || '').slice(0, 10)}" onkeydown="if(event.key==='Enter')saveSetReleaseDate('${set.id}', '${set.slug}'); else if(event.key==='Escape')toggleSetDateEditor(false);">
                <button type="button" class="btn-date-save" onclick="saveSetReleaseDate('${set.id}', '${set.slug}')" title="Save Date">✓</button>
                <button type="button" class="btn-date-cancel" onclick="toggleSetDateEditor(false)" title="Cancel">✕</button>
              </div>
            </div>
            ${shootAgeSummary ? `
              <span>•</span>
              <span class="set-meta-shoot-age" title="Performer age when released">🎂 Age at Shoot: <strong style="color:var(--accent-gold);">${shootAgeSummary}</strong></span>
            ` : ''}
            ${set.shoot_location ? `
              <span>•</span>
              <a href="#/map?location=${encodeURIComponent(set.shoot_location)}" class="set-meta-location" title="Explore ${set.shoot_location} on Global World Map" style="text-decoration:none; color:inherit; transition:color 0.2s ease;">📍 <strong style="color:var(--accent-cyan, #00e5ff); text-decoration:underline; text-underline-offset:3px;">${set.shoot_location}</strong></a>
            ` : ''}
            ${(set.shoot_date && set.shoot_date !== set.release_date) ? `
              <span>•</span>
              <span class="set-meta-filmed" title="Production Filming Date">🎬 Filmed: <strong>${formatDate(set.shoot_date)}</strong></span>
            ` : ''}
            <span>•</span>
            <span class="set-meta-studio" title="Studio / Producer">🏢 <strong style="color:var(--accent-cyan);">${set.studio || 'InTheCrack'}</strong></span>
            <span>•</span>
            <span>Collection: <strong>#${set.set_number || 1}</strong></span>
            ${photos.length > 0 ? `
              <span>•</span>
              <span>Photos: <strong>${photos.length} Stills</strong></span>
            ` : ''}
            ${enrichedClips.length > 0 ? `
              <span>•</span>
              <span>Videos: <strong style="color:var(--accent-cyan);">${enrichedClips.length} ${enrichedClips.length === 1 ? 'Clip' : 'Clips'} (${formatDuration(set.video_duration)})</strong></span>
              <span>•</span>
              <span>Quality: <strong>${set.resolution || activeClip?.resolution || '1080p Full HD'}</strong></span>
            ` : ''}
            <span>•</span>
            ${(() => {
              const perfRatings = (set.models || []).map(m => Number(m.itc_rating)).filter(r => r > 0);
              const studioScore = perfRatings.length > 0
                ? Number((perfRatings.reduce((a, b) => a + b, 0) / perfRatings.length).toFixed(2))
                : (Number(set.model_itc_rating || set.rating) || null);
              const userStar = (set.user_rating !== null && set.user_rating !== undefined && set.user_rating > 0)
                ? Number(set.user_rating)
                : null;
              return `
                <div class="set-rating-interactive" id="setRatingWidget">
                  <span class="set-rating-label">My Rating:</span>
                  <div class="stars-picker" id="starsPicker" data-set-id="${set.id}" data-user-rating="${userStar || ''}" title="Rate this release (1–5 stars, click selected star to clear)">
                    ${[1, 2, 3, 4, 5].map(starNum => `
                      <span class="star-item ${(userStar && starNum <= userStar) ? 'filled' : ''}" 
                            data-value="${starNum}" 
                            onclick="applyStarRating('${set.id}', ${starNum})"
                            onmouseenter="hoverStarRating(${starNum})" 
                            onmouseleave="resetStarRating()">★</span>
                    `).join('')}
                  </div>
                  <strong class="rating-value-badge" id="setRatingBadge">${userStar ? `★ ${userStar} / 5` : 'Not rated'}</strong>
                  ${userStar ? `
                    <button type="button" class="btn-clear-rating" onclick="applyStarRating('${set.id}', null)" title="Clear Star Rating" style="background:none; border:none; color:var(--text-dim); cursor:pointer; font-size:12px; padding:0 4px; line-height:1;">✕</button>
                  ` : ''}
                  ${studioScore ? `
                    <span class="studio-rating-meta" title="Official Studio Catalog Rating: ${studioScore.toFixed(2)}">
                      Studio: <strong>★ ${studioScore.toFixed(2)}</strong>
                    </span>
                  ` : ''}
                </div>
              `;
            })()}
            <span>•</span>
            <span>Views: <strong>${set.views}</strong></span>
          </div>
        </div>

        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
          <button id="btnOpenSetMetadataForm" class="btn-secondary btn-edit-metadata-trigger" onclick="toggleSetMetadataForm()" title="Manually update release date, description, and tag classifications (persisted to metadata.json)">
            <span>📝 Edit Metadata</span>
          </button>
          <button id="btnScanPerformers" class="btn-ai-sparkle" onclick="triggerScanCoStars('${set.id}', '${set.slug}')" title="Scan stills with ArcFace ONNX for uncredited co-stars and performer recognition">
            <span>🤖 Identify Co-Stars</span>
          </button>
          <button id="tagSetBtn" class="btn-ai-sparkle" onclick="triggerSetTagging('${set.id}', '${set.slug}')" title="Run WD14 AI tagger and auto-description">
            <span>✨ Auto-Tag & Describe</span>
          </button>
          ${isVideoSet ? `
            <button class="btn-secondary" onclick="triggerRegenerateDesc('${set.id}', '${set.slug}')" title="Regenerate editorial synopsis">
              <span>✨ Re-Describe</span>
            </button>
          ` : ''}
          <button class="btn-secondary" onclick="triggerRescanSet('${set.id}', '${set.slug}')" title="Re-scan folder for new photos or video files">
            <span>↺ Re-scan Set</span>
          </button>
          ${set.set_number ? `
            <button class="btn-secondary" onclick="triggerSyncSingleSetCover('${set.id}', '${set.slug}')" title="Fetch and apply official high-res studio cover poster">
              <span>🖼️ Official Cover</span>
            </button>
            ${isVideoSet ? `
              <button class="btn-secondary" onclick="triggerSyncSingleSetScenes('${set.id}', '${set.slug}')" title="Fetch authentic multi-scene breakdown and official synopsis from InTheCrack">
                <span>🎬 Official Scenes</span>
              </button>
            ` : ''}
          ` : ''}
          <button class="btn-secondary" onclick="toggleFavorite('${set.id}', event)">
            ${isFavorite(set.id) ? '★ Favorited' : '☆ Save to Favorites'}
          </button>
          ${(set.models && set.models.length > 0 ? set.models : [{ name: set.model_name, slug: set.model_slug }]).map(m => `
            <a href="#/models/${m.slug}" class="btn-secondary" style="font-size:12px; padding:8px 16px;">
              All by ${m.name}
            </a>
          `).join('')}
        </div>
      </div>

      <div style="display:flex; align-items:center; gap:10px; margin-top:12px; flex-wrap:wrap;">
        <span class="ai-status-badge ${set.ai_status || 'unprocessed'}">
          ${set.ai_status === 'completed' ? '✓ AI Tagged' : set.ai_status === 'processing' ? '⏳ AI Analyzing...' : set.ai_status === 'queued' ? '⏳ In AI Queue' : 'Raw Set'}
        </span>
        ${isHybridSet ? `
          <span class="itc-hybrid-collection-badge">
            ✨ Complete Collection: ${photos.length} Photos + ${enrichedClips.length} Video ${enrichedClips.length === 1 ? 'Clip' : 'Clips'}
          </span>
        ` : ''}
        ${set.ai_tagged_at ? `<span style="font-size:12px; color:var(--text-dim);">Processed ${formatDate(set.ai_tagged_at)}</span>` : ''}
      </div>

      <!-- Set Description Summary Bar -->
      <div class="set-header-desc-bar" id="setHeaderDescBar">
        <div class="set-header-desc-content">
          <span class="set-header-desc-label">📖 Description:</span>
          <span class="set-header-desc-text" id="setHeaderDescriptionText">${escapeHtml(set.description || 'Studio exclusive local release.')}</span>
        </div>
        <button type="button" class="btn-inline-meta-link" onclick="toggleSetMetadataForm(true)">✏ Edit in Metadata Form</button>
      </div>

      <!-- Unified Set Metadata & Tag Classifications Editor Form (Persists to local metadata.json) -->
      <form id="setMetadataFormPanel" class="set-metadata-editor-panel" style="display:none;" onsubmit="event.preventDefault(); submitSetMetadataForm('${set.id}', '${set.slug}');">
        <div class="set-metadata-editor-header">
          <div class="set-metadata-editor-title-wrap">
            <span class="set-metadata-editor-icon">📝</span>
            <div>
              <h3 class="set-metadata-editor-title">Edit Release Metadata &amp; Tag Classifications</h3>
              <p class="set-metadata-editor-subtitle">Manually update release date, editorial description, and categorized tag classifications. Changes persist directly to <code>metadata.json</code>.</p>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="metadata-json-pill">💾 Persists to metadata.json</span>
            <button type="button" class="btn-date-cancel" onclick="toggleSetMetadataForm(false)" title="Close Metadata Editor">✕</button>
          </div>
        </div>

        <div class="set-metadata-editor-grid">
          <!-- Field 1: Release Date -->
          <div class="set-metadata-field-group">
            <label for="metaFormReleaseDate" class="set-metadata-label">
              <span>📅 Release Date</span>
              <span class="set-metadata-label-hint">YYYY-MM-DD</span>
            </label>
            <div class="set-metadata-date-row">
              <input type="date" id="metaFormReleaseDate" class="set-metadata-input" value="${escapeHtml((set.release_date || '').slice(0, 10))}">
              <button type="button" class="btn-meta-quick" onclick="setMetaFormDateToday()" title="Set to Today">Today</button>
              <button type="button" class="btn-meta-quick" onclick="clearMetaFormDate()" title="Clear Release Date">Clear</button>
            </div>
          </div>

          <!-- Field 1b: Production Shoot Date -->
          <div class="set-metadata-field-group">
            <label for="metaFormShootDate" class="set-metadata-label">
              <span>🎬 Production Shoot Date</span>
              <span class="set-metadata-label-hint">YYYY-MM-DD</span>
            </label>
            <div class="set-metadata-date-row">
              <input type="date" id="metaFormShootDate" class="set-metadata-input" value="${escapeHtml((set.shoot_date || '').slice(0, 10))}">
              <button type="button" class="btn-meta-quick" onclick="const el=document.getElementById('metaFormShootDate'); if(el) el.value=new Date().toISOString().slice(0,10);" title="Set Shoot Date to Today">Today</button>
              <button type="button" class="btn-meta-quick" onclick="const el=document.getElementById('metaFormShootDate'); if(el) el.value='';" title="Clear Shoot Date">Clear</button>
            </div>
          </div>

          <!-- Field 2: Description / Synopsis -->
          <div class="set-metadata-field-group set-metadata-field-wide">
            <label for="metaFormDescription" class="set-metadata-label">
              <span>📖 Release Description &amp; Editorial Notes</span>
              <button type="button" class="btn-meta-text-clear" onclick="document.getElementById('metaFormDescription').value=''; document.getElementById('metaFormDescription').focus();">Clear Text</button>
            </label>
            <textarea id="metaFormDescription" class="set-metadata-textarea" rows="3" placeholder="Enter set release description, editorial synopsis, or production notes...">${escapeHtml(set.description || '')}</textarea>
          </div>
        </div>

        <!-- Field 3: Tag Classifications -->
        <div class="set-metadata-tags-section">
          <div class="set-metadata-tags-header">
            <label class="set-metadata-label" style="margin-bottom:0;">
              <span>🏷️ Tag Classifications (<span id="metaFormTagsCount">${(set.tags || []).length}</span>)</span>
              <span class="set-metadata-label-hint">Assign or re-classify tag categories (General, Attire, Setting, Pose, Appearance, Lighting)</span>
            </label>
          </div>

          <!-- Staged Tags List with Category Classification Selectors -->
          <div id="metaFormStagedTagsList" class="meta-staged-tags-list"></div>

          <!-- Add New Tag(s) with Classification -->
          <div class="meta-add-tag-bar">
            <div class="meta-add-tag-input-wrap">
              <input type="text" id="metaFormNewTagName" class="set-metadata-input" placeholder="Add tag(s) — e.g. bikini, beach, sunset (comma-separated supported)..." autocomplete="off"
                     oninput="onMetaFormTagInput(this.value)"
                     onkeydown="if(event.key==='Enter'){event.preventDefault(); addTagFromMetaFormInput();}">
              <div id="metaFormTagSuggestions" class="tag-autocomplete-dropdown" style="display:none;"></div>
            </div>
            <select id="metaFormNewTagCategory" class="set-metadata-select" title="Tag Classification Category">
              <option value="general">📂 General</option>
              <option value="attire">👙 Attire / Clothing</option>
              <option value="setting">🏝️ Setting / Location</option>
              <option value="pose">💃 Pose / Action</option>
              <option value="appearance">✨ Appearance / Hair</option>
              <option value="lighting">☀️ Lighting / Mood</option>
            </select>
            <button type="button" class="btn-secondary btn-meta-add-tag" onclick="addTagFromMetaFormInput()">
              + Add Tag Classification
            </button>
          </div>

          <!-- Quick-Select Library Tags -->
          <div class="meta-quick-tags-bar" id="metaFormQuickTagsBar"></div>
        </div>

        <div class="set-metadata-editor-footer">
          <div class="set-metadata-footer-note">
            <span>✓ Updates SQLite index, central <code>data/metadata.json</code>, root <code>metadata.json</code>, and set folder <code>metadata.json</code></span>
          </div>
          <div class="set-metadata-footer-actions">
            <button type="button" class="btn-secondary" onclick="resetSetMetadataForm()">↺ Reset</button>
            <button type="button" class="btn-secondary" onclick="toggleSetMetadataForm(false)">Cancel</button>
            <button type="submit" class="btn-primary btn-save-metadata-json" id="btnSaveSetMetadataSubmit">
              💾 Save to metadata.json
            </button>
          </div>
        </div>
      </form>

      <!-- AI Co-Stars Suggestions Container -->
      <div id="coStarsScanContainer" class="costars-scan-card" style="display:none;"></div>

      <div class="set-tags-container">
        <div class="set-tags-header">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span id="setTagsCountLabel">Tags & Attributes (${(set.tags || []).length})</span>
            <button type="button" class="btn-add-tag-pill" id="btnAddTagToggle" onclick="toggleAddTagInput(true)" title="Add manual tag">
              + Add Tag
            </button>
            <button type="button" class="btn-add-tag-pill" onclick="toggleSetMetadataForm(true)" title="Open Metadata & Tag Classifications Form">
              ⚙ Edit Classifications &amp; Metadata
            </button>
          </div>
          <span style="font-weight:normal; font-size:11px; text-transform:none;">Click any tag to filter archive</span>
        </div>

        <div id="addTagInputWrap" class="add-tag-inline-form" style="display:none;">
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <div class="tag-input-autocomplete-box">
              <input type="text" id="newTagInput" class="new-tag-input" placeholder="Tag name (e.g. bikini, blonde)..." autocomplete="off"
                     oninput="onTagInputChanged(this.value)"
                     onkeydown="handleTagInputKeydown(event, '${set.id}')">
              <div id="tagAutocompleteList" class="tag-autocomplete-dropdown" style="display:none;"></div>
            </div>
            <select id="newTagCategory" class="new-tag-category-select">
              <option value="general">General</option>
              <option value="attire">Attire / Clothing</option>
              <option value="setting">Setting / Location</option>
              <option value="pose">Pose / Action</option>
              <option value="appearance">Appearance / Hair</option>
            </select>
            <button type="button" class="btn-date-save" onclick="submitAddTag('${set.id}')" title="Add Tag">✓ Add</button>
            <button type="button" class="btn-date-cancel" onclick="toggleAddTagInput(false)" title="Cancel">✕</button>
          </div>
        </div>

        <div class="set-tags-list" id="setTagsList">
          ${(set.tags || []).length === 0 ? '<span id="noTagsNotice" style="color:var(--text-dim); font-size:13px;">No tags detected yet. Click "+ Add Tag" or "Auto-Tag & Describe" above.</span>' : ''}
          ${(set.tags || []).map(t => `
            <span class="tag-chip cat-${t.category || 'general'}" id="tag-chip-${t.id}">
              <a href="#/sets?tag=${encodeURIComponent(t.slug || t.name)}" style="color:inherit; text-decoration:none;">
                #${t.name}
              </a>
              ${t.confidence ? `<span class="tag-confidence" title="Confidence">${Math.round(t.confidence * 100)}%</span>` : ''}
              <button class="tag-delete-btn" title="Remove Tag" onclick="deleteSetTag('${set.id}', ${t.id}, '${set.slug}')">&times;</button>
            </span>
          `).join('')}
        </div>
      </div>
    </div>

    <!-- Duo Proportions Comparison ("Chemistry Matcher") for Multi-Model Sets -->
    ${(window.SilhouetteEngine && set.models && set.models.length > 1) ? window.SilhouetteEngine.renderSetDuoChemistryWidgetHtml(set) : ''}

    <!-- InTheCrack Collection Media Tab Bar (Photos / Video Clips / Direct Clip Tabs) -->
    ${(photos.length > 0 || enrichedClips.length > 0) ? `
      <div class="itc-collection-tabs-bar" id="itcCollectionTabsBar">
        <div class="itc-collection-tabs-primary">
          ${photos.length > 0 ? `
            <button type="button" class="itc-col-tab-btn ${initialTab === 'photos' ? 'active' : ''}" id="colTabBtnPhotos" onclick="switchCollectionTab('photos')">
              <span class="itc-col-tab-icon">📸</span>
              <span>Photos</span>
              <span class="itc-col-tab-count">${photos.length}</span>
            </button>
          ` : ''}
          ${enrichedClips.length > 0 ? `
            <button type="button" class="itc-col-tab-btn ${initialTab === 'videos' ? 'active' : ''}" id="colTabBtnVideos" onclick="switchCollectionTab('videos', 0)">
              <span class="itc-col-tab-icon">🎬</span>
              <span>Video Clips</span>
              <span class="itc-col-tab-count">${enrichedClips.length} • ${formatDuration(set.video_duration)}</span>
            </button>
          ` : ''}
          ${isHybridSet ? `
            <button type="button" class="itc-col-tab-btn ${initialTab === 'both' ? 'active' : ''}" id="colTabBtnBoth" onclick="switchCollectionTab('both')" title="Display both Video Clips and Photo Gallery together">
              <span class="itc-col-tab-icon">⚡</span>
              <span>All Media</span>
            </button>
          ` : ''}
        </div>

        ${enrichedClips.length > 0 ? `
          <div class="itc-collection-clip-pills" id="itcCollectionClipPills">
            <span class="itc-clip-pills-label">Clips:</span>
            ${enrichedClips.map((clip, cIdx) => `
              <button type="button" 
                      class="itc-clip-pill-btn ${(initialTab === 'videos' || initialTab === 'both') && cIdx === initialClipIdx ? 'active' : ''}" 
                      id="colClipPill_${cIdx}"
                      onclick="switchCollectionTab('videos', ${cIdx})"
                      title="Play Clip #${clip.clipCode}: ${clip.title.replace(/"/g, '&quot;')} (${formatDuration(clip.duration)})">
                <span class="clip-pill-num">#${clip.clipCode}</span>
                <span class="clip-pill-title">${clip.title}</span>
                ${clip.duration ? `<span class="clip-pill-dur">${formatDuration(clip.duration)}</span>` : ''}
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>
    ` : ''}

    <!-- TAB PANE: VIDEO CLIPS & SYNOPSIS -->
    <div id="collectionVideosPane" style="display: ${(initialTab === 'videos' || initialTab === 'both') && isVideoSet ? 'block' : 'none'};">
      ${activeClip ? `
        <section style="margin-bottom: 24px;">
          <!-- Active Clip Header Bar -->
          <div class="itc-active-clip-bar" id="itcActiveClipBar">
            <div class="itc-active-clip-left">
              <span class="itc-active-clip-badge" id="activeClipBadge">CLIP #${activeClip.clipCode} OF ${String(enrichedClips.length).padStart(2, '0')}</span>
              <h2 class="itc-active-clip-title" id="activeClipTitleHeading">${activeClip.title}</h2>
            </div>
            <div class="itc-active-clip-right">
              <span class="itc-active-clip-meta" id="activeClipMetaText">
                ${activeClip.duration ? `⏱ <strong>${formatDuration(activeClip.duration)}</strong>` : ''}
                ${activeClip.resolution ? ` • 📺 <strong>${activeClip.resolution}</strong>` : ''}
                ${activeClip.fileSizeMb ? ` • 💾 <strong>${activeClip.fileSizeMb} MB</strong>` : ''}
              </span>
              ${enrichedClips.length > 1 ? `
                <div class="itc-clip-step-btns">
                  <button type="button" class="btn-secondary itc-clip-nav-btn" onclick="stepCollectionClip(-1)" title="Previous Clip">⏮ Prev</button>
                  <button type="button" class="btn-secondary itc-clip-nav-btn" onclick="stepCollectionClip(1)" title="Next Clip">Next ⏭</button>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="video-container">
            <video id="studioVideoPlayer" class="video-player-element" controls playsinline poster="${activeClip.thumbUrl || set.cover_image}">
              <source id="studioVideoSource" src="${activeClip.relative_path}" type="video/mp4">
              Your browser does not support HTML5 video streaming.
            </video>
          </div>
          <div id="resumeNotice" style="display:none; font-size:13px; color:var(--accent-ruby); margin-top:8px;"></div>
          <div id="itcChaptersBarContainer_${set.set_number || ''}"></div>
          <div id="itcChaptersDrawerContainer_${set.set_number || ''}"></div>

          <!-- Multi-Clip Visual Selector Strip -->
          ${enrichedClips.length > 1 ? `
            <div class="itc-clips-selector-section">
              <div class="itc-clips-selector-header">
                <span class="itc-clips-selector-title">🎞️ Collection Video Clips (${enrichedClips.length} Parts • Total Runtime: ${formatDuration(set.video_duration)})</span>
                <label class="itc-autoplay-toggle">
                  <input type="checkbox" id="autoAdvanceClipsToggle" ${localStorage.getItem('vault_auto_advance_clips') !== 'false' ? 'checked' : ''} onchange="localStorage.setItem('vault_auto_advance_clips', this.checked ? 'true' : 'false')">
                  <span>Auto-play next clip</span>
                </label>
              </div>
              <div class="itc-clips-selector-grid" id="itcClipsSelectorGrid">
                ${enrichedClips.map((clip, cIdx) => `
                  <div class="itc-clip-card ${cIdx === initialClipIdx ? 'active' : ''}" id="itcClipCard_${cIdx}" onclick="selectCollectionClip(${cIdx}, true)">
                    <div class="itc-clip-card-thumb-wrap lazy-loading">
                      <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${clip.thumbUrl}" alt="${clip.title.replace(/"/g, '&quot;')}" class="itc-clip-card-thumb lazy-thumb" loading="lazy" onerror="this.onerror=null; this.src='${set.cover_image}';">
                      <span class="itc-clip-card-num">${clip.sceneLabel || `CLIP #${clip.clipCode}`}</span>
                      ${clip.duration ? `<span class="itc-clip-card-dur">${formatDuration(clip.duration)}</span>` : ''}
                      <span class="itc-clip-card-play-indicator" id="itcClipIndicator_${cIdx}">
                        ${cIdx === initialClipIdx ? '▶ NOW PLAYING' : '▶ PLAY CLIP'}
                      </span>
                    </div>
                    <div class="itc-clip-card-body">
                      <div class="itc-clip-card-title">${clip.title}</div>
                      ${clip.description ? `<p class="itc-clip-card-desc">${clip.description}</p>` : ''}
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </section>
      ` : ''}

      ${isVideoSet ? `
        <!-- Video Editorial Synopsis & Scene Breakdown -->
        <section class="video-synopsis-section" id="videoSynopsisSection">
          <div class="set-desc-container">
            <div class="set-desc-header">
              <div class="set-desc-title-group">
                <span class="set-desc-label">📖 Video Synopsis & Clip Breakdown</span>
                <button type="button" class="btn-synopsis-toggle ${synopsisVisible ? 'active' : ''}" id="btnToggleSynopsis" onclick="toggleSynopsisVisibility()" title="Toggle synopsis display on/off">
                  <span class="synopsis-toggle-pill-dot"></span>
                  <span class="synopsis-toggle-status-text" id="synopsisToggleStatusText">${synopsisVisible ? 'Synopsis: ON' : 'Synopsis: OFF'}</span>
                </button>
              </div>
              <div class="set-desc-actions-right">
                <button type="button" class="btn-edit-desc-pill" id="btnEditDesc" onclick="toggleSetDescEditor(true)" title="Edit Description" ${!synopsisVisible ? 'style="display:none;"' : ''}>
                  ✏ Edit Synopsis
                </button>
              </div>
            </div>

            <div id="synopsisContentWrapper" class="synopsis-collapsible-body" style="${synopsisVisible ? '' : 'display:none;'}">
              ${activeClip && activeClip.description ? `
                <div class="itc-active-clip-synopsis-box" id="activeClipSynopsisBox">
                  <div class="itc-active-clip-synopsis-label" id="activeClipSynopsisLabel">
                    🎬 ${activeClip.sceneLabel || `Active Clip #${activeClip.clipCode}`}: <strong>${activeClip.rawTitle || activeClip.title}</strong>
                  </div>
                  <p class="itc-active-clip-synopsis-text" id="activeClipSynopsisText">${activeClip.description}</p>
                </div>
              ` : `
                <div class="itc-active-clip-synopsis-box" id="activeClipSynopsisBox" style="display:none;">
                  <div class="itc-active-clip-synopsis-label" id="activeClipSynopsisLabel"></div>
                  <p class="itc-active-clip-synopsis-text" id="activeClipSynopsisText"></p>
                </div>
              `}

              <p class="set-description-text" id="setDescriptionText" style="${(activeClip && activeClip.description && enrichedClips.length > 1) ? 'display:none;' : ''}">
                ${set.description || 'Studio exclusive local release.'}
              </p>
              <div id="setDescEditor" class="set-desc-inline-form" style="display:none;">
                <textarea id="setDescTextarea" class="set-desc-textarea" rows="4" placeholder="Enter release synopsis or editorial notes...">${set.description || ''}</textarea>
                <div class="set-desc-actions">
                  <button type="button" class="btn-primary" style="padding:6px 16px; font-size:12px;" onclick="saveSetDescription('${set.id}')">✓ Save Synopsis</button>
                  <button type="button" class="btn-secondary" style="padding:6px 14px; font-size:12px;" onclick="toggleSetDescEditor(false)">✕ Cancel</button>
                </div>
              </div>

              ${(enrichedClips.length <= 1 && scenesWithTimestamps.length > 0) ? `
                <div class="set-scenes-container" style="margin-top:16px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.08); border-radius:var(--radius-md); padding:16px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
                    <div style="font-weight:700; font-size:14px; color:#fff; display:flex; align-items:center; gap:8px;">
                      <span>🎬 Official Studio Scene Breakdown</span>
                      <span style="font-size:11px; background:rgba(0,229,255,0.15); color:var(--accent-cyan); padding:2px 8px; border-radius:10px; font-weight:700;">${scenesWithTimestamps.length} Chapters</span>
                    </div>
                    <span style="font-size:12px; color:var(--text-dim);">Click any chapter card to jump to timestamp</span>
                  </div>
                  <div class="set-scenes-grid">
                    ${scenesWithTimestamps.map((sc, scIdx) => {
                      const sLabel = sc.sceneLabel || `Scene ${sc.scene || 1} Clip ${scIdx + 1}`;
                      const dTitle = sc.rawTitle || sc.title || sLabel;
                      return `
                        <div class="scene-timeline-item" onclick="jumpToSceneTimestamp(${sc.startSec})" title="Jump to ${sLabel}: ${dTitle.replace(/"/g, '&quot;')}">
                          <div class="scene-header-row">
                            <span class="scene-number-badge">🎬 ${sLabel}</span>
                            ${sc.length ? `<span class="scene-duration-pill">${formatDuration(sc.length)}</span>` : ''}
                          </div>
                          <div class="scene-title-text">${dTitle}</div>
                          ${sc.description ? `<p class="scene-desc-text">${sc.description}</p>` : ''}
                          <div class="scene-play-cue" style="font-size:11px; color:var(--accent-cyan); font-weight:600; display:flex; align-items:center; gap:4px; margin-top:2px;">
                            <span>▶ Start at ${formatDuration(sc.startSec)}</span>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        </section>
      ` : ''}
    </div>

    <!-- TAB PANE: PHOTO GALLERY -->
    <div id="collectionPhotosPane" style="display: ${(initialTab === 'photos' || initialTab === 'both') && photos.length > 0 ? 'block' : 'none'};">
      ${photos.length > 0 ? `
        <section>
          <div class="set-controls-bar">
            <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap;">
              <div style="font-size:14px; font-weight:700; color:#fff;">
                Photo Gallery <span style="color:var(--accent-ruby); font-weight:700;">(${photos.length} Images)</span>
              </div>
            </div>
            
            <div class="grid-size-selector">
              <span>Thumbnail Size:</span>
              <button class="size-btn ${state.gridSize === 'size-sm' ? 'active' : ''}" onclick="setGridSize('size-sm')">S</button>
              <button class="size-btn ${state.gridSize === 'size-md' ? 'active' : ''}" onclick="setGridSize('size-md')">M</button>
              <button class="size-btn ${state.gridSize === 'size-lg' ? 'active' : ''}" onclick="setGridSize('size-lg')">L</button>
              <button class="btn-primary" style="padding:6px 14px; font-size:12px; margin-left:12px;" onclick="openLightboxAt(0)">
                Fullscreen Lightbox
              </button>
            </div>
          </div>

          <div id="photoGrid" class="photo-gallery-grid ${state.gridSize}">
            ${photos.map((p, idx) => `
              <div class="photo-thumb-card lazy-loading" onclick="openLightboxAt(${idx})">
                <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${p.thumb_path || p.relative_path}" alt="Photo ${idx + 1}" class="lazy-thumb" loading="lazy">
                <span class="photo-index-badge">${idx + 1}</span>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}
    </div>

    <!-- OFFICIAL STUDIO PREVIEW STILLS (15 PHOTOS) -->
    ${set.set_number ? `
      <section class="itc-preview-stills-section" id="itcPreviewStillsSection_${set.set_number}">
        <div class="set-desc-header" style="margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div class="set-desc-title-group" style="display:flex; align-items:center; gap:8px;">
            <span class="set-desc-label">📸 Official Studio Preview Stills</span>
            <span style="font-size:11px; background:rgba(0,212,255,0.15); color:var(--accent-cyan); padding:2px 8px; border-radius:10px; font-weight:700;">15 Master Stills</span>
          </div>
          <div class="set-desc-actions-right">
            <button type="button" class="btn-secondary" style="font-size:12px; padding:4px 12px; display:flex; align-items:center; gap:6px;" onclick="openOfficialSamplesLightbox(${set.set_number})">
              <span>🔍 View Fullscreen Stills</span>
            </button>
          </div>
        </div>
        <div class="itc-preview-stills-grid" id="itcPreviewStillsGrid_${set.set_number}">
          <div style="color:var(--text-dim); font-size:13px; padding:10px 0;">Loading official studio preview stills...</div>
        </div>
      </section>
    ` : ''}
  `;

  // Store state for interactive collection tab & multi-clip switching
  window.currentSetDetailData = set;
  window.stagedMetadataTags = (set.tags || []).map(t => ({
    name: t.name,
    slug: t.slug || t.name.toLowerCase().replace(/\s+/g, '-'),
    category: t.category || 'general'
  }));
  window.currentSetPhotos = photos;
  window.currentSetClips = enrichedClips;
  window.currentActiveClipIdx = initialClipIdx;
  window.currentCollectionTab = initialTab;
  window.currentSetTitle = set.title;
  window.currentSetId = set.id;
  window.currentSetSlug = set.slug;
  window.currentSetCover = set.cover_image;

  if (typeof window.renderStagedMetadataTags === 'function') {
    window.renderStagedMetadataTags();
  }

  // Load Official Preview Stills & Video Chapters
  if (set.set_number) {
    setTimeout(() => {
      loadSetPreviewStills(set.set_number);
      loadSetPlayerChapters(set.set_number, set.video_duration);
    }, 50);
  }

  // Attach video resume & auto-advance handler
  if (activeClip) {
    const videoEl = document.getElementById('studioVideoPlayer');
    if (videoEl) {
      const attachResumeForCurrentClip = () => {
        const clip = window.currentSetClips?.[window.currentActiveClipIdx || 0];
        if (!clip) return;
        const storageKey = `vault_video_pos_${set.id}_${clip.id}`;
        const savedTime = parseFloat(localStorage.getItem(storageKey) || '0');
        const notice = document.getElementById('resumeNotice');
        if (savedTime > 5) {
          videoEl.currentTime = savedTime;
          if (notice) {
            notice.style.display = 'block';
            notice.textContent = `↺ Resumed Clip #${clip.clipCode} from ${formatDuration(Math.floor(savedTime))}`;
          }
        } else if (notice) {
          notice.style.display = 'none';
        }
      };

      videoEl.addEventListener('loadedmetadata', attachResumeForCurrentClip, { once: true });

      videoEl.addEventListener('timeupdate', () => {
        const clip = window.currentSetClips?.[window.currentActiveClipIdx || 0];
        if (!clip) return;
        const storageKey = `vault_video_pos_${set.id}_${clip.id}`;
        if (videoEl.currentTime > 5 && videoEl.currentTime < (videoEl.duration || 0) - 10) {
          localStorage.setItem(storageKey, videoEl.currentTime.toString());
        }
      });

      videoEl.addEventListener('ended', () => {
        const autoAdv = document.getElementById('autoAdvanceClipsToggle');
        const shouldAdvance = autoAdv ? autoAdv.checked : (localStorage.getItem('vault_auto_advance_clips') !== 'false');
        const clips = window.currentSetClips || [];
        const nextIdx = (window.currentActiveClipIdx || 0) + 1;
        if (shouldAdvance && nextIdx < clips.length) {
          showToast(`▶ Auto-playing Clip #${clips[nextIdx].clipCode}: ${clips[nextIdx].title}`);
          window.selectCollectionClip(nextIdx, true);
        }
      });
    }
  }

  // Pre-load tags for autocomplete cache
  API.getTags().then(tags => {
    window.allAvailableTags = tags;
    if (typeof window.renderMetaQuickTagsBar === 'function') {
      window.renderMetaQuickTagsBar();
    }
  }).catch(() => {});

  if (typeof window.initLazyImages === 'function') {
    window.initLazyImages(container);
  }
}

/**
 * Switch between Collection Tabs ('photos', 'videos', 'both') and optionally select a specific clip
 */
window.switchCollectionTab = function(tab, clipIdx = null) {
  window.currentCollectionTab = tab;
  const photosPane = document.getElementById('collectionPhotosPane');
  const videosPane = document.getElementById('collectionVideosPane');
  const btnPhotos = document.getElementById('colTabBtnPhotos');
  const btnVideos = document.getElementById('colTabBtnVideos');
  const btnBoth = document.getElementById('colTabBtnBoth');
  const videoEl = document.getElementById('studioVideoPlayer');

  if (btnPhotos) btnPhotos.classList.toggle('active', tab === 'photos');
  if (btnVideos) btnVideos.classList.toggle('active', tab === 'videos');
  if (btnBoth) btnBoth.classList.toggle('active', tab === 'both');

  if (photosPane) {
    photosPane.style.display = (tab === 'photos' || tab === 'both') ? 'block' : 'none';
  }
  if (videosPane) {
    videosPane.style.display = (tab === 'videos' || tab === 'both') ? 'block' : 'none';
  }

  if (tab === 'photos' && videoEl && !videoEl.paused) {
    videoEl.pause();
  }

  if ((tab === 'videos' || tab === 'both') && clipIdx !== null && typeof clipIdx === 'number') {
    window.selectCollectionClip(clipIdx, clipIdx !== window.currentActiveClipIdx);
  } else {
    // Update clip pill active states
    const clips = window.currentSetClips || [];
    clips.forEach((_, idx) => {
      const pill = document.getElementById(`colClipPill_${idx}`);
      if (pill) {
        pill.classList.toggle('active', (tab === 'videos' || tab === 'both') && idx === window.currentActiveClipIdx);
      }
    });
  }
};

/**
 * Select and play a specific clip inside a multi-clip Collection
 */
window.selectCollectionClip = function(clipIdx, autoPlay = true) {
  const clips = window.currentSetClips || [];
  if (clipIdx < 0 || clipIdx >= clips.length) return;

  const clip = clips[clipIdx];
  window.currentActiveClipIdx = clipIdx;

  // Ensure Videos pane is visible if user clicked a clip pill while on Photos tab
  if (window.currentCollectionTab === 'photos') {
    window.switchCollectionTab('videos', null);
  }

  // Update top clip pills
  clips.forEach((_, idx) => {
    const pill = document.getElementById(`colClipPill_${idx}`);
    if (pill) pill.classList.toggle('active', idx === clipIdx);
    const card = document.getElementById(`itcClipCard_${idx}`);
    if (card) card.classList.toggle('active', idx === clipIdx);
    const ind = document.getElementById(`itcClipIndicator_${idx}`);
    if (ind) ind.textContent = idx === clipIdx ? '▶ NOW PLAYING' : '▶ PLAY CLIP';
  });

  // Update Active Clip Header Bar
  const badgeEl = document.getElementById('activeClipBadge');
  if (badgeEl) badgeEl.textContent = `CLIP #${clip.clipCode} OF ${String(clips.length).padStart(2, '0')}`;
  const titleEl = document.getElementById('activeClipTitleHeading');
  if (titleEl) titleEl.textContent = clip.title;
  const metaEl = document.getElementById('activeClipMetaText');
  if (metaEl) {
    const parts = [];
    if (clip.duration) parts.push(`⏱ <strong>${formatDuration(clip.duration)}</strong>`);
    if (clip.resolution) parts.push(`📺 <strong>${clip.resolution}</strong>`);
    if (clip.fileSizeMb) parts.push(`💾 <strong>${clip.fileSizeMb} MB</strong>`);
    metaEl.innerHTML = parts.join(' • ');
  }

  // Update Active Clip Synopsis Box
  const synBox = document.getElementById('activeClipSynopsisBox');
  const synLabel = document.getElementById('activeClipSynopsisLabel');
  const synText = document.getElementById('activeClipSynopsisText');
  if (synBox && synLabel && synText) {
    if (clip.description) {
      synBox.style.display = 'block';
      synLabel.innerHTML = `🎬 Active Clip #${clip.clipCode}: <strong>${clip.title}</strong>`;
      synText.textContent = clip.description;
    } else {
      synBox.style.display = 'none';
    }
  }

  // Swap video player source
  const videoEl = document.getElementById('studioVideoPlayer');
  if (videoEl) {
    const currentSrc = videoEl.getAttribute('data-clip-id');
    if (currentSrc !== String(clip.id) || videoEl.querySelector('source')?.getAttribute('src') !== clip.relative_path) {
      videoEl.setAttribute('data-clip-id', String(clip.id));
      videoEl.poster = clip.thumbUrl || window.currentSetCover || '';
      const srcEl = document.getElementById('studioVideoSource') || videoEl.querySelector('source');
      if (srcEl) {
        srcEl.src = clip.relative_path;
      } else {
        videoEl.src = clip.relative_path;
      }
      videoEl.load();

      const storageKey = `vault_video_pos_${window.currentSetId}_${clip.id}`;
      const savedTime = parseFloat(localStorage.getItem(storageKey) || '0');
      const notice = document.getElementById('resumeNotice');
      videoEl.addEventListener('loadedmetadata', () => {
        if (savedTime > 5 && savedTime < (videoEl.duration || 0) - 10) {
          videoEl.currentTime = savedTime;
          if (notice) {
            notice.style.display = 'block';
            notice.textContent = `↺ Resumed Clip #${clip.clipCode} from ${formatDuration(Math.floor(savedTime))}`;
          }
        } else if (notice) {
          notice.style.display = 'none';
        }
        if (autoPlay) {
          videoEl.play().catch(() => {});
        }
      }, { once: true });
    } else if (autoPlay) {
      videoEl.play().catch(() => {});
    }
  }
};

window.stepCollectionClip = function(delta) {
  const clips = window.currentSetClips || [];
  if (clips.length <= 1) return;
  const nextIdx = ((window.currentActiveClipIdx || 0) + delta + clips.length) % clips.length;
  window.selectCollectionClip(nextIdx, true);
};

// Inline Release Date Editor
window.toggleSetDateEditor = function(show) {
  const badge = document.getElementById('setDateBadge');
  const editor = document.getElementById('setDateEditor');
  const input = document.getElementById('setDateInput');

  const shouldShow = show !== undefined ? show : (editor && editor.style.display === 'none');
  if (badge) badge.style.display = shouldShow ? 'none' : 'inline-flex';
  if (editor) {
    editor.style.display = shouldShow ? 'inline-flex' : 'none';
    if (shouldShow && input) {
      input.focus();
      if (input.showPicker) {
        try { input.showPicker(); } catch (_) {}
      }
    }
  }
};

window.saveSetReleaseDate = async function(setId, slug) {
  const input = document.getElementById('setDateInput');
  if (!input) return;

  const newDate = input.value.trim();
  if (!newDate) {
    showToast('Please select a valid release date');
    return;
  }

  try {
    showToast('Updating release date...');
    await API.updateSet(setId, { release_date: newDate });
    showToast(`Release date updated to ${formatDate(newDate)}! ✓`);

    const main = document.getElementById('appMain');
    await renderSetDetail(main, slug || setId);
  } catch (err) {
    showToast('Failed to update release date: ' + err.message);
  }
};

window.triggerRescanSet = async function(setId, slug) {
  try {
    showToast('Re-scanning set folder on disk...');
    const res = await API.rescanSet(setId);
    showToast(`Re-scan complete! (${res.photosCount} photos, ${res.videosCount} videos) ✓`);
    const main = document.getElementById('appMain');
    await renderSetDetail(main, slug || setId);
  } catch (err) {
    showToast('Re-scan failed: ' + err.message);
  }
};

// AI Face Recognition & Co-Star Identification
window.triggerScanCoStars = async function(setId, slug) {
  const btn = document.getElementById('btnScanPerformers');
  const container = document.getElementById('coStarsScanContainer');
  if (!container) return;

  if (container.style.display !== 'none' && !btn?.dataset?.scanning) {
    container.style.display = 'none';
    return;
  }

  container.style.display = 'block';
  container.innerHTML = `
    <div style="display:flex; align-items:center; gap:12px; padding:8px 0;">
      <div class="spinner" style="width:20px; height:20px; border-width:2px;"></div>
      <span style="font-size:13px; color:#fff;">Analyzing set stills with UltraFace & ArcFace ONNX...</span>
    </div>
  `;

  if (btn) {
    btn.dataset.scanning = '1';
    btn.innerHTML = '<span>⏳ Scanning Faces...</span>';
  }

  try {
    const status = await API.getFaceAiStatus();
    if (!status.enrolledPerformers || status.enrolledPerformers === 0) {
      container.innerHTML = `
        <div style="display:flex; align-items:center; gap:12px; padding:8px 0;">
          <div class="spinner" style="width:20px; height:20px; border-width:2px;"></div>
          <span style="font-size:13px; color:#fff;">First-time setup: Enrolling performers for face matching...</span>
        </div>
      `;
      await API.enrollAllPerformers(false);
    }

    const res = await API.identifySetPerformers(setId, 8);
    if (!res.success) {
      throw new Error(res.error || 'Failed to identify performers');
    }

    const hasSuggestions = res.suggestions && res.suggestions.length > 0;
    const hasCredited = res.credited && res.credited.length > 0;

    let html = `
      <div class="costars-header">
        <div class="costars-title-wrap">
          <span class="costars-badge">🤖 AI Face Recognition</span>
          <span style="font-size:14px; font-weight:800; color:#fff;">Performer Identification & Co-Stars</span>
          <span style="font-size:12px; color:var(--text-dim); margin-left:6px;">(${res.stillsScanned} stills scanned • ${res.totalFacesDetected} faces detected)</span>
        </div>
        <button class="lb-btn lb-btn-close" style="font-size:16px; padding:2px 8px; cursor:pointer;" onclick="closeCoStarsPanel()" title="Close">&times;</button>
      </div>
    `;

    if (hasSuggestions) {
      html += `
        <div style="font-size:12px; font-weight:800; color:var(--accent-ruby); text-transform:uppercase; letter-spacing:0.8px; margin-bottom:10px;">
          ✦ Suggested Uncredited Co-Stars
        </div>
        <div class="costars-suggestions-list">
          ${res.suggestions.map(sug => `
            <div class="costar-suggestion-card">
              <div class="costar-performer-info">
                <img src="${sug.avatar || '/assets/demo/avatars/default.webp'}" alt="${sug.name}" class="costar-avatar" onerror="this.src='/assets/demo/avatars/default.webp'">
                <div>
                  <a href="#/models/${sug.slug}" class="costar-name-link" target="_blank">
                    ${sug.name} ↗
                  </a>
                  <div style="display:flex; align-items:center; gap:8px; margin-top:4px;">
                    <span class="costar-confidence-badge">${sug.confidence}% Match</span>
                    ${sug.country ? `<span style="font-size:11px; color:var(--text-muted);">${sug.country}</span>` : ''}
                    <span style="font-size:11px; color:var(--text-dim);">${sug.detectionsCount} face ${sug.detectionsCount === 1 ? 'sighting' : 'sightings'}</span>
                  </div>
                </div>
              </div>
              <button type="button" class="costar-btn-add" onclick="addCoStarToSet('${setId}', '${sug.modelId}', '${slug}')">
                <span>+ Add as Co-Star</span>
              </button>
            </div>
          `).join('')}
        </div>
      `;
    } else {
      html += `
        <div style="padding:10px 0; color:var(--text-muted); font-size:13px;">
          ✓ All detected faces in this release match the credited performer(s). No uncredited co-stars found.
        </div>
      `;
    }

    if (hasCredited) {
      html += `
        <div class="costar-verified-wrap">
          <span style="font-size:11px; font-weight:700; color:var(--text-dim); text-transform:uppercase;">Verified Cast:</span>
          ${res.credited.map(c => `
            <span class="costar-verified-chip">
              <span style="color:#2ed573;">✓</span>
              <strong>${c.name}</strong>
              <span style="color:var(--text-dim); font-size:11px;">(${c.confidence}% match)</span>
            </span>
          `).join('')}
        </div>
      `;
    }

    container.innerHTML = html;
  } catch (err) {
    container.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span style="color:#ff1744; font-size:13px;">AI Co-Star identification error: ${err.message}</span>
        <button class="lb-btn lb-btn-close" style="font-size:14px;" onclick="closeCoStarsPanel()">&times;</button>
      </div>
    `;
  } finally {
    if (btn) {
      delete btn.dataset.scanning;
      btn.innerHTML = '<span>🤖 Identify Co-Stars</span>';
    }
  }
};

window.closeCoStarsPanel = function() {
  const container = document.getElementById('coStarsScanContainer');
  if (container) container.style.display = 'none';
};

window.addCoStarToSet = async function(setId, modelId, slug) {
  try {
    showToast('Linking co-star to release...');
    await API.addSetPerformer(setId, modelId, 0);
    showToast('Co-star added to release successfully! ✓');
    const main = document.getElementById('appMain');
    await renderSetDetail(main, slug || setId);
  } catch (err) {
    showToast('Failed to add co-star: ' + err.message);
  }
};

window.removeCoStarFromSet = async function(setId, modelId, slug) {
  try {
    showToast('Removing performer from release...');
    await API.removeSetPerformer(setId, modelId);
    showToast('Performer removed from release. ✓');
    const main = document.getElementById('appMain');
    await renderSetDetail(main, slug || setId);
  } catch (err) {
    showToast('Failed to remove performer: ' + err.message);
  }
};

// Inline Set Title Editor
window.toggleSetTitleEditor = function(show) {
  const headingRow = document.getElementById('setTitleDisplayRow');
  const editor = document.getElementById('setTitleEditor');
  const input = document.getElementById('setTitleInput');

  const shouldShow = show !== undefined ? show : (editor && editor.style.display === 'none');
  if (headingRow) headingRow.style.display = shouldShow ? 'none' : 'flex';
  if (editor) {
    editor.style.display = shouldShow ? 'flex' : 'none';
    if (shouldShow && input) {
      input.focus();
      input.select();
    }
  }
};

window.saveSetTitle = async function(setId) {
  const input = document.getElementById('setTitleInput');
  if (!input) return;

  const newTitle = input.value.trim();
  if (!newTitle) {
    showToast('Set title cannot be empty');
    return;
  }

  try {
    showToast('Updating set title...');
    await API.updateSet(setId, { title: newTitle });
    const heading = document.getElementById('setTitleHeading');
    if (heading) heading.textContent = newTitle;
    window.currentSetTitle = newTitle;
    window.toggleSetTitleEditor(false);
    showToast('Set title updated! ✓');
  } catch (err) {
    showToast('Failed to update title: ' + err.message);
  }
};

// Interactive 5-Star Rating
window.hoverStarRating = function(score) {
  const picker = document.getElementById('starsPicker');
  if (!picker) return;
  const stars = picker.querySelectorAll('.star-item');
  stars.forEach((star, index) => {
    star.classList.toggle('hover-active', index < score);
  });
};

window.resetStarRating = function() {
  const picker = document.getElementById('starsPicker');
  if (!picker) return;
  const stars = picker.querySelectorAll('.star-item');
  stars.forEach(star => star.classList.remove('hover-active'));
};

window.applyStarRating = async function(setId, score) {
  try {
    const picker = document.getElementById('starsPicker');
    const currentRating = picker && picker.dataset.userRating ? Number(picker.dataset.userRating) : null;
    const targetScore = (score === currentRating || score === null || score === undefined) ? null : Number(score);

    if (targetScore) {
      showToast(`Saving star rating (${targetScore} ★)...`);
    } else {
      showToast('Clearing star rating...');
    }

    const res = await API.rateSet(setId, targetScore);
    const newRating = res.user_rating;

    // Update in-memory set object if cached
    if (window.currentSetDetailData && (window.currentSetDetailData.id === setId || window.currentSetDetailData.slug === setId)) {
      window.currentSetDetailData.user_rating = newRating;
    }
    if (Array.isArray(window.currentSetsList)) {
      const match = window.currentSetsList.find(s => s.id === setId || s.slug === setId);
      if (match) match.user_rating = newRating;
    }

    if (picker) {
      picker.dataset.userRating = newRating || '';
      const stars = picker.querySelectorAll('.star-item');
      stars.forEach((star, index) => {
        star.classList.toggle('filled', Boolean(newRating && (index + 1) <= newRating));
        star.classList.remove('hover-active');
      });
    }

    const badge = document.getElementById('setRatingBadge');
    if (badge) {
      badge.textContent = newRating ? `★ ${newRating} / 5` : 'Not rated';
    }

    // Update or remove clear button
    const widget = document.getElementById('setRatingWidget');
    if (widget) {
      let clearBtn = widget.querySelector('.btn-clear-rating');
      if (newRating) {
        if (!clearBtn) {
          clearBtn = document.createElement('button');
          clearBtn.type = 'button';
          clearBtn.className = 'btn-clear-rating';
          clearBtn.title = 'Clear Star Rating';
          clearBtn.style.cssText = 'background:none; border:none; color:var(--text-dim); cursor:pointer; font-size:12px; padding:0 4px; line-height:1;';
          clearBtn.textContent = '✕';
          clearBtn.onclick = () => applyStarRating(setId, null);
          if (badge && badge.nextSibling) {
            widget.insertBefore(clearBtn, badge.nextSibling);
          } else {
            widget.appendChild(clearBtn);
          }
        }
      } else if (clearBtn) {
        clearBtn.remove();
      }
    }

    // Synchronize cards on page
    document.querySelectorAll(`.set-card[data-id="${setId}"]`).forEach(card => {
      let b = card.querySelector('.badge-user-rating');
      if (newRating) {
        if (!b) {
          const badgesWrap = card.querySelector('.card-badges');
          if (badgesWrap) {
            b = document.createElement('span');
            b.className = 'badge-user-rating';
            badgesWrap.appendChild(b);
          }
        }
        if (b) {
          b.textContent = `★ ${newRating}`;
          b.title = `Your Star Rating: ${newRating} / 5 stars`;
          b.style.display = 'inline-flex';
        }
      } else if (b) {
        b.remove();
      }
    });

    if (targetScore) {
      showToast(`Rating saved to metadata.json (${newRating} ★)!`);
    } else {
      showToast('Rating cleared and updated in metadata.json');
    }
  } catch (err) {
    showToast('Failed to save rating: ' + err.message);
  }
};

window.resetSetToStudioRating = async function(setId, studioScore) {
  if (!studioScore) return;
  try {
    showToast(`Restoring Studio Rating (★ ${Number(studioScore).toFixed(2)})...`);
    await API.updateSet(setId, { rating: Number(studioScore) });
    const badge = document.getElementById('setRatingBadge');
    if (badge) {
      badge.textContent = `★ ${Number(studioScore).toFixed(2)}`;
    }
    const picker = document.getElementById('starsPicker');
    if (picker) {
      picker.dataset.rating = studioScore;
      const normalized = studioScore > 5 ? Math.round(studioScore / 2) : Math.round(studioScore);
      picker.querySelectorAll('.star-item').forEach((star, index) => {
        star.classList.toggle('filled', index < normalized);
      });
    }
    showToast(`Restored to Studio Rating ★ ${Number(studioScore).toFixed(2)}!`);
  } catch (err) {
    showToast('Failed to restore studio rating: ' + err.message);
  }
};

// Inline Description & Synopsis Visibility Management
window.toggleSynopsisVisibility = function(forceShow) {
  const body = document.getElementById('synopsisContentWrapper');
  const btn = document.getElementById('btnToggleSynopsis');
  const statusText = document.getElementById('synopsisToggleStatusText');
  const btnEdit = document.getElementById('btnEditDesc');
  const editor = document.getElementById('setDescEditor');

  if (!body) return;

  const isCurrentlyVisible = body.style.display !== 'none';
  const newVisible = forceShow !== undefined ? forceShow : !isCurrentlyVisible;

  body.style.display = newVisible ? 'block' : 'none';
  if (btn) {
    btn.classList.toggle('active', newVisible);
  }
  if (statusText) {
    statusText.textContent = newVisible ? 'Synopsis: ON' : 'Synopsis: OFF';
  }
  if (btnEdit) {
    btnEdit.style.display = newVisible ? (editor && editor.style.display !== 'none' ? 'none' : 'inline-block') : 'none';
  }
  if (!newVisible && editor) {
    editor.style.display = 'none';
    const textEl = document.getElementById('setDescriptionText');
    if (textEl) textEl.style.display = 'block';
  }

  localStorage.setItem('vault_synopsis_visible', newVisible ? 'true' : 'false');
};

window.jumpToSceneTimestamp = function(seconds) {
  const video = document.getElementById('studioVideoPlayer');
  if (video && typeof seconds === 'number' && !isNaN(seconds)) {
    video.currentTime = seconds;
    video.play().catch(() => {});
    showToast(`▶ Jumped to Scene at ${formatDuration(seconds)}`);
  }
};

window.toggleSetDescEditor = function(show) {
  const textEl = document.getElementById('setDescriptionText');
  const editor = document.getElementById('setDescEditor');
  const btnEdit = document.getElementById('btnEditDesc');
  const textarea = document.getElementById('setDescTextarea');

  const shouldShow = show !== undefined ? show : (editor && editor.style.display === 'none');
  if (shouldShow) {
    window.toggleSynopsisVisibility(true);
  }
  if (textEl) textEl.style.display = shouldShow ? 'none' : 'block';
  if (btnEdit) btnEdit.style.display = shouldShow ? 'none' : 'inline-block';
  if (editor) {
    editor.style.display = shouldShow ? 'flex' : 'none';
    if (shouldShow && textarea) {
      textarea.focus();
      textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    }
  }
};

window.saveSetDescription = async function(setId) {
  const textarea = document.getElementById('setDescTextarea');
  if (!textarea) return;

  const newDesc = textarea.value.trim();
  try {
    showToast('Saving synopsis to metadata.json...');
    await API.updateSetMetadata(setId, { description: newDesc });
    const textEl = document.getElementById('setDescriptionText');
    if (textEl) {
      textEl.textContent = newDesc || 'Studio exclusive local release.';
    }
    const headerDescEl = document.getElementById('setHeaderDescriptionText');
    if (headerDescEl) {
      headerDescEl.textContent = newDesc || 'Studio exclusive local release.';
    }
    const metaDescEl = document.getElementById('metaFormDescription');
    if (metaDescEl) {
      metaDescEl.value = newDesc;
    }
    if (window.currentSetDetailData) {
      window.currentSetDetailData.description = newDesc;
    }
    window.toggleSetDescEditor(false);
    showToast('Synopsis updated and saved to metadata.json! ✓');
  } catch (err) {
    showToast('Failed to save description: ' + err.message);
  }
};

// Unified Set Metadata & Tag Classifications Form (persisting to metadata.json)
const METADATA_TAG_CATEGORIES = [
  { value: 'general', label: 'General' },
  { value: 'attire', label: 'Attire' },
  { value: 'setting', label: 'Setting' },
  { value: 'pose', label: 'Pose' },
  { value: 'appearance', label: 'Appearance' },
  { value: 'lighting', label: 'Lighting' }
];

window.toggleSetMetadataForm = function(forceOpen) {
  const panel = document.getElementById('setMetadataFormPanel');
  const triggerBtn = document.getElementById('btnOpenSetMetadataForm');
  if (!panel) return;

  const isCurrentlyOpen = panel.style.display !== 'none';
  const shouldOpen = forceOpen !== undefined ? Boolean(forceOpen) : !isCurrentlyOpen;

  panel.style.display = shouldOpen ? 'block' : 'none';
  if (triggerBtn) {
    triggerBtn.classList.toggle('active', shouldOpen);
  }

  if (shouldOpen) {
    window.resetSetMetadataForm();
    if (!window.allAvailableTags) {
      API.getTags().then(tags => {
        window.allAvailableTags = tags;
        window.renderMetaQuickTagsBar();
      }).catch(() => {});
    } else {
      window.renderMetaQuickTagsBar();
    }
  }
};

window.resetSetMetadataForm = function() {
  const set = window.currentSetDetailData;
  if (!set) return;

  const dateInput = document.getElementById('metaFormReleaseDate');
  const descInput = document.getElementById('metaFormDescription');
  const newTagInput = document.getElementById('metaFormNewTagName');

  if (dateInput) dateInput.value = (set.release_date || '').slice(0, 10);
  const shootDateInput = document.getElementById('metaFormShootDate');
  if (shootDateInput) shootDateInput.value = (set.shoot_date || '').slice(0, 10);
  if (descInput) descInput.value = set.description || '';
  if (newTagInput) newTagInput.value = '';

  window.stagedMetadataTags = (set.tags || []).map(t => ({
    name: t.name,
    slug: t.slug || t.name.toLowerCase().replace(/\s+/g, '-'),
    category: t.category || 'general'
  }));

  window.renderStagedMetadataTags();
  window.renderMetaQuickTagsBar();
};

window.setMetaFormDateToday = function() {
  const dateInput = document.getElementById('metaFormReleaseDate');
  if (dateInput) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }
};

window.clearMetaFormDate = function() {
  const dateInput = document.getElementById('metaFormReleaseDate');
  if (dateInput) {
    dateInput.value = '';
  }
};

window.renderStagedMetadataTags = function() {
  const container = document.getElementById('metaFormStagedTagsList');
  const countEl = document.getElementById('metaFormTagsCount');
  const tags = Array.isArray(window.stagedMetadataTags) ? window.stagedMetadataTags : [];

  if (countEl) countEl.textContent = String(tags.length);
  if (!container) return;

  if (tags.length === 0) {
    container.innerHTML = `<span style="color:var(--text-dim); font-size:12.5px;">No tags assigned yet. Add tag classifications below or click quick-select tags.</span>`;
    return;
  }

  container.innerHTML = tags.map((tag, idx) => {
    const safeName = escapeHtml(tag.name);
    const cat = tag.category || 'general';
    return `
      <span class="meta-staged-tag-chip cat-${escapeHtml(cat)}">
        <span>#${safeName}</span>
        <select class="meta-tag-cat-inline-select" onchange="updateStagedMetadataTagCategory(${idx}, this.value)" title="Change tag classification category">
          ${METADATA_TAG_CATEGORIES.map(c => `
            <option value="${c.value}" ${c.value === cat ? 'selected' : ''}>${c.label}</option>
          `).join('')}
        </select>
        <button type="button" class="meta-tag-remove-btn" onclick="removeStagedMetadataTag(${idx})" title="Remove tag #${safeName}">&times;</button>
      </span>
    `;
  }).join('');
};

window.renderMetaQuickTagsBar = function() {
  const bar = document.getElementById('metaFormQuickTagsBar');
  if (!bar) return;

  const stagedNames = new Set((window.stagedMetadataTags || []).map(t => t.name.toLowerCase()));
  const catalogTags = Array.isArray(window.allAvailableTags) && window.allAvailableTags.length > 0
    ? window.allAvailableTags
    : [
        { name: 'Outdoor', category: 'setting' },
        { name: 'Bikini', category: 'attire' },
        { name: 'Lingerie', category: 'attire' },
        { name: 'Beach', category: 'setting' },
        { name: 'Blonde', category: 'appearance' },
        { name: 'Brunette', category: 'appearance' },
        { name: 'Natural Light', category: 'lighting' },
        { name: 'Close-Up', category: 'pose' }
      ];

  const available = catalogTags
    .filter(t => t && t.name && !stagedNames.has(t.name.toLowerCase()))
    .slice(0, 12);

  if (available.length === 0) {
    bar.innerHTML = '';
    return;
  }

  bar.innerHTML = `
    <span style="font-size:11px; color:var(--text-dim); font-weight:600; margin-right:4px;">Quick Add:</span>
    ${available.map(t => {
      const safeName = escapeHtml(t.name);
      const safeCat = escapeHtml(t.category || 'general');
      const jsName = String(t.name).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const jsCat = String(t.category || 'general').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      return `
        <button type="button" class="meta-quick-tag-btn" onclick="addStagedMetadataTag('${jsName}', '${jsCat}')" title="Add #${safeName} (${safeCat})">
          + #${safeName} <span style="opacity:0.65;">(${safeCat})</span>
        </button>
      `;
    }).join('')}
  `;
};

window.addStagedMetadataTag = function(name, category = 'general') {
  if (!name) return;
  if (!Array.isArray(window.stagedMetadataTags)) {
    window.stagedMetadataTags = [];
  }

  const parts = String(name)
    .split(',')
    .map(s => s.trim().replace(/^#+/, '').trim())
    .filter(Boolean);

  for (const part of parts) {
    const existing = window.stagedMetadataTags.find(t => t.name.toLowerCase() === part.toLowerCase());
    if (existing) {
      if (category) existing.category = category;
    } else {
      window.stagedMetadataTags.push({
        name: part,
        slug: part.toLowerCase().replace(/\s+/g, '-'),
        category: category || 'general'
      });
    }
  }

  window.renderStagedMetadataTags();
  window.renderMetaQuickTagsBar();
};

window.addTagFromMetaFormInput = function() {
  const input = document.getElementById('metaFormNewTagName');
  const select = document.getElementById('metaFormNewTagCategory');
  const dropdown = document.getElementById('metaFormTagSuggestions');
  if (dropdown) dropdown.style.display = 'none';

  if (!input) return;
  const val = input.value.trim();
  if (!val) {
    showToast('Enter one or more tag names to add');
    input.focus();
    return;
  }

  const cat = select ? select.value : 'general';
  window.addStagedMetadataTag(val, cat);
  input.value = '';
  input.focus();
};

window.onMetaFormTagInput = function(val) {
  const dropdown = document.getElementById('metaFormTagSuggestions');
  if (!dropdown) return;

  const lastSegment = String(val || '').split(',').pop().trim().toLowerCase().replace(/^#+/, '');
  if (!lastSegment || !Array.isArray(window.allAvailableTags) || window.allAvailableTags.length === 0) {
    dropdown.style.display = 'none';
    return;
  }

  const matches = window.allAvailableTags
    .filter(t => t.name.toLowerCase().includes(lastSegment) || (t.slug && t.slug.toLowerCase().includes(lastSegment)))
    .slice(0, 8);

  if (matches.length === 0) {
    dropdown.style.display = 'none';
    return;
  }

  dropdown.innerHTML = matches.map(t => {
    const jsName = String(t.name).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const jsCat = String(t.category || 'general').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    return `
      <div class="tag-autocomplete-item" onclick="selectMetaFormTagSuggestion('${jsName}', '${jsCat}')">
        <span style="font-weight:600;">#${escapeHtml(t.name)}</span>
        <span class="tag-autocomplete-cat">${escapeHtml(t.category || 'general')}</span>
      </div>
    `;
  }).join('');
  dropdown.style.display = 'block';
};

window.selectMetaFormTagSuggestion = function(name, category) {
  const input = document.getElementById('metaFormNewTagName');
  const select = document.getElementById('metaFormNewTagCategory');
  const dropdown = document.getElementById('metaFormTagSuggestions');
  if (dropdown) dropdown.style.display = 'none';

  if (select && category) select.value = category;
  window.addStagedMetadataTag(name, category || (select ? select.value : 'general'));
  if (input) {
    input.value = '';
    input.focus();
  }
};

window.removeStagedMetadataTag = function(idx) {
  if (!Array.isArray(window.stagedMetadataTags)) return;
  window.stagedMetadataTags.splice(idx, 1);
  window.renderStagedMetadataTags();
  window.renderMetaQuickTagsBar();
};

window.updateStagedMetadataTagCategory = function(idx, newCategory) {
  if (!Array.isArray(window.stagedMetadataTags) || !window.stagedMetadataTags[idx]) return;
  window.stagedMetadataTags[idx].category = newCategory || 'general';
  window.renderStagedMetadataTags();
};

window.submitSetMetadataForm = async function(setId, slug) {
  const dateInput = document.getElementById('metaFormReleaseDate');
  const descInput = document.getElementById('metaFormDescription');
  const newTagInput = document.getElementById('metaFormNewTagName');
  const newTagCat = document.getElementById('metaFormNewTagCategory');
  const submitBtn = document.getElementById('btnSaveSetMetadataSubmit');

  // If the user typed a tag into the input box without clicking "+ Add Tag", include it automatically
  if (newTagInput && newTagInput.value.trim()) {
    window.addStagedMetadataTag(newTagInput.value.trim(), newTagCat ? newTagCat.value : 'general');
    newTagInput.value = '';
  }

  const release_date = dateInput ? (dateInput.value.trim() || null) : undefined;
  const shootDateInput = document.getElementById('metaFormShootDate');
  const shoot_date = shootDateInput ? (shootDateInput.value.trim() || null) : undefined;
  const description = descInput ? descInput.value.trim() : undefined;
  const tags = Array.isArray(window.stagedMetadataTags) ? window.stagedMetadataTags : [];

  try {
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = '⏳ Saving to metadata.json...';
    }

    const res = await API.updateSetMetadata(setId, {
      release_date,
      shoot_date,
      description,
      tags
    });

    const updatedSet = res.set;
    if (updatedSet) {
      window.currentSetDetailData = updatedSet;
      window.stagedMetadataTags = (updatedSet.tags || []).map(t => ({
        name: t.name,
        slug: t.slug || t.name.toLowerCase().replace(/\s+/g, '-'),
        category: t.category || 'general'
      }));

      // Update release date display in-place
      const dateDisplay = document.getElementById('setDateDisplay');
      if (dateDisplay) {
        dateDisplay.textContent = updatedSet.release_date ? formatDate(updatedSet.release_date) : 'Set Date';
      }
      const inlineDateInput = document.getElementById('setDateInput');
      if (inlineDateInput) {
        inlineDateInput.value = (updatedSet.release_date || '').slice(0, 10);
      }

      // Update description displays in-place
      const headerDescEl = document.getElementById('setHeaderDescriptionText');
      if (headerDescEl) {
        headerDescEl.textContent = updatedSet.description || 'Studio exclusive local release.';
      }
      const videoDescEl = document.getElementById('setDescriptionText');
      if (videoDescEl) {
        videoDescEl.textContent = updatedSet.description || 'Studio exclusive local release.';
      }
      const videoDescTextarea = document.getElementById('setDescTextarea');
      if (videoDescTextarea) {
        videoDescTextarea.value = updatedSet.description || '';
      }

      // Update tags list in-place
      const tagListEl = document.getElementById('setTagsList');
      const updatedTags = updatedSet.tags || [];
      if (tagListEl) {
        if (updatedTags.length === 0) {
          tagListEl.innerHTML = '<span id="noTagsNotice" style="color:var(--text-dim); font-size:13px;">No tags detected yet. Click "+ Add Tag" or "Auto-Tag & Describe" above.</span>';
        } else {
          tagListEl.innerHTML = updatedTags.map(t => `
            <span class="tag-chip cat-${escapeHtml(t.category || 'general')}" id="tag-chip-${t.id}">
              <a href="#/sets?tag=${encodeURIComponent(t.slug || t.name)}" style="color:inherit; text-decoration:none;">
                #${escapeHtml(t.name)}
              </a>
              ${t.confidence ? `<span class="tag-confidence" title="Confidence">${Math.round(t.confidence * 100)}%</span>` : ''}
              <button class="tag-delete-btn" title="Remove Tag" onclick="deleteSetTag('${updatedSet.id}', ${t.id}, '${updatedSet.slug}')">&times;</button>
            </span>
          `).join('');
        }
      }

      const tagsCountLabel = document.getElementById('setTagsCountLabel');
      if (tagsCountLabel) {
        tagsCountLabel.textContent = `Tags & Attributes (${updatedTags.length})`;
      }

      // Refresh global tags cache
      API.getTags().then(allTags => { window.allAvailableTags = allTags; }).catch(() => {});
    }

    window.toggleSetMetadataForm(false);
    showToast('✓ Release date, description & tag classifications saved to metadata.json!');
  } catch (err) {
    showToast('Failed to save metadata: ' + err.message);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '💾 Save to metadata.json';
    }
  }
};

// Manual Tagging Management
window.toggleAddTagInput = function(show) {
  const wrap = document.getElementById('addTagInputWrap');
  const input = document.getElementById('newTagInput');
  const btnToggle = document.getElementById('btnAddTagToggle');
  const dropdown = document.getElementById('tagAutocompleteList');

  const shouldShow = show !== undefined ? show : (wrap && wrap.style.display === 'none');
  if (wrap) wrap.style.display = shouldShow ? 'inline-block' : 'none';
  if (btnToggle) btnToggle.style.display = shouldShow ? 'none' : 'inline-flex';
  if (dropdown) dropdown.style.display = 'none';

  if (shouldShow && input) {
    input.value = '';
    input.focus();
    if (!window.allAvailableTags) {
      API.getTags().then(tags => { window.allAvailableTags = tags; }).catch(() => {});
    }
  }
};

window.onTagInputChanged = function(val) {
  const dropdown = document.getElementById('tagAutocompleteList');
  if (!dropdown) return;

  const query = (val || '').trim().toLowerCase();
  if (!query || !window.allAvailableTags || window.allAvailableTags.length === 0) {
    dropdown.style.display = 'none';
    return;
  }

  const matches = window.allAvailableTags.filter(t => 
    t.name.toLowerCase().includes(query) || (t.slug && t.slug.toLowerCase().includes(query))
  ).slice(0, 8);

  if (matches.length === 0) {
    dropdown.style.display = 'none';
    return;
  }

  dropdown.innerHTML = matches.map(t => `
    <div class="tag-autocomplete-item" onclick="selectTagAutocomplete('${t.name.replace(/'/g, "\\'")}', '${t.category || 'general'}')">
      <span style="font-weight:600;">#${t.name}</span>
      <span class="tag-autocomplete-cat">${t.category || 'general'}</span>
    </div>
  `).join('');
  dropdown.style.display = 'block';
};

window.selectTagAutocomplete = function(name, category) {
  const input = document.getElementById('newTagInput');
  const select = document.getElementById('newTagCategory');
  const dropdown = document.getElementById('tagAutocompleteList');

  if (input) input.value = name;
  if (select && category) select.value = category;
  if (dropdown) dropdown.style.display = 'none';

  if (window.currentSetId) {
    window.submitAddTag(window.currentSetId);
  }
};

window.handleTagInputKeydown = function(event, setId) {
  if (event.key === 'Enter') {
    event.preventDefault();
    window.submitAddTag(setId);
  } else if (event.key === 'Escape') {
    window.toggleAddTagInput(false);
  }
};

window.submitAddTag = async function(setId) {
  const input = document.getElementById('newTagInput');
  const select = document.getElementById('newTagCategory');
  const dropdown = document.getElementById('tagAutocompleteList');
  if (dropdown) dropdown.style.display = 'none';

  if (!input) return;
  const name = input.value.trim().replace(/^#+/, '');
  const category = select ? select.value : 'general';

  if (!name) {
    showToast('Please type a tag name');
    input.focus();
    return;
  }

  try {
    showToast(`Adding tag #${name}...`);
    const res = await API.addSetTag(setId, name, category);
    if (!res || !res.tag) throw new Error('Invalid response from server');

    const tag = res.tag;
    const tagList = document.getElementById('setTagsList');
    const noTagsNotice = document.getElementById('noTagsNotice');
    if (noTagsNotice) noTagsNotice.remove();

    // Remove existing chip if duplicate
    const existingChip = document.getElementById(`tag-chip-${tag.id}`);
    if (existingChip) existingChip.remove();

    // Create chip element
    const chip = document.createElement('span');
    chip.className = `tag-chip cat-${category}`;
    chip.id = `tag-chip-${tag.id}`;
    chip.innerHTML = `
      <a href="#/sets?tag=${encodeURIComponent(tag.slug || tag.name)}" style="color:inherit; text-decoration:none;">
        #${tag.name}
      </a>
      <span class="tag-confidence" title="Confidence">100%</span>
      <button class="tag-delete-btn" title="Remove Tag" onclick="deleteSetTag('${setId}', ${tag.id}, '${window.currentSetSlug || ''}')">&times;</button>
    `;

    if (tagList) tagList.appendChild(chip);

    // Update count in header
    const countEl = document.getElementById('setTagsCountLabel');
    if (countEl && tagList) {
      const totalChips = tagList.querySelectorAll('.tag-chip').length;
      countEl.textContent = `Tags & Attributes (${totalChips})`;
    }

    // Keep currentSetDetailData.tags in sync
    if (window.currentSetDetailData && Array.isArray(window.currentSetDetailData.tags)) {
      const existingIdx = window.currentSetDetailData.tags.findIndex(t => t.id === tag.id || t.name.toLowerCase() === tag.name.toLowerCase());
      if (existingIdx >= 0) {
        window.currentSetDetailData.tags[existingIdx] = tag;
      } else {
        window.currentSetDetailData.tags.push(tag);
      }
    }

    // Refresh cached tag list
    if (window.allAvailableTags && !window.allAvailableTags.some(t => t.id === tag.id)) {
      window.allAvailableTags.push(tag);
    }

    input.value = '';
    showToast(`Added tag #${tag.name} and synced to metadata.json! ✓`);
    input.focus();
  } catch (err) {
    showToast('Failed to add tag: ' + err.message);
  }
};

/**
 * 4. Models Directory View (Luxe Performer Showcase)
 */
async function renderModels(container) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading performers directory...</p></div>';

  const [models, stats, countriesData] = await Promise.all([
    API.getModels({ search: state.modelSearchQuery, sortBy: state.modelSortBy }),
    API.getStats(),
    API.getCountries().catch(() => [])
  ]);

  // Aggregate country distribution in database
  const countryCounts = {};
  models.forEach(m => {
    const c = (m.country || 'International').trim();
    countryCounts[c] = (countryCounts[c] || 0) + 1;
  });
  if (Array.isArray(countriesData)) {
    countriesData.forEach(item => {
      if (item.country && !countryCounts[item.country]) {
        countryCounts[item.country] = item.count;
      }
    });
  }

  // Client-side filtering: Country, Letter, Type (Favorites / 4K Videos)
  let filteredModels = models;

  if (state.modelFilterCountry && state.modelFilterCountry !== 'all') {
    const target = state.modelFilterCountry.toLowerCase().trim();
    filteredModels = filteredModels.filter(m => (m.country || 'International').toLowerCase().trim() === target);
  }

  if (state.modelFilterLetter && state.modelFilterLetter !== 'all') {
    filteredModels = filteredModels.filter(m => (m.name || '')[0]?.toUpperCase() === state.modelFilterLetter);
  }

  if (state.modelFilterType === 'favorites') {
    filteredModels = filteredModels.filter(m => isFavoriteModel(m.id));
  } else if (state.modelFilterType === 'videos') {
    filteredModels = filteredModels.filter(m => m.total_video_duration > 0);
  }

  // Client-side filtering: Age
  if (state.modelFilterAge && state.modelFilterAge !== 'all') {
    const targetAge = parseInt(state.modelFilterAge, 10);
    filteredModels = filteredModels.filter(m => calculateAge(m.birthdate, m.deathdate) === targetAge);
  }

  // Aggregate performer age distribution
  const ageCountMap = {};
  models.forEach(m => {
    const age = calculateAge(m.birthdate, m.deathdate);
    if (age !== null) {
      ageCountMap[age] = (ageCountMap[age] || 0) + 1;
    }
  });

  // Build sorted list of ages from 18, 19, 20, 21, 22...
  const distinctAges = Object.keys(ageCountMap).map(Number);
  const minAge = 18;
  const maxAge = Math.max(40, distinctAges.length > 0 ? Math.max(...distinctAges) : 40);
  const availableAges = [];
  for (let a = minAge; a <= maxAge; a++) {
    if (a <= 35 || ageCountMap[a]) {
      availableAges.push(a);
    }
  }

  // Letters present in directory
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  const isModelsEmpty = models.length > 0 && Boolean(models[0].is_missing);

  const emptyModelsBannerHtml = isModelsEmpty ? `
    <div class="empty-library-grayscale-banner">
      <div class="el-icon">👑</div>
      <div class="el-content">
        <div class="el-title">
          <span>Performer Directory Preview (Grayscale)</span>
          <span class="badge-type badge-missing" style="font-size:0.7rem; padding:2px 8px;">0 Performers in Vault</span>
        </div>
        <div class="el-desc">No local media folder has been mounted yet. All ${models.length} official studio performers are displayed in grayscale preview mode. Mount your media folder in Settings or scan to unlock full color galleries and offline playback.</div>
      </div>
      <div class="el-actions">
        <button onclick="openSettingsModal(); if(window.switchSettingsTab) window.switchSettingsTab('storage');" class="btn-primary btn-sm">📁 Mount Media Folder</button>
        <button onclick="triggerScan()" class="btn-secondary btn-sm">🔄 Scan Library</button>
      </div>
    </div>
  ` : '';

  container.innerHTML = `
    ${emptyModelsBannerHtml}

    <!-- Models Directory Banner -->
    <section class="models-header-banner">
      <div class="models-header-content">
        <div class="models-title-group">
          <h1>
            <span>Studio Performers</span>
            <span class="logo-badge">${isModelsEmpty ? 'CATALOG ROSTER' : 'EXCLUSIVES'}</span>
          </h1>
          <p class="models-title-desc">
            Explore ${models.length} resident studio models, multi-set photo galleries, and 4K cinema releases. Filter by performer origin country, letter, or favorites.
          </p>
        </div>

        <div class="models-header-stats">
          <div class="model-header-stat-box">
            <div class="num">${models.length}</div>
            <div class="lbl">Registered Models</div>
          </div>
          <div class="model-header-stat-box">
            <div class="num">${isModelsEmpty ? 2086 : (stats.setCount || 0)}</div>
            <div class="lbl">${isModelsEmpty ? 'Official Sets' : 'Archived Sets'}</div>
          </div>
          <div class="model-header-stat-box">
            <div class="num">${(isModelsEmpty ? 252604 : (stats.photoCount || 0)).toLocaleString()}</div>
            <div class="lbl">Ultra-HD Stills</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Toolbar: Search, Filters, Country Dropdown, Sort & Alphabet Jump Bar -->
    <div class="models-toolbar">
      <div class="models-toolbar-row">
        <!-- Live Search -->
        <div class="models-search-wrap">
          <svg class="models-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="modelSearchInput" class="models-search-input" placeholder="Search performer, origin, bio..." value="${state.modelSearchQuery || ''}">
          ${state.modelSearchQuery ? `<button class="models-search-clear" onclick="clearModelSearch()">&times;</button>` : ''}
        </div>

        <!-- Filter Pills & Sort Selector -->
        <div class="models-toolbar-controls">
          <div class="models-filter-pills">
            <button class="models-filter-pill ${state.modelFilterType === 'all' ? 'active' : ''}" onclick="setModelFilterType('all')">
              All (${models.length})
            </button>
            <button class="models-filter-pill ${state.modelFilterType === 'favorites' ? 'active' : ''}" onclick="setModelFilterType('favorites')">
              ★ Favorites (${state.favoriteModels.length})
            </button>
          </div>

          <div class="models-select-wrap">
            <span>Sort by:</span>
            <select class="models-sort-select" onchange="setModelSort(this.value)">
              <option value="sets" ${state.modelSortBy === 'sets' ? 'selected' : ''}>Most Releases</option>
              <option value="rating" ${state.modelSortBy === 'rating' ? 'selected' : ''}>★ Highest Studio Rating</option>
              <option value="name" ${state.modelSortBy === 'name' ? 'selected' : ''}>Alphabetical (A → Z)</option>
              <option value="country" ${state.modelSortBy === 'country' ? 'selected' : ''}>🌍 Nationality / Origin</option>
              <option value="age" ${state.modelSortBy === 'age' ? 'selected' : ''}>🎂 Age (Youngest First)</option>
              <option value="age_desc" ${state.modelSortBy === 'age_desc' ? 'selected' : ''}>🎂 Age (Oldest First)</option>
              <option value="photos" ${state.modelSortBy === 'photos' ? 'selected' : ''}>Most Stills</option>
              <option value="views" ${state.modelSortBy === 'views' ? 'selected' : ''}>Most Viewed</option>
              <option value="recent" ${state.modelSortBy === 'recent' ? 'selected' : ''}>Recently Added</option>
              <option value="shoot_date" ${state.modelSortBy === 'shoot_date' ? 'selected' : ''}>🎬 Production Shoot Date (Newest)</option>
              <option value="shoot_date_asc" ${state.modelSortBy === 'shoot_date_asc' ? 'selected' : ''}>🎬 Production Shoot Date (Oldest)</option>
            </select>
          </div>
        </div>
      </div>

      <!-- InTheCrack-Style Mutually Exclusive Bars: Age (Collections #4) vs Nationality (Collections #5) vs Alphabetical -->
      ${(state.modelSortBy === 'age' || state.modelSortBy === 'age_desc' || (state.modelFilterAge && state.modelFilterAge !== 'all')) ? `
        <!-- InTheCrack Signature Collections #4: SORT BY AGE Bar (No Alphabetical Bar) -->
        <div class="age-jump-bar">
          <span class="alphabet-jump-label">SORT BY AGE:</span>
          <button class="age-btn ${state.modelFilterAge === 'all' ? 'active' : ''}" onclick="setModelAge('all')">ALL</button>
          ${availableAges.map(age => {
            const count = ageCountMap[age] || 0;
            return `
              <button class="age-btn ${state.modelFilterAge === String(age) ? 'active' : ''}" 
                      onclick="setModelAge('${age}')" 
                      title="${count > 0 ? `${count} performer${count > 1 ? 's' : ''} aged ${age}` : `Filter by age ${age}`}">
                ${age}
              </button>
            `;
          }).join('')}
        </div>
      ` : (state.modelSortBy === 'country' || (state.modelFilterCountry && state.modelFilterCountry !== 'all')) ? `
        <!-- InTheCrack Signature Collections #5: SORT BY NATIONALITY Bar (No Alphabetical Bar) -->
        <div style="margin-top: 14px;">
          ${createInTheCrackNationalityPickerHtml({
            activeCountry: state.modelFilterCountry,
            countryCounts,
            onSelectFnName: 'toggleModelNationality',
            onClearFnName: 'clearModelCountryFilter',
            idPrefix: 'models',
            title: 'SORT BY NATIONALITY:'
          })}
        </div>
      ` : `
        <!-- Alphabet Quick Jump (Default / Alphabetical) -->
        <div class="alphabet-jump-bar">
          <span class="alphabet-jump-label">Jump to:</span>
          <button class="alphabet-btn ${state.modelFilterLetter === 'all' ? 'active' : ''}" onclick="setModelLetter('all')">ALL</button>
          ${alphabet.map(letter => `
            <button class="alphabet-btn ${state.modelFilterLetter === letter ? 'active' : ''}" onclick="setModelLetter('${letter}')">${letter}</button>
          `).join('')}
        </div>
      `}
    </div>

    <!-- Active Filter summary -->
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; font-size:13px; color:var(--text-dim); flex-wrap:wrap; gap:10px;">
      <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
        <span>Showing <strong>${filteredModels.length}</strong> of <strong>${models.length}</strong> performers</span>
        ${state.modelFilterCountry !== 'all' ? `<span>• Origin: <strong>${getCountryFlagImg(state.modelFilterCountry, '16x12')} ${state.modelFilterCountry}</strong></span>` : ''}
        ${state.modelFilterAge !== 'all' ? `<span>• Age <strong>${state.modelFilterAge} years</strong></span>` : ''}
        ${state.modelFilterLetter !== 'all' ? `<span>• Letter <strong>${state.modelFilterLetter}</strong></span>` : ''}
        ${state.modelFilterType === 'favorites' ? `<span>• <strong>Favorites Only</strong></span>` : ''}
        ${state.modelFilterType === 'videos' ? `<span>• <strong>4K Videos Only</strong></span>` : ''}
        ${state.modelSearchQuery ? `<span>• Matching "<strong>${state.modelSearchQuery}</strong>"</span>` : ''}
      </div>
      ${(state.modelFilterCountry !== 'all' || state.modelFilterAge !== 'all' || state.modelFilterLetter !== 'all' || state.modelFilterType !== 'all' || state.modelSearchQuery) ? `
        <button onclick="resetModelFilters()" style="color:var(--accent-ruby); font-size:12px; font-weight:700; cursor:pointer;">
          ✕ Reset all filters
        </button>
      ` : ''}
    </div>

    <!-- Models Grid -->
    ${filteredModels.length === 0 ? `
      <div class="loader-container">
        <h3>No matching performers found</h3>
        <p style="margin-top:8px;">Try clearing your country filter, search query, or letter filter.</p>
        <button onclick="resetModelFilters()" class="btn-primary" style="margin-top:16px;">Show All Performers</button>
      </div>
    ` : `
      <div class="models-grid-luxe">
        ${filteredModels.map(createModelCardHtml).join('')}
      </div>
    `}
  `;

  // Attach search listener
  const inputEl = document.getElementById('modelSearchInput');
  if (inputEl) {
    let timer;
    inputEl.addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        state.modelSearchQuery = e.target.value.trim();
        renderModels(container);
      }, 300);
    });
  }

  if (typeof window.initLazyImages === 'function') {
    window.initLazyImages(container);
  }
}


window.filterByPerformerCountry = function(country, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  state.modelFilterCountry = country;
  state.modelSortBy = 'country';
  if (window.location.hash !== '#/models') {
    window.location.hash = '#/models';
  } else {
    const main = document.getElementById('appMain');
    renderModels(main);
  }
};

window.setModelLetter = function(letter) {
  state.modelFilterLetter = letter;
  const main = document.getElementById('appMain');
  renderModels(main);
};

window.setModelFilterType = function(type) {
  state.modelFilterType = type;
  const main = document.getElementById('appMain');
  renderModels(main);
};

window.setModelAge = function(age) {
  const current = state.modelFilterAge;
  state.modelFilterAge = (current === String(age)) ? 'all' : String(age);
  if (state.modelFilterAge !== 'all' && state.modelSortBy !== 'age' && state.modelSortBy !== 'age_desc') {
    state.modelSortBy = 'age';
  }
  const main = document.getElementById('appMain');
  renderModels(main);
};

window.filterByPerformerAge = function(age, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  state.modelFilterAge = String(age);
  state.modelSortBy = 'age';
  if (window.location.hash !== '#/models') {
    window.location.hash = '#/models';
  } else {
    const main = document.getElementById('appMain');
    renderModels(main);
  }
};

window.setModelSort = function(sortBy) {
  state.modelSortBy = sortBy;
  if (sortBy !== 'country') {
    state.modelFilterCountry = 'all';
  }
  if (!sortBy.startsWith('age')) {
    state.modelFilterAge = 'all';
  }
  const main = document.getElementById('appMain');
  renderModels(main);
};

window.clearModelSearch = function() {
  state.modelSearchQuery = '';
  const main = document.getElementById('appMain');
  renderModels(main);
};

window.toggleModelNationality = function(country) {
  const current = (state.modelFilterCountry || 'all').toLowerCase();
  if (current === country.toLowerCase()) {
    state.modelFilterCountry = 'all';
  } else {
    state.modelFilterCountry = country;
  }
  const main = document.getElementById('appMain');
  renderModels(main);
};

window.clearModelCountryFilter = function() {
  state.modelFilterCountry = 'all';
  const main = document.getElementById('appMain');
  renderModels(main);
};

window.resetModelFilters = function() {
  state.modelSearchQuery = '';
  state.modelFilterLetter = 'all';
  state.modelFilterType = 'all';
  state.modelFilterCountry = 'all';
  state.modelFilterAge = 'all';
  state.modelSortBy = 'sets';
  const main = document.getElementById('appMain');
  renderModels(main);
};

/**
 * InTheCrack Collections Navigation Switcher Pill Bar
 */
function createCollectionsSwitcherHtml(activeId) {
  const collections = [
    { id: '1', title: 'Photos', icon: '📸', url: '#/sets?type=photo' },
    { id: '2', title: '4K Videos', icon: '🎬', url: '#/sets?type=video' },
    { id: '3', title: 'Models', icon: '👑', url: '#/models' },
    { id: '4', title: 'Age', icon: '🎂', url: '#/age' },
    { id: '5', title: 'Nationalities', icon: '🌍', url: '#/nationalities' },
    { id: '6', title: 'World Map & Destinations', icon: '🗺️', url: '#/map' },
    { id: '7', title: 'Lesbian', icon: '👭', url: '#/lesbian' }
  ];

  return `
    <div class="collections-nav-switcher-bar" style="margin-bottom:18px; display:flex; align-items:center; gap:8px; overflow-x:auto; padding:6px 0; scrollbar-width:none;">
      <a href="#/collections" class="filter-pill ${activeId === 'all' ? 'active' : ''}" style="white-space:nowrap; text-decoration:none; font-size:12px;">
        🏛️ All Collections
      </a>
      ${collections.map(c => `
        <a href="${c.url}" class="filter-pill ${String(activeId) === c.id ? 'active' : ''}" style="white-space:nowrap; text-decoration:none; font-size:12px; ${String(activeId) === c.id ? 'background:rgba(0,229,255,0.2); border-color:var(--accent-cyan); color:var(--accent-cyan); font-weight:700;' : ''}">
          ${c.icon} #${c.id} ${c.title}
        </a>
      `).join('')}
    </div>
  `;
}

/**
 * InTheCrack Collections Portal Hub (Overview of all 7 collections)
 */
async function renderCollectionsHub(container) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading Collections Portal...</p></div>';

  const [stats, regions] = await Promise.all([
    API.getStats().catch(() => ({})),
    API.getRegions().catch(() => [])
  ]);
  const countries = (window.ITC_STUDIO_COUNTRIES || []).length;

  container.innerHTML = `
    <div class="nationalities-view-container">
      ${createCollectionsSwitcherHtml('all')}

      <section class="models-header-banner" style="margin-bottom:0;">
        <div class="models-header-content">
          <div class="models-title-group">
            <h1>
              <span>InTheCrack Collections Archive</span>
              <span class="logo-badge">7 SIGNATURE COLLECTIONS</span>
            </h1>
            <p class="models-title-desc">
              Browse the library by curated collections: explore high-res photo releases, 4K cinema videos, resident performers A-Z, model age brackets, nationality country of origin, 24 exotic filming destinations worldwide, and multi-performer Lesbian duo releases.
            </p>
          </div>

          <div class="models-header-stats">
            <div class="model-header-stat-box">
              <div class="num">7</div>
              <div class="lbl">Collections</div>
            </div>
            <div class="model-header-stat-box">
              <div class="num">${stats.modelCount || 0}</div>
              <div class="lbl">Performers</div>
            </div>
            <div class="model-header-stat-box">
              <div class="num">${stats.setCount || 0}</div>
              <div class="lbl">Releases</div>
            </div>
          </div>
        </div>
      </section>

      <!-- Collections Showcase Grid -->
      <div class="collections-portal-grid">
        <a href="#/collections/1" class="collection-portal-card">
          <div class="col-card-icon">📸</div>
          <div class="col-card-badge">COLLECTION #1</div>
          <h3 class="col-card-title">Photo Sets</h3>
          <p class="col-card-desc">Comprehensive high-resolution glamour photo sets with pristine stills, full contact sheets, and zoomable galleries.</p>
          <div class="col-card-stat">${stats.photoCount ? stats.photoCount.toLocaleString() : '25,000+'} Stills Available</div>
          <div class="col-card-link">Explore Collection #1 &rarr;</div>
        </a>

        <a href="#/collections/2" class="collection-portal-card">
          <div class="col-card-icon">🎬</div>
          <div class="col-card-badge">COLLECTION #2</div>
          <h3 class="col-card-title">4K Videos</h3>
          <p class="col-card-desc">Cinema-grade 4K 60fps video productions featuring studio lighting, crystal audio, and streaming playback.</p>
          <div class="col-card-stat">${stats.videoCount || 0} Video Releases</div>
          <div class="col-card-link">Explore Collection #2 &rarr;</div>
        </a>

        <a href="#/collections/3" class="collection-portal-card">
          <div class="col-card-icon">👑</div>
          <div class="col-card-badge">COLLECTION #3</div>
          <h3 class="col-card-title">Performers (A-Z)</h3>
          <p class="col-card-desc">Alphabetical roster of all registered studio resident stars with release portfolios, statistics, and biography.</p>
          <div class="col-card-stat">${stats.modelCount || 0} Registered Models</div>
          <div class="col-card-link">Explore Collection #3 &rarr;</div>
        </a>

        <a href="#/collections/4" class="collection-portal-card highlight-col">
          <div class="col-card-icon">🎂</div>
          <div class="col-card-badge">COLLECTION #4</div>
          <h3 class="col-card-title">Sort by Age</h3>
          <p class="col-card-desc">Signature InTheCrack single-line age picker from 18 to 45+. Filter performers and releases by age bracket.</p>
          <div class="col-card-stat">Ages 18 to 45+ Index</div>
          <div class="col-card-link">Explore Collection #4 &rarr;</div>
        </a>

        <a href="#/collections/5" class="collection-portal-card highlight-col">
          <div class="col-card-icon">🌍</div>
          <div class="col-card-badge">COLLECTION #5</div>
          <h3 class="col-card-title">Nationalities</h3>
          <p class="col-card-desc">Signature 39-country nationality picker with flag emblems. Browse stars and catalog releases by country of origin.</p>
          <div class="col-card-stat">${countries} Studio Countries</div>
          <div class="col-card-link">Explore Collection #5 &rarr;</div>
        </a>

        <a href="#/collections/6" class="collection-portal-card highlight-col" style="border-color:rgba(0,229,255,0.3); background:linear-gradient(145deg, rgba(0,229,255,0.06), var(--bg-card));">
          <div class="col-card-icon">🏝️</div>
          <div class="col-card-badge" style="color:var(--accent-cyan);">COLLECTION #6</div>
          <h3 class="col-card-title">Exotic Destinations</h3>
          <p class="col-card-desc">Dedicated showcase of 24 official filming regions worldwide (Mayan Riviera, French Polynesia, Palau, Faroe Islands, Costa Rica, Croatia, New Zealand, etc.).</p>
          <div class="col-card-stat" style="color:var(--accent-cyan);">${regions.length || 24} Filming Destinations</div>
          <div class="col-card-link" style="color:var(--accent-cyan);">Explore Collection #6 &rarr;</div>
        </a>

        <a href="#/collections/7" class="collection-portal-card highlight-col" style="border-color:rgba(244,63,94,0.35); background:linear-gradient(145deg, rgba(244,63,94,0.08), var(--bg-card));">
          <div class="col-card-icon">👭</div>
          <div class="col-card-badge" style="color:#fb7185;">COLLECTION #7</div>
          <h3 class="col-card-title">Lesbian (Multi-Performer)</h3>
          <p class="col-card-desc">Automatically indexed duo and multi-performer releases whenever 2 or more models appear in the same studio shoot.</p>
          <div class="col-card-stat" style="color:#fb7185;">${stats.lesbianSetCount || 0} Vault Releases (95 Official)</div>
          <div class="col-card-link" style="color:#fb7185;">Explore Collection #7 &rarr;</div>
        </a>
      </div>
    </div>
  `;
}

/**
 * Collection #7: Lesbian (Multi-Performer Releases)
 */
async function renderLesbianCollection(container, urlParams) {
  const type = urlParams ? urlParams.get('type') || null : null;
  const search = urlParams ? urlParams.get('search') || '' : '';
  const year = urlParams ? urlParams.get('year') || 'all' : 'all';
  const sort = urlParams ? urlParams.get('sort') || 'newest' : 'newest';
  const country = urlParams ? urlParams.get('country') || 'all' : 'all';
  await renderSets(container, type, search, 'lesbian', year, sort, country);
}

/**
 * 4a. Dedicated Age Showcase View (InTheCrack Collections #4: Sort by Age)
 */
async function renderAgeCollection(container, selectedAge = null) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading Age Vault Archive...</p></div>';

  if (!state.ageCollectionActiveTab) {
    state.ageCollectionActiveTab = 'models';
  }

  const activeAge = (selectedAge !== null && selectedAge !== undefined) ? String(selectedAge) : (state.ageCollectionSelectedAge || 'all');
  state.ageCollectionSelectedAge = activeAge;

  const [allModels, setsData, stats] = await Promise.all([
    API.getModels({ sortBy: 'age' }).catch(() => []),
    API.getSets({ limit: 60, includeTotal: true }).catch(() => ({ sets: [], total: 0 })),
    API.getStats().catch(() => ({}))
  ]);

  // Compute model ages and age counts
  const ageCounts = {};
  const modelsWithComputedAge = (allModels || []).map(m => {
    const age = calculateAge(m.birthdate, m.deathdate);
    if (age !== null) {
      ageCounts[age] = (ageCounts[age] || 0) + 1;
    }
    return { ...m, computedAge: age };
  });

  // Filter models by selected age
  let filteredModels = modelsWithComputedAge;
  if (activeAge !== 'all') {
    const numericAge = parseInt(activeAge, 10);
    filteredModels = modelsWithComputedAge.filter(m => m.computedAge === numericAge);
  }

  // Filter sets for the selected age models
  const rawSets = Array.isArray(setsData) ? setsData : (setsData.sets || []);
  let matchingSets = rawSets;
  if (activeAge !== 'all') {
    const modelIdSet = new Set(filteredModels.map(m => m.id));
    matchingSets = rawSets.filter(s => {
      if (s.model_id && modelIdSet.has(s.model_id)) return true;
      if (Array.isArray(s.models) && s.models.some(m => modelIdSet.has(m.id))) return true;
      return false;
    });
  }

  // Range of ages for the single-line Age Jump Bar
  const recordedAges = Object.keys(ageCounts).map(Number).filter(a => !isNaN(a)).sort((a, b) => a - b);
  const minAge = recordedAges.length > 0 ? Math.min(18, recordedAges[0]) : 18;
  const maxAge = recordedAges.length > 0 ? Math.max(45, recordedAges[recordedAges.length - 1]) : 45;
  const ageList = [];
  for (let a = minAge; a <= maxAge; a++) {
    ageList.push(a);
  }

  container.innerHTML = `
    <div class="nationalities-view-container age-view-container">
      <!-- Collections Switcher Bar -->
      ${createCollectionsSwitcherHtml('4')}

      <!-- Collection Header Banner -->
      <section class="models-header-banner" style="margin-bottom: 0;">
        <div class="models-header-content">
          <div class="models-title-group">
            <h1>
              <span>Collections #4: Sort by Age</span>
              <span class="logo-badge">ITC COLLECTION</span>
            </h1>
            <p class="models-title-desc">
              Explore performers and 4K ultra-HD studio releases sorted by model age, featuring the signature InTheCrack single-line age picker.
            </p>
          </div>

          <div class="models-header-stats">
            <div class="model-header-stat-box">
              <div class="num">${recordedAges.length}</div>
              <div class="lbl">Age Brackets</div>
            </div>
            <div class="model-header-stat-box">
              <div class="num">${stats.modelCount || allModels.length}</div>
              <div class="lbl">Performers</div>
            </div>
            <div class="model-header-stat-box">
              <div class="num">${stats.setCount || 0}</div>
              <div class="lbl">Archived Sets</div>
            </div>
          </div>
        </div>
      </section>

      <!-- Signature Collections #4: SORT BY AGE Single-Line Bar (No Alphabetical Bar) -->
      <div class="age-jump-bar" style="margin-bottom: 24px;">
        <span class="alphabet-jump-label">SORT BY AGE:</span>
        <button class="age-btn ${activeAge === 'all' ? 'active' : ''}" onclick="selectAgeCollectionAge('all')">ALL</button>
        ${ageList.map(a => {
          const count = ageCounts[a] || 0;
          const isSelected = String(activeAge) === String(a);
          return `
            <button class="age-btn ${isSelected ? 'active' : ''} ${count === 0 ? 'empty-age' : ''}" 
                    onclick="selectAgeCollectionAge(${a})" 
                    title="${count > 0 ? `${count} performer${count > 1 ? 's' : ''} aged ${a}` : `No performers aged ${a}`}">
              ${a}
            </button>
          `;
        }).join('')}
      </div>

      <!-- Active Age Hero & Stats -->
      <div class="nationality-hero-card">
        <div class="nationality-hero-left">
          <div class="nationality-hero-flag">
            <span class="country-flag-icon"><span class="flag-emoji" style="font-size:36px;">🎂</span></span>
          </div>
          <div>
            <div class="nationality-hero-title">
              <span>${activeAge !== 'all' ? `Age ${activeAge} Years Old` : 'All Recorded Performer Ages'}</span>
              ${activeAge !== 'all' ? `<span class="logo-badge" style="background:rgba(255,42,95,0.18); color:var(--accent-ruby); border-color:rgba(255,42,95,0.4);">SELECTED</span>` : ''}
            </div>
            <div class="nationality-hero-desc">
              ${activeAge !== 'all'
                ? `Showing resident performers and catalog releases aged ${activeAge}.`
                : 'Browse all studio performers and releases across all recorded age brackets in the local archive.'}
            </div>
          </div>
        </div>

        <div class="nationality-hero-stats">
          <div class="nationality-hero-stat">
            <div class="num">${filteredModels.length}</div>
            <div class="lbl">Performers</div>
          </div>
          <div class="nationality-hero-stat">
            <div class="num">${matchingSets.length}</div>
            <div class="lbl">Releases</div>
          </div>
          ${activeAge !== 'all' ? `
            <button onclick="selectAgeCollectionAge('all')" class="btn-secondary" style="font-size:12px; padding:8px 14px;">
              ✕ Reset to All
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Tabs Bar: Performers vs Sets -->
      <div class="nationality-tabs-bar">
        <button class="nationality-tab-btn ${state.ageCollectionActiveTab === 'models' ? 'active' : ''}" onclick="switchAgeCollectionTab('models')">
          👑 Performers (${filteredModels.length})
        </button>
        <button class="nationality-tab-btn ${state.ageCollectionActiveTab === 'sets' ? 'active' : ''}" onclick="switchAgeCollectionTab('sets')">
          🎬 Studio Sets & Releases (${matchingSets.length})
        </button>
      </div>

      <!-- Tab Content 1: Performers -->
      ${state.ageCollectionActiveTab === 'models' ? `
        ${filteredModels.length === 0 ? `
          <div class="loader-container">
            <h3>No performers currently indexed at age ${activeAge}</h3>
            <p style="margin-top:8px; max-width:540px; margin-left:auto; margin-right:auto;">
              No models in your archive currently match age <strong>${activeAge}</strong>. You can update or set a performer's birthdate in their Profile Editor (Edit Profile &rarr; Birthdate).
            </p>
            <div style="margin-top:16px; display:flex; gap:10px; justify-content:center;">
              <button onclick="selectAgeCollectionAge('all')" class="btn-primary">View All Ages</button>
              <a href="#/models" class="btn-secondary">Performer Directory &rarr;</a>
            </div>
          </div>
        ` : `
          <div class="models-grid-luxe">
            ${filteredModels.map(createModelCardHtml).join('')}
          </div>
        `}
      ` : ''}

      <!-- Tab Content 2: Sets -->
      ${state.ageCollectionActiveTab === 'sets' ? `
        ${matchingSets.length === 0 ? `
          <div class="loader-container">
            <h3>No studio sets found for age ${activeAge}</h3>
            <p style="margin-top:8px;">No released sets or videos are currently associated with performers aged ${activeAge}.</p>
            <button onclick="selectAgeCollectionAge('all')" class="btn-primary" style="margin-top:16px;">View All Releases</button>
          </div>
        ` : `
          <div class="media-grid sets-grid" id="setsGridContainer">
            ${matchingSets.map(createSetCardHtml).join('')}
          </div>
        `}
      ` : ''}
    </div>
  `;
}

window.selectAgeCollectionAge = function(age) {
  const current = state.ageCollectionSelectedAge || 'all';
  const next = String(current) === String(age) ? 'all' : String(age);
  state.ageCollectionSelectedAge = next;
  window.location.hash = next === 'all' ? `#/age` : `#/age?age=${encodeURIComponent(next)}`;
};

window.switchAgeCollectionTab = function(tab) {
  state.ageCollectionActiveTab = tab;
  const main = document.getElementById('appMain');
  renderAgeCollection(main, state.ageCollectionSelectedAge);
};

/**
 * 4b. Dedicated Nationalities Showcase View (InTheCrack Collections #5)
 */
async function renderNationalities(container, selectedCountry = null) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading Nationalities Archive...</p></div>';

  if (!state.nationalitiesActiveTab) {
    state.nationalitiesActiveTab = 'models';
  }

  const activeCountry = selectedCountry || state.nationalitiesSelectedCountry || 'all';
  state.nationalitiesSelectedCountry = activeCountry;

  const [countriesData, stats, allModels, setsData] = await Promise.all([
    API.getCountries().catch(() => []),
    API.getStats().catch(() => ({})),
    API.getModels({ country: activeCountry !== 'all' ? activeCountry : undefined }),
    API.getSets({
      country: activeCountry !== 'all' ? activeCountry : undefined,
      limit: 36,
      includeTotal: true
    })
  ]);

  const countryCounts = {};
  if (Array.isArray(countriesData)) {
    countriesData.forEach(item => {
      if (item.country) {
        countryCounts[item.country] = item.count || item.model_count || 0;
      }
    });
  }

  const filteredModels = allModels || [];
  const sets = Array.isArray(setsData) ? setsData : (setsData.sets || []);
  const totalSetsCount = (setsData && typeof setsData.total === 'number') ? setsData.total : sets.length;

  const countryInfo = activeCountry !== 'all' ? getCountryInfo(activeCountry) : null;
  const countryFlagHtml = activeCountry !== 'all' ? getCountryFlagImg(activeCountry, '32x24') : '<span class="country-flag-icon"><span class="flag-emoji" style="font-size:36px;">🌍</span></span>';
  const countryDisplayName = activeCountry !== 'all' ? (countryInfo ? countryInfo.name : activeCountry) : 'Worldwide Studio Archive';

  container.innerHTML = `
    <div class="nationalities-view-container">
      <!-- Collections Switcher Bar -->
      ${createCollectionsSwitcherHtml('5')}

      <!-- Collection Banner -->
      <section class="models-header-banner" style="margin-bottom: 0;">
        <div class="models-header-content">
          <div class="models-title-group">
            <h1>
              <span>Collections #5: Nationalities</span>
              <span class="logo-badge">ITC COLLECTION</span>
            </h1>
            <p class="models-title-desc">
              Explore performers and 4K studio releases sorted by country of origin, featuring the signature InTheCrack nationality picker.
            </p>
          </div>

          <div class="models-header-stats">
            <div class="model-header-stat-box">
              <div class="num">${(window.ITC_STUDIO_COUNTRIES || []).length}</div>
              <div class="lbl">Studio Countries</div>
            </div>
            <div class="model-header-stat-box">
              <div class="num">${stats.modelCount || 0}</div>
              <div class="lbl">Performers</div>
            </div>
            <div class="model-header-stat-box">
              <div class="num">${stats.setCount || 0}</div>
              <div class="lbl">Archived Sets</div>
            </div>
          </div>
        </div>
      </section>

      <!-- The InTheCrack Signature Nationality Picker Bar -->
      ${createInTheCrackNationalityPickerHtml({
        activeCountry,
        countryCounts,
        onSelectFnName: 'selectNationalitiesViewCountry',
        onClearFnName: 'clearNationalitiesViewCountry',
        idPrefix: 'itcView',
        title: 'SORT BY NATIONALITY:'
      })}

      <!-- Active Country Hero & Stats -->
      <div class="nationality-hero-card">
        <div class="nationality-hero-left">
          <div class="nationality-hero-flag">${countryFlagHtml}</div>
          <div>
            <div class="nationality-hero-title">
              <span>${countryDisplayName}</span>
              ${activeCountry !== 'all' ? `<span class="logo-badge" style="background:rgba(56,189,248,0.18); color:#38bdf8; border-color:rgba(56,189,248,0.4);">SELECTED</span>` : ''}
            </div>
            <div class="nationality-hero-desc">
              ${activeCountry !== 'all'
                ? `Showing resident performers and catalog releases representing ${countryDisplayName}.`
                : 'Browse all resident performers and releases across all international origins.'}
            </div>
          </div>
        </div>

        <div class="nationality-hero-stats">
          <div class="nationality-hero-stat">
            <div class="num">${filteredModels.length}</div>
            <div class="lbl">Performers</div>
          </div>
          <div class="nationality-hero-stat">
            <div class="num">${totalSetsCount}</div>
            <div class="lbl">Releases</div>
          </div>
          ${activeCountry !== 'all' ? `
            <button onclick="clearNationalitiesViewCountry()" class="btn-secondary" style="font-size:12px; padding:8px 14px;">
              ✕ Reset to All
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Tabs Bar: Performers vs Sets -->
      <div class="nationality-tabs-bar">
        <button class="nationality-tab-btn ${state.nationalitiesActiveTab === 'models' ? 'active' : ''}" onclick="switchNationalitiesTab('models')">
          👑 Performers (${filteredModels.length})
        </button>
        <button class="nationality-tab-btn ${state.nationalitiesActiveTab === 'sets' ? 'active' : ''}" onclick="switchNationalitiesTab('sets')">
          🎬 Studio Sets & Releases (${totalSetsCount})
        </button>
      </div>

      <!-- Tab Content 1: Performers -->
      ${state.nationalitiesActiveTab === 'models' ? `
        ${filteredModels.length === 0 ? `
          <div class="loader-container">
            <h3>No performers currently indexed for ${countryDisplayName}</h3>
            <p style="margin-top:8px; max-width:540px; margin-left:auto; margin-right:auto;">
              No models are currently tagged with origin <strong>${countryDisplayName}</strong> in your local archive. You can assign this nationality to any performer in their Profile Editor (Edit Profile &rarr; Country).
            </p>
            <div style="margin-top:16px; display:flex; gap:10px; justify-content:center;">
              <button onclick="clearNationalitiesViewCountry()" class="btn-primary">View All Performers</button>
              <a href="#/models" class="btn-secondary">Performer Directory &rarr;</a>
            </div>
          </div>
        ` : `
          <div class="models-grid-luxe">
            ${filteredModels.map(createModelCardHtml).join('')}
          </div>
        `}
      ` : ''}

      <!-- Tab Content 2: Sets -->
      ${state.nationalitiesActiveTab === 'sets' ? `
        ${sets.length === 0 ? `
          <div class="loader-container">
            <h3>No studio sets found for ${countryDisplayName}</h3>
            <p style="margin-top:8px;">No released sets or videos are currently associated with performers from ${countryDisplayName}.</p>
            <button onclick="clearNationalitiesViewCountry()" class="btn-primary" style="margin-top:16px;">View All Releases</button>
          </div>
        ` : `
          <div class="media-grid sets-grid" id="setsGridContainer">
            ${sets.map(createSetCardHtml).join('')}
          </div>
        `}
      ` : ''}
    </div>
  `;
}

window.selectNationalitiesViewCountry = function(country) {
  const current = (state.nationalitiesSelectedCountry || 'all').toLowerCase();
  const next = current === country.toLowerCase() ? 'all' : country;
  state.nationalitiesSelectedCountry = next;
  window.location.hash = next === 'all' ? '#/nationalities' : `#/nationalities?country=${encodeURIComponent(next)}`;
};

window.clearNationalitiesViewCountry = function() {
  state.nationalitiesSelectedCountry = 'all';
  window.location.hash = '#/nationalities';
};

window.switchNationalitiesTab = function(tab) {
  state.nationalitiesActiveTab = tab;
  const main = document.getElementById('appMain');
  renderNationalities(main, state.nationalitiesSelectedCountry);
};

/**
 * Collection #6: Exotic Filming Destinations Hub (/Region)
 */
async function renderDestinationsCollection(container, selectedRegionId = null) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading Exotic Destinations Hub...</p></div>';

  const [regions, stats] = await Promise.all([
    API.getRegions().catch(() => []),
    API.getStats().catch(() => ({}))
  ]);

  const activeRegion = selectedRegionId
    ? regions.find(r => String(r.id) === String(selectedRegionId) || r.name.toLowerCase() === selectedRegionId.toLowerCase())
    : null;

  let regionSets = [];
  if (activeRegion) {
    const q = activeRegion.name.split(',')[0].trim();
    regionSets = await API.getSets({ search: q, limit: 48 }).catch(() => []);
  }

  container.innerHTML = `
    <div class="nationalities-view-container">
      ${createCollectionsSwitcherHtml('6')}

      <section class="models-header-banner" style="margin-bottom:0;">
        <div class="models-header-content">
          <div class="models-title-group">
            <h1>
              <span>Collections #6: Exotic Filming Destinations</span>
              <span class="logo-badge" style="background:rgba(0, 229, 255, 0.15); color:var(--accent-cyan); border-color:rgba(0, 229, 255, 0.4);">24 REGIONS</span>
            </h1>
            <p class="models-title-desc">
              Discover official InTheCrack filming expeditions across 24 pristine global destinations worldwide: from the Mayan Riviera and French Polynesia to Palau, the Faroe Islands, and Costa Rica.
            </p>
          </div>

          <div class="models-header-stats">
            <div class="model-header-stat-box">
              <div class="num">${regions.length}</div>
              <div class="lbl">Global Regions</div>
            </div>
            <div class="model-header-stat-box">
              <div class="num">${regions.reduce((s, r) => s + (r.vaultSetsCount || 0), 0)}</div>
              <div class="lbl">Vault Sets Filmed</div>
            </div>
            <div class="model-header-stat-box">
              <div class="num">${stats.setCount || 0}</div>
              <div class="lbl">Total Releases</div>
            </div>
          </div>
        </div>
      </section>

      ${activeRegion ? `
        <!-- Active Selected Region Hero Card -->
        <div class="nationality-hero-card" style="border-color:rgba(0,229,255,0.4); background:linear-gradient(145deg, rgba(0,229,255,0.06), var(--bg-card));">
          <div class="nationality-hero-left">
            <div class="nationality-hero-flag" style="font-size:36px;">🏝️</div>
            <div>
              <div class="nationality-hero-title">
                <span>${activeRegion.name}</span>
                <span class="logo-badge" style="background:rgba(0,229,255,0.2); color:var(--accent-cyan); border-color:rgba(0,229,255,0.5);">REGION #${activeRegion.id}</span>
              </div>
              <div class="nationality-hero-desc">
                Official InTheCrack production location. Displaying sets and scenes filmed in <strong>${activeRegion.name}</strong>.
              </div>
            </div>
          </div>

          <div class="nationality-hero-stats">
            <div class="nationality-hero-stat">
              <div class="num" style="color:var(--accent-cyan);">${regionSets.length}</div>
              <div class="lbl">Vault Releases</div>
            </div>
            <a href="#/destinations" class="btn-secondary" style="font-size:12px; padding:8px 14px;">
              ✕ View All 24 Regions
            </a>
          </div>
        </div>

        <div style="margin-top:24px;">
          <h2 style="font-size:18px; font-weight:800; color:#fff; margin-bottom:14px; display:flex; align-items:center; gap:8px;">
            <span>Releases Filmed in ${activeRegion.name}</span>
            <span style="font-size:12px; color:var(--text-dim); font-weight:500;">(${regionSets.length} sets found)</span>
          </h2>
          ${regionSets.length === 0 ? `
            <div class="loader-container">
              <h3>No sets currently in your local vault for ${activeRegion.name}</h3>
              <p style="margin-top:8px; color:var(--text-dim);">Check your unarchived missing sets or catalog gap analysis for releases filmed at this location.</p>
              <a href="#/destinations" class="btn-primary" style="margin-top:16px;">Back to All Regions</a>
            </div>
          ` : `
            <div class="media-grid sets-grid" id="setsGridContainer">
              ${regionSets.map(createSetCardHtml).join('')}
            </div>
          `}
        </div>
      ` : `
        <!-- All 24 Regions Showcase Grid -->
        <div class="destinations-grid">
          ${regions.map(r => `
            <a href="#/destinations?region=${r.id}" class="destination-card ${r.vaultSetsCount > 0 ? 'has-sets' : ''}">
              <div class="destination-card-top">
                <span class="destination-badge">REGION #${r.id}</span>
                <span class="destination-vault-pill ${r.vaultSetsCount > 0 ? 'has-sets' : ''}">
                  ${r.vaultSetsCount > 0 ? `✓ ${r.vaultSetsCount} in Vault` : 'Catalog Region'}
                </span>
              </div>
              <div class="destination-card-title">
                <span>📍</span>
                <span>${r.name}</span>
              </div>
              <div class="destination-card-desc">
                ${r.vaultSetsCount > 0
                  ? `Archived in your local collection with ${r.vaultSetsCount} sets photographed and filmed in this territory.`
                  : 'Official studio location territory featured across InTheCrack cinema productions.'}
              </div>
              ${r.sampleSets && r.sampleSets.length > 0 ? `
                <div class="destination-samples-row">
                  ${r.sampleSets.map(s => `
                    <img src="${s.cover_image || '/assets/demo/cover.webp'}" alt="${s.title}" class="destination-sample-thumb" title="${s.title}">
                  `).join('')}
                </div>
              ` : ''}
            </a>
          `).join('')}
        </div>
      `}
    </div>
  `;
}

function getMilestonesSettings() {
  try {
    const raw = localStorage.getItem('vault_milestones_settings');
    if (raw) {
      return Object.assign({
        enabled: true,
        centuryThreshold: 100,
        cinemaThreshold: 7200,
        fameThreshold: 9.5,
        showDebut: true,
        showAge: true,
        showStills: true,
        showCinema: true,
        showFame: true,
        showResident: true,
        showChemistry: true,
        showGlobe: true
      }, JSON.parse(raw));
    }
  } catch (e) {}
  return {
    enabled: true,
    centuryThreshold: 100,
    cinemaThreshold: 7200,
    fameThreshold: 9.5,
    showDebut: true,
    showAge: true,
    showStills: true,
    showCinema: true,
    showFame: true,
    showResident: true,
    showChemistry: true,
    showGlobe: true
  };
}

window.saveMilestonesSettings = function(settings) {
  try {
    localStorage.setItem('vault_milestones_settings', JSON.stringify(settings));
  } catch (e) {}
  syncMilestonesSettingsUI();
  if (window.currentModelData && window.location.hash.startsWith('#/models/')) {
    renderModelDetail(document.getElementById('mainContent'), window.currentModelData.slug, { preserveScroll: true });
  }
};

window.updateMilestoneSettingFromUI = function(key, val) {
  const settings = getMilestonesSettings();
  settings[key] = val;
  saveMilestonesSettings(settings);
};

window.syncMilestonesSettingsUI = function() {
  const settings = getMilestonesSettings();
  const toggle = document.getElementById('milestonesEnabledToggleCheckbox');
  if (toggle) toggle.checked = settings.enabled;

  const centurySelect = document.getElementById('milestoneCenturySelect');
  if (centurySelect) centurySelect.value = String(settings.centuryThreshold);

  const cinemaSelect = document.getElementById('milestoneCinemaSelect');
  if (cinemaSelect) cinemaSelect.value = String(settings.cinemaThreshold);

  const fameSelect = document.getElementById('milestoneFameSelect');
  if (fameSelect) fameSelect.value = String(settings.fameThreshold);

  const cbMap = {
    showDebut: 'msOptDebut',
    showAge: 'msOptAge',
    showStills: 'msOptStills',
    showCinema: 'msOptCinema',
    showFame: 'msOptFame',
    showResident: 'msOptResident',
    showChemistry: 'msOptChemistry',
    showGlobe: 'msOptGlobe'
  };
  Object.entries(cbMap).forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (el) el.checked = Boolean(settings[k]);
  });

  const statusPill = document.getElementById('milestonesSettingsStatusPill');
  if (statusPill) {
    const activeCount = Object.keys(cbMap).filter(k => settings[k]).length;
    statusPill.textContent = settings.enabled ? `✓ Active (${activeCount}/8 Badges • Thresholds Active)` : '⚡ Disabled';
  }
};

window.resetMilestonesSettingsToDefault = function(silent = false) {
  localStorage.removeItem('vault_milestones_settings');
  syncMilestonesSettingsUI();
  if (!silent) {
    showToast('Milestones & Accolades settings reset to defaults.');
  }
  if (window.currentModelData && window.location.hash.startsWith('#/models/')) {
    renderModelDetail(document.getElementById('mainContent'), window.currentModelData.slug, { preserveScroll: true });
  }
};

/**
 * Compute comprehensive career milestones and accolades for a performer
 */
function computePerformerMilestones(model) {
  const settings = getMilestonesSettings();
  const sets = [...(model.sets || [])];
  const chronologicalSets = [...sets].sort((a, b) => {
    const dateA = a.shoot_date || a.release_date || '';
    const dateB = b.shoot_date || b.release_date || '';
    if (dateA && dateB && dateA !== dateB) return dateA.localeCompare(dateB);
    return (a.set_number || 0) - (b.set_number || 0);
  });

  const debutSet = chronologicalSets.length > 0 ? chronologicalSets[0] : null;
  const latestSet = chronologicalSets.length > 0 ? chronologicalSets[chronologicalSets.length - 1] : null;

  const debutDate = debutSet ? (debutSet.shoot_date || debutSet.release_date) : null;
  const latestDate = latestSet ? (latestSet.shoot_date || latestSet.release_date) : null;

  const debutAge = (model.birthdate && debutDate) ? calculateAgeAtShoot(model.birthdate, debutDate) : null;
  const latestAge = (model.birthdate && latestDate) ? calculateAgeAtShoot(model.birthdate, latestDate) : null;

  let careerSpanYears = null;
  if (debutDate && latestDate && debutDate.length >= 4 && latestDate.length >= 4) {
    const debutY = parseInt(debutDate.slice(0, 4), 10);
    const latestY = parseInt(latestDate.slice(0, 4), 10);
    if (!isNaN(debutY) && !isNaN(latestY)) {
      careerSpanYears = Math.max(0, latestY - debutY);
    }
  }

  const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
  const totalVideoDuration = sets.reduce((sum, s) => sum + (s.video_duration || 0), 0);
  const rating = Number(model.itc_rating) || Number(model.stats?.studioRating) || 0;

  const duoSets = sets.filter(s => (s.models && s.models.length > 1));
  const distinctLocations = Array.from(new Set(sets.map(s => s.shoot_location).filter(Boolean)));

  const badges = [];

  if (settings.enabled) {
    if (settings.showDebut && debutSet) {
      badges.push({
        id: 'debut',
        icon: '🌟',
        label: 'Studio Debut',
        value: `Set #${debutSet.set_number || 1}${debutDate ? ` (${debutDate.slice(0, 4)})` : ''}`,
        detail: debutAge ? `Debut release filmed at age ${debutAge}` : (debutDate ? `Released ${formatDate(debutDate)}` : 'First studio appearance'),
        color: 'gold'
      });
    }

    if (settings.showAge) {
      if (debutAge !== null && latestAge !== null && latestAge > debutAge) {
        badges.push({
          id: 'age_progression',
          icon: '📈',
          label: 'Age Progression',
          value: `Age ${debutAge} → ${latestAge}`,
          detail: `Career shoots documented over ${careerSpanYears ? `${careerSpanYears}+ years` : 'vault catalog'}`,
          color: 'cyan'
        });
      } else if (debutAge !== null) {
        badges.push({
          id: 'debut_age',
          icon: '🎂',
          label: 'Debut Shoot Age',
          value: `Age ${debutAge}`,
          detail: `Filmed first release at age ${debutAge}`,
          color: 'cyan'
        });
      }
    }

    if (settings.showStills) {
      const cThreshold = settings.centuryThreshold || 100;
      if (totalPhotos >= Math.max(500, cThreshold) && totalPhotos >= 500) {
        badges.push({
          id: 'stills_volume',
          icon: '📸',
          label: 'Archival Titan',
          value: `${totalPhotos.toLocaleString()} Stills`,
          detail: 'Extensive 500+ Ultra-HD photo collection',
          color: 'ruby'
        });
      } else if (totalPhotos >= cThreshold) {
        badges.push({
          id: 'stills_volume',
          icon: '📸',
          label: cThreshold <= 50 ? 'Century Club Junior' : 'Century Club',
          value: `${totalPhotos} Stills`,
          detail: `Over ${cThreshold}+ Ultra-HD master stills archived`,
          color: 'ruby'
        });
      }
    }

    if (settings.showCinema) {
      const cinThreshold = settings.cinemaThreshold || 7200;
      if (totalVideoDuration >= cinThreshold) {
        badges.push({
          id: 'cinema_master',
          icon: '🎬',
          label: cinThreshold <= 1800 ? '4K Video Vault' : '4K Cinema Master',
          value: `${formatDuration(totalVideoDuration)}`,
          detail: `${formatDuration(totalVideoDuration)} of ultra-HD 4K 60fps video`,
          color: 'cyan'
        });
      }
    }

    if (settings.showFame) {
      const fThreshold = settings.fameThreshold || 9.5;
      if (rating >= fThreshold) {
        badges.push({
          id: 'hall_of_fame',
          icon: fThreshold >= 9.8 ? '🏆' : '👑',
          label: fThreshold >= 9.8 ? 'Masterpiece Tier' : (fThreshold >= 9.5 ? 'Studio Hall of Fame' : 'Premier Rating'),
          value: `★ ${rating.toFixed(2)}`,
          detail: `Top-tier official studio rating (${fThreshold}+)`,
          color: 'gold'
        });
      } else if (rating >= 9.0 && fThreshold > 9.0) {
        badges.push({
          id: 'premier_rating',
          icon: '⭐',
          label: 'Premier Rating',
          value: `★ ${rating.toFixed(2)}`,
          detail: 'Official studio rating (9.0+)',
          color: 'gold'
        });
      }
    }

    if (settings.showResident && careerSpanYears !== null && careerSpanYears >= 3) {
      badges.push({
        id: 'veteran',
        icon: '🏛️',
        label: 'Studio Resident',
        value: `${careerSpanYears}+ Years Active`,
        detail: `Releases spanning ${debutDate ? debutDate.slice(0, 4) : ''} to ${latestDate ? latestDate.slice(0, 4) : ''}`,
        color: 'purple'
      });
    }

    if (settings.showChemistry && duoSets.length > 0) {
      badges.push({
        id: 'chemistry',
        icon: '👯',
        label: 'Co-Star Chemistry',
        value: `${duoSets.length} ${duoSets.length === 1 ? 'Duo Set' : 'Duo Sets'}`,
        detail: 'Featured in collaborative multi-performer releases',
        color: 'pink'
      });
    }

    if (settings.showGlobe && distinctLocations.length > 1) {
      badges.push({
        id: 'globe_trotter',
        icon: '✈️',
        label: 'Global Filming',
        value: `${distinctLocations.length} Cities`,
        detail: `Filmed in ${distinctLocations.slice(0, 3).join(', ')}`,
        color: 'green'
      });
    }
  }

  return {
    chronologicalSets,
    debutSet,
    latestSet,
    debutDate,
    latestDate,
    debutAge,
    latestAge,
    careerSpanYears,
    totalPhotos,
    totalVideoDuration,
    rating,
    duoSets,
    distinctLocations,
    badges
  };
}

function renderModelMilestonesDossierHtml(milestones) {
  if (!milestones || !milestones.badges || milestones.badges.length === 0) return '';
  return `
    <div class="model-vip-milestones-row">
      <span class="milestones-label">🏅 Milestones & Accolades:</span>
      <div class="milestones-list">
        ${milestones.badges.map(b => `
          <div class="milestone-badge milestone-${b.color}" title="${b.detail}">
            <span class="milestone-icon">${b.icon}</span>
            <span class="milestone-text"><strong>${b.label}:</strong> ${b.value}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderCareerTimelineHtml(model, milestones, options = {}) {
  const isReverse = state.modelTimelineSort === 'reverse';
  const sets = isReverse
    ? [...milestones.chronologicalSets].reverse()
    : [...milestones.chronologicalSets];

  const debutId = milestones.debutSet ? milestones.debutSet.id : null;
  const latestId = milestones.latestSet ? milestones.latestSet.id : null;

  return `
    <div class="career-timeline-section">
      <!-- Career Horizon Dashboard Card -->
      <div class="career-horizon-card">
        <div class="career-horizon-header">
          <div class="career-horizon-title-wrap">
            <span class="career-horizon-icon">📅</span>
            <div>
              <div class="career-horizon-title">Career Trajectory & Chronological Timeline</div>
              <div class="career-horizon-subtitle">Tracking ${model.name}'s studio progression from debut shoot to latest release</div>
            </div>
          </div>
          <div class="timeline-anchors-wrap">
            <button type="button" class="timeline-anchor-btn" onclick="jumpToTimelineAnchor('timeline-debut-node')" title="Jump directly to first studio shoot">
              🌟 Jump to Debut
            </button>
            <button type="button" class="timeline-anchor-btn" onclick="jumpToTimelineAnchor('timeline-latest-node')" title="Jump directly to most recent studio release">
              🎬 Jump to Latest
            </button>
          </div>
        </div>

        <div class="career-horizon-grid">
          <div class="career-horizon-tile">
            <div class="career-horizon-tile-label">🌟 Studio Debut</div>
            <div class="career-horizon-tile-val">Set #${milestones.debutSet ? (milestones.debutSet.set_number || 1) : '–'}</div>
            <div class="career-horizon-tile-sub">${milestones.debutDate ? formatDate(milestones.debutDate) : 'Archive Debut'}${milestones.debutAge ? ` • Age ${milestones.debutAge}` : ''}</div>
          </div>

          <div class="career-horizon-tile">
            <div class="career-horizon-tile-label">🎬 Latest Release</div>
            <div class="career-horizon-tile-val">Set #${milestones.latestSet ? (milestones.latestSet.set_number || 1) : '–'}</div>
            <div class="career-horizon-tile-sub">${milestones.latestDate ? formatDate(milestones.latestDate) : 'Latest'}${milestones.latestAge ? ` • Age ${milestones.latestAge}` : ''}</div>
          </div>

          <div class="career-horizon-tile">
            <div class="career-horizon-tile-label">⏳ Career Span</div>
            <div class="career-horizon-tile-val">${milestones.careerSpanYears !== null ? `${milestones.careerSpanYears}+ Years` : `${milestones.chronologicalSets.length} Releases`}</div>
            <div class="career-horizon-tile-sub">${milestones.chronologicalSets.length} Total Releases</div>
          </div>

          <div class="career-horizon-tile">
            <div class="career-horizon-tile-label">🎂 Age Progression</div>
            <div class="career-horizon-tile-val">${(milestones.debutAge && milestones.latestAge && milestones.latestAge > milestones.debutAge) ? `${milestones.debutAge} → ${milestones.latestAge}` : (milestones.debutAge ? `Age ${milestones.debutAge}` : 'Documented')}</div>
            <div class="career-horizon-tile-sub">${milestones.debutAge ? 'Age at studio shoots' : 'Birthdate in profile'}</div>
          </div>

          <div class="career-horizon-tile">
            <div class="career-horizon-tile-label">📍 Filming Hubs</div>
            <div class="career-horizon-tile-val">${milestones.distinctLocations.length > 0 ? milestones.distinctLocations.length : 1} ${milestones.distinctLocations.length === 1 ? 'City' : 'Cities'}</div>
            <div class="career-horizon-tile-sub">${milestones.distinctLocations.slice(0, 2).join(', ') || 'Studio Production'}</div>
          </div>
        </div>
      </div>

      <!-- Controls: Sort & Trajectory direction -->
      <div class="career-timeline-controls">
        <div class="timeline-sort-toggle-wrap">
          <button type="button" class="timeline-toggle-btn ${!isReverse ? 'active' : ''}" onclick="setTimelineSortOrder('chronological', '${model.slug}')">
            ⏳ Debut → Latest (Chronological)
          </button>
          <button type="button" class="timeline-toggle-btn ${isReverse ? 'active' : ''}" onclick="setTimelineSortOrder('reverse', '${model.slug}')">
            🔄 Latest → Debut (Reverse)
          </button>
        </div>

        <div style="font-size:12px; color:var(--text-dim);">
          Showing <strong>${sets.length}</strong> releases in sequence
        </div>
      </div>

      <!-- Vertical Timeline Track -->
      <div class="career-timeline-track">
        ${sets.map((s, idx) => {
          const isDebut = String(s.id) === String(debutId);
          const isLatest = String(s.id) === String(latestId);
          const shootAge = calculateAgeAtShoot(model.birthdate, s.shoot_date || s.release_date);
          const anchorId = isDebut ? 'timeline-debut-node' : (isLatest ? 'timeline-latest-node' : `timeline-node-${s.id}`);
          const sequenceNumber = isReverse ? (sets.length - idx) : (idx + 1);

          const mediaSummary = s.type === 'hybrid'
            ? `📷 ${s.photo_count || 0} Ultra-HD Stills • 🎬 ${formatDuration(s.video_duration)} (4K 60fps)`
            : (s.type === 'photo' ? `📷 ${s.photo_count || 0} Ultra-HD Stills` : `🎬 ${formatDuration(s.video_duration)} (4K UHD)`);

          const isDuo = s.models && s.models.length > 1;
          const coStars = isDuo ? s.models.filter(m => m.slug !== model.slug && m.id !== model.id) : [];

          return `
            <div class="timeline-entry ${isDebut ? 'is-debut' : ''} ${isLatest ? 'is-latest' : ''}" id="${anchorId}">
              <div class="timeline-marker-dot" title="Release #${sequenceNumber}">
                ${isDebut ? '🌟' : (isLatest ? '🎬' : sequenceNumber)}
              </div>

              <div class="timeline-card">
                <div class="timeline-thumb-wrapper">
                  <a href="#/sets/${s.slug}">
                    <img src="${s.cover_image || '/assets/demo/covers/default.webp'}" alt="${s.title}" class="timeline-thumb-img" loading="lazy">
                  </a>
                  <span class="timeline-thumb-badge-set">#${s.set_number || sequenceNumber}</span>
                  <span class="timeline-thumb-badge-format">${s.resolution || (s.type === 'photo' ? 'UHD' : '4K')}</span>
                </div>

                <div class="timeline-content">
                  <div>
                    <div class="timeline-top-meta">
                      <div class="timeline-badges-group">
                        ${isDebut ? '<span class="timeline-badge-debut">🌟 STUDIO DEBUT</span>' : ''}
                        ${isLatest ? '<span class="timeline-badge-latest">🎬 LATEST RELEASE</span>' : ''}
                        ${s.type === 'hybrid' ? '<span class="timeline-badge-flagship">💎 PHOTO + VIDEO</span>' : ''}
                        ${isDuo ? '<span class="badge-type" style="background:rgba(236, 72, 153, 0.15); color:#f472b6; border:1px solid rgba(236, 72, 153, 0.35); font-size:10px; padding:2px 8px; border-radius:4px;">👯 DUO CO-STAR</span>' : ''}
                      </div>

                      ${shootAge !== null ? `
                        <div class="timeline-age-pill" title="Performer age when filmed / released">
                          <span>🎂 Age at Shoot:</span>
                          <strong>${shootAge} years</strong>
                        </div>
                      ` : ''}
                    </div>

                    <div class="timeline-title-row">
                      <a href="#/sets/${s.slug}" class="timeline-title-link">
                        ${s.title}
                      </a>
                    </div>

                    <div class="timeline-pills-row">
                      <span>Release Date: <strong>${s.release_date ? formatDate(s.release_date) : 'Undated'}</strong></span>
                      ${(s.shoot_date && s.shoot_date !== s.release_date) ? `
                        <span>•</span>
                        <span>Filmed: <strong>${formatDate(s.shoot_date)}</strong></span>
                      ` : ''}
                      ${s.shoot_location ? `
                        <span>•</span>
                        <span>Location: <strong>📍 ${s.shoot_location}</strong></span>
                      ` : ''}
                      <span>•</span>
                      <span>Format: <strong>${mediaSummary}</strong></span>
                      ${s.rating ? `
                        <span>•</span>
                        <span style="color:var(--accent-gold); font-weight:700;">★ ${Number(s.rating).toFixed(2)}</span>
                      ` : ''}
                    </div>

                    ${coStars.length > 0 ? `
                      <div style="font-size:12px; color:var(--text-muted); margin-bottom:10px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span style="color:var(--text-dim);">Co-starring:</span>
                        ${coStars.map(cs => `
                          <a href="#/models/${cs.slug}" style="color:var(--accent-cyan); text-decoration:underline;">${cs.name}</a>
                        `).join(', ')}
                      </div>
                    ` : ''}

                    ${s.description ? `
                      <div class="timeline-desc-snippet">${s.description}</div>
                    ` : ''}
                  </div>

                  <div class="timeline-actions-row">
                    <div class="timeline-actions-group">
                      <a href="#/sets/${s.slug}" class="btn-timeline-action primary">
                        View Release Details &rarr;
                      </a>
                      ${(s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0)) ? `
                        <a href="#/sets/${s.slug}?tab=videos" class="btn-timeline-action secondary">
                          ▶ Play 4K Video
                        </a>
                      ` : ''}
                      ${(s.type === 'photo' || s.type === 'hybrid' || (s.photo_count && s.photo_count > 0)) ? `
                        <a href="#/sets/${s.slug}?tab=photos" class="btn-timeline-action secondary">
                          📷 Open Photos (${s.photo_count || 0})
                        </a>
                      ` : ''}
                    </div>

                    <span style="font-size:11px; color:var(--text-dim); font-family:var(--font-mono);">
                      Sequence #${sequenceNumber} of ${sets.length}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/**
 * 5. Model Detail View (VIP Performer Profile & Archive)
 */
async function renderModelDetail(container, slug, options = {}) {
  const preserveScroll = Boolean(options && options.preserveScroll);
  const restoreSearchFocus = Boolean(options && options.restoreSearchFocus);
  const cursorPos = (options && typeof options.cursorPos === 'number') ? options.cursorPos : null;
  const savedScrollY = preserveScroll ? window.scrollY : 0;

  if (!preserveScroll) {
    container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading performer profile...</p></div>';
  }

  const promises = [
    API.getModelBySlug(slug),
    API.getModels({ sortBy: state.modelSortBy || 'sets' }),
    API.getMissingSets({ model: slug, limit: 'all' }).catch(() => ({ sets: [], total: 0 }))
  ];

  const [model, allModels, missingData] = await Promise.all(promises);
  if (model && window.StudioRouter && typeof window.StudioRouter.upgradeToCanonical === 'function') {
    window.StudioRouter.upgradeToCanonical(window.StudioRouter.getModelUrl(model));
  }

  const missingSets = (missingData && Array.isArray(missingData.sets)) ? missingData.sets : [];
  const hasMissingGaps = missingSets.length > 0;
  const showCompletionAndGaps = Boolean(state.showMissingSets || hasMissingGaps);
  const totalOfficialSets = (model.sets ? model.sets.length : 0) + missingSets.length;
  const vaultCompletionPct = totalOfficialSets > 0 ? Math.round(((model.sets ? model.sets.length : 0) / totalOfficialSets) * 100) : 100;
  if ((!model.sets || model.sets.length === 0) && (!state.currentModelTab || state.currentModelTab === 'all')) {
    state.currentModelTab = 'missing';
  }

  // Compute rank by release count as well as prev/next performer in directory
  const modelsBySets = [...(allModels || [])].sort((a, b) => (b.set_count || 0) - (a.set_count || 0));
  const modelRankIdx = modelsBySets.findIndex(m => m.id === model.id || m.slug === model.slug);
  const modelRank = modelRankIdx !== -1 ? modelRankIdx + 1 : null;
  const rankRingClass = (modelRank >= 1 && modelRank <= 3) ? `rank-${modelRank}` : '';

  const navList = (allModels && allModels.length > 1) ? allModels : modelsBySets;
  const currentNavIdx = navList.findIndex(m => m.id === model.id || m.slug === model.slug);
  const prevPerformer = (navList.length > 1 && currentNavIdx !== -1)
    ? navList[(currentNavIdx - 1 + navList.length) % navList.length]
    : null;
  const nextPerformer = (navList.length > 1 && currentNavIdx !== -1)
    ? navList[(currentNavIdx + 1) % navList.length]
    : null;

  window.currentModelData = model;

  const isFav = isFavoriteModel(model.id);
  const studioRatingVal = Number(model.itc_rating) || Number(model.stats?.studioRating) || 0;
  const stats = model.stats || {
    totalSets: model.sets.length,
    photoSets: model.sets.filter(s => s.type === 'photo').length,
    videoSets: model.sets.filter(s => s.type === 'video' || s.type === 'hybrid').length,
    totalPhotos: model.sets.reduce((sum, s) => sum + (s.photo_count || 0), 0),
    totalVideoDuration: model.sets.reduce((sum, s) => sum + (s.video_duration || 0), 0),
    totalViews: model.sets.reduce((sum, s) => sum + (s.views || 0), 0),
    studioRating: studioRatingVal || null,
    avgRating: studioRatingVal || 0
  };

  const milestones = computePerformerMilestones(model);

  // Find latest video release if any
  const firstVideoSet = model.sets.find(s => s.type === 'video' || s.type === 'hybrid');

  // Determine Signature Release for Spotlight Banner
  const pinnedSigSetId = localStorage.getItem(`vault_sig_set_${model.id}`);
  const pinnedSet = pinnedSigSetId ? model.sets.find(s => String(s.id) === String(pinnedSigSetId)) : null;
  const activeSpotlightMode = pinnedSet
    ? 'pinned'
    : (state.modelSpotlightMode || 'flagship');

  let signatureSet = null;
  if (model.sets.length > 0) {
    if (activeSpotlightMode === 'pinned' && pinnedSet) {
      signatureSet = pinnedSet;
    } else if (activeSpotlightMode === 'latest') {
      signatureSet = [...model.sets].sort((a, b) => (b.release_date || '').localeCompare(a.release_date || '') || (b.set_number || 0) - (a.set_number || 0))[0];
    } else {
      // Flagship mode: prioritize hybrid (photo+video) or 4K video sets, highest rating, longest duration / largest photo count
      signatureSet = [...model.sets].sort((a, b) => {
        const scoreSet = (s) => {
          let score = 0;
          if (s.type === 'hybrid') score += 350;
          else if (s.type === 'video') score += 240;
          else score += 100;
          score += (Number(s.rating) || 5.0) * 30;
          if ((s.resolution || '').includes('4K')) score += 40;
          score += Math.min(80, Math.round((s.video_duration || 0) / 30));
          score += Math.min(60, Math.round((s.photo_count || 0) / 5));
          score += Math.min(30, (s.views || 0) * 2);
          return score;
        };
        const diff = scoreSet(b) - scoreSet(a);
        if (diff !== 0) return diff;
        return (b.release_date || '').localeCompare(a.release_date || '') || (b.set_number || 0) - (a.set_number || 0);
      })[0];
    }
  }

  // Model sets available years
  const allAvailableSetsForYears = (state.currentModelTab === 'missing' || state.currentModelTab === 'all-discography')
    ? [...model.sets, ...missingSets]
    : model.sets;

  const modelYears = Array.from(new Set(
    allAvailableSetsForYears.map(s => (s.release_date || '').slice(0, 4)).filter(Boolean)
  )).sort((a, b) => b.localeCompare(a));

  // Filter & sort sets for portfolio tab
  const hasLocalSets = Boolean(model.sets && model.sets.length > 0);
  let portfolioSets = hasLocalSets ? [...model.sets] : [...missingSets];
  if (state.currentModelTab === 'photo') {
    portfolioSets = hasLocalSets ? model.sets.filter(s => s.type === 'photo') : missingSets.filter(s => s.type === 'photo' || (s.photo_count || 0) > 0);
  } else if (state.currentModelTab === 'video') {
    portfolioSets = hasLocalSets ? model.sets.filter(s => s.type === 'video' || s.type === 'hybrid') : missingSets.filter(s => s.type === 'video' || s.type === 'hybrid' || (s.video_duration || 0) > 0);
  } else if (state.currentModelTab === 'missing') {
    portfolioSets = [...missingSets];
  } else if (state.currentModelTab === 'all-discography') {
    portfolioSets = [...(model.sets || []), ...missingSets];
  }

  if (state.currentModelSetYear && state.currentModelSetYear !== 'all') {
    portfolioSets = portfolioSets.filter(s => (s.release_date || '').slice(0, 4) === state.currentModelSetYear);
  }

  if (state.currentModelSetSearch) {
    const q = state.currentModelSetSearch.toLowerCase();
    portfolioSets = portfolioSets.filter(s =>
      (s.title || '').toLowerCase().includes(q) ||
      String(s.set_number || '').includes(q) ||
      (s.shoot_location || '').toLowerCase().includes(q)
    );
  }

  if (state.currentModelSetSort === 'newest') {
    portfolioSets.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || '') || (b.set_number || 0) - (a.set_number || 0));
  } else if (state.currentModelSetSort === 'oldest') {
    portfolioSets.sort((a, b) => (a.release_date || '').localeCompare(b.release_date || '') || (a.set_number || 0) - (b.set_number || 0));
  } else if (state.currentModelSetSort === 'shoot_date') {
    portfolioSets.sort((a, b) => (b.shoot_date || b.release_date || '').localeCompare(a.shoot_date || a.release_date || '') || (b.set_number || 0) - (a.set_number || 0));
  } else if (state.currentModelSetSort === 'shoot_date_asc') {
    portfolioSets.sort((a, b) => (a.shoot_date || a.release_date || '').localeCompare(b.shoot_date || b.release_date || '') || (a.set_number || 0) - (b.set_number || 0));
  } else if (state.currentModelSetSort === 'rating') {
    portfolioSets.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  } else if (state.currentModelSetSort === 'views') {
    portfolioSets.sort((a, b) => (b.views || 0) - (a.views || 0));
  } else if (state.currentModelSetSort === 'setNumber') {
    portfolioSets.sort((a, b) => (b.set_number || 0) - (a.set_number || 0));
  }

  // Related models (excluding current)
  const relatedModels = (allModels || []).filter(m => m.id !== model.id && m.slug !== model.slug).slice(0, 4);

  // Calculate frequent co-stars across all sets
  const coStarsMap = new Map();
  (model.sets || []).forEach(s => {
    (s.models || []).forEach(m => {
      if (m && String(m.id) !== String(model.id) && m.slug !== model.slug) {
        if (!coStarsMap.has(m.id)) {
          coStarsMap.set(m.id, {
            id: m.id,
            name: m.name,
            slug: m.slug,
            country: m.country,
            count: 0
          });
        }
        coStarsMap.get(m.id).count++;
      }
    });
  });
  const coStars = Array.from(coStarsMap.values()).sort((a, b) => b.count - a.count);

  const hasCustomBio = model.bio && model.bio.trim() && model.bio.trim() !== 'Resident studio model featured across exclusive photo sets and 4K cinema releases.';

  // Determine VIP Backdrop Rendering Mode ('mosaic' | 'fit' | 'focal' | 'classic')
  const configuredVipStyle = state.vipBackdropStyle || 'mosaic';
  const mosaicSourceSets = (model.sets && model.sets.length > 0) ? model.sets : missingSets;
  const mosaicCovers = (mosaicSourceSets || []).filter(s => s.cover_image).slice(0, 4);
  const effectiveVipStyle = (configuredVipStyle === 'mosaic' && mosaicCovers.length < 2)
    ? 'fit'
    : configuredVipStyle;
  const savedFocalY = Number(localStorage.getItem(`vault_vip_focal_y_${model.id}`) ?? 22);
  const primaryBannerSrc = model.banner_url || (mosaicCovers[0] && mosaicCovers[0].cover_image) || model.avatar_url || '/assets/demo/banners/default.webp';

  const isModelDetailEmpty = Boolean(model.is_missing || !model.sets || model.sets.length === 0);

  const emptyModelDetailBannerHtml = isModelDetailEmpty ? `
    <div class="empty-library-grayscale-banner" style="margin-bottom:20px;">
      <div class="el-icon">👑</div>
      <div class="el-content">
        <div class="el-title">
          <span>Official Performer Archive Preview (Grayscale)</span>
          <span class="badge-type badge-missing" style="font-size:0.7rem; padding:2px 8px;">0 Sets in Vault</span>
        </div>
        <div class="el-desc">${model.name}'s entire official discography (${missingSets.length} releases) is displayed below in grayscale preview mode. Mount your media folder in Settings to unlock offline playback and color stills.</div>
      </div>
      <div class="el-actions">
        <button onclick="openSettingsModal(); if(window.switchSettingsTab) window.switchSettingsTab('storage');" class="btn-primary btn-sm">📁 Mount Media Folder</button>
      </div>
    </div>
  ` : '';

  container.innerHTML = `
    ${emptyModelDetailBannerHtml}

    <!-- VIP Header -->
    <div class="model-vip-header vip-mode-${effectiveVipStyle} ${isModelDetailEmpty ? 'is-missing' : ''}">
      <!-- Top Navigation & Controls Bar (Flex-constrained to prevent overlapping) -->
      <div class="model-vip-top-nav-bar">
        <!-- Breadcrumb Bar with Sequential Performer Navigation -->
        <div class="model-vip-breadcrumb-bar">
        <a href="#/models" class="btn-breadcrumb-back">
          &larr; All Performers
        </a>
        <span style="font-size:12px; color:var(--text-dim);">/</span>
        <span style="font-size:12px; color:#fff; font-weight:700;">${model.name}</span>
        ${(prevPerformer && nextPerformer) ? `
          <div class="vip-performer-seq-nav" title="Step through studio performers">
            <a href="#/models/${prevPerformer.slug}" class="vip-seq-nav-btn" title="Previous Performer: ${escapeHtml(prevPerformer.name)} (${prevPerformer.set_count || 0} sets)">
              &lsaquo; Prev
            </a>
            <span class="vip-seq-nav-pos">${currentNavIdx + 1}/${navList.length}</span>
            <a href="#/models/${nextPerformer.slug}" class="vip-seq-nav-btn" title="Next Performer: ${escapeHtml(nextPerformer.name)} (${nextPerformer.set_count || 0} sets)">
              Next &rsaquo;
            </a>
          </div>
        ` : ''}
      </div>

      <!-- In-Place VIP Backdrop Style Switcher Pills (Top-Right) -->
      <div class="vip-backdrop-mode-toolbar">
        <button type="button" class="vip-mode-pill ${configuredVipStyle === 'mosaic' ? 'active' : ''}" onclick="setVipBackdropStyle('mosaic')" title="Panoramic Multi-Set Mosaic (Zero vertical crop)">
          🎞️ Mosaic
        </button>
        <button type="button" class="vip-mode-pill ${configuredVipStyle === 'fit' ? 'active' : ''}" onclick="setVipBackdropStyle('fit')" title="Uncropped Right Showcase Frame + Ambient Blur">
          🖼️ Full Fit
        </button>
        <button type="button" class="vip-mode-pill ${configuredVipStyle === 'focal' ? 'active' : ''}" onclick="setVipBackdropStyle('focal')" title="Adjustable Y-Axis Focal Point Cover">
          🎯 Focal Y%
        </button>
        <button type="button" class="vip-mode-pill ${configuredVipStyle === 'classic' ? 'active' : ''}" onclick="setVipBackdropStyle('classic')" title="Original Classic Full-Bleed Cover">
          🏛️ Classic
        </button>
        ${effectiveVipStyle === 'focal' ? `
          <div class="vip-focal-slider-wrap" title="Drag to adjust vertical framing of the banner image">
            <span>Y: <strong id="vipFocalYValLabel">${savedFocalY}%</strong></span>
            <input type="range" min="0" max="100" value="${savedFocalY}" oninput="updateModelBannerFocalY('${model.id}', this.value)">
          </div>
        ` : ''}
        </div>
      </div>

      <!-- Backdrop Banner -->
      <div class="model-vip-banner-backdrop backdrop-style-${effectiveVipStyle}">
        ${effectiveVipStyle === 'mosaic' ? `
          <div class="vip-banner-mosaic-grid cols-${Math.min(4, Math.max(2, mosaicCovers.length))}">
            ${mosaicCovers.map(s => `
              <a href="#/sets/${s.slug}" class="vip-mosaic-panel" title="Collection #${s.set_number || 1}: ${s.title}">
                <img src="${s.cover_image}" alt="${s.title}" class="vip-mosaic-img">
                <span class="vip-mosaic-set-tag">#${s.set_number || 1}</span>
              </a>
            `).join('')}
          </div>
          <div class="model-vip-banner-gradient gradient-mosaic"></div>
        ` : effectiveVipStyle === 'fit' ? `
          <div class="vip-banner-ambient-bg" style="background-image: url('${primaryBannerSrc}');"></div>
          <div class="model-vip-banner-gradient gradient-directional"></div>
          <div class="vip-banner-uncropped-stage">
            <img src="${primaryBannerSrc}" alt="${model.name} Uncropped Banner" class="vip-banner-uncropped-img">
          </div>
        ` : effectiveVipStyle === 'focal' ? `
          <img id="vipFocalBannerImg" src="${primaryBannerSrc}" alt="${model.name} Backdrop" class="model-vip-banner-img" style="object-position: center ${savedFocalY}%;">
          <div class="model-vip-banner-gradient gradient-light-bottom"></div>
        ` : `
          <img src="${model.banner_url || model.avatar_url || '/assets/demo/banners/default.webp'}" alt="${model.name} Backdrop" class="model-vip-banner-img">
          <div class="model-vip-banner-gradient"></div>
        `}
      </div>

      <!-- Content Row: Vertical Portrait Avatar, Name, Actions -->
      <div class="model-vip-content-row">
        <div class="model-vip-avatar-box clickable-avatar ${isModelDetailEmpty ? 'missing-avatar is-missing' : ''} ${model.deathdate ? 'deceased' : rankRingClass}" onclick="openPerformerPortraitLightbox()" title="Click to view ${escapeHtml(model.name)} vertical portrait &amp; release cover gallery in Fullscreen Lightbox">
          <img id="modelVipAvatarImg" src="${model.portrait_url || model.avatar_url || '/assets/demo/avatars/default.webp'}" alt="${model.name}" class="model-vip-avatar-img ${isModelDetailEmpty ? 'model-missing-avatar' : ''} ${model.deathdate ? 'deceased-monochrome' : ''}">
          <span class="vip-avatar-zoom-badge">🔍</span>
        </div>

        <div class="model-vip-info">
          <div class="model-vip-badges-row">
            ${modelRank === 1 ? '<span class="model-badge-rank-vip rank-1">👑 #1 MOST FEATURED</span>' : ''}
            ${modelRank === 2 ? '<span class="model-badge-rank-vip rank-2">🥈 #2 MOST FEATURED</span>' : ''}
            ${modelRank === 3 ? '<span class="model-badge-rank-vip rank-3">🥉 #3 MOST FEATURED</span>' : ''}
            ${modelRank && modelRank > 3 ? `<span class="model-badge-verified" title="Ranked #${modelRank} in studio archive by release count">🏆 Rank #${modelRank}</span>` : ''}
            ${model.country ? `
              <a href="#/models" onclick="filterByPerformerCountry('${model.country.replace(/'/g, "\\'")}', event)" class="model-meta-country-vip" title="Show all performers from ${model.country}">
                ${getCountryFlagImg(model.country, '16x12')}
                <span>${model.country}</span>
              </a>
            ` : ''}
            ${model.itc_rating ? `
              <span class="model-badge-rating-vip" title="Official InTheCrack Studio Rating: ${Number(model.itc_rating).toFixed(2)} / 10">★ ${Number(model.itc_rating).toFixed(2)} Studio Rating</span>
            ` : ''}
            ${model.deathdate ? `
              <span class="model-badge-deceased" title="Passed ${formatDate(model.deathdate)}">🕊️ IN MEMORIAM</span>
            ` : ''}
            ${model.birthdate && calculateAge(model.birthdate, model.deathdate) !== null ? `
              <span class="model-badge-age" title="${model.deathdate ? `Passed ${formatDate(model.deathdate)} at age ${calculateAge(model.birthdate, model.deathdate)}` : `Born ${formatDate(model.birthdate)}`}">${model.deathdate ? `🕊️ AGED ${calculateAge(model.birthdate, model.deathdate)}` : `🎂 ${calculateAge(model.birthdate)} YEARS`}</span>
            ` : ''}
          </div>

          <h1 class="model-vip-name">${model.name}</h1>

          ${model.aliases ? `
            <div class="model-vip-aliases-bar">
              <span class="model-aliases-label">Also Known As:</span>
              <span class="model-aliases-val">${model.aliases}</span>
            </div>
          ` : ''}

          <div class="model-vip-meta-pills">
            ${model.birthdate ? `
              ${model.deathdate ? `
                <span title="Born: ${formatDate(model.birthdate)} • Passed: ${formatDate(model.deathdate)}">🕊️ Lifespan: <strong>${formatDate(model.birthdate)} – ${formatDate(model.deathdate)}</strong></span>
              ` : `
                <span title="Born: ${formatDate(model.birthdate)}">🎂 Born: <strong>${formatDate(model.birthdate)}</strong></span>
              `}
              <span>•</span>
            ` : ''}
            ${model.height ? `<span>Height: <strong>${model.height} cm (${Math.floor(model.height / 30.48)}'${Math.round((model.height % 30.48) / 2.54)}")</strong></span> <span>•</span>` : ''}
            ${model.weight ? `<span>Weight: <strong>${model.weight} kg (${Math.round(model.weight * 2.20462)} lbs)</strong></span> <span>•</span>` : ''}
            ${model.ethnicity ? `<span>Ethnicity: <strong>${model.ethnicity}</strong></span> <span>•</span>` : ''}
            ${model.measurements ? `<span>Measurements: <strong>${model.measurements}</strong></span> <span>•</span>` : ''}
            <span>First Release: <strong>${model.sets.length > 0 ? formatDate(model.sets[model.sets.length - 1].release_date) : 'Recent'}</strong></span>
            <span>•</span>
            <span>Latest: <strong>${model.sets.length > 0 ? formatDate(model.sets[0].release_date) : 'Active'}</strong></span>
          </div>

          <!-- Milestones & Accolades Dossier Bar -->
          ${renderModelMilestonesDossierHtml(milestones)}

          ${coStars.length > 0 ? `
            <div class="model-vip-costars-row">
              <span class="costars-label">✨ Frequent Co-Stars:</span>
              <div class="costars-list">
                ${coStars.slice(0, 5).map(cs => `
                  <a href="#/models/${cs.slug}" class="costar-chip" title="View ${cs.name} (${cs.count} shared ${cs.count === 1 ? 'release' : 'releases'})">
                    ${cs.country ? getCountryFlagImg(cs.country, '16x12') : ''}
                    <span class="costar-name">${cs.name}</span>
                    <span class="costar-count">${cs.count}</span>
                  </a>
                `).join('')}
                ${coStars.length > 5 ? `<span class="costar-more">+${coStars.length - 5} more</span>` : ''}
              </div>
            </div>
          ` : ''}

          ${hasCustomBio ? `
            <p class="model-vip-bio">
              ${model.bio}
            </p>
          ` : ''}

          <div class="model-vip-actions">
            <button id="detailModelFavBtn" class="btn-primary ${isFav ? 'active' : ''}" onclick="toggleFavoriteModel('${model.id}', event)">
              ${isFav ? '★ Favorited Performer' : '☆ Save to Favorites'}
            </button>

            ${firstVideoSet ? `
              <a href="#/sets/${firstVideoSet.slug}" class="btn-secondary" style="color:var(--accent-cyan); border-color:rgba(0, 229, 255, 0.4);">
                ▶ Watch Latest 4K Video
              </a>
            ` : ''}

            <button class="btn-secondary" onclick="openPerformerPortraitLightbox()" title="Open ${escapeHtml(model.name)} portrait and cover artwork gallery in Lightbox">
              🖼️ Cover Gallery
            </button>

            <button class="btn-secondary btn-cv-studio" onclick="openPerformerCvModal('${model.slug}', 'comp-card')" title="Generate VIP Performer Talent CV, Comp Card & Print-Ready PDF Dossier">
              📄 Performer CV / Comp Card
            </button>

            <button class="btn-secondary btn-cv-studio" onclick="openPerformerIdCardModal('${model.slug}')" title="Generate Dual-Sided Studio VIP ID Card & All-Access Work Pass" style="border-color:rgba(245, 158, 11, 0.4); color:#fbbf24;">
              🪪 Studio ID / Work Card
            </button>

            <button class="btn-secondary btn-cv-studio" onclick="openPerformerCertificateModal('${model.slug}')" title="Generate Official Studio Hall of Fame Award Certificate" style="border-color:rgba(251, 191, 36, 0.5); color:#fde047;">
              🏆 ${modelRank && modelRank <= 5 ? `#${modelRank} Hall of Fame Certificate` : 'Award Certificate'}
            </button>

            <button class="btn-secondary btn-cv-studio" onclick="openPerformerMagazineModal('${model.slug}')" title="Generate Luxury Editorial Magazine Cover & Inside Feature Spread" style="border-color:rgba(244, 63, 94, 0.45); color:#fb7185;">
              📰 Magazine Cover
            </button>

            <button class="btn-secondary" onclick="triggerSyncSingleModelItc('${model.id}', '${model.slug}')" title="Sync physical stats, ethnicity & rating from InTheCrack">
              ⚡ Sync Studio Stats
            </button>

            <button class="btn-secondary" onclick="openModelEditModal()">
              ✏ Edit Profile
            </button>

            <button class="btn-secondary" onclick="copyModelProfileLink()">
              🔗 Copy Share Link
            </button>
          </div>
        </div>
      </div>

      <!-- Floating Statistics Strip (Interactive Filter Tiles) -->
      <div class="model-stats-strip">
        <div class="model-stat-tile interactive ${state.currentModelTab === 'all' ? 'stat-tile-active' : ''}" onclick="switchModelTab('all', '${model.slug}', true)" title="Filter portfolio: All Vault Releases (${stats.totalSets})">
          <div class="model-stat-tile-val accent">${stats.totalSets}</div>
          <div class="model-stat-tile-lbl">Total Sets</div>
        </div>
        <div class="model-stat-tile interactive ${state.currentModelTab === 'photo' ? 'stat-tile-active' : ''}" onclick="switchModelTab('photo', '${model.slug}', true)" title="Filter portfolio: Photo Sets (${stats.photoSets})">
          <div class="model-stat-tile-val">${stats.photoSets}</div>
          <div class="model-stat-tile-lbl">Photo Sets</div>
        </div>
        <div class="model-stat-tile interactive ${state.currentModelTab === 'video' ? 'stat-tile-active' : ''}" onclick="switchModelTab('video', '${model.slug}', true)" title="Filter portfolio: 4K Video Releases (${stats.videoSets})">
          <div class="model-stat-tile-val">${stats.videoSets}</div>
          <div class="model-stat-tile-lbl">4K Videos</div>
        </div>
        <div class="model-stat-tile" title="Total high-resolution stills archived across all sets">
          <div class="model-stat-tile-val">${Number(stats.totalPhotos).toLocaleString()}</div>
          <div class="model-stat-tile-lbl">Total Stills</div>
        </div>
        ${stats.totalVideoDuration ? `
          <div class="model-stat-tile interactive ${state.currentModelTab === 'timeline' ? 'stat-tile-active' : ''}" onclick="switchModelTab('timeline', '${model.slug}', true)" title="View chronological career timeline (${formatDuration(stats.totalVideoDuration)} total runtime)">
            <div class="model-stat-tile-val">${formatDuration(stats.totalVideoDuration)}</div>
            <div class="model-stat-tile-lbl">Run Time</div>
          </div>
        ` : ''}
        <div class="model-stat-tile" title="${(model.itc_rating || stats.studioRating) ? `Official InTheCrack Studio Rating: ${Number(model.itc_rating || stats.studioRating).toFixed(2)} / 10` : 'Average release rating'}">
          <div class="model-stat-tile-val gold">★ ${Number(model.itc_rating || stats.studioRating || stats.avgRating || 0).toFixed(2)}</div>
          <div class="model-stat-tile-lbl">${(model.itc_rating || stats.studioRating) ? 'Studio Rating' : 'Avg Rating'}</div>
        </div>
      </div>

      <!-- Signature Tags Section -->
      ${(model.tags || []).length > 0 ? `
        <div class="model-tags-section">
          <span class="model-tags-label">Signature Tags:</span>
          ${model.tags.map(t => `
            <a href="#/sets?tag=${encodeURIComponent(t.slug || t.name)}" class="model-tag-chip" title="View all releases tagged #${t.name}">
              #${t.name} <span class="model-tag-count">(${t.count})</span>
            </a>
          `).join('')}
        </div>
      ` : ''}
    </div>

    <!-- Parametric Silhouette Spline Generator & Bust Size Visualizer -->
    ${window.SilhouetteEngine ? window.SilhouetteEngine.renderModelSilhouetteStudioHtml(model, allModels, coStars) : ''}

    <!-- Signature Release Spotlight Banner -->
    ${signatureSet ? renderModelSignatureSpotlightHtml(model, signatureSet, activeSpotlightMode, Boolean(pinnedSet)) : ''}

    <!-- Portfolio Releases Section -->
    <section id="modelPortfolioSection">
      ${showCompletionAndGaps ? `
        <div class="model-completion-card">
          <div class="model-completion-header">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span style="font-size:15px;">🏆</span>
              <span>InTheCrack Archive Completion</span>
              <span style="font-size:11.5px; color:var(--text-dim); font-weight:500;">
                • <strong style="color:#34d399;">${model.sets.length}</strong> in Vault
                ${missingSets.length > 0 ? ` • <strong style="color:#fbbf24;">${missingSets.length}</strong> Missing Official ${missingSets.length === 1 ? 'Release' : 'Releases'}` : ' • <strong style="color:#34d399;">Complete Discography</strong>'}
              </span>
            </div>
            <div style="color:var(--accent-cyan); font-family:var(--font-mono); font-weight:700;">
              ${model.sets.length} / ${totalOfficialSets} Releases (${vaultCompletionPct}%)
            </div>
          </div>
          <div class="model-completion-track" style="margin-bottom:0;">
            <div class="model-completion-fill" style="width: ${vaultCompletionPct}%;"></div>
          </div>
        </div>
      ` : ''}

      <div class="portfolio-header-bar">
        <div class="portfolio-tabs">
          <button class="portfolio-tab-btn ${state.currentModelTab === 'all' ? 'active' : ''}" onclick="switchModelTab('all', '${model.slug}')">
            In Vault (${model.sets.length})
          </button>
          <button class="portfolio-tab-btn ${state.currentModelTab === 'timeline' ? 'active' : ''}" onclick="switchModelTab('timeline', '${model.slug}')" title="Chronological career timeline with age progression at each shoot">
            📅 Career Timeline (${model.sets.length})
          </button>
          <button class="portfolio-tab-btn ${state.currentModelTab === 'photo' ? 'active' : ''}" onclick="switchModelTab('photo', '${model.slug}')">
            Photo Sets (${stats.photoSets})
          </button>
          <button class="portfolio-tab-btn ${state.currentModelTab === 'video' ? 'active' : ''}" onclick="switchModelTab('video', '${model.slug}')">
            4K Videos (${stats.videoSets})
          </button>
          ${missingSets.length > 0 ? `
            <button class="portfolio-tab-btn ${state.currentModelTab === 'missing' ? 'active' : ''}" onclick="switchModelTab('missing', '${model.slug}')" title="View missing releases in grayscale">
              🌫️ Missing Gaps (${missingSets.length})
            </button>
            <button class="portfolio-tab-btn ${state.currentModelTab === 'all-discography' ? 'active' : ''}" onclick="switchModelTab('all-discography', '${model.slug}')" title="View full discography combining owned and missing">
              🌐 Discography (${totalOfficialSets})
            </button>
          ` : ''}
        </div>

        ${state.currentModelTab !== 'timeline' ? `
          <div class="portfolio-controls">
            <div class="portfolio-search-wrap">
              <input type="text" class="portfolio-search-input" id="modelSetSearchInput" placeholder="Filter #set, title, location..." value="${escapeHtml(state.currentModelSetSearch || '')}">
              ${state.currentModelSetSearch ? `
                <button type="button" class="portfolio-search-clear" onclick="clearModelSetSearchOnly('${model.slug}')" title="Clear search filter">&times;</button>
              ` : ''}
            </div>

            <select class="models-sort-select" onchange="setModelSetSort(this.value, '${model.slug}')">
              <option value="newest" ${state.currentModelSetSort === 'newest' ? 'selected' : ''}>Newest First</option>
              <option value="oldest" ${state.currentModelSetSort === 'oldest' ? 'selected' : ''}>Oldest First</option>
              <option value="shoot_date" ${state.currentModelSetSort === 'shoot_date' ? 'selected' : ''}>🎬 Production Shoot Date (Newest)</option>
              <option value="shoot_date_asc" ${state.currentModelSetSort === 'shoot_date_asc' ? 'selected' : ''}>🎬 Production Shoot Date (Oldest)</option>
              <option value="rating" ${state.currentModelSetSort === 'rating' ? 'selected' : ''}>Highest Rated</option>
              <option value="views" ${state.currentModelSetSort === 'views' ? 'selected' : ''}>Most Views</option>
              <option value="setNumber" ${state.currentModelSetSort === 'setNumber' ? 'selected' : ''}>Set Number (#)</option>
            </select>
          </div>
        ` : ''}
      </div>

      <!-- Release Year Jump Bar for Model Portfolio -->
      ${(state.currentModelTab !== 'timeline' && modelYears.length > 0) ? `
        <div class="year-jump-bar" style="margin-top: 14px; margin-bottom: 20px;">
          <span class="alphabet-jump-label">Release Year:</span>
          <button class="year-btn ${state.currentModelSetYear === 'all' ? 'active' : ''}" onclick="setModelSetYear('all', '${model.slug}')">ALL</button>
          ${modelYears.map(yr => `
            <button class="year-btn ${state.currentModelSetYear === yr ? 'active' : ''}" onclick="setModelSetYear('${yr}', '${model.slug}')">${yr}</button>
          `).join('')}
        </div>
      ` : ''}

      <!-- Sets Content (Timeline or Grid) -->
      ${state.currentModelTab === 'timeline' ? `
        ${renderCareerTimelineHtml(model, milestones)}
      ` : (portfolioSets.length === 0 ? `
        <div class="loader-container">
          <h3>No releases found in this view</h3>
          <p style="margin-top:8px;">${state.currentModelSetYear !== 'all' ? `No releases found for year <strong>${state.currentModelSetYear}</strong>.` : 'Try switching tabs or clearing your filter search.'}</p>
          <button onclick="clearModelSetSearch('${model.slug}')" class="btn-primary" style="margin-top:16px;">Reset Filter</button>
        </div>
      ` : `
        <div class="media-grid">
          ${portfolioSets.map(s => createSetCardHtml(s, { isProfilePage: true, modelBirthdate: model.birthdate })).join('')}
        </div>
      `)}
    </section>

    <!-- Discover More Performers -->
    ${relatedModels.length > 0 ? `
      <section class="discover-models-section">
        <div class="section-header">
          <div>
            <h2 class="section-title">Discover More Performers</h2>
            <p class="section-count">Explore other studio resident models</p>
          </div>
          <a href="#/models" class="filter-pill">View All ${allModels.length} Models &rarr;</a>
        </div>

        <div class="models-grid-luxe">
          ${relatedModels.map(createModelCardHtml).join('')}
        </div>
      </section>
    ` : ''}
  `;

  if (preserveScroll) {
    window.scrollTo(0, savedScrollY);
  }

  // Re-initialize lazy images & hover scrubbers on in-place updates
  if (typeof window.initLazyImages === 'function') {
    window.initLazyImages(container);
  }
  setTimeout(attachScrubberEvents, 60);

  // Attach search listener for model portfolio with focus & cursor preservation
  const searchInput = document.getElementById('modelSetSearchInput');
  if (searchInput) {
    if (restoreSearchFocus) {
      searchInput.focus();
      const pos = cursorPos !== null ? cursorPos : searchInput.value.length;
      try {
        searchInput.setSelectionRange(pos, pos);
      } catch (_) {}
    }

    let t;
    searchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      const caret = e.target.selectionStart;
      clearTimeout(t);
      t = setTimeout(() => {
        state.currentModelSetSearch = val.trim();
        renderModelDetail(container, slug, {
          preserveScroll: true,
          restoreSearchFocus: true,
          cursorPos: caret
        });
      }, 260);
    });
  }

  // Ensure Model Profile Avatar uses a vertical (portrait: height > width) photo
  const vipAvatarImg = document.getElementById('modelVipAvatarImg');
  if (vipAvatarImg) {
    const ensureVerticalPortrait = () => {
      if (vipAvatarImg._checkedVertical) return;
      if (vipAvatarImg.naturalWidth > 0 && vipAvatarImg.naturalHeight > 0 && vipAvatarImg.naturalWidth > vipAvatarImg.naturalHeight) {
        vipAvatarImg._checkedVertical = true;
        // Prefer vertical_photos returned by the server or /api/itc/portrait/:setNumber
        const vPhotos = Array.isArray(model.vertical_photos) ? model.vertical_photos : [];
        const candidateUrl = (vPhotos[0] && (vPhotos[0].thumb_path || vPhotos[0].url))
          || (() => {
            const setWithNum = (model.sets || []).find(s => s.set_number && Number(s.set_number) > 0);
            return setWithNum ? `/api/itc/portrait/${setWithNum.set_number}` : null;
          })();
        if (candidateUrl && candidateUrl !== vipAvatarImg.getAttribute('src')) {
          vipAvatarImg.src = candidateUrl;
          model.avatar_url = candidateUrl;
          model.portrait_url = candidateUrl;
        }
      }
    };
    if (vipAvatarImg.complete && vipAvatarImg.naturalWidth > 0) {
      ensureVerticalPortrait();
    } else {
      vipAvatarImg.addEventListener('load', ensureVerticalPortrait, { once: true });
    }
  }
}

window.openPerformerPortraitLightbox = function() {
  const model = window.currentModelData;
  if (!model || !window.lightbox) return;

  const galleryItems = [];
  const seenUrls = new Set();
  const addPhotoItem = (url) => {
    if (!url || seenUrls.has(url) || url.includes('default.webp')) return;
    seenUrls.add(url);
    galleryItems.push({
      relative_path: url,
      thumb_path: url,
      url
    });
  };

  addPhotoItem(model.portrait_url || model.avatar_url);
  if (Array.isArray(model.vertical_photos)) {
    model.vertical_photos.forEach(vp => addPhotoItem(vp.url || vp.thumb_path));
  }
  if (model.banner_url && model.banner_url !== model.avatar_url) {
    addPhotoItem(model.banner_url);
  }
  (model.sets || []).forEach(s => {
    if (s.cover_image) addPhotoItem(s.cover_image);
  });

  if (galleryItems.length === 0 && model.avatar_url) {
    galleryItems.push({
      relative_path: model.avatar_url,
      thumb_path: model.avatar_url,
      url: model.avatar_url
    });
  }

  if (galleryItems.length > 0) {
    window.lightbox.open(galleryItems, 0, `${model.name} — Portrait & Release Covers (${galleryItems.length})`);
  }
};

window.switchModelTab = function(tab, slug, scrollToPortfolio = false) {
  state.currentModelTab = tab;
  if (tab === 'missing' || tab === 'all-discography') {
    state.showMissingSets = true;
    localStorage.setItem('vault_show_missing_sets', 'true');
  }
  const main = document.getElementById('appMain');
  renderModelDetail(main, slug, { preserveScroll: true }).then(() => {
    if (scrollToPortfolio) {
      const sec = document.getElementById('modelPortfolioSection');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
};

window.setTimelineSortOrder = function(order, slug) {
  state.modelTimelineSort = order;
  const main = document.getElementById('appMain');
  renderModelDetail(main, slug, { preserveScroll: true });
};

window.jumpToTimelineAnchor = function(anchorId) {
  const el = document.getElementById(anchorId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.style.transition = 'box-shadow 0.3s ease, border-color 0.3s ease';
    el.style.borderColor = 'var(--accent-ruby)';
    el.style.boxShadow = '0 0 25px var(--accent-ruby-glow)';
    setTimeout(() => {
      el.style.borderColor = '';
      el.style.boxShadow = '';
    }, 2200);
  }
};

window.setModelSetSort = function(sort, slug) {
  state.currentModelSetSort = sort;
  const main = document.getElementById('appMain');
  renderModelDetail(main, slug, { preserveScroll: true });
};

window.setModelSetYear = function(year, slug) {
  state.currentModelSetYear = year;
  const main = document.getElementById('appMain');
  renderModelDetail(main, slug, { preserveScroll: true });
};

window.clearModelSetSearchOnly = function(slug) {
  state.currentModelSetSearch = '';
  const main = document.getElementById('appMain');
  renderModelDetail(main, slug, { preserveScroll: true, restoreSearchFocus: true, cursorPos: 0 });
};

window.clearModelSetSearch = function(slug) {
  state.currentModelSetSearch = '';
  state.currentModelTab = 'all';
  state.currentModelSetYear = 'all';
  const main = document.getElementById('appMain');
  renderModelDetail(main, slug, { preserveScroll: true });
};

window.copyModelProfileLink = function() {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(window.location.href);
    showToast('Profile link copied to clipboard! 📋');
  } else {
    showToast('Link: ' + window.location.href);
  }
};

/**
 * Render the Performer's "Signature Release" Spotlight Banner above the portfolio grid
 */
function renderModelSignatureSpotlightHtml(model, sigSet, mode = 'flagship', hasCustomPin = false) {
  if (!sigSet) return '';

  const isVideoOrHybrid = sigSet.type === 'video' || sigSet.type === 'hybrid';
  const isHybrid = sigSet.type === 'hybrid' || (sigSet.photo_count > 0 && sigSet.video_duration > 0);
  const hasPhotos = (sigSet.photo_count || 0) > 0 || sigSet.type === 'photo';
  const shootAge = calculateAgeAtShoot(model.birthdate, sigSet.release_date);
  const favActive = isFavorite(sigSet.id);

  const scrubberTarget = state.scrubberMode || 'both';
  let hasSpotlightScrubber = false;
  if (scrubberTarget === 'both') {
    hasSpotlightScrubber = isVideoOrHybrid || Boolean(sigSet.set_number);
  } else if (scrubberTarget === 'videos') {
    hasSpotlightScrubber = isVideoOrHybrid;
  } else if (scrubberTarget === 'photos') {
    hasSpotlightScrubber = sigSet.type === 'photo' || Boolean(sigSet.photo_count && !isVideoOrHybrid);
  }

  const badgeTypeClass = isHybrid ? 'badge-hybrid' : (isVideoOrHybrid ? 'badge-video' : 'badge-photo');
  const badgeTypeLabel = isHybrid ? '⚡ Complete Collection (Photos + Video)' : (isVideoOrHybrid ? '🎬 4K Cinema Feature' : '📸 Ultra-HD Photo Set');

  const modeLabel = mode === 'pinned'
    ? '📌 Pinned Signature Release'
    : (mode === 'latest' ? '🔥 Latest Studio Release' : '👑 Flagship Showcase Release');

  const coStarsInSet = (sigSet.models || []).filter(
    m => m && String(m.id) !== String(model.id) && m.slug !== model.slug
  );

  let defaultSynopsis = sigSet.description && sigSet.description.trim()
    ? sigSet.description.trim()
    : isHybrid
      ? `Complete InTheCrack Collection #${sigSet.set_number || 1} starring ${model.name}, featuring ${sigSet.photo_count} ultra-high-definition photo stills and ${formatDuration(sigSet.video_duration)} of ${sigSet.resolution || '4K UHD'} studio footage.`
      : isVideoOrHybrid
        ? `Exclusive ${sigSet.resolution || '4K UHD'} cinema feature (#${sigSet.set_number || 1}) starring ${model.name} with ${formatDuration(sigSet.video_duration)} of high-bitrate studio playback.`
        : `Signature ultra-high-resolution studio photo collection (#${sigSet.set_number || 1}) starring ${model.name} across ${sigSet.photo_count || 0} master stills.`;

  return `
    <section class="sig-spotlight-section" id="modelSignatureSpotlight">
      <div class="sig-spotlight-header">
        <div class="sig-spotlight-header-left">
          <span class="sig-spotlight-pill-kicker">✨ SIGNATURE RELEASE</span>
          <span class="sig-spotlight-mode-subtitle">${modeLabel}</span>
        </div>

        ${model.sets && model.sets.length > 1 ? `
          <div class="sig-spotlight-controls">
            <button type="button" class="sig-mode-btn ${mode === 'flagship' ? 'active' : ''}" onclick="switchModelSpotlightMode('flagship', '${model.slug}', '${model.id}')" title="Show highest-rated / flagship 4K collection">
              👑 Flagship
            </button>
            <button type="button" class="sig-mode-btn ${mode === 'latest' ? 'active' : ''}" onclick="switchModelSpotlightMode('latest', '${model.slug}', '${model.id}')" title="Show most recent release">
              🔥 Latest
            </button>
            <select class="sig-release-select" onchange="pinModelSignatureRelease('${model.id}', this.value, '${model.slug}')" title="Pin any release as ${model.name}'s Signature Spotlight">
              <option value="" ${!hasCustomPin ? 'selected' : ''}>📌 Pin Custom Release...</option>
              ${model.sets.map(s => `
                <option value="${s.id}" ${hasCustomPin && String(s.id) === String(sigSet.id) ? 'selected' : ''}>
                  #${s.set_number || '?'} — ${s.title} (${s.type === 'hybrid' ? 'Photos+Video' : s.type === 'video' ? 'Video' : 'Photos'})
                </option>
              `).join('')}
            </select>
          </div>
        ` : ''}
      </div>

      <div class="sig-spotlight-card ${sigSet.is_missing ? 'is-missing sig-spotlight-missing' : ''}">
        <div class="sig-spotlight-ambient" style="background-image: url('${sigSet.cover_image}');"></div>

        <!-- Left: 16:9 Interactive Preview with Configurable Contact Sheet / Frame Scrubber -->
        <div class="sig-spotlight-media-col">
          <a href="#/sets/${sigSet.slug}" class="card-media sig-spotlight-media" ${hasSpotlightScrubber ? `data-has-scrubber="true" data-slug="${sigSet.slug}" data-id="${sigSet.id}" data-set-number="${sigSet.set_number || ''}" data-cover="${sigSet.cover_image}"` : ''}>
            <img src="${sigSet.cover_image}" alt="${sigSet.title}" class="card-thumb sig-spotlight-thumb">
            <div class="sig-spotlight-gradient-overlay"></div>

            <div class="card-badges">
              <span class="badge-type ${badgeTypeClass}">${badgeTypeLabel}</span>
              ${isVideoOrHybrid && sigSet.resolution ? `<span class="badge-res">${sigSet.resolution}</span>` : ''}
            </div>

            <div class="sig-spotlight-play-orb">
              <span>${isVideoOrHybrid ? '▶' : '🔍'}</span>
            </div>

            <div class="sig-spotlight-bottom-badges">
              ${sigSet.photo_count > 0 ? `<span class="sig-media-stat-pill">📸 ${sigSet.photo_count} Stills</span>` : ''}
              ${isVideoOrHybrid && sigSet.video_duration ? `<span class="sig-media-stat-pill">🎬 ${formatDuration(sigSet.video_duration)}</span>` : ''}
            </div>

            ${hasSpotlightScrubber ? `
              <div class="si-indicator">
                ${Array.from({ length: parseInt(state.scrubberSteps, 10) || 10 }).map((_, i) => `<div class="si-segment ${i === 0 ? 'active' : ''}"></div>`).join('')}
              </div>
            ` : ''}
          </a>
        </div>

        <!-- Right: Editorial Info & Direct Launch Controls -->
        <div class="sig-spotlight-info-col">
          <div class="sig-spotlight-kicker-row">
            <span class="sig-collection-num">COLLECTION #${sigSet.set_number || 1}</span>
            <span class="sig-dot">•</span>
            <span class="sig-studio-tag">🏢 ${sigSet.studio || 'InTheCrack'}</span>
            <span class="sig-dot">•</span>
            <span class="sig-rating-pill" title="Official Studio Rating">★ ${Number(sigSet.rating || model.itc_rating || 0).toFixed(2)}</span>
          </div>

          <a href="#/sets/${sigSet.slug}" class="sig-spotlight-title-link">
            <h2 class="sig-spotlight-title">${sigSet.title}</h2>
          </a>

          <div class="sig-spotlight-meta-row">
            ${sigSet.release_date ? `
              <span class="sig-meta-item">📅 Released: <strong>${formatDate(sigSet.release_date)}</strong></span>
            ` : ''}
            ${shootAge !== null ? `
              <span class="sig-meta-item sig-meta-age" title="${model.name} was ${shootAge} years old when this collection was released">
                🎂 Age at Shoot: <strong>${shootAge} years</strong>
              </span>
            ` : ''}
            ${sigSet.shoot_location ? `
              <span class="sig-meta-item">📍 <strong>${sigSet.shoot_location}</strong></span>
            ` : ''}
            <span class="sig-meta-item">👁️ <strong>${sigSet.views || 0}</strong> views</span>
          </div>

          ${coStarsInSet.length > 0 ? `
            <div class="sig-spotlight-costars">
              <span class="sig-costars-lbl">Co-Starring:</span>
              ${coStarsInSet.map(cs => `
                <a href="#/models/${cs.slug}" class="costar-chip">
                  ${cs.country ? getCountryFlagImg(cs.country, '16x12') : ''}
                  <span class="costar-name">${cs.name}</span>
                </a>
              `).join('')}
            </div>
          ` : ''}

          <p class="sig-spotlight-synopsis">${defaultSynopsis}</p>

          <div class="sig-spotlight-actions">
            ${isVideoOrHybrid ? `
              <a href="#/sets/${sigSet.slug}?tab=videos" class="btn-primary sig-cta-primary">
                <span>▶ Watch 4K Feature</span>
                ${sigSet.video_duration ? `<small style="opacity:0.85; font-weight:600; margin-left:4px;">(${formatDuration(sigSet.video_duration)})</small>` : ''}
              </a>
            ` : ''}

            ${hasPhotos ? `
              <a href="#/sets/${sigSet.slug}?tab=photos" class="${isVideoOrHybrid ? 'btn-secondary sig-cta-secondary' : 'btn-primary sig-cta-primary'}">
                <span>📸 View Photo Gallery</span>
                ${sigSet.photo_count ? `<small style="opacity:0.85; font-weight:600; margin-left:4px;">(${sigSet.photo_count} Stills)</small>` : ''}
              </a>
            ` : ''}

            <button type="button" class="btn-secondary sig-cta-fav ${favActive ? 'active' : ''}" onclick="toggleFavorite('${sigSet.id}', event)" title="Save release to Favorites">
              ${favActive ? '★ Favorited' : '☆ Favorite'}
            </button>
          </div>
        </div>
      </div>
    </section>
  `;
}

window.switchModelSpotlightMode = function(mode, slug, modelId) {
  state.modelSpotlightMode = mode;
  if (modelId) {
    localStorage.removeItem(`vault_sig_set_${modelId}`);
  }
  const main = document.getElementById('appMain');
  renderModelDetail(main, slug, { preserveScroll: true });
};

window.pinModelSignatureRelease = function(modelId, setId, slug) {
  if (!setId) {
    localStorage.removeItem(`vault_sig_set_${modelId}`);
    state.modelSpotlightMode = 'flagship';
    showToast('Reset to automatic Flagship Spotlight');
  } else {
    localStorage.setItem(`vault_sig_set_${modelId}`, String(setId));
    showToast('📌 Pinned as Signature Release Spotlight! ✓');
  }
  const main = document.getElementById('appMain');
  renderModelDetail(main, slug, { preserveScroll: true });
};

window.openModelEditModal = function() {
  const model = window.currentModelData;
  if (!model) return;

  document.getElementById('editModelId').value = model.id;
  document.getElementById('editModelName').value = model.name || '';
  const countryVal = model.country || 'International';
  document.getElementById('editModelCountry').value = countryVal;
  updateModelEditCountryDisplay(countryVal);
  const birthdateVal = model.birthdate || '';
  document.getElementById('editModelBirthdate').value = birthdateVal;
  const deathdateVal = model.deathdate || '';
  document.getElementById('editModelDeathdate').value = deathdateVal;
  updateEditModelAgePreview(birthdateVal, deathdateVal);
  document.getElementById('editModelMeasurements').value = model.measurements || '';
  document.getElementById('editModelHeight').value = model.height || '';
  document.getElementById('editModelWeight').value = model.weight || '';
  document.getElementById('editModelEthnicity').value = model.ethnicity || '';
  document.getElementById('editModelAliases').value = model.aliases || '';
  document.getElementById('editModelBio').value = model.bio || '';
  document.getElementById('editModelAvatar').value = model.avatar_url || '';
  document.getElementById('editModelBanner').value = model.banner_url || '';

  // Setup preview states
  const avImg = document.getElementById('avatarPreviewImg');
  const avPrompt = document.getElementById('avatarUploadPrompt');
  if (model.avatar_url && !model.avatar_url.includes('default.webp')) {
    avImg.src = model.avatar_url;
    avImg.style.display = 'block';
    avPrompt.style.display = 'none';
  } else {
    avImg.src = '';
    avImg.style.display = 'none';
    avPrompt.style.display = 'flex';
  }

  const bnImg = document.getElementById('bannerPreviewImg');
  const bnPrompt = document.getElementById('bannerUploadPrompt');
  if (model.banner_url && !model.banner_url.includes('default.webp')) {
    bnImg.src = model.banner_url;
    bnImg.style.display = 'block';
    bnPrompt.style.display = 'none';
  } else {
    bnImg.src = '';
    bnImg.style.display = 'none';
    bnPrompt.style.display = 'flex';
  }

  // Clear staged upload caches and reset banner
  window.stagedModelUploads = { avatar: null, banner: null };
  const autofillBanner = document.getElementById('modelAutofillBanner');
  if (autofillBanner) {
    autofillBanner.style.display = 'none';
    autofillBanner.innerHTML = '';
  }

  const modal = document.getElementById('modelEditModal');
  modal.style.display = 'flex';
};

window.closeModelEditModal = function() {
  const modal = document.getElementById('modelEditModal');
  if (modal) modal.style.display = 'none';
  window.stagedModelUploads = { avatar: null, banner: null };
  const autofillBanner = document.getElementById('modelAutofillBanner');
  if (autofillBanner) {
    autofillBanner.style.display = 'none';
    autofillBanner.innerHTML = '';
  }
};

window.autofillCurrentPerformerMetadata = async function() {
  const nameInput = document.getElementById('editModelName');
  const name = nameInput ? nameInput.value.trim() : '';
  if (!name) {
    showToast('Please enter a performer name first');
    if (nameInput) nameInput.focus();
    return;
  }

  const btn = document.getElementById('btnAutofillPerformer');
  const banner = document.getElementById('modelAutofillBanner');
  const origBtnHtml = btn ? btn.innerHTML : '';

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner" style="width:12px; height:12px; border-width:2px; display:inline-block; vertical-align:middle; margin-right:4px;"></span> Searching...`;
  }
  if (banner) {
    banner.className = 'autofill-banner info';
    banner.style.display = 'flex';
    banner.innerHTML = `<span>🔍</span> Looking up <strong>${escapeHtml(name)}</strong> on StashDB & providers...`;
  }

  try {
    const res = await fetch(`/api/performers/lookup?name=${encodeURIComponent(name)}`);
    const data = await res.json();

    if (!res.ok || !data.success || !data.performer) {
      if (banner) {
        banner.className = 'autofill-banner warning';
        banner.style.display = 'flex';
        banner.innerHTML = `<span>⚠️</span> No performer metadata found for "${escapeHtml(name)}".`;
      }
      showToast(`No metadata found for "${name}"`);
      return;
    }

    const p = data.performer;
    const filledFields = [];

    // 1. Birthdate
    if (p.birthdate) {
      const birthInput = document.getElementById('editModelBirthdate');
      if (birthInput) {
        birthInput.value = p.birthdate;
        filledFields.push(`Birthdate: ${p.birthdate}`);
      }
    }

    // 2. Deathdate (if deceased)
    if (p.deathdate) {
      const deathInput = document.getElementById('editModelDeathdate');
      if (deathInput) {
        deathInput.value = p.deathdate;
        filledFields.push(`Date of Death: ${p.deathdate}`);
      }
    }

    // Update live age preview badge
    const bday = document.getElementById('editModelBirthdate')?.value;
    const dday = document.getElementById('editModelDeathdate')?.value;
    updateEditModelAgePreview(bday, dday);

    // 3. Country / Origin
    const countryName = p.countryName || p.country;
    if (countryName) {
      selectModelEditCountry(countryName);
      filledFields.push(`Country: ${countryName}`);
    }

    // 4. Measurements
    if (p.measurements) {
      const measInput = document.getElementById('editModelMeasurements');
      if (measInput) {
        measInput.value = p.measurements;
        filledFields.push(`Measurements: ${p.measurements}`);
      }
    }

    // 5. Aliases
    if (p.aliases && p.aliases.length > 0) {
      const aliasesInput = document.getElementById('editModelAliases');
      if (aliasesInput) {
        const existing = aliasesInput.value.trim();
        const aliasList = Array.isArray(p.aliases) ? p.aliases : [p.aliases];
        const merged = existing 
          ? Array.from(new Set([...existing.split(',').map(s => s.trim()), ...aliasList])).filter(Boolean).join(', ')
          : aliasList.join(', ');
        aliasesInput.value = merged;
        filledFields.push(`Aliases (${aliasList.length})`);
      }
    }

    const sourceLabel = p.source === 'stashdb' ? 'StashDB' : (p.source === 'wikidata' ? 'Wikidata' : 'StashDB + Wikidata');
    if (banner) {
      banner.className = 'autofill-banner success';
      banner.style.display = 'flex';
      banner.innerHTML = `<span>✨</span> Auto-filled from <strong>${sourceLabel}</strong>: ${filledFields.length > 0 ? filledFields.join(' • ') : 'Profile matched'}`;
    }
    showToast(`✨ Auto-filled ${p.name || name} from ${sourceLabel}!`);
  } catch (err) {
    if (banner) {
      banner.className = 'autofill-banner error';
      banner.style.display = 'flex';
      banner.innerHTML = `<span>❌</span> Lookup failed: ${escapeHtml(err.message)}`;
    }
    showToast('Failed to lookup performer info');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = origBtnHtml;
    }
  }
};


window.handleModelImageFileSelect = function(input, type) {
  const file = input.files && input.files[0];
  if (!file) return;
  processModelImageFile(file, type);
};

function processModelImageFile(file, type) {
  if (!file.type.startsWith('image/')) {
    showToast('Please select a valid image file (JPG, PNG, WebP)');
    return;
  }

  const reader = new FileReader();
  reader.onload = function(e) {
    const dataUrl = e.target.result;
    if (!window.stagedModelUploads) window.stagedModelUploads = {};
    window.stagedModelUploads[type] = { dataUrl, filename: file.name };

    const imgEl = document.getElementById(`${type}PreviewImg`);
    const promptEl = document.getElementById(`${type}UploadPrompt`);
    if (imgEl) {
      imgEl.src = dataUrl;
      imgEl.style.display = 'block';
    }
    if (promptEl) {
      promptEl.style.display = 'none';
    }
    showToast(`${type === 'avatar' ? 'Avatar' : 'Banner'} selected! Click Save Changes to apply. ✓`);
  };
  reader.readAsDataURL(file);
}

function initModelDropzones() {
  ['avatar', 'banner'].forEach(type => {
    const dropzone = document.getElementById(`${type}Dropzone`);
    if (!dropzone) return;

    ['dragenter', 'dragover'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add('drag-over');
      }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('drag-over');
      }, false);
    });

    dropzone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const file = dt.files && dt.files[0];
      if (file) {
        processModelImageFile(file, type);
      }
    }, false);
  });
}

/**
 * 6. Favorites View (Releases & Performers)
 */
async function renderFavorites(container) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Loading favorites...</p></div>';

  const [allSets, allModels] = await Promise.all([
    API.getSets({ limit: 'all' }),
    API.getModels()
  ]);

  const favoriteSets = allSets.filter(s => state.favorites.includes(s.id));
  const favoriteModels = allModels.filter(m => state.favoriteModels.includes(m.id));

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title">★ My Studio Vault Favorites</h1>
        <p class="section-count">${favoriteSets.length} releases & ${favoriteModels.length} bookmarked performers</p>
      </div>

      <div class="fav-tabs-bar">
        <button class="fav-tab-btn ${state.favActiveTab === 'releases' ? 'active' : ''}" onclick="switchFavTab('releases')">
          Saved Releases (${favoriteSets.length})
        </button>
        <button class="fav-tab-btn ${state.favActiveTab === 'performers' ? 'active' : ''}" onclick="switchFavTab('performers')">
          ★ Favorite Performers (${favoriteModels.length})
        </button>
      </div>
    </div>

    ${state.favActiveTab === 'releases' ? `
      ${favoriteSets.length === 0 ? `
        <div class="loader-container">
          <h3>No releases saved yet</h3>
          <p style="margin-top:8px;">Click the star icon (☆) on any photo set or video to bookmark it here.</p>
          <a href="#/sets" class="btn-primary" style="margin-top:20px; display:inline-block;">Browse All Sets</a>
        </div>
      ` : `
        <div class="media-grid">
          ${favoriteSets.map(s => createSetCardHtml(s)).join('')}
        </div>
      `}
    ` : `
      ${favoriteModels.length === 0 ? `
        <div class="loader-container">
          <h3>No performers saved yet</h3>
          <p style="margin-top:8px;">Click the star icon (☆) on any model card or profile to save your favorite performers.</p>
          <a href="#/models" class="btn-primary" style="margin-top:20px; display:inline-block;">Browse All Models</a>
        </div>
      ` : `
        <div class="models-grid-luxe">
          ${favoriteModels.map(createModelCardHtml).join('')}
        </div>
      `}
    `}
  `;

  if (typeof window.initLazyImages === 'function') {
    window.initLazyImages(container);
  }
}

window.switchFavTab = function(tab) {
  state.favActiveTab = tab;
  const main = document.getElementById('appMain');
  renderFavorites(main);
};

// Card HTML Helpers
function createSetCardHtml(set, options = {}) {
  const isProfilePage = Boolean(options && typeof options === 'object' && options.isProfilePage);

  // If this is a missing InTheCrack catalog release, render grayscale gap card
  if (set.is_missing) {
    let displayTitle = set.title || `#${set.set_number}`;
    if (isProfilePage) {
      displayTitle = `#${set.set_number}`;
    }
    const formattedDate = formatDate(set.release_date);
    const isMissingVideoOnly = Boolean(set.has_local_photos && !set.has_local_video);
    const isMissingPhotosOnly = Boolean(set.has_local_video && !set.has_local_photos);
    const badgeText = isMissingVideoOnly ? '⚠️ Missing Video' : (isMissingPhotosOnly ? '⚠️ Missing Photos' : '⚠️ Missing');
    const badgeStyle = (isMissingVideoOnly || isMissingPhotosOnly) ? 'background:rgba(234, 179, 8, 0.22); color:#facc15; border:1px solid rgba(234, 179, 8, 0.45);' : '';

    const mediaCount = (set.photo_count > 0 && set.video_duration)
      ? (state.setTypeFilter === 'video' ? `🎬 ${formatDuration(set.video_duration)}` : `📷 ${set.photo_count} • 🎬 ${formatDuration(set.video_duration)}`)
      : (set.photo_count > 0 ? `${set.photo_count} photos` : (set.video_duration ? formatDuration(set.video_duration) : 'Official Release'));

    return `
      <div class="set-card set-card-missing ${isProfilePage ? 'set-card-profile' : ''}" data-set-num="${set.set_number}">
        <a href="javascript:void(0)" onclick="openMissingSetModal(${set.set_number})" class="card-media lazy-loading" title="View details for missing Set #${set.set_number}">
          <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${set.cover_image}" alt="${displayTitle}" class="card-thumb itc-missing-thumb lazy-thumb" loading="lazy" onerror="this.onerror=null; this.src='/api/itc/cover/${set.set_number}';">
          <div class="card-badges">
            <span class="badge-type badge-missing" ${badgeStyle ? `style="${badgeStyle}"` : ''}>${badgeText}</span>
            ${isMissingVideoOnly ? `
              <span class="badge-studio" style="background:rgba(16, 185, 129, 0.2); color:#34d399; border:1px solid rgba(16, 185, 129, 0.4); border-radius:4px; padding:2px 6px; font-size:0.68rem; font-weight:700;">📷 Photos in Vault</span>
            ` : ''}
            ${(set.is_lesbian || (set.models && set.models.length > 1)) ? `
              <span class="badge-studio" style="background:rgba(244, 63, 94, 0.22); color:#fb7185; border:1px solid rgba(244, 63, 94, 0.45); border-radius:4px; padding:2px 6px; font-size:0.68rem; font-weight:700;">👭 Lesbian</span>
            ` : ''}
          </div>
          ${set.video_duration ? `
            <span class="card-duration">${formatDuration(set.video_duration)}</span>
          ` : ''}
        </a>

        <div class="card-body">
          ${!isProfilePage ? `
            <div class="card-model-links-wrap">
              <a href="#/sets?search=${encodeURIComponent(set.model_name || '')}" class="card-model-link" style="color:var(--text-muted);">${set.model_name || 'InTheCrack Performer'}</a>
            </div>
          ` : ''}
          <a href="javascript:void(0)" onclick="openMissingSetModal(${set.set_number})" class="card-title ${isProfilePage ? 'card-title-profile' : ''}" style="color:#d1d5db;">
            ${displayTitle}
          </a>

          <div class="card-footer ${isProfilePage ? 'card-footer-profile' : ''}">
            <span class="missing-badge-pill">${isMissingVideoOnly ? "Video Gap" : (isMissingPhotosOnly ? "Photo Gap" : "Unarchived")}</span>
            <span class="card-released-text" style="color:var(--text-dim);">${formattedDate ? `Released: ${formattedDate}` : `Set #${set.set_number}`}</span>
            <span class="card-media-count-text" style="color:var(--text-dim);">${mediaCount}</span>
          </div>
        </div>
      </div>
    `;
  }

  const isVideoOrHybrid = set.type === 'video' || set.type === 'hybrid';
  const badgeClass = set.type === 'video' ? 'badge-video' : set.type === 'hybrid' ? 'badge-hybrid' : 'badge-photo';
  const badgeText = set.type === 'video' ? 'Video' : set.type === 'hybrid' ? 'Photos + Video' : 'Photo Set';
  const favActive = isFavorite(set.id);

  // On profile pages, display just the number e.g. "#1910"
  let displayTitle = set.title || '';
  if (isProfilePage) {
    if (set.set_number) {
      displayTitle = `#${set.set_number}`;
    } else {
      const match = displayTitle.match(/^[#№]?\s*(\d+)/);
      displayTitle = match ? `#${match[1]}` : displayTitle;
    }
  } else {
    // General catalog: enforce pattern "#Number Model Name(s)"
    if (set.set_number && !displayTitle.startsWith('#')) {
      const perfName = (set.models && set.models.length > 0)
        ? set.models.map(m => m.name).join(' & ')
        : (set.model_name || '');
      displayTitle = perfName ? `#${set.set_number} ${perfName}` : `#${set.set_number}`;
    }
  }

  const mode = state.scrubberMode || 'both';
  let hasScrubber = false;
  if (mode === 'both') {
    hasScrubber = isVideoOrHybrid || Boolean(set.set_number);
  } else if (mode === 'videos') {
    hasScrubber = isVideoOrHybrid;
  } else if (mode === 'photos') {
    hasScrubber = set.type === 'photo' || Boolean(set.photo_count && !isVideoOrHybrid);
  } else if (mode === 'disabled') {
    hasScrubber = false;
  }

  const setCanonicalUrl = window.getSetUrl ? window.getSetUrl(set) : ('#/sets/' + set.slug);

  return `
    <div class="set-card ${isProfilePage ? 'set-card-profile' : ''}" data-id="${set.id}" data-slug="${set.slug}">
      <a href="${setCanonicalUrl}" class="card-media lazy-loading" ${hasScrubber ? `data-has-scrubber="true" data-slug="${set.slug}" data-id="${set.id}" data-set-number="${set.set_number || ''}" data-cover="${set.cover_image}"` : ''}>
        <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${set.cover_image}" alt="${displayTitle}" class="card-thumb lazy-thumb" loading="lazy">
        <div class="card-badges">
          <span class="badge-type ${badgeClass}">${badgeText}</span>
          ${(set.user_rating && set.user_rating > 0) ? `
            <span class="badge-user-rating" title="Your Star Rating: ${set.user_rating} / 5 stars">★ ${set.user_rating}</span>
          ` : ''}
          ${(set.models && set.models.length > 1) ? `
            <span class="badge-studio" style="background:rgba(244, 63, 94, 0.22); color:#fb7185; border:1px solid rgba(244, 63, 94, 0.45); border-radius:4px; padding:2px 6px; font-size:0.68rem; font-weight:700;" title="Multi-Performer Release (${set.models.length} Performers)">👭 Lesbian</span>
          ` : ''}
          ${(set.studio && set.studio !== 'InTheCrack') ? `
            <span class="badge-studio" style="background:rgba(0,212,255,0.22); color:var(--accent-cyan); border:1px solid rgba(0,212,255,0.35); border-radius:4px; padding:2px 6px; font-size:0.68rem; font-weight:700;">${set.studio}</span>
          ` : ''}
          ${isVideoOrHybrid && set.resolution ? `
            <span class="badge-res">${set.resolution}</span>
          ` : ''}
        </div>
        ${isVideoOrHybrid && set.video_duration ? `
          <span class="card-duration">${formatDuration(set.video_duration)}</span>
        ` : ''}
        ${hasScrubber ? `
          <div class="si-indicator">
            ${Array.from({ length: parseInt(state.scrubberSteps, 10) || 10 }).map((_, i) => `<div class="si-segment ${i === 0 ? 'active' : ''}"></div>`).join('')}
          </div>
        ` : ''}
      </a>

      <button class="btn-fav ${favActive ? 'active' : ''}" data-id="${set.id}" onclick="toggleFavorite('${set.id}', event)" title="Save to Favorites">
        ${favActive ? '★' : '☆'}
      </button>

      <div class="card-body">
        ${!isProfilePage ? `
          <div class="card-model-links-wrap">
            ${(set.models && set.models.length > 0 ? set.models : [{ name: set.model_name, slug: set.model_slug }]).map(m => `
              <a href="${window.getModelUrl ? window.getModelUrl(m) : ('#/models/' + m.slug)}" class="card-model-link">${m.name}</a>
            `).join('<span class="card-model-sep">&</span>')}
          </div>
        ` : (set.models && set.models.length > 1 ? `
          <div class="card-model-links-wrap card-model-duo-tag">
            <span class="co-star-label">with</span>
            ${set.models.filter(m => m.slug !== (window.currentModelData?.slug || '') && m.id !== (window.currentModelData?.id || '')).map(m => `
              <a href="${window.getModelUrl ? window.getModelUrl(m) : ('#/models/' + m.slug)}" class="card-model-link card-model-co-link">${m.name}</a>
            `).join('<span class="card-model-sep">&</span>')}
          </div>
        ` : '')}
        <a href="${setCanonicalUrl}" class="card-title ${isProfilePage ? 'card-title-profile' : ''}">
          ${displayTitle}
        </a>

        ${(() => {
          const modelBirthdate = options.modelBirthdate 
            || window.currentModelData?.birthdate 
            || (set.models && set.models.find(m => m.birthdate)?.birthdate) 
            || set.model_birthdate;
          const effectiveShootDate = set.shoot_date || set.release_date;
          const shootAge = calculateAgeAtShoot(modelBirthdate, effectiveShootDate);
          const isShootDateSort = state.setSortBy === 'shoot_date' || state.setSortBy === 'shoot_date_asc' || state.currentModelSetSort === 'shoot_date' || state.currentModelSetSort === 'shoot_date_asc';
          const mediaSummary = set.type === 'hybrid'
            ? `📷 ${set.photo_count || 0} • 🎬 ${formatDuration(set.video_duration)}`
            : (set.type === 'photo' ? `${set.photo_count} photos` : formatDuration(set.video_duration));

          if (isProfilePage) {
            return `
              <div class="card-footer card-footer-profile">
                <span class="card-released-text">${isShootDateSort && effectiveShootDate ? `🎬 Filmed: <strong>${formatDate(effectiveShootDate)}</strong>` : (set.release_date ? `Released: <strong>${formatDate(set.release_date)}</strong>` : `Set #${set.set_number || 1}`)}</span>
                ${shootAge !== null ? `<span class="card-shoot-age" title="Performer was ${shootAge} when released">Age: <strong>${shootAge}</strong></span>` : ''}
                <span class="card-media-count-text">${mediaSummary}</span>
              </div>
            `;
          }

          return `
            <div class="card-footer">
              <span>${isShootDateSort && effectiveShootDate ? `🎬 ${formatDate(effectiveShootDate)}` : `Set #${set.set_number || 1}`}</span>
              ${shootAge !== null ? `<span class="card-shoot-age" title="Performer was ${shootAge} when released">Age: <strong>${shootAge}</strong></span>` : ''}
              <span>${mediaSummary}</span>
            </div>
          `;
        })()}
      </div>
    </div>
  `;
}

function createModelCardHtml(m, options = {}) {
  const isFav = isFavoriteModel(m.id);
  const avatarUrl = m.avatar_url || '/assets/demo/avatars/default.webp';
  const recentSets = (m.recent_sets || []).slice(0, 4);
  const photosCount = m.total_photos ? Number(m.total_photos).toLocaleString() : null;
  const setsCount = m.set_count || 0;
  const rank = (options && typeof options === 'object' && options.rank) ? options.rank : null;
  let rankBadge = '';
  let rankAvatarClass = '';
  if (rank) {
    const rankClass = rank === 1 ? 'rank-1' : rank === 2 ? 'rank-2' : rank === 3 ? 'rank-3' : 'rank-other';
    rankBadge = `<span class="model-card-badge-rank ${rankClass}">#${rank}</span>`;
    if (rank <= 3) rankAvatarClass = `rank-${rank}`;
  }

  const isMissing = Boolean(m.is_missing);
  const modelCanonicalUrl = window.getModelUrl ? window.getModelUrl(m) : ('#/models/' + m.slug);

  return `
    <div class="model-card-luxe ${isMissing ? 'model-card-missing is-missing' : ''}" data-name="${(m.name || '').toLowerCase()}" data-letter="${(m.name || '')[0]?.toUpperCase() || '#'}">
      <div class="model-card-banner-wrap lazy-loading">
        <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${m.banner_url || avatarUrl}" alt="${m.name} Banner" class="model-card-banner lazy-thumb ${isMissing ? 'model-missing-thumb' : ''}" loading="lazy">
        <div class="model-card-banner-tint"></div>
        ${rankBadge}
        ${m.deathdate ? `<span class="model-card-badge-memorial">🕊️ In Memoriam</span>` : ''}
        <button class="btn-model-fav ${isFav ? 'active' : ''}" data-id="${m.id}" onclick="toggleFavoriteModel('${m.id}', event)" title="Save Model to Favorites">
          ${isFav ? '★' : '☆'}
        </button>
        <span class="model-card-badge-vip ${isMissing ? 'badge-missing' : ''}">${isMissing ? 'CATALOG' : 'RESIDENT'}</span>
      </div>

      <div class="model-card-avatar-wrap lazy-loading ${m.deathdate ? 'deceased' : rankAvatarClass}">
        <a href="${modelCanonicalUrl}" class="model-avatar-link">
          <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${avatarUrl}" alt="${m.name}" class="model-avatar-img lazy-thumb ${isMissing ? 'model-missing-avatar' : ''} ${m.deathdate ? 'deceased-monochrome' : ''}" loading="lazy">
        </a>
      </div>

      <div class="model-card-info">
        <a href="${modelCanonicalUrl}" class="model-card-title-link">
          <h3 class="model-card-name">${m.name}</h3>
        </a>
        <div class="model-card-meta">
          <div class="model-meta-line model-meta-country-line">
            <span class="model-meta-country clickable" onclick="filterByPerformerCountry('${(m.country || 'International').replace(/'/g, "\\'")}', event)" title="Filter directory by ${m.country || 'International'}">
              ${getCountryFlagImg(m.country || 'International', '16x12')}
              <span class="country-text">${m.country || 'International'}</span>
            </span>
          </div>
          ${m.birthdate && calculateAge(m.birthdate, m.deathdate) !== null ? `
            <div class="model-meta-line model-meta-birth-line" title="${m.deathdate ? `Passed: ${formatDate(m.deathdate)} • Age at Death: ${calculateAge(m.birthdate, m.deathdate)}` : `Born: ${formatDate(m.birthdate)} • Current Age: ${calculateAge(m.birthdate)} years`}">
              <span class="birth-label">${m.deathdate ? '🕊️ Lifespan:' : 'Born:'}</span>
              <span class="birth-date">${m.deathdate ? `${formatDate(m.birthdate)} – ${formatDate(m.deathdate)}` : formatDate(m.birthdate)}</span>
              <span class="birth-age clickable" onclick="filterByPerformerAge(${calculateAge(m.birthdate, m.deathdate)}, event)" title="Filter directory by age ${calculateAge(m.birthdate, m.deathdate)}">(${m.deathdate ? `Aged ${calculateAge(m.birthdate, m.deathdate)}` : `${calculateAge(m.birthdate)} years`})</span>
            </div>
          ` : ''}
        </div>

        <p class="model-card-bio">${m.bio || 'Resident studio performer featured in ultra-HD releases.'}</p>

        <!-- Stats Chips -->
        <div class="model-card-stats-row">
          <span class="model-stat-pill highlight">
            <strong>${setsCount}</strong> ${setsCount === 1 ? 'Release' : 'Releases'}
          </span>
          ${m.itc_rating ? `
            <span class="model-stat-pill" style="color:var(--accent-gold); border-color:rgba(245, 158, 11, 0.35);" title="Official Studio Rating: ${Number(m.itc_rating).toFixed(2)} / 10">
              ★ <strong>${Number(m.itc_rating).toFixed(2)}</strong>
            </span>
          ` : ''}
          ${photosCount ? `
            <span class="model-stat-pill">
              <strong>${photosCount}</strong> Stills
            </span>
          ` : ''}
          ${m.total_video_duration ? `
            <span class="model-stat-pill video-pill">
              <strong>${formatDuration(m.total_video_duration)}</strong> 4K Video
            </span>
          ` : ''}
        </div>

        <!-- Recent Releases Filmstrip Preview -->
        ${recentSets.length > 0 ? `
          <div class="model-card-filmstrip" title="Recent sets by ${m.name}">
            ${recentSets.map(s => `
              <a href="${s.is_missing ? 'javascript:openMissingSetModal(' + s.set_number + ')' : (window.getSetUrl ? window.getSetUrl(s) : ('#/sets/' + s.slug))}" class="model-filmstrip-thumb lazy-loading ${s.is_missing ? 'filmstrip-missing' : ''}" title="${s.title}">
                <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${s.cover_image}" alt="${s.title}" class="lazy-thumb ${s.is_missing ? 'itc-missing-thumb' : ''}" loading="lazy" onload="this.classList.add('loaded'); var wrap=this.closest('.model-filmstrip-thumb'); if(wrap) wrap.classList.remove('lazy-loading');" onerror="this.onerror=null; this.src='/api/itc/cover/${s.set_number}'; this.classList.add('loaded'); var wrap=this.closest('.model-filmstrip-thumb'); if(wrap) wrap.classList.remove('lazy-loading');">
                <span class="filmstrip-badge">${s.type === 'video' ? '▶' : '📷'}</span>
              </a>
            `).join('')}
          </div>
        ` : ''}

        <div style="display:flex; gap:8px; align-items:center; margin-top:8px;">
          <a href="${modelCanonicalUrl}" class="btn-model-explore" style="flex:1; margin-top:0;">
            <span>View Performer Archive</span>
            <span class="arrow">&rarr;</span>
          </a>
          <button type="button" class="btn-secondary" style="padding:10px 10px; font-size:12px; font-weight:700; border-radius:8px; display:inline-flex; align-items:center; gap:4px; border-color:rgba(0, 229, 255, 0.3); color:#38bdf8;" onclick="event.preventDefault(); event.stopPropagation(); openPerformerCvModal('${m.slug}', 'comp-card')" title="Generate Talent CV / Comp Card for ${escapeHtml(m.name)}">
            📄 CV
          </button>
          <button type="button" class="btn-secondary" style="padding:10px 10px; font-size:12px; font-weight:700; border-radius:8px; display:inline-flex; align-items:center; gap:4px; border-color:rgba(245, 158, 11, 0.35); color:#fbbf24;" onclick="event.preventDefault(); event.stopPropagation(); openPerformerIdCardModal('${m.slug}')" title="Generate VIP Studio ID / Work Pass for ${escapeHtml(m.name)}">
            🪪 ID
          </button>
        </div>
      </div>
    </div>
  `;
}

// Lightbox helper
window.openLightboxAt = function(idx) {
  if (window.currentSetPhotos && window.currentSetPhotos.length > 0) {
    window.lightbox.open(window.currentSetPhotos, idx, window.currentSetTitle);
  }
};

window.setGridSize = function(size) {
  state.gridSize = size;
  const grid = document.getElementById('photoGrid');
  if (grid) {
    grid.className = `photo-gallery-grid ${size}`;
  }
  document.querySelectorAll('.size-btn').forEach(btn => {
    btn.classList.toggle('active', btn.textContent.toLowerCase() === size.replace('size-', ''));
  });
};

// Scan Library Button
async function triggerScan() {
  const btn = document.getElementById('scanBtn');
  btn.classList.add('spinning');
  showToast('Scanning media directory...');

  try {
    const res = await API.scanLibrary();
    showToast(`Scan complete. ${res.added || 0} new sets added.`);
    handleRoute();
  } catch (err) {
    showToast('Failed to scan library: ' + err.message);
  } finally {
    btn.classList.remove('spinning');
  }
}

// Settings Controller -> Unified Standalone Admin Portal (/admin)
let _lastAdminOpenTime = 0;
async function openSettingsModal(tab) {
  const now = Date.now();
  if (now - _lastAdminOpenTime < 600) return;
  _lastAdminOpenTime = now;
  // If tab is an event object (e.g. click/PointerEvent) or not a valid string, default to clean /admin
  const validTab = (typeof tab === 'string' && tab.trim() && !tab.includes('object') && !tab.includes('Event')) ? tab.trim() : '';
  const url = (validTab && validTab !== 'dashboard') ? `/admin?tab=${encodeURIComponent(validTab)}` : '/admin';
  const isDesktop = Boolean(
    window.__TAURI__ ||
    window.__TAURI_INTERNALS__ ||
    window.electronAPI ||
    (window.ActivationGate && typeof window.ActivationGate.isDesktop === 'function' && window.ActivationGate.isDesktop())
  );
  if (isDesktop) {
    window.location.href = url;
    return;
  }
  const win = window.open(url, '_blank');
  if (!win) {
    window.location.href = url;
  }
}
window.openSettingsModal = openSettingsModal;
window.openSettings = openSettingsModal;

function closeSettingsModal() {
  const modal = document.getElementById('settingsModal');
  if (modal) modal.style.display = 'none';
}
window.closeSettingsModal = closeSettingsModal;


function renderCatalogQualityMode(mode) {
  const data = window._lastStorageHealthData;
  if (!data || !data.releasedCatalogSize) return;

  const btn4k = document.getElementById('btnModeMaster4k');
  const btn1080 = document.getElementById('btnModeFhd1080');
  const catVal = document.getElementById('kpiCatalog4kVal');
  const summaryText = document.getElementById('kpiTargetSummaryText');
  const avgVal = document.getElementById('kpiCatalogAvg');
  const erasContainer = document.getElementById('kpiErasList');
  const coverageBadge = document.getElementById('kpiCoverageBadge');

  const modes = data.releasedCatalogSize.modes;
  const is1080 = mode === 'fhd1080';

  if (btn4k && btn1080) {
    if (is1080) {
      btn1080.style.background = '#0284c7';
      btn1080.style.color = '#ffffff';
      btn1080.style.boxShadow = '0 1px 4px rgba(2,132,199,0.4)';
      btn4k.style.background = 'transparent';
      btn4k.style.color = 'var(--text-muted)';
      btn4k.style.boxShadow = 'none';
    } else {
      btn4k.style.background = '#9333ea';
      btn4k.style.color = '#ffffff';
      btn4k.style.boxShadow = '0 1px 4px rgba(147,51,234,0.4)';
      btn1080.style.background = 'transparent';
      btn1080.style.color = 'var(--text-muted)';
      btn1080.style.boxShadow = 'none';
    }
  }

  const selectedMode = modes ? (is1080 ? modes.fhd1080 : modes.master4k) : null;
  const totalFormatted = selectedMode ? selectedMode.totalFormatted : (is1080 ? data.releasedCatalogSize.catalog1080pFormatted : (data.releasedCatalogSize.catalogMaxQualityFormatted || data.releasedCatalogSize.catalog4kFormatted));
  const tagColor = is1080 ? '#38bdf8' : '#c084fc';
  const tagLabel = is1080 ? '(1080p Collection)' : '(Master Quality)';

  if (catVal) {
    catVal.innerHTML = `${totalFormatted || '11.18 TB'} <span style="font-size:12px; font-weight:600; color:${tagColor};">${tagLabel}</span>`;
  }

  if (summaryText) {
    summaryText.textContent = selectedMode ? selectedMode.subtext : (is1080 ? 'Classic 720p (#1–113) + 1080p (#114+) • Saves 5.29 TB (47%)' : '4K UHD (#955+) • 1080p (#114–954) • 720p (#1–113)');
  }

  if (avgVal) {
    avgVal.textContent = is1080 ? `~${data.releasedCatalogSize.avgSet1080pFormatted || '3.51 GB'} (1080p)` : `~${data.releasedCatalogSize.avgSet4kFormatted || '7.28 GB'} (4K)`;
  }

  if (coverageBadge && data.librarySize && data.releasedCatalogSize) {
    const targetBytes = selectedMode ? selectedMode.totalBytes : (is1080 ? data.releasedCatalogSize.catalog1080pBytes : data.releasedCatalogSize.catalogMaxQualityBytes);
    const localBytes = data.librarySize.localBytes || 0;
    const pct = targetBytes > 0 ? ((localBytes / targetBytes) * 100).toFixed(1) : '0.0';
    coverageBadge.textContent = `${pct}% VAULT COVERAGE`;
  }

  if (erasContainer) {
    if (selectedMode && Array.isArray(selectedMode.items)) {
      erasContainer.innerHTML = selectedMode.items.map(it => {
        if (it.highlight) {
          return `<span class="era-pill" title="${escapeHtml(it.title || '')}" style="background:rgba(16,185,129,0.15); color:#34d399; padding:2px 6px; border-radius:3px; border:1px solid rgba(16,185,129,0.35); font-size:9.5px; font-weight:700;">
            ${escapeHtml(it.label)}: ${escapeHtml(it.text)}
          </span>`;
        }
        const isModern = it.label.includes('955');
        const is1080Era = it.label.includes('114');
        const bg = isModern && !is1080 ? 'rgba(192,132,252,0.12)' : (is1080Era || (isModern && is1080) ? 'rgba(56,189,248,0.1)' : 'rgba(255,255,255,0.05)');
        const color = isModern && !is1080 ? '#c084fc' : (is1080Era || (isModern && is1080) ? '#38bdf8' : 'var(--text-muted)');
        const border = isModern && !is1080 ? 'rgba(192,132,252,0.3)' : (is1080Era || (isModern && is1080) ? 'rgba(56,189,248,0.25)' : 'rgba(255,255,255,0.1)');
        return `<span class="era-pill" title="${escapeHtml(it.title || '')}" style="background:${bg}; color:${color}; padding:2px 6px; border-radius:3px; border:1px solid ${border}; font-size:9.5px; font-weight:600;">
          ${escapeHtml(it.label)}: ${escapeHtml(it.text)}
        </span>`;
      }).join('');
    }
  }
}

function setCatalogQualityMode(mode) {
  try {
    localStorage.setItem('itc_target_quality_mode', mode);
  } catch (_) {}
  renderCatalogQualityMode(mode);
}

window.renderCatalogQualityMode = renderCatalogQualityMode;
window.setCatalogQualityMode = setCatalogQualityMode;

async function renderStorageHealth() {
  const badge = document.getElementById('storageHealthBadge');
  const aggregateText = document.getElementById('storageAggregateText');
  const aggregateBar = document.getElementById('storageAggregateBar');
  const alertBanner = document.getElementById('storageAlertBanner');
  const volumesGrid = document.getElementById('storageVolumesGrid');
  const systemDrivesList = document.getElementById('detectedSystemDrivesList');

  if (!volumesGrid) return;

  try {
    const data = await API.getStorageHealth();
    if (!data || !data.success) throw new Error(data?.error || 'Invalid storage telemetry');

    window._lastStorageHealthData = data;

    // 0. Update Dual KPI (Local Library Size & Official Released Catalog Size)
    if (data.librarySize) {
      const localVal = document.getElementById('kpiLocalSizeVal');
      const localSub = document.getElementById('kpiLocalSizeSub');
      const localPhotos = document.getElementById('kpiLocalPhotos');
      const localVideos = document.getElementById('kpiLocalVideos');

      if (localVal) localVal.textContent = data.librarySize.localFormatted || '0 B';
      if (localSub) localSub.textContent = `${(data.librarySize.localSetsCount || 0).toLocaleString()} sets in vault • ${(data.librarySize.localFilesCount || 0).toLocaleString()} media files`;
      if (localPhotos) localPhotos.textContent = data.librarySize.localPhotosFormatted || '0 B';
      if (localVideos) localVideos.textContent = data.librarySize.localVideosFormatted || '0 B';
    }

    if (data.releasedCatalogSize) {
      const catSub = document.getElementById('kpiCatalogSizeSub');
      const scrapeBtn = document.getElementById('btnScrapeCatalogSizes');

      if (catSub) {
        catSub.textContent = `${(data.releasedCatalogSize.totalReleases || 2084).toLocaleString()} releases • ${(data.releasedCatalogSize.totalReleasedPhotos || 0).toLocaleString()} stills • ${data.releasedCatalogSize.totalVideoHours || '0'} hrs video`;
      }
      if (scrapeBtn) {
        scrapeBtn.textContent = `⚡ Scrape Sizes (${data.releasedCatalogSize.cachedDetailsCount || 0}/${data.releasedCatalogSize.totalReleases || 2084})`;
      }

      const activeMode = localStorage.getItem('itc_target_quality_mode') || 'master4k';
      renderCatalogQualityMode(activeMode);
    }

    // 1. Overall Status Badge
    if (badge && data.summary) {
      badge.textContent = data.summary.overallStatus === 'critical' ? 'CRITICAL DISK SPACE'
        : (data.summary.overallStatus === 'warning' ? 'HIGH ALLOCATION' : 'ALL VOLUMES HEALTHY');
      badge.className = 'settings-status-badge ' + (
        data.summary.overallStatus === 'critical' ? 'badge-critical'
        : (data.summary.overallStatus === 'warning' ? 'badge-warning' : 'badge-healthy')
      );
    }

    // 2. Aggregate Bar
    if (data.summary && aggregateText && aggregateBar) {
      const pct = typeof data.summary.aggregateUsedPercent === 'number' ? data.summary.aggregateUsedPercent : 0;
      aggregateText.textContent = `${data.summary.aggregateUsedFormatted || '0 B'} Used / ${data.summary.aggregateTotalFormatted || '0 B'} Total • ${data.summary.aggregateFreeFormatted || '0 B'} Free (${pct}%)`;
      aggregateBar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      aggregateBar.style.background = data.summary.overallStatus === 'critical'
        ? 'linear-gradient(90deg, #ef4444, #dc2626)'
        : (data.summary.overallStatus === 'warning'
          ? 'linear-gradient(90deg, #f59e0b, #d97706)'
          : 'linear-gradient(90deg, #10b981, #06b6d4)');
    }

    // 3. Alert Banner
    if (alertBanner && data.summary) {
      if (data.summary.overallStatus === 'critical' || data.summary.overallStatus === 'warning') {
        alertBanner.style.display = 'block';
        alertBanner.style.background = data.summary.overallStatus === 'critical' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.15)';
        alertBanner.style.border = data.summary.overallStatus === 'critical' ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid rgba(245, 158, 11, 0.35)';
        alertBanner.style.color = data.summary.overallStatus === 'critical' ? '#fca5a5' : '#fcd34d';
        alertBanner.innerHTML = `<strong>${data.summary.overallStatus === 'critical' ? '🚨 Warning:' : '⚠️ Notice:'}</strong> ${escapeHtml(data.summary.overallMessage || '')}`;
      } else {
        alertBanner.style.display = 'none';
      }
    }

    // 4. Connected Volumes Grid
    if (Array.isArray(data.connectedVolumes)) {
      volumesGrid.innerHTML = data.connectedVolumes.map(vol => {
        const isWarn = vol.status === 'warning';
        const isCrit = vol.status === 'critical';
        const barColor = isCrit ? '#ef4444' : (isWarn ? '#f59e0b' : '#38bdf8');
        const borderColor = isCrit ? 'rgba(239, 68, 68, 0.3)' : (isWarn ? 'rgba(245, 158, 11, 0.3)' : 'rgba(255, 255, 255, 0.08)');
        const usedPct = typeof vol.usedPercent === 'number' ? vol.usedPercent : 0;

        return `
          <div style="background:var(--bg-tertiary, rgba(255,255,255,0.03)); border:1px solid ${borderColor}; border-radius:8px; padding:12px 14px; display:flex; flex-direction:column; gap:8px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
              <div>
                <div style="display:flex; align-items:center; gap:6px;">
                  <span style="font-size:16px;">${vol.isAppRoot ? '💻' : '💾'}</span>
                  <span style="font-size:13px; font-weight:700; color:var(--text-main); font-family:var(--font-mono, monospace);">${escapeHtml(vol.drive || '')}</span>
                  ${vol.isAppRoot ? '<span style="font-size:10px; padding:1px 6px; border-radius:3px; background:rgba(56,189,248,0.15); color:#38bdf8; font-weight:600;">APP ROOT</span>' : ''}
                </div>
                <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">${escapeHtml(vol.label || '')}</div>
              </div>
              <span style="font-size:11px; font-weight:700; padding:2px 7px; border-radius:4px; ${isCrit ? 'background:rgba(239,68,68,0.2); color:#ef4444;' : (isWarn ? 'background:rgba(245,158,11,0.2); color:#f59e0b;' : 'background:rgba(16,185,129,0.18); color:#10b981;')}">
                ${usedPct}% USED
              </span>
            </div>

            <!-- Progress Bar -->
            <div style="width:100%; height:6px; background:rgba(255,255,255,0.08); border-radius:3px; overflow:hidden;">
              <div style="height:100%; width:${Math.min(100, Math.max(0, usedPct))}%; background:${barColor}; transition:width 0.4s ease;"></div>
            </div>

            <!-- Space Info -->
            <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--text-muted);">
              <span>Free: <strong style="color:var(--text-main);">${vol.freeFormatted || '0 B'}</strong></span>
              <span>Used: <strong style="color:var(--text-main);">${vol.usedFormatted || '0 B'}</strong> of ${vol.totalFormatted || '0 B'}</span>
            </div>

            <!-- Mounted Paths in this volume -->
            <div style="margin-top:4px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.04); font-size:10px; color:var(--text-dim); display:flex; flex-direction:column; gap:3px;">
              ${Array.isArray(vol.paths) ? vol.paths.map(p => `
                <div style="display:flex; align-items:center; gap:5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(p.path || '')}">
                  <span style="color:${p.enabled ? '#38bdf8' : 'var(--text-dim)'};">📁</span>
                  <span style="color:var(--text-main); font-weight:500;">${escapeHtml(p.name || '')}</span>
                  <span style="color:var(--text-dim); font-family:monospace; font-size:9px;">(${escapeHtml(p.path || '')})</span>
                </div>
              `).join('') : ''}
            </div>
          </div>
        `;
      }).join('');
    }

    // 5. Detected Available System Drives Strip
    if (systemDrivesList && Array.isArray(data.allSystemDrives)) {
      systemDrivesList.innerHTML = data.allSystemDrives.map(d => {
        return `
          <div style="display:flex; align-items:center; gap:6px; padding:4px 8px; border-radius:4px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.07); font-size:11px;">
            <span style="font-family:monospace; font-weight:700; color:var(--text-main);">${escapeHtml(d.drive)}</span>
            <span style="color:var(--text-dim); font-size:10px;">${d.freeFormatted || '0 B'} free</span>
            ${d.isConnected
              ? '<span style="font-size:9px; color:#10b981; font-weight:600;">✓ IN VAULT</span>'
              : `<button type="button" class="btn-xs" style="padding:1px 6px; font-size:10px; border-radius:3px; background:rgba(56,189,248,0.12); color:#38bdf8; border:1px solid rgba(56,189,248,0.3); cursor:pointer;" onclick="prefillMountPath('${escapeHtml(d.drive)}')">+ Mount</button>`
            }
          </div>
        `;
      }).join('');
    }

  } catch (err) {
    console.warn('[Storage] Telemetry render error:', err);
    if (badge) {
      badge.textContent = 'TELEMETRY OFFLINE';
      badge.className = 'settings-status-badge badge-warning';
    }
    if (aggregateText) aggregateText.textContent = 'Telemetry Unavailable';
    if (volumesGrid) {
      volumesGrid.innerHTML = `<p style="color:#ef4444; font-size:12px; padding:10px;">Failed to load storage telemetry: ${escapeHtml(err.message)}</p>`;
    }
  }
}

window.renderStorageHealth = renderStorageHealth;
window.loadLibraryStats = renderStorageHealth;

window.prefillMountPath = function(driveRoot) {
  const locInput = document.getElementById('newPathLocation');
  const nameInput = document.getElementById('newPathName');
  if (locInput) {
    locInput.value = driveRoot;
    locInput.focus();
  }
  if (nameInput && !nameInput.value) {
    nameInput.value = 'Vault Disk (' + driveRoot.replace(/\\/g, '') + ')';
  }
  showToast('Prefilled ' + driveRoot + ' in Mount Directory form');
};


async function renderMediaPathsList() {
  const container = document.getElementById('mediaPathsList');
  try {
    const config = await API.getConfig();
    if (!config.mediaPaths || config.mediaPaths.length === 0) {
      container.innerHTML = '<p style="color:var(--text-dim); font-size:13px;">No media folders configured.</p>';
      return;
    }

    container.innerHTML = config.mediaPaths.map(p => `
      <div class="media-path-item">
        <div class="path-item-info">
          <div class="path-item-name">
            <span class="status-dot ${p.exists ? 'online' : 'offline'}" title="${p.exists ? 'Connected' : 'Path Not Found'}"></span>
            <span>${p.name}</span>
            ${!p.exists ? '<span style="color:#ff1744; font-size:11px; font-weight:normal;">(Not Found)</span>' : ''}
          </div>
          <div class="path-item-loc">${p.resolvedPath}</div>
        </div>

        <div class="path-item-actions">
          <button class="btn-toggle-enable ${p.enabled ? 'active' : ''}" onclick="togglePathEnabled('${p.id}', ${!p.enabled})">
            ${p.enabled ? 'Enabled' : 'Disabled'}
          </button>
          ${p.id !== 'primary' ? `
            <button class="btn-remove-path" onclick="removeMediaPath('${p.id}')" title="Remove Folder">&times;</button>
          ` : ''}
        </div>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = `<p style="color:#ff1744; font-size:13px;">Failed to load configuration: ${err.message}</p>`;
  }
}

window.togglePathEnabled = async function(id, enabled) {
  try {
    await API.updateMediaPath(id, { enabled });
    showToast(enabled ? 'Storage path enabled' : 'Storage path disabled');
    await renderMediaPathsList();
  } catch (err) {
    showToast('Failed to update path: ' + err.message);
  }
};

window.removeMediaPath = async function(id) {
  if (!confirm('Remove this media path from configuration?')) return;
  try {
    await API.deleteMediaPath(id);
    showToast('Media path removed');
    await renderMediaPathsList();
  } catch (err) {
    showToast('Failed to remove path: ' + err.message);
  }
};

window.confirmRemoveDemoData = async function() {
  const confirmed = confirm('Are you sure you want to remove all bundled sample demo models (#142 Scarlett Vance, #108 Elena Rostova, etc.) and demo sets from your library archive?');
  if (!confirmed) return;

  const btn = document.getElementById('removeDemoBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Removing...';
  }

  try {
    const result = await API.removeDemoData();
    showToast(`Removed ${result.deletedSets || 0} demo sets and ${result.deletedModels || 0} demo models! ✓`);
    closeSettingsModal();
    handleRoute();
  } catch (err) {
    showToast('Failed to remove demo data: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🗑️ Remove Demo Data';
    }
  }
};

window.confirmRecreateCleanDatabase = async function() {
  const purgeCache = document.getElementById('cleanDbPurgeCacheItc')?.checked ?? true;
  const msg = purgeCache
    ? 'Are you sure you want to recreate a clean database?\n\nThis will purge all existing library records (sets, performers, tags, media items) and thumbnail cache, then re-scan 100% of your mounted media library from scratch.'
    : 'Are you sure you want to recreate a clean database?\n\nThis will reset library records and re-index your mounted media library.';

  if (!confirm(msg)) return;

  const btn = document.getElementById('btnRecreateCleanDbItc');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Recreating Database...';
  }

  showToast('Recreating clean database and indexing all media... Please wait.');

  try {
    const res = await API.recreateCleanDatabase({ clearCache: purgeCache, rescan: true });
    showToast(`Library clean recreated! ${res.scan?.added || res.stats?.setCount || 0} sets indexed. ✓`);
    closeSettingsModal();
    if (typeof renderStorageHealth === 'function') await renderStorageHealth();
    if (typeof renderMediaPathsList === 'function') await renderMediaPathsList();
    await handleRoute();
  } catch (err) {
    console.error('Failed to recreate database:', err);
    showToast('Failed to recreate clean database: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🗑️ Recreate Clean Database';
    }
  }
};

// AI Tagger & Description Actions
window.triggerSetTagging = async function(setId, slug) {
  const btn = document.getElementById('tagSetBtn');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="spin-icon">↻</span> Analyzing Media...';
  }

  showToast('Starting WD14 tagging & description analysis...');

  try {
    await API.tagSet(setId, { force: true });

    // Poll status until complete
    const pollInterval = setInterval(async () => {
      try {
        const status = await API.getTaggerStatus();
        if (status.activeTask?.id === setId) {
          if (btn) btn.innerHTML = '<span class="spin-icon">↻</span> Processing frames...';
        } else {
          clearInterval(pollInterval);
          showToast('✨ Auto-tagging & description complete! ✓');
          await renderSetDetail(document.getElementById('appMain'), slug);
        }
      } catch (err) {
        clearInterval(pollInterval);
      }
    }, 1500);

  } catch (err) {
    showToast('Tagging failed: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span>✨ Auto-Tag & Describe</span>';
    }
  }
};

window.triggerRegenerateDesc = async function(setId, slug) {
  showToast('Regenerating editorial description...');
  try {
    const res = await API.regenerateDescription(setId);
    const descEl = document.getElementById('setDescriptionText');
    if (descEl && res.description) {
      descEl.textContent = res.description;
    }
    showToast('✨ Description updated! ✓');
  } catch (err) {
    showToast('Failed to regenerate: ' + err.message);
  }
};

window.deleteSetTag = async function(setId, tagId, slug) {
  try {
    await API.deleteSetTag(setId, tagId);
    const chip = document.getElementById(`tag-chip-${tagId}`);
    if (chip) chip.remove();

    const tagList = document.getElementById('setTagsList');
    const countEl = document.getElementById('setTagsCountLabel');
    if (tagList) {
      const remaining = tagList.querySelectorAll('.tag-chip').length;
      if (countEl) countEl.textContent = `Tags & Attributes (${remaining})`;
      if (remaining === 0) {
        tagList.innerHTML = '<span id="noTagsNotice" style="color:var(--text-dim); font-size:13px;">No tags detected yet. Click "+ Add Tag" or "Auto-Tag & Describe" above.</span>';
      }
    }

    showToast('Tag removed');
  } catch (err) {
    showToast('Could not remove tag: ' + err.message);
  }
};

const SETTINGS_TAB_META = {
  storage: {
    icon: '📂',
    title: 'Storage & Media Folders',
    badge: 'STORAGE',
    desc: 'Configure local hard drive directories, external drives, or NAS shares to index photo sets and 4K video releases.'
  },
  metadata: {
    icon: '📅',
    title: 'Official Metadata & Catalog Sync',
    badge: 'INTHECRACK + STASHDB',
    desc: 'Synchronize release dates, shoot locations, official studio cover posters, performer biometrics, and multi-scene synopses.'
  },
  ai: {
    icon: '✨',
    title: 'AI Vision, Tagger & Face Engine',
    badge: 'ONNX + ARCFACE',
    desc: 'Manage hardware-accelerated WD14 ONNX tagging, 512-D facial recognition embeddings, and local Ollama descriptions.'
  },
  prefs: {
    icon: '🎨',
    title: 'Display, Themes & Motion Preferences',
    badge: 'APPEARANCE',
    desc: 'Customize color palettes, staggered entrance choreography, zero-crop hero stages, and the upcoming releases carousel.'
  },
  vaultHealth: {
    icon: '📊',
    title: 'Vault Health & Archival Gap Analysis',
    badge: 'CATALOG METRICS',
    desc: 'Visualize local media vault coverage against all 2,083 official studio catalog releases, track gaps, and scrape missing metadata.'
  },
  api: {
    icon: '⚡',
    title: 'Developer REST API v1 & Key Management',
    badge: 'REST API V1',
    desc: 'Manage API access tokens, authentication keys, and inspect interactive endpoints for external client integrations.'
  }
};

window.activeSettingsTabKey = 'storage';

window.switchSettingsTab = async function(tab) {
  window.activeSettingsTabKey = tab;

  const modal = document.getElementById('settingsModal');
  if (!modal) {
    window.openSettingsModal(tab);
    return;
  }

  // Clear any active quick-filter when explicitly switching tabs
  const searchInput = document.getElementById('settingsQuickSearchInput');
  const clearBtn = document.getElementById('settingsSearchClearBtn');
  if (searchInput && searchInput.value.trim() !== '') {
    searchInput.value = '';
    if (clearBtn) clearBtn.style.display = 'none';
    document.querySelectorAll('#settingsDialogBody .settings-card').forEach(c => {
      c.style.display = '';
    });
  }

  const tabStorage = document.getElementById('settingsTabStorage');
  const tabMetadata = document.getElementById('settingsTabMetadata');
  const tabAi = document.getElementById('settingsTabAi');
  const tabPrefs = document.getElementById('settingsTabPrefs');
  const tabVaultHealth = document.getElementById('settingsTabVaultHealth');
  const tabApi = document.getElementById('settingsTabApi');
  const btnStorage = document.getElementById('tabStorageBtn');
  const btnMetadata = document.getElementById('tabMetadataBtn');
  const btnAi = document.getElementById('tabAiBtn');
  const btnPrefs = document.getElementById('tabPrefsBtn');
  const btnVaultHealth = document.getElementById('tabVaultHealthBtn');
  const btnApi = document.getElementById('tabApiBtn');

  const tabs = [tabStorage, tabMetadata, tabAi, tabPrefs, tabVaultHealth, tabApi];
  const btns = [btnStorage, btnMetadata, btnAi, btnPrefs, btnVaultHealth, btnApi];

  tabs.forEach(t => { if (t) t.style.display = 'none'; });
  btns.forEach(b => { if (b) b.classList.remove('active'); });

  const meta = SETTINGS_TAB_META[tab] || SETTINGS_TAB_META.storage;
  const iconEl = document.getElementById('settingsActiveTabIcon');
  const titleEl = document.getElementById('settingsActiveTabTitle');
  const badgeEl = document.getElementById('settingsActiveTabBadge');
  const descEl = document.getElementById('settingsActiveTabDesc');
  if (iconEl) iconEl.textContent = meta.icon;
  if (titleEl) titleEl.textContent = meta.title;
  if (badgeEl) badgeEl.textContent = meta.badge;
  if (descEl) descEl.textContent = meta.desc;

  if (tab === 'storage') {
    if (tabStorage) tabStorage.style.display = 'block';
    if (btnStorage) btnStorage.classList.add('active');
    await renderMediaPathsList();
  } else if (tab === 'metadata') {
    if (tabMetadata) tabMetadata.style.display = 'block';
    if (btnMetadata) btnMetadata.classList.add('active');
    await renderMetadataSettings();
  } else if (tab === 'ai') {
    if (tabAi) tabAi.style.display = 'block';
    if (btnAi) btnAi.classList.add('active');
    await renderAiSettings();
  } else if (tab === 'prefs') {
    if (tabPrefs) tabPrefs.style.display = 'block';
    if (btnPrefs) btnPrefs.classList.add('active');
    updateDateFormatPreview();
    updateClipFormatPreview();
    if (typeof window.syncBannerPrefsUI === 'function') window.syncBannerPrefsUI();
    if (typeof window.syncStaggerAnimUI === 'function') window.syncStaggerAnimUI();
    if (typeof window.syncScrubberModeUI === 'function') window.syncScrubberModeUI();
    if (typeof window.syncScrubberStepsUI === 'function') window.syncScrubberStepsUI();
    if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
    if (typeof window.syncMilestonesSettingsUI === 'function') window.syncMilestonesSettingsUI();
    if (typeof window.syncUpcomingPrefsUI === 'function') window.syncUpcomingPrefsUI();
  } else if (tab === 'vaultHealth') {
    if (tabVaultHealth) tabVaultHealth.style.display = 'block';
    if (btnVaultHealth) btnVaultHealth.classList.add('active');
    await renderVaultHealthSettings();
  } else if (tab === 'api') {
    if (tabApi) tabApi.style.display = 'block';
    if (btnApi) btnApi.classList.add('active');
    if (typeof window.renderApiSettings === 'function') await window.renderApiSettings();
  }
};

window.filterSettingsCards = async function(rawQuery) {
  const q = (rawQuery || '').toLowerCase().trim();
  const clearBtn = document.getElementById('settingsSearchClearBtn');
  if (clearBtn) clearBtn.style.display = q ? 'inline-flex' : 'none';

  const tabStorage = document.getElementById('settingsTabStorage');
  const tabMetadata = document.getElementById('settingsTabMetadata');
  const tabAi = document.getElementById('settingsTabAi');
  const tabPrefs = document.getElementById('settingsTabPrefs');

  if (!q) {
    await window.switchSettingsTab(window.activeSettingsTabKey || 'storage');
    return;
  }

  // Ensure AI settings are rendered at least once so its cards are searchable
  const aiContent = document.getElementById('aiSettingsContent');
  if (aiContent && !aiContent.querySelector('.settings-card')) {
    await renderAiSettings();
  }

  // Show all panels that have matching cards
  [tabStorage, tabMetadata, tabAi, tabPrefs].forEach(panel => {
    if (!panel) return;
    let panelMatches = 0;
    panel.querySelectorAll('.settings-card').forEach(card => {
      const text = (card.textContent + ' ' + (card.getAttribute('data-settings-keywords') || '')).toLowerCase();
      const matched = text.includes(q);
      card.style.display = matched ? '' : 'none';
      if (matched) panelMatches++;
    });
    panel.style.display = panelMatches > 0 ? 'block' : 'none';
  });

  const titleEl = document.getElementById('settingsActiveTabTitle');
  const badgeEl = document.getElementById('settingsActiveTabBadge');
  const descEl = document.getElementById('settingsActiveTabDesc');
  if (titleEl) titleEl.textContent = `Search Results: "${rawQuery.trim()}"`;
  if (badgeEl) badgeEl.textContent = 'FILTER';
  if (descEl) descEl.textContent = 'Showing matching configuration controls across all studio categories.';
};

window.clearSettingsSearch = function(restoreTab = true) {
  const searchInput = document.getElementById('settingsQuickSearchInput');
  const clearBtn = document.getElementById('settingsSearchClearBtn');
  if (searchInput) searchInput.value = '';
  if (clearBtn) clearBtn.style.display = 'none';
  document.querySelectorAll('#settingsDialogBody .settings-card').forEach(c => {
    c.style.display = '';
  });
  if (restoreTab) {
    window.switchSettingsTab(window.activeSettingsTabKey || 'storage');
  }
};

window.triggerFullStudioMetadataSync = async function() {
  showToast('Running full studio metadata pipeline (Dates → Covers → Performers → Synopses)...');
  await window.triggerMetadataSync(false);
  await window.triggerOfficialCoverSync(false);
  await window.triggerPerformerBioSync(false);
  await window.triggerEditorialSynopsesSync(false);
  showToast('✓ All 4 studio metadata pipelines synchronized!');
};

window.setScrubberMode = function(mode) {
  state.scrubberMode = mode;
  localStorage.setItem('vault_scrubber_mode', mode);
  syncScrubberModeUI();
  const labelMap = {
    both: 'Both Photos & Videos',
    videos: 'Video Releases Only',
    photos: 'Photo Sets Only',
    disabled: 'Scrubber Disabled'
  };
  showToast(`Card hover scrubber set to: ${labelMap[mode] || mode}! ✓`);
  const main = document.getElementById('appMain');
  if (main && typeof handleRoute === 'function') {
    handleRoute();
  }
};

window.syncScrubberModeUI = function() {
  const current = state.scrubberMode || 'both';
  const modes = ['both', 'videos', 'photos', 'disabled'];
  modes.forEach(m => {
    const capitalized = m.charAt(0).toUpperCase() + m.slice(1);
    const el = document.getElementById(`scrubberOpt${capitalized}`);
    if (el) {
      el.classList.toggle('active', current === m);
    }
  });
};

window.setScrubberSteps = function(steps) {
  const num = parseInt(steps, 10);
  const validSteps = [4, 5, 10, 20];
  const newSteps = validSteps.includes(num) ? num : 10;
  state.scrubberSteps = newSteps;
  localStorage.setItem('vault_scrubber_steps', String(newSteps));
  window.syncScrubberStepsUI();
  const stepPct = Math.round(100 / newSteps);
  showToast(`Card hover scrubber step set to: ${stepPct}% (${newSteps} columns/frames)! ✓`);
  const main = document.getElementById('appMain');
  if (main && typeof handleRoute === 'function') {
    handleRoute();
  }
};

window.syncScrubberStepsUI = function() {
  const current = parseInt(state.scrubberSteps, 10) || 10;
  [4, 5, 10, 20].forEach(s => {
    const card = document.getElementById(`scrubberStepOpt${s}`);
    if (card) {
      card.classList.toggle('active', current === s);
    }
  });
};

window.resetUiPreferencesToDefault = function() {
  setGalleryTheme('theme-nexora');
  setGalleryDateFormat('MMM D, YYYY');
  window.setScrubberMode('both');
  window.setScrubberSteps(10);
  if (typeof window.resetSilhouetteSettingsToDefault === 'function') window.resetSilhouetteSettingsToDefault(true);
  if (typeof window.resetMilestonesSettingsToDefault === 'function') window.resetMilestonesSettingsToDefault(true);
  if (typeof window.resetAgeGateSettingsToDefault === 'function') window.resetAgeGateSettingsToDefault();
  if (typeof window.toggleZeroCropOverhaul === 'function') window.toggleZeroCropOverhaul(true);
  if (typeof window.setHeroBannerStyle === 'function') window.setHeroBannerStyle('showcase');
  if (typeof window.setVipBackdropStyle === 'function') window.setVipBackdropStyle('mosaic');
  if (typeof window.toggleStaggerAnimations === 'function') window.toggleStaggerAnimations(true);
  if (typeof window.toggleUpcomingEnabled === 'function') window.toggleUpcomingEnabled(true);
  if (typeof window.syncBannerPrefsUI === 'function') window.syncBannerPrefsUI();
  if (typeof window.syncStaggerAnimUI === 'function') window.syncStaggerAnimUI();
  if (typeof window.syncScrubberModeUI === 'function') window.syncScrubberModeUI();
  if (typeof window.syncScrubberStepsUI === 'function') window.syncScrubberStepsUI();
  if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
  if (typeof window.syncUpcomingPrefsUI === 'function') window.syncUpcomingPrefsUI();
  showToast('Display & motion preferences restored to defaults! ✓');
};

window.renderMetadataSettings = async function() {
  const box = document.getElementById('metadataStatusBox');
  if (box) {
    box.innerHTML = '<div class="loader-container" style="padding:15px;"><div class="spinner"></div></div>';
  }

  try {
    const status = await API.getMetadataStatus();

    // 1. Populate the Visual Status Indicator Header Card (#metaSyncStatusHeaderCard)
    const lastSyncIso = status.lastSuccessfulSync || status.autoSync?.lastSync || status.cacheLastUpdated;
    const syncDate = lastSyncIso ? new Date(lastSyncIso) : null;
    const isValidSyncDate = syncDate && !isNaN(syncDate.getTime());

    const dotWrap = document.getElementById('metaSyncStatusDotWrap');
    const headlineEl = document.getElementById('metaSyncStatusHeadlineText');
    const timeValEl = document.getElementById('metaSyncLastTimeVal');
    const relativeEl = document.getElementById('metaSyncRelativeTimeText');
    const releasesCountEl = document.getElementById('metaSyncReleasesCount');
    const cadenceTextEl = document.getElementById('metaSyncCadenceText');

    if (dotWrap) {
      dotWrap.className = 'meta-sync-status-dot-wrap';
      if (status.autoSync?.isSyncing) {
        dotWrap.classList.add('syncing');
      } else if (!isValidSyncDate) {
        dotWrap.classList.add('never');
      } else if (Date.now() - syncDate.getTime() > 24 * 3600 * 1000) {
        dotWrap.classList.add('stale');
      }
    }

    if (headlineEl) {
      if (status.autoSync?.isSyncing) {
        headlineEl.textContent = '🔄 Synchronizing Official Catalog...';
      } else if (isValidSyncDate) {
        const isFresh = (Date.now() - syncDate.getTime()) <= 24 * 3600 * 1000;
        headlineEl.textContent = isFresh ? '✓ Official API Synchronized' : '⚠️ API Synchronization Pending';
      } else {
        headlineEl.textContent = '⚡ Official API Not Synchronized';
      }
    }

    if (timeValEl) {
      if (isValidSyncDate) {
        timeValEl.textContent = syncDate.toLocaleString([], {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });
      } else {
        timeValEl.textContent = 'Never Synchronized';
      }
    }

    if (relativeEl) {
      if (isValidSyncDate) {
        const diffMs = Math.max(0, Date.now() - syncDate.getTime());
        const diffSecs = Math.floor(diffMs / 1000);
        let relStr = '· Just now';
        if (diffSecs >= 60) {
          const diffMins = Math.floor(diffSecs / 60);
          if (diffMins < 60) {
            relStr = `· ${diffMins} min${diffMins === 1 ? '' : 's'} ago`;
          } else {
            const diffHours = Math.floor(diffMins / 60);
            if (diffHours < 24) {
              relStr = `· ${diffHours} hr${diffHours === 1 ? '' : 's'} ago`;
            } else {
              const diffDays = Math.floor(diffHours / 24);
              relStr = diffDays === 1 ? '· Yesterday' : `· ${diffDays} days ago`;
            }
          }
        }
        relativeEl.textContent = relStr;
      } else {
        relativeEl.textContent = '· Click Sync Now to fetch';
      }
    }

    if (releasesCountEl) {
      const count = status.catalogTotalReleases || 2083;
      releasesCountEl.textContent = `${count.toLocaleString()} official releases cataloged`;
    }

    if (cadenceTextEl) {
      const intervalHours = status.autoSync?.intervalHours || 6;
      cadenceTextEl.textContent = intervalHours > 0 ? `Auto-sync: Every ${intervalHours}h` : 'Manual sync only';
    }

    // 2. Populate Telemetry Overview Grid in #metadataStatusBox
    if (box) {
      box.innerHTML = `
      <div class="settings-stat-grid">
        <div class="settings-stat-tile">
          <div class="settings-stat-lbl">InTheCrack Official Catalog</div>
          <div class="settings-stat-val cyan">${status.catalogTotalReleases ? status.catalogTotalReleases.toLocaleString() : '2,083'} <span class="settings-stat-unit">Releases</span></div>
          <div class="settings-stat-sub">Live collection database coverage</div>
        </div>
        <div class="settings-stat-tile">
          <div class="settings-stat-lbl">Local Vault Library</div>
          <div class="settings-stat-val">${status.vaultTotalSets || 0} <span class="settings-stat-unit">Sets</span></div>
          <div class="settings-stat-sub">Indexed in local SQLite archive</div>
        </div>
        <div class="settings-stat-tile">
          <div class="settings-stat-lbl">Historical Release Dates</div>
          <div class="settings-stat-val green">${status.vaultSetsWithHistoricalDates || 0} <span class="settings-stat-unit">Sets</span></div>
          <div class="settings-stat-sub">Exact career dates (2007–2026)</div>
        </div>
        <div class="settings-stat-tile">
          <div class="settings-stat-lbl">Filming Locations</div>
          <div class="settings-stat-val gold">${status.vaultSetsWithLocation || 0} <span class="settings-stat-unit">Sets</span></div>
          <div class="settings-stat-sub">Production shoot locations identified</div>
        </div>
      </div>
      <div class="settings-stat-meta-bar">
        <span>Catalog Cache Status: <strong>${status.hasCache ? '✓ Active & Valid' : 'Not cached'}</strong></span>
        <span>Last API Sync: <strong>${isValidSyncDate ? syncDate.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Pending'}</strong></span>
      </div>
      ${status.studios && status.studios.length > 0 ? `
        <div class="settings-studios-strip">
          <span class="settings-studios-lbl">Vault Studios:</span>
          ${status.studios.map(s => `
            <span class="settings-studio-chip">
              🏢 <strong>${escapeHtml(s.studio)}</strong> <span class="settings-studio-count">${s.count}</span>
            </span>
          `).join('')}
        </div>
      ` : ''}
    `;
    }

    // Update StashDB status badge
    const stashBadge = document.getElementById('stashDbStatusBadge');
    if (stashBadge) {
      if (status.stashdb?.hasApiKey) {
        stashBadge.innerHTML = '✓ API Key Saved';
        stashBadge.style.color = '#34d399';
        stashBadge.style.borderColor = 'rgba(52, 211, 153, 0.4)';
        stashBadge.style.background = 'rgba(52, 211, 153, 0.1)';
      } else {
        stashBadge.innerHTML = '🔑 API Key Not Set (Optional)';
        stashBadge.style.color = '#fbbf24';
        stashBadge.style.borderColor = 'rgba(251, 191, 36, 0.3)';
        stashBadge.style.background = 'rgba(251, 191, 36, 0.08)';
      }
    }

    // Sync asset scraping toggles and auto-sync scheduler from backend config
    try {
      const config = await API.getConfig();
      const csCheckbox = document.getElementById('scrapeContactSheetsCheckbox');
      const ssCheckbox = document.getElementById('scrapeSampleStillsCheckbox');
      if (csCheckbox) csCheckbox.checked = config.metadata?.scrapeContactSheets !== false;
      if (ssCheckbox) ssCheckbox.checked = config.metadata?.scrapeSampleStills !== false;
      if (typeof window.syncAutoSyncPrefsUI === 'function') {
        window.syncAutoSyncPrefsUI(config.metadata, status.autoSync);
      }
    } catch (_) {}
  } catch (err) {
    box.innerHTML = `<div style="color:var(--accent-ruby); font-size:13px;">Error loading metadata status: ${err.message}</div>`;
  }
};

window.syncAutoSyncPrefsUI = function(metadataConfig = {}, autoSyncStatus = {}) {
  const intervalSel = document.getElementById('autoSyncIntervalSelect');
  const startupChk = document.getElementById('autoSyncOnStartupCheckbox');
  const datesChk = document.getElementById('autoSyncDatesCheckbox');
  const pill = document.getElementById('autoSyncStatusPill');

  const intervalHours = metadataConfig.autoSyncIntervalHours !== undefined
    ? metadataConfig.autoSyncIntervalHours
    : (autoSyncStatus.intervalHours !== undefined ? autoSyncStatus.intervalHours : 6);

  if (intervalSel) intervalSel.value = String(intervalHours);
  if (startupChk) startupChk.checked = metadataConfig.autoSyncOnStartup !== false;
  if (datesChk) datesChk.checked = metadataConfig.autoSyncDatesAndLocations !== false;

  if (pill) {
    if (autoSyncStatus.isSyncing) {
      pill.className = 'age-gate-status-pill';
      pill.style.background = 'rgba(56, 189, 248, 0.15)';
      pill.style.color = 'var(--accent-cyan)';
      pill.style.borderColor = 'rgba(56, 189, 248, 0.4)';
      pill.innerHTML = '🔄 Sync in progress...';
    } else if (Number(intervalHours) > 0) {
      pill.className = 'age-gate-status-pill verified';
      pill.style.background = 'rgba(52, 211, 153, 0.12)';
      pill.style.color = '#34d399';
      pill.style.borderColor = 'rgba(52, 211, 153, 0.4)';
      const nextStr = autoSyncStatus.nextSync
        ? ' • Next: ' + new Date(autoSyncStatus.nextSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';
      pill.innerHTML = `✓ Auto-Sync Active • Every ${intervalHours}h${nextStr}`;
    } else {
      pill.className = 'age-gate-status-pill';
      pill.style.background = 'rgba(251, 191, 36, 0.1)';
      pill.style.color = '#fbbf24';
      pill.style.borderColor = 'rgba(251, 191, 36, 0.3)';
      pill.innerHTML = '⏸ Periodic Auto-Sync Disabled (Manual Only)';
    }
  }
};

window.saveAutoSyncSettingsFromUI = async function() {
  const intervalSel = document.getElementById('autoSyncIntervalSelect');
  const startupChk = document.getElementById('autoSyncOnStartupCheckbox');
  const datesChk = document.getElementById('autoSyncDatesCheckbox');

  const intervalVal = intervalSel ? parseFloat(intervalSel.value) : 6;
  const startupVal = startupChk ? startupChk.checked : true;
  const datesVal = datesChk ? datesChk.checked : true;

  try {
    const res = await API.updateMetadataConfig({
      autoSyncIntervalHours: intervalVal,
      autoSyncOnStartup: startupVal,
      autoSyncDatesAndLocations: datesVal
    });
    showToast('Auto-sync schedule preferences saved! ✓');
    const status = await API.getMetadataStatus();
    window.syncAutoSyncPrefsUI(res.metadata || res.config?.metadata || {}, status.autoSync || {});
  } catch (err) {
    showToast('Failed to save auto-sync settings: ' + err.message);
  }
};

window.triggerManualAutoSyncNow = async function() {
  const btn = document.getElementById('btnAutoSyncNow');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span>⏳ Syncing...</span>';
  }
  showToast('Connecting to InTheCrack API for live catalog sync...');

  try {
    const result = await API.runAutoSyncNow();
    if (result.success) {
      showToast(`✓ Live Auto-Sync Complete! (${result.catalogCount?.toLocaleString() || '2,084'} releases checked, ${result.datesUpdated || 0} dates updated)`);
    } else {
      showToast('Auto-sync notice: ' + (result.error || 'Already in progress'));
    }
    await window.loadMetadataStatus();
  } catch (err) {
    showToast('Auto-sync failed: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span>⚡ Sync Now</span>';
    }
  }
};

window.saveMetadataSettings = async function() {
  const csCheckbox = document.getElementById('scrapeContactSheetsCheckbox');
  const ssCheckbox = document.getElementById('scrapeSampleStillsCheckbox');
  const updates = {
    scrapeContactSheets: csCheckbox ? csCheckbox.checked : true,
    scrapeSampleStills: ssCheckbox ? ssCheckbox.checked : true
  };
  try {
    await API.updateMetadataConfig(updates);
    showToast('Metadata scraping preferences saved! ✓');
  } catch (err) {
    showToast('Failed to save metadata preferences: ' + err.message);
  }
};

window.saveAndTestStashDb = async function() {
  const input = document.getElementById('stashDbApiKeyInput');
  const badge = document.getElementById('stashDbStatusBadge');
  const apiKey = (input?.value || '').trim();

  if (!apiKey) {
    showToast('Please paste a valid StashDB API Key');
    return;
  }

  showToast('Connecting to StashDB.org...');
  if (badge) {
    badge.innerHTML = '⏳ Testing...';
    badge.style.color = '#38bdf8';
  }

  try {
    const res = await API.saveStashDbConfig(apiKey);
    if (res.testResult?.success) {
      showToast(`✓ StashDB Verified & Connected! (${res.testResult.totalScenes?.toLocaleString() || '1M+'} scenes available)`);
      if (badge) {
        badge.innerHTML = '✓ Connected to StashDB';
        badge.style.color = '#34d399';
        badge.style.borderColor = 'rgba(52, 211, 153, 0.4)';
        badge.style.background = 'rgba(52, 211, 153, 0.1)';
      }
    } else {
      showToast('StashDB test: ' + (res.testResult?.error || 'Could not verify key'));
      if (badge) {
        badge.innerHTML = '⚠ Key Saved (Test Failed)';
        badge.style.color = '#f87171';
      }
    }
  } catch (err) {
    showToast('Failed to save StashDB config: ' + err.message);
  }
};

window.triggerMetadataSync = async function(forceRefresh = false) {
  const btnSync = document.getElementById('btnSyncDates');
  const btnRefresh = document.getElementById('btnRefreshCatalog');
  const syncMetaJson = document.getElementById('syncMetaJsonCheckbox')?.checked ?? true;
  const resultsContainer = document.getElementById('metadataSyncResults');
  const summaryBox = document.getElementById('metadataSyncSummaryContent');

  if (btnSync) btnSync.disabled = true;
  if (btnRefresh) btnRefresh.disabled = true;

  if (forceRefresh) {
    showToast('Refreshing InTheCrack catalog from api.inthecrack.com...');
  } else {
    showToast('Synchronizing vault release dates & locations...');
  }

  try {
    const res = await API.syncReleaseDates({
      forceRefresh,
      syncMetadataFiles: syncMetaJson
    });

    showToast(`✓ Sync Complete: ${res.updatedCount} sets updated, ${res.alreadyCurrentCount} already accurate.`);

    await renderMetadataSettings();

    if (resultsContainer && summaryBox) {
      resultsContainer.style.display = 'block';
      summaryBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <strong style="color:var(--accent-cyan); font-size:14px;">✓ Catalog Synchronization Finished</strong>
          <span style="color:var(--text-dim); font-size:11px;">Matched against ${res.totalCatalogEntries} official releases</span>
        </div>
        <div style="display:flex; gap:16px; margin-bottom:14px; font-size:12px; flex-wrap:wrap;">
          <div>Updated: <strong style="color:var(--accent-green);">${res.updatedCount}</strong></div>
          <div>Already Current: <strong style="color:var(--text-main);">${res.alreadyCurrentCount}</strong></div>
          <div>Unmatched: <strong style="color:${res.unmatchedCount > 0 ? 'var(--accent-ruby)' : 'var(--text-muted)'};">${res.unmatchedCount}</strong></div>
        </div>
        ${res.updated && res.updated.length > 0 ? `
          <div style="max-height:160px; overflow-y:auto; border:1px solid rgba(255,255,255,0.06); border-radius:4px; padding:6px 10px; background:rgba(0,0,0,0.2); font-family:var(--font-mono); font-size:11px;">
            ${res.updated.map(u => `
              <div style="padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.04); display:flex; justify-content:space-between;">
                <span><strong>#${u.setNumber}</strong> ${u.title}</span>
                <span><span style="color:var(--text-dim); text-decoration:line-through;">${u.oldDate || 'none'}</span> → <strong style="color:var(--accent-cyan);">${u.newDate}</strong> ${u.shootLocation ? `(${u.shootLocation})` : ''}</span>
              </div>
            `).join('')}
          </div>
        ` : '<div style="color:var(--text-dim); font-size:12px;">All vault releases are already 100% matched with official dates!</div>'}
      `;
    }

    if (typeof handleRoute === 'function') {
      handleRoute();
    }
  } catch (err) {
    showToast('Failed to sync release dates: ' + err.message);
  } finally {
    if (btnSync) btnSync.disabled = false;
    if (btnRefresh) btnRefresh.disabled = false;
  }
};

window.triggerOfficialCoverSync = async function(forceRefresh = false) {
  const btnSync = document.getElementById('btnSyncCovers');
  const btnRefresh = document.getElementById('btnRefreshCovers');
  const syncMetaJson = document.getElementById('syncCoverMetaJsonCheckbox')?.checked ?? true;
  const resultsContainer = document.getElementById('metadataSyncResults');
  const summaryBox = document.getElementById('metadataSyncSummaryContent');

  if (btnSync) btnSync.disabled = true;
  if (btnRefresh) btnRefresh.disabled = true;

  if (forceRefresh) {
    showToast('Re-downloading official InTheCrack studio covers...');
  } else {
    showToast('Applying official studio covers to vault sets...');
  }

  try {
    const res = await API.syncOfficialCovers({
      forceRefresh,
      syncMetadataFiles: syncMetaJson
    });

    showToast(`✓ Cover Sync Complete: ${res.updatedCount} covers applied, ${res.alreadyCurrentCount} already official.`);

    if (resultsContainer && summaryBox) {
      resultsContainer.style.display = 'block';
      summaryBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <strong style="color:var(--accent-gold); font-size:14px;">✓ Official Studio Cover Art Synchronized</strong>
          <span style="color:var(--text-dim); font-size:11px;">Scanned ${res.total} vault sets</span>
        </div>
        <div style="display:flex; gap:16px; margin-bottom:14px; font-size:12px; flex-wrap:wrap;">
          <div>Updated / Applied: <strong style="color:var(--accent-green);">${res.updatedCount}</strong></div>
          <div>Already Official: <strong style="color:var(--text-main);">${res.alreadyCurrentCount}</strong></div>
          <div>Not Found / Failed: <strong style="color:${res.failedCount > 0 ? 'var(--accent-ruby)' : 'var(--text-muted)'};">${res.failedCount}</strong></div>
        </div>
        ${res.updated && res.updated.length > 0 ? `
          <div style="max-height:160px; overflow-y:auto; border:1px solid rgba(255,255,255,0.06); border-radius:4px; padding:6px 10px; background:rgba(0,0,0,0.2); font-family:var(--font-mono); font-size:11px;">
            ${res.updated.map(u => `
              <div style="padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.04); display:flex; justify-content:space-between;">
                <span><strong>#${u.setNumber}</strong> ${u.title}</span>
                <span><span style="color:var(--text-dim); text-decoration:line-through; font-size:10px;">${(u.oldCover || '').slice(-20)}</span> → <strong style="color:var(--accent-gold);">Official Studio Poster</strong></span>
              </div>
            `).join('')}
          </div>
        ` : '<div style="color:var(--text-dim); font-size:12px;">All vault sets are already using authentic studio poster covers!</div>'}
      `;
    }

    if (typeof handleRoute === 'function') {
      handleRoute();
    }
  } catch (err) {
    showToast('Failed to sync official covers: ' + err.message);
  } finally {
    if (btnSync) btnSync.disabled = false;
    if (btnRefresh) btnRefresh.disabled = false;
  }
};

window.triggerSyncSingleSetCover = async function(setId, slug) {
  showToast('Fetching official InTheCrack studio poster...');
  try {
    const res = await API.syncSetCover(setId, { forceRefresh: true });
    if (res.updatedCount > 0 || res.alreadyCurrentCount > 0) {
      showToast('✓ Official studio cover successfully applied!');
      const main = document.getElementById('appMain');
      if (main && slug) {
        renderSetDetail(main, slug);
      }
    } else {
      showToast('No official studio cover available for this release');
    }
  } catch (err) {
    showToast('Failed to apply official cover: ' + err.message);
  }
};

window.triggerSyncSingleModelItc = async function(modelId, slug) {
  showToast('Fetching official InTheCrack physical specs & biometrics...');
  try {
    const res = await API.syncModelItc(modelId);
    if (res.success && res.model) {
      showToast(`✓ Studio stats synced! (Height: ${res.model.height ? res.model.height + 'cm' : 'N/A'}, Weight: ${res.model.weight ? res.model.weight + 'kg' : 'N/A'})`);
      const main = document.getElementById('appMain');
      if (main && slug) {
        await renderModelDetail(main, slug);
      }
    } else {
      showToast('Performer not matched in official studio roster');
    }
  } catch (err) {
    showToast('Failed to sync model stats: ' + err.message);
  }
};

window.triggerSyncSingleSetScenes = async function(setId, slug) {
  showToast('Fetching authentic editorial synopsis and scene breakdown...');
  try {
    const res = await API.syncSetScenes(setId);
    if (res.success && res.set) {
      showToast(`✓ Official synopsis and ${res.set.scenes?.length || 0} scenes synced!`);
      const main = document.getElementById('appMain');
      if (main && slug) {
        await renderSetDetail(main, slug);
      }
    } else {
      showToast('No official scenes or synopsis found for this release');
    }
  } catch (err) {
    showToast('Failed to sync set scenes: ' + err.message);
  }
};

window.triggerPerformerBioSync = async function(forceRefresh = false) {
  const btnSync = document.getElementById('btnSyncPerformers');
  const btnRefresh = document.getElementById('btnRefreshPerformers');
  const resultsContainer = document.getElementById('metadataSyncResults');
  const summaryBox = document.getElementById('metadataSyncSummaryContent');

  if (btnSync) btnSync.disabled = true;
  if (btnRefresh) btnRefresh.disabled = true;

  showToast(forceRefresh ? 'Re-fetching official studio model roster...' : 'Matching performers against official studio bios & biometrics...');

  try {
    const res = await API.syncPerformerBios({ forceRefresh });
    showToast(`✓ Performer Sync Complete: ${res.updatedCount} models updated with physical specs.`);

    if (resultsContainer && summaryBox) {
      resultsContainer.style.display = 'block';
      summaryBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <strong style="color:var(--accent-ruby); font-size:14px;">✓ Performer Physical Specs & Biometrics Synchronized</strong>
          <span style="color:var(--text-dim); font-size:11px;">Roster: ${res.totalRoster} official studio performers</span>
        </div>
        <div style="display:flex; gap:16px; margin-bottom:14px; font-size:12px; flex-wrap:wrap;">
          <div>Vault Performers: <strong>${res.vaultCount}</strong></div>
          <div>Updated with Specs: <strong style="color:var(--accent-green);">${res.updatedCount}</strong></div>
          <div>Already Up-to-Date: <strong style="color:var(--text-main);">${res.alreadyCurrentCount}</strong></div>
          <div>Unmatched: <strong style="color:var(--text-muted);">${res.unmatchedCount}</strong></div>
        </div>
        ${res.updated && res.updated.length > 0 ? `
          <div style="max-height:160px; overflow-y:auto; border:1px solid rgba(255,255,255,0.06); border-radius:4px; padding:6px 10px; background:rgba(0,0,0,0.2); font-family:var(--font-mono); font-size:11px;">
            ${res.updated.map(u => `
              <div style="padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.04); display:flex; justify-content:space-between;">
                <span><strong>${u.name}</strong></span>
                <span style="color:var(--accent-ruby); font-weight:600;">${u.height ? u.height + 'cm' : ''} ${u.weight ? u.weight + 'kg' : ''} ${u.ethnicity ? '• ' + u.ethnicity : ''} ${u.itcRating ? '• ★' + u.itcRating : ''}</span>
              </div>
            `).join('')}
          </div>
        ` : '<div style="color:var(--text-dim); font-size:12px;">All vault performers are already up to date with official specs!</div>'}
      `;
    }

    if (typeof handleRoute === 'function') {
      handleRoute();
    }
  } catch (err) {
    showToast('Failed to sync performer specs: ' + err.message);
  } finally {
    if (btnSync) btnSync.disabled = false;
    if (btnRefresh) btnRefresh.disabled = false;
  }
};

window.triggerEditorialSynopsesSync = async function(forceRefresh = false) {
  const btnSync = document.getElementById('btnSyncSynopses');
  const btnRefresh = document.getElementById('btnRefreshSynopses');
  const syncMeta = document.getElementById('syncSynopsesMetaJsonCheckbox')?.checked ?? true;
  const resultsContainer = document.getElementById('metadataSyncResults');
  const summaryBox = document.getElementById('metadataSyncSummaryContent');

  if (btnSync) btnSync.disabled = true;
  if (btnRefresh) btnRefresh.disabled = true;

  showToast(forceRefresh ? 'Re-fetching official studio synopses & scene breakdowns...' : 'Syncing authentic editorial synopses & multi-scene breakdowns...');

  try {
    const res = await API.syncEditorialSynopses({ forceRefresh, syncMetadataFiles: syncMeta });
    showToast(`✓ Synopses Complete: ${res.updatedCount} sets updated with multi-scene breakdown.`);

    if (resultsContainer && summaryBox) {
      resultsContainer.style.display = 'block';
      summaryBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <strong style="color:#c084fc; font-size:14px;">✓ Authentic Editorial Synopses & Multi-Scene Chapters Synchronized</strong>
          <span style="color:var(--text-dim); font-size:11px;">Vault Releases Scanned: ${res.totalSets}</span>
        </div>
        <div style="display:flex; gap:16px; margin-bottom:14px; font-size:12px; flex-wrap:wrap;">
          <div>Updated: <strong style="color:var(--accent-green);">${res.updatedCount}</strong></div>
          <div>Already Detailed: <strong style="color:var(--text-main);">${res.alreadyCurrentCount}</strong></div>
          <div>Unmatched: <strong style="color:var(--text-muted);">${res.unmatchedCount}</strong></div>
        </div>
        ${res.updated && res.updated.length > 0 ? `
          <div style="max-height:160px; overflow-y:auto; border:1px solid rgba(255,255,255,0.06); border-radius:4px; padding:6px 10px; background:rgba(0,0,0,0.2); font-family:var(--font-mono); font-size:11px;">
            ${res.updated.map(u => `
              <div style="padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.04); display:flex; justify-content:space-between;">
                <span><strong>#${u.setNumber}</strong> ${u.title}</span>
                <span style="color:#c084fc; font-weight:600;">✓ ${u.scenesCount} scenes • synopsis applied</span>
              </div>
            `).join('')}
          </div>
        ` : '<div style="color:var(--text-dim); font-size:12px;">All vault sets already have authentic multi-scene chapters!</div>'}
      `;
    }

    if (typeof handleRoute === 'function') {
      handleRoute();
    }
  } catch (err) {
    showToast('Failed to sync editorial synopses: ' + err.message);
  } finally {
    if (btnSync) btnSync.disabled = false;
    if (btnRefresh) btnRefresh.disabled = false;
  }
};

window.setGalleryDateFormat = function(newFormat) {
  state.dateFormat = newFormat;
  localStorage.setItem('vault_date_format', newFormat);
  showToast(`Date format set to ${newFormat}! ✓`);
  updateDateFormatPreview();

  // Re-render current page dynamically
  const main = document.getElementById('appMain');
  if (main) {
    const hash = window.location.hash || '#/';
    window.location.hash = '';
    window.location.hash = hash;
  }
};

function updateDateFormatPreview() {
  const sel = document.getElementById('dateFormatSelect');
  if (sel) sel.value = state.dateFormat;
  const prevRel = document.getElementById('previewReleaseDate');
  const prevBirth = document.getElementById('previewBirthdate');
  if (prevRel) prevRel.textContent = formatDate('2026-02-03');
  if (prevBirth) prevBirth.textContent = formatDate('1997-08-30');
  updateThemePickerState();
}

window.setClipLabelFormat = function(newFormat) {
  state.clipLabelFormat = newFormat;
  localStorage.setItem('vault_clip_label_format', newFormat);
  updateClipFormatPreview();
  const labelMap = {
    'scene_clip': 'Scene 1 Clip 1 (Hierarchical Scene & Clip)',
    'scene_part': 'Scene 1 • Part 1 (Hierarchical Scene & Part)',
    'clip_num': 'Clip 1, Clip 2 (Clean Clip Only)',
    'clip_pad': 'Clip #01, Clip #02 (Padded Clip Only)',
    'part_num': 'Part 1, Part 2 (Progressive Part Only)',
    'part_pad': 'Part #01, Part #02 (Padded Part Only)',
    'chapter_num': 'Chapter 1, Chapter 2 (Cinema Chapter Style)',
    'decimal': 'Scene 1.1, Scene 1.2 (Decimal Sub-Index)'
  };
  showToast(`✓ Video Clip format set to: ${labelMap[newFormat] || newFormat}`);

  // Dynamically re-render set detail or player if currently viewed
  if (window.location.hash.startsWith('#/sets/')) {
    const slug = window.location.hash.replace('#/sets/', '').split('?')[0];
    const setContent = document.getElementById('setContent');
    if (setContent && slug) {
      renderSetDetail(setContent, slug);
    }
  }
};

function updateClipFormatPreview() {
  const fmt = state.clipLabelFormat || localStorage.getItem('vault_clip_label_format') || 'scene_clip';
  const sel = document.getElementById('clipLabelFormatSelect');
  if (sel) sel.value = fmt;
  const b1 = document.getElementById('previewClipBadge1');
  const b2 = document.getElementById('previewClipBadge2');
  const b3 = document.getElementById('previewClipBadge3');
  if (b1) b1.textContent = formatClipLabel(1, 1, 3, fmt);
  if (b2) b2.textContent = formatClipLabel(1, 2, 3, fmt);
  if (b3) b3.textContent = formatClipLabel(1, 3, 3, fmt);
}
window.updateClipFormatPreview = updateClipFormatPreview;

// Multi-Theme Controller
const THEMES = [
  { key: 'theme-nexora', name: 'Nexora Dark', icon: '🔮', desc: 'Midnight indigo & neon violet' },
  { key: 'theme-gold', name: 'Gold Luxury', icon: '👑', desc: 'Obsidian & champagne gold' },
  { key: 'theme-light', name: 'Minimal Studio Light', icon: '☀️', desc: 'Porcelain white & amber' },
  { key: 'theme-ruby', name: 'Ruby Velvet', icon: '🍷', desc: 'Burgundy & velvet rose' },
  { key: 'theme-cyber', name: 'Cyber Obsidian', icon: '⚡', desc: 'Pitch black & laser cyan' },
  { key: 'theme-emerald', name: 'Emerald Matrix', icon: '💎', desc: 'Variation 2 · Imperial jade & obsidian' },
  { key: 'theme-sapphire', name: 'Sapphire Abyss', icon: '🌊', desc: 'Variation 3 · Oceanic midnight & cobalt' }
];

function initTheme() {
  if (!localStorage.getItem('vault_nexora_default_v1')) {
    localStorage.setItem('vault_theme', 'theme-nexora');
    localStorage.setItem('vault_nexora_default_v1', '1');
  }
  const currentTheme = localStorage.getItem('vault_theme') || 'theme-nexora';
  state.theme = currentTheme;
  applyThemeToBody(currentTheme);
}

function applyThemeToBody(themeKey) {
  document.body.classList.remove(
    'theme-nexora',
    'theme-gold',
    'theme-light',
    'theme-ruby',
    'theme-cyber',
    'theme-emerald',
    'theme-sapphire',
    'dark-theme'
  );
  document.body.classList.add(themeKey);
  if (themeKey !== 'theme-light') {
    document.body.classList.add('dark-theme');
  }

  // Update header button icon & label
  const themeObj = THEMES.find(t => t.key === themeKey) || THEMES[0];
  const iconSpan = document.getElementById('themeToggleIcon');
  const textSpan = document.getElementById('themeToggleText');
  const sidebarThemeLbl = document.getElementById('settingsSidebarThemeLabel');
  if (iconSpan) iconSpan.textContent = themeObj.icon;
  if (textSpan) textSpan.textContent = themeObj.name.split(' ')[0];
  if (sidebarThemeLbl) sidebarThemeLbl.textContent = `${themeObj.icon} ${themeObj.name}`;

  updateThemePickerState();
}

window.setGalleryTheme = function(themeKey) {
  state.theme = themeKey;
  localStorage.setItem('vault_theme', themeKey);
  applyThemeToBody(themeKey);
  const themeObj = THEMES.find(t => t.key === themeKey) || THEMES[0];
  showToast(`Theme switched to ${themeObj.name}! ✓`);
};

window.cycleGalleryTheme = function() {
  const currentIdx = THEMES.findIndex(t => t.key === state.theme);
  const nextIdx = (currentIdx + 1) % THEMES.length;
  const nextTheme = THEMES[nextIdx].key;
  setGalleryTheme(nextTheme);
};

function updateThemePickerState() {
  const currentTheme = state.theme || 'theme-nexora';
  const cards = document.querySelectorAll('.theme-card-option');
  cards.forEach(card => card.classList.remove('active'));

  const optNexora = document.getElementById('themeOptNexora');
  const optGold = document.getElementById('themeOptGold');
  const optLight = document.getElementById('themeOptLight');
  const optRuby = document.getElementById('themeOptRuby');
  const optCyber = document.getElementById('themeOptCyber');
  const optEmerald = document.getElementById('themeOptEmerald');
  const optSapphire = document.getElementById('themeOptSapphire');

  if (currentTheme === 'theme-nexora' && optNexora) optNexora.classList.add('active');
  else if (currentTheme === 'theme-light' && optLight) optLight.classList.add('active');
  else if (currentTheme === 'theme-ruby' && optRuby) optRuby.classList.add('active');
  else if (currentTheme === 'theme-cyber' && optCyber) optCyber.classList.add('active');
  else if (currentTheme === 'theme-emerald' && optEmerald) optEmerald.classList.add('active');
  else if (currentTheme === 'theme-sapphire' && optSapphire) optSapphire.classList.add('active');
  else if (optGold) optGold.classList.add('active');
}

// Initial theme & motion application
try {
  initTheme();
  if (typeof window.syncStaggerAnimUI === 'function') window.syncStaggerAnimUI();
} catch (e) {}

const OLLAMA_TIER1_FAST_MODELS = [
  { id: 'llama3.2:3b', label: 'Tier 1: Llama 3.2 (3B • Ultra-Fast Real-Time Summaries & Chapter Chips — Recommended)' },
  { id: 'llama3.2:1b', label: 'Tier 1: Llama 3.2 (1B • Ultra-Light Edge Inference & Instant Search Expansion)' },
  { id: 'phi3.5:3.8b', label: 'Tier 1: Phi 3.5 (3.8B • Compact JSON Metadata & High-Reasoning Edge Inference)' },
  { id: 'qwen2.5:3b', label: 'Tier 1: Qwen 2.5 (3B • High-Density Edge Multilingual Model)' },
  { id: 'qwen2.5:1.5b', label: 'Tier 1: Qwen 2.5 (1.5B • Ultra-Compact Alias & Title Translation)' }
];

const OLLAMA_TIER2_EDITORIAL_MODELS = [
  { id: 'llama3.1:8b-instruct', label: 'Tier 2: Llama 3.1 Instruct (8B • Flagship Performer Retrospectives & Bios)' },
  { id: 'qwen3.5:9b', label: 'Tier 2: Qwen 3.5 (9B • Native Multimodal & Multilingual Reasoning Workhorse)' },
  { id: 'mistral:7b-instruct', label: 'Tier 2: Mistral Instruct (7B • Sensual & Articulate Scene Progression)' },
  { id: 'mistral-nemo:12b', label: 'Tier 2: Mistral NeMo (12B • Rich Nuanced Tone & Explicit-Aware Chapter Breakdowns)' },
  { id: 'qwen2.5:7b-instruct', label: 'Tier 2: Qwen 2.5 Instruct (7B • Foreign Performer Aliases, Trivia & Fan Notes)' },
  { id: 'qwen2.5:14b-instruct', label: 'Tier 2: Qwen 2.5 Instruct (14B • In-Depth Multilingual Studio Writing)' },
  { id: 'phi4:14b', label: 'Tier 2: Phi 4 (14B • Flagship Reasoning & Elevated Editorial Prose)' },
  { id: 'deepseek-r1:8b', label: 'Tier 2: DeepSeek R1 (8B • Reasoning & Chemistry Graphs)' },
  { id: 'deepseek-r1:14b', label: 'Tier 2: DeepSeek R1 (14B • Extended Chain-of-Thought Multi-Vault Analysis)' }
];

const OLLAMA_TIER3_VISION_MODELS = [
  { id: 'llama3.2-vision:11b', label: 'Tier 3: Llama 3.2 Vision (11B • Direct Cover & Contact Sheet Analysis)' },
  { id: 'qwen3-vl:8b', label: 'Tier 3: Qwen 3-VL (8B • High-Precision Contact Sheet Inspection & Spatial Reasoning)' },
  { id: 'qwen3-vl:4b', label: 'Tier 3: Qwen 3-VL (4B • Lightweight Edge Vision & Keyframe Detection)' },
  { id: 'minicpm-v:8b', label: 'Tier 3: MiniCPM-V (8B • Direct Contact Sheet Visual Comprehension)' },
  { id: 'llava:7b', label: 'Tier 3: LLaVA (7B • Keyframe, Attire, Camera Angle & Setting Analysis)' },
  { id: 'llava:13b', label: 'Tier 3: LLaVA (13B • High-Capacity Multimodal Cover & Keyframe Inspection)' }
];

const OLLAMA_TIER4_EMBEDDING_MODELS = [
  { id: 'nomic-embed-text', label: 'Tier 4: Nomic Embed Text (8192 Context • Natural Language Catalog Queries)' },
  { id: 'bge-m3', label: 'Tier 4: BGE-M3 (Dense Vector Indexing & Multi-Lingual Semantic Search)' },
  { id: 'all-minilm-l6-v2', label: 'Tier 4: All-MiniLM-L6-v2 (Ultra-Compact 384-D CPU Semantic Embeddings)' }
];

function isOllamaModelInstalled(modelId, installedModels = []) {
  if (!modelId || modelId === 'auto' || modelId === 'offline') return false;
  if (!Array.isArray(installedModels) || installedModels.length === 0) return false;
  if (installedModels.includes(modelId)) return true;
  const base = modelId.split(':')[0];
  return installedModels.some(m => m === base || m === `${base}:latest` || m === `${modelId}:latest` || m.startsWith(`${base}:`));
}

function buildOllamaModelOptionsHtml(selectedModel, ollamaData = {}) {
  const current = selectedModel || 'llama3.2-vision:11b';
  const installedList = Array.isArray(ollamaData.models) ? ollamaData.models : [];
  const detailsList = Array.isArray(ollamaData.modelDetails) ? ollamaData.modelDetails : [];

  const allCuratedIds = new Set([
    'auto',
    'offline',
    'llama3.2-vision',
    ...OLLAMA_TIER3_VISION_MODELS.map(m => m.id),
    ...OLLAMA_TIER2_EDITORIAL_MODELS.map(m => m.id),
    ...OLLAMA_TIER1_FAST_MODELS.map(m => m.id),
    ...OLLAMA_TIER4_EMBEDDING_MODELS.map(m => m.id),
    ...installedList
  ]);

  let html = `
    <optgroup label="Synthesizer Routing Mode">
      <option value="auto" ${current === 'auto' ? 'selected' : ''}>✨ Auto-Detect Best Local Model (Vision / Editorial LLM)</option>
      <option value="offline" ${current === 'offline' ? 'selected' : ''}>🏛️ Deterministic Studio Editorial Synthesizer (Offline Mode)</option>
    </optgroup>
  `;

  if (installedList.length > 0) {
    html += `<optgroup label="Installed on Local Ollama Server (${installedList.length})">`;
    for (const modelName of installedList) {
      const detail = detailsList.find(d => d.name === modelName);
      const metaParts = [];
      if (detail?.parameterSize) metaParts.push(detail.parameterSize);
      if (detail?.quantizationLevel) metaParts.push(detail.quantizationLevel);
      const metaSuffix = metaParts.length > 0 ? ` (${metaParts.join(' • ')})` : '';
      const isSelected = current === modelName || (current === 'llama3.2-vision' && modelName.startsWith('llama3.2-vision'));
      html += `<option value="${escapeHtml(modelName)}" ${isSelected ? 'selected' : ''}>🟢 ${escapeHtml(modelName)}${escapeHtml(metaSuffix)} — Installed</option>`;
    }
    html += `</optgroup>`;
  }

  html += `<optgroup label="Tier 3: Vision-Language Multimodal Keyframe Analysis (8B–13B)">`;
  for (const m of OLLAMA_TIER3_VISION_MODELS) {
    if (installedList.includes(m.id)) continue;
    const installedTagMatch = isOllamaModelInstalled(m.id, installedList);
    const badge = installedTagMatch ? '🟢 ' : '👁️ ';
    html += `<option value="${escapeHtml(m.id)}" ${current === m.id ? 'selected' : ''}>${badge}${escapeHtml(m.label)}</option>`;
  }
  html += `</optgroup>`;

  html += `<optgroup label="Tier 2: In-Depth Editorial &amp; Performer Biographies (7B–14B)">`;
  for (const m of OLLAMA_TIER2_EDITORIAL_MODELS) {
    if (installedList.includes(m.id)) continue;
    const installedTagMatch = isOllamaModelInstalled(m.id, installedList);
    const badge = installedTagMatch ? '🟢 ' : '✍️ ';
    html += `<option value="${escapeHtml(m.id)}" ${current === m.id ? 'selected' : ''}>${badge}${escapeHtml(m.label)}</option>`;
  }
  html += `</optgroup>`;

  html += `<optgroup label="Tier 1: Ultra-Fast Lightweight Editorial &amp; Summary Chips (1B–3B)">`;
  for (const m of OLLAMA_TIER1_FAST_MODELS) {
    if (installedList.includes(m.id)) continue;
    const installedTagMatch = isOllamaModelInstalled(m.id, installedList);
    const badge = installedTagMatch ? '🟢 ' : '⚡ ';
    html += `<option value="${escapeHtml(m.id)}" ${current === m.id ? 'selected' : ''}>${badge}${escapeHtml(m.label)}</option>`;
  }
  html += `</optgroup>`;

  html += `<optgroup label="Tier 4: Vector Embeddings &amp; Semantic Catalog Search">`;
  for (const m of OLLAMA_TIER4_EMBEDDING_MODELS) {
    if (installedList.includes(m.id)) continue;
    const installedTagMatch = isOllamaModelInstalled(m.id, installedList);
    const badge = installedTagMatch ? '🟢 ' : '🔍 ';
    html += `<option value="${escapeHtml(m.id)}" ${current === m.id ? 'selected' : ''}>${badge}${escapeHtml(m.label)}</option>`;
  }
  html += `</optgroup>`;

  if (!allCuratedIds.has(current)) {
    html += `
      <optgroup label="Custom Configured Model">
        <option value="${escapeHtml(current)}" selected>⚙️ ${escapeHtml(current)} (Custom Model)</option>
      </optgroup>
    `;
  }

  return html;
}

function buildOllamaModelHintHtml(selectedModel, ollamaData = {}) {
  const model = selectedModel || 'llama3.2-vision';
  const installedList = Array.isArray(ollamaData.models) ? ollamaData.models : [];
  const isOnline = Boolean(ollamaData.online);

  if (model === 'offline') {
    return `<span style="color:var(--text-muted);">🏛️ Using built-in deterministic studio editorial synthesizer (zero VRAM required).</span>`;
  }
  if (model === 'auto') {
    if (isOnline && installedList.length > 0) {
      return `<span style="color:var(--accent-green);">✓ Auto-routing active (${installedList.length} local model${installedList.length === 1 ? '' : 's'} detected on Ollama).</span>`;
    }
    return `<span style="color:var(--text-muted);">✨ Will automatically use the highest-priority vision/editorial model when Ollama is online.</span>`;
  }

  const installed = isOllamaModelInstalled(model, installedList);
  if (isOnline && installed) {
    return `<span style="color:var(--accent-green);">🟢 <strong>${escapeHtml(model)}</strong> is installed and ready on your local Ollama server.</span>`;
  }

  return `
    <span style="color:var(--text-muted);">
      💡 Install locally via CLI: <code style="user-select:all; color:var(--accent-gold);">ollama pull ${escapeHtml(model)}</code>
    </span>
    <button type="button" class="btn-secondary" style="font-size:10px; padding:2px 7px; margin-left:6px;" onclick="copyOllamaPullCommand('${escapeHtml(model)}')">
      📋 Copy CLI
    </button>
  `;
}

window.copyOllamaPullCommand = function(modelName) {
  const cmd = `ollama pull ${modelName || 'llama3.2-vision'}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(cmd).then(() => {
      showToast(`Copied "${cmd}" to clipboard! ✓`);
    }).catch(() => {
      showToast(`Run in terminal: ${cmd}`);
    });
  } else {
    showToast(`Run in terminal: ${cmd}`);
  }
};

window.onOllamaModelSelectChange = function() {
  const sel = document.getElementById('aiOllamaModelSelect');
  const hintBox = document.getElementById('aiOllamaModelHint');
  if (!sel || !hintBox) return;
  const cachedOllama = window._lastOllamaHealth || { online: false, models: [], modelDetails: [] };
  hintBox.innerHTML = buildOllamaModelHintHtml(sel.value, cachedOllama);
};

window.refreshOllamaModelsDropdown = async function() {
  const btn = document.getElementById('btnRefreshOllamaModels');
  const urlInput = document.getElementById('aiOllamaUrlInput');
  const sel = document.getElementById('aiOllamaModelSelect');
  const hintBox = document.getElementById('aiOllamaModelHint');
  const telemetrySub = document.getElementById('ollamaTelemetrySub');
  const telemetryBadge = document.getElementById('ollamaTelemetryBadge');

  const targetUrl = (urlInput && urlInput.value.trim()) || 'http://localhost:11434';
  const currentSelected = (sel && sel.value) || 'llama3.2-vision';

  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Probing...';
  }

  try {
    const res = await API.getOllamaModels(targetUrl);
    const ollamaData = {
      online: Boolean(res.online),
      models: res.models || [],
      modelDetails: res.modelDetails || []
    };
    window._lastOllamaHealth = ollamaData;

    if (sel) {
      sel.innerHTML = buildOllamaModelOptionsHtml(currentSelected, ollamaData);
    }
    if (hintBox) {
      hintBox.innerHTML = buildOllamaModelHintHtml(sel ? sel.value : currentSelected, ollamaData);
    }
    if (telemetrySub) {
      telemetrySub.innerHTML = `Model: <code>${escapeHtml(sel ? sel.value : currentSelected)}</code> • ${
        ollamaData.online
          ? `Ollama Connected (${ollamaData.models.length} local LLM model${ollamaData.models.length === 1 ? '' : 's'})`
          : 'Ollama Offline (Using deterministic studio editorial synthesizer)'
      }`;
    }
    if (telemetryBadge) {
      telemetryBadge.className = `ai-status-badge ${ollamaData.online ? 'completed' : 'queued'}`;
      telemetryBadge.textContent = ollamaData.online ? '✓ Ollama Online' : 'Smart Fallback';
    }

    if (ollamaData.online) {
      showToast(`Connected to Ollama! Found ${ollamaData.models.length} installed model${ollamaData.models.length === 1 ? '' : 's'}. ✓`);
    } else {
      showToast('Ollama endpoint offline — showing curated model catalog & offline fallback.');
    }
  } catch (err) {
    showToast('Could not reach Ollama endpoint: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔄 Refresh Models';
    }
  }
};

window.renderAiSettings = async function() {
  const container = document.getElementById('aiSettingsContent');
  if (!container) return;
  container.innerHTML = '<div class="loader-container" style="padding:20px;"><div class="spinner"></div></div>';

  try {
    const [status, aiConfigRes] = await Promise.all([
      API.getTaggerStatus(),
      API.getAiConfig().catch(() => ({ hardware: {} }))
    ]);
    const cfg = aiConfigRes || status.config || {};
    const ollama = aiConfigRes.ollama || status.ollama || { online: false, models: [], modelDetails: [] };
    window._lastOllamaHealth = ollama;
    const selectedOllamaModel = cfg.ollamaModel || 'llama3.2-vision';
    const hardware = aiConfigRes.hardware || {
      isAccelerated: true,
      providerLabel: 'DirectML (DirectX 12 GPU Acceleration)',
      resolvedProviders: ['dml', 'cpu'],
      platform: 'win32',
      arch: 'x64'
    };

    container.innerHTML = `
      <div class="settings-tab-panel" style="display:flex; flex-direction:column; gap:16px;">
        <!-- 1. Engine & Hardware Telemetry Card -->
        <div class="settings-card" data-settings-keywords="wd14 tagger engine onnx hardware acceleration gpu benchmark ollama">
          <div class="settings-card-header">
            <div>
              <div class="settings-card-title">AI Vision &amp; Inference Telemetry</div>
              <div class="settings-card-desc">Real-time status of local ONNX neural vision models and LLM description synthesizers.</div>
            </div>
            <button type="button" class="btn-secondary" style="font-size:12px; padding:6px 12px; font-weight:700;" onclick="runAiHardwareBenchmark()">
              ⚡ Benchmark GPU Speed
            </button>
          </div>

          <div class="settings-telemetry-stack">
            <div class="settings-telemetry-item">
              <div>
                <div class="settings-toggle-title">WD14 Vision Tagger Engine</div>
                <div class="settings-toggle-sub">Model: <code>SmilingWolf/wd-v1-4-convnext-tagger-v2</code> (ONNX Runtime)</div>
              </div>
              <span class="ai-status-badge ${status.isModelReady ? 'completed' : 'processing'}">
                ${status.isModelReady ? '✓ Model Ready' : '⏳ On-Demand'}
              </span>
            </div>

            <div class="settings-telemetry-item">
              <div>
                <div class="settings-toggle-title">ONNX Hardware Execution Provider</div>
                <div class="settings-toggle-sub">
                  Chain: <code>[${(hardware.resolvedProviders || []).join(' → ')}]</code> • Host: ${hardware.platform || 'native'}-${hardware.arch || 'x64'}
                </div>
              </div>
              <span class="ai-status-badge ${hardware.isAccelerated ? 'completed' : 'queued'}">
                ${hardware.isAccelerated ? '⚡ ' + (hardware.providerLabel || 'GPU Active') : 'CPU Mode'}
              </span>
            </div>

            <div id="benchmarkResultBox" style="display:none;"></div>

            <div class="settings-telemetry-item">
              <div>
                <div class="settings-toggle-title">Editorial Description Synthesizer</div>
                <div class="settings-toggle-sub" id="ollamaTelemetrySub">
                  Model: <code>${escapeHtml(selectedOllamaModel)}</code> • ${ollama.online ? `Ollama Connected (${ollama.models.length} local LLM model${ollama.models.length === 1 ? '' : 's'})` : 'Ollama Offline (Using deterministic studio editorial synthesizer)'}
                </div>
              </div>
              <span id="ollamaTelemetryBadge" class="ai-status-badge ${ollama.online ? 'completed' : 'queued'}">
                ${ollama.online ? '✓ Ollama Online' : 'Smart Fallback'}
              </span>
            </div>
          </div>
        </div>

        <!-- 2. Inference Thresholds & Provider Configuration -->
        <div class="settings-card" data-settings-keywords="tag confidence threshold video frame samples execution provider directml cuda cpu ollama endpoint editorial vision llm model picker">
          <div class="settings-card-header">
            <div>
              <div class="settings-card-title">Inference Parameters &amp; Execution Provider</div>
              <div class="settings-card-desc">Fine-tune tag sensitivity, video frame extraction density, GPU execution backend, and Ollama editorial model.</div>
            </div>
          </div>

          <div class="form-row" style="gap:16px; flex-wrap:wrap; margin-bottom:12px;">
            <div class="form-group" style="flex:1; min-width:220px;">
              <label for="aiThresholdInput">Tag Confidence Threshold (<strong id="threshVal" style="color:var(--accent-gold);">${cfg.confidenceThreshold || 0.35}</strong>)</label>
              <input type="range" id="aiThresholdInput" min="0.2" max="0.65" step="0.05" value="${cfg.confidenceThreshold || 0.35}"
                oninput="document.getElementById('threshVal').textContent = this.value">
            </div>
            <div class="form-group" style="flex:1; min-width:180px;">
              <label for="aiSampleFramesInput">Video Frame Samples per Clip</label>
              <input type="number" id="aiSampleFramesInput" min="2" max="10" value="${cfg.sampleFrames || 5}">
            </div>
          </div>

          <div class="form-row" style="gap:16px; flex-wrap:wrap; margin-bottom:12px;">
            <div class="form-group" style="flex:1; min-width:240px;">
              <label for="aiExecutionProviderInput">ONNX Hardware Acceleration Backend</label>
              <select id="aiExecutionProviderInput" class="models-sort-select settings-select">
                <option value="auto" ${cfg.executionProvider === 'auto' || !cfg.executionProvider ? 'selected' : ''}>Auto (DirectML GPU on Windows / CUDA on Linux)</option>
                <option value="dml" ${cfg.executionProvider === 'dml' ? 'selected' : ''}>DirectML (DirectX 12 GPU - NVIDIA / AMD / Intel)</option>
                <option value="cuda" ${cfg.executionProvider === 'cuda' ? 'selected' : ''}>CUDA (NVIDIA GPU via CUDA EP)</option>
                <option value="cpu" ${cfg.executionProvider === 'cpu' ? 'selected' : ''}>CPU Only (Multi-threaded Fallback)</option>
              </select>
            </div>
            <div class="form-group" style="flex:1; min-width:220px;">
              <label for="aiOllamaUrlInput">Ollama Local LLM Endpoint</label>
              <input type="text" id="aiOllamaUrlInput" value="${escapeHtml(cfg.ollamaUrl || 'http://localhost:11434')}" placeholder="http://localhost:11434">
            </div>
          </div>

          <div class="form-row" style="gap:16px; flex-wrap:wrap;">
            <div class="form-group" style="flex:1; min-width:280px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <label for="aiOllamaModelSelect" style="margin-bottom:0;">Ollama Editorial Vision / LLM Model</label>
                <div style="display:flex; gap:6px;">
                  <button type="button" id="btnRefreshOllamaModels" class="btn-secondary" style="font-size:11px; padding:3px 10px; font-weight:600;" onclick="refreshOllamaModelsDropdown()">
                    🔄 Refresh Models
                  </button>
                  <button type="button" class="btn-secondary" style="font-size:11px; padding:3px 10px; font-weight:600; border-color:rgba(168,85,247,0.45); color:#e9d5ff;" onclick="if(window.openAiVisionStudioModal) window.openAiVisionStudioModal()">
                    🤖 Vision &amp; Persona Studio
                  </button>
                </div>
              </div>
              <select id="aiOllamaModelSelect" class="models-sort-select settings-select" onchange="onOllamaModelSelectChange()">
                ${buildOllamaModelOptionsHtml(selectedOllamaModel, ollama)}
              </select>
              <div id="aiOllamaModelHint" style="font-size:11px; margin-top:6px; display:flex; align-items:center; flex-wrap:wrap; gap:4px;">
                ${buildOllamaModelHintHtml(selectedOllamaModel, ollama)}
              </div>

              <!-- InTheCrack Persona & Tone Preset Badge -->
              <div style="background:rgba(217,119,6,0.08); border:1px solid rgba(217,119,6,0.25); border-radius:8px; padding:10px 14px; margin-top:12px; display:flex; align-items:flex-start; gap:10px;">
                <span style="font-size:18px; line-height:1.2;">💎</span>
                <div style="flex:1;">
                  <div style="font-size:12px; font-weight:700; color:var(--accent-gold); display:flex; align-items:center; gap:8px;">
                    InTheCrack Persona &amp; Tone Preset
                    <span style="font-size:10px; padding:1px 6px; border-radius:4px; background:rgba(217,119,6,0.2); color:var(--accent-gold); font-family:monospace;">temperature: 0.70 • num_predict: 220</span>
                  </div>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:3px; line-height:1.4;">
                    High-detail, sensual, anatomically articulate editorial tone with chapter-by-chapter pacing and camera shot breakdowns.
                  </div>
                </div>
              </div>

              <!-- Standardized Model Tiers Matrix Quick Reference -->
              <div style="margin-top:10px; display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:8px;">
                <div style="background:var(--bg-tertiary, rgba(255,255,255,0.03)); border:1px solid var(--border-color, rgba(255,255,255,0.08)); border-radius:6px; padding:8px 10px;">
                  <div style="font-size:11px; font-weight:700; color:#38bdf8;">⚡ Tier 1: Ultra-Fast (1B–3B)</div>
                  <div style="font-size:10px; color:var(--text-muted); margin-top:2px;">llama3.2:3b/1b, qwen2.5:3b/1.5b, phi3.5:3.8b (&lt;2.2 GB VRAM, 80+ tok/s)</div>
                </div>
                <div style="background:var(--bg-tertiary, rgba(255,255,255,0.03)); border:1px solid var(--border-color, rgba(255,255,255,0.08)); border-radius:6px; padding:8px 10px;">
                  <div style="font-size:11px; font-weight:700; color:#c084fc;">✍️ Tier 2: In-Depth Editorial (7B–14B)</div>
                  <div style="font-size:10px; color:var(--text-muted); margin-top:2px;">llama3.1:8b-instruct, qwen3.5:9b, phi4:14b, deepseek-r1:8b, mistral:7b</div>
                </div>
                <div style="background:var(--bg-tertiary, rgba(255,255,255,0.03)); border:1px solid var(--border-color, rgba(255,255,255,0.08)); border-radius:6px; padding:8px 10px;">
                  <div style="font-size:11px; font-weight:700; color:#4ade80;">👁️ Tier 3: Multimodal Vision (8B–13B)</div>
                  <div style="font-size:10px; color:var(--text-muted); margin-top:2px;">llama3.2-vision:11b, qwen3-vl:8b/4b, minicpm-v:8b, llava:7b</div>
                </div>
                <div style="background:var(--bg-tertiary, rgba(255,255,255,0.03)); border:1px solid var(--border-color, rgba(255,255,255,0.08)); border-radius:6px; padding:8px 10px;">
                  <div style="font-size:11px; font-weight:700; color:#f59e0b;">🔍 Tier 4: Vector Embeddings</div>
                  <div style="font-size:10px; color:var(--text-muted); margin-top:2px;">nomic-embed-text &amp; bge-m3 (Dense semantic search &amp; catalog queries)</div>
                </div>
              </div>
            </div>
          </div>

          <div class="settings-card-footer-row" style="margin-top:14px;">
            <label class="settings-checkbox-label" for="aiAutoTagScan">
              <input type="checkbox" id="aiAutoTagScan" ${cfg.autoTagOnScan ? 'checked' : ''}>
              <span>Automatically tag &amp; describe new sets when scanning directories</span>
            </label>
            <button type="button" class="btn-primary" style="padding:8px 18px; font-size:13px;" onclick="saveAiSettings()">
              💾 Save AI Config
            </button>
          </div>
        </div>

        <!-- 3. Batch Auto-Tagger & Face Recognition Grid -->
        <div class="settings-grid-2">
          <div class="settings-card settings-accent-ruby" data-settings-keywords="batch auto tagger queue untagged studio sets">
            <div class="settings-card-header">
              <div>
                <div class="settings-card-title">Batch Auto-Tagger Queue</div>
                <div class="settings-card-desc">Queue all untagged studio sets in your library for background WD14 analysis.</div>
              </div>
            </div>
            <div style="font-size:12px; color:var(--text-muted); margin-bottom:12px;">
              ${status.queueLength > 0 ? `<strong style="color:var(--accent-ruby);">⏳ ${status.queueLength} sets currently processing in queue</strong>` : 'Queue idle — ready to analyze untagged sets.'}
            </div>
            <div class="settings-pipeline-actions">
              <button type="button" class="btn-ai-sparkle" style="padding:8px 16px; font-size:12px; width:100%; justify-content:center;" onclick="triggerBatchTagging()">
                <span>✨ Run Batch Tagger on Untagged Sets</span>
              </button>
            </div>
          </div>

          <div class="settings-card settings-accent-cyan" data-settings-keywords="face recognition costar identification ultraface arcface embeddings threshold sensitivity enrollment">
            <div class="settings-card-header">
              <div>
                <div class="settings-card-title">Biometric Face Recognition</div>
                <div class="settings-card-desc">512-D ArcFace embeddings stored in SQLite for automatic performer &amp; co-star matching.</div>
              </div>
            </div>
            <div id="faceStatusStats" style="font-size:12px; color:var(--accent-cyan); font-weight:600; margin-bottom:10px;">
              Loading enrolled facial vectors...
            </div>

            <!-- Face Tuning Parameters -->
            <div style="background:rgba(0,0,0,0.25); border-radius:6px; padding:10px 12px; margin-bottom:12px; display:flex; flex-direction:column; gap:8px;">
              <div style="display:flex; gap:12px; flex-wrap:wrap;">
                <div style="flex:1; min-width:140px;">
                  <label for="aiFaceDetectThreshInput" style="font-size:11px; margin-bottom:2px; display:block;">
                    Detection Sensitivity: <strong id="faceDetThreshVal" style="color:var(--accent-cyan); font-weight:700;">${cfg.faceDetectionThreshold || 0.65}</strong>
                  </label>
                  <input type="range" id="aiFaceDetectThreshInput" min="0.40" max="0.85" step="0.05" value="${cfg.faceDetectionThreshold || 0.65}" style="width:100%;"
                    oninput="document.getElementById('faceDetThreshVal').textContent = this.value">
                </div>
                <div style="flex:1; min-width:140px;">
                  <label for="aiFaceMatchThreshInput" style="font-size:11px; margin-bottom:2px; display:block;">
                    Matching Confidence: <strong id="faceMatchThreshVal" style="color:var(--accent-cyan); font-weight:700;">${cfg.faceMatchThreshold || 0.52}</strong>
                  </label>
                  <input type="range" id="aiFaceMatchThreshInput" min="0.40" max="0.75" step="0.02" value="${cfg.faceMatchThreshold || 0.52}" style="width:100%;"
                    oninput="document.getElementById('faceMatchThreshVal').textContent = this.value">
                </div>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span style="font-size:11px; color:var(--text-muted);">Max Face Vectors / Performer:</span>
                <input type="number" id="aiMaxFaceVectorsInput" min="2" max="10" value="${cfg.maxFaceVectorsPerModel || 5}" style="width:65px; padding:2px 6px; font-size:11.5px; text-align:center;" class="settings-select">
              </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:8px;">
              <label class="settings-checkbox-label" for="aiFaceForceReEnroll" style="font-size:11px;">
                <input type="checkbox" id="aiFaceForceReEnroll">
                <span>Force re-enroll all performers (overwrites existing embeddings)</span>
              </label>
              <div class="settings-pipeline-actions">
                <button type="button" id="btnEnrollAll" class="btn-secondary" style="font-size:12px; padding:8px 16px; font-weight:700; width:100%;" onclick="triggerEnrollAllPerformers()">
                  👤 Enroll Performers
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Asynchronously update face stats in modal
    API.getFaceAiStatus().then(faceStats => {
      const el = document.getElementById('faceStatusStats');
      if (el) {
        el.textContent = `✓ ${faceStats.enrolledPerformers || 0} performers indexed • ${faceStats.totalEmbeddings || 0} facial vectors enrolled`;
      }
    }).catch(() => {});
  } catch (err) {
    container.innerHTML = `<p style="color:#ff1744; font-size:13px;">Error loading AI settings: ${err.message}</p>`;
  }
};

window.triggerEnrollAllPerformers = async function() {
  const force = document.getElementById('aiFaceForceReEnroll')?.checked || false;
  const btn = document.getElementById('btnEnrollAll');
  if (btn) {
    btn.disabled = true;
    btn.textContent = force ? '⏳ Re-enrolling All Performers...' : '⏳ Enrolling Performers...';
  }
  showToast(force ? 'Extracting fresh facial vectors for all performers (forced)...' : 'Extracting facial vectors for library performers...');
  try {
    const res = await API.enrollAllPerformers(force);
    showToast(`Enrollment complete! Enrolled ${res.totalEnrolled || 0} face vectors. ✓`);
    const status = await API.getFaceAiStatus();
    const el = document.getElementById('faceStatusStats');
    if (el) {
      el.textContent = `${status.enrolledPerformers || 0} performers indexed • ${status.totalEmbeddings || 0} facial embedding vectors enrolled`;
    }
  } catch (err) {
    showToast('Performer enrollment failed: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '👤 Enroll All Performers';
    }
  }
};

window.saveAiSettings = async function() {
  const threshold = parseFloat(document.getElementById('aiThresholdInput').value);
  const sampleFrames = parseInt(document.getElementById('aiSampleFramesInput').value, 10);
  const ollamaUrl = document.getElementById('aiOllamaUrlInput').value.trim();
  const ollamaModel = document.getElementById('aiOllamaModelSelect')?.value || 'llama3.2-vision';
  const autoTagOnScan = document.getElementById('aiAutoTagScan').checked;
  const executionProvider = document.getElementById('aiExecutionProviderInput')?.value || 'auto';

  try {
    await API.updateAiConfig({
      confidenceThreshold: threshold,
      sampleFrames,
      ollamaUrl,
      ollamaModel,
      autoTagOnScan,
      executionProvider
    });
    showToast(`AI settings saved (Model: ${ollamaModel})! ✓`);
    await renderAiSettings();
  } catch (err) {
    showToast('Failed to save AI settings: ' + err.message);
  }
};

window.runAiHardwareBenchmark = async function() {
  const box = document.getElementById('benchmarkResultBox');
  if (box) {
    box.style.display = 'block';
    box.innerHTML = '<div style="font-size:12px; color:var(--accent-ruby); display:flex; align-items:center; gap:8px; padding:8px; background:rgba(223,35,106,0.08); border-radius:var(--radius-sm);">⏳ Running real-time inference speed test (Hardware GPU vs CPU Fallback)...</div>';
  }
  try {
    const res = await API.benchmarkAiHardware();
    if (res.success && res.benchmark) {
      const b = res.benchmark;
      if (box) {
        box.innerHTML = `
          <div style="background:rgba(0,230,118,0.07); border:1px solid rgba(0,230,118,0.3); border-radius:var(--radius-sm); padding:10px 14px; font-size:12px;">
            <div style="font-weight:700; color:#00e676; margin-bottom:4px; display:flex; justify-content:space-between;">
              <span>⚡ ONNX Hardware Inference Benchmark</span>
              <span style="color:#ffd700;">${b.speedupRatio}x Faster than CPU</span>
            </div>
            <div style="display:flex; justify-content:space-between; color:var(--text-muted); margin-top:4px;">
              <span>Accelerated (${b.activeProvider.toUpperCase()}): <strong style="color:#fff;">${b.acceleratedAvgMs} ms/frame</strong></span>
              <span>CPU Fallback: <strong style="color:#fff;">${b.cpuAvgMs} ms/frame</strong></span>
              <span>Model: <strong style="color:#fff;">${b.model}</strong></span>
            </div>
          </div>
        `;
      }
      showToast(`Benchmark complete: ${b.speedupRatio}x speedup with ${b.activeProvider.toUpperCase()}! ✓`);
    } else {
      throw new Error(res.error || 'Benchmark failed');
    }
  } catch (err) {
    if (box) {
      box.innerHTML = `<div style="color:#ff1744; font-size:12px; padding:8px;">Benchmark error: ${err.message}</div>`;
    }
    showToast('Benchmark failed: ' + err.message);
  }
};

window.triggerBatchTagging = async function() {
  try {
    showToast('Queueing untagged sets for AI analysis...');
    const res = await API.tagBatch();
    showToast(`Queued ${res.queued} sets for background analysis! ✓`);
    await renderAiSettings();
  } catch (err) {
    showToast('Batch tagging error: ' + err.message);
  }
};

// Global Event Listeners
document.addEventListener('DOMContentLoaded', () => {
  // Initialize theme & staggered motion state
  initTheme();
  if (typeof window.syncStaggerAnimUI === 'function') window.syncStaggerAnimUI();
  if (typeof window.syncGridDensityUI === 'function') window.syncGridDensityUI();

  // Observe #appMain so any page load or filter re-render on .media-grid and .models-grid-luxe triggers staggered fade-in and lazy loading
  const appMainEl = document.getElementById('appMain');
  if (appMainEl && window.MutationObserver) {
    const gridObserver = new MutationObserver(() => {
      window.applyGridStaggerAnimations(appMainEl);
      if (typeof window.initLazyImages === 'function') {
        window.initLazyImages(appMainEl);
      }
    });
    gridObserver.observe(appMainEl, { childList: true, subtree: true });
  }

  // Routing
  window.addEventListener('hashchange', handleRoute);
  // Periodic check for dynamically loaded batches (e.g. infinite scroll)
  setInterval(attachScrubberEvents, 1000);

  // Scan button
  const scanBtn = document.getElementById('scanBtn');
  if (scanBtn) scanBtn.addEventListener('click', triggerScan);

  // Settings Modal triggers
  const settingsBtn = document.getElementById('settingsBtn') || document.getElementById('openSettingsBtn') || document.getElementById('btn-settings');
  const settingsCloseBtn = document.getElementById('settingsCloseBtn');
  const settingsOverlay = document.getElementById('settingsOverlay');
  const addPathForm = document.getElementById('addPathForm');

  if (settingsBtn) {
    settingsBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openSettingsModal();
    });
  }
  if (settingsCloseBtn) settingsCloseBtn.addEventListener('click', closeSettingsModal);
  if (settingsOverlay) settingsOverlay.addEventListener('click', closeSettingsModal);

  // ==========================================================================
  // Keyboard Shortcuts Listener for Navigation & Common Actions ('S', 'M', Arrows, etc.)
  // ==========================================================================
  window.openShortcutsModal = function() {
    const modal = document.getElementById('shortcutsModal');
    if (modal) {
      modal.style.display = 'flex';
      document.body.style.overflow = 'hidden';
    }
  };

  window.closeShortcutsModal = function() {
    const modal = document.getElementById('shortcutsModal');
    if (modal) {
      modal.style.display = 'none';
      document.body.style.overflow = '';
    }
  };

  function isTypingContext(target) {
    if (!target) return false;
    const tag = (target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable || target.getAttribute?.('contenteditable') === 'true') return true;
    return false;
  }

  document.addEventListener('keydown', (e) => {
    // 1. Never intercept when user holds modifier keys (Ctrl, Cmd, Alt)
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const target = e.target;
    const isTyping = isTypingContext(target);

    // 2. Global Escape handling (works even when typing to unfocus / close modals)
    if (e.key === 'Escape' || e.key === 'Esc') {
      // If Lightbox is open, close lightbox
      const lbModal = document.getElementById('lightboxModal');
      if (lbModal && lbModal.style.display !== 'none' && lbModal.style.display !== '') {
        if (window.lightbox && typeof window.lightbox.close === 'function') {
          e.preventDefault();
          window.lightbox.close();
          return;
        }
      }

      // If Keyboard Shortcuts modal is open, close it
      const scModal = document.getElementById('shortcutsModal');
      if (scModal && scModal.style.display !== 'none') {
        e.preventDefault();
        window.closeShortcutsModal();
        return;
      }

      // If Settings modal is open, close it
      const sModal = document.getElementById('settingsModal');
      if (sModal && sModal.style.display !== 'none') {
        e.preventDefault();
        closeSettingsModal();
        return;
      }

      // If Missing Set modal is open, close it
      const msModal = document.getElementById('missingSetModal');
      if (msModal && msModal.style.display !== 'none') {
        e.preventDefault();
        if (typeof window.closeMissingSetModal === 'function') {
          window.closeMissingSetModal();
        } else {
          msModal.style.display = 'none';
        }
        return;
      }

      // If Performer CV modal is open, close it
      const cvModal = document.getElementById('performerCvModal');
      if (cvModal && cvModal.style.display !== 'none') {
        e.preventDefault();
        cvModal.style.display = 'none';
        return;
      }

      // If an input is focused, blur it
      if (isTyping && target && typeof target.blur === 'function') {
        target.blur();
        return;
      }
      return;
    }

    // 3. If typing inside an input/textarea/select, DO NOT trigger navigation shortcuts
    if (isTyping) return;

    // 4. If Lightbox is open, delegate Left/Right arrows and keys to lightbox
    const lbModal = document.getElementById('lightboxModal');
    const isLightboxOpen = lbModal && lbModal.style.display !== 'none' && lbModal.style.display !== '';
    if (isLightboxOpen) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        e.preventDefault();
        if (window.lightbox) {
          if (e.key === 'ArrowRight' || e.code === 'ArrowRight') window.lightbox.next();
          else window.lightbox.prev();
        }
      }
      return;
    }

    // 5. If Any modal dialog is open, do not trigger background page navigation
    const sModal = document.getElementById('settingsModal');
    const scModal = document.getElementById('shortcutsModal');
    const msModal = document.getElementById('missingSetModal');
    const spModal = document.getElementById('spotlightModal');
    if ((sModal && sModal.style.display !== 'none') || 
        (scModal && scModal.style.display !== 'none') ||
        (msModal && msModal.style.display !== 'none') ||
        (spModal && spModal.style.display !== 'none')) {
      if (e.key === 'Escape' && spModal && spModal.style.display !== 'none') {
        closeSpotlightSearch();
      }
      return;
    }

    // 6. Navigation & Common Actions Shortcuts
    const key = (e.key || '').toLowerCase();

    // Spotlight Quick Search: Ctrl+K / Cmd+K / 'S' / '/'
    if (((e.ctrlKey || e.metaKey) && key === 'k') || key === 's' || e.key === '/') {
      e.preventDefault();
      openSpotlightSearch();
      return;
    }

    // 'M': Models / Performers directory
    if (key === 'm') {
      e.preventDefault();
      if (window.navigateTo) {
        window.navigateTo(window.getPerformersCatalogUrl ? window.getPerformersCatalogUrl() : '/performers');
      } else {
        window.location.hash = '#/models';
      }
      showToast('👑 Navigated to Performers Directory');
      return;
    }

    // 'H': Home Dashboard
    if (key === 'h') {
      e.preventDefault();
      if (window.navigateTo) {
        window.navigateTo('/');
      } else {
        window.location.hash = '#/';
      }
      showToast('🏠 Navigated to Home');
      return;
    }

    // 'R' or 'C': Releases / Sets Catalog
    if (key === 'r' || key === 'c') {
      e.preventDefault();
      if (window.navigateTo) {
        window.navigateTo(window.getCatalogUrl ? window.getCatalogUrl() : '/scenes');
      } else {
        window.location.hash = '#/sets';
      }
      showToast('🎬 Navigated to Releases Catalog');
      return;
    }

    // 'F': Favorites
    if (key === 'f') {
      e.preventDefault();
      if (window.navigateTo) {
        window.navigateTo('/favorites');
      } else {
        window.location.hash = '#/favorites';
      }
      showToast('★ Navigated to Favorites');
      return;
    }

    // 'T': Cycle Theme
    if (key === 't') {
      e.preventDefault();
      if (typeof window.cycleGalleryTheme === 'function') {
        window.cycleGalleryTheme();
      }
      return;
    }

    // ',' or '<': Open Settings
    if (key === ',' || key === '<') {
      e.preventDefault();
      if (typeof window.openSettingsModal === 'function') {
        window.openSettingsModal();
      }
      return;
    }

    // '?' (Shift + /): Open Keyboard Shortcuts Modal
    if (e.key === '?') {
      e.preventDefault();
      window.openShortcutsModal();
      return;
    }

    // Left / Right Arrow navigation outside lightbox (e.g. Upcoming carousel)
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const carouselTrack = document.getElementById('upcomingTrack');
      if (carouselTrack && typeof window.nextUpcomingSlide === 'function') {
        e.preventDefault();
        if (e.key === 'ArrowRight') window.nextUpcomingSlide();
        else window.prevUpcomingSlide();
      }
    }
  });

  if (addPathForm) {
    addPathForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('newPathName').value.trim();
      const loc = document.getElementById('newPathLocation').value.trim();
      const watch = document.getElementById('newPathWatch').checked;

      try {
        showToast('Adding media path and scanning...');
        await API.addMediaPath(name, loc, watch);
        showToast('Path added successfully! ✓');
        document.getElementById('newPathName').value = '';
        document.getElementById('newPathLocation').value = '';
        await renderMediaPathsList();
        handleRoute();
      } catch (err) {
        showToast('Error: ' + err.message);
      }
    });
  }

  // Search input
  const searchInput = document.getElementById('searchInput');
  const searchClearBtn = document.getElementById('searchClearBtn');

  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      searchClearBtn.style.display = 'none';
      window.location.hash = '#/sets';
    });
  }

  // Model Edit Profile Modal triggers
  const modelEditCloseBtn = document.getElementById('modelEditCloseBtn');
  const modelEditCancelBtn = document.getElementById('modelEditCancelBtn');
  const modelEditOverlay = document.getElementById('modelEditOverlay');
  const modelEditForm = document.getElementById('modelEditForm');

  if (modelEditCloseBtn) modelEditCloseBtn.addEventListener('click', closeModelEditModal);
  if (modelEditCancelBtn) modelEditCancelBtn.addEventListener('click', closeModelEditModal);
  if (modelEditOverlay) modelEditOverlay.addEventListener('click', closeModelEditModal);

  if (modelEditForm) {
    initModelDropzones();
    initModelEditCountryDropdown();

    modelEditForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('editModelId').value;
      const name = document.getElementById('editModelName').value.trim();
      const country = document.getElementById('editModelCountry').value.trim();
      const birthdate = document.getElementById('editModelBirthdate').value;
      const deathdate = document.getElementById('editModelDeathdate').value;
      const measurements = document.getElementById('editModelMeasurements').value.trim();
      const height = parseInt(document.getElementById('editModelHeight').value, 10) || null;
      const weight = parseInt(document.getElementById('editModelWeight').value, 10) || null;
      const ethnicity = document.getElementById('editModelEthnicity').value.trim();
      const aliases = document.getElementById('editModelAliases').value.trim();
      const bio = document.getElementById('editModelBio').value.trim();
      let avatar_url = document.getElementById('editModelAvatar').value.trim();
      let banner_url = document.getElementById('editModelBanner').value.trim();

      try {
        showToast('Saving performer profile...');

        // Check if there are staged image uploads
        if (window.stagedModelUploads && window.stagedModelUploads.avatar) {
          showToast('Uploading custom avatar photo...');
          const avRes = await API.uploadModelImage(id, 'avatar', window.stagedModelUploads.avatar.dataUrl, window.stagedModelUploads.avatar.filename);
          if (avRes && avRes.url) avatar_url = avRes.url;
        }

        if (window.stagedModelUploads && window.stagedModelUploads.banner) {
          showToast('Uploading custom banner image...');
          const bnRes = await API.uploadModelImage(id, 'banner', window.stagedModelUploads.banner.dataUrl, window.stagedModelUploads.banner.filename);
          if (bnRes && bnRes.url) banner_url = bnRes.url;
        }

        await API.updateModel(id, { name, country, birthdate, deathdate, measurements, height, weight, ethnicity, aliases, bio, avatar_url, banner_url });
        if (window.currentModelData) {
          window.currentModelData.deathdate = deathdate;
        }
        showToast('Performer profile updated! ✓');
        closeModelEditModal();
        handleRoute();
      } catch (err) {
        showToast('Failed to update: ' + err.message);
      }
    });
  }

  // Global click listener to close open dropdown menus when clicking outside
  document.addEventListener('click', (e) => {
    const editDropdown = document.getElementById('modelCountryDropdown');
    if (editDropdown && !editDropdown.contains(e.target)) {
      const menu = document.getElementById('modelCountryDropdownMenu');
      if (menu) menu.style.display = 'none';
      editDropdown.classList.remove('open');
    }
  });

  // Initial Route
  handleRoute();
});

/**
 * Country Dropdown Component for Performer Profile Editor
 */
function initModelEditCountryDropdown() {
  const optionsList = document.getElementById('countryOptionsList');
  const searchInput = document.getElementById('countrySearchInput');
  const clearBtn = document.getElementById('countrySearchClear');
  const dropdownBtn = document.getElementById('modelCountryDropdownBtn');
  const dropdownMenu = document.getElementById('modelCountryDropdownMenu');
  const dropdownWrap = document.getElementById('modelCountryDropdown');

  if (!optionsList || !dropdownBtn || !dropdownMenu) return;

  if (optionsList.children.length === 0 && window.COUNTRIES_LIST) {
    const intl = window.COUNTRIES_LIST.find(c => c.code === 'INT') || { code: 'INT', name: 'International', flag: '🌍' };
    const others = window.COUNTRIES_LIST.filter(c => c.code !== 'INT').sort((a, b) => a.name.localeCompare(b.name));

    let html = `
      <div class="country-option-item" onclick="selectModelEditCountry('${intl.name}')" data-name="${intl.name.toLowerCase()}">
        <div class="country-option-left">
          <span class="country-flag-icon"><span class="flag-emoji">🌍</span></span>
          <span class="country-option-name">${intl.name}</span>
        </div>
        <span class="country-code-pill">GLOBAL</span>
      </div>
      <div class="country-optgroup-title">All Countries</div>
    `;

    others.forEach(c => {
      html += `
        <div class="country-option-item" onclick="selectModelEditCountry('${c.name.replace(/'/g, "\\'")}')" data-name="${c.name.toLowerCase()}">
          <div class="country-option-left">
            ${getCountryFlagImg(c.name, '16x12')}
            <span class="country-option-name">${c.name}</span>
          </div>
          <span class="country-code-pill">${c.code}</span>
        </div>
      `;
    });

    optionsList.innerHTML = html;
  }

  dropdownBtn.onclick = function(e) {
    e.preventDefault();
    e.stopPropagation();
    const isHidden = dropdownMenu.style.display === 'none';
    dropdownMenu.style.display = isHidden ? 'flex' : 'none';
    if (dropdownWrap) dropdownWrap.classList.toggle('open', isHidden);
    if (isHidden && searchInput) {
      searchInput.value = '';
      filterModelEditCountryOptions('');
      if (clearBtn) clearBtn.style.display = 'none';
      setTimeout(() => searchInput.focus(), 50);
    }
  };

  if (searchInput) {
    searchInput.oninput = function() {
      const q = this.value.trim();
      filterModelEditCountryOptions(q);
      if (clearBtn) clearBtn.style.display = q ? 'block' : 'none';
    };
  }

  if (clearBtn) {
    clearBtn.onclick = function(e) {
      e.stopPropagation();
      if (searchInput) {
        searchInput.value = '';
        filterModelEditCountryOptions('');
        searchInput.focus();
      }
      this.style.display = 'none';
    };
  }
}

window.filterModelEditCountryOptions = function(query) {
  const q = (query || '').toLowerCase().trim();
  const items = document.querySelectorAll('#countryOptionsList .country-option-item');
  items.forEach(el => {
    const name = el.getAttribute('data-name') || el.textContent.toLowerCase();
    el.style.display = (!q || name.includes(q)) ? 'flex' : 'none';
  });
  const titles = document.querySelectorAll('#countryOptionsList .country-optgroup-title');
  titles.forEach(t => {
    t.style.display = q ? 'none' : 'block';
  });
};

window.selectModelEditCountry = function(countryName) {
  const hiddenInput = document.getElementById('editModelCountry');
  if (hiddenInput) hiddenInput.value = countryName;
  updateModelEditCountryDisplay(countryName);

  const dropdownMenu = document.getElementById('modelCountryDropdownMenu');
  if (dropdownMenu) dropdownMenu.style.display = 'none';
  const dropdownWrap = document.getElementById('modelCountryDropdown');
  if (dropdownWrap) dropdownWrap.classList.remove('open');
};

function updateModelEditCountryDisplay(countryName) {
  const display = document.getElementById('editModelCountryDisplay');
  if (!display) return;
  const name = countryName || 'International';
  display.innerHTML = `
    ${getCountryFlagImg(name, '16x12')}
    <span class="country-name-text">${name}</span>
  `;
}

// Instant 10-Column Official Contact Sheet & 5-Point Hover Video Scrubber
function attachScrubberEvents() {
  document.querySelectorAll('.card-media[data-has-scrubber="true"]').forEach(box => {
    if (box._scrubberAttached) return;
    box._scrubberAttached = true;

    const img = box.querySelector('.card-thumb');
    const segments = box.querySelectorAll('.si-segment');
    const slug = box.getAttribute('data-slug');
    const setNum = box.getAttribute('data-set-number');
    const originalSrc = box.getAttribute('data-cover') || (img ? (img.getAttribute('data-src') || img.src) : '');
    if (!img || !slug) return;

    let csCanvas = null;
    let csImage = null;
    let csLoaded = false;
    let csFailed = false;

    if (setNum) {
      csCanvas = document.createElement('canvas');
      csCanvas.className = 'card-cs-canvas';
      csCanvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;display:none;z-index:2;pointer-events:none;border-radius:inherit;';
      box.appendChild(csCanvas);
    }

    const preloadContactSheet = () => {
      if (!setNum || csLoaded || csFailed || csImage) return;
      csImage = new Image();
      csImage.crossOrigin = 'anonymous';
      csImage.src = `/api/itc/contactsheet/${setNum}/1`;
      csImage.onload = () => {
        csLoaded = true;
        if (csCanvas) {
          csCanvas.width = 320;
          csCanvas.height = 180;
        }
      };
      csImage.onerror = () => {
        csFailed = true;
      };
    };

    let webpPreloaded = false;
    const preloadWebpFrames = () => {
      if (webpPreloaded) return;
      webpPreloaded = true;
      for (let z = 0; z < 5; z++) {
        const pre = new Image();
        pre.src = `/cache/thumbs/sets/${slug}/scrub_${z}.webp`;
      }
    };

    box.addEventListener('mouseenter', () => {
      const pendingSrc = img.getAttribute('data-src');
      if (pendingSrc) {
        img.removeAttribute('data-src');
        img.src = pendingSrc;
        img.classList.add('loaded');
        box.classList.remove('lazy-loading');
      }
      if (setNum) preloadContactSheet();
      preloadWebpFrames();
    });

    box.addEventListener('mousemove', (e) => {
      const rect = box.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const rawPct = Math.max(0, Math.min(0.999, x / rect.width));

      const configuredSteps = parseInt(state.scrubberSteps, 10) || 10;
      const stepIdx = Math.min(configuredSteps - 1, Math.max(0, Math.floor(rawPct * configuredSteps)));
      const pct = (stepIdx + 0.5) / configuredSteps;

      const segCount = segments.length || configuredSteps;
      const activeSegIdx = Math.min(segCount - 1, Math.max(0, Math.floor(rawPct * segCount)));
      segments.forEach((seg, idx) => seg.classList.toggle('active', idx === activeSegIdx));

      // 1. If Official Contact Sheet is loaded, render instantaneous frame via Canvas
      if (csLoaded && csCanvas && csImage) {
        csCanvas.style.display = 'block';
        const cols = 10;
        const tileW = 160;
        const tileH = 90;
        const rows = Math.floor(csImage.naturalHeight / tileH) || 12;
        const totalFrames = cols * rows;
        const frameIdx = Math.min(totalFrames - 1, Math.max(0, Math.floor(pct * totalFrames)));
        const col = frameIdx % cols;
        const row = Math.floor(frameIdx / cols);

        const ctx = csCanvas.getContext('2d');
        ctx.drawImage(
          csImage,
          col * tileW + 1, row * tileH + 1, tileW - 2, tileH - 2,
          0, 0, csCanvas.width, csCanvas.height
        );
        return;
      }

      // 2. Fallback to 5-point webp
      const zone = Math.min(4, Math.max(0, Math.floor(pct * 5)));
      const scrubSrc = `/cache/thumbs/sets/${slug}/scrub_${zone}.webp`;
      if (img.src !== scrubSrc) {
        img.src = scrubSrc;
      }
    });

    box.addEventListener('mouseleave', () => {
      if (csCanvas) {
        csCanvas.style.display = 'none';
      }
      const targetCover = box.getAttribute('data-cover') || originalSrc;
      if (targetCover && img.src !== targetCover) {
        img.src = targetCover;
      }
      segments.forEach((seg, idx) => seg.classList.toggle('active', idx === 0));
    });

    img.addEventListener('error', function onScrubErr() {
      const fallbackCover = box.getAttribute('data-cover') || originalSrc;
      if (fallbackCover && this.src !== fallbackCover) {
        this.src = fallbackCover;
      }
    });
  });
}



// ==========================================================================
// InTheCrack Official Direct Asset Scraper & Integration Pipeline Functions
// ==========================================================================

window.loadSetPreviewStills = async function(setNumber) {
  const container = document.getElementById(`itcPreviewStillsGrid_${setNumber}`);
  if (!container) return;

  try {
    const data = await API.getItcSamples(setNumber);
    if (!data || !Array.isArray(data.samples) || data.samples.length === 0) {
      container.innerHTML = '<div style="color:var(--text-dim); font-size:12px;">No preview stills available.</div>';
      return;
    }

    container.innerHTML = data.samples.map(s => `
      <div class="itc-preview-still-card lazy-loading" onclick="openOfficialSamplesLightbox(${setNumber}, ${s.index - 1})" title="Preview Still #${s.index} - Click to enlarge">
        <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${s.url}" alt="Still #${s.index}" class="lazy-thumb" loading="lazy" onerror="this.onerror=null; this.src='${s.cdnUrl}';">
        <span class="itc-preview-still-badge">#${String(s.index).padStart(2, '0')}</span>
      </div>
    `).join('');
    if (typeof window.initLazyImages === 'function') {
      window.initLazyImages(container);
    }
  } catch (err) {
    container.innerHTML = `<div style="color:var(--text-dim); font-size:12px;">Could not load preview stills: ${err.message}</div>`;
  }
};

window.openOfficialSamplesLightbox = async function(setNumber, startIndex = 0) {
  try {
    const data = await API.getItcSamples(setNumber);
    if (!data || !data.samples || data.samples.length === 0) {
      showToast('No official sample stills found');
      return;
    }
    const photos = data.samples.map(s => ({
      url: s.url,
      relative_path: s.url,
      thumb_path: s.url,
      title: `Set #${setNumber} - Official Studio Master Still #${s.index}`
    }));
    if (window.lightbox) {
      window.lightbox.open(photos, startIndex, `Official Studio Preview Stills #${setNumber} (15 Photos)`);
    }
  } catch (err) {
    showToast('Failed to open sample stills: ' + err.message);
  }
};

window.loadSetPlayerChapters = async function(setNumber, totalRuntime) {
  const barContainer = document.getElementById(`itcChaptersBarContainer_${setNumber}`);
  const drawerContainer = document.getElementById(`itcChaptersDrawerContainer_${setNumber}`);
  if (!barContainer && !drawerContainer) return;

  try {
    const data = await API.getItcChapters(setNumber);
    if (!data || !Array.isArray(data.clips) || data.clips.length === 0) return;

    const clips = data.clips;
    const dur = totalRuntime || data.totalDuration || clips.reduce((acc, c) => acc + (c.duration || 0), 0);

    // 1. Timeline markers
    if (barContainer && dur > 0) {
      barContainer.innerHTML = `
        <div class="itc-chapters-timeline-bar" title="Video Timeline Chapters (click to jump)">
          ${clips.map((c, idx) => {
            const pct = Math.min(100, (c.startSeconds / dur) * 100);
            const displayLabel = formatClipLabel(c.scene || 1, c.clip || (idx + 1), clips.length);
            const displayTitle = c.title || displayLabel;
            const tooltip = displayTitle !== displayLabel ? `${displayLabel}: ${displayTitle}` : displayLabel;
            return `<div class="itc-chapter-timeline-notch" style="left:${pct}%;" data-title="${tooltip.replace(/"/g, '&quot;')} (${formatDuration(c.startSeconds)})" onclick="jumpToSceneTimestamp(${c.startSeconds})"></div>`;
          }).join('')}
        </div>
      `;
    }

    // 2. Chapters Drawer
    if (drawerContainer) {
      drawerContainer.innerHTML = `
        <div class="itc-player-chapters-drawer">
          <div class="itc-chapters-drawer-header">
            <span style="font-weight:700; font-size:14px; color:#fff; display:flex; align-items:center; gap:8px;">
              <span>📑 Official Scene Chapters (${clips.length} ${clips.length === 1 ? 'Part' : 'Parts'} • Total ${formatDuration(dur)})</span>
            </span>
            <span style="font-size:12px; color:var(--text-dim);">1-Click jump to scene clip</span>
          </div>
          <div class="itc-chapters-drawer-list">
            ${clips.map((c, idx) => {
              const displayLabel = formatClipLabel(c.scene || 1, c.clip || (idx + 1), clips.length);
              const displayTitle = c.title || displayLabel;
              return `
                <div class="itc-chapter-drawer-item" onclick="jumpToSceneTimestamp(${c.startSeconds})">
                  <div class="itc-chapter-cs-thumb-wrap lazy-loading">
                    <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${c.contactSheetUrl}" alt="${displayLabel}" class="lazy-thumb" loading="lazy" onerror="this.style.display='none';">
                  </div>
                  <div class="itc-chapter-info">
                    <div class="itc-chapter-info-title">
                      <span class="itc-chapter-badge">${displayLabel}</span>
                      <span class="itc-chapter-title-text">${displayTitle}</span>
                    </div>
                    ${c.description ? `<div class="itc-chapter-info-desc">${c.description}</div>` : ''}
                  </div>
                  <div class="itc-chapter-jump-btn">
                    ▶ ${formatDuration(c.startSeconds)}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
      if (typeof window.initLazyImages === 'function') {
        window.initLazyImages(drawerContainer);
      }
    }
  } catch (err) {
    console.warn('[Chapters] Could not load chapters for set', setNumber, err.message);
  }
};

window.triggerUpgradeCovers1400w = async function() {
  const btn = document.getElementById('btnUpgrade1400w');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span>⏳ Upgrading to 1400w Master Posters...</span>';
  }

  showToast('Connecting to InTheCrack CDN: Upgrading library to 1400w Master Posters...');

  try {
    const res = await API.upgradeCovers({ forceRefresh: true });
    showToast(`✨ Successfully upgraded ${res.upgradedCount} covers to 1400w Master Posters (${res.alreadyHighResCount} already high-res)!`);
    if (typeof loadMetadataStatus === 'function') {
      loadMetadataStatus();
    }
  } catch (err) {
    showToast('Cover upgrade failed: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span>✨ Upgrade 1400w Master Posters</span>';
    }
  }
};
window.triggerScrapeCatalogSizes = async function() {
  const btn = document.getElementById('btnScrapeCatalogSizes');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Scraping...';
  }
  showToast('Connecting to api.inthecrack.com to index official release file sizes...');

  try {
    const res = await API.scrapeCatalogSizes(30);
    showToast(`Indexed official file sizes for ${res.newlyScraped || 0} releases! (${res.totalCached}/${res.totalReleases} cached) ✓`);
    await renderStorageHealth();
  } catch (err) {
    showToast('Failed to scrape official sizes: ' + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
};



// ==============================================================================
// 1-Click Database Snapshot Backup & Drag-and-Drop Restore Engine
// ==============================================================================

window.createLocalDatabaseSnapshot = async function() {
  const customName = prompt('Enter a label for this snapshot (optional, press Enter for timestamped):', '');
  if (customName === null) return; // User cancelled

  showToast('Creating point-in-time SQLite snapshot...');
  try {
    const res = await API.createDatabaseSnapshot(customName.trim());
    if (res && res.success) {
      showToast(`Snapshot created successfully: ${res.snapshot.filename} (${res.snapshot.sizeFormatted}) ✓`);
      await renderLocalSnapshotsList();
    }
  } catch (err) {
    showToast('Failed to create snapshot: ' + err.message);
  }
};

window.renderLocalSnapshotsList = async function() {
  const listEl = document.getElementById('localSnapshotsList');
  const countEl = document.getElementById('localSnapshotsCount');
  if (!listEl) return;

  try {
    const res = await API.getDatabaseSnapshots();
    const snapshots = res.snapshots || [];
    if (countEl) countEl.textContent = snapshots.length;

    if (snapshots.length === 0) {
      listEl.innerHTML = '<div style="font-size:11.5px; color:var(--text-muted); font-style:italic; padding:6px 0;">No local snapshots saved yet. Click "Create Snapshot" above to generate a recovery point.</div>';
      return;
    }

    listEl.innerHTML = snapshots.map(s => {
      const dateStr = new Date(s.createdAt).toLocaleString(undefined, {
        year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
      return `
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07); border-radius:6px; padding:8px 12px; gap:8px;">
          <div style="flex:1; min-width:0;">
            <div style="font-size:12px; font-weight:700; color:var(--text-main); font-family:var(--font-mono, monospace); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(s.filename)}">
              🗄️ ${escapeHtml(s.filename)}
            </div>
            <div style="font-size:10.5px; color:var(--text-muted); display:flex; gap:10px; margin-top:2px; flex-wrap:wrap;">
              <span>📅 ${dateStr}</span>
              <span>💾 <strong>${s.sizeFormatted}</strong></span>
              ${s.setCount !== null ? `<span>📦 ${s.setCount} sets • ${s.modelCount} models</span>` : ''}
            </div>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <button type="button" class="btn-xs" style="padding:4px 9px; font-size:11px; font-weight:700; border-radius:4px; background:rgba(217,119,6,0.15); color:var(--accent-gold); border:1px solid rgba(217,119,6,0.35); cursor:pointer;" onclick="restoreFromLocalSnapshot('${escapeHtml(s.filename)}')" title="Restore library from this snapshot">
              ↺ Restore
            </button>
            <button type="button" class="btn-xs" style="padding:4px 8px; font-size:11px; border-radius:4px; background:rgba(255,42,95,0.1); color:var(--accent-ruby); border:1px solid rgba(255,42,95,0.25); cursor:pointer;" onclick="deleteLocalSnapshot('${escapeHtml(s.filename)}')" title="Delete snapshot file">
              🗑️
            </button>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    listEl.innerHTML = `<div style="font-size:11px; color:#ff1744; padding:4px 0;">Error loading snapshots: ${err.message}</div>`;
  }
};

window.restoreFromLocalSnapshot = async function(filename) {
  if (!confirm(`⚠️ RESTORE CONFIRMATION\n\nAre you sure you want to restore the library database from snapshot:\n"${filename}"?\n\nA rollback safety backup of your current database will be saved before restoring.`)) {
    return;
  }

  showToast('Restoring database snapshot...');
  try {
    const res = await API.restoreDatabaseSnapshot(filename);
    if (res && res.success) {
      showToast('Database successfully restored! Reloading library stats... ✓');
      if (typeof renderStorageHealth === 'function') renderStorageHealth();
      if (typeof loadStats === 'function') loadStats();
      await renderLocalSnapshotsList();
    }
  } catch (err) {
    alert('Restore failed: ' + err.message);
  }
};

window.deleteLocalSnapshot = async function(filename) {
  if (!confirm(`Delete snapshot file "${filename}"?\n\nThis action cannot be undone.`)) {
    return;
  }

  try {
    await API.deleteDatabaseSnapshot(filename);
    showToast('Snapshot deleted.');
    await renderLocalSnapshotsList();
  } catch (err) {
    showToast('Failed to delete snapshot: ' + err.message);
  }
};

window.onDatabaseRestoreFileSelected = function(files) {
  if (files && files.length > 0) {
    handleDatabaseRestoreFile(files[0]);
  }
};

window.handleDatabaseRestoreFile = async function(file) {
  if (!file) return;

  const validExts = ['.sqlite', '.db'];
  const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
  if (!validExts.includes(ext)) {
    alert('Invalid file format. Please upload a valid SQLite backup file (.sqlite or .db).');
    return;
  }

  const fileSizeMb = (file.size / (1024 * 1024)).toFixed(2);
  const ok = confirm(
    `⚠️ DATABASE RESTORE WARNING\n\n` +
    `File: ${file.name} (${fileSizeMb} MB)\n\n` +
    `This will replace your active InTheCrack library database with the uploaded snapshot.\n` +
    `A safety rollback copy will be archived automatically.\n\n` +
    `Do you want to proceed with this restore?`
  );
  if (!ok) return;

  const dropzone = document.getElementById('dbRestoreDropzone');
  const progressBox = document.getElementById('dbRestoreProgressBox');
  const progressMsg = document.getElementById('dbRestoreProgressMsg');

  if (progressBox) progressBox.style.display = 'block';
  if (progressMsg) progressMsg.textContent = `Uploading & Restoring ${file.name} (${fileSizeMb} MB)...`;

  try {
    const res = await API.uploadAndRestoreDatabase(file);
    if (res && res.success) {
      if (progressMsg) progressMsg.textContent = '✓ Database Restored & Verified Successfully!';
      showToast(`Database successfully restored from ${file.name}! ✓`);
      if (typeof renderStorageHealth === 'function') renderStorageHealth();
      if (typeof loadStats === 'function') loadStats();
      await renderLocalSnapshotsList();
    }
  } catch (err) {
    alert('Database restore failed:\n' + err.message);
    if (progressMsg) progressMsg.textContent = '❌ Restore Failed: ' + err.message;
  } finally {
    setTimeout(() => {
      if (progressBox) progressBox.style.display = 'none';
      const fileInput = document.getElementById('dbRestoreFileInput');
      if (fileInput) fileInput.value = '';
    }, 4000);
  }
};

window.initDatabaseRestoreDropzone = function() {
  const dropzone = document.getElementById('dbRestoreDropzone');
  if (!dropzone || dropzone._dragInitialized) return;
  dropzone._dragInitialized = true;

  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.style.borderColor = 'var(--accent-gold)';
      dropzone.style.background = 'rgba(217, 119, 6, 0.1)';
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.style.borderColor = 'rgba(255, 255, 255, 0.18)';
      dropzone.style.background = 'rgba(0, 0, 0, 0.2)';
    }, false);
  });

  dropzone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files && files.length > 0) {
      handleDatabaseRestoreFile(files[0]);
    }
  }, false);
};

/* ==========================================================================
   Vault Health & Archival Gap Analysis Dashboard Functions
   ========================================================================== */
window.renderVaultHealthSettings = async function() {
  const container = document.getElementById('vaultHealthContainer');
  if (!container) return;

  container.innerHTML = `
    <div class="vh-loading-spinner" style="padding:60px 20px; text-align:center; color:var(--text-muted);">
      <div class="spinner" style="margin: 0 auto 16px auto; width:36px; height:36px; border:3px solid rgba(255,255,255,0.1); border-top-color:var(--accent-cyan); border-radius:50%; animation: spin 0.8s linear infinite;"></div>
      <p style="font-size:14px; font-weight:600; color:var(--text-main); margin-bottom:4px;">Analyzing Local Vault Health...</p>
      <p style="font-size:12px; color:var(--text-muted);">Benchmarking local media files against all 2,083 official catalog releases</p>
    </div>
  `;

  try {
    const data = await API.getVaultHealth();
    if (!data || !data.success) throw new Error(data?.error || 'Failed to fetch vault health report');

    window._vaultHealthData = data;
    window._vhCurrentFilter = 'all';

    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (data.coveragePct / 100) * circumference;

    const html = `
      <!-- Top Hero Archival Gauge Card -->
      <div class="vh-hero-card">
        <div class="vh-hero-gauge-wrap">
          <svg class="vh-hero-svg" viewBox="0 0 120 120" width="110" height="110">
            <circle class="vh-gauge-bg" cx="60" cy="60" r="${radius}" stroke-width="10" />
            <circle class="vh-gauge-progress" cx="60" cy="60" r="${radius}" stroke-width="10"
              stroke-dasharray="${circumference}" stroke-dashoffset="${strokeDashoffset}" stroke-linecap="round" />
          </svg>
          <div class="vh-hero-gauge-label">
            <span class="vh-hero-gauge-pct">${data.coveragePct}%</span>
            <span class="vh-hero-gauge-sub">ARCHIVED</span>
          </div>
        </div>

        <div class="vh-hero-info">
          <div class="vh-hero-tag">AUTHENTIC STUDIO METRICS</div>
          <h3 class="vh-hero-title">InTheCrack Vault Archival Health</h3>
          <p class="vh-hero-desc">
            Your local storage volume contains <strong>${data.vaultSetsCount.toLocaleString()}</strong> out of <strong>${data.officialCatalogCount.toLocaleString()}</strong> official studio catalog releases, representing <strong>${data.coveragePct}%</strong> complete vault coverage.
          </p>
          <div class="vh-hero-status-row">
            <span class="vh-hero-status-pill ${data.totalGapsCount === 0 ? 'perfect' : 'warning'}">
              ${data.totalGapsCount === 0 ? '✨ Vault 100% Complete & Synchronized' : `⚠️ ${data.totalGapsCount.toLocaleString()} Catalog Release Gaps Identified`}
            </span>
          </div>
        </div>
      </div>

      <!-- KPI Metrics Grid -->
      <div class="vh-kpi-grid">
        <div class="vh-kpi-card">
          <div class="vh-kpi-header">
            <span class="vh-kpi-icon">🏛️</span>
            <span class="vh-kpi-lbl">Official Catalog</span>
          </div>
          <div class="vh-kpi-val">${data.officialCatalogCount.toLocaleString()}</div>
          <div class="vh-kpi-sub">Total Releases (100% Benchmark)</div>
        </div>

        <div class="vh-kpi-card">
          <div class="vh-kpi-header">
            <span class="vh-kpi-icon">📁</span>
            <span class="vh-kpi-lbl">Vault Archived</span>
          </div>
          <div class="vh-kpi-val" style="color:var(--accent-cyan);">${data.vaultSetsCount.toLocaleString()}</div>
          <div class="vh-kpi-sub">${data.coveragePct}% Local Library Index</div>
        </div>

        <div class="vh-kpi-card">
          <div class="vh-kpi-header">
            <span class="vh-kpi-icon">⚠️</span>
            <span class="vh-kpi-lbl">Total Catalog Gaps</span>
          </div>
          <div class="vh-kpi-val" style="color:#fb7185;">${data.totalGapsCount.toLocaleString()}</div>
          <div class="vh-kpi-sub">Missing Sets &amp; Partial Media</div>
        </div>

        <div class="vh-kpi-card">
          <div class="vh-kpi-header">
            <span class="vh-kpi-icon">📽️</span>
            <span class="vh-kpi-lbl">Media Gap Types</span>
          </div>
          <div class="vh-kpi-breakdown">
            <span title="Unarchived Releases" style="color:#fb7185;"><strong>${data.unarchivedCount}</strong> Unarchived</span>
            <span title="Missing Video Files" style="color:#facc15;"><strong>${data.videoGapsCount}</strong> Video Gaps</span>
            <span title="Missing Photo Sets" style="color:#38bdf8;"><strong>${data.photoGapsCount}</strong> Photo Gaps</span>
          </div>
        </div>
      </div>

      <!-- Filter Toolbar & Gap Table Section -->
      <div class="vh-table-section">
        <div class="vh-table-header">
          <div>
            <h4 class="vh-table-title">Catalog Release Gap Breakdown</h4>
            <p class="vh-table-subtitle">Search, filter, and scrape official metadata for catalog releases missing from your local vault.</p>
          </div>

          <div class="vh-filter-toolbar">
            <div class="vh-search-wrap">
              <span class="vh-search-icon">🔍</span>
              <input type="text" id="vhSearchInput" placeholder="Filter by Set #, title, model..." oninput="window.filterVaultHealthGapList()">
            </div>

            <div class="vh-pill-filters">
              <button class="vh-filter-btn active" data-filter="all" onclick="window.setVaultHealthFilter('all')">
                All (${data.totalGapsCount})
              </button>
              <button class="vh-filter-btn" data-filter="unarchived" onclick="window.setVaultHealthFilter('unarchived')">
                Unarchived (${data.unarchivedCount})
              </button>
              <button class="vh-filter-btn" data-filter="video_gap" onclick="window.setVaultHealthFilter('video_gap')">
                Video Gaps (${data.videoGapsCount})
              </button>
              <button class="vh-filter-btn" data-filter="photo_gap" onclick="window.setVaultHealthFilter('photo_gap')">
                Photo Gaps (${data.photoGapsCount})
              </button>
            </div>
          </div>
        </div>

        <div id="vhGapListContainer" class="vh-gap-list-container">
          <!-- Rendered dynamically -->
        </div>
      </div>
    `;

    container.innerHTML = html;
    window.filterVaultHealthGapList();
  } catch (err) {
    console.error('renderVaultHealthSettings error:', err);
    container.innerHTML = `
      <div class="settings-card" style="padding:24px; text-align:center; color:#ef4444;">
        <p style="font-weight:700; margin-bottom:8px;">Failed to load Vault Health data</p>
        <p style="font-size:13px; color:var(--text-muted);">${err.message}</p>
        <button type="button" class="btn-primary" onclick="renderVaultHealthSettings()" style="margin-top:16px;">
          ↻ Retry Analysis
        </button>
      </div>
    `;
  }
};

window.setVaultHealthFilter = function(filter) {
  window._vhCurrentFilter = filter;
  document.querySelectorAll('.vh-filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-filter') === filter);
  });
  window.filterVaultHealthGapList();
};

window.filterVaultHealthGapList = function() {
  const listContainer = document.getElementById('vhGapListContainer');
  if (!listContainer || !window._vaultHealthData) return;

  const data = window._vaultHealthData;
  const filter = window._vhCurrentFilter || 'all';
  const searchInput = document.getElementById('vhSearchInput');
  const query = (searchInput ? searchInput.value : '').trim().toLowerCase();

  let items = data.missingSets || [];

  if (filter !== 'all') {
    items = items.filter(item => item.gap_type === filter);
  }

  if (query) {
    items = items.filter(item => {
      const setStr = `#${item.set_number} set ${item.set_number}`;
      const title = (item.title || '').toLowerCase();
      const model = (item.model_name || '').toLowerCase();
      const date = (item.release_date || '').toLowerCase();
      return setStr.includes(query) || title.includes(query) || model.includes(query) || date.includes(query);
    });
  }

  if (items.length === 0) {
    listContainer.innerHTML = `
      <div class="vh-empty-state" style="padding:40px 20px; text-align:center; color:var(--text-muted);">
        <span style="font-size:32px;">🎉</span>
        <p style="font-size:14px; font-weight:700; color:var(--text-main); margin-top:8px;">No Catalog Gaps Match Filter</p>
        <p style="font-size:12px; color:var(--text-muted); margin-top:4px;">No releases found matching your search term or active media filter.</p>
      </div>
    `;
    return;
  }

  const displayItems = items.slice(0, 100);

  let rowsHtml = displayItems.map(item => {
    let gapBadgeClass = 'vh-gap-unarchived';
    let gapIcon = '⚠️';
    if (item.gap_type === 'video_gap') {
      gapBadgeClass = 'vh-gap-video';
      gapIcon = '🎬';
    } else if (item.gap_type === 'photo_gap') {
      gapBadgeClass = 'vh-gap-photo';
      gapIcon = '📷';
    }

    return `
      <div class="vh-gap-row" data-set-num="${item.set_number}">
        <div class="vh-gap-thumb-wrap">
          <img src="${item.cover_image}" alt="Set #${item.set_number}" class="vh-gap-thumb" loading="lazy" onerror="this.onerror=null; this.src='/api/itc/cover/${item.set_number}';">
          <span class="vh-gap-num-badge">#${item.set_number}</span>
        </div>

        <div class="vh-gap-info">
          <div class="vh-gap-meta-row">
            <span class="vh-gap-pill ${gapBadgeClass}">${gapIcon} ${item.gap_label}</span>
            ${item.release_date ? `<span class="vh-gap-date">📅 ${item.release_date}</span>` : ''}
          </div>
          <h5 class="vh-gap-title">${item.title}</h5>
          <div class="vh-gap-sub">
            <span>Performer: <strong style="color:var(--text-main);">${item.model_name}</strong></span>
            ${item.photo_count ? `<span style="margin-left:8px;">• 📷 ${item.photo_count} photos</span>` : ''}
            ${item.video_duration ? `<span style="margin-left:8px;">• ⏱️ ${formatDuration(item.video_duration)}</span>` : ''}
          </div>
        </div>

        <div class="vh-gap-actions">
          <button type="button" class="btn-primary vh-action-btn" onclick="window.scrapeSingleSetFromHealthTab(${item.set_number}, this)" title="Scrape official InTheCrack metadata & synopses">
            ⚡ Scrape
          </button>
          <a href="${item.official_url}" target="_blank" rel="noopener noreferrer" class="btn-secondary vh-action-btn" title="View official set page on InTheCrack.com">
            🌐 Official Page
          </a>
          <button type="button" class="btn-secondary vh-action-btn" onclick="openMissingSetModal(${item.set_number})" title="View missing set detail dialog">
            📷 Details
          </button>
        </div>
      </div>
    `;
  }).join('');

  if (items.length > 100) {
    rowsHtml += `
      <div style="padding:14px; text-align:center; font-size:12px; color:var(--text-muted); border-top:1px solid var(--border-light);">
        Showing top 100 of ${items.length} matching gaps. Refine your search query above to pinpoint specific set numbers.
      </div>
    `;
  }

  listContainer.innerHTML = rowsHtml;
};

window.scrapeSingleSetFromHealthTab = async function(setNum, btnEl) {
  if (!setNum || !btnEl) return;
  const originalText = btnEl.innerHTML;
  btnEl.disabled = true;
  btnEl.innerHTML = `↻ Scraping...`;

  try {
    const res = await API.scrapeSetMetadata(setNum);
    showToast(`Successfully scraped official metadata for Set #${setNum}`);
    btnEl.innerHTML = `✓ Scraped`;
    btnEl.style.background = 'rgba(16, 185, 129, 0.2)';
    btnEl.style.color = '#34d399';
    btnEl.style.borderColor = 'rgba(16, 185, 129, 0.4)';
  } catch (err) {
    console.error('scrapeSingleSetFromHealthTab error:', err);
    showToast(`Failed to scrape Set #${setNum}: ` + err.message);
    btnEl.disabled = false;
    btnEl.innerHTML = originalText;
  }
};

/* ==========================================================================
   Shared Search Autocomplete Suggestions Engine
   (Performers, Releases, Tags, Locations, Years + Inline SVG Empty States)
   ========================================================================== */
const _searchSuggestionCache = new Map();
const _SEARCH_CACHE_TTL_MS = 60 * 1000;
const _facetCache = { ts: 0, tags: [], countries: [], locations: [], years: [] };
const _FACET_CACHE_TTL_MS = 5 * 60 * 1000;
const _DEFAULT_AUTOCOMPLETE_TAGS = [
  'solo', 'natural', 'outdoors', 'bedroom', 'lingerie',
  'lesbian', 'stockings', 'bikini', 'nude', 'feet',
  'glamour', '4k', 'hd', 'studio', 'beach', 'pool'
];
let _spotlightReqSeq = 0;
let _spotlightActiveIdx = -1;
const _RECENT_SEARCHES_KEY = 'cptjack_recent_searches_v1';
const _MAX_RECENT_SEARCHES = 8;

function getRecentSearches() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(_RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(entry => {
        if (typeof entry === 'string') return { query: entry.trim(), ts: 0 };
        if (entry && typeof entry.query === 'string') return { query: entry.query.trim(), ts: Number(entry.ts) || 0 };
        return null;
      })
      .filter(e => e && e.query.length > 0)
      .slice(0, _MAX_RECENT_SEARCHES);
  } catch (_) {
    return [];
  }
}

function saveRecentSearch(rawQuery) {
  const q = String(rawQuery || '').trim().slice(0, 120);
  if (!q) return getRecentSearches();
  try {
    if (typeof localStorage === 'undefined') return [];
    const existing = getRecentSearches().filter(e => e.query.toLowerCase() !== q.toLowerCase());
    const next = [{ query: q, ts: Date.now() }, ...existing].slice(0, _MAX_RECENT_SEARCHES);
    localStorage.setItem(_RECENT_SEARCHES_KEY, JSON.stringify(next));
    return next;
  } catch (_) {
    return [];
  }
}

function removeRecentSearch(rawQuery) {
  const target = String(rawQuery || '').trim().toLowerCase();
  if (!target) return getRecentSearches();
  try {
    if (typeof localStorage === 'undefined') return [];
    const next = getRecentSearches().filter(e => e.query.toLowerCase() !== target);
    localStorage.setItem(_RECENT_SEARCHES_KEY, JSON.stringify(next));
    return next;
  } catch (_) {
    return [];
  }
}

function clearRecentSearches() {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(_RECENT_SEARCHES_KEY);
  } catch (_) {}
}

function buildEmptySearchPanelHtml({
  idPrefix = 'emptyAc',
  includeQuickChips = true,
  footerHtml = ''
} = {}) {
  const recents = getRecentSearches();
  let idx = 0;
  let html = '';

  if (recents.length > 0) {
    html += `
      <div class="search-ac-group-title">
        <span>Recent Searches</span>
        <button type="button" class="search-ac-clear-all-btn" data-ac-clear-recent="1" aria-label="Clear all recent searches">Clear all</button>
      </div>
    `;
    html += recents.map(entry => {
      const optIdx = idx++;
      const q = entry.query;
      const href = `#/search?search=${encodeURIComponent(q)}`;
      return `
        <div class="search-ac-recent-row">
          <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="recent" data-ac-value="${escapeHtml(q)}" data-ac-href="${href}" href="${href}" class="search-ac-item search-ac-recent-item">
            <span class="search-ac-facet-icon" aria-hidden="true"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="8" cy="8" r="6"/><path d="M8 4.8V8l2.2 1.4"/></svg></span>
            <span class="search-ac-title">${escapeHtml(q)}</span>
            <span class="search-ac-badge">Recent</span>
          </a>
          <button type="button" class="search-ac-recent-remove" data-ac-remove-recent="${escapeHtml(q)}" aria-label="Remove ${escapeHtml(q)} from recent searches" title="Remove">&times;</button>
        </div>
      `;
    }).join('');
  }

  if (includeQuickChips) {
    const yearItems = (_facetCache.years && _facetCache.years.length > 0)
      ? [..._facetCache.years].sort((a, b) => Number(b.year) - Number(a.year)).slice(0, 3).map(y => String(y.year))
      : ['2026', '2025', '2024'];
    const locItems = (_facetCache.countries && _facetCache.countries.length > 0)
      ? _facetCache.countries.slice(0, 3).map(c => ({ type: 'country', value: String(c.country || c.name || '').trim() })).filter(x => x.value)
      : (_facetCache.locations && _facetCache.locations.length > 0)
        ? _facetCache.locations.slice(0, 3).map(l => ({ type: 'location', value: String(l.city || l.name || '').trim() })).filter(x => x.value)
        : [];
    const tagItems = (_facetCache.tags && _facetCache.tags.length > 0)
      ? _facetCache.tags.slice(0, 4).map(t => String(t.name || '').trim().toLowerCase()).filter(Boolean)
      : _DEFAULT_AUTOCOMPLETE_TAGS.slice(0, 4);

    const chips = [];
    for (const yr of yearItems) {
      const optIdx = idx++;
      const href = `#/search?year=${encodeURIComponent(yr)}`;
      chips.push(`<a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="year" data-ac-value="${escapeHtml(yr)}" data-ac-href="${href}" href="${href}" class="search-ac-item search-ac-quick-chip search-ac-quick-year">${escapeHtml(yr)}</a>`);
    }
    for (const loc of locItems) {
      const optIdx = idx++;
      const href = loc.type === 'country'
        ? `#/search?country=${encodeURIComponent(loc.value)}`
        : `#/search?search=${encodeURIComponent(loc.value)}`;
      chips.push(`<a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="${loc.type}" data-ac-value="${escapeHtml(loc.value)}" data-ac-href="${href}" href="${href}" class="search-ac-item search-ac-quick-chip search-ac-quick-loc">${escapeHtml(loc.value)}</a>`);
    }
    for (const tg of tagItems) {
      const optIdx = idx++;
      const href = `#/search?tags=${encodeURIComponent(tg)}`;
      chips.push(`<a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="tag" data-ac-value="${escapeHtml(tg)}" data-ac-href="${href}" href="${href}" class="search-ac-item search-ac-quick-chip search-ac-quick-tag">#${escapeHtml(tg)}</a>`);
    }
    if (chips.length > 0) {
      html += `<div class="search-ac-group-title" style="${html ? 'margin-top:6px;' : ''}"><span>Quick Discover</span><span>Years &bull; Locations &bull; Tags</span></div>`;
      html += `<div class="search-ac-quick-chips">${chips.join('')}</div>`;
    }
  }

  return html + footerHtml;
}

window.getRecentSearches = getRecentSearches;
window.saveRecentSearch = saveRecentSearch;
window.removeRecentSearch = removeRecentSearch;
window.clearRecentSearches = clearRecentSearches;
window.buildEmptySearchPanelHtml = buildEmptySearchPanelHtml;

function getSearchEmptyStateSvg(variant = 'search') {
  if (variant === 'error') {
    return `<svg class="search-empty-svg search-empty-svg-error" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="26" stroke="currentColor" stroke-width="2.5" stroke-opacity="0.35"/>
      <path d="M32 18v18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      <circle cx="32" cy="44" r="2.2" fill="currentColor"/>
    </svg>`;
  }
  if (variant === 'idle') {
    return `<svg class="search-empty-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="28" cy="28" r="16" stroke="currentColor" stroke-width="2.5" stroke-opacity="0.7"/>
      <path d="M40 40l13 13" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      <circle cx="23" cy="24" r="2" fill="currentColor" fill-opacity="0.8"/>
      <path d="M22 31c1.8 2 4 3 6 3s4.2-1 6-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-opacity="0.5"/>
    </svg>`;
  }
  return `<svg class="search-empty-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <circle cx="28" cy="28" r="16" stroke="currentColor" stroke-width="2.5" stroke-opacity="0.6"/>
    <path d="M40 40l13 13" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    <path d="M22 22l12 12M34 22L22 34" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-opacity="0.85"/>
  </svg>`;
}

function highlightSearchMatch(text, query) {
  const raw = String(text || '');
  const cleanQ = String(query || '').trim().replace(/^#/, '');
  if (!cleanQ) return escapeHtml(raw);

  const escapedRegex = cleanQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let re;
  try {
    re = new RegExp(`(${escapedRegex})`, 'ig');
  } catch (_) {
    return escapeHtml(raw);
  }

  let out = '';
  let lastIdx = 0;
  let match;
  while ((match = re.exec(raw)) !== null) {
    if (match[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    if (match.index > lastIdx) {
      out += escapeHtml(raw.slice(lastIdx, match.index));
    }
    out += `<mark class="search-ac-match">${escapeHtml(match[0])}</mark>`;
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < raw.length) {
    out += escapeHtml(raw.slice(lastIdx));
  }
  return out;
}

async function ensureSearchFacetsLoaded() {
  if (_facetCache.ts > 0 && (Date.now() - _facetCache.ts) < _FACET_CACHE_TTL_MS) {
    return _facetCache;
  }

  const safeFetchJson = async (url) => {
    try {
      if (typeof fetch !== 'function') return [];
      const res = await fetch(url);
      if (!res || !res.ok) return [];
      return await res.json();
    } catch (_) {
      return [];
    }
  };

  const [tagsRaw, countriesRaw, yearsRaw, locationsRaw] = await Promise.all([
    (window.API && typeof API.getTags === 'function')
      ? API.getTags().catch(() => [])
      : safeFetchJson('/api/tags'),
    (window.API && typeof API.getCountries === 'function')
      ? API.getCountries().catch(() => [])
      : safeFetchJson('/api/countries'),
    (window.API && typeof API.getYears === 'function')
      ? API.getYears().catch(() => [])
      : safeFetchJson('/api/years'),
    safeFetchJson('/api/locations')
  ]);

  const tagMap = new Map();
  const addTag = (t) => {
    const name = typeof t === 'string' ? t : (t && (t.name || t.tag));
    if (!name) return;
    const key = String(name).trim().toLowerCase();
    if (!key) return;
    const count = typeof t === 'object' && t ? (t.count || t.sets_count || 0) : 0;
    if (!tagMap.has(key) || count > tagMap.get(key).count) {
      tagMap.set(key, { name: key, count });
    }
  };
  (Array.isArray(tagsRaw) ? tagsRaw : []).forEach(addTag);
  _DEFAULT_AUTOCOMPLETE_TAGS.forEach(addTag);

  _facetCache.tags = Array.from(tagMap.values());
  _facetCache.countries = Array.isArray(countriesRaw) ? countriesRaw : [];
  _facetCache.years = Array.isArray(yearsRaw) ? yearsRaw : [];
  _facetCache.locations = Array.isArray(locationsRaw) ? locationsRaw : [];
  _facetCache.ts = Date.now();
  return _facetCache;
}

function matchSearchFacets(rawQuery, facets, sets = [], { tagLimit = 4, locationLimit = 4, yearLimit = 3 } = {}) {
  const qRaw = String(rawQuery || '').trim().toLowerCase();
  const qNoHash = qRaw.replace(/^#/, '');
  if (!qNoHash) return { tags: [], locations: [], years: [] };

  const tags = (facets.tags || [])
    .filter(t => String((t && t.name) || '').toLowerCase().includes(qNoHash))
    .sort((a, b) => (b.count || 0) - (a.count || 0) || a.name.localeCompare(b.name))
    .slice(0, tagLimit);

  const seenLoc = new Set();
  const locations = [];
  const pushLoc = (loc) => {
    if (!loc || !loc.label) return;
    const key = loc.label.toLowerCase();
    if (seenLoc.has(key)) return;
    seenLoc.add(key);
    locations.push(loc);
  };

  for (const c of (facets.countries || [])) {
    const label = String(c.country || c.name || '').trim();
    if (!label) continue;
    if (label.toLowerCase().includes(qNoHash)) {
      pushLoc({
        kind: 'country',
        value: label,
        label,
        meta: c.count ? `${c.count} performers` : 'Country',
        flag: c.flag || ''
      });
    }
  }

  for (const l of (facets.locations || [])) {
    const name = String(l.name || l.city || '').trim();
    const country = String(l.country || '').trim();
    const aliases = Array.isArray(l.aliases) ? l.aliases : [];
    const matched = name.toLowerCase().includes(qNoHash)
      || country.toLowerCase().includes(qNoHash)
      || aliases.some(a => String(a).toLowerCase().includes(qNoHash));
    if (matched && name) {
      pushLoc({
        kind: 'location',
        value: l.city || name,
        label: name,
        meta: country || (l.catalogCount ? `${l.catalogCount} releases` : 'Location'),
        flag: l.flag || ''
      });
    }
  }

  for (const s of sets) {
    if (s && s.shoot_location && String(s.shoot_location).toLowerCase().includes(qNoHash)) {
      const label = String(s.shoot_location).trim();
      pushLoc({ kind: 'location', value: label, label, meta: 'Shoot location', flag: '' });
    }
  }

  const years = (facets.years || [])
    .filter(y => String(y.year || '').includes(qNoHash))
    .sort((a, b) => Number(b.year) - Number(a.year))
    .slice(0, yearLimit)
    .map(y => ({
      year: String(y.year),
      count: y.count || y.catalog_count || y.sets_count || 0
    }));

  if (years.length === 0 && /^(199\d|20[0-3]\d)$/.test(qNoHash)) {
    years.push({ year: qNoHash, count: 0 });
  }

  return {
    tags,
    locations: locations.slice(0, locationLimit),
    years
  };
}

function extractReleaseYear(item) {
  if (!item) return '';
  const raw = String(item.release_year || item.year || item.release_date || item.date || item.shoot_date || '').trim();
  const m = raw.match(/\b(19\d{2}|20\d{2})\b/);
  return m ? m[1] : '';
}

async function fetchSearchSuggestions(rawQuery, { modelLimit = 5, setLimit = 6, tagLimit = 4, locationLimit = 4, yearLimit = 3 } = {}) {
  const q = String(rawQuery || '').trim();
  if (!q) return { models: [], sets: [], tags: [], locations: [], years: [] };

  const qNoHash = q.replace(/^#/, '').trim();
  const isYearQuery = /^(199\d|20[0-3]\d)$/.test(qNoHash);

  const cacheKey = `${q.toLowerCase()}|${modelLimit}|${setLimit}|${tagLimit}|${locationLimit}|${yearLimit}`;
  const cached = _searchSuggestionCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < _SEARCH_CACHE_TTL_MS) {
    return cached.data;
  }

  const [modelsRes, setsRes, facets] = await Promise.all([
    (window.API && typeof API.getModels === 'function')
      ? API.getModels({ search: q, limit: modelLimit }).catch(() => [])
      : Promise.resolve([]),
    (window.API && typeof API.getSets === 'function')
      ? API.getSets(isYearQuery ? { year: qNoHash, limit: setLimit } : { search: q, limit: setLimit }).catch(() => [])
      : Promise.resolve([]),
    ensureSearchFacetsLoaded()
  ]);

  let models = Array.isArray(modelsRes) ? modelsRes : (modelsRes?.models || []);
  let sets = Array.isArray(setsRes) ? setsRes : (setsRes?.sets || []);

  // Merge/fallback to unified catalog when local DB has no/few matching sets or for 4-digit year queries
  const seenSetKeys = new Set(sets.map(s => String(s?.slug || s?.id || s?.set_number || '').toLowerCase()).filter(Boolean));
  const pushUniqueSets = (incoming) => {
    for (const s of incoming) {
      const key = String(s?.slug || s?.id || s?.set_number || '').toLowerCase();
      if (!key || seenSetKeys.has(key)) continue;
      seenSetKeys.add(key);
      sets.push(s);
    }
  };

  if (window.API && typeof API.getUnifiedSets === 'function' && (sets.length === 0 || (isYearQuery && sets.length < setLimit))) {
    try {
      const unifiedRes = await API.getUnifiedSets(
        isYearQuery ? { year: qNoHash, limit: setLimit } : { search: q, limit: setLimit }
      );
      const unifiedSets = Array.isArray(unifiedRes) ? unifiedRes : (unifiedRes?.sets || []);
      if (sets.length === 0) {
        sets = unifiedSets;
      } else {
        pushUniqueSets(unifiedSets);
      }
    } catch (_) {}
  }

  const matchedFacets = matchSearchFacets(q, facets, sets, { tagLimit, locationLimit, yearLimit });

  const data = {
    models: models.slice(0, modelLimit),
    sets: sets.slice(0, setLimit),
    tags: matchedFacets.tags,
    locations: matchedFacets.locations,
    years: matchedFacets.years
  };

  if (_searchSuggestionCache.size >= 30) {
    const oldestKey = _searchSuggestionCache.keys().next().value;
    if (oldestKey !== undefined) _searchSuggestionCache.delete(oldestKey);
  }
  _searchSuggestionCache.set(cacheKey, { ts: Date.now(), data });
  return data;
}

function buildSearchAutocompleteHtml(query, models, sets, {
  idPrefix = 'acOpt',
  onPickAttr = '',
  footerHtml = '',
  tags = [],
  locations = [],
  years = []
} = {}) {
  let idx = 0;
  let html = '';

  if (models.length > 0) {
    html += `<div class="search-ac-group-title"><span>Performers &amp; Models</span><span>${models.length}</span></div>`;
    html += models.map(m => {
      const optIdx = idx++;
      const slug = encodeURIComponent(m.slug || '');
      const mSlug = String(m.slug || '').trim().toLowerCase();
      const mName = String(m.name || '').trim().toLowerCase();
      const count = m.set_count !== undefined ? m.set_count : (m.sets_count || 0);
      const avatar = escapeHtml(m.avatar_url || m.avatar_image || '/assets/demo/cover.webp');
      const matchedSets = (sets || []).filter(s => {
        if (!s) return false;
        const sSlug = String(s.model_slug || '').trim().toLowerCase();
        const sName = String(s.model_name || '').trim().toLowerCase();
        return (mSlug && sSlug === mSlug) || (mName && sName === mName);
      });
      const yearNums = matchedSets
        .map(s => Number(extractReleaseYear(s)))
        .filter(n => Number.isFinite(n) && n >= 1990 && n <= 2039);
      let yearRange = '';
      if (yearNums.length > 0) {
        const minY = Math.min(...yearNums);
        const maxY = Math.max(...yearNums);
        yearRange = minY === maxY ? String(minY) : `${minY}–${maxY}`;
      } else if (m.active_years || m.release_year || m.year) {
        yearRange = String(m.active_years || m.release_year || m.year).trim();
      }
      const shootLocs = [];
      const seenLocs = new Set();
      for (const s of matchedSets) {
        const loc = String(s.shoot_location || s.location || s.city || '').trim();
        if (!loc) continue;
        const key = loc.toLowerCase();
        if (seenLocs.has(key)) continue;
        seenLocs.add(key);
        shootLocs.push(loc);
        if (shootLocs.length >= 2) break;
      }
      const locLabel = shootLocs.length > 0
        ? shootLocs.join(' • ')
        : String(m.shoot_location || m.country || '').trim();
      return `
        <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="link" data-ac-href="#/models/${slug}"${yearRange ? ` data-ac-year="${escapeHtml(yearRange)}"` : ''}${locLabel ? ` data-ac-location="${escapeHtml(locLabel)}"` : ''} href="#/models/${slug}" ${onPickAttr} class="search-ac-item">
          <img src="${avatar}" alt="${escapeHtml(m.name)}" class="search-ac-thumb search-ac-thumb-circle" loading="lazy" onerror="this.onerror=null; this.src='/assets/demo/cover.webp';">
          <div class="search-ac-info">
            <div class="search-ac-title">${highlightSearchMatch(m.name, query)}</div>
            <div class="search-ac-sub">
              <span>${count} ${count === 1 ? 'set' : 'sets'}</span>
              ${m.total_video_duration > 0 ? `<span>• ${formatDuration(m.total_video_duration)}</span>` : ''}
              ${yearRange ? `<span class="search-ac-meta-pill search-ac-meta-year" title="Release years"><svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M5 1.8v2.4M11 1.8v2.4M2 6.5h12"/></svg>${highlightSearchMatch(yearRange, query)}</span>` : ''}
              ${locLabel ? `<span class="search-ac-meta-pill search-ac-meta-loc" title="${shootLocs.length > 0 ? 'Shooting locations' : 'Country'}"><svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 14.2s4.5-3.9 4.5-7.4a4.5 4.5 0 1 0-9 0c0 3.5 4.5 7.4 4.5 7.4z"/><circle cx="8" cy="6.8" r="1.6"/></svg>${highlightSearchMatch(locLabel, query)}</span>` : ''}
            </div>
          </div>
          <span class="search-ac-badge search-ac-badge-performer">Performer</span>
        </a>
      `;
    }).join('');
  }

  if (sets.length > 0) {
    html += `<div class="search-ac-group-title" style="${html ? 'margin-top:6px;' : ''}"><span>Releases &amp; Sets</span><span>${sets.length}</span></div>`;
    html += sets.map(s => {
      const optIdx = idx++;
      const slug = encodeURIComponent(s.slug || '');
      const cover = escapeHtml(s.cover_image || '/assets/demo/cover.webp');
      const fallback = `/api/itc/cover/${encodeURIComponent(s.set_number || 1)}`;
      const typeLabel = s.type === 'hybrid'
        ? 'Hybrid'
        : s.type === 'video'
          ? 'Video'
          : 'Photo Set';
      const badgeText = s.is_missing ? 'Catalog' : (s.type === 'hybrid' ? 'Hybrid' : s.type === 'video' ? 'Video' : 'Photo');
      const badgeClass = s.is_missing ? 'search-ac-badge search-ac-badge-catalog' : 'search-ac-badge';
      const releaseYear = extractReleaseYear(s);
      const shootLocation = String(s.shoot_location || s.location || s.city || '').trim();
      return `
        <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="link" data-ac-href="#/sets/${slug}"${releaseYear ? ` data-ac-year="${escapeHtml(releaseYear)}"` : ''}${shootLocation ? ` data-ac-location="${escapeHtml(shootLocation)}"` : ''} href="#/sets/${slug}" ${onPickAttr} class="search-ac-item">
          <img src="${cover}" alt="${escapeHtml(s.title)}" class="search-ac-thumb" loading="lazy" onerror="this.onerror=null; this.src='${fallback}';">
          <div class="search-ac-info">
            <div class="search-ac-title">
              ${s.set_number ? `<strong class="search-ac-num">#${highlightSearchMatch(String(s.set_number), query)}</strong> ` : ''}${highlightSearchMatch(s.title, query)}
            </div>
            <div class="search-ac-sub">
              <span>${typeLabel}</span>
              ${s.video_duration > 0 ? `<span>• ${formatDuration(s.video_duration)}</span>` : ''}
              ${releaseYear ? `<span class="search-ac-meta-pill search-ac-meta-year" title="Release year${s.release_date ? ` (${escapeHtml(formatDate(s.release_date))})` : ''}"><svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M5 1.8v2.4M11 1.8v2.4M2 6.5h12"/></svg>${highlightSearchMatch(releaseYear, query)}</span>` : (s.release_date ? `<span>• ${escapeHtml(formatDate(s.release_date))}</span>` : '')}
              ${shootLocation ? `<span class="search-ac-meta-pill search-ac-meta-loc" title="Shooting location"><svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 14.2s4.5-3.9 4.5-7.4a4.5 4.5 0 1 0-9 0c0 3.5 4.5 7.4 4.5 7.4z"/><circle cx="8" cy="6.8" r="1.6"/></svg>${highlightSearchMatch(shootLocation, query)}</span>` : ''}
            </div>
          </div>
          <span class="${badgeClass}">${badgeText}</span>
        </a>
      `;
    }).join('');
  }

  if (tags.length > 0) {
    html += `<div class="search-ac-group-title" style="${html ? 'margin-top:6px;' : ''}"><span>Tags</span><span>${tags.length}</span></div>`;
    html += `<div class="search-ac-chip-grid">` + tags.map(t => {
      const optIdx = idx++;
      const tagVal = String(t.name || '').toLowerCase();
      const href = `#/search?tags=${encodeURIComponent(tagVal)}`;
      return `
        <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="tag" data-ac-value="${escapeHtml(tagVal)}" data-ac-href="${href}" href="${href}" ${onPickAttr} class="search-ac-item search-ac-facet-item">
          <span class="search-ac-facet-icon" aria-hidden="true">#</span>
          <span class="search-ac-title">${highlightSearchMatch(tagVal, query)}</span>
          ${t.count > 0 ? `<span class="search-ac-count">${Number(t.count)}</span>` : ''}
          <span class="search-ac-badge search-ac-badge-tag">Tag</span>
        </a>
      `;
    }).join('') + `</div>`;
  }

  if (locations.length > 0) {
    html += `<div class="search-ac-group-title" style="${html ? 'margin-top:6px;' : ''}"><span>Locations</span><span>${locations.length}</span></div>`;
    html += locations.map(loc => {
      const optIdx = idx++;
      const isCountry = loc.kind === 'country';
      const href = isCountry
        ? `#/search?country=${encodeURIComponent(loc.value)}`
        : `#/search?search=${encodeURIComponent(loc.value)}`;
      const flagPrefix = loc.flag ? `${escapeHtml(loc.flag)} ` : '';
      return `
        <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="${isCountry ? 'country' : 'location'}" data-ac-value="${escapeHtml(loc.value)}" data-ac-href="${href}" href="${href}" ${onPickAttr} class="search-ac-item search-ac-facet-item">
          <span class="search-ac-facet-icon" aria-hidden="true"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 18s6-5.1 6-9.5a6 6 0 1 0-12 0C4 12.9 10 18 10 18z"/><circle cx="10" cy="8.5" r="2.2"/></svg></span>
          <div class="search-ac-info">
            <div class="search-ac-title">${flagPrefix}${highlightSearchMatch(loc.label, query)}</div>
            <div class="search-ac-sub"><span>${escapeHtml(loc.meta || (isCountry ? 'Country' : 'Location'))}</span></div>
          </div>
          <span class="search-ac-badge search-ac-badge-location">${isCountry ? 'Country' : 'Location'}</span>
        </a>
      `;
    }).join('');
  }

  if (years.length > 0) {
    html += `<div class="search-ac-group-title" style="${html ? 'margin-top:6px;' : ''}"><span>Years</span><span>${years.length}</span></div>`;
    html += `<div class="search-ac-chip-grid">` + years.map(y => {
      const optIdx = idx++;
      const yr = String(y.year || '');
      const href = `#/search?year=${encodeURIComponent(yr)}`;
      return `
        <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="year" data-ac-value="${escapeHtml(yr)}" data-ac-href="${href}" href="${href}" ${onPickAttr} class="search-ac-item search-ac-facet-item">
          <span class="search-ac-facet-icon" aria-hidden="true"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4.5" width="14" height="12.5" rx="2"/><path d="M3 8.5h14M7 2.5v3M13 2.5v3"/></svg></span>
          <span class="search-ac-title">${highlightSearchMatch(yr, query)}</span>
          ${y.count > 0 ? `<span class="search-ac-count">${Number(y.count)}</span>` : ''}
          <span class="search-ac-badge search-ac-badge-year">Year</span>
        </a>
      `;
    }).join('') + `</div>`;
  }

  return html + footerHtml;
}

window.fetchSearchSuggestions = fetchSearchSuggestions;
window.highlightSearchMatch = highlightSearchMatch;
window.buildSearchAutocompleteHtml = buildSearchAutocompleteHtml;
window.getSearchEmptyStateSvg = getSearchEmptyStateSvg;
window.matchSearchFacets = matchSearchFacets;

function attachHeaderSearchAutocomplete() {
  if (typeof document === 'undefined') return;
  const inputEl = document.getElementById('searchInput');
  if (!inputEl || String(inputEl.type || '').toLowerCase() === 'hidden') return;
  if (inputEl.dataset.acWired === '1') return;
  const hostBox = inputEl.closest('.search-box') || inputEl.parentElement;
  if (!hostBox) return;
  inputEl.dataset.acWired = '1';
  hostBox.classList.add('search-ac-host');

  let acEl = document.getElementById('headerSearchAutocomplete');
  if (!acEl) {
    acEl = document.createElement('div');
    acEl.id = 'headerSearchAutocomplete';
    acEl.className = 'search-ac-dropdown';
    acEl.setAttribute('role', 'listbox');
    acEl.setAttribute('aria-label', 'Search suggestions with release years and shooting locations');
    acEl.hidden = true;
    hostBox.appendChild(acEl);
  }

  inputEl.setAttribute('role', 'combobox');
  inputEl.setAttribute('aria-autocomplete', 'list');
  inputEl.setAttribute('aria-expanded', 'false');
  inputEl.setAttribute('aria-controls', acEl.id);
  inputEl.setAttribute('aria-haspopup', 'listbox');

  let reqSeq = 0;
  let activeIdx = -1;
  let timer = null;

  const close = () => {
    acEl.hidden = true;
    activeIdx = -1;
    inputEl.setAttribute('aria-expanded', 'false');
    inputEl.removeAttribute('aria-activedescendant');
  };

  const setActive = (nextIdx) => {
    const opts = Array.from(acEl.querySelectorAll('.search-ac-item[data-ac-idx]'));
    if (!opts.length) {
      activeIdx = -1;
      inputEl.removeAttribute('aria-activedescendant');
      return;
    }
    const wrapped = ((nextIdx % opts.length) + opts.length) % opts.length;
    activeIdx = wrapped;
    opts.forEach((el, i) => {
      const isAct = i === wrapped;
      el.classList.toggle('active', isAct);
      el.setAttribute('aria-selected', isAct ? 'true' : 'false');
      if (isAct) {
        inputEl.setAttribute('aria-activedescendant', el.id);
        if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
      }
    });
  };

  const render = async (rawQuery) => {
    const q = String(rawQuery || '').trim();
    if (!q) {
      renderEmpty();
      return;
    }
    const reqId = ++reqSeq;
    activeIdx = -1;
    acEl.innerHTML = '<div class="search-ac-status">Searching sets, performers, years &amp; locations...</div>';
    acEl.hidden = false;
    inputEl.setAttribute('aria-expanded', 'true');

    try {
      const { models, sets, tags, locations, years } = await fetchSearchSuggestions(q, {
        modelLimit: 4,
        setLimit: 6,
        tagLimit: 4,
        locationLimit: 4,
        yearLimit: 3
      });
      if (reqId !== reqSeq) return;
      if (!models.length && !sets.length && !tags.length && !locations.length && !years.length) {
        acEl.innerHTML = `<div class="search-empty-state search-empty-state-compact">${getSearchEmptyStateSvg('empty')}<div class="search-empty-title">No instant matches</div><div class="search-empty-desc">No matches for "<strong>${escapeHtml(q)}</strong>".</div></div>`;
        return;
      }
      const footerHtml = `<div class="search-ac-footer"><span><kbd class="search-ac-kbd">↑↓</kbd> Navigate • <kbd class="search-ac-kbd">↵</kbd> Open • <kbd class="search-ac-kbd">Esc</kbd> Dismiss</span><a href="#/search?search=${encodeURIComponent(q)}" class="search-ac-footer-btn">All results &rarr;</a></div>`;
      acEl.innerHTML = buildSearchAutocompleteHtml(q, models, sets, {
        idPrefix: 'hdrAcOpt',
        footerHtml,
        tags,
        locations,
        years
      });
      acEl.querySelectorAll('.search-ac-item[data-ac-idx]').forEach((item) => {
        item.addEventListener('mouseenter', () => {
          const i = parseInt(item.getAttribute('data-ac-idx'), 10);
          if (!isNaN(i)) setActive(i);
        });
        item.addEventListener('click', () => {
          const val = item.getAttribute('data-ac-value') || inputEl.value.trim();
          if (val) saveRecentSearch(val);
          close();
        });
      });
      const footerLink = acEl.querySelector('.search-ac-footer-btn');
      if (footerLink) footerLink.addEventListener('click', () => close());
    } catch (_) {
      if (reqId !== reqSeq) return;
      acEl.innerHTML = `<div class="search-empty-state search-empty-state-compact">${getSearchEmptyStateSvg('error')}<div class="search-empty-title">Search unavailable</div><div class="search-empty-desc">Could not load suggestions.</div></div>`;
    }
  };

  inputEl.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => render(inputEl.value), 160);
  });
  const renderEmpty = async () => {
    const reqId = ++reqSeq;
    activeIdx = -1;
    await ensureSearchFacetsLoaded().catch(() => {});
    if (reqId !== reqSeq || String(inputEl.value || '').trim()) return;
    const footerHtml = '<div class="search-ac-footer"><span><kbd class="search-ac-kbd">↑↓</kbd> Navigate • <kbd class="search-ac-kbd">↵</kbd> Open • <kbd class="search-ac-kbd">Esc</kbd> Dismiss</span><a href="#/search" class="search-ac-footer-btn">Full search &rarr;</a></div>';
    acEl.innerHTML = buildEmptySearchPanelHtml({ idPrefix: 'hdrEmptyOpt', footerHtml });
    acEl.hidden = false;
    inputEl.setAttribute('aria-expanded', 'true');
    acEl.querySelectorAll('.search-ac-item[data-ac-idx]').forEach((item) => {
      item.addEventListener('mouseenter', () => {
        const i = parseInt(item.getAttribute('data-ac-idx'), 10);
        if (!isNaN(i)) setActive(i);
      });
      item.addEventListener('click', () => {
        const val = item.getAttribute('data-ac-value') || '';
        if (val) saveRecentSearch(val);
        close();
      });
    });
    const clearBtn = acEl.querySelector('[data-ac-clear-recent]');
    if (clearBtn) {
      clearBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        clearRecentSearches();
        renderEmpty();
      });
    }
    acEl.querySelectorAll('[data-ac-remove-recent]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        removeRecentSearch(btn.getAttribute('data-ac-remove-recent'));
        renderEmpty();
      });
    });
    const footerLink = acEl.querySelector('.search-ac-footer-btn');
    if (footerLink) footerLink.addEventListener('click', () => close());
  };

  inputEl.addEventListener('focus', () => {
    if (String(inputEl.value || '').trim()) {
      render(inputEl.value);
    } else {
      renderEmpty();
    }
  });
  inputEl.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      close();
    } else if (ev.key === 'ArrowDown' && !acEl.hidden) {
      ev.preventDefault();
      setActive(activeIdx + 1);
    } else if (ev.key === 'ArrowUp' && !acEl.hidden) {
      ev.preventDefault();
      setActive(activeIdx - 1);
    } else if (ev.key === 'Enter') {
      if (!acEl.hidden && activeIdx >= 0) {
        const opts = acEl.querySelectorAll('.search-ac-item[data-ac-idx]');
        const active = opts[activeIdx];
        if (active && active.getAttribute('data-ac-href')) {
          ev.preventDefault();
          const val = active.getAttribute('data-ac-value') || inputEl.value.trim();
          if (val) saveRecentSearch(val);
          window.location.hash = active.getAttribute('data-ac-href');
          close();
          return;
        }
      }
      if (inputEl.value.trim()) saveRecentSearch(inputEl.value.trim());
    }
  });
  document.addEventListener('click', (ev) => {
    if (!hostBox.contains(ev.target)) close();
  });
}

window.attachHeaderSearchAutocomplete = attachHeaderSearchAutocomplete;
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachHeaderSearchAutocomplete);
  } else {
    attachHeaderSearchAutocomplete();
  }
}

/* ==========================================================================
   Spotlight Quick Search Modal (Ctrl+K / Cmd+K / 'S')
   ========================================================================== */
function updateSpotlightActiveOption(container, input, newIdx) {
  const options = Array.from(container.querySelectorAll('.search-ac-item[data-ac-idx]'));
  if (options.length === 0) {
    _spotlightActiveIdx = -1;
    input.removeAttribute('aria-activedescendant');
    return;
  }
  const wrapped = ((newIdx % options.length) + options.length) % options.length;
  _spotlightActiveIdx = wrapped;
  options.forEach((el, i) => {
    const isActive = i === wrapped;
    el.classList.toggle('active', isActive);
    el.setAttribute('aria-selected', isActive ? 'true' : 'false');
    if (isActive) {
      input.setAttribute('aria-activedescendant', el.id);
      if (typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'nearest' });
      }
    }
  });
}

window.openSpotlightSearch = function() {
  const modal = document.getElementById('spotlightModal');
  const input = document.getElementById('spotlightSearchInput');
  if (!modal || !input) return;

  modal.style.display = 'flex';
  input.value = '';
  _spotlightActiveIdx = -1;
  input.removeAttribute('aria-activedescendant');
  input.focus();

  if (!input.dataset.spotlightBound) {
    input.dataset.spotlightBound = '1';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', 'spotlightResults');
    let debounceTimer = null;

    input.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      _spotlightActiveIdx = -1;
      debounceTimer = setTimeout(() => {
        window.renderSpotlightResults(input.value.trim());
      }, 140);
    });

    input.addEventListener('keydown', (e) => {
      const resultsEl = document.getElementById('spotlightResults');
      const options = resultsEl ? Array.from(resultsEl.querySelectorAll('.search-ac-item[data-ac-idx]')) : [];
      if (e.key === 'ArrowDown' && options.length > 0 && resultsEl) {
        e.preventDefault();
        updateSpotlightActiveOption(resultsEl, input, _spotlightActiveIdx + 1);
      } else if (e.key === 'ArrowUp' && options.length > 0 && resultsEl) {
        e.preventDefault();
        updateSpotlightActiveOption(resultsEl, input, _spotlightActiveIdx <= 0 ? options.length - 1 : _spotlightActiveIdx - 1);
      } else if (e.key === 'Enter') {
        const activeEl = (_spotlightActiveIdx >= 0 && options[_spotlightActiveIdx]) ? options[_spotlightActiveIdx] : null;
        if (activeEl) {
          e.preventDefault();
          const href = activeEl.getAttribute('data-ac-href');
          window.closeSpotlightSearch();
          if (href) window.location.hash = href;
          return;
        }
        const q = input.value.trim();
        window.closeSpotlightSearch();
        window.location.hash = q ? `#/search?search=${encodeURIComponent(q)}` : `#/search`;
      } else if (e.key === 'Escape') {
        window.closeSpotlightSearch();
      }
    });
  }

  window.renderSpotlightResults('');
};

window.closeSpotlightSearch = function() {
  const modal = document.getElementById('spotlightModal');
  if (modal) modal.style.display = 'none';
  _spotlightActiveIdx = -1;
};

window.renderSpotlightResults = async function(rawQuery) {
  const container = document.getElementById('spotlightResults');
  if (!container) return;

  const q = (rawQuery || '').trim();
  _spotlightActiveIdx = -1;
  const reqId = ++_spotlightReqSeq;

  if (!q) {
    await ensureSearchFacetsLoaded().catch(() => {});
    if (reqId !== _spotlightReqSeq) return;
    const recents = getRecentSearches();
    const hintsHtml = `
      <div class="spotlight-hints">
        <span><kbd class="search-ac-kbd">↑↓</kbd> Navigate • <kbd class="search-ac-kbd">↵</kbd> Open</span>
        <span><kbd class="search-ac-kbd">Esc</kbd> Close</span>
      </div>
    `;
    const emptyHeader = recents.length === 0
      ? `<div class="search-empty-state search-empty-state-compact" style="padding: 16px 12px 10px;">
          ${getSearchEmptyStateSvg('idle')}
          <div class="search-empty-title">Quick Vault Search</div>
          <div class="search-empty-desc">Type a set number (e.g. <strong>#2096</strong>), performer, tag, location, or year.</div>
        </div>`
      : '';
    container.setAttribute('role', 'listbox');
    container.innerHTML = emptyHeader + buildEmptySearchPanelHtml({
      idPrefix: 'spotlightEmptyOpt',
      includeQuickChips: true,
      footerHtml: hintsHtml
    });
    container.querySelectorAll('.search-ac-item[data-ac-idx]').forEach((item) => {
      item.addEventListener('click', () => {
        const val = item.getAttribute('data-ac-value') || '';
        if (val) saveRecentSearch(val);
        closeSpotlightSearch();
      });
    });
    const clearBtn = container.querySelector('[data-ac-clear-recent]');
    if (clearBtn) {
      clearBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        clearRecentSearches();
        window.renderSpotlightResults('');
      });
    }
    container.querySelectorAll('[data-ac-remove-recent]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        removeRecentSearch(btn.getAttribute('data-ac-remove-recent'));
        window.renderSpotlightResults('');
      });
    });
    return;
  }

  container.innerHTML = `<div class="loader-container" style="padding: 20px;"><div class="spinner"></div></div>`;

  try {
    const { models, sets, tags, locations, years } = await fetchSearchSuggestions(q, {
      modelLimit: 4,
      setLimit: 6,
      tagLimit: 4,
      locationLimit: 4,
      yearLimit: 3
    });
    if (reqId !== _spotlightReqSeq) return;

    if (sets.length === 0 && models.length === 0 && tags.length === 0 && locations.length === 0 && years.length === 0) {
      container.innerHTML = `
        <div class="search-empty-state search-empty-state-compact">
          ${getSearchEmptyStateSvg('empty')}
          <div class="search-empty-title">No instant matches</div>
          <div class="search-empty-desc">Nothing matched "<strong>${escapeHtml(q)}</strong>".</div>
          <div style="margin-top: 12px;">
            <a href="#/search?search=${encodeURIComponent(q)}" onclick="closeSpotlightSearch()" class="btn-primary" style="display:inline-block; padding:6px 14px; font-size:12px; border-radius:6px; text-decoration:none;">
              Try Multi-Level Faceted Search &rarr;
            </a>
          </div>
        </div>
      `;
      return;
    }

    const footerHtml = `
      <div class="search-ac-footer">
        <span><kbd class="search-ac-kbd">↑↓</kbd> Select • <kbd class="search-ac-kbd">↵</kbd> Open</span>
        <a href="#/search?search=${encodeURIComponent(q)}" onclick="closeSpotlightSearch()" class="search-ac-footer-btn">
          See all matches in Search &rarr;
        </a>
      </div>
    `;

    container.setAttribute('role', 'listbox');
    container.innerHTML = buildSearchAutocompleteHtml(q, models, sets, {
      idPrefix: 'spotlightOpt',
      onPickAttr: 'onclick="saveRecentSearch(document.getElementById(\'spotlightInput\')?.value || this.getAttribute(\'data-ac-value\') || \'\'); closeSpotlightSearch()"',
      footerHtml,
      tags,
      locations,
      years
    });
  } catch (err) {
    if (reqId !== _spotlightReqSeq) return;
    console.error('Spotlight search error:', err);
    container.innerHTML = `
      <div class="search-empty-state search-empty-state-compact">
        ${getSearchEmptyStateSvg('error')}
        <div class="search-empty-title">Search unavailable</div>
        <div class="search-empty-desc">Failed to search studio vault.</div>
      </div>
    `;
  }
};

/* ==========================================================================
   Advanced Multi-Level Search View (#/search)
   ========================================================================== */
window.renderAdvancedSearch = async function(container, urlParams) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Opening Advanced Search &amp; Multi-Level Filter Center...</p></div>';

  const initialSearch = urlParams?.get('search') || urlParams?.get('q') || '';
  const initialType = urlParams?.get('type') || 'all';
  const initialRes = urlParams?.get('resolution') || urlParams?.get('res') || 'all';
  const initialEra = urlParams?.get('era') || 'all';
  const initialYear = urlParams?.get('year') || 'all';
  const initialCountry = urlParams?.get('country') || 'all';
  const initialSort = urlParams?.get('sort') || 'newest';
  const rawTags = urlParams?.get('tags') || urlParams?.get('tag') || '';
  const initialTags = rawTags ? rawTags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean) : [];

  const searchState = {
    search: initialSearch,
    type: initialType,
    resolution: initialRes,
    era: initialEra,
    year: initialYear,
    country: initialCountry,
    tags: initialTags,
    sort: initialSort
  };

  let allTags = [];
  let allCountries = [];
  let allYears = [];

  try {
    const [tagsData, countriesData, yearsData] = await Promise.all([
      API.getTags().catch(() => []),
      API.getCountries().catch(() => []),
      API.getYears().catch(() => [])
    ]);
    allTags = tagsData || [];
    allCountries = countriesData || [];
    allYears = yearsData || [];
  } catch (e) {
    console.warn('Failed to load auxiliary search filters:', e);
  }

  // Pre-selected popular tags for quick clicking
  const popularTagsList = [
    'solo', 'natural', 'outdoors', 'bedroom', 'lingerie', 
    'lesbian', 'stockings', 'bikini', 'nude', 'feet', 'glamour'
  ];

  function getQueryForApi() {
    let minYear = undefined;
    let maxYear = undefined;
    if (searchState.era === '2020s') { minYear = 2020; maxYear = 2029; }
    else if (searchState.era === '2010s') { minYear = 2010; maxYear = 2019; }
    else if (searchState.era === '2000s') { minYear = 2000; maxYear = 2009; }

    return {
      search: searchState.search || undefined,
      type: searchState.type !== 'all' ? searchState.type : undefined,
      resolution: searchState.resolution !== 'all' ? searchState.resolution : undefined,
      era: searchState.era !== 'all' ? searchState.era : undefined,
      year: searchState.year !== 'all' ? searchState.year : undefined,
      minYear,
      maxYear,
      country: searchState.country !== 'all' ? searchState.country : undefined,
      tags: searchState.tags.length > 0 ? searchState.tags : undefined,
      tagMode: 'and',
      sortBy: searchState.sort,
      limit: 60,
      includeTotal: true
    };
  }

  function syncUrlHash() {
    const p = new URLSearchParams();
    if (searchState.search) p.set('search', searchState.search);
    if (searchState.type !== 'all') p.set('type', searchState.type);
    if (searchState.resolution !== 'all') p.set('resolution', searchState.resolution);
    if (searchState.era !== 'all') p.set('era', searchState.era);
    if (searchState.year !== 'all') p.set('year', searchState.year);
    if (searchState.country !== 'all') p.set('country', searchState.country);
    if (searchState.tags.length > 0) p.set('tags', searchState.tags.join(','));
    if (searchState.sort !== 'newest') p.set('sort', searchState.sort);

    const qs = p.toString();
    const newHash = qs ? `#/search?${qs}` : `#/search`;
    if (window.location.hash !== newHash) {
      window.history.replaceState(null, '', newHash);
    }
  }

  async function executeSearch() {
    const resultsContainer = document.getElementById('advSearchResultsArea');
    const metaBar = document.getElementById('advResultsMetaBar');
    if (!resultsContainer) return;

    resultsContainer.innerHTML = '<div class="loader-container" style="padding:40px;"><div class="spinner"></div><p>Searching studio vault...</p></div>';

    syncUrlHash();
    updateActivePillsUi();

    try {
      const q = getQueryForApi();
      const res = await API.getSets(q);
      const sets = Array.isArray(res) ? res : (res?.sets || []);
      const total = typeof res?.total === 'number' ? res.total : sets.length;

      // Update meta count
      if (metaBar) {
        metaBar.innerHTML = `
          <div class="adv-count-badge">
            Found <span style="color:var(--accent-ruby);">${total}</span> ${total === 1 ? 'Release' : 'Releases'}
          </div>
        `;
      }

      if (sets.length === 0) {
        resultsContainer.innerHTML = `
          <div class="search-empty-state search-empty-state-card">
            ${getSearchEmptyStateSvg('empty')}
            <h3 class="search-empty-title">No Matching Releases Found</h3>
            <p class="search-empty-desc">
              No vault sets matched your current combination of filters${searchState.search ? ` for "<strong>${escapeHtml(searchState.search)}</strong>"` : ''}. Try clearing some filters or picking a suggestion above.
            </p>
            <button type="button" class="btn-primary" onclick="window.resetAdvSearchFilters()" style="padding:8px 20px; font-size:13px; border-radius:6px; cursor:pointer;">
              Reset All Filters
            </button>
          </div>
        `;
        return;
      }

      resultsContainer.innerHTML = `
        <div class="media-grid sets-grid" id="advSearchGrid">
          ${sets.map(s => createSetCardHtml(s)).join('')}
        </div>
      `;

      if (typeof window.applyGridStaggerAnimations === 'function') {
        window.applyGridStaggerAnimations(resultsContainer, true);
      }
      if (typeof window.initLazyImages === 'function') {
        window.initLazyImages(resultsContainer);
      }
    } catch (err) {
      console.error('Execute search error:', err);
      resultsContainer.innerHTML = `
        <div class="search-empty-state search-empty-state-card">
          ${getSearchEmptyStateSvg('error')}
          <h3 class="search-empty-title">Search Failed</h3>
          <p class="search-empty-desc">${escapeHtml(err.message || 'Unable to load search results.')}</p>
        </div>
      `;
    }
  }

  function updateActivePillsUi() {
    const pillsContainer = document.getElementById('advActivePillsList');
    if (!pillsContainer) return;

    const pills = [];

    if (searchState.search) {
      pills.push({ label: `Query: "${searchState.search}"`, clearFn: () => { searchState.search = ''; const i = document.getElementById('advSearchInput'); if (i) i.value = ''; executeSearch(); } });
    }
    if (searchState.type !== 'all') {
      const typeLabel = searchState.type === 'photo' ? 'Photos Only' : searchState.type === 'video' ? 'Videos Only' : 'Hybrid';
      pills.push({ label: typeLabel, clearFn: () => { searchState.type = 'all'; updateChipsUi(); executeSearch(); } });
    }
    if (searchState.resolution !== 'all') {
      pills.push({ label: searchState.resolution.toUpperCase(), clearFn: () => { searchState.resolution = 'all'; updateChipsUi(); executeSearch(); } });
    }
    if (searchState.era !== 'all') {
      pills.push({ label: searchState.era, clearFn: () => { searchState.era = 'all'; updateChipsUi(); executeSearch(); } });
    }
    if (searchState.year !== 'all') {
      pills.push({ label: `Year: ${searchState.year}`, clearFn: () => { searchState.year = 'all'; updateChipsUi(); executeSearch(); } });
    }
    if (searchState.country !== 'all') {
      pills.push({ label: `Country: ${searchState.country}`, clearFn: () => { searchState.country = 'all'; updateChipsUi(); executeSearch(); } });
    }
    searchState.tags.forEach(t => {
      pills.push({ label: `#${t}`, clearFn: () => { searchState.tags = searchState.tags.filter(tag => tag !== t); updateChipsUi(); executeSearch(); } });
    });

    if (pills.length === 0) {
      pillsContainer.innerHTML = '';
      return;
    }

    pillsContainer.innerHTML = pills.map((p, idx) => `
      <span class="adv-active-tag">
        ${escapeHtml(p.label)}
        <span class="adv-active-tag-remove" data-pill-idx="${idx}">&times;</span>
      </span>
    `).join('') + `
      <button type="button" class="adv-reset-all-btn" onclick="window.resetAdvSearchFilters()">Clear All</button>
    `;

    pillsContainer.querySelectorAll('.adv-active-tag-remove').forEach(el => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.dataset.pillIdx, 10);
        if (pills[idx]) pills[idx].clearFn();
      });
    });
  }

  function updateChipsUi() {
    // Type chips
    document.querySelectorAll('[data-adv-type]').forEach(el => {
      el.classList.toggle('active', el.dataset.advType === searchState.type);
    });
    // Resolution chips
    document.querySelectorAll('[data-adv-res]').forEach(el => {
      el.classList.toggle('active', el.dataset.advRes === searchState.resolution);
    });
    // Era chips
    document.querySelectorAll('[data-adv-era]').forEach(el => {
      el.classList.toggle('active', el.dataset.advEra === searchState.era);
    });
    // Tag chips
    document.querySelectorAll('[data-adv-tag]').forEach(el => {
      el.classList.toggle('active', searchState.tags.includes(el.dataset.advTag.toLowerCase()));
    });
    // Year select
    const yearSelect = document.getElementById('advYearSelect');
    if (yearSelect) yearSelect.value = searchState.year;
    // Country select
    const countrySelect = document.getElementById('advCountrySelect');
    if (countrySelect) countrySelect.value = searchState.country;
    // Sort select
    const sortSelect = document.getElementById('advSortSelect');
    if (sortSelect) sortSelect.value = searchState.sort;
  }

  window.resetAdvSearchFilters = function() {
    searchState.search = '';
    searchState.type = 'all';
    searchState.resolution = 'all';
    searchState.era = 'all';
    searchState.year = 'all';
    searchState.country = 'all';
    searchState.tags = [];
    searchState.sort = 'newest';

    const input = document.getElementById('advSearchInput');
    if (input) input.value = '';

    updateChipsUi();
    executeSearch();
  };

  // Render Full Multi-Level Filter UI Shell
  container.innerHTML = `
    <div class="adv-search-container">
      <div class="adv-search-hero">
        <div class="adv-search-title-row">
          <div>
            <h1 class="adv-search-title">
              <span>🔍 Multi-Level Vault Search &amp; Explorer</span>
            </h1>
            <p class="adv-search-subtitle">
              Precision multi-faceted filter matrix across media format, 4K quality, decades, performer nationalities, and tags.
            </p>
          </div>
          <div style="display:flex; align-items:center; gap:10px;">
            <select id="advSortSelect" class="adv-select" style="padding:8px 14px; font-weight:600;">
              <option value="newest" ${searchState.sort === 'newest' ? 'selected' : ''}>⏳ Newest Releases First</option>
              <option value="oldest" ${searchState.sort === 'oldest' ? 'selected' : ''}>🕰️ Oldest Releases First</option>
              <option value="rating" ${searchState.sort === 'rating' ? 'selected' : ''}>★ Highest Rated</option>
              <option value="photos" ${searchState.sort === 'photos' ? 'selected' : ''}>📸 Most Photos</option>
              <option value="duration" ${searchState.sort === 'duration' ? 'selected' : ''}>🎬 Longest Video</option>
              <option value="title" ${searchState.sort === 'title' ? 'selected' : ''}>🔤 Title (A &rarr; Z)</option>
            </select>
          </div>
        </div>

        <!-- Global Text Search Box -->
        <div class="adv-search-input-box" id="advSearchInputBox">
          <svg class="adv-search-icon-left" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="advSearchInput" class="adv-search-input" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="advSearchAutocomplete" aria-haspopup="listbox" placeholder="Search by set # (e.g. #2096), model name, location, or scene description..." value="${escapeHtml(searchState.search)}" autocomplete="off">
          <button type="button" id="advSearchClearBtn" class="adv-search-clear-btn" style="${searchState.search ? '' : 'display:none;'}" title="Clear Search">&times;</button>
          <div id="advSearchAutocomplete" class="search-ac-dropdown" role="listbox" aria-label="Set and performer suggestions" hidden></div>
        </div>

        <!-- Multi-Level Facets Deck -->
        <div class="adv-facets-deck">
          <!-- Level 1: Media Type -->
          <div class="adv-facet-level">
            <div class="adv-facet-label">
              <span>🎬 Format</span>
            </div>
            <div class="adv-facet-chips">
              <span class="adv-chip ${searchState.type === 'all' ? 'active' : ''}" data-adv-type="all">All Media</span>
              <span class="adv-chip ${searchState.type === 'photo' ? 'active' : ''}" data-adv-type="photo">📷 Photo Sets</span>
              <span class="adv-chip ${searchState.type === 'video' ? 'active' : ''}" data-adv-type="video">🎬 4K/HD Videos</span>
              <span class="adv-chip ${searchState.type === 'hybrid' ? 'active' : ''}" data-adv-type="hybrid">💎 Hybrid Releases</span>
            </div>
          </div>

          <!-- Level 2: Resolution & Quality -->
          <div class="adv-facet-level">
            <div class="adv-facet-label">
              <span>🌟 Quality</span>
            </div>
            <div class="adv-facet-chips">
              <span class="adv-chip ${searchState.resolution === 'all' ? 'active' : ''}" data-adv-res="all">All Resolutions</span>
              <span class="adv-chip ${searchState.resolution === '4k' ? 'active' : ''}" data-adv-res="4k">🌟 4K UHD (2160p)</span>
              <span class="adv-chip ${searchState.resolution === '1080p' ? 'active' : ''}" data-adv-res="1080p">📺 Full HD (1080p)</span>
              <span class="adv-chip ${searchState.resolution === '720p' ? 'active' : ''}" data-adv-res="720p">🎞️ Classic HD (720p)</span>
            </div>
          </div>

          <!-- Level 3: Era & Decades -->
          <div class="adv-facet-level">
            <div class="adv-facet-label">
              <span>📅 Era &amp; Year</span>
            </div>
            <div class="adv-facet-chips">
              <span class="adv-chip ${searchState.era === 'all' ? 'active' : ''}" data-adv-era="all">All Time</span>
              <span class="adv-chip ${searchState.era === '2020s' ? 'active' : ''}" data-adv-era="2020s">Modern 2020s</span>
              <span class="adv-chip ${searchState.era === '2010s' ? 'active' : ''}" data-adv-era="2010s">Golden 2010s</span>
              <span class="adv-chip ${searchState.era === '2000s' ? 'active' : ''}" data-adv-era="2000s">Classic 2000s</span>
              
              <select id="advYearSelect" class="adv-select" style="margin-left: 6px;">
                <option value="all">📅 Any Specific Year</option>
                ${allYears.map(y => `
                  <option value="${escapeHtml(String(y.year))}" ${String(y.year) === String(searchState.year) ? 'selected' : ''}>
                    ${escapeHtml(String(y.year))} (${escapeHtml(String(y.count || y.sets_count || ''))})
                  </option>
                `).join('')}
              </select>
            </div>
          </div>

          <!-- Level 4: Country / Origin -->
          <div class="adv-facet-level">
            <div class="adv-facet-label">
              <span>🌍 Nationality</span>
            </div>
            <div class="adv-facet-chips">
              <select id="advCountrySelect" class="adv-select" style="min-width: 220px;">
                <option value="all">🌍 All Countries &amp; Nationalities</option>
                ${allCountries.map(c => {
                  const cname = String(c.country || c.name || '');
                  return `
                  <option value="${escapeHtml(cname)}" ${cname === searchState.country ? 'selected' : ''}>
                    ${escapeHtml(c.flag || '🏳️')} ${escapeHtml(cname)} (${escapeHtml(String(c.count || c.models_count || ''))})
                  </option>`;
                }).join('')}
              </select>
            </div>
          </div>

          <!-- Level 5: Popular Multi-Select Tags -->
          <div class="adv-facet-level">
            <div class="adv-facet-label">
              <span>🏷️ Tags</span>
            </div>
            <div class="adv-facet-chips">
              ${popularTagsList.map(tag => `
                <span class="adv-chip ${searchState.tags.includes(tag) ? 'active' : ''}" data-adv-tag="${escapeHtml(tag)}">
                  #${escapeHtml(tag)}
                </span>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- Active Filters Toolbar & Live Counter -->
      <div class="adv-results-toolbar">
        <div id="advResultsMetaBar">
          <div class="adv-count-badge">Calculating results...</div>
        </div>
        <div class="adv-active-pills" id="advActivePillsList">
          <!-- Injected via updateActivePillsUi -->
        </div>
      </div>

      <!-- Results Grid Container -->
      <div id="advSearchResultsArea">
        <div class="loader-container" style="padding:40px;"><div class="spinner"></div><p>Searching studio vault...</p></div>
      </div>
    </div>
  `;

  // Attach Listeners
  const inputBoxEl = document.getElementById('advSearchInputBox');
  const inputEl = document.getElementById('advSearchInput');
  const clearEl = document.getElementById('advSearchClearBtn');
  const acEl = document.getElementById('advSearchAutocomplete');
  let debounceTimeout = null;
  let acDebounceTimeout = null;
  let acReqSeq = 0;
  let acActiveIdx = -1;

  function closeAutocomplete() {
    if (!acEl || !inputEl) return;
    acEl.hidden = true;
    acActiveIdx = -1;
    inputEl.setAttribute('aria-expanded', 'false');
    inputEl.removeAttribute('aria-activedescendant');
  }

  function updateAcActiveOption(newIdx) {
    if (!acEl || !inputEl) return;
    const options = Array.from(acEl.querySelectorAll('.search-ac-item[data-ac-idx]'));
    if (options.length === 0) {
      acActiveIdx = -1;
      inputEl.removeAttribute('aria-activedescendant');
      return;
    }
    const wrapped = ((newIdx % options.length) + options.length) % options.length;
    acActiveIdx = wrapped;
    options.forEach((el, i) => {
      const isActive = i === wrapped;
      el.classList.toggle('active', isActive);
      el.setAttribute('aria-selected', isActive ? 'true' : 'false');
      if (isActive) {
        inputEl.setAttribute('aria-activedescendant', el.id);
        if (typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ block: 'nearest' });
        }
      }
    });
  }

  function applyAutocompleteSelection(optionEl) {
    if (!optionEl) return;
    const type = optionEl.getAttribute('data-ac-type') || 'link';
    const val = optionEl.getAttribute('data-ac-value') || '';
    const href = optionEl.getAttribute('data-ac-href') || '';
    closeAutocomplete();

    if (type === 'recent' && val) {
      saveRecentSearch(val);
      searchState.search = val;
      if (inputEl) inputEl.value = val;
      if (clearEl) clearEl.style.display = 'flex';
      executeSearch();
      return;
    }
    if (type === 'tag' && val) {
      saveRecentSearch(val);
      if (!searchState.tags.includes(val.toLowerCase())) {
        searchState.tags.push(val.toLowerCase());
      }
      searchState.search = '';
      if (inputEl) inputEl.value = '';
      if (clearEl) clearEl.style.display = 'none';
      updateChipsUi();
      executeSearch();
      return;
    }
    if (type === 'country' && val) {
      saveRecentSearch(val);
      searchState.country = val;
      searchState.search = '';
      if (inputEl) inputEl.value = '';
      if (clearEl) clearEl.style.display = 'none';
      updateChipsUi();
      executeSearch();
      return;
    }
    if (type === 'year' && val) {
      saveRecentSearch(val);
      searchState.year = val;
      searchState.era = 'all';
      searchState.search = '';
      if (inputEl) inputEl.value = '';
      if (clearEl) clearEl.style.display = 'none';
      updateChipsUi();
      executeSearch();
      return;
    }
    if (type === 'location' && val) {
      saveRecentSearch(val);
      searchState.search = val;
      if (inputEl) inputEl.value = val;
      if (clearEl) clearEl.style.display = 'flex';
      executeSearch();
      return;
    }
    if (href) {
      if (inputEl && inputEl.value.trim()) saveRecentSearch(inputEl.value.trim());
      window.location.hash = href;
    }
  }

  async function renderAutocomplete(rawQuery) {
    if (!acEl || !inputEl) return;
    const q = String(rawQuery || '').trim();
    if (!q) {
      const reqId = ++acReqSeq;
      acActiveIdx = -1;
      inputEl.removeAttribute('aria-activedescendant');
      await ensureSearchFacetsLoaded().catch(() => {});
      if (reqId !== acReqSeq || !inputEl.isConnected || inputEl.value.trim().length > 0) return;
      const footerHtml = `
        <div class="search-ac-footer">
          <span><kbd class="search-ac-kbd">↑↓</kbd> Navigate • <kbd class="search-ac-kbd">↵</kbd> Select • <kbd class="search-ac-kbd">Esc</kbd> Dismiss</span>
          <span class="search-ac-hint-muted">Saved locally on this device</span>
        </div>
      `;
      acEl.innerHTML = buildEmptySearchPanelHtml({
        idPrefix: 'advEmptyOpt',
        includeQuickChips: true,
        footerHtml
      });
      acEl.hidden = false;
      inputEl.setAttribute('aria-expanded', 'true');
      acEl.querySelectorAll('.search-ac-item[data-ac-idx]').forEach((item) => {
        item.addEventListener('mouseenter', () => {
          const i = parseInt(item.getAttribute('data-ac-idx'), 10);
          if (!isNaN(i)) updateAcActiveOption(i);
        });
        item.addEventListener('click', (ev) => {
          ev.preventDefault();
          applyAutocompleteSelection(item);
        });
      });
      const clearBtn = acEl.querySelector('[data-ac-clear-recent]');
      if (clearBtn) {
        clearBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          clearRecentSearches();
          renderAutocomplete('');
        });
      }
      acEl.querySelectorAll('[data-ac-remove-recent]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          removeRecentSearch(btn.getAttribute('data-ac-remove-recent'));
          renderAutocomplete('');
        });
      });
      return;
    }

    const reqId = ++acReqSeq;
    acActiveIdx = -1;
    inputEl.removeAttribute('aria-activedescendant');
    acEl.innerHTML = `<div class="search-ac-status">Searching sets, performers, tags, locations &amp; years...</div>`;
    acEl.hidden = false;
    inputEl.setAttribute('aria-expanded', 'true');

    try {
      const { models, sets, tags, locations, years } = await fetchSearchSuggestions(q, {
        modelLimit: 5,
        setLimit: 6,
        tagLimit: 4,
        locationLimit: 4,
        yearLimit: 3
      });
      if (reqId !== acReqSeq || !inputEl.isConnected) return;

      if (models.length === 0 && sets.length === 0 && tags.length === 0 && locations.length === 0 && years.length === 0) {
        acEl.innerHTML = `
          <div class="search-empty-state search-empty-state-compact">
            ${getSearchEmptyStateSvg('empty')}
            <div class="search-empty-title">No instant matches</div>
            <div class="search-empty-desc">Try another name, set #, tag, location, or year for "<strong>${escapeHtml(q)}</strong>".</div>
          </div>
        `;
        return;
      }

      const footerHtml = `
        <div class="search-ac-footer">
          <span><kbd class="search-ac-kbd">↑↓</kbd> Navigate • <kbd class="search-ac-kbd">↵</kbd> Open • <kbd class="search-ac-kbd">Esc</kbd> Dismiss</span>
          <button type="button" class="search-ac-footer-btn" id="advAcShowAllBtn">Filter grid for "${escapeHtml(q)}" &rarr;</button>
        </div>
      `;

      acEl.innerHTML = buildSearchAutocompleteHtml(q, models, sets, {
        idPrefix: 'advAcOpt',
        footerHtml,
        tags,
        locations,
        years
      });

      acEl.querySelectorAll('.search-ac-item[data-ac-idx]').forEach((item) => {
        item.addEventListener('mouseenter', () => {
          const i = parseInt(item.getAttribute('data-ac-idx'), 10);
          if (!isNaN(i)) updateAcActiveOption(i);
        });
        item.addEventListener('click', (ev) => {
          const acType = item.getAttribute('data-ac-type') || 'link';
          if (acType !== 'link') {
            ev.preventDefault();
            applyAutocompleteSelection(item);
          } else {
            if (inputEl && inputEl.value.trim()) saveRecentSearch(inputEl.value.trim());
            closeAutocomplete();
          }
        });
      });

      const showAllBtn = document.getElementById('advAcShowAllBtn');
      if (showAllBtn) {
        showAllBtn.addEventListener('click', () => {
          saveRecentSearch(q);
          closeAutocomplete();
          searchState.search = q;
          executeSearch();
        });
      }
    } catch (err) {
      if (reqId !== acReqSeq) return;
      acEl.innerHTML = `
        <div class="search-empty-state search-empty-state-compact">
          ${getSearchEmptyStateSvg('error')}
          <div class="search-empty-title">Suggestions unavailable</div>
          <div class="search-empty-desc">Could not load search suggestions right now.</div>
        </div>
      `;
    }
  }

  if (inputEl) {
    inputEl.addEventListener('input', () => {
      const val = inputEl.value;
      if (clearEl) clearEl.style.display = val ? 'flex' : 'none';

      clearTimeout(acDebounceTimeout);
      if (val.trim().length > 0) {
        acDebounceTimeout = setTimeout(() => {
          renderAutocomplete(val);
        }, 140);
      } else {
        renderAutocomplete('');
      }

      clearTimeout(debounceTimeout);
      debounceTimeout = setTimeout(() => {
        searchState.search = val.trim();
        executeSearch();
      }, 280);
    });

    inputEl.addEventListener('focus', () => {
      if (acEl && acEl.hidden) {
        renderAutocomplete(inputEl.value);
      }
    });

    inputEl.addEventListener('keydown', (e) => {
      const isOpen = acEl && !acEl.hidden;
      const options = acEl ? Array.from(acEl.querySelectorAll('.search-ac-item[data-ac-idx]')) : [];

      if (e.key === 'ArrowDown') {
        if (!isOpen && inputEl.value.trim()) {
          e.preventDefault();
          renderAutocomplete(inputEl.value);
        } else if (options.length > 0) {
          e.preventDefault();
          updateAcActiveOption(acActiveIdx + 1);
        }
      } else if (e.key === 'ArrowUp' && isOpen && options.length > 0) {
        e.preventDefault();
        updateAcActiveOption(acActiveIdx <= 0 ? options.length - 1 : acActiveIdx - 1);
      } else if (e.key === 'Enter') {
        if (isOpen && acActiveIdx >= 0 && options[acActiveIdx]) {
          e.preventDefault();
          applyAutocompleteSelection(options[acActiveIdx]);
          return;
        }
        clearTimeout(debounceTimeout);
        closeAutocomplete();
        const entered = inputEl.value.trim();
        if (entered) saveRecentSearch(entered);
        searchState.search = entered;
        executeSearch();
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeAutocomplete();
      }
    });
  }

  if (clearEl) {
    clearEl.addEventListener('click', () => {
      if (inputEl) {
        inputEl.value = '';
        inputEl.focus();
      }
      clearEl.style.display = 'none';
      closeAutocomplete();
      searchState.search = '';
      executeSearch();
    });
  }

  // Close dropdown on outside click (auto-cleans if user navigates off #/search)
  if (window._advSearchDocClickHandler) {
    document.removeEventListener('click', window._advSearchDocClickHandler);
  }
  window._advSearchDocClickHandler = (e) => {
    if (!inputBoxEl || !inputBoxEl.isConnected) {
      document.removeEventListener('click', window._advSearchDocClickHandler);
      window._advSearchDocClickHandler = null;
      return;
    }
    if (!inputBoxEl.contains(e.target)) {
      closeAutocomplete();
    }
  };
  document.addEventListener('click', window._advSearchDocClickHandler);

  // Type Chips click
  container.querySelectorAll('[data-adv-type]').forEach(el => {
    el.addEventListener('click', () => {
      searchState.type = el.dataset.advType;
      updateChipsUi();
      executeSearch();
    });
  });

  // Resolution Chips click
  container.querySelectorAll('[data-adv-res]').forEach(el => {
    el.addEventListener('click', () => {
      searchState.resolution = el.dataset.advRes;
      updateChipsUi();
      executeSearch();
    });
  });

  // Era Chips click
  container.querySelectorAll('[data-adv-era]').forEach(el => {
    el.addEventListener('click', () => {
      searchState.era = el.dataset.advEra;
      searchState.year = 'all'; // Reset individual year if era changes
      updateChipsUi();
      executeSearch();
    });
  });

  // Tag Chips click
  container.querySelectorAll('[data-adv-tag]').forEach(el => {
    el.addEventListener('click', () => {
      const tag = el.dataset.advTag.toLowerCase();
      if (searchState.tags.includes(tag)) {
        searchState.tags = searchState.tags.filter(t => t !== tag);
      } else {
        searchState.tags.push(tag);
      }
      updateChipsUi();
      executeSearch();
    });
  });

  // Year select change
  const yearSelect = document.getElementById('advYearSelect');
  if (yearSelect) {
    yearSelect.addEventListener('change', () => {
      searchState.year = yearSelect.value;
      if (searchState.year !== 'all') {
        searchState.era = 'all'; // Reset decade if specific year chosen
      }
      updateChipsUi();
      executeSearch();
    });
  }

  // Country select change
  const countrySelect = document.getElementById('advCountrySelect');
  if (countrySelect) {
    countrySelect.addEventListener('change', () => {
      searchState.country = countrySelect.value;
      updateChipsUi();
      executeSearch();
    });
  }

  // Sort select change
  const sortSelect = document.getElementById('advSortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      searchState.sort = sortSelect.value;
      executeSearch();
    });
  }

  // Initial Run
  await executeSearch();
};


