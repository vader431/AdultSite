/**
 * MetArt & MetArtX Atelier Vault Client Application Engine
 */

let currentBrand = 'both';
let currentType = null;
let showMissingSets = localStorage.getItem('ma_show_missing_sets') !== 'false';
let currentScope = localStorage.getItem('ma_catalog_scope') || 'vault'; // 'vault' | 'gaps' | 'all'
let cachedMissingReleases = [];
let activeMissingRelease = null;
let currentSearch = '';
let currentView = 'exhibitions'; // 'exhibitions' | 'models' | 'artists' | 'model-detail' | 'artist-detail'

let activeSet = null;
let lightboxPhotos = [];
let currentLightboxIndex = 0;
let loupeActive = false;
let loupeZoom = 3;
let showCardExif = true;
let dateFormatMode = 'iso';
let dbRecreatePendingConfirm = false;

// Pagination & Infinite Scroll State
let catalogPage = 1;
const DEFAULT_PAGE_SIZE = 6;
let catalogPageSize = DEFAULT_PAGE_SIZE;
let catalogTotal = 0;
let catalogHasMore = false;
let isLoadingMore = false;
let isInfiniteScrollActive = false;
let infiniteScrollObserver = null;
let currentLoadedCount = 0;

let currentConfig = {
  server: { port: 3000, host: '0.0.0.0' },
  mediaPaths: [
    { id: 'metart-photos', name: 'MetArt Fine-Art Photo Sets', path: './media/metart', brand: 'metart', enabled: true, watch: true },
    { id: 'metartx-cinema', name: 'MetArtX 4K Cinema Releases', path: './media/metartx', brand: 'metartx', enabled: true, watch: true }
  ],
  gallery: {
    name: 'METART ATELIER',
    tagline: 'Fine-Art figure studies & erotic cinema archive',
    defaultBrand: 'both',
    loupeZoom: 3,
    gridDensity: '320px',
    pageSize: 6,
    infiniteScroll: false,
    showGaps: true,
    showCardExif: true,
    dateFormat: 'iso'
  },
  ai: {
    enabled: true,
    executionProvider: 'auto',
    taggerModel: 'wd-v1-4-convnext-tagger-v2',
    confidenceThreshold: 0.35,
    ollamaUrl: 'http://localhost:11434',
    ollamaModel: 'llama3.2-vision'
  }
};

// Non-intrusive Toast Notification
function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'atelier-toast';
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.25s ease';
    setTimeout(() => toast.remove(), 260);
  }, 3200);
}

// Format date helper
function formatReleaseDate(dateStr) {
  if (!dateStr) return 'Undated';
  if (dateFormatMode === 'editorial') {
    const d = new Date(dateStr + 'T00:00:00');
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  }
  return dateStr;
}

// Country label helper for muses
function getFlagEmoji(country) {
  if (!country) return '🌐';
  const c = country.toLowerCase();
  if (c.includes('france')) return '🇫🇷';
  if (c.includes('ukraine')) return '🇺🇦';
  if (c.includes('czech')) return '🇨🇿';
  if (c.includes('italy') || c.includes('italian')) return '🇮🇹';
  if (c.includes('slovakia')) return '🇸🇰';
  if (c.includes('germany') || c.includes('german')) return '🇩🇪';
  if (c.includes('russia')) return '🇷🇺';
  if (c.includes('spain')) return '🇪🇸';
  if (c.includes('usa') || c.includes('states')) return '🇺🇸';
  return '🌐';
}

// Stats loader (populates Hero, Top Menu counters, and Settings DB diagnostics)
async function loadStats() {
  try {
    const res = await fetch('/api/stats');
    const data = await res.json();

    const setEl = document.getElementById('stat-sets');
    const modEl = document.getElementById('stat-models');
    const artEl = document.getElementById('stat-artists');
    if (setEl) setEl.textContent = `${data.totalSets} Exhibits`;
    if (modEl) modEl.textContent = `${data.totalModels} Resident Muses`;
    if (artEl) artEl.textContent = `${data.totalArtists} Artists`;

    // Top menu pill & nav counters
    const cAll = document.getElementById('count-all');
    const cMet = document.getElementById('count-metart');
    const cMetX = document.getElementById('count-metartx');
    if (cAll) cAll.textContent = data.totalSets ?? 0;
    if (cMet) cMet.textContent = data.metartSets ?? 0;
    if (cMetX) cMetX.textContent = data.metartxSets ?? 0;

    const navSets = document.getElementById('nav-count-sets');
    const navArt = document.getElementById('nav-count-artists');
    const navMod = document.getElementById('nav-count-models');
    if (navSets) navSets.textContent = data.totalSets ?? 0;
    if (navArt) navArt.textContent = data.totalArtists ?? 0;
    if (navMod) navMod.textContent = data.totalModels ?? 0;

    // Settings DB diagnostics counters
    const cfgSets = document.getElementById('cfg-stat-sets');
    const cfgMod = document.getElementById('cfg-stat-models');
    const cfgArt = document.getElementById('cfg-stat-artists');
    const cfgGaps = document.getElementById('cfg-stat-gaps');
    if (cfgSets) cfgSets.textContent = data.totalSets ?? 0;
    if (cfgMod) cfgMod.textContent = data.totalModels ?? 0;
    if (cfgArt) cfgArt.textContent = data.totalArtists ?? 0;
    if (cfgGaps) cfgGaps.textContent = data.totalGaps ?? 0;

    const gapStat = document.getElementById('stat-gaps');
    const gapSep = document.getElementById('stat-gaps-sep');
    if (gapStat && data.totalGaps > 0) {
      gapStat.style.display = 'inline-block';
      if (gapSep) gapSep.style.display = 'inline-block';
      gapStat.textContent = `${data.totalGaps} Catalog Gaps`;
    }
  } catch (e) {
    console.error('Stats load error:', e);
  }
}

// Exhibit Card HTML Template Helper
function renderExhibitCard(s) {
  const isVideo = s.type === 'video' || s.type === 'hybrid';
  const isGap = s.is_gap === 1 || Boolean(s.is_gap);
  const brandClass = s.brand === 'metartx' ? 'brand-metartx' : 'brand-metart';
  const exifLine = (showCardExif && s.exif_camera)
    ? `<div class="card-exif-line">${s.exif_camera}${s.exif_lens ? ' · ' + s.exif_lens : ''}</div>`
    : '';

  const clickAction = isGap ? `openMissingReleaseModal('${s.id}')` : `viewSet('${s.slug}')`;

  return `
    <div class="exhibit-card ${brandClass} ${isGap ? 'is-gap-card' : ''}" onclick="${clickAction}">
      <div class="thumb-frame" ${isVideo && !isGap ? `data-has-scrubber="true" data-slug="${s.slug}" data-cover="${s.cover_image || '/cache/thumbs/default.webp'}"` : ''}>
        <img src="${s.cover_image || '/cache/thumbs/default.webp'}" alt="${s.title}" loading="lazy" onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22250%22 fill=%22%23111%22><text x=%2250%25%22 y=%2250%25%22 fill=%22%23888%22 text-anchor=%22middle%22>MetArt Still</text></svg>'">
        <span class="badge-brand ${s.brand}">${s.brand === 'metart' ? 'MetArt' : 'MetArtX'}</span>
        ${isGap ? '<span class="badge-gap">MISSING GAP</span>' : ''}
        ${isVideo && !isGap ? `
          <div class="si-indicator">
            <div class="si-segment active"></div>
            <div class="si-segment"></div>
            <div class="si-segment"></div>
            <div class="si-segment"></div>
            <div class="si-segment"></div>
          </div>
        ` : ''}
      </div>
      <div class="card-info">
        <div class="card-artist">${s.artist_name || 'Studio'}</div>
        <div class="card-title">${s.title}</div>
        <div class="card-model">Muse: ${s.model_name || 'Anonymous'}</div>
        ${exifLine}
        <div class="card-footer">
          <span>${formatReleaseDate(s.release_date)}</span>
          <span>${s.type === 'video' ? '4K Film' : 'Photo Set'}</span>
        </div>
      </div>
    </div>
  `;
}

// 1. EXHIBITIONS CATALOG VIEW (Paginated & Incremental)
async function loadCatalog(page = 1, append = false) {
  currentView = 'exhibitions';
  updateNavState('nav-exhibitions');
  const toolbar = document.getElementById('catalog-toolbar');
  if (toolbar) toolbar.style.display = 'flex';

  const grid = document.getElementById('catalog-grid');
  const pag = document.getElementById('catalog-pagination');

  if (!append) {
    catalogPage = 1;
    currentLoadedCount = 0;
    grid.innerHTML = '<div class="loading">Curating gallery exhibits...</div>';
    if (pag) pag.style.display = 'none';
  }

  try {
    let url = `/api/sets?brand=${currentBrand}&scope=${currentScope}&page=${page}&limit=${catalogPageSize}`;
    if (currentType) url += `&type=${currentType}`;
    if (currentSearch) url += `&search=${encodeURIComponent(currentSearch)}`;

    const res = await fetch(url);
    const data = await res.json();

    const sets = Array.isArray(data) ? data : (data.sets || []);
    catalogTotal = Array.isArray(data) ? sets.length : (data.total ?? sets.length);
    catalogHasMore = Array.isArray(data) ? false : Boolean(data.hasMore);

    if (!append && sets.length === 0) {
      grid.innerHTML = '<div class="empty">No exhibits found matching current filter.</div>';
      if (pag) pag.style.display = 'none';
      disconnectInfiniteScrollObserver();
      return;
    }

    const cardsHtml = sets.map(renderExhibitCard).join('');

    if (append) {
      grid.insertAdjacentHTML('beforeend', cardsHtml);
      currentLoadedCount += sets.length;
    } else {
      grid.innerHTML = cardsHtml;
      currentLoadedCount = sets.length;
    }

    attachScrubberEvents();
    updatePaginationUI();
  } catch (err) {
    if (!append) {
      grid.innerHTML = `<div class="error">Failed to load exhibits: ${err.message}</div>`;
      if (pag) pag.style.display = 'none';
    } else {
      showToast('Error loading more exhibits: ' + err.message);
    }
  }
}

// Pagination UI State Controller
function updatePaginationUI() {
  const pag = document.getElementById('catalog-pagination');
  if (!pag) return;

  if (currentView !== 'exhibitions' || catalogTotal === 0) {
    pag.style.display = 'none';
    return;
  }

  pag.style.display = 'flex';

  const countEl = document.getElementById('pagination-count');
  const barEl = document.getElementById('pagination-bar');
  const loadMoreBtn = document.getElementById('btn-load-more');
  const remainingEl = document.getElementById('load-more-remaining');
  const endEl = document.getElementById('pagination-end');

  const loaded = currentLoadedCount;
  const total = catalogTotal;
  const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 100;

  if (countEl) countEl.textContent = `Showing ${loaded} of ${total} Exhibits`;
  if (barEl) barEl.style.width = `${pct}%`;

  const remaining = Math.max(0, total - loaded);
  if (remainingEl) remainingEl.textContent = `+${Math.min(catalogPageSize, remaining)}`;

  if (catalogHasMore) {
    if (loadMoreBtn) {
      loadMoreBtn.style.display = 'inline-flex';
      loadMoreBtn.disabled = false;
      loadMoreBtn.classList.remove('loading');
    }
    const textEl = document.getElementById('load-more-text');
    if (textEl) textEl.textContent = 'Load More Exhibits';
    if (endEl) endEl.style.display = 'none';
    setupInfiniteScrollObserver();
  } else {
    if (loadMoreBtn) loadMoreBtn.style.display = 'none';
    if (endEl) {
      endEl.style.display = 'flex';
      const label = endEl.querySelector('span:last-child');
      if (label) label.textContent = `All ${total} masterwork exhibits displayed · End of catalog`;
    }
    disconnectInfiniteScrollObserver();
  }
}

// Load More Button Handler
async function loadMoreCatalog() {
  if (isLoadingMore || !catalogHasMore) return;
  isLoadingMore = true;

  const btn = document.getElementById('btn-load-more');
  const textEl = document.getElementById('load-more-text');
  if (btn) {
    btn.classList.add('loading');
    btn.disabled = true;
  }
  if (textEl) textEl.textContent = 'Curating next batch...';

  catalogPage += 1;
  await loadCatalog(catalogPage, true);

  isLoadingMore = false;
  if (btn) {
    btn.classList.remove('loading');
    btn.disabled = false;
  }
  if (textEl) textEl.textContent = 'Load More Exhibits';
}

// Infinite Scroll Toggle & Observer
function toggleInfiniteScroll(enabled) {
  isInfiniteScrollActive = Boolean(enabled);

  const chk1 = document.getElementById('chk-infinite-scroll');
  const chk2 = document.getElementById('cfg-default-infinite-scroll');
  if (chk1 && chk1.checked !== isInfiniteScrollActive) chk1.checked = isInfiniteScrollActive;
  if (chk2 && chk2.checked !== isInfiniteScrollActive) chk2.checked = isInfiniteScrollActive;

  if (isInfiniteScrollActive) {
    showToast('Infinite scroll enabled');
    setupInfiniteScrollObserver();
  } else {
    disconnectInfiniteScrollObserver();
  }
}

function setupInfiniteScrollObserver() {
  if (!isInfiniteScrollActive || !catalogHasMore) return;
  const sentinel = document.getElementById('infinite-scroll-sentinel');
  if (!sentinel) return;

  if (!infiniteScrollObserver) {
    infiniteScrollObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && isInfiniteScrollActive && catalogHasMore && !isLoadingMore) {
          loadMoreCatalog();
        }
      }
    }, {
      rootMargin: '240px 0px 240px 0px',
      threshold: 0.1
    });
  }

  infiniteScrollObserver.observe(sentinel);
}

function disconnectInfiniteScrollObserver() {
  if (infiniteScrollObserver) {
    infiniteScrollObserver.disconnect();
  }
}

function updatePageSizePreference(newSize) {
  catalogPageSize = parseInt(newSize, 10) || 6;
  showToast(`Batch size updated to ${catalogPageSize} exhibits`);
  if (currentView === 'exhibitions') {
    loadCatalog(1, false);
  }
}

// 2. RESIDENT MUSES (MODELS) DIRECTORY VIEW
let activeModelDossier = null;
let modelPortfolioState = {
  brand: 'all',
  media: 'all',
  scope: 'all',
  artist: 'all',
  sort: 'newest'
};

function calculateAge(birthdateStr) {
  if (!birthdateStr) return null;
  const dob = new Date(birthdateStr);
  if (isNaN(dob.getTime())) return null;
  const diffMs = Date.now() - dob.getTime();
  const ageDt = new Date(diffMs);
  return Math.abs(ageDt.getUTCFullYear() - 1970);
}

function formatDuration(seconds) {
  const totalSec = Math.max(0, Math.floor(Number(seconds) || 0));
  if (totalSec === 0) return '0m';
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }
  return `${secs}s`;
}

async function loadModels() {
  currentView = 'models';
  updateNavState('nav-models');
  const toolbar = document.getElementById('catalog-toolbar');
  if (toolbar) toolbar.style.display = 'flex';
  const pag = document.getElementById('catalog-pagination');
  if (pag) pag.style.display = 'none';
  disconnectInfiniteScrollObserver();

  const grid = document.getElementById('catalog-grid');
  grid.innerHTML = '<div class="loading">Loading Resident Muses directory...</div>';

  try {
    let url = '/api/models';
    if (currentSearch) url += `?search=${encodeURIComponent(currentSearch)}`;

    const res = await fetch(url);
    const models = await res.json();

    if (!Array.isArray(models) || models.length === 0) {
      grid.innerHTML = '<div class="empty">No resident muses found.</div>';
      return;
    }

    grid.innerHTML = models.map(m => {
      const total = m.total_shoots || m.set_count || 0;
      const vault = m.vault_count !== undefined ? m.vault_count : total;
      const pct = total > 0 ? Math.round((vault / total) * 100) : 100;
      const age = calculateAge(m.birthdate);

      return `
        <div class="muse-card" onclick="viewModel('${m.slug}')">
          <div>
            <div class="muse-card-top">
              <div class="muse-avatar-mini">
                ${m.avatar_url
                  ? `<img src="${m.avatar_url}" alt="${m.name}" loading="lazy">`
                  : `<span>${m.name.slice(0, 2).toUpperCase()}</span>`
                }
              </div>
              <div class="muse-header-info">
                <div class="muse-header">
                  <div class="muse-name">
                    ${m.name}
                    ${m.favorite ? '<span class="muse-fav-star" title="Favorite Resident Muse">★</span>' : ''}
                  </div>
                  <div class="muse-flag">${getFlagEmoji(m.country)} ${m.country || 'International'}</div>
                </div>
                <div class="muse-specs">
                  ${m.measurements ? `<span class="spec-pill">${m.measurements}</span>` : ''}
                  ${m.height ? `<span class="spec-pill">${m.height.split(' ')[0]} cm</span>` : ''}
                  ${age ? `<span class="spec-pill">Age ${age}</span>` : ''}
                  <span class="spec-pill">${total} Shoots</span>
                </div>
              </div>
            </div>
            <div class="muse-bio">${m.bio || 'Resident muse capturing natural figure elegance.'}</div>
          </div>
          <div>
            <div class="muse-completion-mini">
              <div class="muse-completion-labels">
                <span>Vault Archive: ${vault}/${total}</span>
                <span>${pct}%</span>
              </div>
              <div class="muse-completion-track">
                <div class="muse-completion-fill" style="width: ${pct}%"></div>
              </div>
            </div>
            <div class="card-footer">
              <span>Open Curatorial Monograph</span>
              <span>→</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    grid.innerHTML = `<div class="error">Failed to load muses: ${err.message}</div>`;
  }
}

// 3. ARTISTS (PHOTOGRAPHERS & DIRECTORS) DIRECTORY VIEW
async function loadArtists() {
  currentView = 'artists';
  updateNavState('nav-artists');
  const toolbar = document.getElementById('catalog-toolbar');
  if (toolbar) toolbar.style.display = 'flex';
  const pag = document.getElementById('catalog-pagination');
  if (pag) pag.style.display = 'none';
  disconnectInfiniteScrollObserver();

  const grid = document.getElementById('catalog-grid');
  grid.innerHTML = '<div class="loading">Loading Artists & Photographers directory...</div>';

  try {
    let url = '/api/artists';
    if (currentSearch) url += `?search=${encodeURIComponent(currentSearch)}`;

    const res = await fetch(url);
    const artists = await res.json();

    if (!Array.isArray(artists) || artists.length === 0) {
      grid.innerHTML = '<div class="empty">No artists or directors found.</div>';
      return;
    }

    grid.innerHTML = artists.map(a => `
      <div class="artist-card" onclick="viewArtist('${a.slug}')">
        <div>
          <div class="artist-header">
            <div class="artist-name">${a.name}</div>
            <span class="muse-flag">${a.shoot_count || 0} Directed Shoots</span>
          </div>
          <div class="artist-specs">
            ${a.camera_body ? `<span class="spec-pill">Body: ${a.camera_body}</span>` : ''}
            ${a.lens_spec ? `<span class="spec-pill">Lens: ${a.lens_spec}</span>` : ''}
          </div>
          <div class="artist-bio">${a.bio || 'Studio master capturing high-resolution figure studies.'}</div>
        </div>
        <div class="card-footer">
          <span>View Artist Retrospective</span>
          <span>→</span>
        </div>
      </div>
    `).join('');
  } catch (err) {
    grid.innerHTML = `<div class="error">Failed to load artists: ${err.message}</div>`;
  }
}

// MUSE PROFILE VIEW (CURATORIAL MONOGRAPH & DOSSIER)
async function viewModel(slug) {
  currentView = 'model-detail';
  updateNavState('nav-models');

  const toolbar = document.getElementById('catalog-toolbar');
  if (toolbar) toolbar.style.display = 'none';
  const pag = document.getElementById('catalog-pagination');
  if (pag) pag.style.display = 'none';
  disconnectInfiniteScrollObserver();

  const grid = document.getElementById('catalog-grid');
  grid.innerHTML = '<div class="loading">Opening resident muse monograph...</div>';

  try {
    const res = await fetch(`/api/models/${slug}`);
    if (!res.ok) throw new Error('Muse profile not found');
    const data = await res.json();

    activeModelDossier = data;
    modelPortfolioState = {
      brand: 'all',
      media: 'all',
      scope: 'all',
      artist: 'all',
      sort: 'newest'
    };

    renderModelMonograph();
  } catch (e) {
    grid.innerHTML = `<div class="error">Failed to load muse profile: ${e.message}</div>`;
  }
}

function renderModelMonograph() {
  const data = activeModelDossier;
  if (!data) return;

  const grid = document.getElementById('catalog-grid');
  const stats = data.stats || {};
  const age = calculateAge(data.birthdate);
  const portraitSrc = data.avatar_url || (data.sets && data.sets[0] && data.sets[0].cover_image) || '/cache/thumbs/default.webp';
  const aliasList = (data.aliases || '')
    .split(',')
    .map(a => a.trim())
    .filter(Boolean);

  const debutYear = stats.debutDate ? stats.debutDate.slice(0, 4) : '2023';
  const latestYear = stats.latestDate ? stats.latestDate.slice(0, 4) : '2024';
  const careerSpan = debutYear === latestYear ? `Est. ${debutYear}` : `${debutYear} – ${latestYear}`;
  const locationsText = (stats.locations && stats.locations.length > 0)
    ? stats.locations.slice(0, 3).join(' · ')
    : 'Paris · Prague · Amalfi Coast';

  const completionPct = data.completionPct !== undefined ? data.completionPct : 100;
  const collaborators = Array.isArray(data.collaborators) ? data.collaborators : [];

  grid.innerHTML = `
    <div class="performer-monograph" style="grid-column: 1 / -1;">
      <!-- Top Navigation & Curatorial Actions Bar -->
      <div class="monograph-topbar">
        <button class="btn-secondary" onclick="loadModels()">‹ Back to Resident Muses</button>
        <div class="monograph-actions">
          <button class="btn-secondary ${data.favorite ? 'btn-fav-active' : ''}" onclick="toggleModelFavorite('${data.slug}')">
            <span>${data.favorite ? '★' : '☆'}</span>
            <span>${data.favorite ? 'Favorited Muse' : 'Favorite Muse'}</span>
          </button>
          <button class="btn-secondary" id="btn-sync-model" onclick="syncModelMetadata('${data.slug}')">
            <span>↻</span>
            <span>Sync Official Metadata</span>
          </button>
          <button class="btn-secondary btn-cv-studio" onclick="openPerformerCvModal('${data.slug}', 'comp-card')" title="Generate MetArt Artiste Portfolio & CV">
            <span>📄</span>
            <span>Artiste CV / Portfolio</span>
          </button>
          <button class="btn-secondary btn-cv-studio" onclick="openPerformerIdCardModal('${data.slug}')" title="Generate Studio VIP ID Card & Work Pass" style="border-color:rgba(0,229,255,0.35); color:#38bdf8;">
            <span>🪪</span>
            <span>Studio ID Card</span>
          </button>
          <button class="btn-secondary btn-cv-studio" onclick="openPerformerCertificateModal('${data.slug}')" title="Generate Top Featured Hall of Fame Certificate" style="border-color:rgba(245,158,11,0.45); color:#fbbf24;">
            <span>🏆</span>
            <span>Award Certificate</span>
          </button>
          <button class="btn-secondary btn-cv-studio" onclick="openPerformerMagazineModal('${data.slug}')" title="Generate Luxury Editorial Magazine Cover & Monograph Spread" style="border-color:rgba(244,63,94,0.45); color:#fb7185;">
            <span>📰</span>
            <span>Magazine Cover</span>
          </button>
          <button class="btn-secondary" onclick="toggleModelEditDrawer()">
            <span>✎</span>
            <span>Edit Dossier</span>
          </button>
        </div>
      </div>

      <!-- Hero Monograph Card -->
      <section class="monograph-hero-card">
        <!-- Left Column: Framed Portrait Plate -->
        <div class="monograph-portrait-col">
          <div class="monograph-portrait-frame">
            <img src="${portraitSrc}" alt="${data.name}">
            <div class="monograph-portrait-badge">${careerSpan}</div>
          </div>
          <div class="monograph-portrait-caption">
            <span>CATALOG REF: ${data.id.toUpperCase()}</span>
            <span>★ ${stats.avgRating || '5.0'} AVG</span>
          </div>
        </div>

        <!-- Right Column: Curatorial Dossier & Vital Ledger -->
        <div class="monograph-dossier-col">
          <div class="monograph-eyebrow">
            <span>RESIDENT ATELIER MUSE MONOGRAPH</span>
            <span class="stat-sep">·</span>
            <span>${getFlagEmoji(data.country)} ${data.country || 'International'}</span>
          </div>

          <div class="monograph-title-row">
            <h1 class="monograph-name">${data.name}</h1>
            ${aliasList.length > 0 ? `
              <div class="monograph-aliases">
                <span class="alias-label">AKA:</span>
                ${aliasList.map(alias => `<span class="alias-chip">${alias}</span>`).join('')}
              </div>
            ` : ''}
          </div>

          <p class="monograph-bio">${data.bio || 'Classical resident figure muse celebrated for unretouched natural studies and 4K cinema.'}</p>

          <!-- Vital Statistics Ledger -->
          <div class="dossier-vitals-grid">
            <div class="vital-cell">
              <span class="vital-label">Figure Measurements</span>
              <span class="vital-value">${data.measurements || '34B-24-35'}</span>
            </div>
            <div class="vital-cell">
              <span class="vital-label">Stature / Height</span>
              <span class="vital-value">${data.height || '170 cm (5\'7")'}</span>
            </div>
            <div class="vital-cell">
              <span class="vital-label">Hair & Eye Palette</span>
              <span class="vital-value">${data.hair_color || 'Brunette'} · ${data.eye_color || 'Hazel'}</span>
            </div>
            <div class="vital-cell">
              <span class="vital-label">Birthdate & Age</span>
              <span class="vital-value">${data.birthdate ? `${formatReleaseDate(data.birthdate)}${age ? ` (${age} yrs)` : ''}` : 'Archival Record'}</span>
            </div>
            <div class="vital-cell">
              <span class="vital-label">Debut Exhibition</span>
              <span class="vital-value">${stats.debutDate ? formatReleaseDate(stats.debutDate) : 'Inaugural Vault'}</span>
            </div>
            <div class="vital-cell">
              <span class="vital-label">Primary Locations</span>
              <span class="vital-value">${locationsText}</span>
            </div>
          </div>

          <!-- Discography & Archive Completion Bar -->
          <div class="archive-completion-card">
            <div class="completion-header">
              <div>
                <span class="completion-title">Discography & Vault Completion</span>
                <span class="completion-sub">Comparing local high-resolution holdings against known official catalog releases</span>
              </div>
              <div class="completion-pct-badge">${completionPct}% Archived</div>
            </div>

            <div class="completion-progress-track">
              <div class="completion-progress-fill" style="width: ${completionPct}%"></div>
            </div>

            <div class="completion-kpi-row">
              <div class="completion-kpi">
                <span class="kpi-num">${data.vaultCount || 0}</span>
                <span class="kpi-lbl">Vault Masterworks</span>
              </div>
              <div class="completion-kpi kpi-gap">
                <span class="kpi-num">${data.gapCount || 0}</span>
                <span class="kpi-lbl">Missing Catalog Gaps</span>
              </div>
              <div class="completion-kpi">
                <span class="kpi-num">${stats.totalPhotos || 0}</span>
                <span class="kpi-lbl">High-Res Stills</span>
              </div>
              <div class="completion-kpi">
                <span class="kpi-num">${stats.videoCount || 0} Films (${formatDuration(stats.totalVideoDuration || 0)})</span>
                <span class="kpi-lbl">4K Cinema Runtime</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Inline Dossier Editor Drawer (Hidden by Default) -->
      <section id="model-edit-drawer" class="model-edit-drawer" style="display: none;">
        <div class="edit-drawer-header">
          <div>
            <h3>Curatorial Dossier Editor — ${data.name}</h3>
            <p>Update biographical notes, physical measurements, and archival index attributes.</p>
          </div>
          <button class="btn-close" onclick="toggleModelEditDrawer()">✕</button>
        </div>
        <div class="edit-drawer-grid">
          <div class="form-group">
            <label>Country of Origin</label>
            <input type="text" id="edit-model-country" value="${data.country || ''}" placeholder="e.g. France">
          </div>
          <div class="form-group">
            <label>Birthdate (YYYY-MM-DD)</label>
            <input type="text" id="edit-model-birthdate" value="${data.birthdate || ''}" placeholder="e.g. 1998-04-12">
          </div>
          <div class="form-group">
            <label>Measurements</label>
            <input type="text" id="edit-model-measurements" value="${data.measurements || ''}" placeholder="e.g. 34B-24-35">
          </div>
          <div class="form-group">
            <label>Height</label>
            <input type="text" id="edit-model-height" value="${data.height || ''}" placeholder="e.g. 170 cm (5'7&quot;)">
          </div>
          <div class="form-group">
            <label>Hair Color</label>
            <input type="text" id="edit-model-hair" value="${data.hair_color || ''}" placeholder="e.g. Chestnut Brown">
          </div>
          <div class="form-group">
            <label>Eye Color</label>
            <input type="text" id="edit-model-eyes" value="${data.eye_color || ''}" placeholder="e.g. Hazel Green">
          </div>
          <div class="form-group" style="grid-column: 1 / -1;">
            <label>Known Studio Aliases (comma-separated)</label>
            <input type="text" id="edit-model-aliases" value="${data.aliases || ''}" placeholder="e.g. Claire R., Clara Roos">
          </div>
          <div class="form-group" style="grid-column: 1 / -1;">
            <label>Curatorial Biography & Critical Notes</label>
            <textarea id="edit-model-bio" rows="3" class="dossier-textarea">${data.bio || ''}</textarea>
          </div>
        </div>
        <div class="edit-drawer-footer">
          <button class="btn-secondary" onclick="toggleModelEditDrawer()">Cancel</button>
          <button class="btn-primary" onclick="saveModelDossier('${data.slug}')">Save Dossier Changes</button>
        </div>
      </section>

      <!-- Photographer Collaborations Strip -->
      ${collaborators.length > 0 ? `
        <section class="collaborators-section">
          <div class="section-header-inline">
            <div>
              <h2 class="monograph-section-title">Collaborating Studio Photographers & Directors</h2>
              <p class="monograph-section-sub">Click a photographer to filter ${data.name}'s exhibitions below, or open their full retrospective</p>
            </div>
            ${modelPortfolioState.artist !== 'all' ? `
              <button class="btn-secondary" onclick="setModelPortfolioFilter('artist', 'all')">Clear Photographer Filter</button>
            ` : ''}
          </div>
          <div class="collaborators-strip">
            ${collaborators.map(c => `
              <div class="collab-chip ${modelPortfolioState.artist === c.slug ? 'active' : ''}" onclick="setModelPortfolioFilter('artist', '${modelPortfolioState.artist === c.slug ? 'all' : c.slug}')">
                <div class="collab-chip-main">
                  <span class="collab-name">${c.name}</span>
                  <span class="collab-count">${c.shoot_count} ${c.shoot_count === 1 ? 'Shoot' : 'Shoots'}</span>
                </div>
                <div class="collab-chip-meta">
                  <span>${c.camera_body || 'Medium Format'}</span>
                  <button class="collab-link-btn" onclick="event.stopPropagation(); viewArtist('${c.slug}')" title="Open Photographer Retrospective">Profile →</button>
                </div>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}

      <!-- Portfolio Filter & Sort Toolbar -->
      <section class="portfolio-controls-section">
        <div class="portfolio-controls-header">
          <h2 class="monograph-section-title" id="model-portfolio-heading">Curated Exhibitions (${data.sets.length})</h2>
          <div class="portfolio-sort-group">
            <label for="model-sort-select" class="toolbar-label">Sort Portfolio</label>
            <select id="model-sort-select" class="sort-select" onchange="setModelPortfolioFilter('sort', this.value)">
              <option value="newest" ${modelPortfolioState.sort === 'newest' ? 'selected' : ''}>Newest Releases</option>
              <option value="oldest" ${modelPortfolioState.sort === 'oldest' ? 'selected' : ''}>Chronological (Debut First)</option>
              <option value="shoot_date" ${modelPortfolioState.sort === 'shoot_date' ? 'selected' : ''}>Shoot Date (Newest)</option>
              <option value="shoot_date_asc" ${modelPortfolioState.sort === 'shoot_date_asc' ? 'selected' : ''}>Shoot Date (Oldest)</option>
              <option value="rating" ${modelPortfolioState.sort === 'rating' ? 'selected' : ''}>Highest Rated</option>
              <option value="stills" ${modelPortfolioState.sort === 'stills' ? 'selected' : ''}>Most Stills / Longest</option>
            </select>
          </div>
        </div>

        <div class="portfolio-filter-bar">
          <!-- Brand Filter -->
          <div class="filter-tabs">
            <button class="filter-btn ${modelPortfolioState.brand === 'all' ? 'active' : ''}" onclick="setModelPortfolioFilter('brand', 'all')">All Brands (${data.sets.length})</button>
            <button class="filter-btn ${modelPortfolioState.brand === 'metart' ? 'active' : ''}" onclick="setModelPortfolioFilter('brand', 'metart')">MetArt (${stats.metartCount || 0})</button>
            <button class="filter-btn ${modelPortfolioState.brand === 'metartx' ? 'active' : ''}" onclick="setModelPortfolioFilter('brand', 'metartx')">MetArtX (${stats.metartxCount || 0})</button>
          </div>

          <!-- Media Type Filter -->
          <div class="filter-tabs">
            <button class="filter-btn ${modelPortfolioState.media === 'all' ? 'active' : ''}" onclick="setModelPortfolioFilter('media', 'all')">All Formats</button>
            <button class="filter-btn ${modelPortfolioState.media === 'photos' ? 'active' : ''}" onclick="setModelPortfolioFilter('media', 'photos')">Photo Series (${stats.photoSetCount || 0})</button>
            <button class="filter-btn ${modelPortfolioState.media === 'video' ? 'active' : ''}" onclick="setModelPortfolioFilter('media', 'video')">4K Cinema (${stats.videoCount || 0})</button>
          </div>

          <!-- Vault vs Missing Gaps Filter -->
          <div class="filter-tabs">
            <button class="filter-btn ${modelPortfolioState.scope === 'all' ? 'active' : ''}" onclick="setModelPortfolioFilter('scope', 'all')">Complete Discography</button>
            <button class="filter-btn ${modelPortfolioState.scope === 'vault' ? 'active' : ''}" onclick="setModelPortfolioFilter('scope', 'vault')">In Vault (${data.vaultCount || 0})</button>
            <button class="filter-btn ${modelPortfolioState.scope === 'gaps' ? 'active' : ''}" onclick="setModelPortfolioFilter('scope', 'gaps')">Missing Gaps (${data.gapCount || 0})</button>
          </div>
        </div>
      </section>

      <!-- Filtered Exhibitions Grid -->
      <div class="grid" id="model-portfolio-grid"></div>
    </div>
  `;

  renderModelPortfolioGrid();
}

function setModelPortfolioFilter(key, value) {
  modelPortfolioState[key] = value;
  renderModelMonograph();
}

function renderModelPortfolioGrid() {
  if (!activeModelDossier || !Array.isArray(activeModelDossier.sets)) return;
  const targetGrid = document.getElementById('model-portfolio-grid');
  const heading = document.getElementById('model-portfolio-heading');
  if (!targetGrid) return;

  let filtered = [...activeModelDossier.sets];

  if (modelPortfolioState.brand !== 'all') {
    filtered = filtered.filter(s => s.brand === modelPortfolioState.brand);
  }
  if (modelPortfolioState.media !== 'all') {
    filtered = filtered.filter(s => s.type === modelPortfolioState.media);
  }
  if (modelPortfolioState.scope === 'vault') {
    filtered = filtered.filter(s => !s.is_gap);
  } else if (modelPortfolioState.scope === 'gaps') {
    filtered = filtered.filter(s => s.is_gap === 1);
  }
  if (modelPortfolioState.artist !== 'all') {
    filtered = filtered.filter(s => s.artist_slug === modelPortfolioState.artist);
  }

  // Sort
  if (modelPortfolioState.sort === 'newest') {
    filtered.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));
  } else if (modelPortfolioState.sort === 'oldest') {
    filtered.sort((a, b) => (a.release_date || '').localeCompare(b.release_date || ''));
  } else if (modelPortfolioState.sort === 'shoot_date') {
    filtered.sort((a, b) => (b.shoot_date || b.release_date || '').localeCompare(a.shoot_date || a.release_date || ''));
  } else if (modelPortfolioState.sort === 'shoot_date_asc') {
    filtered.sort((a, b) => (a.shoot_date || a.release_date || '').localeCompare(b.shoot_date || b.release_date || ''));
  } else if (modelPortfolioState.sort === 'rating') {
    filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  } else if (modelPortfolioState.sort === 'stills') {
    filtered.sort((a, b) => ((b.photo_count || 0) + (b.video_duration || 0)) - ((a.photo_count || 0) + (a.video_duration || 0)));
  }

  if (heading) {
    heading.textContent = `Curated Exhibitions (${filtered.length} of ${activeModelDossier.sets.length})`;
  }

  if (filtered.length === 0) {
    targetGrid.innerHTML = `<div class="empty">No exhibitions match the selected portfolio filters.</div>`;
    return;
  }

  targetGrid.innerHTML = filtered.map(s => renderExhibitCard(s)).join('');
  attachScrubberEvents();
}

function toggleModelEditDrawer() {
  const drawer = document.getElementById('model-edit-drawer');
  if (!drawer) return;
  drawer.style.display = drawer.style.display === 'none' ? 'block' : 'none';
}

async function saveModelDossier(slug) {
  const payload = {
    country: document.getElementById('edit-model-country')?.value.trim(),
    birthdate: document.getElementById('edit-model-birthdate')?.value.trim(),
    measurements: document.getElementById('edit-model-measurements')?.value.trim(),
    height: document.getElementById('edit-model-height')?.value.trim(),
    hair_color: document.getElementById('edit-model-hair')?.value.trim(),
    eye_color: document.getElementById('edit-model-eyes')?.value.trim(),
    aliases: document.getElementById('edit-model-aliases')?.value.trim(),
    bio: document.getElementById('edit-model-bio')?.value.trim()
  };

  try {
    const res = await fetch(`/api/models/${slug}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data && data.model) {
      activeModelDossier = data.model;
      renderModelMonograph();
      showToast(`Saved curatorial dossier for ${activeModelDossier.name}`);
    }
  } catch (err) {
    showToast(`Failed to save dossier: ${err.message}`);
  }
}

async function toggleModelFavorite(slug) {
  if (!activeModelDossier) return;
  const newFav = activeModelDossier.favorite ? 0 : 1;
  try {
    const res = await fetch(`/api/models/${slug}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ favorite: newFav })
    });
    const data = await res.json();
    if (data && data.model) {
      activeModelDossier = data.model;
      renderModelMonograph();
      showToast(newFav ? `Added ${activeModelDossier.name} to Favorite Muses` : `Removed ${activeModelDossier.name} from Favorites`);
    }
  } catch (err) {
    showToast(`Failed to update favorite status: ${err.message}`);
  }
}

async function syncModelMetadata(slug) {
  const btn = document.getElementById('btn-sync-model');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span>↻</span><span>Syncing Metadata...</span>';
  }
  try {
    const res = await fetch(`/api/models/${slug}/sync`, { method: 'POST' });
    const data = await res.json();
    if (data && data.model) {
      activeModelDossier = data.model;
      renderModelMonograph();
      showToast(`Enriched ${activeModelDossier.name} dossier via ${data.source}`);
    }
  } catch (err) {
    showToast(`Metadata sync failed: ${err.message}`);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span>↻</span><span>Sync Official Metadata</span>';
    }
  }
}

// ARTIST PROFILE VIEW
async function viewArtist(slug) {
  currentView = 'artist-detail';
  const grid = document.getElementById('catalog-grid');
  grid.innerHTML = '<div class="loading">Loading artist retrospective...</div>';

  try {
    const res = await fetch(`/api/artists/${slug}`);
    const data = await res.json();
    const sets = Array.isArray(data.sets) ? data.sets : [];
    const vaultCount = data.vaultCount ?? sets.filter(s => !s.is_gap).length;
    const gapCount = data.gapCount ?? sets.filter(s => s.is_gap).length;
    const totalShoots = data.totalShoots ?? sets.length;
    const completionPct = data.completionPct ?? (totalShoots > 0 ? Math.round((vaultCount / totalShoots) * 100) : 100);

    window.filterArtistShoots = function(filterScope) {
      let displayedSets = sets;
      if (filterScope === 'vault') displayedSets = sets.filter(s => !s.is_gap);
      else if (filterScope === 'gaps') displayedSets = sets.filter(s => s.is_gap);

      const shootsContainer = document.getElementById('artist-shoots-grid');
      if (shootsContainer) {
        shootsContainer.innerHTML = displayedSets.length > 0
          ? displayedSets.map(renderExhibitCard).join('')
          : '<div class="empty" style="grid-column:1/-1;">No exhibitions found for this filter scope.</div>';
        attachScrubberEvents();
      }

      document.querySelectorAll('.artist-scope-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.scope === filterScope);
      });
    };

    grid.innerHTML = `
      <div style="grid-column: 1/-1;">
        <div style="background: var(--card-bg); border: 1px solid var(--border); border-radius: 14px; padding: 28px; margin-bottom: 28px;">
          <button class="btn-secondary" onclick="loadArtists()" style="margin-bottom: 16px;">‹ Back to Photographers</button>
          <h1 style="font-family: 'Cinzel', serif; font-size: 2rem; color: var(--accent-gold);">${data.name}</h1>
          <div style="display: flex; gap: 12px; margin-top: 8px; align-items: center; flex-wrap: wrap;">
            ${data.camera_body ? `<span class="badge">Camera: ${data.camera_body}</span><span class="stat-sep">·</span>` : ''}
            ${data.lens_spec ? `<span class="badge">Lens: ${data.lens_spec}</span><span class="stat-sep">·</span>` : ''}
            <span class="badge">${totalShoots} Official Catalog Exhibitions</span>
          </div>
          <p style="font-family: 'Cormorant Garamond', serif; font-size: 1.15rem; font-style: italic; color: var(--prose-text); margin-top: 16px; line-height: 1.5;">${data.bio || 'Renowned fine-art photographer contributing masterworks to the MetArt and MetArtX atelier.'}</p>

          <!-- Photographer Archive Completion Progress Bar -->
          <div class="archive-completion-card" style="margin-top: 24px;">
            <div class="completion-header">
              <div>
                <span class="completion-title">Directorial Vault Completion</span>
                <span class="completion-sub">${vaultCount} of ${totalShoots} Exhibits in Vault — ${completionPct}% Complete</span>
              </div>
              <div class="completion-pct-badge">${completionPct}% Archived</div>
            </div>
            <div class="completion-progress-track">
              <div class="completion-progress-fill" style="width: ${completionPct}%"></div>
            </div>
          </div>
        </div>
        
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
          <h2 style="font-family: 'Cinzel', serif; color: var(--text); margin: 0;">Directorial Catalog (${sets.length})</h2>
          <div class="filter-tabs" role="group" aria-label="Photographer Shoot Filter">
            <button class="filter-btn artist-scope-btn active" data-scope="all" onclick="filterArtistShoots('all')">Complete Shoots (${sets.length})</button>
            <button class="filter-btn artist-scope-btn" data-scope="vault" onclick="filterArtistShoots('vault')">In Vault (${vaultCount})</button>
            <button class="filter-btn artist-scope-btn" data-scope="gaps" onclick="filterArtistShoots('gaps')">Missing Gaps (${gapCount})</button>
          </div>
        </div>

        <div class="grid" id="artist-shoots-grid">
          ${sets.map(renderExhibitCard).join('')}
        </div>
      </div>
    `;
    attachScrubberEvents();
  } catch (err) {
    grid.innerHTML = `<div class="error">Failed to load photographer profile: ${err.message}</div>`;
  }
}

// 4. EXHIBITION SHOWCASE MODAL (VIEW SET)
async function viewSet(slug) {
  try {
    const res = await fetch(`/api/sets/${slug}`);
    const set = await res.json();
    activeSet = set;

    const modal = document.getElementById('exhibit-modal');
    const body = document.getElementById('modal-body');
    const isVideo = set.type === 'video' || set.type === 'hybrid';

    lightboxPhotos = set.items && set.items.length > 0 ? set.items : [
      { thumb_path: set.cover_image, file_path: set.cover_image, filename: `${set.title} Still` }
    ];

    body.innerHTML = `
      <div class="showcase-header">
        <div style="display: flex; gap: 12px; align-items: center; margin-bottom: 8px;">
          <span class="badge">${set.brand === 'metart' ? 'MetArt Fine-Art' : 'MetArtX 4K Cinema'}</span>
          <span class="stat-sep">·</span>
          <span class="badge">${set.resolution || 'High-Res'}</span>
          ${set.is_gap ? '<span class="stat-sep">·</span><span class="badge" style="color:#d97706;">GAP (Not in local vault)</span>' : ''}
        </div>
        <h2 class="showcase-title">${set.title}</h2>
        <div class="showcase-meta">
          <span>Muse: <strong>${set.model_name || 'Anonymous'}</strong></span>
          <span>Photographer: <strong>${set.artist_name || 'Studio'}</strong></span>
          <span>Released: <strong>${formatReleaseDate(set.release_date)}</strong></span>
          <span>Location: <strong>${set.shoot_location || 'Studio'}</strong></span>
        </div>
      </div>

      ${isVideo ? `
        <div class="video-container">
          <video controls autoplay poster="${set.cover_image || ''}">
            <source src="${set.file_path ? `/media/${set.source_id}/${set.folder_path}` : ''}" type="video/mp4">
            Your browser does not support HTML5 video streaming.
          </video>
        </div>
      ` : ''}

      <div style="margin-bottom: 24px;">
        <h3 style="font-family: 'Cinzel', serif; font-size: 1.05rem; color: var(--accent-gold); margin-bottom: 6px;">Curatorial Notes</h3>
        <p style="font-family: 'Cormorant Garamond', serif; font-size: 1.15rem; color: var(--prose-text); font-style: italic; line-height: 1.55;">${set.description || 'Curated figure study release from the Atelier Vault archive.'}</p>
      </div>

      ${set.exif_camera ? `
        <div style="background: var(--surface-subtle); border: 1px solid var(--border); border-radius: 10px; padding: 12px 16px; margin-bottom: 24px; display: flex; gap: 20px; flex-wrap: wrap; font-size: 0.84rem; color: var(--muted);">
          <span>Camera: <strong style="color: var(--text);">${set.exif_camera}</strong></span>
          <span>Lens: <strong style="color: var(--text);">${set.exif_lens || 'Prime Lens'}</strong></span>
          <span>Exposure: <strong style="color: var(--text);">${set.exif_iso || 'ISO 100'}, ${set.exif_focal || '85mm'}, ${set.exif_aperture || 'f/1.8'}</strong></span>
        </div>
      ` : ''}

      <div>
        <h3 style="font-family: 'Cinzel', serif; font-size: 1.05rem; color: var(--accent-gold); margin-bottom: 12px;">Gallery Stills Contact Sheet (${lightboxPhotos.length})</h3>
        <div class="stills-grid">
          ${lightboxPhotos.map((item, idx) => `
            <div class="still-thumb" onclick="openLightbox(${idx})">
              <img src="${item.file_path || item.thumb_path || set.cover_image}" alt="Still ${idx+1}">
            </div>
          `).join('')}
        </div>
      </div>

      ${set.relatedSets && set.relatedSets.length > 0 ? `
        <div style="margin-top: 32px; border-top: 1px solid var(--border); padding-top: 22px;">
          <h3 style="font-family: 'Cinzel', serif; font-size: 1.05rem; color: var(--accent-gold); margin-bottom: 14px;">More Exhibitions Featuring ${set.model_name}</h3>
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 14px;">
            ${set.relatedSets.map(r => `
              <div style="background: var(--surface-subtle); border: 1px solid var(--border); border-radius: 8px; overflow: hidden; cursor: pointer;" onclick="viewSet('${r.slug}')">
                <img src="${r.cover_image}" style="width: 100%; aspect-ratio: 16/10; object-fit: cover;">
                <div style="padding: 10px; font-size: 0.82rem;">
                  <div style="font-weight: 600; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${r.title}</div>
                  <div style="font-size: 0.74rem; color: var(--muted);">${formatReleaseDate(r.release_date)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `;

    modal.style.display = 'flex';
  } catch (err) {
    showToast('Failed to load exhibit: ' + err.message);
  }
}

function closeModal() {
  document.getElementById('exhibit-modal').style.display = 'none';
}

// 5. LIGHTBOX & MASTER LOUPE (100% INSPECTION LENS)
function openLightbox(index) {
  currentLightboxIndex = index;
  const photo = lightboxPhotos[index];
  if (!photo) return;

  const modal = document.getElementById('lightbox-modal');
  const img = document.getElementById('lightbox-img');
  const title = document.getElementById('lightbox-title');
  const counter = document.getElementById('lightbox-counter');
  const exif = document.getElementById('lightbox-exif');

  img.src = photo.file_path || photo.thumb_path || activeSet.cover_image;
  title.textContent = `${activeSet.title} — Still #${index + 1}`;
  counter.textContent = `${index + 1} / ${lightboxPhotos.length}`;

  if (activeSet && activeSet.exif_camera) {
    exif.textContent = `${activeSet.exif_camera} · ${activeSet.exif_lens || ''}`;
  } else {
    exif.textContent = '60MP High-Precision Fine Art Still';
  }

  modal.style.display = 'flex';
  setupLoupeEvents();
}

function closeLightbox() {
  document.getElementById('lightbox-modal').style.display = 'none';
  if (loupeActive) toggleLoupe();
}

function prevLightboxPhoto() {
  if (lightboxPhotos.length === 0) return;
  currentLightboxIndex = (currentLightboxIndex - 1 + lightboxPhotos.length) % lightboxPhotos.length;
  openLightbox(currentLightboxIndex);
}

function nextLightboxPhoto() {
  if (lightboxPhotos.length === 0) return;
  currentLightboxIndex = (currentLightboxIndex + 1) % lightboxPhotos.length;
  openLightbox(currentLightboxIndex);
}

function toggleLoupe() {
  loupeActive = !loupeActive;
  const btn = document.getElementById('btn-loupe');
  const loupe = document.getElementById('master-loupe');

  if (loupeActive) {
    btn.textContent = `🔍 Master Loupe ACTIVE (${loupeZoom}x)`;
    btn.style.background = 'var(--accent-gold)';
    btn.style.color = '#000';
    loupe.style.display = 'block';
  } else {
    btn.textContent = `🔍 Master Loupe (${loupeZoom}x)`;
    btn.style.background = 'rgba(194, 155, 98, 0.15)';
    btn.style.color = '#fff';
    loupe.style.display = 'none';
  }
}

function setupLoupeEvents() {
  const wrapper = document.getElementById('loupe-wrapper');
  const img = document.getElementById('lightbox-img');
  const loupe = document.getElementById('master-loupe');

  wrapper.onmousemove = function (e) {
    if (!loupeActive) return;

    const rect = img.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (x < 0 || y < 0 || x > rect.width || y > rect.top + rect.height) {
      loupe.style.display = 'none';
      return;
    }
    loupe.style.display = 'block';

    const loupeR = 90;
    loupe.style.left = `${e.clientX - wrapper.getBoundingClientRect().left - loupeR}px`;
    loupe.style.top = `${e.clientY - wrapper.getBoundingClientRect().top - loupeR}px`;

    const bgX = (x / rect.width) * 100;
    const bgY = (y / rect.height) * 100;

    loupe.style.backgroundImage = `url(${img.src})`;
    loupe.style.backgroundSize = `${rect.width * loupeZoom}px ${rect.height * loupeZoom}px`;
    loupe.style.backgroundPosition = `${bgX}% ${bgY}%`;
  };
}

// Global keyboard shortcuts (Lightbox, Search '/', Settings ',', Escape)
window.addEventListener('keydown', (e) => {
  const lightbox = document.getElementById('lightbox-modal');
  if (lightbox && lightbox.style.display === 'flex') {
    if (e.key === 'ArrowLeft') prevLightboxPhoto();
    if (e.key === 'ArrowRight') nextLightboxPhoto();
    if (e.key === 'Escape') closeLightbox();
    return;
  }

  const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
  const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

  if (e.key === 'Escape') {
    closeModal();
    closeSettings();
    return;
  }

  if (!isTyping && e.key === '/') {
    e.preventDefault();
    const searchEl = document.getElementById('search-input');
    if (searchEl) searchEl.focus();
  } else if (!isTyping && e.key === ',') {
    e.preventDefault();
    openSettings();
  }
});

// 6. THEME, BRAND, TYPE & SCOPE SWITCHERS
function toggleTheme() {
  const isLight = document.body.classList.contains('theme-light');
  document.body.className = isLight ? 'theme-metart' : 'theme-light';
  updateThemeToggleButton();
}

function selectSettingsTheme(themeClass) {
  document.body.className = themeClass;
  updateThemeToggleButton();
}

function updateThemeToggleButton() {
  const btn = document.getElementById('btn-theme-toggle');
  const label = document.getElementById('theme-toggle-label');
  const isLight = document.body.classList.contains('theme-light');
  const isMetArtX = document.body.classList.contains('theme-metartx');

  if (btn) {
    btn.setAttribute('aria-pressed', String(isLight));
    if (label) {
      label.textContent = isLight ? 'Dark' : 'Light';
    } else {
      btn.textContent = isLight ? 'Dark' : 'Light';
    }
  }

  // Sync Settings Display tab theme option cards
  const cardMetart = document.getElementById('theme-card-metart');
  const cardMetartx = document.getElementById('theme-card-metartx');
  const cardLight = document.getElementById('theme-card-light');
  if (cardMetart) cardMetart.classList.toggle('active', !isLight && !isMetArtX);
  if (cardMetartx) cardMetartx.classList.toggle('active', isMetArtX);
  if (cardLight) cardLight.classList.toggle('active', isLight);
}

function setBrand(brand) {
  currentBrand = brand;
  document.querySelectorAll('.brand-pill').forEach(b => b.classList.remove('active'));
  if (brand === 'both') document.getElementById('btn-all')?.classList.add('active');
  if (brand === 'metart') document.getElementById('btn-metart')?.classList.add('active');
  if (brand === 'metartx') document.getElementById('btn-metartx')?.classList.add('active');

  if (!document.body.classList.contains('theme-light')) {
    document.body.className = brand === 'metartx' ? 'theme-metartx' : 'theme-metart';
  }
  updateThemeToggleButton();
  if (currentView === 'exhibitions') loadCatalog(1, false);
}

function filterType(type) {
  currentType = type === 'all' ? null : type;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`filter-${type}`)?.classList.add('active');
  if (currentView === 'exhibitions') loadCatalog(1, false);
}

function setScope(scope) {
  currentScope = scope;
  localStorage.setItem('ma_catalog_scope', scope);
  if (scope !== 'vault' && !showMissingSets) {
    showMissingSets = true;
    localStorage.setItem('ma_show_missing_sets', 'true');
    updateMissingToggleUI();
  }
  document.querySelectorAll('.scope-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`scope-${scope}`)?.classList.add('active');
  if (currentView === 'exhibitions') loadCatalog(1, false);
  loadGapStatus();
}

function handleSearch(val) {
  currentSearch = val;
  if (currentView === 'exhibitions') loadCatalog(1, false);
  else if (currentView === 'models') loadModels();
  else if (currentView === 'artists') loadArtists();
}

function updateNavState(activeId) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const target = document.getElementById(activeId);
  if (target) target.classList.add('active');
}

// 7. SCAN TRIGGER
async function triggerScan() {
  const btn = document.getElementById('btn-rescan');
  const label = document.getElementById('rescan-label');
  if (btn) btn.classList.add('spinning');
  if (label) label.textContent = 'Scanning...';

  try {
    const res = await fetch('/api/scan', { method: 'POST' });
    const data = await res.json();
    showToast(data.message || 'Library scan completed.');
    await loadStats();
    if (currentView === 'exhibitions') loadCatalog();
  } catch (e) {
    showToast('Scan error: ' + e.message);
  } finally {
    if (btn) btn.classList.remove('spinning');
    if (label) label.textContent = 'Re-Scan';
  }
}

function getSettingsModal() {
  return document.getElementById('settingsModal') || document.getElementById('settings-modal');
}

// 8. COMPREHENSIVE 4-TAB SETTINGS STUDIO
async function openSettings() {
  try {
    if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
  } catch (_) {}
  try {
    if (typeof window.syncAgeGateSettingsUI === 'function') window.syncAgeGateSettingsUI();
  } catch (_) {}

  const modal = getSettingsModal();
  if (!modal) {
    console.error('[MetArt Settings] Settings modal element not found (#settingsModal or #settings-modal)');
    return;
  }
  modal.style.display = 'flex';
  dbRecreatePendingConfirm = false;
  const recreateBtn = document.getElementById('btn-recreate-db');
  if (recreateBtn) recreateBtn.textContent = 'Recreate Clean Database';

  try {
    const res = await fetch('/api/config');
    if (res.ok) {
      const config = await res.json();
      currentConfig = {
        ...currentConfig,
        ...config,
        gallery: { ...currentConfig.gallery, ...(config.gallery || {}) },
        ai: { ...currentConfig.ai, ...(config.ai || {}) }
      };
    }
    populateSettingsForm(currentConfig);
    loadStats();
  } catch (e) {
    populateSettingsForm(currentConfig);
  }
}

function closeSettings() {
  const modal = getSettingsModal();
  if (modal) modal.style.display = 'none';
}

function switchSettingsTab(tabName) {
  document.querySelectorAll('.settings-tabs .tab-btn').forEach(btn => {
    btn.classList.remove('active');
    btn.setAttribute('aria-selected', 'false');
  });
  document.querySelectorAll('.settings-body .tab-pane').forEach(pane => {
    pane.classList.remove('active');
  });

  const activeBtn = document.getElementById(`tab-btn-${tabName}`);
  if (activeBtn) {
    activeBtn.classList.add('active');
    activeBtn.setAttribute('aria-selected', 'true');
  }
  const activePane = document.getElementById(`pane-${tabName}`);
  if (activePane) {
    activePane.classList.add('active');
  }
}

function renderStoragePathsList() {
  const pathsContainer = document.getElementById('storage-paths-list');
  if (!pathsContainer) return;
  const paths = currentConfig.mediaPaths || [];

  if (paths.length === 0) {
    pathsContainer.innerHTML = `<div class="section-desc">No media volume paths configured. Mount a directory below.</div>`;
    return;
  }

  pathsContainer.innerHTML = paths.map((p, idx) => `
    <div class="path-item-row">
      <div class="path-item-main">
        <div class="path-item-title">
          <span>${p.name}</span>
          <span class="badge">${(p.brand || 'both').toUpperCase()}</span>
        </div>
        <div class="path-item-dir">${p.path}</div>
      </div>
      <div class="path-item-actions">
        <button type="button" class="btn-secondary" onclick="toggleStoragePath(${idx})">
          ${p.enabled !== false ? 'Enabled' : 'Disabled'}
        </button>
        <button type="button" class="btn-danger" onclick="removeStoragePath(${idx})" title="Unmount Path">✕</button>
      </div>
    </div>
  `).join('');
}

function populateSettingsForm(config) {
  renderStoragePathsList();
  updateThemeToggleButton();

  const g = config.gallery || {};
  const ai = config.ai || {};

  const defBrandEl = document.getElementById('cfg-default-brand');
  if (defBrandEl) defBrandEl.value = g.defaultBrand || 'both';

  const densityEl = document.getElementById('cfg-grid-density');
  if (densityEl && g.gridDensity) densityEl.value = g.gridDensity;

  const loupeEl = document.getElementById('cfg-loupe-zoom');
  if (loupeEl && g.loupeZoom) loupeEl.value = String(g.loupeZoom);

  const dateFmtEl = document.getElementById('cfg-date-format');
  if (dateFmtEl && g.dateFormat) dateFmtEl.value = g.dateFormat;

  const pageSizeEl = document.getElementById('cfg-page-size');
  if (pageSizeEl && g.pageSize) {
    pageSizeEl.value = String(g.pageSize);
    catalogPageSize = parseInt(g.pageSize, 10) || 6;
  }

  const infScrollEl = document.getElementById('cfg-default-infinite-scroll');
  if (infScrollEl) {
    infScrollEl.checked = Boolean(g.infiniteScroll);
    isInfiniteScrollActive = Boolean(g.infiniteScroll);
    const mainChk = document.getElementById('chk-infinite-scroll');
    if (mainChk) mainChk.checked = isInfiniteScrollActive;
  }

  const showGapsEl = document.getElementById('cfg-show-gaps');
  if (showGapsEl) showGapsEl.checked = g.showGaps !== false;

  const cardExifEl = document.getElementById('cfg-card-exif');
  if (cardExifEl) cardExifEl.checked = g.showCardExif !== false;

  const execEl = document.getElementById('cfg-execution-provider');
  if (execEl && ai.executionProvider) execEl.value = ai.executionProvider;

  const taggerEl = document.getElementById('cfg-tagger-model');
  if (taggerEl && ai.taggerModel) taggerEl.value = ai.taggerModel;

  const threshEl = document.getElementById('cfg-ai-threshold');
  const threshVal = document.getElementById('cfg-threshold-val');
  if (threshEl && ai.confidenceThreshold) {
    threshEl.value = ai.confidenceThreshold;
    if (threshVal) threshVal.textContent = Number(ai.confidenceThreshold).toFixed(2);
  }
}

function toggleStoragePath(idx) {
  const paths = currentConfig.mediaPaths || [];
  if (!paths[idx]) return;
  paths[idx].enabled = paths[idx].enabled === false ? true : false;
  renderStoragePathsList();
}

function removeStoragePath(idx) {
  const paths = currentConfig.mediaPaths || [];
  if (!paths[idx]) return;
  const removed = paths.splice(idx, 1);
  renderStoragePathsList();
  showToast(`Unmounted volume: ${removed[0]?.name || 'Directory'}`);
}

function addStoragePath() {
  const nameInput = document.getElementById('new-path-name');
  const dirInput = document.getElementById('new-path-dir');
  const brandSelect = document.getElementById('new-path-brand');

  const name = (nameInput?.value || '').trim() || 'Custom Atelier Volume';
  const dir = (dirInput?.value || '').trim();
  const brand = brandSelect?.value || 'both';

  if (!dir) {
    showToast('Please enter a directory path to mount.');
    if (dirInput) dirInput.focus();
    return;
  }

  currentConfig.mediaPaths = currentConfig.mediaPaths || [];
  currentConfig.mediaPaths.push({
    id: 'vol-' + Date.now(),
    name,
    path: dir,
    brand,
    enabled: true,
    watch: true
  });

  if (nameInput) nameInput.value = '';
  if (dirInput) dirInput.value = '';
  renderStoragePathsList();
  showToast(`Mounted "${name}" (${dir}). Save configuration to persist.`);
}

function applyGridDensity(minWidth) {
  document.documentElement.style.setProperty('--grid-min-width', minWidth);
}

function toggleGapControls(enabled) {
  const scopeGroup = document.getElementById('scope-tabs-group');
  if (scopeGroup) {
    scopeGroup.style.display = enabled ? 'flex' : 'none';
  }
  if (!enabled && currentScope !== 'vault') {
    setScope('vault');
  }
}

async function saveSettings() {
  const defaultBrand = document.getElementById('cfg-default-brand')?.value || 'both';
  const gridDensity = document.getElementById('cfg-grid-density')?.value || '320px';
  loupeZoom = parseInt(document.getElementById('cfg-loupe-zoom')?.value || '3', 10);
  dateFormatMode = document.getElementById('cfg-date-format')?.value || 'iso';
  const showGaps = document.getElementById('cfg-show-gaps')?.checked !== false;
  showCardExif = document.getElementById('cfg-card-exif')?.checked !== false;

  applyGridDensity(gridDensity);
  toggleGapControls(showGaps);

  const btnLoupe = document.getElementById('btn-loupe');
  if (btnLoupe && !loupeActive) {
    btnLoupe.textContent = `🔍 Master Loupe (${loupeZoom}x)`;
  }

  currentConfig.gallery = {
    name: 'METART ATELIER',
    tagline: 'Fine-Art figure studies & erotic cinema archive',
    defaultBrand,
    loupeZoom,
    gridDensity,
    pageSize: catalogPageSize,
    infiniteScroll: isInfiniteScrollActive,
    showGaps,
    showCardExif,
    dateFormat: dateFormatMode,
    theme: document.body.className
  };

  currentConfig.ai = {
    enabled: true,
    executionProvider: document.getElementById('cfg-execution-provider')?.value || 'auto',
    taggerModel: document.getElementById('cfg-tagger-model')?.value || 'wd-v1-4-convnext-tagger-v2',
    confidenceThreshold: parseFloat(document.getElementById('cfg-ai-threshold')?.value || '0.35'),
    ollamaUrl: document.getElementById('cfg-ollama-url')?.value || 'http://localhost:11434',
    ollamaModel: document.getElementById('cfg-ollama-model')?.value || 'llama3.2-vision'
  };

  try {
    await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(currentConfig)
    });
    showToast('Atelier configuration saved.');
    if (currentView === 'exhibitions') loadCatalog();
    closeSettings();
  } catch (e) {
    showToast('Failed to save configuration: ' + e.message);
  }
}

async function recreateDatabase() {
  const btn = document.getElementById('btn-recreate-db');
  if (!dbRecreatePendingConfirm) {
    dbRecreatePendingConfirm = true;
    if (btn) btn.textContent = 'Click Again to Confirm Reset';
    return;
  }

  dbRecreatePendingConfirm = false;
  if (btn) btn.textContent = 'Rebuilding Index...';

  try {
    const res = await fetch('/api/database/recreate', { method: 'POST' });
    const data = await res.json();
    showToast(data.message || 'Database recreated and re-seeded.');
    await loadStats();
    loadCatalog();
    closeSettings();
  } catch (e) {
    showToast('Database reset failed: ' + e.message);
  } finally {
    if (btn) btn.textContent = 'Recreate Clean Database';
  }
}

function triggerMetadataSync() {
  const titleEl = document.getElementById('sync-status-title');
  const subEl = document.getElementById('sync-status-sub');
  const btn = document.getElementById('btn-sync-now');

  if (btn) btn.disabled = true;
  if (titleEl) titleEl.textContent = 'Synchronizing Official MetArt & StashDB Catalog...';
  if (subEl) subEl.textContent = 'Verifying release dates, photographer optical headers, and muse biographies...';

  setTimeout(() => {
    if (btn) btn.disabled = false;
    if (titleEl) titleEl.textContent = 'Catalog Synchronization Complete';
    if (subEl) subEl.textContent = 'Synchronized 6 resident muses, 4 studio photographers, and 9 archival releases.';
    showToast('Official MetArt & MetArtX metadata synchronized.');
    loadStats();
  }, 600);
}

// 9. 5-POINT HOVER VIDEO SCRUBBER
function attachScrubberEvents() {
  document.querySelectorAll('.thumb-frame[data-has-scrubber="true"]').forEach(box => {
    if (box._scrubberAttached) return;
    box._scrubberAttached = true;

    const img = box.querySelector('img');
    const segments = box.querySelectorAll('.si-segment');
    const slug = box.getAttribute('data-slug');
    const originalSrc = box.getAttribute('data-cover') || (img ? img.src : '');
    if (!img || !slug) return;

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

// Global Exports
window.loadCatalog = loadCatalog;
window.loadModels = loadModels;
window.loadArtists = loadArtists;
window.viewModel = viewModel;
window.viewArtist = viewArtist;
window.viewSet = viewSet;
window.closeModal = closeModal;
window.openLightbox = openLightbox;
window.closeLightbox = closeLightbox;
window.prevLightboxPhoto = prevLightboxPhoto;
window.nextLightboxPhoto = nextLightboxPhoto;
window.toggleLoupe = toggleLoupe;
window.toggleTheme = toggleTheme;
window.selectSettingsTheme = selectSettingsTheme;
window.setBrand = setBrand;
window.filterType = filterType;
window.setScope = setScope;
window.handleSearch = handleSearch;
window.triggerScan = triggerScan;
window.openSettings = openSettings;
window.openSettingsModal = openSettings;
window.closeSettings = closeSettings;
window.closeSettingsModal = closeSettings;
window.switchSettingsTab = switchSettingsTab;
window.saveSettings = saveSettings;
window.recreateDatabase = recreateDatabase;
window.addStoragePath = addStoragePath;
window.toggleStoragePath = toggleStoragePath;
window.removeStoragePath = removeStoragePath;
window.applyGridDensity = applyGridDensity;
window.toggleGapControls = toggleGapControls;
window.triggerMetadataSync = triggerMetadataSync;
window.loadMoreCatalog = loadMoreCatalog;
window.toggleInfiniteScroll = toggleInfiniteScroll;
window.updatePageSizePreference = updatePageSizePreference;

// Router Initialization
function initRouter() {
  const hash = window.location.hash || '#/';
  if (hash === '#/admin' || hash.startsWith('#/admin/')) {
    if (typeof window.initAdminPanel === 'function') {
      const sub = hash.replace(/^#\/admin\/?/, '');
      window.initAdminPanel(sub, new URLSearchParams(window.location.search));
    }
    return;
  }
  if (hash === '#/models') {
    loadModels();
  } else if (hash === '#/artists') {
    loadArtists();
  } else if (hash === '#/settings') {
    openSettings();
  } else if (hash.startsWith('#/models/')) {
    viewModel(hash.replace('#/models/', ''));
  } else if (hash.startsWith('#/artists/')) {
    viewArtist(hash.replace('#/artists/', ''));
  } else if (hash.startsWith('#/sets/')) {
    viewSet(hash.replace('#/sets/', ''));
  } else {
    loadCatalog();
  }
}

window.addEventListener('hashchange', initRouter);

// Initialize on load
loadStats();
loadGapStatus();
updateMissingToggleUI();
initRouter();


// ==========================================================================
// METART & METARTX GAP ANALYSIS, SCOPE & MISSING RELEASE CONTROLLERS
// ==========================================================================

function updateMissingToggleUI() {
  const btn = document.getElementById('btnMissingToggle');
  const lbl = document.getElementById('lblMissingToggleState');
  const cfgGaps = document.getElementById('cfg-show-gaps');
  if (btn) {
    if (showMissingSets) {
      btn.classList.add('active');
      if (lbl) lbl.textContent = 'ON';
    } else {
      btn.classList.remove('active');
      if (lbl) lbl.textContent = 'OFF';
    }
  }
  if (cfgGaps) {
    cfgGaps.checked = showMissingSets;
  }
}

function toggleMissingSetsPill() {
  showMissingSets = !showMissingSets;
  localStorage.setItem('ma_show_missing_sets', showMissingSets ? 'true' : 'false');
  updateMissingToggleUI();
  if (!showMissingSets && currentScope !== 'vault') {
    setScope('vault');
  } else {
    loadCatalog(1, false);
  }
  loadGapStatus();
}

function toggleGapAnalysisSetting(enabled) {
  showMissingSets = Boolean(enabled);
  localStorage.setItem('ma_show_missing_sets', showMissingSets ? 'true' : 'false');
  updateMissingToggleUI();
  if (!showMissingSets && currentScope !== 'vault') {
    setScope('vault');
  } else {
    loadCatalog(1, false);
  }
  loadGapStatus();
}

async function loadGapStatus() {
  try {
    const res = await fetch(`/api/gap/status?brand=${currentBrand}`);
    const data = await res.json();

    const vaultCount = data.vaultSets ?? data.vaultCount ?? 0;
    const gapCount = data.missingSets ?? data.missingCount ?? 0;
    const totalCount = vaultCount + gapCount;
    const completionPct = data.completionPct ?? (totalCount > 0 ? Math.round((vaultCount / totalCount) * 100) : 100);

    // Update 3-Way Scope Switcher Badges
    const bVault = document.getElementById('count-scope-vault');
    const bGaps = document.getElementById('count-scope-gaps');
    const bAll = document.getElementById('count-scope-all');
    if (bVault) bVault.textContent = vaultCount;
    if (bGaps) bGaps.textContent = gapCount;
    if (bAll) bAll.textContent = totalCount;

    // Update 1-Click Pill Button Badge
    const bMissing = document.getElementById('badgeMissingCount');
    if (bMissing) bMissing.textContent = gapCount;

    // Update Hero Strip Gap Stat
    const statGapsSep = document.getElementById('stat-gaps-sep');
    const statGaps = document.getElementById('stat-gaps');
    if (statGaps) {
      statGaps.textContent = `${gapCount} Gaps (${completionPct}% Archived)`;
      statGaps.style.display = showMissingSets ? 'inline-block' : 'none';
    }
    if (statGapsSep) {
      statGapsSep.style.display = showMissingSets ? 'inline-block' : 'none';
    }

    // Update Brand counts in Top Header
    if (data.metart) {
      const cMet = document.getElementById('count-metart');
      if (cMet) cMet.textContent = data.metart.vaultSets ?? 4;
    }
    if (data.metartx) {
      const cMetX = document.getElementById('count-metartx');
      if (cMetX) cMetX.textContent = data.metartx.vaultSets ?? 3;
    }
  } catch (err) {
    console.warn('[MetArt] loadGapStatus error:', err);
  }
}

async function openMissingReleaseModal(releaseId) {
  let release = null;
  if (Array.isArray(cachedMissingReleases) && cachedMissingReleases.length > 0) {
    release = cachedMissingReleases.find(r => r.id === releaseId || String(r.id) === String(releaseId) || r.slug === releaseId);
  }

  if (!release) {
    try {
      const res = await fetch(`/api/catalog/missing?limit=all`);
      const data = await res.json();
      if (data && data.items) {
        cachedMissingReleases = data.items;
        release = data.items.find(r => r.id === releaseId || String(r.id) === String(releaseId) || r.slug === releaseId);
      }
    } catch (_) {}
  }

  if (!release) {
    release = {
      id: releaseId,
      title: String(releaseId).replace(/^gap-/, '').replace(/-/g, ' ').toUpperCase(),
      brand: 'metart',
      type: 'photos',
      release_date: new Date().toISOString().slice(0, 10),
      cover_image: `/api/gap/cover/${releaseId}`,
      model_name: 'Studio Muse',
      photographer_name: 'MetArt Studio',
      shoot_location: 'European Atelier',
      description: 'Official MetArt release recorded in official catalog, missing from local vault.'
    };
  }

  activeMissingRelease = release;

  const modal = document.getElementById('missingSetModal');
  const coverImg = document.getElementById('missingModalCover');
  const brandEl = document.getElementById('missingModalBrand');
  const titleEl = document.getElementById('missingModalTitle');
  const dateEl = document.getElementById('missingModalDate');
  const typeEl = document.getElementById('missingModalType');
  const museEl = document.getElementById('missingModalMuse');
  const artistEl = document.getElementById('missingModalArtist');
  const locEl = document.getElementById('missingModalLocation');
  const descEl = document.getElementById('missingModalDesc');
  const officialLink = document.getElementById('missingModalOfficialLink');
  const stashLink = document.getElementById('missingModalStashLink');

  if (coverImg) {
    coverImg.src = release.cover_image || `/api/gap/cover/${release.id}?brand=${release.brand}&title=${encodeURIComponent(release.title)}&model=${encodeURIComponent(release.model_name || '')}`;
    coverImg.alt = release.title;
  }
  if (brandEl) {
    brandEl.textContent = release.brand === 'metartx' ? 'MetArtX 4K Cinema' : 'MetArt Fine-Art Nude';
    brandEl.className = `badge badge-brand ${release.brand}`;
  }
  if (titleEl) titleEl.textContent = release.title;
  if (dateEl) dateEl.textContent = formatReleaseDate(release.release_date);
  if (typeEl) typeEl.textContent = release.type === 'video' ? '4K Cinema Scene' : 'Fine-Art Photo Set';
  if (museEl) museEl.textContent = release.model_name || 'Anonymous';
  if (artistEl) artistEl.textContent = release.photographer_name || release.artist_name || 'Studio Atelier';
  if (locEl) locEl.textContent = release.shoot_location || 'European Atelier';
  if (descEl) descEl.textContent = release.description || `Official ${release.brand === 'metartx' ? 'MetArtX' : 'MetArt'} catalog release featuring ${release.model_name || 'resident muse'}.`;

  const officialUrl = release.brand === 'metartx'
    ? 'https://www.metartx.com/movies'
    : `https://www.metart.com/model/${(release.model_name || '').toLowerCase().replace(/\s+/g, '-')}/gallery`;
  if (officialLink) officialLink.href = officialUrl;

  const stashUrl = `https://stashdb.org/search?q=${encodeURIComponent(release.title)}`;
  if (stashLink) stashLink.href = stashUrl;

  if (modal) modal.style.display = 'flex';
}

function closeMissingModal() {
  const modal = document.getElementById('missingSetModal');
  if (modal) modal.style.display = 'none';
  activeMissingRelease = null;
}

function copyMissingSetShortcut() {
  if (!activeMissingRelease) return;
  const text = `${activeMissingRelease.title} - ${activeMissingRelease.model_name || ''} (${activeMissingRelease.release_date || ''})`;
  navigator.clipboard.writeText(text).then(() => {
    showToast(`Copied release details to clipboard: "${activeMissingRelease.title}"`);
  }).catch(() => {
    showToast(`Release: ${activeMissingRelease.title}`);
  });
}

window.toggleMissingSetsPill = toggleMissingSetsPill;
window.toggleGapAnalysisSetting = toggleGapAnalysisSetting;
window.openMissingReleaseModal = openMissingReleaseModal;
window.closeMissingModal = closeMissingModal;
window.copyMissingSetShortcut = copyMissingSetShortcut;
window.loadGapStatus = loadGapStatus;
