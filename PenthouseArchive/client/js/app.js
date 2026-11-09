/**
 * PenthouseArchive Application, Double-Page Reader & Standardized 4-Tab Settings Controller
 */

const state = {
  route: 'home',
  currentSlug: null,
  searchQuery: '',
  favorites: JSON.parse(localStorage.getItem('ph_favs') || '[]'),
  currentSet: null,
  currentPageIndex: 0,
  isDoublePage: true,
  config: {
    mediaPaths: [],
    metadata: {
      autoSyncOfficial: true,
      autoAssignPoty: true,
      preferOfficialCovers: true,
      exifFallback: true,
      stashdbEndpoint: 'https://stashdb.org/graphql',
      stashdbApiKey: ''
    },
    display: {
      theme: 'theme-penthouse-gold',
      dateFormat: 'YYYY-MM-DD',
      readerView: 'double',
      showMissingSets: false,
      heroBannerMode: 'showcase',
      backdropFitMode: 'mosaic',
      backdropFocalY: 22
    },
    ai: {
      executionProvider: 'Auto',
      wd14Confidence: 0.35,
      ollamaEndpoint: 'http://localhost:11434',
      ollamaModel: 'llama3.2-vision:11b',
      enableFaceIndex: true
    }
  },
  scanPollTimer: null,
  recreateArmed: false,
  petsAwardFilter: 'all',
  petsSort: 'sets_desc',
  silhouetteUnit: 'imperial',
  silhouetteOverlay: true,
  performerArchiveTab: 'sets',
  performerSetFilter: 'all',
  performerSetSort: 'date_desc',
  editingDossier: false,
  currentPetData: null,
  similarPetsFilter: 'all'
};

// DOM References
const viewContainer = document.getElementById('viewContainer');
const globalSearch = document.getElementById('globalSearch');

const magazineModal = document.getElementById('magazineModal');
const closeMagBtn = document.getElementById('closeMagBtn');
const magTitle = document.getElementById('magTitle');
const magPageIndicator = document.getElementById('magPageIndicator');
const magPageLeft = document.getElementById('magPageLeft');
const magPageRight = document.getElementById('magPageRight');
const magPrevBtn = document.getElementById('magPrevBtn');
const magNextBtn = document.getElementById('magNextBtn');
const toggleDoublePageBtn = document.getElementById('toggleDoublePageBtn');

const settingsModal = document.getElementById('settingsModal');
const openSettingsBtn = document.getElementById('openSettingsBtn');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const cancelSettingsBtn = document.getElementById('cancelSettingsBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const triggerScanBtn = document.getElementById('triggerScanBtn');
const triggerDeepScanBtn = document.getElementById('triggerDeepScanBtn');
const recreateDbBtn = document.getElementById('recreateDbBtn');
const storagePathsList = document.getElementById('storagePathsList');
const toastEl = document.getElementById('toast');

function showToast(msg, duration = 3200) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toastEl.classList.add('hidden'), duration);
}

// Date Formatter according to Display Preferences
function formatReleaseDate(dateStr) {
  if (!dateStr) return 'Archive Edition';
  const fmt = state.config?.display?.dateFormat || 'YYYY-MM-DD';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return dateStr;

  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mName = monthsShort[monthIdx] || parts[1];

  if (fmt === 'MM-DD-YYYY') return `${parts[1]}-${parts[2]}-${parts[0]}`;
  if (fmt === 'MMM D, YYYY') return `${mName} ${day}, ${year}`;
  if (fmt === 'DD MMM YYYY') return `${String(day).padStart(2, '0')} ${mName} ${year}`;
  return dateStr;
}

// Apply Theme & Display Settings
function applyDisplaySettingsToDOM() {
  const display = state.config?.display || {};
  const theme = display.theme || 'theme-penthouse-gold';
  document.body.className = theme;
  state.isDoublePage = (display.readerView || 'double') === 'double';
  if (toggleDoublePageBtn) {
    toggleDoublePageBtn.textContent = state.isDoublePage ? '📖 Double Page' : '📄 Single Page';
  }
}

// Build Hero Banner HTML respecting Hero Mode & VIP Performer Backdrop Settings
function renderHeroBanner({ tag, title, metaItems = [], actionsHtml = '', coverUrl = '', mosaicUrls = [] }) {
  const display = state.config?.display || {};
  const heroMode = display.heroBannerMode || 'showcase';
  const fitMode = display.backdropFitMode || 'mosaic';
  const focalY = display.backdropFocalY ?? 22;

  const classes = ['editorial-hero'];
  if (heroMode === 'showcase') classes.push('hero-mode-showcase');
  if (fitMode === 'full-fit') classes.push('backdrop-fit-full');

  const bgPosition = fitMode === 'full-fit' ? 'right center' : `center ${focalY}%`;
  const styleParts = [];
  if (coverUrl && fitMode !== 'mosaic') {
    styleParts.push(`background-image: url('${coverUrl}')`);
    styleParts.push(`background-position: ${bgPosition}`);
  }

  let mosaicHtml = '';
  if (fitMode === 'mosaic' && (mosaicUrls.length > 0 || coverUrl)) {
    const plates = mosaicUrls.length >= 3
      ? mosaicUrls.slice(0, 3)
      : [coverUrl, coverUrl, coverUrl].filter(Boolean);
    if (plates.length > 0) {
      mosaicHtml = `
        <div class="hero-mosaic-bg">
          ${plates.map(u => `<img src="${u}" alt="Backdrop Plate" loading="lazy">`).join('')}
        </div>
      `;
    }
  }

  const showcasePortraitHtml = (heroMode === 'showcase' && coverUrl)
    ? `<div class="hero-showcase-portrait"><img src="${coverUrl}" alt="${title}"></div>`
    : '';

  return `
    <div class="${classes.join(' ')}" style="${styleParts.join('; ')}">
      ${mosaicHtml}
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <div class="hero-laurel-tag">${tag}</div>
        <h1 class="hero-title">${title}</h1>
        <div class="hero-meta">
          ${metaItems.map(m => `<span>${m}</span>`).join('<span>•</span>')}
        </div>
        ${actionsHtml ? `<div class="hero-actions">${actionsHtml}</div>` : ''}
      </div>
      ${showcasePortraitHtml}
    </div>
  `;
}

// Router
function parseRoute() {
  const rawHash = window.location.hash.slice(1) || '/';
  const [pathPart, queryPart] = rawHash.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const query = new URLSearchParams(queryPart || '');

  if (parts.length === 0) return { route: 'home', param: null, query };
  if (parts[0] === 'sets') return { route: 'sets', param: parts[1] || null, query };
  if (parts[0] === 'pets') return { route: 'pets', param: parts[1] || null, query };
  if (parts[0] === 'calendar') return { route: 'calendar', param: null, query };
  if (parts[0] === 'favorites') return { route: 'favorites', param: null, query };
  return { route: 'home', param: null, query };
}

async function renderRoute() {
  const hash = window.location.hash || '#/';
  if (hash === '#/admin' || hash.startsWith('#/admin/')) {
    if (typeof window.initAdminPanel === 'function') {
      const sub = hash.replace(/^#\/admin\/?/, '');
      await window.initAdminPanel(sub, new URLSearchParams(window.location.search));
    }
    return;
  }
  const { route, param, query } = parseRoute();
  state.route = route;
  state.currentSlug = param;

  document.querySelectorAll('.vault-nav .nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.route === route);
  });

  if (route === 'home') await renderHome();
  else if (route === 'sets') {
    if (param) await renderSetDetail(param);
    else await renderSetsList(query.get('year') || '');
  } else if (route === 'pets') {
    if (param) await renderPetDetail(param);
    else await renderPetsList();
  } else if (route === 'calendar') await renderCalendar();
  else if (route === 'favorites') await renderFavorites();
}

// Views
async function renderHome() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading Penthouse Gold Atelier...</div>';
  const showMissing = Boolean(state.config?.display?.showMissingSets);
  const [setsData, stats] = await Promise.all([
    API.getPhotosets({ limit: 12, includeMissing: String(showMissing) }),
    API.getStats()
  ]);

  const featured = setsData.photosets.find(s => !s.is_missing) || setsData.photosets[0] || null;
  let heroHtml = '';
  if (featured) {
    const mosaicUrls = [
      `/media/plate/${featured.id}/1`,
      `/media/plate/${featured.id}/2`,
      `/media/plate/${featured.id}/3`
    ];
    heroHtml = renderHeroBanner({
      tag: '👑 FEATURED PET OF THE MONTH PICTORIAL',
      title: featured.title,
      metaItems: [
        `Starring ${featured.pet_name}`,
        `${featured.photo_count} High-Res Plates`,
        formatReleaseDate(featured.release_date),
        `★ ${featured.rating} / 10`
      ],
      actionsHtml: `
        <button class="btn btn-primary" onclick="app.openReader('${featured.slug}')">📖 Open Centerfold Reader</button>
        <a href="#/sets/${featured.slug}" class="btn btn-secondary">Pictorial Details</a>
      `,
      coverUrl: featured.cover_image || `/media/plate/${featured.id}/1`,
      mosaicUrls
    });
  }

  const setsHtml = setsData.photosets.map(s => renderPhotosetCard(s)).join('');
  const gapBadge = showMissing && setsData.missingCount > 0
    ? ` <span class="gold-mono-badge">+${setsData.missingCount} Gap Analysis Missing</span>`
    : '';

  viewContainer.innerHTML = `
    ${heroHtml}
    <div class="section-header">
      <h2 class="section-title">Latest Pictorials &amp; Centerfolds (${stats.setCount || 0})${gapBadge}</h2>
      <a href="#/sets" class="section-link">View Complete Archive &rarr;</a>
    </div>
    <div class="cards-grid">${setsHtml}</div>
  `;
}

async function renderSetsList(yearFilter = '') {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading pictorials...</div>';
  const showMissing = Boolean(state.config?.display?.showMissingSets);
  const data = await API.getPhotosets({
    search: state.searchQuery,
    year: yearFilter,
    includeMissing: String(showMissing),
    limit: 100
  });

  const gapNote = showMissing && data.missingCount > 0
    ? `<span class="gold-mono-badge" style="margin-left:0.75rem;">Gap Analysis Active: ${data.missingCount} Missing Catalog Editions</span>`
    : '';

  viewContainer.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Penthouse Pictorials (${data.total}) ${yearFilter ? `— ${yearFilter}` : ''}${gapNote}</h2>
      ${yearFilter ? `<a href="#/sets" class="section-link">Clear Year Filter &times;</a>` : ''}
    </div>
    <div class="cards-grid">${data.photosets.map(s => renderPhotosetCard(s)).join('')}</div>
  `;
}

async function renderSetDetail(slug) {
  const set = await API.getPhotosetBySlug(slug);
  if (!set) {
    viewContainer.innerHTML = '<p>Photo set not found.</p>';
    return;
  }

  const mosaicUrls = (set.photos || []).slice(0, 3).map(p => `/media/photo/${p.id}`);
  const heroHtml = renderHeroBanner({
    tag: `${set.is_missing ? 'GAP ANALYSIS • MISSING EDITION' : `PENTHOUSE PET • ${set.pet_name}`}`,
    title: set.title,
    metaItems: [
      `Release: ${formatReleaseDate(set.release_date)}`,
      `${set.photo_count} Plates`,
      `★ ${set.rating} / 10`,
      set.metadata_source || 'Official Catalog'
    ],
    actionsHtml: set.is_missing
      ? `<button class="btn btn-secondary" onclick="app.openSettingsToTab('tab-storage')">📁 Mount Storage Path to Ingest</button>`
      : `
        <button class="btn btn-primary" onclick="app.openReader('${set.slug}')">📖 Open Centerfold Reader</button>
        <button class="btn btn-secondary" onclick="app.toggleFavorite('${set.id}')">★ ${state.favorites.includes(set.id) ? 'Favorited' : 'Add to Favorites'}</button>
      `,
    coverUrl: set.cover_image || `/media/plate/${set.id}/1`,
    mosaicUrls
  });

  viewContainer.innerHTML = `
    ${heroHtml}
    <div class="section-header" style="margin-top: 2rem;">
      <h2 class="section-title">Pictorial Gallery (${(set.photos || []).length} Plates)</h2>
    </div>
    <div class="cards-grid">
      ${(set.photos || []).map((p, idx) => `
        <div class="photoset-card" onclick="app.openReader('${set.slug}', ${idx})">
          <div class="card-poster-wrapper">
            <img class="card-poster" src="/media/photo/${p.id}" loading="lazy" alt="Plate ${idx + 1}">
          </div>
          <div class="card-content" style="padding: 0.75rem 1rem;">
            <span style="font-size: 0.75rem; color: var(--accent-gold); font-weight: 700;">Plate ${idx + 1}</span>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function parseMeasurementsData(measurementsStr = '34D-24-35', heightStr = '5\'7" (170 cm)', weightStr = '118 lbs (54 kg)') {
  const raw = String(measurementsStr || '34D-24-35').trim();
  const mMatch = raw.match(/(\d{2})([A-Za-z]{0,3})[-/\s]+(\d{2})[-/\s]+(\d{2})/);
  const band = mMatch ? parseInt(mMatch[1], 10) : 34;
  const cup = mMatch ? (mMatch[2] || 'D').toUpperCase() : 'D';
  const waistIn = mMatch ? parseInt(mMatch[3], 10) : 24;
  const hipsIn = mMatch ? parseInt(mMatch[4], 10) : 35;

  const cupOffset = { A: 1, B: 2, C: 3, D: 4, DD: 5, E: 5, F: 6, G: 7 }[cup] || 4;
  const bustIn = band + Math.round(cupOffset * 0.5);

  const bustCm = Math.round(bustIn * 2.54);
  const waistCm = Math.round(waistIn * 2.54);
  const hipsCm = Math.round(hipsIn * 2.54);
  const whr = (waistIn / hipsIn).toFixed(2);

  const cmMatch = String(heightStr).match(/(\d{3})\s*cm/i);
  const heightCm = cmMatch ? parseInt(cmMatch[1], 10) : 170;
  const ftMatch = String(heightStr).match(/(\d)'\s*(\d{1,2})/);
  const heightImp = ftMatch ? `${ftMatch[1]}'${ftMatch[2]}"` : '5\'7"';

  const kgMatch = String(weightStr).match(/(\d{2,3})\s*kg/i);
  const weightKg = kgMatch ? `${kgMatch[1]} kg` : '54 kg';
  const lbsMatch = String(weightStr).match(/(\d{2,3})\s*lbs/i);
  const weightImp = lbsMatch ? `${lbsMatch[1]} lbs` : '118 lbs';

  return {
    raw,
    band,
    cup,
    bustLabelImp: `${band}${cup}`,
    waistLabelImp: `${waistIn}"`,
    hipsLabelImp: `${hipsIn}"`,
    bustLabelMet: `${bustCm} cm (${band}${cup})`,
    waistLabelMet: `${waistCm} cm`,
    hipsLabelMet: `${hipsCm} cm`,
    heightImp,
    heightMet: `${heightCm} cm`,
    weightImp,
    weightMet: weightKg,
    whr,
    bustRadius: Math.min(54, Math.max(38, Math.round(bustIn * 1.22))),
    waistRadius: Math.min(38, Math.max(24, Math.round(waistIn * 1.15))),
    hipsRadius: Math.min(56, Math.max(40, Math.round(hipsIn * 1.28)))
  };
}

function renderGoldenSilhouetteSvg(pet, mData) {
  const isMetric = state.silhouetteUnit === 'metric';
  const showOverlay = state.silhouetteOverlay;
  const bustText = isMetric ? mData.bustLabelMet : mData.bustLabelImp;
  const waistText = isMetric ? mData.waistLabelMet : mData.waistLabelImp;
  const hipsText = isMetric ? mData.hipsLabelMet : mData.hipsLabelImp;
  const statureText = isMetric ? `${mData.heightMet} · ${mData.weightMet}` : `${mData.heightImp} · ${mData.weightImp}`;
  const isPoty = Boolean(pet.poty_year || String(pet.title_award || '').includes('Pet of the Year'));
  const crownLabel = pet.poty_year ? `${pet.poty_year} PET OF THE YEAR` : 'PENTHOUSE PET LAUREATE';

  const bRx = mData.bustRadius;
  const wRx = mData.waistRadius;
  const hRx = mData.hipsRadius;

  return `
    <svg class="silhouette-svg" viewBox="0 0 380 460" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${pet.name} Golden Silhouette Proportions">
      <defs>
        <linearGradient id="silGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fde047"/>
          <stop offset="50%" stop-color="#d4af37"/>
          <stop offset="100%" stop-color="#856812"/>
        </linearGradient>
        <linearGradient id="silBodyFill" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stop-color="#d4af37" stop-opacity="0.28"/>
          <stop offset="50%" stop-color="#d4af37" stop-opacity="0.14"/>
          <stop offset="100%" stop-color="#08080a" stop-opacity="0.65"/>
        </linearGradient>
      </defs>

      ${showOverlay ? `
        <!-- Architectural Centerspread Grid Frame -->
        <rect x="18" y="14" width="344" height="432" fill="none" stroke="rgba(212, 175, 55, 0.22)" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="190" y1="14" x2="190" y2="446" stroke="rgba(212, 175, 55, 0.16)" stroke-width="1"/>
        <!-- Stature Vertical Scale -->
        <line x1="42" y1="56" x2="42" y2="412" stroke="url(#silGoldGrad)" stroke-width="1.2" stroke-opacity="0.7"/>
        <line x1="36" y1="56" x2="48" y2="56" stroke="url(#silGoldGrad)" stroke-width="1.5"/>
        <line x1="36" y1="412" x2="48" y2="412" stroke="url(#silGoldGrad)" stroke-width="1.5"/>
        <text x="34" y="240" text-anchor="middle" fill="#fde047" font-family="monospace" font-size="10" font-weight="700" transform="rotate(-90 34 240)">STATURE ${statureText}</text>
      ` : ''}

      <!-- Golden Medallion Laurel Header Emblem -->
      <g transform="translate(190, 32)">
        <rect x="-112" y="-12" width="224" height="22" rx="3" fill="#0d0d12" stroke="url(#silGoldGrad)" stroke-width="1"/>
        <text x="0" y="3" text-anchor="middle" fill="#fde047" font-family="sans-serif" font-size="9.5" font-weight="800" letter-spacing="2.2">${isPoty ? '👑 ' : '★ '}${crownLabel}</text>
      </g>

      <!-- Sculptural Editorial Silhouette Path (Dynamic Bust/Waist/Hip Contours) -->
      <g>
        <!-- Head & Neck -->
        <ellipse cx="190" cy="82" rx="17" ry="22" fill="url(#silBodyFill)" stroke="url(#silGoldGrad)" stroke-width="1.8"/>
        <path d="M 182 103 L 181 122 L 199 122 L 198 103" fill="url(#silBodyFill)" stroke="url(#silGoldGrad)" stroke-width="1.5"/>

        <!-- Torso, Bust, Waist, Hips, Legs Sculpted Contour -->
        <path d="
          M ${190 - 44} 126
          C ${190 - bRx - 6} 142, ${190 - bRx} 165, ${190 - bRx + 2} 182
          C ${190 - wRx - 6} 198, ${190 - wRx} 212, ${190 - wRx} 225
          C ${190 - wRx} 238, ${190 - hRx} 252, ${190 - hRx} 274
          C ${190 - hRx} 302, ${190 - 34} 352, ${190 - 24} 412
          L ${190 - 8} 412
          L 188 298
          L 192 298
          L ${190 + 8} 412
          L ${190 + 24} 412
          C ${190 + 34} 352, ${190 + hRx} 302, ${190 + hRx} 274
          C ${190 + hRx} 252, ${190 + wRx} 238, ${190 + wRx} 225
          C ${190 + wRx} 212, ${190 + wRx + 6} 198, ${190 + bRx - 2} 182
          C ${190 + bRx} 165, ${190 + bRx + 6} 142, ${190 + 44} 126
          Z
        " fill="url(#silBodyFill)" stroke="url(#silGoldGrad)" stroke-width="2"/>

        <!-- Proportional Elliptical Wireframe Rings -->
        <ellipse cx="190" cy="168" rx="${bRx}" ry="10" fill="none" stroke="#fde047" stroke-width="1.2" stroke-dasharray="3 2"/>
        <ellipse cx="190" cy="225" rx="${wRx}" ry="8" fill="none" stroke="#fde047" stroke-width="1.3"/>
        <ellipse cx="190" cy="274" rx="${hRx}" ry="11" fill="none" stroke="#fde047" stroke-width="1.2" stroke-dasharray="3 2"/>
      </g>

      ${showOverlay ? `
        <!-- Bust Callout -->
        <line x1="${190 + bRx}" y1="168" x2="348" y2="168" stroke="#d4af37" stroke-width="1"/>
        <circle cx="${190 + bRx}" cy="168" r="3" fill="#fde047"/>
        <text x="348" y="162" text-anchor="end" fill="#94a3b8" font-family="sans-serif" font-size="9.5" font-weight="600" letter-spacing="1">BUST</text>
        <text x="348" y="181" text-anchor="end" fill="#fff" font-family="monospace" font-size="12" font-weight="700">${bustText}</text>

        <!-- Waist Callout -->
        <line x1="${190 - wRx}" y1="225" x2="64" y2="225" stroke="#d4af37" stroke-width="1"/>
        <circle cx="${190 - wRx}" cy="225" r="3" fill="#fde047"/>
        <text x="64" y="219" text-anchor="start" fill="#94a3b8" font-family="sans-serif" font-size="9.5" font-weight="600" letter-spacing="1">WAIST</text>
        <text x="64" y="238" text-anchor="start" fill="#fde047" font-family="monospace" font-size="12" font-weight="700">${waistText}</text>

        <!-- Hips Callout -->
        <line x1="${190 + hRx}" y1="274" x2="348" y2="274" stroke="#d4af37" stroke-width="1"/>
        <circle cx="${190 + hRx}" cy="274" r="3" fill="#fde047"/>
        <text x="348" y="268" text-anchor="end" fill="#94a3b8" font-family="sans-serif" font-size="9.5" font-weight="600" letter-spacing="1">HIPS</text>
        <text x="348" y="287" text-anchor="end" fill="#fff" font-family="monospace" font-size="12" font-weight="700">${hipsText}</text>

        <!-- Golden Ratio & Centerfold Spec Footer inside SVG -->
        <text x="190" y="438" text-anchor="middle" fill="#d4af37" font-family="monospace" font-size="10" letter-spacing="1.2">GOLDEN WHR ${mData.whr} · GATEFOLD 24"×11" SPREAD</text>
      ` : ''}
    </svg>
  `;
}

async function renderPetsList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading Penthouse Pets of the Year...</div>';
  const data = await API.getPets({
    search: state.searchQuery,
    award: state.petsAwardFilter === 'all' ? '' : state.petsAwardFilter,
    sort: state.petsSort,
    limit: 100
  });

  const petsHtml = data.pets.map(p => {
    const coverImg = p.primary_cover || p.avatar_url || `/media/plate/set-${p.slug}/1`;
    return `
      <div class="pet-directory-card">
        <a href="#/pets/${p.slug}" class="pet-card-portrait">
          <img src="${coverImg}" alt="${p.name}" loading="lazy" referrerpolicy="no-referrer">
        </a>
        <div class="pet-card-body">
          <div class="pet-card-kicker">${p.title_award || 'Penthouse Pet'}</div>
          <a href="#/pets/${p.slug}" class="pet-card-name">${p.name}</a>
          <div class="pet-card-meta-line">
            <span>${p.measurements || '34D-24-35'}</span>
            <span aria-hidden="true">·</span>
            <span>${p.height ? p.height.split(' ')[0] : '5\'7"'}</span>
            <span aria-hidden="true">·</span>
            <span>${p.country || 'International'}</span>
          </div>
          <p class="pet-card-quote-preview">"${p.signature_quote || p.bio || ''}"</p>
          <div class="pet-card-footer">
            <span>${p.set_count || 1} Pictorials · ${p.total_photos || 12} Plates · ★ ${p.rating || 9.7}</span>
            <a href="#/pets/${p.slug}" style="color: var(--accent-gold); font-weight: 700;">View Dossier &rarr;</a>
          </div>
        </div>
      </div>
    `;
  }).join('');

  viewContainer.innerHTML = `
    <div class="section-header" style="margin-bottom: 1rem;">
      <div>
        <h2 class="section-title">Penthouse Pets of the Year &amp; Glamour Directory (${data.total})</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Explore official Performer Dossiers, Golden Silhouette Biometrics, and Centerfold Gatefold Archives.</p>
      </div>
    </div>

    <div class="pets-directory-toolbar">
      <div class="segmented-control" role="tablist" aria-label="Filter Pets by Honor">
        <button type="button" class="seg-btn ${state.petsAwardFilter === 'all' ? 'active' : ''}" onclick="app.setPetsAwardFilter('all')">All Performers</button>
        <button type="button" class="seg-btn ${state.petsAwardFilter === 'poty' ? 'active' : ''}" onclick="app.setPetsAwardFilter('poty')">👑 Pets of the Year</button>
        <button type="button" class="seg-btn ${state.petsAwardFilter === 'potm' ? 'active' : ''}" onclick="app.setPetsAwardFilter('potm')">Pets of the Month</button>
        <button type="button" class="seg-btn ${state.petsAwardFilter === 'featured' ? 'active' : ''}" onclick="app.setPetsAwardFilter('featured')">Featured Cover Stars</button>
      </div>

      <div style="display: flex; align-items: center; gap: 0.65rem;">
        <label for="petsSortSelect" style="font-size: 0.82rem; color: var(--text-muted);">Sort Order</label>
        <select id="petsSortSelect" class="form-control" style="width: auto; padding: 0.4rem 0.85rem; font-size: 0.82rem;" onchange="app.setPetsSort(this.value)">
          <option value="sets_desc" ${state.petsSort === 'sets_desc' ? 'selected' : ''}>Most Pictorials</option>
          <option value="rating_desc" ${state.petsSort === 'rating_desc' ? 'selected' : ''}>Highest Studio Rating</option>
          <option value="year_desc" ${state.petsSort === 'year_desc' ? 'selected' : ''}>Award Chronology</option>
          <option value="name_asc" ${state.petsSort === 'name_asc' ? 'selected' : ''}>Alphabetical (A–Z)</option>
        </select>
      </div>
    </div>

    <div class="cards-grid">${petsHtml || '<p style="color: var(--text-muted);">No matching performer dossiers found.</p>'}</div>
  `;
}

async function renderPetDetail(slug) {
  const pet = await API.getPetBySlug(slug);
  if (!pet) {
    viewContainer.innerHTML = '<p>Performer dossier not found.</p>';
    return;
  }
  state.currentPetData = pet;

  const photosets = pet.photosets || [];
  const allPlates = pet.plates || [];
  const firstAvailableSet = photosets.find(s => !s.is_missing) || photosets[0] || null;
  const totalPlatesCount = photosets.reduce((acc, s) => acc + (s.photo_count || 0), 0);
  const primaryCover = firstAvailableSet?.cover_image || pet.avatar_url || `/media/plate/set-${pet.slug}/1`;

  // Collect up to 4 preview plates for the interactive portrait switcher
  const previewThumbUrls = allPlates.length >= 4
    ? allPlates.slice(0, 4).map(p => `/media/photo/${p.id}`)
    : [1, 2, 3, 4].map(n => `/media/plate/${firstAvailableSet ? firstAvailableSet.id : `set-${pet.slug}`}/${n}`);

  // Prev / Next Performer navigation
  const navList = pet.allPetsNav || [];
  const currIdx = navList.findIndex(n => n.slug === pet.slug);
  const prevPet = currIdx > 0 ? navList[currIdx - 1] : (navList.length > 1 ? navList[navList.length - 1] : null);
  const nextPet = (currIdx !== -1 && currIdx < navList.length - 1) ? navList[currIdx + 1] : (navList.length > 1 ? navList[0] : null);

  // Parse measurements & silhouette geometry
  const mData = parseMeasurementsData(pet.measurements, pet.height, pet.weight);
  const milestones = String(pet.career_highlights || '')
    .split('|')
    .map(s => s.trim())
    .filter(Boolean);

  // Filter & sort performer's pictorials
  let filteredSets = [...photosets];
  if (state.performerSetFilter === 'centerfold') {
    filteredSets = filteredSets.filter(s => s.is_centerfold !== 0);
  } else if (state.performerSetFilter === 'local') {
    filteredSets = filteredSets.filter(s => !s.is_missing);
  }
  if (state.performerSetSort === 'date_asc') {
    filteredSets.sort((a, b) => String(a.release_date).localeCompare(String(b.release_date)));
  } else if (state.performerSetSort === 'shoot_date') {
    filteredSets.sort((a, b) => String(b.shoot_date || b.release_date || '').localeCompare(String(a.shoot_date || a.release_date || '')));
  } else if (state.performerSetSort === 'shoot_date_asc') {
    filteredSets.sort((a, b) => String(a.shoot_date || a.release_date || '').localeCompare(String(b.shoot_date || b.release_date || '')));
  } else if (state.performerSetSort === 'rating_desc') {
    filteredSets.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  } else {
    filteredSets.sort((a, b) => String(b.release_date).localeCompare(String(a.release_date)));
  }

  // Filter Similar Pets by Biometric Affinity or Editorial Era
  const allSimilarPets = pet.similarPets || [];
  let visibleSimilarPets = [...allSimilarPets];
  if (state.similarPetsFilter === 'biometric') {
    visibleSimilarPets = [...allSimilarPets]
      .sort((a, b) => (b.biometricScore || 0) - (a.biometricScore || 0))
      .filter(s => (s.biometricScore || 0) >= 75);
  } else if (state.similarPetsFilter === 'era') {
    visibleSimilarPets = [...allSimilarPets]
      .sort((a, b) => (b.eraScore || 0) - (a.eraScore || 0))
      .filter(s => (s.eraScore || 0) >= 75);
  }

  viewContainer.innerHTML = `
    <!-- Top Performer Navigation & Actions Bar -->
    <div class="performer-nav-bar">
      <div class="performer-breadcrumb">
        <a href="#/pets">&larr; Pets of the Year Directory</a>
        <span aria-hidden="true">/</span>
        <span>${pet.name}</span>
      </div>
      <div class="performer-Sibling-nav">
        <button type="button" class="btn btn-secondary btn-cv-studio" style="padding: 0.45rem 0.95rem; font-size: 0.78rem;" onclick="openPerformerCvModal('${pet.slug}', 'comp-card')" title="Generate Penthouse Pet Talent CV, Comp Card & Print Dossier">
          📄 Pet CV / Comp Card
        </button>
        <button type="button" class="btn btn-secondary btn-cv-studio" style="padding: 0.45rem 0.95rem; font-size: 0.78rem; border-color:rgba(0,229,255,0.35); color:#38bdf8;" onclick="openPerformerIdCardModal('${pet.slug}')" title="Generate Studio VIP ID Card & Work Pass">
          🪪 Studio ID Card
        </button>
        <button type="button" class="btn btn-secondary btn-cv-studio" style="padding: 0.45rem 0.95rem; font-size: 0.78rem; border-color:rgba(245,158,11,0.45); color:#fbbf24;" onclick="openPerformerCertificateModal('${pet.slug}')" title="Generate Top Featured Hall of Fame Certificate">
          🏆 Award Certificate
        </button>
        <button type="button" class="btn btn-secondary btn-cv-studio" style="padding: 0.45rem 0.95rem; font-size: 0.78rem; border-color:rgba(244,63,94,0.45); color:#fb7185;" onclick="openPerformerMagazineModal('${pet.slug}')" title="Generate Penthouse Collector Magazine Cover & Spread">
          📰 Magazine Cover
        </button>
        ${prevPet ? `<a href="#/pets/${prevPet.slug}" class="btn btn-secondary" style="padding: 0.45rem 0.9rem; font-size: 0.78rem;">&larr; ${prevPet.name}</a>` : ''}
        <button type="button" class="btn btn-secondary" style="padding: 0.45rem 0.95rem; font-size: 0.78rem;" onclick="app.toggleEditDossier()">
          ✎ ${state.editingDossier ? 'Close Dossier Editor' : 'Edit Performer Dossier'}
        </button>
        ${nextPet ? `<a href="#/pets/${nextPet.slug}" class="btn btn-secondary" style="padding: 0.45rem 0.9rem; font-size: 0.78rem;">${nextPet.name} &rarr;</a>` : ''}
      </div>
    </div>

    <!-- Collapsible Inline Performer Dossier Editor -->
    <div id="editDossierPanel" class="edit-dossier-panel ${state.editingDossier ? '' : 'hidden'}">
      <div class="dossier-card-header">
        <h3 class="dossier-card-title">Edit Official Performer Dossier — ${pet.name}</h3>
        <span style="font-size: 0.8rem; color: var(--text-muted);">Saves directly to SQLite library database</span>
      </div>
      <div class="edit-dossier-grid">
        <div class="form-group">
          <label for="editPetAward">Official Crown / Honor Title</label>
          <input type="text" id="editPetAward" class="form-control" value="${pet.title_award || ''}">
        </div>
        <div class="form-group">
          <label for="editPetMeasurements">Bust-Waist-Hips Measurements</label>
          <input type="text" id="editPetMeasurements" class="form-control" value="${pet.measurements || '34D-24-35'}" placeholder="e.g. 34DD-24-35">
        </div>
        <div class="form-group">
          <label for="editPetHeight">Stature / Height</label>
          <input type="text" id="editPetHeight" class="form-control" value="${pet.height || '5\'7" (170 cm)'}">
        </div>
        <div class="form-group">
          <label for="editPetWeight">Weight</label>
          <input type="text" id="editPetWeight" class="form-control" value="${pet.weight || '118 lbs (54 kg)'}">
        </div>
        <div class="form-group">
          <label for="editPetEyes">Eye Color</label>
          <input type="text" id="editPetEyes" class="form-control" value="${pet.eye_color || 'Hazel'}">
        </div>
        <div class="form-group">
          <label for="editPetHair">Hair Color</label>
          <input type="text" id="editPetHair" class="form-control" value="${pet.hair_color || 'Blonde'}">
        </div>
        <div class="form-group">
          <label for="editPetBirthplace">Birthplace / Origin</label>
          <input type="text" id="editPetBirthplace" class="form-control" value="${pet.birthplace || pet.country || ''}">
        </div>
        <div class="form-group">
          <label for="editPetPotm">Centerfold Debut Issue (POTM)</label>
          <input type="text" id="editPetPotm" class="form-control" value="${pet.potm_issue || ''}">
        </div>
        <div class="form-group">
          <label for="editPetRating">Editorial Archive Rating (1–10)</label>
          <input type="number" step="0.1" min="1" max="10" id="editPetRating" class="form-control" value="${pet.rating || 9.8}">
        </div>
      </div>
      <div class="form-group">
        <label for="editPetQuote">Signature Editorial Pull-Quote</label>
        <input type="text" id="editPetQuote" class="form-control" value="${(pet.signature_quote || '').replace(/"/g, '&quot;')}">
      </div>
      <div class="form-group">
        <label for="editPetBio">Editorial Retrospective Biography</label>
        <textarea id="editPetBio" class="form-control" rows="3">${pet.bio || ''}</textarea>
      </div>
      <div style="display: flex; justify-content: flex-end; gap: 0.75rem;">
        <button type="button" class="btn btn-secondary" onclick="app.toggleEditDossier()">Cancel</button>
        <button type="button" class="btn btn-primary" onclick="app.savePerformerDossier('${pet.slug}')">Save Performer Dossier</button>
      </div>
    </div>

    <!-- Split-Screen Luxury Editorial Hero -->
    <div class="performer-hero-split">
      <div class="performer-hero-main">
        <div>
          <div class="performer-laurel-kicker">
            <span>👑 ${pet.title_award || 'PENTHOUSE PET'}</span>
          </div>
          <h1 class="performer-display-name">${pet.name}</h1>
          <div class="performer-unboxed-meta">
            <span>${pet.birthplace || pet.country || 'International'}</span>
            <span aria-hidden="true">·</span>
            <span>Active ${pet.active_years || '2009 – Present'}</span>
            <span aria-hidden="true">·</span>
            <span>Debut ${pet.potm_issue || 'Collector Issue'}</span>
            <span aria-hidden="true">·</span>
            <span>${pet.eye_color || 'Hazel'} Eyes / ${pet.hair_color || 'Blonde'}</span>
          </div>
          <p class="performer-bio-lead">${pet.bio || ''}</p>
          ${pet.signature_quote ? `
            <blockquote class="performer-quote-box">
              <p class="performer-quote-text">"${pet.signature_quote}"</p>
              <cite class="performer-quote-attr">— ${pet.name}, Penthouse Editorial Feature</cite>
            </blockquote>
          ` : ''}
        </div>

        <div class="hero-actions">
          ${firstAvailableSet && !firstAvailableSet.is_missing ? `
            <button type="button" class="btn btn-primary" onclick="app.openReader('${firstAvailableSet.slug}')">
              📖 Open Flagship Centerfold
            </button>
          ` : ''}
          <button type="button" class="btn btn-secondary" onclick="app.syncPerformerFromWP('${pet.slug}')">
            ↻ Sync Official WP Dossier
          </button>
          <button type="button" class="btn btn-secondary" onclick="app.toggleEditDossier()">
            ✎ Customize Biometrics
          </button>
        </div>
      </div>

      <div class="performer-portrait-stage">
        <div class="performer-portrait-frame">
          <img id="performerMainPortraitImg" src="${primaryCover}" alt="${pet.name} Editorial Portrait" referrerpolicy="no-referrer">
        </div>
        <div class="performer-portrait-thumbs" aria-label="Portrait Plate Switcher">
          ${previewThumbUrls.map((url, idx) => `
            <button type="button" class="portrait-thumb-btn ${idx === 0 ? 'active' : ''}" onclick="app.switchPerformerPortrait('${url}', this)" title="Preview Plate ${idx + 1}">
              <img src="${url}" alt="${pet.name} Plate ${idx + 1}" loading="lazy">
            </button>
          `).join('')}
        </div>
      </div>
    </div>

    <!-- Full-Width 5-Column Editorial KPI Strip Below Hero Split -->
    <div class="performer-kpi-strip">
      <div class="performer-kpi-cell">
        <span class="kpi-cell-label">Crown Honor</span>
        <span class="kpi-cell-value">${pet.poty_year ? `${pet.poty_year} Pet of the Year` : 'Pet of the Month'}</span>
        <span class="kpi-cell-sub">${pet.title_award || 'Official Laureate'}</span>
      </div>
      <div class="performer-kpi-cell">
        <span class="kpi-cell-label">Centerfold Debut</span>
        <span class="kpi-cell-value">${pet.potm_issue || 'Collector Edition'}</span>
        <span class="kpi-cell-sub">Active ${pet.active_years || 'Archive'}</span>
      </div>
      <div class="performer-kpi-cell">
        <span class="kpi-cell-label">Figure Proportions</span>
        <span class="kpi-cell-value">${pet.measurements || '34D-24-35'}</span>
        <span class="kpi-cell-sub">Golden WHR ${mData.whr}</span>
      </div>
      <div class="performer-kpi-cell">
        <span class="kpi-cell-label">Stature &amp; Physique</span>
        <span class="kpi-cell-value">${mData.heightImp} · ${mData.weightImp}</span>
        <span class="kpi-cell-sub">${mData.heightMet} · ${mData.weightMet}</span>
      </div>
      <div class="performer-kpi-cell">
        <span class="kpi-cell-label">Archive Holdings</span>
        <span class="kpi-cell-value">${photosets.length} Pictorials · ${totalPlatesCount} Plates</span>
        <span class="kpi-cell-sub">★ ${pet.rating || 9.8} / 10 Studio Rating</span>
      </div>
    </div>

    <!-- Similar Pets Carousel Section (Biometric Stats & Same Era) -->
    <section class="similar-pets-section" aria-label="Similar Pets Carousel">
      <div class="similar-pets-header">
        <div>
          <h2 class="dossier-card-title" style="font-size: 1.4rem;">Similar Pets</h2>
          <p class="similar-pets-subtitle">
            Performers with comparable figure proportions (${pet.measurements || '34D-24-35'} · ${mData.whr} WHR) or from the ${pet.potm_issue || pet.active_years || 'same'} editorial era
          </p>
        </div>
        <div class="similar-carousel-controls">
          <div class="segmented-control" role="tablist" aria-label="Similarity Mode">
            <button type="button" class="seg-btn ${state.similarPetsFilter === 'all' ? 'active' : ''}" onclick="app.setSimilarPetsFilter('all')">
              All Matches (${allSimilarPets.length})
            </button>
            <button type="button" class="seg-btn ${state.similarPetsFilter === 'biometric' ? 'active' : ''}" onclick="app.setSimilarPetsFilter('biometric')">
              Biometric Stats
            </button>
            <button type="button" class="seg-btn ${state.similarPetsFilter === 'era' ? 'active' : ''}" onclick="app.setSimilarPetsFilter('era')">
              Same Era
            </button>
          </div>
          <div class="carousel-nav-group">
            <button type="button" class="carousel-arrow-btn" onclick="app.scrollSimilarPets(-1)" title="Scroll Left" aria-label="Previous Similar Pets">‹</button>
            <button type="button" class="carousel-arrow-btn" onclick="app.scrollSimilarPets(1)" title="Scroll Right" aria-label="Next Similar Pets">›</button>
          </div>
        </div>
      </div>

      <div id="similarPetsTrack" class="similar-carousel-track">
        ${visibleSimilarPets.map(sim => {
          const scoreVal = state.similarPetsFilter === 'biometric'
            ? `${sim.biometricScore}% Biometric`
            : state.similarPetsFilter === 'era'
              ? `${sim.eraScore}% Era`
              : `${sim.affinityScore}% Match`;
          return `
            <div class="similar-pet-card" onclick="window.location.hash='#/pets/${sim.slug}'">
              <div class="similar-pet-poster">
                <img src="${sim.primary_cover}" alt="${sim.name}" loading="lazy" referrerpolicy="no-referrer">
                <span class="similar-affinity-score">${scoreVal}</span>
                <div class="similar-pet-era-tag">👑 ${sim.title_award || 'Penthouse Pet'}</div>
              </div>
              <div class="similar-pet-body">
                <div class="similar-pet-name">${sim.name}</div>
                <div class="similar-pet-biometrics">
                  ${sim.measurements || '34C-24-34'} · ${String(sim.height || "5'6\"").split(' ')[0]} · ${sim.potm_issue || sim.active_years || sim.eraYear}
                </div>
                <div class="similar-pet-reason">
                  <span>${sim.matchSummary}</span>
                  <span style="color: var(--text-muted);">★ ${sim.rating || 9.7}</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>

    <!-- 2-Column Golden Silhouette Visualizer & Biometric Dossier -->
    <div class="performer-dossier-grid">
      <!-- Left Column: Penthouse Pet Golden Silhouette Visualizer -->
      <div class="silhouette-visualizer-card">
        <div class="dossier-card-header">
          <div>
            <h2 class="dossier-card-title">Golden Silhouette Visualizer</h2>
          </div>
          <div style="display: flex; gap: 0.45rem;">
            <div class="segmented-control" aria-label="Measurement Units">
              <button type="button" class="seg-btn ${state.silhouetteUnit === 'imperial' ? 'active' : ''}" onclick="app.setSilhouetteUnit('imperial')">IN / LBS</button>
              <button type="button" class="seg-btn ${state.silhouetteUnit === 'metric' ? 'active' : ''}" onclick="app.setSilhouetteUnit('metric')">CM / KG</button>
            </div>
            <button type="button" class="seg-btn ${state.silhouetteOverlay ? 'active' : ''}" style="border: 1px solid var(--border-color);" onclick="app.toggleSilhouetteOverlay()">
              Overlay
            </button>
          </div>
        </div>

        <div class="silhouette-stage" id="silhouetteStageContainer">
          ${renderGoldenSilhouetteSvg(pet, mData)}
        </div>

        <div class="silhouette-footer-metrics">
          <span>Bust ${mData.bustLabelImp} · Waist ${mData.waistLabelImp} · Hips ${mData.hipsLabelImp}</span>
          <span>Waist-to-Hip Ratio: <strong style="color: var(--accent-gold-bright);">${mData.whr}</strong></span>
        </div>
      </div>

      <!-- Right Column: Complete Biometric Specification & Career Chronology -->
      <div class="dossier-specs-card">
        <div class="dossier-card-header">
          <h2 class="dossier-card-title">Performer Biometric Dossier &amp; Career Chronology</h2>
          <span style="font-size: 0.8rem; color: var(--accent-gold);">
            ${pet.face_enrolled ? '512-d ArcFace Vector Enrolled' : 'Standard Catalog Index'}
          </span>
        </div>

        <div class="biometric-spec-table">
          <div class="spec-row">
            <span class="spec-label">Full Performer Name</span>
            <span class="spec-val">${pet.name}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Crown &amp; Title Laurels</span>
            <span class="spec-val gold">${pet.title_award || 'Penthouse Pet'}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Birthplace / Nationality</span>
            <span class="spec-val">${pet.birthplace || pet.country || 'International'}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Date of Birth</span>
            <span class="spec-val">${formatReleaseDate(pet.birth_date || '1988-05-14')}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Bust / Waist / Hips</span>
            <span class="spec-val gold">${pet.measurements || '34D-24-35'} (${mData.bustLabelMet.split(' ')[0]}-${mData.waistLabelMet.split(' ')[0]}-${mData.hipsLabelMet})</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Stature &amp; Weight</span>
            <span class="spec-val">${pet.height || '5\'7" (170 cm)'} · ${pet.weight || '118 lbs (54 kg)'}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Eye &amp; Hair Palette</span>
            <span class="spec-val">${pet.eye_color || 'Hazel'} Eyes · ${pet.hair_color || 'Blonde'} Hair</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Centerfold Debut Issue</span>
            <span class="spec-val">${pet.potm_issue || 'Collector Edition'}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Active Editorial Era</span>
            <span class="spec-val">${pet.active_years || '2009 – Present'}</span>
          </div>
          <div class="spec-row">
            <span class="spec-label">Biometric Face Index</span>
            <span class="spec-val">${pet.face_enrolled ? 'ArcFace-R100 (512-d Verified)' : 'Pending Enrollment'}</span>
          </div>
        </div>

        <h3 style="font-family: var(--font-serif); font-size: 1.1rem; color: #fff; margin-bottom: 0.85rem;">
          Official Cover Appearances &amp; Career Milestones
        </h3>
        <div class="milestones-list">
          ${milestones.map((m, idx) => `
            <div class="milestone-item">
              <span class="milestone-num">${String(idx + 1).padStart(2, '0')}.</span>
              <span class="milestone-text">${m}</span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>

    <!-- Performer Pictorials & High-Res Plates Explorer -->
    <div class="pets-directory-toolbar">
      <div style="display: flex; align-items: center; gap: 1rem;">
        <h2 class="section-title" style="font-size: 1.55rem;">${pet.name} — Archive Portfolio</h2>
        <div class="segmented-control" role="tablist">
          <button type="button" class="seg-btn ${state.performerArchiveTab === 'sets' ? 'active' : ''}" onclick="app.setPerformerArchiveTab('sets')">
            Pictorial Editions (${filteredSets.length})
          </button>
          <button type="button" class="seg-btn ${state.performerArchiveTab === 'plates' ? 'active' : ''}" onclick="app.setPerformerArchiveTab('plates')">
            All High-Res Plates (${allPlates.length})
          </button>
        </div>
      </div>

      ${state.performerArchiveTab === 'sets' ? `
        <div style="display: flex; align-items: center; gap: 0.75rem;">
          <div class="segmented-control">
            <button type="button" class="seg-btn ${state.performerSetFilter === 'all' ? 'active' : ''}" onclick="app.setPerformerSetFilter('all')">All Editions</button>
            <button type="button" class="seg-btn ${state.performerSetFilter === 'centerfold' ? 'active' : ''}" onclick="app.setPerformerSetFilter('centerfold')">Centerfolds</button>
            <button type="button" class="seg-btn ${state.performerSetFilter === 'local' ? 'active' : ''}" onclick="app.setPerformerSetFilter('local')">On Disk</button>
          </div>
          <select class="form-control" style="width: auto; padding: 0.35rem 0.75rem; font-size: 0.8rem;" onchange="app.setPerformerSetSort(this.value)">
            <option value="date_desc" ${state.performerSetSort === 'date_desc' ? 'selected' : ''}>Newest First</option>
            <option value="date_asc" ${state.performerSetSort === 'date_asc' ? 'selected' : ''}>Oldest First</option>
            <option value="shoot_date" ${state.performerSetSort === 'shoot_date' ? 'selected' : ''}>Shoot Date (Newest)</option>
            <option value="shoot_date_asc" ${state.performerSetSort === 'shoot_date_asc' ? 'selected' : ''}>Shoot Date (Oldest)</option>
            <option value="rating_desc" ${state.performerSetSort === 'rating_desc' ? 'selected' : ''}>Highest Rated</option>
          </select>
        </div>
      ` : ''}
    </div>

    ${state.performerArchiveTab === 'sets' ? `
      <div class="cards-grid">
        ${filteredSets.map(s => renderPhotosetCard(s)).join('')}
      </div>
    ` : `
      <div class="cards-grid">
        ${allPlates.length > 0 ? allPlates.map((p, idx) => `
          <div class="photoset-card" onclick="app.openReader('${p.set_slug}', ${p.order_index || 0})">
            <div class="card-poster-wrapper">
              <img class="card-poster" src="/media/photo/${p.id}" loading="lazy" alt="${pet.name} Plate ${idx + 1}">
            </div>
            <div class="card-content" style="padding: 0.85rem 1rem;">
              <div style="font-size: 0.75rem; color: var(--accent-gold); font-weight: 700;">Plate #${String((p.order_index || 0) + 1).padStart(2, '0')}</div>
              <div style="font-size: 0.82rem; color: var(--text-main); margin-top: 0.15rem;">${p.set_title || 'Pictorial'}</div>
            </div>
          </div>
        `).join('') : '<p style="color: var(--text-muted);">Mount local storage folder to browse individual high-resolution plates.</p>'}
      </div>
    `}
  `;
}

async function renderCalendar() {
  const years = await API.getCalendar();
  viewContainer.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">Annual Pictorial Calendar</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Browse Penthouse Pet centerfolds chronologically by publication year.</p>
      </div>
    </div>
    <div class="cards-grid">
      ${years.map(y => `
        <a href="#/sets?year=${y.year}" class="photoset-card" style="padding: 2rem; text-align: center;">
          <h3 style="font-family: var(--font-serif); font-size: 2.2rem; margin-bottom: 0.5rem; color: var(--accent-gold);">${y.year}</h3>
          <span style="font-weight: 700; font-size: 0.9rem;">${y.set_count} Pictorial Editions</span>
          <div style="font-size: 0.8rem; color: var(--text-dim); margin-top: 0.5rem;">${y.total_photos} Centerfold Plates</div>
        </a>
      `).join('')}
    </div>
  `;
}

async function renderFavorites() {
  if (state.favorites.length === 0) {
    viewContainer.innerHTML = `
      <div style="text-align: center; padding: 5rem 2rem;">
        <h2 style="font-family: var(--font-serif); margin-bottom: 0.5rem;">No Favorites Saved Yet</h2>
        <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Bookmark your favorite Penthouse pictorials to view them anytime.</p>
        <a href="#/sets" class="btn btn-primary">Browse Pictorials</a>
      </div>
    `;
    return;
  }

  const all = await API.getPhotosets({ limit: 200 });
  const favs = all.photosets.filter(s => state.favorites.includes(s.id));

  viewContainer.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">My Favorite Pictorials (${favs.length})</h2>
    </div>
    <div class="cards-grid">${favs.map(s => renderPhotosetCard(s)).join('')}</div>
  `;
}

// Card Component
function renderPhotosetCard(s) {
  const isMissing = Boolean(s.is_missing);
  const clickAction = isMissing
    ? `window.location.hash='#/sets/${s.slug}'`
    : `app.openReader('${s.slug}')`;

  return `
    <div class="photoset-card ${isMissing ? 'is-missing' : ''}" data-slug="${s.slug}" onclick="${clickAction}">
      <div class="card-poster-wrapper">
        <img class="card-poster" src="${s.cover_image || ''}" alt="${s.title}" loading="lazy">
        ${isMissing ? `<div class="badge-missing">GAP ANALYSIS • MISSING</div>` : ''}
        <div class="badge-gold">${s.photo_count} Plates</div>
      </div>
      <div class="card-content">
        <div class="card-pet-name">${s.pet_name}</div>
        <h3 class="card-title">${s.title}</h3>
        <div class="card-footer">
          <span>★ ${s.rating || 9.6}</span>
          <span>${formatReleaseDate(s.release_date)}</span>
        </div>
      </div>
    </div>
  `;
}

// Double-Page Centerfold Reader
async function openReader(slug, startIdx = 0) {
  const set = await API.getPhotosetBySlug(slug);
  if (!set || set.is_missing || !set.photos || set.photos.length === 0) {
    showToast(set?.is_missing ? 'Missing Catalog Edition — mount local folder to view plates.' : 'Pictorial plates not ready.');
    return;
  }

  state.currentSet = set;
  state.currentPageIndex = startIdx;
  magTitle.textContent = `${set.title} — ${set.pet_name}`;

  updateSpreadView();
  magazineModal.classList.remove('hidden');
}

function updateSpreadView() {
  const photos = state.currentSet?.photos || [];
  const idx = state.currentPageIndex;

  if (state.isDoublePage) {
    const leftPhoto = photos[idx];
    const rightPhoto = photos[idx + 1] || null;

    if (leftPhoto) {
      magPageLeft.src = `/media/photo/${leftPhoto.id}`;
      magPageLeft.classList.remove('hidden');
    } else {
      magPageLeft.classList.add('hidden');
    }

    if (rightPhoto) {
      magPageRight.src = `/media/photo/${rightPhoto.id}`;
      magPageRight.classList.remove('hidden');
    } else {
      magPageRight.classList.add('hidden');
    }

    magPageIndicator.textContent = `Pages ${idx + 1}${rightPhoto ? '-' + (idx + 2) : ''} of ${photos.length}`;
  } else {
    const current = photos[idx];
    if (current) {
      magPageLeft.src = `/media/photo/${current.id}`;
      magPageLeft.classList.remove('hidden');
      magPageRight.classList.add('hidden');
    }
    magPageIndicator.textContent = `Page ${idx + 1} of ${photos.length}`;
  }
}

function nextPages() {
  const photos = state.currentSet?.photos || [];
  const step = state.isDoublePage ? 2 : 1;
  if (state.currentPageIndex + step < photos.length) {
    state.currentPageIndex += step;
    updateSpreadView();
  }
}

function prevPages() {
  const step = state.isDoublePage ? 2 : 1;
  if (state.currentPageIndex - step >= 0) {
    state.currentPageIndex -= step;
    updateSpreadView();
  }
}

function closeReader() {
  magazineModal.classList.add('hidden');
  state.currentSet = null;
}

function toggleFavorite(id) {
  const idx = state.favorites.indexOf(id);
  if (idx > -1) {
    state.favorites.splice(idx, 1);
    showToast('Removed from favorites');
  } else {
    state.favorites.push(id);
    showToast('Added to favorites 👑');
  }
  localStorage.setItem('ph_favs', JSON.stringify(state.favorites));
  if (state.route === 'sets' && state.currentSlug) renderSetDetail(state.currentSlug);
}

// ============================================================================
// Standardized 4-Tab Settings Modal Logic
// ============================================================================

function renderStoragePathsList() {
  const paths = state.config.mediaPaths || [];
  if (paths.length === 0) {
    storagePathsList.innerHTML = '<div style="padding: 0.75rem; color: var(--text-dim);">No storage directories configured.</div>';
    return;
  }

  storagePathsList.innerHTML = paths.map((p, idx) => `
    <div class="path-item">
      <div class="path-info">
        <span class="path-title">${p.name}</span>
        <span class="path-raw">${p.path}</span>
      </div>
      <div class="path-badges">
        <span class="status-pill ${p.exists ? 'exists' : 'missing'}" title="${p.resolvedPath || p.path}">
          ${p.exists ? '● EXISTS' : '○ OFFLINE / UNMOUNTED'}
        </span>
        <button type="button" class="path-toggle-btn" onclick="app.toggleMediaPath(${idx})">
          ${p.enabled ? 'ENABLED' : 'DISABLED'}
        </button>
        <button type="button" class="path-remove-btn" onclick="app.removeMediaPath(${idx})" title="Remove path">&times;</button>
      </div>
    </div>
  `).join('');
}

async function toggleMediaPath(idx) {
  const paths = state.config.mediaPaths || [];
  if (!paths[idx]) return;
  paths[idx].enabled = !paths[idx].enabled;
  const saved = await API.saveConfig({ mediaPaths: paths });
  if (saved?.config) state.config = saved.config;
  renderStoragePathsList();
}

async function removeMediaPath(idx) {
  const paths = state.config.mediaPaths || [];
  if (!paths[idx]) return;
  paths.splice(idx, 1);
  const saved = await API.saveConfig({ mediaPaths: paths });
  if (saved?.config) state.config = saved.config;
  renderStoragePathsList();
  showToast('Storage directory removed.');
}

async function refreshScanStatusUI() {
  try {
    const status = await API.getScanStatus();
    const badge = document.getElementById('scanStateBadge');
    const lastRunText = document.getElementById('scanLastRunText');
    const activeVal = document.getElementById('queueActiveVal');
    const pendingVal = document.getElementById('queuePendingVal');
    const processedVal = document.getElementById('queueProcessedVal');
    const lastAddedVal = document.getElementById('scanLastAddedVal');
    const progressBar = document.getElementById('scanProgressBar');

    if (badge) {
      badge.textContent = status.isScanning ? `SCANNING (${(status.mode || 'incremental').toUpperCase()})` : 'IDLE';
    }
    if (lastRunText && status.lastScan) {
      lastRunText.textContent = `Last run: ${status.lastScan.durationMs}ms (${status.lastScan.mode || 'incremental'})`;
    }
    const q = status.queue || {};
    if (activeVal) activeVal.textContent = `${q.active || 0} / ${q.maxWorkers || 4}`;
    if (pendingVal) pendingVal.textContent = String(q.pending || 0);
    if (processedVal) processedVal.textContent = String(q.processed || 0);
    if (lastAddedVal) lastAddedVal.textContent = `${status.lastScan?.totalAdded ?? 0} sets`;

    if (progressBar) {
      const total = (q.processed || 0) + (q.pending || 0);
      const pct = total > 0 ? Math.round(((q.processed || 0) / total) * 100) : 100;
      progressBar.style.width = `${pct}%`;
    }
  } catch (_) {}
}

function populateSettingsFormFromConfig() {
  const cfg = state.config;
  renderStoragePathsList();

  // Tab 2: Official Metadata & Dates
  document.getElementById('settingAutoSyncOfficial').checked = cfg.metadata?.autoSyncOfficial !== false;
  document.getElementById('settingPoty').checked = cfg.metadata?.autoAssignPoty !== false;
  document.getElementById('settingPreferCovers').checked = cfg.metadata?.preferOfficialCovers !== false;
  document.getElementById('settingExifFallback').checked = cfg.metadata?.exifFallback !== false;
  document.getElementById('settingStashEndpoint').value = cfg.metadata?.stashdbEndpoint || 'https://stashdb.org/graphql';
  document.getElementById('settingStashApiKey').value = cfg.metadata?.stashdbApiKey || '';

  // Tab 3: Display Preferences
  document.getElementById('settingTheme').value = cfg.display?.theme || 'theme-penthouse-gold';
  document.getElementById('settingDateFormat').value = cfg.display?.dateFormat || 'YYYY-MM-DD';
  document.getElementById('settingReaderView').value = cfg.display?.readerView || 'double';
  document.getElementById('settingShowMissingSets').checked = Boolean(cfg.display?.showMissingSets);
  document.getElementById('settingHeroBannerMode').value = cfg.display?.heroBannerMode || 'showcase';
  document.getElementById('settingBackdropFitMode').value = cfg.display?.backdropFitMode || 'mosaic';
  const focalY = cfg.display?.backdropFocalY ?? 22;
  document.getElementById('settingBackdropFocalY').value = focalY;
  document.getElementById('focalYValueLabel').textContent = `${focalY}%`;

  // Tab 4: AI & Performance Preferences
  document.getElementById('settingAiProvider').value = cfg.ai?.executionProvider || 'Auto';
  const wd14 = cfg.ai?.wd14Confidence ?? 0.35;
  document.getElementById('settingWd14Confidence').value = wd14;
  document.getElementById('wd14ConfidenceLabel').textContent = Number(wd14).toFixed(2);
  document.getElementById('settingOllamaModel').value = cfg.ai?.ollamaModel || 'llama3.2-vision:11b';
  document.getElementById('settingOllamaEndpoint').value = cfg.ai?.ollamaEndpoint || 'http://localhost:11434';
  document.getElementById('settingAiFace').checked = cfg.ai?.enableFaceIndex !== false;
}

function collectSettingsFromForm() {
  return {
    mediaPaths: state.config.mediaPaths || [],
    metadata: {
      autoSyncOfficial: document.getElementById('settingAutoSyncOfficial').checked,
      autoAssignPoty: document.getElementById('settingPoty').checked,
      preferOfficialCovers: document.getElementById('settingPreferCovers').checked,
      exifFallback: document.getElementById('settingExifFallback').checked,
      stashdbEndpoint: document.getElementById('settingStashEndpoint').value.trim() || 'https://stashdb.org/graphql',
      stashdbApiKey: document.getElementById('settingStashApiKey').value.trim()
    },
    display: {
      theme: document.getElementById('settingTheme').value,
      dateFormat: document.getElementById('settingDateFormat').value,
      readerView: document.getElementById('settingReaderView').value,
      showMissingSets: document.getElementById('settingShowMissingSets').checked,
      heroBannerMode: document.getElementById('settingHeroBannerMode').value,
      backdropFitMode: document.getElementById('settingBackdropFitMode').value,
      backdropFocalY: parseInt(document.getElementById('settingBackdropFocalY').value, 10) || 22
    },
    ai: {
      executionProvider: document.getElementById('settingAiProvider').value,
      wd14Confidence: parseFloat(document.getElementById('settingWd14Confidence').value) || 0.35,
      ollamaModel: document.getElementById('settingOllamaModel').value,
      ollamaEndpoint: document.getElementById('settingOllamaEndpoint').value.trim() || 'http://localhost:11434',
      enableFaceIndex: document.getElementById('settingAiFace').checked
    }
  };
}

async function openSettings(tabId = null) {
  try {
    const cfg = await API.getConfig();
    state.config = cfg;
    populateSettingsFormFromConfig();
    await refreshScanStatusUI();
  } catch (_) {}

  if (tabId) {
    document.querySelectorAll('.settings-tabs .tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-panel').forEach(p => {
      p.classList.toggle('active', p.id === tabId);
    });
  }

  settingsModal.classList.remove('hidden');
  clearInterval(state.scanPollTimer);
  state.scanPollTimer = setInterval(refreshScanStatusUI, 1500);
}

function closeSettings() {
  settingsModal.classList.add('hidden');
  clearInterval(state.scanPollTimer);
  state.recreateArmed = false;
  if (recreateDbBtn) recreateDbBtn.textContent = 'Recreate Clean Database';
}

window.app = {
  openReader,
  toggleFavorite,
  toggleMediaPath,
  removeMediaPath,
  openSettingsToTab: (tabId) => openSettings(tabId),

  setPetsAwardFilter(filterVal) {
    state.petsAwardFilter = filterVal;
    renderPetsList();
  },

  setPetsSort(sortVal) {
    state.petsSort = sortVal;
    renderPetsList();
  },

  switchPerformerPortrait(imgUrl, btnEl) {
    const mainImg = document.getElementById('performerMainPortraitImg');
    if (mainImg) mainImg.src = imgUrl;
    document.querySelectorAll('.portrait-thumb-btn').forEach(b => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
  },

  setSilhouetteUnit(unit) {
    state.silhouetteUnit = unit;
    if (state.currentSlug) renderPetDetail(state.currentSlug);
  },

  toggleSilhouetteOverlay() {
    state.silhouetteOverlay = !state.silhouetteOverlay;
    if (state.currentSlug) renderPetDetail(state.currentSlug);
  },

  setPerformerArchiveTab(tab) {
    state.performerArchiveTab = tab;
    if (state.currentSlug) renderPetDetail(state.currentSlug);
  },

  setPerformerSetFilter(filter) {
    state.performerSetFilter = filter;
    if (state.currentSlug) renderPetDetail(state.currentSlug);
  },

  setPerformerSetSort(sort) {
    state.performerSetSort = sort;
    if (state.currentSlug) renderPetDetail(state.currentSlug);
  },

  toggleEditDossier() {
    state.editingDossier = !state.editingDossier;
    const panel = document.getElementById('editDossierPanel');
    if (panel) panel.classList.toggle('hidden', !state.editingDossier);
  },

  async savePerformerDossier(slug) {
    const payload = {
      title_award: document.getElementById('editPetAward')?.value.trim(),
      measurements: document.getElementById('editPetMeasurements')?.value.trim(),
      height: document.getElementById('editPetHeight')?.value.trim(),
      weight: document.getElementById('editPetWeight')?.value.trim(),
      eye_color: document.getElementById('editPetEyes')?.value.trim(),
      hair_color: document.getElementById('editPetHair')?.value.trim(),
      birthplace: document.getElementById('editPetBirthplace')?.value.trim(),
      potm_issue: document.getElementById('editPetPotm')?.value.trim(),
      rating: parseFloat(document.getElementById('editPetRating')?.value) || 9.8,
      signature_quote: document.getElementById('editPetQuote')?.value.trim(),
      bio: document.getElementById('editPetBio')?.value.trim()
    };
    const res = await API.updatePet(slug, payload);
    if (res?.success) {
      state.editingDossier = false;
      showToast(`Saved performer dossier for ${res.pet.name}.`);
      await renderPetDetail(slug);
    }
  },

  async syncPerformerFromWP(slug) {
    showToast('Synchronizing Performer Dossier with Official Penthouse WP API...');
    await API.syncPenthouseWP({ preferOfficialCovers: true, autoAssignPoty: true });
    await renderPetDetail(slug);
    showToast('Performer dossier synchronized.');
  },

  setSimilarPetsFilter(mode) {
    state.similarPetsFilter = mode;
    if (state.currentSlug) renderPetDetail(state.currentSlug);
  },

  scrollSimilarPets(direction) {
    const track = document.getElementById('similarPetsTrack');
    if (track) {
      const scrollAmount = 576 * direction;
      track.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  }
};

window.addEventListener('hashchange', renderRoute);
window.addEventListener('DOMContentLoaded', async () => {
  try {
    state.config = await API.getConfig();
    applyDisplaySettingsToDOM();
  } catch (_) {}

  await renderRoute();

  globalSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim();
    if (state.route === 'sets' || state.route === 'pets') renderRoute();
  });
  globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') window.location.hash = '#/sets';
  });

  // Reader Controls
  closeMagBtn.addEventListener('click', closeReader);
  magNextBtn.addEventListener('click', nextPages);
  magPrevBtn.addEventListener('click', prevPages);

  toggleDoublePageBtn.addEventListener('click', () => {
    state.isDoublePage = !state.isDoublePage;
    toggleDoublePageBtn.textContent = state.isDoublePage ? '📖 Double Page' : '📄 Single Page';
    updateSpreadView();
  });

  window.addEventListener('keydown', (e) => {
    if (!magazineModal.classList.contains('hidden')) {
      if (e.key === 'ArrowRight') nextPages();
      else if (e.key === 'ArrowLeft') prevPages();
      else if (e.key === 'Escape') closeReader();
    } else if (!settingsModal.classList.contains('hidden') && e.key === 'Escape') {
      closeSettings();
    }
  });

  // Open & Close Settings Modal
  openSettingsBtn.addEventListener('click', () => openSettings());
  closeSettingsBtn.addEventListener('click', closeSettings);
  cancelSettingsBtn.addEventListener('click', closeSettings);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettings();
  });

  // 4-Tab Switching
  document.querySelectorAll('.settings-tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.settings-tabs .tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });

  // Tab 1: Path Verification & Adding
  document.getElementById('refreshPathsStatusBtn').addEventListener('click', async () => {
    state.config = await API.getConfig();
    renderStoragePathsList();
    showToast('Verified live storage directory status.');
  });

  document.getElementById('verifyNewPathBtn').addEventListener('click', async () => {
    const raw = document.getElementById('newPathInput').value.trim();
    const statusEl = document.getElementById('newPathVerifyStatus');
    if (!raw) {
      statusEl.textContent = 'Enter a directory path to verify.';
      return;
    }
    const res = await API.verifyPath(raw);
    statusEl.textContent = res.exists
      ? `✓ Path exists on host (${res.resolvedPath})`
      : `⚠ Path not currently mounted on host (${res.resolvedPath})`;
  });

  document.getElementById('addNewPathBtn').addEventListener('click', async () => {
    const nameInput = document.getElementById('newPathName');
    const pathInput = document.getElementById('newPathInput');
    const statusEl = document.getElementById('newPathVerifyStatus');
    const rawPath = pathInput.value.trim();
    if (!rawPath) {
      statusEl.textContent = 'Please provide a directory path.';
      return;
    }
    const label = nameInput.value.trim() || `Media Vault (${rawPath})`;
    const nextPaths = [
      ...(state.config.mediaPaths || []),
      {
        id: `path-${Date.now()}`,
        name: label,
        path: rawPath,
        watch: true,
        enabled: true
      }
    ];
    const saved = await API.saveConfig({ mediaPaths: nextPaths });
    if (saved?.config) state.config = saved.config;
    nameInput.value = '';
    pathInput.value = '';
    statusEl.textContent = '';
    renderStoragePathsList();
    showToast(`Mounted storage path: ${label}`);
  });

  // Tab 1: Incremental & Deep Scanner Triggers
  triggerScanBtn.addEventListener('click', async () => {
    showToast('Running incremental media scan...');
    triggerScanBtn.disabled = true;
    const res = await API.triggerScan({ mode: 'incremental' });
    triggerScanBtn.disabled = false;
    await refreshScanStatusUI();
    showToast(`Incremental scan finished in ${res.durationMs || 0}ms (+${res.totalAdded || 0} sets).`);
    renderRoute();
  });

  triggerDeepScanBtn.addEventListener('click', async () => {
    showToast('Running deep archive re-index...');
    triggerDeepScanBtn.disabled = true;
    const res = await API.triggerScan({ mode: 'deep', force: true });
    triggerDeepScanBtn.disabled = false;
    await refreshScanStatusUI();
    showToast(`Deep re-index finished in ${res.durationMs || 0}ms (${res.totalAdded || 0} sets indexed).`);
    renderRoute();
  });

  // Tab 1: 1-Click Recreate Clean Database (Two-step inline confirmation without window.confirm)
  recreateDbBtn.addEventListener('click', async () => {
    if (!state.recreateArmed) {
      state.recreateArmed = true;
      recreateDbBtn.textContent = '⚠ Click Again to Confirm Clean Purge';
      return;
    }
    state.recreateArmed = false;
    recreateDbBtn.textContent = 'Recreating Database...';
    recreateDbBtn.disabled = true;
    const res = await API.recreateDatabase();
    recreateDbBtn.disabled = false;
    recreateDbBtn.textContent = 'Recreate Clean Database';
    await refreshScanStatusUI();
    showToast(`Clean database recreated (${res.totalAdded || 0} sets indexed).`);
    renderRoute();
  });

  // Tab 2: Official Penthouse WordPress REST API Provider & Metadata Sync
  const syncPenthouseApiBtn = document.getElementById('syncPenthouseApiBtn');
  const testPenthouseApiBtn = document.getElementById('testPenthouseApiBtn');
  const penthouseApiStatus = document.getElementById('penthouseApiStatus');

  if (syncPenthouseApiBtn) {
    syncPenthouseApiBtn.addEventListener('click', async () => {
      if (penthouseApiStatus) penthouseApiStatus.textContent = 'Synchronizing via Official Penthouse WP REST API (wp/v2/pets)...';
      syncPenthouseApiBtn.disabled = true;
      try {
        const currentForm = collectSettingsFromForm();
        const res = await API.syncPenthouseWP({
          preferOfficialCovers: currentForm.metadata.preferOfficialCovers,
          autoAssignPoty: currentForm.metadata.autoAssignPoty
        });
        if (penthouseApiStatus) {
          penthouseApiStatus.textContent = `✓ ${res.message || 'Synchronized'}`;
        }
        showToast('Official Penthouse WP REST API synchronized.');
        renderRoute();
      } catch (err) {
        if (penthouseApiStatus) penthouseApiStatus.textContent = `Sync failed: ${err.message}`;
      } finally {
        syncPenthouseApiBtn.disabled = false;
      }
    });
  }

  if (testPenthouseApiBtn) {
    testPenthouseApiBtn.addEventListener('click', async () => {
      if (penthouseApiStatus) penthouseApiStatus.textContent = 'Testing connection to https://penthouse.com/wp-json/wp/v2/pets...';
      testPenthouseApiBtn.disabled = true;
      try {
        const res = await API.testPenthouseWP();
        if (penthouseApiStatus) {
          penthouseApiStatus.textContent = `${res.status} (${res.latencyMs}ms) — ${res.message}`;
        }
      } catch (err) {
        if (penthouseApiStatus) penthouseApiStatus.textContent = `Connection error: ${err.message}`;
      } finally {
        testPenthouseApiBtn.disabled = false;
      }
    });
  }

  document.getElementById('syncMetadataNowBtn').addEventListener('click', async () => {
    const statusEl = document.getElementById('metadataSyncResult');
    statusEl.textContent = 'Syncing official Penthouse catalog & EXIF dates...';
    const currentForm = collectSettingsFromForm();
    const res = await API.syncMetadata(currentForm.metadata);
    statusEl.textContent = `✓ Synced ${res.updatedSets || 0} pictorials & ${res.updatedPets || 0} Pet profiles.`;
    showToast('Official metadata & authentic release dates synchronized.');
    renderRoute();
  });

  document.getElementById('testStashConnectionBtn').addEventListener('click', async () => {
    const statusEl = document.getElementById('stashTestStatus');
    const endpoint = document.getElementById('settingStashEndpoint').value.trim();
    const apiKey = document.getElementById('settingStashApiKey').value.trim();
    statusEl.textContent = 'Testing GraphQL endpoint...';
    const res = await API.testStashDB({ endpoint, apiKey });
    statusEl.textContent = `${res.status} — ${res.message}`;
  });

  // Tab 3: Live Sliders & Immediate Theme Preview
  document.getElementById('settingTheme').addEventListener('change', (e) => {
    document.body.className = e.target.value;
  });

  document.getElementById('settingBackdropFocalY').addEventListener('input', (e) => {
    document.getElementById('focalYValueLabel').textContent = `${e.target.value}%`;
  });

  // Tab 4: WD14 Slider, ONNX Benchmark & Batch Face Enrollment
  document.getElementById('settingWd14Confidence').addEventListener('input', (e) => {
    document.getElementById('wd14ConfidenceLabel').textContent = Number(e.target.value).toFixed(2);
  });

  document.getElementById('runBenchmarkBtn').addEventListener('click', async () => {
    const provider = document.getElementById('settingAiProvider').value;
    const wd14Confidence = parseFloat(document.getElementById('settingWd14Confidence').value) || 0.35;
    const panel = document.getElementById('benchmarkResultsPanel');
    const btn = document.getElementById('runBenchmarkBtn');
    btn.disabled = true;
    btn.textContent = 'Running ONNX Benchmark...';
    const res = await API.runBenchmark({ provider, wd14Confidence });
    btn.disabled = false;
    btn.textContent = '⚡ Run GPU vs CPU ONNX Benchmark';

    if (res?.metrics) {
      panel.classList.remove('hidden');
      panel.innerHTML = `
        <div class="bench-row">
          <span><strong>Host Processor:</strong> ${res.cpuModel} (${res.cores} threads)</span>
          <span class="gold-mono-badge">${res.metrics.accelerated.speedup} Speedup</span>
        </div>
        <div class="bench-row">
          <span>${res.metrics.cpu.provider}</span>
          <span>ArcFace: <strong>${res.metrics.cpu.arcfaceLatencyMs}ms</strong> • WD14: <strong>${res.metrics.cpu.wd14ImgPerSec} img/s</strong></span>
        </div>
        <div class="bench-row">
          <span style="color: var(--accent-gold-bright);">${res.metrics.accelerated.provider}</span>
          <span>ArcFace: <strong>${res.metrics.accelerated.arcfaceLatencyMs}ms</strong> • WD14: <strong>${res.metrics.accelerated.wd14ImgPerSec} img/s</strong></span>
        </div>
      `;
    }
  });

  document.getElementById('enrollFacesBtn').addEventListener('click', async () => {
    const provider = document.getElementById('settingAiProvider').value;
    const statusEl = document.getElementById('faceEnrollStatus');
    const btn = document.getElementById('enrollFacesBtn');
    btn.disabled = true;
    statusEl.textContent = 'Enrolling 512-d ArcFace embeddings...';
    const res = await API.enrollFaces({ provider });
    btn.disabled = false;
    statusEl.textContent = `✓ Enrolled ${res.enrolledPets} Pets across ${res.scannedPlates} plates (${res.vectorDimension}-d ${res.model}).`;
    showToast(`Enrolled ${res.enrolledPets} Penthouse Pets into 512-d ArcFace index.`);
    if (state.route === 'pets') renderRoute();
  });

  // Save All Settings (POST /api/config)
  saveSettingsBtn.addEventListener('click', async () => {
    const payload = collectSettingsFromForm();
    const res = await API.saveConfig(payload);
    if (res?.config) {
      state.config = res.config;
      applyDisplaySettingsToDOM();
      await renderRoute();
      showToast('Atelier settings saved to config.json.');
      closeSettings();
    }
  });
});
