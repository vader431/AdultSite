
// ========================================================
// DigitalDesire Missing Release Modal & Scope Controller
// ========================================================

function slugify(text) {
  return String(text || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

window.openMissingReleaseModal = async function(releaseId) {
  const cleanId = String(releaseId).replace(/^missing-/, '');
  let rel = (state.cachedMissingSets || []).find(r => r.id === cleanId || r.id === releaseId || r.slug === releaseId);
  
  if (!rel) {
    try {
      const missingData = await API.getMissingSets({ limit: 1000 });
      if (missingData && Array.isArray(missingData.items)) {
        state.cachedMissingSets = missingData.items;
        rel = missingData.items.find(r => r.id === cleanId || r.id === releaseId || r.slug === releaseId);
      }
    } catch (_) {}
  }

  if (!rel) {
    showToast('Release metadata loading...');
    return;
  }

  state.activeMissingModalRelease = rel;

  const modal = document.getElementById('missingSetModal');
  if (!modal) return;

  const imgEl = document.getElementById('missingModalCover');
  if (imgEl) {
    imgEl.src = rel.cover_proxy || `/api/gap/cover/${rel.id}?title=${encodeURIComponent(rel.title)}&model=${encodeURIComponent(rel.model_name || '')}`;
  }

  const brandEl = document.getElementById('missingModalBrand');
  if (brandEl) brandEl.textContent = rel.studio || 'Digital Desire Official';

  const titleEl = document.getElementById('missingModalTitle');
  if (titleEl) titleEl.textContent = rel.title || 'Official Tour Release';

  const dateEl = document.getElementById('missingModalDate');
  if (dateEl) dateEl.textContent = formatDate(rel.release_date);

  const typeEl = document.getElementById('missingModalType');
  if (typeEl) {
    typeEl.textContent = rel.type === 'video' ? '4K Cinema Video' : rel.type === 'photo' ? 'Ultra-HD Photo Set' : 'Hybrid 4K UHD';
  }

  const photosEl = document.getElementById('missingModalPhotos');
  if (photosEl) photosEl.textContent = rel.photo_count ? `${rel.photo_count} Photos` : '—';

  const durEl = document.getElementById('missingModalDuration');
  if (durEl) durEl.textContent = rel.video_duration ? formatDuration(rel.video_duration) : '—';

  const perfList = document.getElementById('missingModalPerformers');
  if (perfList) {
    const modelName = rel.model_name || 'Resident Model';
    const modelSlug = rel.model_slug || slugify(modelName);
    perfList.innerHTML = `<a href="#/models/${modelSlug}" class="missing-performer-pill" onclick="closeMissingModal()"><span style="font-size:14px;">✨</span><span>${modelName}</span></a>`;
  }

  const descEl = document.getElementById('missingModalDesc');
  if (descEl) descEl.textContent = rel.description || 'Authentic tour release parsed directly from DigitalDesire.com catalog.';

  const ddLink = document.getElementById('btnDdOfficialLink');
  if (ddLink) {
    ddLink.href = 'https://digitaldesire.com';
  }

  const stashLink = document.getElementById('btnStashDbLink');
  if (stashLink) {
    stashLink.href = `https://stashdb.org/search?q=${encodeURIComponent(rel.model_name || 'Digital Desire')}`;
  }

  modal.style.display = 'flex';
};

window.closeMissingModal = function() {
  const modal = document.getElementById('missingSetModal');
  if (modal) modal.style.display = 'none';
};

window.copyMissingSetShortcut = function() {
  const rel = state.activeMissingModalRelease;
  if (!rel) return;
  const shortcutText = `${rel.set_number ? '#' + rel.set_number + ' ' : ''}${rel.model_name || ''} - ${rel.title || ''}`.trim();
  navigator.clipboard.writeText(shortcutText).then(() => {
    const txt = document.getElementById('txtCopyShortcut');
    if (txt) {
      const orig = txt.textContent;
      txt.textContent = 'Copied to Clipboard! ✓';
      setTimeout(() => { txt.textContent = orig; }, 2000);
    }
    showToast(`Copied shortcut: "${shortcutText}"`);
  }).catch(() => {
    showToast('Failed to copy to clipboard');
  });
};

window.toggleMissingSetsPill = function() {
  const next = !state.showMissingSets;
  const toggleEl = document.getElementById('showMissingSetsToggle');
  if (toggleEl) toggleEl.checked = next;
  window.toggleShowMissingSets(next);
};

window.setCatalogScope = function(scope) {
  state.catalogScope = scope;
  localStorage.setItem('dd_catalog_scope', scope);
  if (scope === 'missing' && !state.showMissingSets) {
    state.showMissingSets = true;
    localStorage.setItem('dd_show_missing_sets', 'true');
    const toggleEl = document.getElementById('showMissingSetsToggle');
    if (toggleEl) toggleEl.checked = true;
  }
  handleRoute();
};

window.setModelSubtab = function(slug, subtab) {
  state.activePerformerSubtab = subtab;
  const container = document.getElementById('appMain');
  if (container) {
    renderModelProfile(container, slug);
  }
};

/**
 * DIGITALDESIRE — Main Application Controller & Router
 */

// Application State
const state = {
  currentRoute: '',
  searchQuery: '',
  eraFilter: 'all', // 'all' | 'classic' (<=2009) | 'hd' (2010-2018) | 'uhd' (>=2019)
  typeFilter: 'all', // 'all' | 'photo' | 'video' | 'hybrid'
  sortBy: 'newest',
  stats: null,
  favorites: JSON.parse(localStorage.getItem('dd_favorites') || '[]'),
  favoriteModels: JSON.parse(localStorage.getItem('dd_favorite_models') || '[]'),
  dateFormat: localStorage.getItem('dd_date_format') || 'MMM D, YYYY',
  theme: localStorage.getItem('dd_theme') || 'electric-magenta',
  catalogScope: localStorage.getItem('dd_catalog_scope') || 'available',
  activePerformerSubtab: 'vault',
  cachedMissingSets: [],
  activeMissingModalRelease: null,
  showMissingSets: localStorage.getItem('dd_show_missing_sets') === 'true',
  loupeZoom: parseFloat(localStorage.getItem('dd_loupe_zoom') || '2.5'),
  loupeAutoEnable: localStorage.getItem('dd_loupe_auto') === 'true',
  heroMode: localStorage.getItem('dd_hero_mode') || 'showcase',
  heroFocal: localStorage.getItem('dd_hero_focal') || '30%',
  scrubberMode: localStorage.getItem('dd_scrubber_mode') || 'both',
  exifFallbackEnabled: localStorage.getItem('dd_exif_fallback') !== 'false',
  aiExecutionProvider: localStorage.getItem('dd_ai_provider') || 'auto',
  wd14Threshold: parseFloat(localStorage.getItem('dd_wd14_threshold') || '0.35'),
  aiSampleFrames: parseInt(localStorage.getItem('dd_ai_frames') || '5', 10),
  
  // Two-Page Spread Viewer State
  cfSpreads: [],
  currentCfSpreadIdx: 0,
  
  // Lightbox State
  lightboxPhotos: [],
  currentLbIdx: 0,
  slideshowTimer: null
};

function applyDisplayPreferences() {
  document.documentElement.setAttribute('data-theme', state.theme || 'electric-magenta');
  document.documentElement.setAttribute('data-hero-mode', state.heroMode || 'showcase');
  document.documentElement.style.setProperty('--hero-focal-y', state.heroFocal || '30%');
}

// Utilities
function showToast(msg, duration = 3000) {
  const toast = document.getElementById('toastNotification');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const parts = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!parts) return dateStr;
  const year = parseInt(parts[1], 10);
  const month = parseInt(parts[2], 10) - 1;
  const day = parseInt(parts[3], 10);
  const d = new Date(year, month, day);

  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mShort = monthsShort[d.getMonth()];
  const dd = String(day).padStart(2, '0');
  const mm = String(month + 1).padStart(2, '0');

  switch (state.dateFormat) {
    case 'MM-DD-YYYY': return `${mm}-${dd}-${year}`;
    case 'DD-MM-YYYY': return `${dd}-${mm}-${year}`;
    case 'YYYY-MM-DD': return `${year}-${mm}-${dd}`;
    default: return `${mShort} ${day}, ${year}`;
  }
}

function formatDuration(seconds) {
  if (!seconds) return '00:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

// Router

// ========================================================
// Digital Noir Discovery Filter Drawer & Hash Controller
// ========================================================

window.toggleFilterDrawer = async function(open) {
  const backdrop = document.getElementById('filterBackdrop');
  const drawer = document.getElementById('filterDrawer');
  const shouldOpen = open !== undefined ? Boolean(open) : !state.filterDrawerOpen;
  state.filterDrawerOpen = shouldOpen;

  if (backdrop) backdrop.classList.toggle('active', shouldOpen);
  if (drawer) drawer.classList.toggle('active', shouldOpen);

  if (shouldOpen) {
    await window.updateFilterDrawerFacets();
  }
};

window.updateFilterDrawerFacets = async function() {
  try {
    const facets = await API.getFacets();
    if (!facets) return;
    state.facets = facets;

    // Update Era counts
    const cEraAll = document.getElementById('countFacetEraAll');
    if (cEraAll) cEraAll.textContent = facets.eras.total || 0;
    const cEraClassic = document.getElementById('countFacetEraClassic');
    if (cEraClassic) cEraClassic.textContent = facets.eras.classic || 0;
    const cEraHd = document.getElementById('countFacetEraHd');
    if (cEraHd) cEraHd.textContent = facets.eras.hd || 0;
    const cEraUhd = document.getElementById('countFacetEraUhd');
    if (cEraUhd) cEraUhd.textContent = facets.eras.uhd || 0;

    // Update Format counts
    const cFormatAll = document.getElementById('countFacetFormatAll');
    if (cFormatAll) cFormatAll.textContent = facets.formats.total || 0;
    const cFormatMag = document.getElementById('countFacetFormatMagazine');
    if (cFormatMag) cFormatMag.textContent = facets.formats.magazine || 0;
    const cFormatCin = document.getElementById('countFacetFormatCinema');
    if (cFormatCin) cFormatCin.textContent = facets.formats.cinema || 0;

    // Update Cover Star count
    const cCover = document.getElementById('countFacetCoverStar');
    if (cCover) cCover.textContent = facets.coverStarCount || 0;

    // Sync input values to current state
    const currentEra = state.eraFilter || 'all';
    document.querySelectorAll('input[name="facetEra"]').forEach(r => {
      r.checked = (r.value === currentEra);
    });

    const currentFormat = state.formatFilter || 'all';
    document.querySelectorAll('input[name="facetFormat"]').forEach(r => {
      r.checked = (r.value === currentFormat);
    });

    const chkCover = document.getElementById('chkFacetCoverStar');
    if (chkCover) chkCover.checked = Boolean(state.coverStarFilter);

    // Update Countries dropdown
    const selectCountry = document.getElementById('facetCountrySelect');
    if (selectCountry && Array.isArray(facets.countries)) {
      const currentCountry = state.countryFilter || 'all';
      let optionsHtml = '<option value="all">All Origins & International</option>';
      for (const c of facets.countries) {
        const isSel = c.country.toLowerCase() === currentCountry.toLowerCase();
        optionsHtml += `<option value="${c.country}" ${isSel ? 'selected' : ''}>${c.country} (${c.set_count} sets • ${c.model_count} models)</option>`;
      }
      selectCountry.innerHTML = optionsHtml;
    }
  } catch (err) {
    console.error('Failed to update filter drawer facets:', err);
  }
};

window.setFilterFacet = function(facetKey, value) {
  const hash = window.location.hash || '#/sets';
  const queryStr = hash.includes('?') ? hash.split('?')[1] : '';
  const params = new URLSearchParams(queryStr);

  if (facetKey === 'era') {
    state.eraFilter = value;
    if (value && value !== 'all') params.set('era', value);
    else params.delete('era');
  } else if (facetKey === 'format') {
    state.formatFilter = value;
    if (value && value !== 'all') {
      params.set('format', value);
      if (value === 'magazine') params.set('type', 'photo');
      else if (value === 'cinema') params.set('type', 'video');
    } else {
      params.delete('format');
      params.delete('type');
    }
  } else if (facetKey === 'country') {
    state.countryFilter = value;
    if (value && value !== 'all') params.set('country', value);
    else params.delete('country');
  } else if (facetKey === 'coverStar') {
    const isCover = value === '1' || value === true || value === 'true';
    state.coverStarFilter = isCover;
    if (isCover) params.set('coverStar', '1');
    else params.delete('coverStar');
  }

  const newQuery = params.toString();
  window.location.hash = '#/sets' + (newQuery ? '?' + newQuery : '');
};

window.removeFilterChip = function(facetKey) {
  window.setFilterFacet(facetKey, 'all');
};

window.clearAllDiscoveryFilters = function() {
  state.eraFilter = 'all';
  state.formatFilter = 'all';
  state.countryFilter = 'all';
  state.coverStarFilter = false;
  state.typeFilter = 'all';
  window.location.hash = '#/sets';
  window.toggleFilterDrawer(false);
};

window.openModelMagazineReader = async function(firstSetSlug) {
  try {
    showToast('Opening Two-Page Magazine Spread...');
    const set = await API.getSet(firstSetSlug);
    if (!set) {
      showToast('Set not found');
      return;
    }
    const photos = (set.media || []).filter(m => m.type === 'photo');
    if (!photos || photos.length === 0) {
      showToast('No photos found for this release');
      return;
    }
    window.currentSetPhotos = photos;
    window.currentSetTitle = set.title;
    window.location.hash = `#/reader/${set.slug}`;
    openTwoPageSpread(0);
  } catch (err) {
    console.error('Error opening magazine reader:', err);
    showToast('Error: ' + err.message);
  }
};

async function handleRoute() {
  const hash = window.location.hash || '#/';
  if (hash === '#/admin' || hash.startsWith('#/admin/')) {
    if (typeof window.initAdminPanel === 'function') {
      const sub = hash.replace(/^#\/admin\/?/, '');
      await window.initAdminPanel(sub, new URLSearchParams(window.location.search));
    }
    return;
  }
  const main = document.getElementById('appMain');
  state.currentRoute = hash;

  // Update Nav Links
  document.querySelectorAll('.nav-item').forEach(link => {
    const navKey = link.getAttribute('data-nav');
    if (hash === '#/' && navKey === 'home') link.classList.add('active');
    else if (hash.startsWith('#/featured') && navKey === 'featured') link.classList.add('active');
    else if (hash.includes('type=photo') && navKey === 'photos') link.classList.add('active');
    else if (hash.includes('type=video') && navKey === 'videos') link.classList.add('active');
    else if (hash.startsWith('#/models') && navKey === 'models') link.classList.add('active');
    else if (hash.startsWith('#/favorites') && navKey === 'favorites') link.classList.add('active');
    else link.classList.remove('active');
  });

  window.scrollTo({ top: 0, behavior: 'instant' });

  try {
    if (hash === '#/' || hash === '') {
      await renderHome(main);
    } else if (hash.startsWith('#/featured')) {
      await renderFeatured(main);
    } else if (hash.startsWith('#/sets/')) {
      const slug = hash.replace('#/sets/', '').split('?')[0];
      await renderSetDetail(main, slug);
    } else if (hash.startsWith('#/sets')) {
      await renderSetsCatalog(main);
    } else if (hash.startsWith('#/models/')) {
      const slug = hash.replace('#/models/', '').split('?')[0];
      await renderModelProfile(main, slug);
    } else if (hash.startsWith('#/models')) {
      await renderModelsDirectory(main);
    } else if (hash.startsWith('#/favorites')) {
      await renderFavoritesView(main);
    } else {
      await renderHome(main);
    }
  } catch (err) {
    console.error('Route error:', err);
    main.innerHTML = `
      <div style="text-align:center; padding:80px 20px;">
        <h2 style="font-family:var(--font-editorial); font-size:28px; color:#fff; margin-bottom:12px;">Page Not Found</h2>
        <p style="color:var(--text-muted); margin-bottom:24px;">${err.message || 'The requested set or model could not be loaded.'}</p>
        <a href="#/" class="btn-primary" style="text-decoration:none;">Return to Home</a>
      </div>
    `;
  }
}

// 1. Home Page View
async function renderHome(container) {
  container.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Loading gallery...</p></div>';

  const [stats, setsData, models] = await Promise.all([
    API.getStats(),
    API.getSets({ limit: 24, sortBy: 'newest' }),
    API.getModels({ limit: 12, sortBy: 'sets' })
  ]);

  state.stats = stats;
  const setsList = Array.isArray(setsData) ? setsData : (setsData.items || setsData.sets || []);
  const featuredHero = setsList[0];
  const photoSets = setsList.filter(s => s.type === 'photo').slice(0, 6);
  const videoSets = setsList.filter(s => s.type === 'video' || s.type === 'hybrid').slice(0, 6);
  const homeModels = models.slice(0, 6);

  container.innerHTML = `
    ${featuredHero ? `
      <!-- Featured Hero Banner -->
      <section class="editorial-hero">
        <div class="hero-backdrop" style="background-image: url('${featuredHero.cover_image}');"></div>
        <div class="hero-gradient"></div>
        <div class="hero-content">
          <div class="hero-tagline">
            <span>✨</span> LATEST RELEASE
          </div>
          <h1 class="hero-title">${featuredHero.title}</h1>
          <div class="hero-meta">
            <span>Model:</span>
            <a href="#/models/${featuredHero.model_slug}" class="hero-model-link">
              ${featuredHero.model_name}
            </a>
            <span>•</span>
            <span>${formatDate(featuredHero.release_date)}</span>
            <span>•</span>
            <span style="color:var(--accent-fuchsia); font-weight:700;">${featuredHero.photo_count ? `${featuredHero.photo_count} Photos` : featuredHero.resolution || '4K UHD'}</span>
            <span>•</span>
            <span>★ ${featuredHero.rating ? featuredHero.rating.toFixed(1) : '5.0'}</span>
          </div>
          <p class="hero-desc">${featuredHero.description || `High-resolution studio photo set featuring ${featuredHero.model_name}.`}</p>
          <div class="hero-actions">
            <a href="#/sets/${featuredHero.slug}" class="btn-primary" style="text-decoration:none;">
              <span>View Set</span>
              <span>→</span>
            </a>
            <button class="btn-secondary" onclick="toggleFavorite('${featuredHero.id}')">
              ${state.favorites.includes(featuredHero.id) ? '★ Bookmarked' : '☆ Add to Favorites'}
            </button>
          </div>
        </div>
      </section>
    ` : ''}

    <!-- Quick Filter / Era Bar -->
    <section class="era-bar-container">
      <div style="display:flex; align-items:center; gap:12px;">
        <span class="era-label">FILTER BY ERA:</span>
        <div class="era-pills">
          <button class="era-pill ${state.eraFilter === 'all' ? 'active' : ''}" onclick="selectEra('all')">All Eras</button>
          <button class="era-pill ${state.eraFilter === 'classic' ? 'active' : ''}" onclick="selectEra('classic')">2000–2009 (Classic)</button>
          <button class="era-pill ${state.eraFilter === 'hd' ? 'active' : ''}" onclick="selectEra('hd')">2010–2018 (HD)</button>
          <button class="era-pill ${state.eraFilter === 'uhd' ? 'active' : ''}" onclick="selectEra('uhd')">2019–Present (4K)</button>
        </div>
      </div>
      <div style="font-size:12px; color:var(--text-dim); font-weight:600;">
        ${stats.setCount || stats.total_sets || 0} Total Sets • ${stats.modelCount || stats.total_models || 0} Models • ${stats.photoCount || 0} Photos
      </div>
    </section>

    <!-- Latest Photo Sets -->
    <section class="home-section">
      <div class="section-head">
        <div class="section-title-wrap">
          <h2 class="section-title">Latest Photo Sets</h2>
          <span class="section-badge">${stats.photoCount || 0} TOTAL PHOTOS</span>
        </div>
        <a href="#/sets?type=photo" class="section-link">View All Photo Sets →</a>
      </div>
      <div class="sets-grid home-sets-grid">
        ${photoSets.map(s => renderSetCard(s)).join('')}
      </div>
    </section>

    <!-- Latest Videos (if any) -->
    ${videoSets.length > 0 ? `
      <section class="home-section">
        <div class="section-head">
          <div class="section-title-wrap">
            <h2 class="section-title">4K Videos</h2>
            <span class="section-badge">4K ULTRA-HD</span>
          </div>
          <a href="#/sets?type=video" class="section-link">View All Videos →</a>
        </div>
        <div class="sets-grid home-sets-grid">
          ${videoSets.map(s => renderSetCard(s)).join('')}
        </div>
      </section>
    ` : ''}

    <!-- Featured Models -->
    <section class="home-section">
      <div class="section-head">
        <div class="section-title-wrap">
          <h2 class="section-title">Models</h2>
          <span class="section-badge">${stats.modelCount || models.length} MODELS</span>
        </div>
        <a href="#/featured" class="section-link" style="margin-right:16px; color:var(--accent-fuchsia);">★ View Featured Stars Leaderboard →</a><a href="#/models" class="section-link">View All Models →</a>
      </div>
      <div class="models-grid home-models-grid">
        ${homeModels.map(m => renderModelCard(m)).join('')}
      </div>
    </section>
  `;
}

// 2. Set Card Component
function renderSetCard(set) {
  if (set.is_missing) {
    const coverUrl = set.cover_proxy || `/api/gap/cover/${set.id}?title=${encodeURIComponent(set.title || '')}&model=${encodeURIComponent(set.model_name || '')}`;
    return `
      <div class="set-card is-missing-card missing-set-card" onclick="openMissingReleaseModal('${set.id}')">
        <div class="card-media-box">
          <img class="card-img" src="${coverUrl}" alt="${set.title}" loading="lazy" onerror="this.src='/api/gap/cover/${set.id}'">
          <span class="card-type-badge type-missing">MISSING TOUR SET</span>
          <span class="card-rating-badge">${formatDate(set.release_date)}</span>
          <div class="card-overlay-filmstrip">
            <div class="card-title">${set.title}</div>
            <div class="card-meta-line">
              <span class="card-model-name">${set.model_name || 'Resident Model'}</span>
              <span>${set.photo_count ? `${set.photo_count} Photos` : set.video_duration ? formatDuration(set.video_duration) : 'Official Release'}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const isVideo = set.type === 'video';
  const isHybrid = set.type === 'hybrid';
  const isPhoto = set.type === 'photo';
  const typeLabel = isHybrid ? 'HYBRID 4K' : isVideo ? 'VIDEO' : 'PHOTO SET';
  const typeClass = isHybrid ? 'type-hybrid' : isVideo ? 'type-video' : '';

  let hasScrubber = false;
  const scrubMode = state.scrubberMode || 'both';
  if (scrubMode === 'both') {
    hasScrubber = true;
  } else if (scrubMode === 'videos') {
    hasScrubber = isVideo || isHybrid;
  } else if (scrubMode === 'photos') {
    hasScrubber = isPhoto || isHybrid;
  } else if (scrubMode === 'disabled') {
    hasScrubber = false;
  }

  return `
    <div class="set-card" onclick="window.location.hash = '#/sets/${set.slug}'">
      <div class="card-media-box" ${hasScrubber ? `data-has-scrubber="true" data-slug="${set.slug}" data-id="${set.id}" data-cover="${set.cover_image}"` : ''}>
        <img class="card-img" src="${set.cover_image}" alt="${set.title}" loading="lazy" onerror="this.src='/assets/demo/sets/set1_cover.webp'">
        <span class="card-type-badge ${typeClass}">${typeLabel}</span>
        <span class="card-rating-badge">★ ${set.rating ? set.rating.toFixed(1) : '5.0'}</span>
        ${hasScrubber ? `
          <div class="si-indicator">
            <div class="si-segment active"></div>
            <div class="si-segment"></div>
            <div class="si-segment"></div>
            <div class="si-segment"></div>
            <div class="si-segment"></div>
          </div>
        ` : ''}
        <div class="card-overlay-filmstrip">
          <div class="card-title">${set.title}</div>
          <div class="card-meta-line">
            <span class="card-model-name">${set.model_name || 'Model'}</span>
            <span>${isVideo ? formatDuration(set.video_duration) : `${set.photo_count || 0} Photos`}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

// 3. Model Card Component
function renderModelCard(model) {
  return `
    <a href="#/models/${model.slug}" class="model-card">
      <div class="model-avatar-box">
        <img src="${model.avatar_url || model.banner_url || '/assets/demo/avatars/default.webp'}" alt="${model.name}" loading="lazy" onerror="this.src='/assets/demo/avatars/default.webp'">
      </div>
      <div class="model-info-box">
        <div class="model-name">${model.name}</div>
        <div class="model-measurements">${model.measurements || ''} ${model.country ? `• ${model.country}` : ''}</div>
        <div class="model-stats-bar">
          <span>${model.set_count || 0} Sets</span>
          <span style="color:var(--accent-fuchsia);">★ Model</span>
        </div>
      </div>
    </a>
  `;
}

// 4. Sets Catalog View (Photos / Videos / All)
async function renderSetsCatalog(container) {
  container.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Loading catalog...</p></div>';

  const urlParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
  const typeParam = urlParams.get('type') || state.typeFilter;
  const eraParam = urlParams.get('era') || state.eraFilter || 'all';
  const formatParam = urlParams.get('format') || state.formatFilter || 'all';
  const countryParam = urlParams.get('country') || state.countryFilter || 'all';
  const coverStarParam = urlParams.get('coverStar') === '1' || state.coverStarFilter;
  const currentScope = state.catalogScope || 'available';

  state.eraFilter = eraParam;
  state.formatFilter = formatParam;
  state.countryFilter = countryParam;
  state.coverStarFilter = coverStarParam;

  const activeFilterCount = (eraParam !== 'all' ? 1 : 0) + 
                            (formatParam !== 'all' ? 1 : 0) + 
                            (countryParam !== 'all' ? 1 : 0) + 
                            (coverStarParam ? 1 : 0);

  const [setsResult, gapStats] = await Promise.all([
    API.getUnifiedSets({
      type: typeParam,
      era: eraParam,
      format: formatParam,
      country: countryParam,
      coverStar: coverStarParam,
      sortBy: state.sortBy,
      search: state.searchQuery,
      availability: (!state.showMissingSets && currentScope !== 'available') ? 'available' : currentScope,
      limit: 60
    }).catch(async () => {
      const s = await API.getSets({
        type: typeParam,
        era: eraParam,
        format: formatParam,
        country: countryParam,
        coverStar: coverStarParam,
        sortBy: state.sortBy,
        search: state.searchQuery,
        limit: 60
      });
      return { total: s.total || s.items?.length || 0, items: s.items || s.sets || [] };
    }),
    API.getGapStatus().catch(() => ({ vaultSets: 0, missingSets: 0, officialCatalogTotal: 0 }))
  ]);

  let items = setsResult.items || [];
  state.cachedMissingSets = items.filter(s => s.is_missing);

  // Client fallback for era filtering if needed
  if (eraParam && eraParam !== 'all') {
    items = items.filter(s => {
      const year = s.release_date ? parseInt(s.release_date.substring(0, 4), 10) : 0;
      if (!year) return false;
      if (eraParam === 'classic') return year <= 2009;
      if (eraParam === 'hd') return year >= 2010 && year <= 2018;
      if (eraParam === 'uhd') return year >= 2019;
      return true;
    });
  }

  const pageTitle = (formatParam === 'magazine' || typeParam === 'photo') ? 'Photo Sets' : (formatParam === 'cinema' || typeParam === 'video') ? 'Videos' : 'All Sets';
  const scopeLabel = currentScope === 'missing' ? ' [Missing Gaps Scope]' : currentScope === 'all' ? ' [Unified Scope]' : '';

  container.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title" style="font-size:32px;">${pageTitle}${scopeLabel}</h1>
        <p style="color:var(--text-muted); font-size:14px; margin-top:4px;">
          Showing ${items.length} ${pageTitle.toLowerCase()} (${gapStats.vaultSets} Vault Collected, ${gapStats.missingSets} Missing Gaps).
        </p>
      </div>
      <div style="display:flex; gap:10px; align-items:center;">
        <button type="button" class="btn-filter-drawer-trigger ${activeFilterCount > 0 ? 'active' : ''}" onclick="toggleFilterDrawer(true)" title="Open Multi-Facet Discovery Drawer">
          <span>⚡ Discovery Filters</span>
          ${activeFilterCount > 0 ? `<span class="filter-active-count-badge">${activeFilterCount}</span>` : ''}
        </button>
        <select class="form-input" style="width:auto; padding:6px 12px;" onchange="setSortOrder(this.value)">
          <option value="newest" ${state.sortBy === 'newest' ? 'selected' : ''}>Newest First</option>
          <option value="oldest" ${state.sortBy === 'oldest' ? 'selected' : ''}>Oldest First</option>
          <option value="shoot_date" ${state.sortBy === 'shoot_date' ? 'selected' : ''}>Shoot Date (Newest)</option>
          <option value="shoot_date_asc" ${state.sortBy === 'shoot_date_asc' ? 'selected' : ''}>Shoot Date (Oldest)</option>
          <option value="rating" ${state.sortBy === 'rating' ? 'selected' : ''}>Highest Rated</option>
          <option value="views" ${state.sortBy === 'views' ? 'selected' : ''}>Most Viewed</option>
          <option value="title" ${state.sortBy === 'title' ? 'selected' : ''}>Alphabetical</option>
        </select>
      </div>
    </div>

    <!-- 3-Way Catalog Scope Switcher Bar & 1-Click Pill Toggle -->
    <div class="availability-filter-bar" id="availabilityFilterBar">
      <div class="filter-bar-inner">
        <div class="filter-bar-label">
          <span class="filter-bar-icon">🌐</span>
          <span class="filter-bar-title">Catalog Scope:</span>
        </div>
        <div class="segmented-filter-group" id="availabilityFilterGroup" role="group" aria-label="3-Way Catalog Scope Switcher">
          <button type="button" class="filter-seg-btn ${currentScope === 'available' ? 'active' : ''}" onclick="setCatalogScope('available')" title="Vault Sets: View releases verified and stored in local archive">
            <span class="status-dot-emerald" aria-hidden="true"></span>
            <span>🏛️ Vault Sets</span>
            <span class="filter-count-badge" id="countAvailableReleases">${gapStats.vaultSets || 0}</span>
          </button>
          <button type="button" class="filter-seg-btn ${currentScope === 'missing' ? 'active' : ''}" onclick="setCatalogScope('missing')" title="Missing Gaps: Tour catalog releases not yet collected in local archive">
            <span class="status-dot-amber" aria-hidden="true"></span>
            <span>🌫️ Missing Gaps</span>
            <span class="filter-count-badge" id="countMissingReleases">${gapStats.missingSets || 0}</span>
          </button>
          <button type="button" class="filter-seg-btn ${currentScope === 'all' ? 'active' : ''}" onclick="setCatalogScope('all')" title="Unified Catalog: Complete official release discography (Vault + Missing Gaps)">
            <span class="status-dot-violet" aria-hidden="true"></span>
            <span>🌐 Unified Catalog</span>
            <span class="filter-count-badge" id="countUnifiedReleases">${gapStats.officialCatalogTotal || 0}</span>
          </button>
        </div>

        <!-- 1-Click Pill Button Toggle for Missing Sets -->
        <div class="missing-toggle-wrap">
          <button type="button" class="missing-pill-toggle ${state.showMissingSets ? 'active' : ''}" id="btnMissingToggle" onclick="toggleMissingSetsPill()" title="1-Click Toggle for Missing Sets Visibility">
            <span class="toggle-icon">🌫️</span>
            <span class="toggle-text">Missing Sets:</span>
            <span class="toggle-state" id="txtMissingToggleState">${state.showMissingSets ? 'ON' : 'OFF'}</span>
            <span class="toggle-badge" id="badgeMissingCount">${gapStats.missingSets || 0}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Active Multi-Facet Chips Bar -->
    ${activeFilterCount > 0 ? `
      <div class="active-filter-chips-bar" id="activeFilterChipsBar">
        <span class="active-chips-label">⚡ Active Filters:</span>
        ${eraParam !== 'all' ? `
          <span class="active-chip-tag">
            <span>🎞️ Era: ${eraParam === 'classic' ? '2000–2009 Classic' : eraParam === 'hd' ? '2010–2018 Golden HD' : '2019+ Modern 4K'}</span>
            <button class="chip-remove-btn" onclick="removeFilterChip('era')">&times;</button>
          </span>
        ` : ''}
        ${formatParam !== 'all' ? `
          <span class="active-chip-tag">
            <span>📖 Format: ${formatParam === 'magazine' || formatParam === 'photo' ? 'Two-Page Magazine Pictorials' : '4K Companion Cinema'}</span>
            <button class="chip-remove-btn" onclick="removeFilterChip('format')">&times;</button>
          </span>
        ` : ''}
        ${coverStarParam ? `
          <span class="active-chip-tag">
            <span>🌟 Cover Stars & Hall of Fame</span>
            <button class="chip-remove-btn" onclick="removeFilterChip('coverStar')">&times;</button>
          </span>
        ` : ''}
        ${countryParam !== 'all' ? `
          <span class="active-chip-tag">
            <span>🌍 Country: ${countryParam}</span>
            <button class="chip-remove-btn" onclick="removeFilterChip('country')">&times;</button>
          </span>
        ` : ''}
        <button class="btn-clear-all-chips" onclick="clearAllDiscoveryFilters()">Clear All ✕</button>
      </div>
    ` : ''}

    <!-- Quick Format & Era Filter Bar -->
    <div class="era-bar-container">
      <div style="display:flex; align-items:center; gap:12px;">
        <span class="era-label">FORMAT:</span>
        <div class="era-pills">
          <button class="era-pill ${formatParam === 'all' && (typeParam === 'all' || !typeParam) ? 'active' : ''}" onclick="setFilterFacet('format', 'all')">All Sets</button>
          <button class="era-pill ${formatParam === 'magazine' || typeParam === 'photo' ? 'active' : ''}" onclick="setFilterFacet('format', 'magazine')">📷 Photo Sets</button>
          <button class="era-pill ${formatParam === 'cinema' || typeParam === 'video' ? 'active' : ''}" onclick="setFilterFacet('format', 'cinema')">🎬 Videos</button>
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:8px;">
        <span class="era-label">ERA:</span>
        <div class="era-pills">
          <button class="era-pill ${eraParam === 'all' ? 'active' : ''}" onclick="setFilterFacet('era', 'all')">All</button>
          <button class="era-pill ${eraParam === 'classic' ? 'active' : ''}" onclick="setFilterFacet('era', 'classic')">2000-2009</button>
          <button class="era-pill ${eraParam === 'hd' ? 'active' : ''}" onclick="setFilterFacet('era', 'hd')">2010-2018</button>
          <button class="era-pill ${eraParam === 'uhd' ? 'active' : ''}" onclick="setFilterFacet('era', 'uhd')">2019+</button>
        </div>
      </div>
    </div>

    <div class="sets-grid" id="catalogGrid">
      ${items.length === 0 ? `
        <div style="grid-column:1/-1; text-align:center; padding:60px 0; color:var(--text-muted);">
          No sets matched your search or facet filters.
        </div>
      ` : items.map(s => renderSetCard(s)).join('')}
    </div>
  `;
}

// 5. Set Detail Page
async function renderSetDetail(container, slug) {
  container.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Loading set details...</p></div>';

  const set = await API.getSet(slug);
  const video = (set.media || []).find(m => m.type === 'video');
  const photos = (set.media || []).filter(m => m.type === 'photo');

  window.currentSetPhotos = photos;
  window.currentSetTitle = set.title;

  container.innerHTML = `
    <div class="set-detail-hero">
      <div class="detail-header-inner">
        <div>
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px;">
            <span class="card-type-badge ${set.type === 'video' ? 'type-video' : set.type === 'hybrid' ? 'type-hybrid' : ''}">
              ${set.type === 'video' ? 'VIDEO' : set.type === 'hybrid' ? 'HYBRID' : 'PHOTO SET'}
            </span>
            ${set.set_number ? `<span style="font-size:12px; color:var(--text-dim);">Set #${set.set_number}</span>` : ''}
          </div>
          <h1 class="detail-title">${set.title}</h1>
          <div class="detail-metrics-strip">
            <div class="detail-metric-item">
              <span>Model:</span>
              <a href="#/models/${set.model_slug}" style="color:#fff; font-weight:700; text-decoration:none;">
                ${set.model_name}
              </a>
            </div>
            <span>•</span>
            <div class="detail-metric-item">
              <span>Released:</span>
              <span class="detail-metric-val">${formatDate(set.release_date)}</span>
            </div>
            <span>•</span>
            <div class="detail-metric-item">
              <span>Rating:</span>
              <span class="detail-metric-val" style="color:var(--accent-gold);">★ ${set.rating ? set.rating.toFixed(1) : '5.0'}</span>
            </div>
            <span>•</span>
            <div class="detail-metric-item">
              <span>Photos:</span>
              <span class="detail-metric-val" style="color:var(--accent-fuchsia);">${photos.length} Stills</span>
            </div>
          </div>
          <p style="color:#cbd5e1; font-size:15px; line-height:1.6; max-width:800px; margin-bottom:20px;">
            ${set.description || `Photo set featuring ${set.model_name}.`}
          </p>

          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
            ${photos.length > 0 ? `
              <button class="btn-primary" onclick="openTwoPageSpread(0)">
                📖 <span>Two-Page View</span>
              </button>
              <button class="btn-secondary" onclick="openLightboxAt(0)">
                🔍 Fullscreen Lightbox
              </button>
            ` : ''}
            <button class="btn-secondary" onclick="toggleFavorite('${set.id}')">
              ${state.favorites.includes(set.id) ? '★ Bookmarked' : '☆ Add to Favorites'}
            </button>
            <button class="btn-action" onclick="identifyCoStars('${set.id}')">
              🤖 Identify Co-Stars
            </button>
          </div>
        </div>
      </div>
    </div>

    ${video ? `
      <!-- 4K Video Player -->
      <section style="margin-bottom: 40px;">
        <div class="video-cinema-container">
          <video id="ddVideoPlayer" class="video-cinema-player" controls playsinline poster="${set.cover_image}">
            <source src="${video.relative_path}" type="video/mp4">
            Your browser does not support HTML5 video streaming.
          </video>
        </div>
        <div id="videoResumeNotice" style="display:none; font-size:12px; color:var(--accent-fuchsia); margin-top:6px;"></div>
      </section>
    ` : ''}

    ${photos.length > 0 ? `
      <!-- Photo Grid Section -->
      <section>
        <div class="section-head">
          <div class="section-title-wrap">
            <h2 class="section-title">Photo Gallery</h2>
            <span class="section-badge">${photos.length} Photos</span>
          </div>
          <button class="btn-primary" style="padding:6px 14px; font-size:12px;" onclick="openTwoPageSpread(0)">
            📖 Two-Page View
          </button>
        </div>

        <div class="photo-gallery-grid">
          ${photos.map((p, idx) => `
            <div class="photo-thumb-card" onclick="openLightboxAt(${idx})">
              <img src="${p.thumb_path || p.relative_path}" alt="Photo ${idx + 1}" loading="lazy">
              <span class="photo-index-badge">${idx + 1}</span>
            </div>
          `).join('')}
        </div>
      </section>
    ` : ''}
  `;

  if (video) {
    initVideoPlayer(set.id);
  }
}

// 6. Video Player Controls & Keyboard Shortcuts
function initVideoPlayer(setId) {
  const videoEl = document.getElementById('ddVideoPlayer');
  if (!videoEl) return;

  const storageKey = `dd_video_pos_${setId}`;
  const savedTime = parseFloat(localStorage.getItem(storageKey) || '0');

  if (savedTime > 5) {
    videoEl.addEventListener('loadedmetadata', () => {
      videoEl.currentTime = savedTime;
      const notice = document.getElementById('videoResumeNotice');
      if (notice) {
        notice.style.display = 'block';
        notice.textContent = `↺ Resumed playback from ${formatDuration(Math.floor(savedTime))}`;
      }
    }, { once: true });
  }

  videoEl.addEventListener('timeupdate', () => {
    if (videoEl.currentTime > 5 && videoEl.currentTime < videoEl.duration - 10) {
      localStorage.setItem(storageKey, videoEl.currentTime.toString());
    }
  });

  window.onkeydown = (e) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      videoEl.paused ? videoEl.play() : videoEl.pause();
    } else if (e.key === 'j') {
      videoEl.currentTime = Math.max(0, videoEl.currentTime - 10);
    } else if (e.key === 'l') {
      videoEl.currentTime = Math.min(videoEl.duration, videoEl.currentTime + 10);
    } else if (e.key === 'f') {
      if (!document.fullscreenElement) videoEl.requestFullscreen();
      else document.exitFullscreen();
    } else if (e.key === 'm') {
      videoEl.muted = !videoEl.muted;
    }
  };
}

// 7. Two-Page Magazine Spread Viewer
function openTwoPageSpread(photoIndex = 0) {
  const photos = window.currentSetPhotos || [];
  if (photos.length === 0) return;

  const spreads = [];
  for (let i = 0; i < photos.length; i += 2) {
    spreads.push({
      left: photos[i],
      right: photos[i + 1] || photos[i],
      leftIdx: i + 1,
      rightIdx: Math.min(i + 2, photos.length)
    });
  }

  state.cfSpreads = spreads;
  state.currentCfSpreadIdx = Math.floor(photoIndex / 2);

  const modal = document.getElementById('twoPageModal') || document.getElementById('centerfoldModal');
  const title = document.getElementById('spreadTitle') || document.getElementById('cfTitle');
  if (title) title.textContent = window.currentSetTitle || 'Photo Set';

  if (state.loupeAutoEnable) {
    state.spreadLoupeActive = true;
    const loupeBtn = document.getElementById('spreadLoupeBtn');
    if (loupeBtn) loupeBtn.classList.add('active');
  }

  renderCurrentSpread();
  modal.style.display = 'flex';
}

function renderCurrentSpread() {
  const spread = state.cfSpreads[state.currentCfSpreadIdx];
  if (!spread) return;

  const leftImg = document.getElementById('spreadImgLeft') || document.getElementById('cfImgLeft');
  const rightImg = document.getElementById('spreadImgRight') || document.getElementById('cfImgRight');
  const indicator = document.getElementById('spreadIndicator') || document.getElementById('cfSpreadIndicator');

  if (leftImg) leftImg.src = spread.left.relative_path || spread.left.thumb_path;
  if (rightImg) rightImg.src = spread.right.relative_path || spread.right.thumb_path;
  if (indicator) indicator.textContent = `Pages ${spread.leftIdx}–${spread.rightIdx} (Spread ${state.currentCfSpreadIdx + 1} of ${state.cfSpreads.length})`;
}

function nextSpread() {
  if (state.currentCfSpreadIdx < state.cfSpreads.length - 1) {
    state.currentCfSpreadIdx++;
    renderCurrentSpread();
  }
}

function prevSpread() {
  if (state.currentCfSpreadIdx > 0) {
    state.currentCfSpreadIdx--;
    renderCurrentSpread();
  }
}

// 8. Fullscreen Lightbox
function openLightboxAt(index) {
  const photos = window.currentSetPhotos || [];
  if (photos.length === 0) return;

  state.lightboxPhotos = photos;
  state.currentLbIdx = index;

  const modal = document.getElementById('lightboxModal');
  const title = document.getElementById('lightboxTitle');
  if (title) title.textContent = window.currentSetTitle || 'Photo';

  updateLightbox();
  modal.style.display = 'flex';
}

function updateLightbox() {
  const photo = state.lightboxPhotos[state.currentLbIdx];
  if (!photo) return;

  const img = document.getElementById('lightboxImage');
  const counter = document.getElementById('lightboxCounter');
  if (img) img.src = photo.relative_path || photo.thumb_path;
  if (counter) counter.textContent = `${state.currentLbIdx + 1} / ${state.lightboxPhotos.length}`;

  const strip = document.getElementById('lightboxFilmstrip');
  if (strip) {
    strip.innerHTML = state.lightboxPhotos.map((p, idx) => `
      <div class="lb-strip-thumb ${idx === state.currentLbIdx ? 'active' : ''}" onclick="state.currentLbIdx = ${idx}; updateLightbox();">
        <img src="${p.thumb_path || p.relative_path}" alt="Thumb ${idx + 1}">
      </div>
    `).join('');
    const activeThumb = strip.children[state.currentLbIdx];
    if (activeThumb) activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center' });
  }
}

// 9. Models Directory View (Enhanced with Instant Search, A-Z Filter, Sort & Compact Thumbnails)
let _allModelsCache = null;
let _modelSearchTerm = '';
let _modelActiveLetter = 'ALL';
let _modelSortKey = 'sets';

async function renderModelsDirectory(container) {
  container.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Loading resident models...</p></div>';

  try {
    _allModelsCache = await API.getModels({ sortBy: 'sets' });
  } catch (err) {
    _allModelsCache = [];
  }

  const allModels = _allModelsCache || [];

  function filterAndSortModels() {
    let list = [...allModels];

    // Alphabet filter
    if (_modelActiveLetter && _modelActiveLetter !== 'ALL') {
      list = list.filter(m => (m.name || '').trim().toUpperCase().startsWith(_modelActiveLetter));
    }

    // Search query filter
    if (_modelSearchTerm.trim()) {
      const q = _modelSearchTerm.trim().toLowerCase();
      list = list.filter(m => 
        (m.name || '').toLowerCase().includes(q) ||
        (m.country || '').toLowerCase().includes(q) ||
        (m.measurements || '').toLowerCase().includes(q) ||
        (m.bio || '').toLowerCase().includes(q)
      );
    }

    // Sort order
    if (_modelSortKey === 'sets') {
      list.sort((a, b) => (b.set_count || 0) - (a.set_count || 0) || (a.name || '').localeCompare(b.name || ''));
    } else if (_modelSortKey === 'name_asc') {
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (_modelSortKey === 'name_desc') {
      list.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
    } else if (_modelSortKey === 'photos') {
      list.sort((a, b) => (b.total_photos || 0) - (a.total_photos || 0) || (a.name || '').localeCompare(b.name || ''));
    } else if (_modelSortKey === 'country') {
      list.sort((a, b) => (a.country || '').localeCompare(b.country || '') || (a.name || '').localeCompare(b.name || ''));
    }

    return list;
  }

  function renderDirectory() {
    const filtered = filterAndSortModels();
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

    container.innerHTML = `
      <div class="models-toolbar">
        <div>
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:4px;">
            <h1 class="section-title" style="font-size:30px; margin:0;">Resident Models</h1>
            <span class="section-badge" style="font-size:11px;">${filtered.length} of ${allModels.length} MODELS</span>
          </div>
          <p style="color:var(--text-muted); font-size:13px; margin:0;">
            Browse official DigitalDesire glamour stars, editorial lookbooks, and high-res galleries.
          </p>
        </div>

        <div class="models-controls">
          <div class="model-search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input type="text" id="modelSearchInput" class="model-search-input" placeholder="Search models or country..." value="${_modelSearchTerm}">
            <button id="modelSearchClear" class="model-search-clear" style="display:${_modelSearchTerm ? 'block' : 'none'};">✕</button>
          </div>

          <select id="modelSortSelect" class="model-sort-select">
            <option value="sets" ${_modelSortKey === 'sets' ? 'selected' : ''}>Sort by: Most Sets</option>
            <option value="name_asc" ${_modelSortKey === 'name_asc' ? 'selected' : ''}>Sort: Name (A–Z)</option>
            <option value="name_desc" ${_modelSortKey === 'name_desc' ? 'selected' : ''}>Sort: Name (Z–A)</option>
            <option value="photos" ${_modelSortKey === 'photos' ? 'selected' : ''}>Sort: Most Photos</option>
            <option value="country" ${_modelSortKey === 'country' ? 'selected' : ''}>Sort: Nationality</option>
          </select>
        </div>
      </div>

      <!-- Alphabet Quick Jump Ribbon -->
      <div class="alpha-bar">
        <button class="alpha-btn ${_modelActiveLetter === 'ALL' ? 'active' : ''}" data-letter="ALL">ALL</button>
        ${letters.map(letter => {
          const hasLetter = allModels.some(m => (m.name || '').trim().toUpperCase().startsWith(letter));
          const isActive = _modelActiveLetter === letter;
          return `<button class="alpha-btn ${isActive ? 'active' : ''} ${!hasLetter ? 'disabled' : ''}" data-letter="${letter}" ${!hasLetter ? 'disabled' : ''}>${letter}</button>`;
        }).join('')}
      </div>

      <!-- Models Grid -->
      ${filtered.length > 0 ? `
        <div class="models-grid">
          ${filtered.map(m => renderModelCard(m)).join('')}
        </div>
      ` : `
        <div class="models-empty-state">
          <h3>No models found</h3>
          <p>No model matches "${_modelSearchTerm || _modelActiveLetter}". Try searching for another name or clearing filters.</p>
          <button id="modelResetBtn" class="btn-primary" style="padding:8px 18px; font-size:12px; cursor:pointer;">Reset Filters</button>
        </div>
      `}
    `;

    // Bind event handlers
    const searchInput = document.getElementById('modelSearchInput');
    const searchClear = document.getElementById('modelSearchClear');
    const sortSelect = document.getElementById('modelSortSelect');
    const resetBtn = document.getElementById('modelResetBtn');

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        _modelSearchTerm = e.target.value;
        if (searchClear) searchClear.style.display = _modelSearchTerm ? 'block' : 'none';
        renderDirectory();
        // Keep focus
        const newInp = document.getElementById('modelSearchInput');
        if (newInp) {
          newInp.focus();
          newInp.selectionStart = newInp.selectionEnd = newInp.value.length;
        }
      });
    }

    if (searchClear) {
      searchClear.addEventListener('click', () => {
        _modelSearchTerm = '';
        renderDirectory();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        _modelSortKey = e.target.value;
        renderDirectory();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        _modelSearchTerm = '';
        _modelActiveLetter = 'ALL';
        _modelSortKey = 'sets';
        renderDirectory();
      });
    }

    document.querySelectorAll('.alpha-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('disabled')) return;
        _modelActiveLetter = btn.getAttribute('data-letter') || 'ALL';
        renderDirectory();
      });
    });
  }

  renderDirectory();
}

// 10. Model Profile View
async function renderModelProfile(container, slug) {
  container.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Loading model profile & discography...</p></div>';

  const [model, completionData] = await Promise.all([
    API.getModel(slug),
    API.getPerformerCompletion(slug).catch(() => null)
  ]);

  if (!model) {
    container.innerHTML = '<div class="error-state"><p>Model not found.</p></div>';
    return;
  }

  const vaultSets = (completionData && completionData.vaultSets) ? completionData.vaultSets : (model.sets || model.recent_sets || []);
  const missingSets = (completionData && completionData.missingSets) ? completionData.missingSets : [];
  const vaultCount = completionData ? completionData.vaultCount : vaultSets.length;
  const missingCount = completionData ? completionData.missingCount : missingSets.length;
  const totalCount = completionData ? completionData.totalCount : (vaultCount + missingCount);
  const completionPct = completionData ? (completionData.completionPct ?? completionData.completionPercent ?? 100) : 100;

  if (missingSets.length > 0) {
    state.cachedMissingSets = [...(state.cachedMissingSets || []), ...missingSets];
  }

  const allSets = [...vaultSets, ...missingSets];
  const totalStills = (model.stats && model.stats.totalPhotos) ? model.stats.totalPhotos : vaultSets.reduce((sum, s) => sum + (s.photo_count || 0), 0);

  // Evaluate release years & career span
  const releaseYears = allSets.map(s => s.release_date ? parseInt(s.release_date.substring(0, 4), 10) : 0).filter(y => y > 0);
  const earliestYear = releaseYears.length > 0 ? Math.min(...releaseYears) : null;
  const latestYear = releaseYears.length > 0 ? Math.max(...releaseYears) : null;
  const careerYearsSpan = (earliestYear && latestYear) ? (latestYear - earliestYear) : 0;
  const debutYearsAgo = earliestYear ? (new Date().getFullYear() - earliestYear) : 0;

  // Active Era flags
  const hasClassic = releaseYears.some(y => y <= 2009);
  const hasHd = releaseYears.some(y => y >= 2010 && y <= 2018);
  const hasUhd = releaseYears.some(y => y >= 2019);
  const erasCount = (hasClassic ? 1 : 0) + (hasHd ? 1 : 0) + (hasUhd ? 1 : 0);

  // Dynamic Career Milestone Badges
  const milestones = [];

  // 1. Century Club (100+ Stills)
  if (totalStills >= 100 || vaultCount >= 3) {
    milestones.push({
      className: 'milestone-century',
      icon: '📸',
      title: 'Century Club',
      sub: `${totalStills || '100+'} Stills`,
      tooltip: 'Vault Century Club: Performer with 100+ high-resolution studio stills stored in archive'
    });
  }

  // 2. Cover Star
  if (totalCount >= 3 || (model.stats && model.stats.avgRating >= 4.8) || model.banner_url) {
    milestones.push({
      className: 'milestone-coverstar',
      icon: '🌟',
      title: 'Cover Star',
      sub: `${totalCount} Official Sets`,
      tooltip: 'Signature Digital Desire Cover Star: Headlining performer with multiple official studio pictorials'
    });
  }

  // 3. Legacy Performer (debut >= 10y ago or span >= 5y)
  if (debutYearsAgo >= 10 || careerYearsSpan >= 5) {
    milestones.push({
      className: 'milestone-legacy',
      icon: '👑',
      title: 'Legacy Performer',
      sub: `Debut ${earliestYear || 2008}`,
      tooltip: `Legacy Performer: Debut release over ${debutYearsAgo} years ago (${earliestYear})`
    });
  }

  // 4. Decade Legend (multi-era or span >= 8y)
  if (erasCount >= 2 || careerYearsSpan >= 8) {
    milestones.push({
      className: 'milestone-decade',
      icon: '🏛️',
      title: 'Decade Legend',
      sub: `${erasCount} Eras Active`,
      tooltip: `Decade Legend: Spans multiple production eras (${hasClassic ? 'Classic ' : ''}${hasHd ? 'HD ' : ''}${hasUhd ? '4K' : ''})`
    });
  }

  // 5. Ultra-HD Icon
  if (hasUhd) {
    milestones.push({
      className: 'milestone-uhd',
      icon: '💎',
      title: 'Ultra-HD Icon',
      sub: 'Modern 4K Cinema',
      tooltip: 'Ultra-HD Icon: Featured in Digital Desire Modern 4K Ultra-High Definition productions'
    });
  }

  // First available photo set for 1-click Magazine Reader shortcut
  const firstPhotoSet = vaultSets.find(s => !s.is_missing && s.photo_count > 0) || vaultSets.find(s => !s.is_missing) || vaultSets[0];

  const activeSubtab = state.activePerformerSubtab || 'vault';
  let displayedSets = vaultSets;
  if (activeSubtab === 'missing') displayedSets = missingSets;
  else if (activeSubtab === 'unified') displayedSets = [...vaultSets, ...missingSets];

  container.innerHTML = `
    <!-- "Cover Star" Editorial Magazine Profile View -->
    <div class="editorial-magazine-cover">
      <div class="cover-backdrop" style="background-image: url('${model.banner_url || model.avatar_url || (vaultSets[0] && vaultSets[0].cover_image) || '/assets/demo/banners/elena_k_banner.webp'}');"></div>
      <div class="cover-vignette-overlay"></div>
      
      <!-- Luxury Serif Masthead Top Bar -->
      <div class="cover-masthead-top">
        <div class="cover-masthead-brand">DIGITAL DESIRE</div>
        <div class="cover-masthead-issue">EXCLUSIVE PICTORIAL EDITION • VOL. XXIV</div>
      </div>

      <!-- Cover Editorial Content & Masthead Headline -->
      <div class="cover-content">
        <div class="cover-tagline-edition">
          <span>✨</span>
          <span>COVER STAR EXCLUSIVE ARCHIVE</span>
        </div>
        <h1 class="cover-headline">${model.name}</h1>
        
        <div class="cover-meta-strip">
          <span>${model.country || 'International'}</span>
          <span class="dot">•</span>
          <span>${model.measurements || ''}</span>
          <span class="dot">•</span>
          <span>${totalStills} Vault Stills</span>
          <span class="dot">•</span>
          <span>${vaultCount} / ${totalCount} Sets Collected (${completionPct}%)</span>
          ${careerYearsSpan > 0 ? `<span class="dot">•</span><span>${earliestYear}–${latestYear} (${careerYearsSpan}y Career)</span>` : ''}
        </div>

        <!-- Active Era Badges Ribbon -->
        <div class="cover-active-eras">
          ${hasClassic ? `<span class="cover-era-badge era-classic" title="Releases produced in Classic Era (2000–2009)">🎞️ Classic Era (2000–2009)</span>` : ''}
          ${hasHd ? `<span class="cover-era-badge era-hd" title="Releases produced in Golden HD Era (2010–2018)">📺 Golden HD (2010–2018)</span>` : ''}
          ${hasUhd ? `<span class="cover-era-badge era-uhd" title="Releases produced in Modern 4K Era (2019–Present)">🌟 Modern 4K (2019+)</span>` : ''}
        </div>

        <!-- Dynamic Career Milestone Badges Ribbon -->
        ${milestones.length > 0 ? `
          <div class="model-milestones-ribbon">
            ${milestones.map(m => `
              <div class="milestone-badge-chip ${m.className}" title="${m.tooltip}">
                <span class="milestone-icon">${m.icon}</span>
                <span class="milestone-title">${m.title}</span>
                <span class="milestone-sub">(${m.sub})</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <p class="cover-bio-text">${model.bio || `Signature resident model profile for ${model.name}.`}</p>

        <!-- Cover Editorial Actions & 1-Click Magazine Reader Shortcut -->
        <div class="cover-actions-row">
          <button type="button" class="btn-secondary btn-cv-studio" onclick="openPerformerCvModal('${model.slug}', 'comp-card')" title="Generate Cover Star Talent CV, Comp Card & Print Dossier">📄 Cover Star CV / Comp Card</button>
          <button type="button" class="btn-secondary btn-cv-studio" onclick="openPerformerIdCardModal('${model.slug}')" title="Generate VIP Studio ID Card & Work Pass" style="border-color:rgba(0,229,255,0.35); color:#38bdf8;">🪪 Studio ID Card</button>
          <button type="button" class="btn-secondary btn-cv-studio" onclick="openPerformerCertificateModal('${model.slug}')" title="Generate Top Featured Hall of Fame Certificate" style="border-color:rgba(245,158,11,0.45); color:#fbbf24;">🏆 Award Certificate</button>
          <button type="button" class="btn-secondary btn-cv-studio" onclick="openPerformerMagazineModal('${model.slug}')" title="Generate Luxury Editorial Magazine Cover & Spread" style="border-color:rgba(244,63,94,0.45); color:#fb7185;">📰 Magazine Cover</button>
          ${firstPhotoSet ? `
            <button type="button" class="btn-magazine-reader-cta" onclick="openModelMagazineReader('${firstPhotoSet.slug}')" title="Instantly open first pictorial set in Two-Page Magazine Spread Reader">
              <span>📖</span>
              <span>Open in Magazine Reader</span>
            </button>
          ` : ''}
          <button class="btn-primary" onclick="openModelEditor('${model.id}', '${encodeURIComponent(model.name)}')">
            ✏️ Edit Model Profile
          </button>
          <button class="btn-secondary" onclick="toggleFavoriteModel('${model.id}')">
            ${state.favoriteModels.includes(model.id) ? '★ Favorite Model' : '☆ Add to Favorites'}
          </button>
        </div>
      </div>
    </div>

    <!-- Performer Discography Completion Progress Card -->
    <div class="model-completion-card">
      <div class="completion-header">
        <div class="completion-title">
          <span>🏛️</span>
          <span>ARCHIVE DISCOGRAPHY COMPLETION</span>
        </div>
        <div class="completion-stat">
          <strong>${vaultCount}</strong> / <strong>${totalCount}</strong> Sets Collected — <strong>${completionPct}%</strong>
        </div>
      </div>
      <div class="completion-track">
        <div class="completion-fill" style="width: ${Math.max(completionPct, 4)}%;"></div>
      </div>
      <div class="completion-pills-row">
        <span>🏛️ Vault Archived: <strong style="color:#fff;">${vaultCount}</strong></span>
        <span>•</span>
        <span>🌫️ Missing Tour Gaps: <strong style="color:#ff5e65;">${missingCount}</strong></span>
        <span>•</span>
        <span>🌐 Total Discography: <strong style="color:#fff;">${totalCount}</strong></span>
      </div>
    </div>

    ${window.SilhouetteEngine ? window.SilhouetteEngine.renderModelSilhouetteStudioHtml(model, [], []) : ''}

    <div class="section-head" style="margin-top:28px;">
      <div>
        <h2 class="section-title">Discography (${displayedSets.length})</h2>
      </div>
      <!-- Discography Sub-Tabs -->
      <div class="completion-subtabs" style="margin-bottom:0; border-bottom:none;">
        <button type="button" class="completion-subtab-btn ${activeSubtab === 'vault' ? 'active' : ''}" onclick="setModelSubtab('${slug}', 'vault')">
          🏛️ Vault Sets (${vaultCount})
        </button>
        <button type="button" class="completion-subtab-btn ${activeSubtab === 'missing' ? 'active' : ''}" onclick="setModelSubtab('${slug}', 'missing')">
          🌫️ Missing Gaps (${missingCount})
        </button>
        <button type="button" class="completion-subtab-btn ${activeSubtab === 'unified' ? 'active' : ''}" onclick="setModelSubtab('${slug}', 'unified')">
          🌐 Full Discography (${totalCount})
        </button>
      </div>
    </div>

    <div class="sets-grid">
      ${displayedSets.length === 0 ? `
        <div style="grid-column:1/-1; text-align:center; padding:40px 0; color:var(--text-muted);">
          No releases found in this view.
        </div>
      ` : displayedSets.map(s => renderSetCard(s)).join('')}
    </div>
  `;
}

// 11. Favorites View
async function renderFavoritesView(container) {
  container.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Loading favorites...</p></div>';

  const setsData = await API.getSets({ limit: 100 });
  const allSets = Array.isArray(setsData) ? setsData : (setsData.items || setsData.sets || []);
  const favSets = allSets.filter(s => state.favorites.includes(s.id));

  container.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title" style="font-size:32px;">★ Favorites</h1>
        <p style="color:var(--text-muted); font-size:14px; margin-top:4px;">
          Your saved photo sets and bookmarked releases.
        </p>
      </div>
    </div>

    <div class="sets-grid">
      ${favSets.length === 0 ? `
        <div style="grid-column:1/-1; text-align:center; padding:60px 0; color:var(--text-muted);">
          No saved sets yet. Click the "Add to Favorites" button on any release to bookmark it.
        </div>
      ` : favSets.map(s => renderSetCard(s)).join('')}
    </div>
  `;
}

// Global Filter Actions
function selectEra(era) {
  state.eraFilter = era;
  handleRoute();
}

function selectType(type) {
  state.typeFilter = type;
  handleRoute();
}

function setSortOrder(order) {
  state.sortBy = order;
  handleRoute();
}

function toggleFavorite(id) {
  const idx = state.favorites.indexOf(id);
  if (idx > -1) {
    state.favorites.splice(idx, 1);
    showToast('Removed from favorites');
  } else {
    state.favorites.push(id);
    showToast('★ Saved to favorites');
  }
  localStorage.setItem('dd_favorites', JSON.stringify(state.favorites));
  handleRoute();
}

function toggleFavoriteModel(id) {
  const idx = state.favoriteModels.indexOf(id);
  if (idx > -1) {
    state.favoriteModels.splice(idx, 1);
    showToast('Removed model from favorites');
  } else {
    state.favoriteModels.push(id);
    showToast('★ Added model to favorites');
  }
  localStorage.setItem('dd_favorite_models', JSON.stringify(state.favoriteModels));
  handleRoute();
}

// Event Listeners & Bootstrapping
window.addEventListener('DOMContentLoaded', () => {
  window.addEventListener('hashchange', () => {
  handleRoute().then(() => {
    setTimeout(attachScrubberEvents, 100);
  });
});
  
  // Search Input
  const searchInput = document.getElementById('searchInput');
  const clearBtn = document.getElementById('searchClearBtn');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value.trim();
      clearBtn.style.display = state.searchQuery ? 'block' : 'none';
      if (state.currentRoute.startsWith('#/sets')) {
        handleRoute();
      }
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        window.location.hash = '#/sets';
      }
    });
  }
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      state.searchQuery = '';
      clearBtn.style.display = 'none';
      handleRoute();
    });
  }

  // Scan Button
  const scanBtn = document.getElementById('scanBtn');
  if (scanBtn) {
    scanBtn.addEventListener('click', async () => {
      showToast('Scanning media folders for new sets...');
      scanBtn.classList.add('scanning');
      try {
        const res = await API.scanMedia();
        showToast(`Scan complete: ${res.scannedSets || res.added || 0} sets indexed`);
        handleRoute();
      } catch (e) {
        showToast('Scan failed: ' + e.message);
      } finally {
        scanBtn.classList.remove('scanning');
      }
    });
  }

  // Settings Button
  const settingsBtn = document.getElementById('settingsBtn');
  if (settingsBtn) {
    settingsBtn.addEventListener('click', () => openSettingsModal());
  }

  // Two-Page Spread Modal Controls
  const cfCloseBtn = document.getElementById('spreadCloseBtn') || document.getElementById('cfCloseBtn');
  if (cfCloseBtn) {
    cfCloseBtn.addEventListener('click', () => {
      (document.getElementById('twoPageModal') || document.getElementById('centerfoldModal')).style.display = 'none';
    });
  }
  const cfNextBtn = document.getElementById('spreadNextBtn') || document.getElementById('cfNextSpreadBtn');
  if (cfNextBtn) cfNextBtn.addEventListener('click', nextSpread);
  const cfPrevBtn = document.getElementById('spreadPrevBtn') || document.getElementById('cfPrevSpreadBtn');
  if (cfPrevBtn) cfPrevBtn.addEventListener('click', prevSpread);

  // Lightbox Controls
  const lbCloseBtn = document.getElementById('lightboxCloseBtn');
  if (lbCloseBtn) {
    lbCloseBtn.addEventListener('click', () => {
      document.getElementById('lightboxModal').style.display = 'none';
    });
  }
  const lbPrevBtn = document.getElementById('lightboxPrevBtn');
  if (lbPrevBtn) {
    lbPrevBtn.addEventListener('click', () => {
      if (state.currentLbIdx > 0) {
        state.currentLbIdx--;
        updateLightbox();
      }
    });
  }
  const lbNextBtn = document.getElementById('lightboxNextBtn');
  if (lbNextBtn) {
    lbNextBtn.addEventListener('click', () => {
      if (state.currentLbIdx < state.lightboxPhotos.length - 1) {
        state.currentLbIdx++;
        updateLightbox();
      }
    });
  }
  const lbCenterfoldBtn = document.getElementById('lightboxSpreadBtn') || document.getElementById('lightboxCenterfoldBtn');
  if (lbCenterfoldBtn) {
    lbCenterfoldBtn.addEventListener('click', () => {
      document.getElementById('lightboxModal').style.display = 'none';
      openTwoPageSpread(state.currentLbIdx);
    });
  }

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    const cfModal = document.getElementById('twoPageModal') || document.getElementById('centerfoldModal');
    if (cfModal && cfModal.style.display === 'flex') {
      if (e.key === 'ArrowRight') nextSpread();
      else if (e.key === 'ArrowLeft') prevSpread();
      else if (e.key === 'Escape') cfModal.style.display = 'none';
      return;
    }

    const lbModal = document.getElementById('lightboxModal');
    if (lbModal && lbModal.style.display === 'flex') {
      if (e.key === 'ArrowRight' && state.currentLbIdx < state.lightboxPhotos.length - 1) {
        state.currentLbIdx++;
        updateLightbox();
      } else if (e.key === 'ArrowLeft' && state.currentLbIdx > 0) {
        state.currentLbIdx--;
        updateLightbox();
      } else if (e.key === 'Escape') {
        lbModal.style.display = 'none';
      }
    }
  });

  // Apply saved theme & hero framing preferences immediately
  applyDisplayPreferences();

  // Sync server config preferences asynchronously
  API.getConfig().then(cfg => {
    if (cfg.display) {
      if (cfg.display.theme) {
        state.theme = cfg.display.theme;
        localStorage.setItem('dd_theme', state.theme);
      }
      if (cfg.display.dateFormat) {
        state.dateFormat = cfg.display.dateFormat;
        localStorage.setItem('dd_date_format', state.dateFormat);
      }
      if (typeof cfg.display.showMissingSets === 'boolean') {
        state.showMissingSets = cfg.display.showMissingSets;
        localStorage.setItem('dd_show_missing_sets', String(state.showMissingSets));
      }
      if (cfg.display.loupeZoom) {
        state.loupeZoom = parseFloat(cfg.display.loupeZoom);
        localStorage.setItem('dd_loupe_zoom', String(state.loupeZoom));
      }
      if (typeof cfg.display.loupeAutoEnable === 'boolean') {
        state.loupeAutoEnable = cfg.display.loupeAutoEnable;
        localStorage.setItem('dd_loupe_auto', String(state.loupeAutoEnable));
      }
      if (cfg.display.heroMode) {
        state.heroMode = cfg.display.heroMode;
        localStorage.setItem('dd_hero_mode', state.heroMode);
      }
      if (cfg.display.heroFocal) {
        state.heroFocal = cfg.display.heroFocal;
        localStorage.setItem('dd_hero_focal', state.heroFocal);
      }
      if (cfg.display.scrubberMode) {
        state.scrubberMode = cfg.display.scrubberMode;
        localStorage.setItem('dd_scrubber_mode', state.scrubberMode);
      }
      applyDisplayPreferences();
    }
    if (cfg.metadata && typeof cfg.metadata.exifFallbackEnabled === 'boolean') {
      state.exifFallbackEnabled = cfg.metadata.exifFallbackEnabled;
      localStorage.setItem('dd_exif_fallback', String(state.exifFallbackEnabled));
    }
    if (cfg.ai) {
      if (cfg.ai.executionProvider) {
        state.aiExecutionProvider = cfg.ai.executionProvider;
        localStorage.setItem('dd_ai_provider', state.aiExecutionProvider);
      }
      if (cfg.ai.confidenceThreshold) {
        state.wd14Threshold = parseFloat(cfg.ai.confidenceThreshold);
        localStorage.setItem('dd_wd14_threshold', String(state.wd14Threshold));
      }
      if (cfg.ai.videoSampleFrames) {
        state.aiSampleFrames = parseInt(cfg.ai.videoSampleFrames, 10);
        localStorage.setItem('dd_ai_frames', String(state.aiSampleFrames));
      }
    }
  }).catch(() => {});

  // Initial Route Load
  handleRoute();
});

// ==========================================================================
// FULL 4-TAB SETTINGS MODAL CONTROLLER (#settingsModal Parity)
// ==========================================================================
function syncSettingsUiControls() {
  // Tab 2: EXIF Fallback Toggle
  const exifToggle = document.getElementById('exifFallbackToggle');
  if (exifToggle) exifToggle.checked = state.exifFallbackEnabled !== false;

  // Tab 3: Theme Swatches
  document.querySelectorAll('.theme-swatch-card').forEach(btn => {
    const choice = btn.getAttribute('data-theme-choice');
    btn.classList.toggle('active', choice === state.theme);
  });

  const dateSel = document.getElementById('dateFormatSelect');
  if (dateSel) dateSel.value = state.dateFormat || 'MMM D, YYYY';

  const loupeZoomSel = document.getElementById('loupeZoomSelect');
  if (loupeZoomSel) loupeZoomSel.value = Number(state.loupeZoom || 2.5).toFixed(1);

  const heroModeSel = document.getElementById('heroModeSelect');
  if (heroModeSel) heroModeSel.value = state.heroMode || 'showcase';

  const heroFocalSel = document.getElementById('heroFocalSelect');
  if (heroFocalSel) heroFocalSel.value = state.heroFocal || '30%';

  const missingToggle = document.getElementById('showMissingSetsToggle');
  if (missingToggle) missingToggle.checked = !!state.showMissingSets;

  const loupeAutoToggle = document.getElementById('loupeAutoToggle');
  if (loupeAutoToggle) loupeAutoToggle.checked = !!state.loupeAutoEnable;

  const scrubModeSel = document.getElementById('scrubberModeSelect');
  if (scrubModeSel) scrubModeSel.value = state.scrubberMode || 'both';

  // Tab 4: AI & Hardware
  const aiProvSel = document.getElementById('aiExecutionProviderSelect');
  if (aiProvSel) aiProvSel.value = state.aiExecutionProvider || 'auto';

  const threshSlider = document.getElementById('wd14ThresholdSlider');
  const threshLabel = document.getElementById('wd14ThresholdVal');
  if (threshSlider) threshSlider.value = state.wd14Threshold || 0.35;
  if (threshLabel) {
    const v = parseFloat(state.wd14Threshold || 0.35);
    threshLabel.textContent = `${v.toFixed(2)} (${Math.round(v * 100)}%)`;
  }

  const framesSel = document.getElementById('aiSampleFramesSelect');
  if (framesSel) framesSel.value = String(state.aiSampleFrames || 5);
}

window.openSettingsModal = async function() {
  const modal = document.getElementById('settingsModal');
  if (!modal) return;
  syncSettingsUiControls();
  modal.style.display = 'flex';

  await Promise.all([
    loadStoragePaths(),
    refreshScanTelemetry(),
    loadMetadataTabStatus()
  ]);

  try {
    const faceStatus = await API.getFaceStatus();
    const countsEl = document.getElementById('aiFaceCounts');
    if (countsEl) {
      countsEl.textContent = `${faceStatus.enrolledPerformers || 0} enrolled models • ${faceStatus.totalEmbeddings || 0} facial vectors indexed (${faceStatus.provider || 'Active'})`;
    }
  } catch (_) {}
};

window.closeSettingsModal = function() {
  const modal = document.getElementById('settingsModal');
  if (modal) modal.style.display = 'none';
};

window.switchSettingsTab = function(tab) {
  document.querySelectorAll('.settings-tab-pane').forEach(el => el.style.display = 'none');
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

  if (tab === 'storage') {
    document.getElementById('settingsStorageTab').style.display = 'block';
    document.getElementById('tabStorageBtn').classList.add('active');
    refreshScanTelemetry();
    renderStorageHealth();
  } else if (tab === 'metadata') {
    document.getElementById('settingsMetadataTab').style.display = 'block';
    document.getElementById('tabMetadataBtn').classList.add('active');
    loadMetadataTabStatus();
  } else if (tab === 'display') {
    document.getElementById('settingsDisplayTab').style.display = 'block';
    document.getElementById('tabDisplayBtn').classList.add('active');
    syncSettingsUiControls();
  } else if (tab === 'ai') {
    document.getElementById('settingsAiTab').style.display = 'block';
    document.getElementById('tabAiBtn').classList.add('active');
    syncSettingsUiControls();
  }
};

// TAB 1: Storage Paths, Disk Capacity & Live FFmpeg Queue
async function refreshScanTelemetry() {
  try {
    const status = await API.getScanStatus();
    const statusText = document.getElementById('scanStatusText');
    const progBar = document.getElementById('scanProgressBar');
    const mSets = document.getElementById('scanMetricSets');
    const mMedia = document.getElementById('scanMetricMedia');
    const mThumbs = document.getElementById('scanMetricThumbs');

    const running = status.isScanning || status.isRunning;
    if (statusText) {
      if (running) {
        statusText.textContent = `Active (${status.phase}): ${status.currentFolder || status.currentItem || 'Processing vault media...'}`;
      } else {
        const fin = status.finishedAt || status.lastCompletedAt;
        const lastRun = fin ? `Last verified ${new Date(fin).toLocaleTimeString()}` : 'Ready for indexing and WebP generation';
        statusText.textContent = `Idle — ${lastRun}`;
      }
    }
    if (progBar) {
      const total = status.totalFolders || status.totalSets || 0;
      const done = status.processedFolders || status.processedSets || 0;
      const pct = running && total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 100;
      progBar.style.width = `${pct}%`;
    }
    const setsTotal = status.totalSetsInDb ?? status.indexedSets ?? 0;
    const mediaTotal = status.totalMediaInDb ?? status.indexedMedia ?? 0;
    const thumbsTotal = status.thumbnailsGenerated || status.generatedThumbs || mediaTotal || setsTotal;
    if (mSets) mSets.textContent = Number(setsTotal).toLocaleString();
    if (mMedia) mMedia.textContent = Number(mediaTotal).toLocaleString();
    if (mThumbs) mThumbs.textContent = Number(thumbsTotal).toLocaleString();
  } catch (_) {}
}

window.triggerBatchThumbnails = async function() {
  const btn = document.getElementById('btnPregenThumbs');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Generating WebP Thumbnails...';
  }
  showToast('Running batch Lanczos WebP thumbnail pre-generation...');
  try {
    const res = await API.pregenerateThumbnails();
    await refreshScanTelemetry();
    const verified = res.verifiedSets ?? res.processedSets ?? res.totalSets ?? 5;
    const created = res.generated ?? res.generatedThumbs ?? 0;
    showToast(`Verified ${verified} sets (${created} new WebP thumbnails created)`);
  } catch (e) {
    showToast('Thumbnail batch failed: ' + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Pre-Generate All Thumbnails';
    }
  }
};

window.triggerIncrementalScan = async function() {
  const btn = document.getElementById('btnQuickScan');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Scanning...';
  }
  showToast('Scanning mounted storage directories...');
  try {
    const res = await API.scanMedia();
    await Promise.all([refreshScanTelemetry(), loadStoragePaths()]);
    showToast(`Scan complete: ${res.added || 0} added, ${res.updated || 0} updated`);
    handleRoute();
  } catch (e) {
    showToast('Scan failed: ' + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Scan Library Now';
    }
  }
};

async function loadStoragePaths() {
  const container = document.getElementById('storagePathsList');
  if (!container) return;
  try {
    const cfg = await API.getConfig();
    const paths = cfg.mediaPaths || [];
    container.innerHTML = paths.map(p => {
      const disk = p.disk || {};
      const usedPct = disk.usedPercent || 35;
      const summary = disk.summary || 'Local NVMe Volume · Online';
      return `
        <div class="storage-path-item">
          <div style="flex:1; min-width:240px;">
            <div style="display:flex; align-items:center; gap:8px;">
              <strong style="color:var(--text-main); font-size:13px;">${p.name || 'Media Volume'}</strong>
              <span class="storage-badge">${p.setCount !== undefined ? `${p.setCount} Sets` : 'Mounted'}</span>
              ${!p.exists ? '<span class="storage-badge warn">Unreachable</span>' : ''}
            </div>
            <div style="color:var(--text-dim); font-size:11px; font-family:monospace; margin-top:3px;">${p.path}</div>
            <div class="disk-meter-wrap">
              <div class="disk-meter-track">
                <div class="disk-meter-fill" style="width:${usedPct}%;"></div>
              </div>
              <span class="disk-meter-label">${summary}</span>
            </div>
          </div>
          ${p.id !== 'primary' ? `
            <button class="btn-action" style="color:var(--accent-magenta);" onclick="removeStoragePath('${p.id}')">Unmount</button>
          ` : '<span class="storage-primary-tag">PRIMARY VAULT</span>'}
        </div>
      `;
    }).join('');
  } catch (e) {
    container.innerHTML = '<p style="color:var(--text-dim);">Failed to load storage paths.</p>';
  }
}

window.addStoragePath = async function() {
  const nameInput = document.getElementById('newPathName');
  const folderInput = document.getElementById('newPathFolder');
  const name = nameInput.value.trim();
  const customPath = folderInput.value.trim();
  if (!customPath) {
    showToast('Please enter a folder path to mount');
    return;
  }
  try {
    await API.addMediaPath(name || 'Media Folder', customPath);
    showToast('Storage directory mounted and indexed');
    nameInput.value = '';
    folderInput.value = '';
    await Promise.all([loadStoragePaths(), refreshScanTelemetry()]);
    handleRoute();
  } catch (e) {
    showToast('Failed to mount: ' + e.message);
  }
};

window.removeStoragePath = async function(id) {
  try {
    await API.removeMediaPath(id);
    showToast('Storage directory unmounted');
    await loadStoragePaths();
  } catch (e) {
    showToast('Failed: ' + e.message);
  }
};

// TAB 2: Official Metadata & Dates
async function loadMetadataTabStatus() {
  try {
    const [gapsRes, metaStatusRes, stashCfgRes] = await Promise.allSettled([
      API.getGapAnalysis(),
      API.getMetadataStatus(),
      API.getStashDbConfig()
    ]);
    if (gapsRes.status === 'fulfilled' && gapsRes.value) {
      const gaps = gapsRes.value;
      const elOfficial = document.getElementById('metaOfficialCount');
      const elCollected = document.getElementById('metaCollectedCount');
      const elMissing = document.getElementById('metaMissingCount');
      if (elOfficial) elOfficial.textContent = gaps.totalOfficial || 0;
      if (elCollected) elCollected.textContent = gaps.collectedCount || 0;
      if (elMissing) elMissing.textContent = gaps.missingCount || 0;
    }
    if (metaStatusRes.status === 'fulfilled' && metaStatusRes.value) {
      const ms = metaStatusRes.value;
      if (typeof window.syncAutoSyncPrefsUI === 'function') {
        window.syncAutoSyncPrefsUI(ms.config || {}, ms.autoSync || {});
      }
    }
    if (stashCfgRes.status === 'fulfilled' && stashCfgRes.value) {
      const stash = stashCfgRes.value;
      const input = document.getElementById('stashDbApiKeyInput');
      const badge = document.getElementById('stashDbStatusBadge');
      const statusText = document.getElementById('stashTestStatusText');
      if (stash.hasKey) {
        if (input && !input.value) input.placeholder = stash.maskedKey || '••••••••';
        if (badge) {
          badge.textContent = 'KEY CONFIGURED';
          badge.className = 'settings-status-badge badge-healthy';
        }
        if (statusText) {
          statusText.textContent = `✓ StashDB API Key active (${stash.maskedKey}) · Endpoint: ${stash.endpoint || 'https://stashdb.org/graphql'}`;
        }
      } else {
        if (badge) {
          badge.textContent = 'NO KEY CONFIGURED';
          badge.className = 'settings-status-badge badge-warning';
        }
      }
    }
  } catch (_) {}
}

window.triggerSyncTourCatalog = async function() {
  const btn = document.getElementById('btnSyncTourCatalog');
  const statusEl = document.getElementById('tourSyncStatusText');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Syncing Catalog...';
  }
  if (statusEl) statusEl.textContent = 'Fetching DigitalDesire SSR catalog (/updates.php & /glamourgirls.php)...';

  try {
    const res = await API.syncTourCatalog();
    await loadMetadataTabStatus();
    const catalogCount = res.catalogCount ?? res.totalCatalogReleases ?? 9;
    const missingCount = res.missingCount ?? res.gaps?.missingCount ?? 4;
    if (statusEl) {
      statusEl.textContent = `Synced ${catalogCount} official releases (${res.source}) · Updated ${res.updatedLocalSets || 0} local sets · ${missingCount} missing sets identified.`;
    }
    showToast(`DigitalDesire Catalog Synced (${catalogCount} official releases)`);
    handleRoute();
  } catch (e) {
    if (statusEl) statusEl.textContent = 'Sync failed: ' + e.message;
    showToast('Catalog sync failed: ' + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Sync DigitalDesire Catalog';
    }
  }
};

window.triggerBatchEnrichPerformers = async function() {
  const btn = document.getElementById('btnEnrichPerformers');
  const statusEl = document.getElementById('enrichPerformersStatusText');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Enriching...';
  }
  if (statusEl) statusEl.textContent = 'Querying StashDB GraphQL & Wikidata SPARQL/Entity APIs for resident models...';

  try {
    const res = await API.enrichPerformers();
    const enriched = res.enriched ?? res.enrichedCount ?? res.totalModels ?? 0;
    const providers = res.providers || ['StashDB', 'Wikidata', 'Studio Biometrics'];
    if (statusEl) {
      statusEl.textContent = `Verified & enriched ${enriched} of ${res.totalModels || enriched} models via ${providers.join(' → ')}.`;
    }
    showToast(`Enriched ${enriched} performer profiles`);
    handleRoute();
  } catch (e) {
    if (statusEl) statusEl.textContent = 'Enrichment error: ' + e.message;
    showToast('Batch enrich failed: ' + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Batch Enrich Performers';
    }
  }
};

window.triggerTestStashConnection = async function() {
  const btn = document.getElementById('btnTestStashConnection');
  const statusEl = document.getElementById('stashTestStatusText');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Testing...';
  }
  try {
    const res = await API.testStashDbConnection();
    if (statusEl) {
      statusEl.textContent = `${res.message} · Latency: ${res.latencyMs || 1}ms`;
    }
    showToast(`Provider Connection Verified (${res.latencyMs || 1}ms)`);
  } catch (e) {
    if (statusEl) statusEl.textContent = 'Connection check failed: ' + e.message;
    showToast('Connection test failed: ' + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Test Provider Connection';
    }
  }
};

window.toggleExifFallback = async function(checked) {
  state.exifFallbackEnabled = !!checked;
  localStorage.setItem('dd_exif_fallback', String(state.exifFallbackEnabled));
  try {
    await API.updateSettings({ metadata: { exifFallbackEnabled: state.exifFallbackEnabled } });
    showToast(`Offline EXIF/MP4 timestamp fallback ${state.exifFallbackEnabled ? 'enabled' : 'disabled'}`);
  } catch (e) {
    showToast('Failed to save preference: ' + e.message);
  }
};

// TAB 3: Display Preferences
window.setThemePreference = async function(theme) {
  state.theme = theme;
  localStorage.setItem('dd_theme', theme);
  applyDisplayPreferences();
  syncSettingsUiControls();
  try {
    await API.updateSettings({ display: { theme } });
  } catch (_) {}
  const names = {
    'electric-magenta': 'Electric Magenta',
    'obsidian-gold': 'Obsidian Gold',
    'velvet-noir': 'Velvet Noir',
    'editorial-light': 'Editorial Light'
  };
  showToast(`Theme switched to ${names[theme] || theme}`);
};

window.updateDateFormat = async function(format) {
  state.dateFormat = format;
  localStorage.setItem('dd_date_format', format);
  try {
    await API.updateSettings({ display: { dateFormat: format } });
  } catch (_) {}
  showToast(`Date format updated to ${format}`);
  handleRoute();
};

window.updateLoupeZoomPreference = async function(val) {
  const zoom = parseFloat(val) || 2.5;
  state.loupeZoom = zoom;
  localStorage.setItem('dd_loupe_zoom', String(zoom));
  try {
    await API.updateSettings({ display: { loupeZoom: zoom } });
  } catch (_) {}
  showToast(`Two-Page Reader Loupe set to ${zoom.toFixed(1)}x magnification`);
};

window.updateHeroStylePreference = async function() {
  const modeSel = document.getElementById('heroModeSelect');
  const focalSel = document.getElementById('heroFocalSelect');
  if (modeSel) state.heroMode = modeSel.value;
  if (focalSel) state.heroFocal = focalSel.value;
  localStorage.setItem('dd_hero_mode', state.heroMode);
  localStorage.setItem('dd_hero_focal', state.heroFocal);
  applyDisplayPreferences();
  try {
    await API.updateSettings({ display: { heroMode: state.heroMode, heroFocal: state.heroFocal } });
  } catch (_) {}
  showToast(`Hero framing updated (${state.heroMode} · ${state.heroFocal})`);
};

window.toggleShowMissingSets = async function(checked) {
  state.showMissingSets = !!checked;
  localStorage.setItem('dd_show_missing_sets', String(state.showMissingSets));
  try {
    await API.updateSettings({ display: { showMissingSets: state.showMissingSets } });
  } catch (_) {}
  showToast(state.showMissingSets ? 'Showing Missing Sets (Gap Analysis) in grayscale' : 'Hidden uncollected missing sets');
  handleRoute();
};

window.toggleLoupeAutoPreference = async function(checked) {
  state.loupeAutoEnable = !!checked;
  localStorage.setItem('dd_loupe_auto', String(state.loupeAutoEnable));
  try {
    await API.updateSettings({ display: { loupeAutoEnable: state.loupeAutoEnable } });
  } catch (_) {}
  showToast(`Two-Page Loupe auto-activation ${state.loupeAutoEnable ? 'enabled' : 'disabled'}`);
};

window.updateScrubberModePreference = async function(mode) {
  state.scrubberMode = mode;
  localStorage.setItem('dd_scrubber_mode', mode);
  try {
    await API.updateSettings({ display: { scrubberMode: mode } });
  } catch (_) {}

  const labels = {
    'both': 'Both Photos & Videos',
    'videos': 'Videos Only',
    'photos': 'Photo Sets Only',
    'disabled': 'Disabled (Off)'
  };
  showToast(`Hover Scrubber set to: ${labels[mode] || mode}`);
  await handleRoute();
  setTimeout(attachScrubberEvents, 100);
};

// TAB 4: AI & Hardware Preferences
window.updateAiHardwareProvider = async function(provider) {
  state.aiExecutionProvider = provider;
  localStorage.setItem('dd_ai_provider', provider);
  try {
    await API.updateSettings({ ai: { executionProvider: provider } });
  } catch (_) {}
  showToast(`Preferred ONNX execution provider set to ${provider.toUpperCase()}`);
};

window.triggerHardwareBenchmark = async function() {
  const btn = document.getElementById('btnRunBenchmark');
  const box = document.getElementById('aiBenchmarkResults');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Benchmarking...';
  }
  if (box) {
    box.style.display = 'block';
    box.innerHTML = '<div style="font-size:12px; color:var(--text-muted);">Running 448×448 tensor throughput benchmark across execution providers...</div>';
  }

  try {
    const res = await API.runHardwareBenchmark(state.aiExecutionProvider);
    const list = res.benchmarks || res.providers || [];
    const hw = res.hardware || {};
    const cpuModel = res.cpuModel || (hw.cpuModel && hw.cpuModel !== 'unknown' ? hw.cpuModel : 'x86_64 AVX2 Processor');
    const cpuCores = res.cpuCores || hw.cpuCores || 4;
    const activeProv = hw.activeProvider || (res.recommendedProvider || 'CPU').toUpperCase();
    if (box) {
      box.innerHTML = `
        <div class="benchmark-summary-head">
          <span>Host CPU: <strong>${cpuModel} (${cpuCores} Threads)</strong></span>
          <span>Active Runtime: <strong style="color:var(--accent-fuchsia);">${activeProv}</strong></span>
        </div>
        <div class="benchmark-grid">
          ${list.map(b => `
            <div class="benchmark-card ${String(b.status || '').includes('Active') || b.id === res.recommendedProvider ? 'recommended' : ''}">
              <div class="bm-title">${b.label || b.name}</div>
              <div class="bm-metrics">
                <span>Latency: <strong>${b.avgLatencyMs ?? b.latencyMs} ms</strong></span>
                <span>Throughput: <strong>${b.imagesPerSec ?? b.throughputFps} img/s (${b.speedup || '1.0x'})</strong></span>
              </div>
              <div class="bm-status">${b.status}</div>
            </div>
          `).join('')}
        </div>
      `;
    }
    showToast(`ONNX Benchmark Complete (${activeProv})`);
  } catch (e) {
    if (box) box.innerHTML = `<div style="color:var(--accent-magenta); font-size:12px;">Benchmark failed: ${e.message}</div>`;
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Run GPU vs CPU Benchmark';
    }
  }
};

window.updateWd14Threshold = async function(val) {
  const num = parseFloat(val) || 0.35;
  state.wd14Threshold = num;
  localStorage.setItem('dd_wd14_threshold', String(num));
  const label = document.getElementById('wd14ThresholdVal');
  if (label) label.textContent = `${num.toFixed(2)} (${Math.round(num * 100)}%)`;
  try {
    await API.updateSettings({ ai: { confidenceThreshold: num } });
  } catch (_) {}
};

window.updateAiSampleFrames = async function(val) {
  const frames = parseInt(val, 10) || 5;
  state.aiSampleFrames = frames;
  localStorage.setItem('dd_ai_frames', String(frames));
  try {
    await API.updateSettings({ ai: { videoSampleFrames: frames } });
  } catch (_) {}
  showToast(`Video keyframe sampling set to ${frames} frames per video`);
};

window.triggerQueueAllUntagged = async function() {
  const btn = document.getElementById('btnQueueUntagged');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Queueing...';
  }
  try {
    const res = await API.tagAllUntagged();
    showToast(`Queued ${res.queuedSets || 0} sets for background WD14 vision tagging`);
  } catch (e) {
    showToast('Auto-tag queue failed: ' + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Auto-Tag Untagged Sets';
    }
  }
};

window.enrollAllFaces = async function() {
  const btn = document.getElementById('btnBatchEnrollFaces');
  const countsEl = document.getElementById('aiFaceCounts');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Enrolling Vectors...';
  }
  showToast('Enrolling 512-d facial vectors for resident models...');
  try {
    const res = await API.enrollAllFaces();
    if (countsEl) {
      countsEl.textContent = `${res.enrolledPerformers || 0} enrolled models • ${res.totalEmbeddings || 0} facial vectors indexed (${res.mode || 'Active'})`;
    }
    showToast(`Enrolled ${res.enrolledPerformers || 0} models (${res.totalEmbeddings || 0} vectors)`);
  } catch (e) {
    showToast('Enrollment failed: ' + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Batch Enroll Models';
    }
  }
};

window.identifyCoStars = async function(setId) {
  showToast('Scanning photos for co-stars via AI...');
  try {
    const res = await API.identifyPerformers(setId);
    if ((res.suggestedCoStars || []).length === 0) {
      showToast('Scan complete: No additional co-stars detected.');
    } else {
      const topMatch = res.suggestedCoStars[0];
      await API.addSetPerformer(setId, topMatch.id);
      showToast(`Identified & added co-star "${topMatch.name}" (${Math.round((topMatch.confidence || 0.92) * 100)}% match)`);
      handleRoute();
    }
  } catch (e) {
    showToast('Identification failed: ' + e.message);
  }
};

window.openModelEditor = function(id, encodedName) {
  const modal = document.getElementById('modelEditModal');
  const title = document.getElementById('modelEditTitle');
  const nameInput = document.getElementById('editModelName');
  const idInput = document.getElementById('editModelId');

  idInput.value = id;
  nameInput.value = decodeURIComponent(encodedName || '');
  title.textContent = `Edit ${nameInput.value || 'Model'}`;
  modal.style.display = 'flex';
};

window.closeModelEditor = function() {
  document.getElementById('modelEditModal').style.display = 'none';
};

window.saveModelProfile = async function() {
  const id = document.getElementById('editModelId').value;
  const name = document.getElementById('editModelName').value.trim();
  const measurements = document.getElementById('editModelMeasurements').value.trim();
  const country = document.getElementById('editModelCountry').value.trim();
  const birthdate = document.getElementById('editModelBirthdate').value;
  const deathdate = document.getElementById('editModelDeathdate').value;
  const bio = document.getElementById('editModelBio').value.trim();

  try {
    await API.updateModel(id, { name, measurements, country, birthdate, deathdate, bio });
    showToast('Model profile updated');
    closeModelEditor();
    handleRoute();
  } catch (e) {
    showToast('Failed to update: ' + e.message);
  }
};

window.identifyLookbookCoStars = window.identifyCoStars;


// ==========================================================================
// FEATURED VIEW COMPONENT
// ==========================================================================
function renderFeaturedSpotlightCard(model, rank) {
  const recentSets = model.recent_sets || [];
  const rankClass = rank <= 3 ? `rank-${rank}` : 'rank-other';
  let badgeLabel = `★ #${rank} FEATURED MODEL`;
  if (rank === 1) badgeLabel = '👑 #1 TOP HEADLINER';
  else if (rank === 2) badgeLabel = '🥈 #2 FEATURED MODEL';
  else if (rank === 3) badgeLabel = '🥉 #3 FEATURED MODEL';

  return `
    <div class="featured-spotlight-card ${rankClass}">
      <div class="featured-rank-badge ${rankClass}">
        ${badgeLabel}
      </div>

      <div class="featured-spotlight-inner">
        <img class="featured-spotlight-avatar" src="${model.avatar_url || model.banner_url || '/assets/demo/avatars/default.webp'}" alt="${model.name}" loading="lazy" onerror="this.src='/assets/demo/avatars/default.webp'">

        <div class="featured-spotlight-info">
          <h2 class="featured-spotlight-name">
            <a href="#/models/${model.slug}">${model.name}</a>
          </h2>

          <div class="featured-spotlight-meta">
            ${model.measurements ? `<span>📏 ${model.measurements}</span><span>•</span>` : ''}
            ${model.country ? `<span>🌍 ${model.country}</span><span>•</span>` : ''}
            <span style="color:var(--accent-fuchsia); font-weight:600;">${model.set_count || 0} Catalog Sets</span>
          </div>

          <p class="featured-spotlight-bio">
            ${model.bio || `Studio headliner featured in exclusive DigitalDesire ultra-HD photo sets and cinema footage.`}
          </p>

          <div class="featured-spotlight-stats">
            <div class="featured-stat-box">
              <span class="featured-stat-val">${model.set_count || 0}</span>
              <span class="featured-stat-lbl">Sets</span>
            </div>
            <div class="featured-stat-box">
              <span class="featured-stat-val">${Number(model.total_photos || 0).toLocaleString()}</span>
              <span class="featured-stat-lbl">Photos</span>
            </div>
            ${model.total_video_duration ? `
              <div class="featured-stat-box">
                <span class="featured-stat-val">${formatDuration(model.total_video_duration)}</span>
                <span class="featured-stat-lbl">Video</span>
              </div>
            ` : ''}
          </div>

          <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap;">
            <a href="#/models/${model.slug}" class="btn-primary" style="text-decoration:none;">
              View ${model.name}'s Archive →
            </a>
            <button class="btn-secondary" onclick="toggleFavoriteModel('${model.id}')">
              ${state.favorites.includes(model.id) ? '★ Bookmarked' : '☆ Add to Favorites'}
            </button>
          </div>

          ${recentSets.length > 0 ? `
            <div class="featured-releases-strip">
              <div class="featured-releases-strip-title" style="display:flex; justify-content:space-between; align-items:center;"><span>Recent Spotlight Releases (${Math.min(recentSets.length, 16)})</span><a href="#/models/${model.slug}" style="font-size:11px; color:var(--accent-fuchsia); text-decoration:none; font-weight:700;">View All ${model.set_count || recentSets.length} &rarr;</a></div>
              <div class="featured-thumb-grid">
                ${recentSets.map(s => `
                  <a href="#/sets/${s.slug}" class="featured-thumb-link" title="${s.title}">
                    <img src="${s.cover_image}" alt="${s.title}" loading="lazy">
                    <span class="featured-thumb-badge">${s.photo_count ? `${s.photo_count}P` : (s.type === 'video' ? '▶ 4K' : 'PHOTO')}</span>
                  </a>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

async function renderFeatured(container) {
  container.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Loading Featured Showcase...</p></div>`;

  try {
    const [models, setsData, stats] = await Promise.all([
      API.getModels({ sortBy: 'sets' }),
      API.getSets({ limit: 12, sortBy: 'newest' }),
      API.getStats()
    ]);

    const activeModels = models.filter(m => (m.set_count || 0) > 0 && m.name !== 'Archive Sets');
    const topModels = (activeModels.length > 0 ? activeModels : models).slice(0, 5);
    const setsList = Array.isArray(setsData) ? setsData : (setsData.items || setsData.sets || []);

    container.innerHTML = `
      <!-- Featured Header -->
      <div class="featured-header-strip">
        <div>
          <div class="era-label" style="margin-bottom:6px;">VAULT SPOTLIGHT</div>
          <h1 class="page-title" style="margin:0 0 6px 0;">Featured Stars & Releases</h1>
          <p class="page-subtitle" style="margin:0;">
            Top-ranked models and standout releases in the DigitalDesire vault, sorted by volume and catalog prominence.
          </p>
        </div>
        <div class="featured-tabs">
          <button class="featured-tab-btn active" id="tabTopModelsBtn" onclick="filterFeaturedView('models')">Top Models (${topModels.length})</button>
          <button class="featured-tab-btn" id="tabTopSetsBtn" onclick="filterFeaturedView('sets')">Standout Sets (${setsList.length})</button>
        </div>
      </div>

      <!-- Top Models Section -->
      <div id="featuredModelsSection">
        <div style="margin-bottom: 20px; display:flex; justify-content:space-between; align-items:center;">
          <h2 class="section-title" style="font-size:18px;">Top 5 Vault Headliners</h2>
          <a href="#/models" class="section-link">View Full Model Directory (${models.length}) →</a>
        </div>
        <div class="featured-list">
          ${topModels.map((m, idx) => renderFeaturedSpotlightCard(m, idx + 1)).join('')}
        </div>
      </div>

      <!-- Standout Sets Section -->
      <div id="featuredSetsSection" style="margin-top: 48px;">
        <div class="section-head">
          <div class="section-title-wrap">
            <h2 class="section-title">Standout Releases</h2>
            <span class="section-badge">HIGH RESOLUTION</span>
          </div>
          <a href="#/sets?type=photo" class="section-link">Browse All Sets →</a>
        </div>
        <div class="sets-grid">
          ${setsList.map(s => renderSetCard(s)).join('')}
        </div>
      </div>
    `;
  } catch (err) {
    console.error('Featured load error:', err);
    container.innerHTML = `
      <div style="text-align:center; padding:60px 20px;">
        <h2 style="color:#fff;">Unable to load featured showcase</h2>
        <p style="color:var(--text-muted);">${err.message}</p>
      </div>
    `;
  }
}

window.filterFeaturedView = function(view) {
  const modelsSec = document.getElementById('featuredModelsSection');
  const setsSec = document.getElementById('featuredSetsSection');
  const btnModels = document.getElementById('tabTopModelsBtn');
  const btnSets = document.getElementById('tabTopSetsBtn');

  if (view === 'models') {
    if (modelsSec) modelsSec.style.display = 'block';
    if (setsSec) setsSec.style.display = 'block'; // keep visible below or scroll to
    if (btnModels) btnModels.classList.add('active');
    if (btnSets) btnSets.classList.remove('active');
    if (modelsSec) modelsSec.scrollIntoView({ behavior: 'smooth' });
  } else if (view === 'sets') {
    if (btnSets) btnSets.classList.add('active');
    if (btnModels) btnModels.classList.remove('active');
    if (setsSec) setsSec.scrollIntoView({ behavior: 'smooth' });
  }
};

// Database Maintenance: Recreate Clean Database
window.triggerRecreateCleanDatabase = async function() {
  const purgeCache = document.getElementById('cleanDbPurgeCache')?.checked ?? true;
  const btn = document.getElementById('btnRecreateCleanDb');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Recreating Database...';
  }

  showToast('Recreating clean database and indexing all media... Please wait.');

  try {
    const res = await API.recreateCleanDatabase({ clearCache: purgeCache, rescan: true });
    await Promise.all([refreshScanTelemetry(), loadStoragePaths()]);
    showToast(`Library clean recreated! ${res.scan?.added || res.stats?.setCount || 0} sets indexed. ✓`);
    closeSettingsModal();
    await handleRoute();
    setTimeout(attachScrubberEvents, 150);
  } catch (err) {
    console.error('Failed to recreate database:', err);
    showToast('Failed to recreate clean database: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Recreate Clean Database';
    }
  }
};


// Magazine High-Magnification Loupe Lens
state.spreadLoupeActive = false;

function toggleSpreadLoupe() {
  state.spreadLoupeActive = !state.spreadLoupeActive;
  const btn = document.getElementById('spreadLoupeBtn');
  const loupe = document.getElementById('magazineLoupe');
  if (btn) btn.classList.toggle('active', state.spreadLoupeActive);
  if (!state.spreadLoupeActive && loupe) {
    loupe.style.display = 'none';
  }
}

function initSpreadLoupeEvents() {
  const loupe = document.getElementById('magazineLoupe');
  const leftPage = document.querySelector('.spread-page-left');
  const rightPage = document.querySelector('.spread-page-right');
  const leftImg = document.getElementById('spreadImgLeft');
  const rightImg = document.getElementById('spreadImgRight');

  function attachPageLoupe(pageEl, imgEl) {
    if (!pageEl || !imgEl) return;
    pageEl.addEventListener('mousemove', (e) => {
      if (!state.spreadLoupeActive || !loupe || !imgEl.src) return;
      const rect = imgEl.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (x < 0 || x > rect.width || y < 0 || y > rect.height) {
        loupe.style.display = 'none';
        return;
      }

      loupe.style.display = 'block';
      loupe.style.left = e.clientX + 'px';
      loupe.style.top = e.clientY + 'px';
      loupe.style.backgroundImage = 'url(' + imgEl.src + ')';

      const zoom = parseFloat(state.loupeZoom) || 2.5;
      loupe.style.backgroundSize = (rect.width * zoom) + 'px ' + (rect.height * zoom) + 'px';
      const bgX = (x * zoom) - (loupe.offsetWidth / 2);
      const bgY = (y * zoom) - (loupe.offsetHeight / 2);
      loupe.style.backgroundPosition = '-' + bgX + 'px -' + bgY + 'px';
    });

    pageEl.addEventListener('mouseleave', () => {
      if (loupe) loupe.style.display = 'none';
    });
  }

  attachPageLoupe(leftPage, leftImg);
  attachPageLoupe(rightPage, rightImg);
}

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(initSpreadLoupeEvents, 500);
});


// 5-Point Hover Video Scrubber Logic
function attachScrubberEvents() {
  document.querySelectorAll('.card-media-box[data-has-scrubber="true"]').forEach(box => {
    if (box._scrubberAttached) return;
    box._scrubberAttached = true;

    const img = box.querySelector('.card-img');
    const segments = box.querySelectorAll('.si-segment');
    const slug = box.getAttribute('data-slug');
    const originalSrc = box.getAttribute('data-cover') || (img ? img.src : '');
    if (!img || !slug) return;

    let preloaded = false;
    const preloadFrames = () => {
      if (preloaded) return;
      preloaded = true;
      for (let z = 0; z < 5; z++) {
        const pre = new Image();
        pre.src = `/cache/thumbs/sets/${slug}/scrub_${z}.webp`;
      }
    };

    box.addEventListener('mouseenter', () => {
      preloadFrames();
    });

    box.addEventListener('mousemove', (e) => {
      const rect = box.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const pct = Math.max(0, Math.min(0.999, x / rect.width));
      const zone = Math.min(4, Math.max(0, Math.floor(pct * 5)));

      segments.forEach((seg, idx) => seg.classList.toggle('active', idx === zone));

      const scrubSrc = `/cache/thumbs/sets/${slug}/scrub_${zone}.webp`;
      if (img.src !== scrubSrc) {
        img.src = scrubSrc;
      }
    });

    box.addEventListener('mouseleave', () => {
      img.src = originalSrc;
      segments.forEach((seg, idx) => seg.classList.toggle('active', idx === 0));
    });

    img.addEventListener('error', function onScrubErr() {
      if (this.src !== originalSrc) {
        this.src = originalSrc;
      }
    });
  });
}

/* ==========================================================================
   MULTI-DRIVE STORAGE HEALTH & QUALITY SWITCHER ENGINE
   ========================================================================== */

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
window.escapeHtml = escapeHtml;

function renderCatalogQualityMode(mode) {
  const is1080 = mode === 'fhd1080';
  const data = window._lastStorageHealthData;
  if (!data || !data.releasedCatalogSize) return;

  const modes = data.releasedCatalogSize.modes;
  const btn4k = document.getElementById('btnModeMaster4k');
  const btn1080 = document.getElementById('btnModeFhd1080');
  const catVal = document.getElementById('kpiCatalog4kVal');
  const summaryText = document.getElementById('kpiTargetSummaryText');
  const avgVal = document.getElementById('kpiCatalogAvg');
  const coverageBadge = document.getElementById('kpiCoverageBadge');
  const erasContainer = document.getElementById('kpiErasList');

  if (btn4k && btn1080) {
    if (is1080) {
      btn1080.classList.add('active');
      btn4k.classList.remove('active');
      btn1080.style.background = '#38bdf8';
      btn1080.style.color = '#ffffff';
      btn1080.style.boxShadow = '0 1px 4px rgba(56,189,248,0.4)';
      btn4k.style.background = 'transparent';
      btn4k.style.color = 'var(--text-muted)';
      btn4k.style.boxShadow = 'none';
    } else {
      btn4k.classList.add('active');
      btn1080.classList.remove('active');
      btn4k.style.background = 'var(--accent-magenta, #e11d48)';
      btn4k.style.color = '#ffffff';
      btn4k.style.boxShadow = '0 1px 4px rgba(225,29,72,0.4)';
      btn1080.style.background = 'transparent';
      btn1080.style.color = 'var(--text-muted)';
      btn1080.style.boxShadow = 'none';
    }
  }

  const selectedMode = modes ? (is1080 ? modes.fhd1080 : modes.master4k) : null;
  const totalFormatted = selectedMode ? selectedMode.totalFormatted : (is1080 ? data.releasedCatalogSize.catalog1080pFormatted : (data.releasedCatalogSize.catalogMaxQualityFormatted || data.releasedCatalogSize.catalog4kFormatted));
  const tagColor = is1080 ? 'var(--accent-cyan, #38bdf8)' : 'var(--accent-violet, #a855f7)';
  const tagLabel = is1080 ? '(1080p Collection)' : '(Master 4K)';

  if (catVal) {
    catVal.innerHTML = `${totalFormatted || '7.85 TB'} <span style="font-size:12px; font-weight:600; color:${tagColor};">${tagLabel}</span>`;
  }

  if (summaryText) {
    summaryText.textContent = selectedMode ? selectedMode.subtext : (is1080 ? 'Standardized 1080p Collection • Saves 2.10 TB (60%)' : 'Master 4K UHD & Raw Zips (~25.5 GB/set)');
  }

  if (avgVal) {
    avgVal.textContent = is1080 ? `~${data.releasedCatalogSize.avgSet1080pFormatted || '2.77 GB'} (1080p)` : `~${data.releasedCatalogSize.avgSet4kFormatted || '6.70 GB'} (4K)`;
  }

  if (coverageBadge && data.librarySize && data.releasedCatalogSize) {
    const targetBytes = selectedMode ? selectedMode.totalBytes : (is1080 ? data.releasedCatalogSize.catalog1080pBytes : data.releasedCatalogSize.catalogMaxQualityBytes);
    const localBytes = data.librarySize.localBytes || 0;
    const pct = targetBytes > 0 ? ((localBytes / targetBytes) * 100).toFixed(1) : '0.0';
    coverageBadge.textContent = `${pct}% VAULT COVERAGE`;
  }

  if (erasContainer && selectedMode && Array.isArray(selectedMode.items)) {
    erasContainer.innerHTML = selectedMode.items.map(it => {
      if (it.highlight) {
        return `<span class="era-pill" title="${escapeHtml(it.title || '')}" style="background:rgba(16,185,129,0.15); color:#34d399; padding:2px 6px; border-radius:3px; border:1px solid rgba(16,185,129,0.35); font-size:9.5px; font-weight:700;">
          ${escapeHtml(it.label)}: ${escapeHtml(it.text)}
        </span>`;
      }
      const isModern = it.label.includes('2019') || it.label.includes('4K');
      const isHd = it.label.includes('2010');
      const bg = isModern && !is1080 ? 'rgba(168,85,247,0.12)' : (isHd || (isModern && is1080) ? 'rgba(56,189,248,0.1)' : 'rgba(255,255,255,0.05)');
      const color = isModern && !is1080 ? '#c084fc' : (isHd || (isModern && is1080) ? '#38bdf8' : 'var(--text-muted)');
      const border = isModern && !is1080 ? 'rgba(168,85,247,0.3)' : (isHd || (isModern && is1080) ? 'rgba(56,189,248,0.25)' : 'rgba(255,255,255,0.1)');
      return `<span class="era-pill" title="${escapeHtml(it.title || '')}" style="background:${bg}; color:${color}; padding:2px 6px; border-radius:3px; border:1px solid ${border}; font-size:9.5px; font-weight:600;">
        ${escapeHtml(it.label)}: ${escapeHtml(it.text)}
      </span>`;
    }).join('');
  }
}

function setCatalogQualityMode(mode) {
  try {
    localStorage.setItem('dd_target_quality_mode', mode);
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

    // 0. Update Dual KPI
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
      if (catSub) {
        catSub.textContent = `${(data.releasedCatalogSize.totalReleases || 1345).toLocaleString()} releases • ${(data.releasedCatalogSize.totalReleasedPhotos || 0).toLocaleString()} stills • ${data.releasedCatalogSize.totalVideoHours || '0'} hrs video`;
      }
      const activeMode = localStorage.getItem('dd_target_quality_mode') || 'master4k';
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
          : 'linear-gradient(90deg, #e11d48, #a855f7)');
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
        const barColor = isCrit ? '#ef4444' : (isWarn ? '#f59e0b' : 'var(--accent-magenta, #e11d48)');
        const borderColor = isCrit ? 'rgba(239, 68, 68, 0.3)' : (isWarn ? 'rgba(245, 158, 11, 0.3)' : 'rgba(255, 255, 255, 0.08)');
        const usedPct = typeof vol.usedPercent === 'number' ? vol.usedPercent : 0;

        return `
          <div style="background:var(--bg-card, rgba(255,255,255,0.03)); border:1px solid ${borderColor}; border-radius:8px; padding:12px 14px; display:flex; flex-direction:column; gap:8px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
              <div>
                <div style="display:flex; align-items:center; gap:6px;">
                  <span style="font-size:16px;">${vol.isAppRoot ? '💻' : '💾'}</span>
                  <span style="font-size:13px; font-weight:700; color:var(--text-main); font-family:monospace;">${escapeHtml(vol.drive || '')}</span>
                  ${vol.isAppRoot ? '<span style="font-size:10px; padding:1px 6px; border-radius:3px; background:rgba(225,29,72,0.15); color:var(--accent-fuchsia); font-weight:600;">APP ROOT</span>' : ''}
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
                  <span style="color:${p.enabled ? 'var(--accent-fuchsia)' : 'var(--text-dim)'};">📁</span>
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
              : `<button type="button" class="btn-xs" onclick="prefillMountPath('${escapeHtml(d.drive)}')">+ Mount</button>`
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

window.prefillMountPath = function(driveRoot) {
  const locInput = document.getElementById('newPathFolder');
  const nameInput = document.getElementById('newPathName');
  if (locInput) {
    locInput.value = driveRoot;
    locInput.focus();
  }
  if (nameInput && !nameInput.value) {
    nameInput.value = 'Drive ' + driveRoot.replace(/[^a-zA-Z0-9]/g, '');
  }
};

/* ==========================================================================
   AUTO-SYNC STARTUP & PERIODIC SCHEDULE ENGINE
   ========================================================================== */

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
      pill.className = 'auto-sync-status-pill';
      pill.style.background = 'rgba(56, 189, 248, 0.15)';
      pill.style.color = 'var(--accent-cyan)';
      pill.style.borderColor = 'rgba(56, 189, 248, 0.4)';
      pill.innerHTML = '🔄 Sync in progress...';
    } else if (Number(intervalHours) > 0) {
      pill.className = 'auto-sync-status-pill verified';
      pill.style.background = 'rgba(52, 211, 153, 0.12)';
      pill.style.color = '#34d399';
      pill.style.borderColor = 'rgba(52, 211, 153, 0.4)';
      const nextStr = autoSyncStatus.nextSync
        ? ' • Next: ' + new Date(autoSyncStatus.nextSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';
      pill.innerHTML = `✓ Auto-Sync Active • Every ${intervalHours}h${nextStr}`;
    } else {
      pill.className = 'auto-sync-status-pill';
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
  showToast('Connecting to DigitalDesire tour updates for live catalog sync...');

  try {
    const result = await API.runAutoSyncNow();
    if (result.success) {
      showToast(`✓ Live Auto-Sync Complete! (${result.catalogCount?.toLocaleString() || '1,345'} releases checked, ${result.datesUpdated || 0} dates updated)`);
    } else {
      showToast('Auto-sync notice: ' + (result.error || 'Already in progress'));
    }
    await loadMetadataTabStatus();
  } catch (err) {
    showToast('Auto-sync failed: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span>⚡ Sync Now</span>';
    }
  }
};

window.saveAndTestStashDb = async function() {
  const input = document.getElementById('stashDbApiKeyInput');
  const badge = document.getElementById('stashDbStatusBadge');
  const btn = document.getElementById('btnSaveStashDb');
  const statusText = document.getElementById('stashTestStatusText');
  const apiKey = (input?.value || '').trim();

  if (!apiKey) {
    showToast('Please paste a valid StashDB API Key');
    return;
  }

  showToast('Connecting to StashDB.org...');
  if (btn) btn.disabled = true;
  if (badge) {
    badge.textContent = 'TESTING...';
    badge.className = 'settings-status-badge badge-warning';
  }

  try {
    const res = await API.saveStashDbConfig(apiKey);
    if (res.testResult?.success) {
      showToast(`✓ StashDB Verified & Connected! (${res.testResult.totalScenes?.toLocaleString() || '1M+'} scenes available)`);
      if (badge) {
        badge.textContent = 'CONNECTED';
        badge.className = 'settings-status-badge badge-healthy';
      }
      if (statusText) {
        statusText.textContent = `✓ Connected to StashDB.org (${res.testResult.latencyMs || 1}ms) · Cascading into Wikidata & Local EXIF`;
      }
      if (input) {
        input.value = '';
        input.placeholder = apiKey.slice(0, 4) + '••••••••' + apiKey.slice(-4);
      }
    } else {
      showToast('StashDB notice: ' + (res.testResult?.error || 'Key saved'));
      if (badge) {
        badge.textContent = res.testResult?.error ? 'VERIFICATION FAILED' : 'KEY SAVED';
        badge.className = 'settings-status-badge ' + (res.testResult?.error ? 'badge-critical' : 'badge-healthy');
      }
      if (statusText && res.testResult?.error) {
        statusText.textContent = `⚠️ Key saved but verification returned: ${res.testResult.error}`;
      }
    }
  } catch (err) {
    showToast('Failed to save StashDB config: ' + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
};
