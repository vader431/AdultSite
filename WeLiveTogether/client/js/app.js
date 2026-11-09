/**
 * WeLiveTogether Application & Loft Router
 */

const state = {
  route: 'home',
  currentSlug: null,
  searchQuery: '',
  roommateSearch: '',
  roommateLetter: '',
  sceneSort: 'date_desc',
  roomFilter: '',
  eraFilter: '',
  scrubberMode: 'both', // 'both' | 'videos' | 'photos' | 'disabled'
  scrubberPoints: 5,
  scrubberShowTrack: true,
  scrubberAutoReset: true,
  favorites: JSON.parse(localStorage.getItem('wlt_favs') || '[]'),
  availabilityScope: localStorage.getItem('wlt_availability_scope') || 'all',
  showMissingGaps: localStorage.getItem('wlt_missing_toggle') !== 'false'
};

// DOM References
const viewContainer = document.getElementById('viewContainer');
const globalSearch = document.getElementById('globalSearch');
const cinemaModal = document.getElementById('cinemaModal');
const cinemaVideo = document.getElementById('cinemaVideo');
const cinemaTitle = document.getElementById('cinemaTitle');
const cinemaRoommates = document.getElementById('cinemaRoommates');
const cinemaResBadge = document.getElementById('cinemaResBadge');
const cinemaRoomBadge = document.getElementById('cinemaRoomBadge');
const cinemaFavBtn = document.getElementById('cinemaFavBtn');
const closeCinemaBtn = document.getElementById('closeCinemaBtn');

const settingsModal = document.getElementById('settingsModal');
const openSettingsBtn = document.getElementById('openSettingsBtn');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const triggerScanBtn = document.getElementById('triggerScanBtn');
const recreateDbBtn = document.getElementById('recreateDbBtn');
const storagePathsList = document.getElementById('storagePathsList');
const toastEl = document.getElementById('toast');

const missingSceneModal = document.getElementById('missingSceneModal');
const closeMissingSceneBtn = document.getElementById('closeMissingSceneBtn');
const missingModalPoster = document.getElementById('missingModalPoster');
const missingModalRes = document.getElementById('missingModalRes');
const missingModalRoom = document.getElementById('missingModalRoom');
const missingModalEra = document.getElementById('missingModalEra');
const missingModalTitle = document.getElementById('missingModalTitle');
const missingModalDate = document.getElementById('missingModalDate');
const missingModalDuration = document.getElementById('missingModalDuration');
const missingModalSynopsis = document.getElementById('missingModalSynopsis');
const missingModalRoommates = document.getElementById('missingModalRoommates');
const missingModalCopyBtn = document.getElementById('missingModalCopyBtn');
const missingModalOfficialLink = document.getElementById('missingModalOfficialLink');
let cachedUnifiedScenes = [];
let activeMissingScene = null;


function showToast(msg, duration = 3000) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  setTimeout(() => toastEl.classList.add('hidden'), duration);
}

// Router
function parseRoute() {
  const fullHash = window.location.hash.slice(1) || '/';
  const [pathPart, queryString] = fullHash.split('?');
  const searchParams = new URLSearchParams(queryString || '');
  const parts = pathPart.split('/').filter(Boolean);

  const routeObj = { route: 'home', param: null, queryParams: searchParams };

  if (parts.length === 0) return { ...routeObj, route: 'home' };
  if (parts[0] === 'scenes') return { ...routeObj, route: 'scenes', param: parts[1] || null };
  if (parts[0] === 'photos') return { ...routeObj, route: 'photos' };
  if (parts[0] === 'loft') return { ...routeObj, route: 'loft', param: parts[1] || null };
  if (parts[0] === 'pairings') return { ...routeObj, route: 'pairings' };
  if (parts[0] === 'eras') return { ...routeObj, route: 'eras', param: parts[1] || null };
  if (parts[0] === 'roommates') return { ...routeObj, route: 'roommates', param: parts[1] || null };
  if (parts[0] === 'favorites') return { ...routeObj, route: 'favorites' };
  return routeObj;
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
  const { route, param, queryParams } = parseRoute();
  state.route = route;
  state.currentSlug = param;

  if (queryParams) {
    if (queryParams.has('room')) state.roomFilter = queryParams.get('room') || '';
    if (queryParams.has('era')) state.eraFilter = queryParams.get('era') || '';
    if (queryParams.has('letter')) {
      state.roommateLetter = (queryParams.get('letter') || '').toUpperCase();
    } else if (route === 'roommates') {
      state.roommateLetter = '';
    }
    if (queryParams.has('search')) {
      const q = queryParams.get('search') || '';
      if (route === 'roommates') {
        state.roommateSearch = q;
      } else {
        state.searchQuery = q;
      }
      if (globalSearch) globalSearch.value = q;
    } else if (route === 'roommates') {
      state.roommateSearch = '';
      if (globalSearch) globalSearch.value = '';
    }
    if (queryParams.has('sort')) state.sceneSort = queryParams.get('sort') || state.sceneSort;
  }

  document.querySelectorAll('.vault-nav .nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.route === route);
  });

  if (route === 'home') await renderHome();
  else if (route === 'scenes') {
    if (param) await renderSceneDetail(param);
    else await renderScenesList();
  } else if (route === 'photos') await renderPhotosList();
  else if (route === 'loft') await renderLoft();
  else if (route === 'pairings') await renderPairings();
  else if (route === 'eras') await renderEras();
  else if (route === 'roommates') {
    if (param) await renderRoommateDetail(param);
    else await renderRoommatesList();
  } else if (route === 'favorites') await renderFavorites();
}

// Views
async function renderHome() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading Miami Penthouse Loft...</div>';
  const [scenesData, pairings, rooms] = await Promise.all([
    API.getScenes({ limit: 12 }),
    API.getPairings(),
    API.getRooms()
  ]);

  const featured = scenesData.scenes[0] || null;
  let heroHtml = '';
  if (featured) {
    heroHtml = `
      <div class="loft-hero" style="background-image: linear-gradient(180deg, rgba(19, 25, 36, 0.4) 0%, rgba(12, 16, 23, 0.95) 100%), url('${featured.cover_image || ''}')">
        <div class="hero-tagline">🌴 FEATURED LOFT ENCOUNTER • ${featured.room_location}</div>
        <h1 class="hero-title">${featured.title}</h1>
        <div class="hero-meta">
          <span>Released: ${featured.release_date}</span>
          <span>•</span>
          <span>${featured.era}</span>
          <span>•</span>
          <span>★ ${featured.rating} / 10</span>
        </div>
        <div class="hero-actions">
          <button class="btn btn-primary" onclick="app.playScene('${featured.slug}')">▶ Watch Encounter</button>
          <a href="#/scenes/${featured.slug}" class="btn btn-secondary">Encounter Details</a>
        </div>
      </div>
    `;
  }

  const scenesHtml = scenesData.scenes.map(s => renderSceneCard(s)).join('');
  const pairingsHtml = pairings.slice(0, 4).map(p => renderPairingCard(p)).join('');
  const roomsHtml = rooms.map(r => renderRoomCard(r)).join('');

  viewContainer.innerHTML = `
    ${heroHtml}

    <div class="section-header">
      <h2 class="section-title">Latest Loft Encounters</h2>
      <a href="#/scenes" class="section-link">View All Encounters &rarr;</a>
    </div>
    <div class="cards-grid">${scenesHtml}</div>

    <div class="section-header">
      <h2 class="section-title">Loft Floorplan Explorer</h2>
      <a href="#/loft" class="section-link">All Rooms &rarr;</a>
    </div>
    <div class="cards-grid">${roomsHtml}</div>

    <div class="section-header">
      <h2 class="section-title">Top Roommate Chemistry Pairings</h2>
      <a href="#/pairings" class="section-link">Full Matrix &rarr;</a>
    </div>
    <div class="cards-grid">${pairingsHtml}</div>
  `;

  initHoverScrubbers();
}

async function renderScenesList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading loft encounters...</div>';
  const effectiveScope = state.showMissingGaps ? state.availabilityScope : 'vault';

  const [data, rooms, gapStatus] = await Promise.all([
    API.getUnifiedScenes({
      search: state.searchQuery,
      sort: state.sceneSort || 'date_desc',
      room: state.roomFilter || '',
      era: state.eraFilter || '',
      availability: effectiveScope,
      limit: 100
    }).catch(() => ({ total: 0, scenes: [] })),
    API.getRooms().catch(() => []),
    API.getGapStatus().catch(() => ({ total: 0, vaultScenes: 0, missingScenes: 0, completionPct: 100 }))
  ]);

  cachedUnifiedScenes = data.scenes || [];

  const filterTags = [];
  if (state.roomFilter) filterTags.push(`Room: ${state.roomFilter}`);
  if (state.eraFilter) filterTags.push(`Era: ${state.eraFilter}`);
  if (state.searchQuery) filterTags.push(`Search: "${state.searchQuery}"`);

  const roomOptions = [
    `<option value="">All Rooms & Locations</option>`,
    ...rooms.map(r => {
      const isSelected = state.roomFilter && (
        state.roomFilter === r.name ||
        state.roomFilter === r.id ||
        state.roomFilter === r.slug ||
        r.name.toLowerCase().includes(state.roomFilter.toLowerCase())
      );
      return `<option value="${r.name}" ${isSelected ? 'selected' : ''}>${r.icon ? r.icon + ' ' : ''}${r.name} (${r.scene_count || 0})</option>`;
    })
  ].join('');

  const vaultCount = gapStatus.vaultScenes ?? gapStatus.vaultCount ?? 0;
  const missingCount = gapStatus.missingScenes ?? gapStatus.missingCount ?? 0;
  const totalCount = gapStatus.total ?? (vaultCount + missingCount);

  viewContainer.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">Loft Encounters (${data.total.toLocaleString()})</h2>
        ${filterTags.length > 0 ? `
          <div style="margin-top: 0.35rem; font-size: 0.85rem; color: var(--accent-cyan); font-weight: 600;">
            ${filterTags.join(' • ')}
            <a href="#/scenes" id="clearFiltersBtn" style="text-decoration: underline; margin-left: 0.5rem; color: var(--accent-coral); font-weight: 700; cursor: pointer;">Clear filters</a>
          </div>
        ` : ''}
      </div>

      <!-- Scope Switcher & Missing Gaps Toggle Bar -->
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin:0.5rem 0;">
        <div class="scope-tabs-group" role="group" aria-label="Archive Scope">
          <button class="scope-btn ${effectiveScope === 'vault' ? 'active' : ''}" onclick="app.setScope('vault')">
            <span>🏛️ Vault Encounters</span>
            <span class="scope-count" id="countScopeVault">${vaultCount}</span>
          </button>
          <button class="scope-btn ${effectiveScope === 'missing' ? 'active' : ''}" onclick="app.setScope('missing')">
            <span>🌫️ Missing Gaps</span>
            <span class="scope-count" id="countScopeMissing">${missingCount}</span>
          </button>
          <button class="scope-btn ${effectiveScope === 'all' ? 'active' : ''}" onclick="app.setScope('all')">
            <span>🌐 Unified Catalog</span>
            <span class="scope-count" id="countScopeAll">${totalCount}</span>
          </button>
        </div>

        <button class="missing-toggle-pill ${state.showMissingGaps ? 'active' : ''}" id="btnMissingToggle" onclick="app.toggleMissingPill()" title="Toggle display of official missing gap releases">
          <span class="missing-pill-dot"></span>
          <span>Missing Gaps: <strong id="txtMissingToggleState">${state.showMissingGaps ? 'ON' : 'OFF'}</strong></span>
          <span class="missing-pill-count" id="badgeMissingCount">${missingCount}</span>
        </button>
      </div>

      <div class="controls-toolbar">
        <span class="scrubber-badge-tag">
          Scrubber: <strong style="color: var(--accent-cyan); text-transform: uppercase;">${state.scrubberMode}</strong>
        </span>
        <div class="filter-control-group">
          <label for="filterRoomSelect" class="sort-label">Room:</label>
          <select id="filterRoomSelect" class="sort-select" aria-label="Filter encounters by room location">
            ${roomOptions}
          </select>
        </div>
        <div class="sort-control-group">
          <label for="sortScenesSelect" class="sort-label">Sort by:</label>
          <select id="sortScenesSelect" class="sort-select" aria-label="Sort encounters">
            <option value="date_desc" ${state.sceneSort === 'date_desc' ? 'selected' : ''}>Newest</option>
            <option value="date_asc" ${state.sceneSort === 'date_asc' ? 'selected' : ''}>Oldest</option>
            <option value="shoot_date" ${state.sceneSort === 'shoot_date' ? 'selected' : ''}>Shoot Date (Newest)</option>
            <option value="shoot_date_asc" ${state.sceneSort === 'shoot_date_asc' ? 'selected' : ''}>Shoot Date (Oldest)</option>
            <option value="views" ${state.sceneSort === 'views' ? 'selected' : ''}>Most Viewed</option>
          </select>
        </div>
      </div>
    </div>
    ${data.scenes.length === 0 ? `
      <div style="text-align: center; padding: 4rem 2rem; color: var(--text-muted);">
        <p style="font-size: 1.1rem; margin-bottom: 1rem;">No encounters found matching your criteria.</p>
        <button class="btn btn-secondary" id="resetFiltersEmptyBtn">Reset Filters</button>
      </div>
    ` : `
      <div class="cards-grid">${data.scenes.map(s => renderSceneCard(s)).join('')}</div>
    `}
  `;

  const filterRoomSelect = document.getElementById('filterRoomSelect');
  if (filterRoomSelect) {
    filterRoomSelect.addEventListener('change', (e) => {
      state.roomFilter = e.target.value;
      const params = new URLSearchParams();
      if (state.roomFilter) params.set('room', state.roomFilter);
      if (state.eraFilter) params.set('era', state.eraFilter);
      if (state.searchQuery) params.set('search', state.searchQuery);
      if (state.sceneSort && state.sceneSort !== 'date_desc') params.set('sort', state.sceneSort);
      const qs = params.toString();
      history.replaceState(null, '', qs ? `#/scenes?${qs}` : '#/scenes');
      renderScenesList();
    });
  }

  const sortScenesSelect = document.getElementById('sortScenesSelect');
  if (sortScenesSelect) {
    sortScenesSelect.addEventListener('change', (e) => {
      state.sceneSort = e.target.value;
      const params = new URLSearchParams();
      if (state.roomFilter) params.set('room', state.roomFilter);
      if (state.eraFilter) params.set('era', state.eraFilter);
      if (state.searchQuery) params.set('search', state.searchQuery);
      if (state.sceneSort && state.sceneSort !== 'date_desc') params.set('sort', state.sceneSort);
      const qs = params.toString();
      history.replaceState(null, '', qs ? `#/scenes?${qs}` : '#/scenes');
      renderScenesList();
    });
  }

  const clearFiltersBtn = document.getElementById('clearFiltersBtn');
  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener('click', (e) => {
      e.preventDefault();
      state.roomFilter = '';
      state.eraFilter = '';
      state.searchQuery = '';
      if (globalSearch) globalSearch.value = '';
      history.replaceState(null, '', '#/scenes');
      renderScenesList();
    });
  }

  const resetFiltersEmptyBtn = document.getElementById('resetFiltersEmptyBtn');
  if (resetFiltersEmptyBtn) {
    resetFiltersEmptyBtn.addEventListener('click', () => {
      state.roomFilter = '';
      state.eraFilter = '';
      state.searchQuery = '';
      if (globalSearch) globalSearch.value = '';
      history.replaceState(null, '', '#/scenes');
      renderScenesList();
    });
  }

  initCardScrubbers();
}

async function renderPhotosList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading Photo Vault...</div>';
  const photos = await API.getPhotos({ search: state.searchQuery, room: state.roomFilter });

  viewContainer.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">📸 Loft Photo Vault (${photos.length})</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">High-resolution penthouse stills and behind-the-scenes gallery sets.</p>
      </div>
      <span style="font-size: 0.8rem; background: var(--bg-surface); border: 1px solid var(--border-color); padding: 0.35rem 0.85rem; border-radius: var(--radius-full); color: var(--text-muted); font-weight: 600;">
        Scrubber: <strong style="color: var(--accent-cyan); text-transform: uppercase;">${state.scrubberMode}</strong>
      </span>
    </div>
    <div class="cards-grid">
      ${photos.map(p => renderPhotoCard(p)).join('')}
    </div>
  `;

  initHoverScrubbers();
}

async function renderSceneDetail(slug) {
  const scene = await API.getSceneBySlug(slug);
  if (!scene) {
    viewContainer.innerHTML = '<p>Scene not found.</p>';
    return;
  }

  viewContainer.innerHTML = `
    <div class="loft-hero" style="background-image: linear-gradient(180deg, rgba(19, 25, 36, 0.4) 0%, rgba(12, 16, 23, 0.95) 100%), url('${scene.cover_image || ''}')">
      <div class="hero-tagline">${scene.room_location} • ${scene.era}</div>
      <h1 class="hero-title">${scene.title}</h1>
      <div class="hero-meta">
        <span>${scene.release_date}</span>
        <span>•</span>
        <span>${scene.resolution}</span>
        <span>•</span>
        <span>★ ${scene.rating} / 10</span>
      </div>
      <div class="hero-actions">
        <button class="btn btn-primary" onclick="app.playScene('${scene.slug}')">▶ Stream Video</button>
        <button class="btn btn-secondary" onclick="app.toggleFavorite('${scene.id}')">★ ${state.favorites.includes(scene.id) ? 'Favorited' : 'Add to Favorites'}</button>
      </div>
    </div>

    <div style="margin-top: 2rem;">
      <h3 style="font-family: var(--font-brand); margin-bottom: 0.75rem;">Roommates in this Shoot</h3>
      <div style="display: flex; gap: 1rem; margin-bottom: 2rem;">
        ${(scene.roommates || []).map(r => `
          <a href="#/roommates/${r.slug}" style="display: flex; align-items: center; gap: 0.75rem; background: var(--bg-surface); padding: 0.5rem 1rem; border-radius: var(--radius-full); border: 1px solid var(--border-color);">
            <span style="font-weight: 700;">${r.name}</span>
          </a>
        `).join('')}
      </div>

      <h3 style="font-family: var(--font-brand); margin-bottom: 0.5rem;">Loft Storyline</h3>
      <p style="color: var(--text-muted); max-width: 800px; line-height: 1.6;">${scene.description || 'Miami penthouse encounter.'}</p>
    </div>
  `;
}

async function renderLoft() {
  const rooms = await API.getRooms();
  viewContainer.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">Miami Penthouse Loft Floorplan</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Browse reality encounters by their shoot locations in the luxury penthouse.</p>
      </div>
    </div>
    <div class="cards-grid">${rooms.map(r => renderRoomCard(r)).join('')}</div>
  `;
}

async function renderPairings() {
  const pairings = await API.getPairings();
  viewContainer.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">Roommate Chemistry Matrix</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Duo roommate connections ranked by mutual encounters and chemistry ratings.</p>
      </div>
    </div>
    <div class="cards-grid">${pairings.map(p => renderPairingCard(p)).join('')}</div>
  `;
}

async function renderEras() {
  const eras = await API.getEras();
  viewContainer.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">Timeline & Era Archive</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Chronological milestones of We Live Together across a decade of 1080p reality media.</p>
      </div>
    </div>
    <div class="cards-grid">
      ${eras.map(e => `
        <a href="#/scenes?era=${encodeURIComponent(e.era)}" class="room-card">
          <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">📅</div>
          <h3 class="room-title">${e.era}</h3>
          <span class="room-count">${e.scene_count} Full Encounters</span>
        </a>
      `).join('')}
    </div>
  `;
}

let cachedRoommates = [];

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderRoommateCardHtml(r, query = '') {
  let displayName = escapeHtml(r.name);
  if (query) {
    const regex = new RegExp(`(${escapeRegex(query)})`, 'gi');
    displayName = displayName.replace(regex, '<mark class="roommate-highlight">$1</mark>');
  }
  const dossier = r.dossier || {};
  const initials = (r.name || 'W')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('');

  return `
    <a href="#/roommates/${r.slug}" class="scene-card roommate-card" style="text-align: center; padding: 2rem 1.5rem; display: flex; flex-direction: column; align-items: center; justify-content: center;">
      <div class="avatar-circle" style="width: 86px; height: 86px; margin: 0 auto 1rem auto; font-size: 1.55rem; letter-spacing: 0.04em;">
        ${initials}
      </div>
      <h3 class="card-title" style="margin-bottom: 0.25rem; font-size: 1.2rem;">${displayName}</h3>
      ${dossier.loft_role ? `<div style="font-size: 0.76rem; color: var(--text-muted); margin-bottom: 0.45rem;">${escapeHtml(dossier.loft_role)}${dossier.height_imperial ? ` · ${escapeHtml(dossier.height_imperial)}` : ''}</div>` : ''}
      <div style="display: flex; align-items: center; gap: 0.45rem; justify-content: center; margin-bottom: 0.55rem; font-variant-numeric: tabular-nums;">
        <span style="color: var(--accent-cyan); font-size: 0.84rem; font-weight: 700;">${r.scene_count || 1} ${r.scene_count === 1 ? 'Encounter' : 'Encounters'}</span>
        <span style="color: var(--text-dim); font-size: 0.84rem;">·</span>
        <span style="color: var(--accent-gold); font-size: 0.84rem; font-weight: 600;">★ ${r.rating || 9.6}</span>
        ${r.total_views ? `<span style="color: var(--text-dim); font-size: 0.84rem;">·</span><span style="color: var(--text-muted); font-size: 0.8rem;">${Number(r.total_views).toLocaleString()} views</span>` : ''}
      </div>
      ${r.bio ? `<p style="font-size: 0.82rem; color: var(--text-muted); line-height: 1.45; max-height: 2.9em; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(r.bio)}</p>` : ''}
    </a>
  `;
}

async function renderRoommatesList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading roommates...</div>';
  const data = await API.getRoommates({ search: '', limit: 200 });
  cachedRoommates = data.roommates || [];

  const initialSearch = state.roommateSearch || '';
  const initialLetter = (state.roommateLetter || 'ALL').toUpperCase();

  // Compute alphabetical counts across all roommates
  const alphabet = ['ALL', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), '#'];
  const letterCounts = {};
  letterCounts['ALL'] = cachedRoommates.length;
  for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    letterCounts[char] = 0;
  }
  letterCounts['#'] = 0;

  for (const r of cachedRoommates) {
    if (!r.name) continue;
    const firstChar = r.name.trim().charAt(0).toUpperCase();
    if (firstChar >= 'A' && firstChar <= 'Z') {
      letterCounts[firstChar] = (letterCounts[firstChar] || 0) + 1;
    } else {
      letterCounts['#'] = (letterCounts['#'] || 0) + 1;
    }
  }

  const alphabetButtonsHtml = alphabet.map(letter => {
    const count = letterCounts[letter] || 0;
    const hasItems = count > 0;
    const isSelected = (letter === 'ALL' && (!state.roommateLetter || state.roommateLetter === 'ALL')) || (state.roommateLetter === letter);
    const title = letter === 'ALL'
      ? `All Roommates (${count})`
      : `${letter} (${count} ${count === 1 ? 'roommate' : 'roommates'})`;

    return `
      <button
        type="button"
        class="alphabet-btn ${isSelected ? 'active' : ''} ${!hasItems ? 'disabled' : ''}"
        data-letter="${letter}"
        title="${title}"
        aria-label="Filter by letter ${letter}"
        ${!hasItems ? 'disabled aria-disabled="true"' : ''}
        ${isSelected ? 'aria-pressed="true"' : 'aria-pressed="false"'}
      >${letter}</button>
    `;
  }).join('');

  viewContainer.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">Penthouse Roommates (<span id="roommatesCount">${cachedRoommates.length}</span>)</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Browse Miami loft residents and locate specific roommates by typing their name or selecting an alphabetical index.</p>
      </div>
      <div class="controls-toolbar">
        <div class="roommate-search-box">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            id="roommateSearchInput"
            class="roommate-search-input"
            placeholder="Search roommates by name..."
            value="${escapeHtml(initialSearch)}"
            autocomplete="off"
            spellcheck="false"
            aria-label="Search roommates by name"
          >
          <button
            type="button"
            id="clearRoommateSearchBtn"
            class="roommate-search-clear-btn ${initialSearch ? '' : 'hidden'}"
            title="Clear search"
            aria-label="Clear roommate search"
          >&times;</button>
        </div>
      </div>
    </div>

    <!-- Alphabetical Filter Bar -->
    <div class="alphabet-filter-container">
      <div class="alphabet-bar-header">
        <div class="alphabet-bar-title">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="4" y1="9" x2="20" y2="9"></line>
            <line x1="4" y1="15" x2="20" y2="15"></line>
            <line x1="10" y1="3" x2="8" y2="21"></line>
            <line x1="16" y1="3" x2="14" y2="21"></line>
          </svg>
          Alphabetical Filter (A–Z)
        </div>
        <div id="roommateActiveChips" class="roommate-active-chips"></div>
      </div>
      <div id="alphabetNavBar" class="alphabet-nav-bar" role="toolbar" aria-label="Roommate Alphabet Index">
        ${alphabetButtonsHtml}
      </div>
    </div>

    <div id="roommatesGrid" class="cards-grid"></div>
  `;

  const searchInput = document.getElementById('roommateSearchInput');
  const clearBtn = document.getElementById('clearRoommateSearchBtn');
  const gridEl = document.getElementById('roommatesGrid');
  const countEl = document.getElementById('roommatesCount');
  const navBar = document.getElementById('alphabetNavBar');

  function updateRoommateFilter(query, letter) {
    const q = (query !== undefined ? query : (searchInput ? searchInput.value : state.roommateSearch || '')).trim();
    let l = letter !== undefined ? letter : state.roommateLetter;
    if (!l) l = 'ALL';
    l = l.toUpperCase();

    state.roommateSearch = q;
    state.roommateLetter = (l === 'ALL' ? '' : l);

    if (clearBtn) clearBtn.classList.toggle('hidden', !q);
    if (globalSearch && globalSearch.value !== q) globalSearch.value = q;

    // Filter roommate list
    const filtered = cachedRoommates.filter(r => {
      // 1. Alphabetical check
      if (state.roommateLetter) {
        const firstChar = (r.name || '').trim().charAt(0).toUpperCase();
        if (state.roommateLetter === '#') {
          if (firstChar >= 'A' && firstChar <= 'Z') return false;
        } else if (firstChar !== state.roommateLetter) {
          return false;
        }
      }

      // 2. Search query check
      if (q) {
        const qLower = q.toLowerCase();
        const nameMatch = r.name && r.name.toLowerCase().includes(qLower);
        const bioMatch = r.bio && r.bio.toLowerCase().includes(qLower);
        if (!nameMatch && !bioMatch) return false;
      }

      return true;
    });

    if (countEl) countEl.textContent = filtered.length;

    // Update active state on alphabet buttons
    if (navBar) {
      navBar.querySelectorAll('.alphabet-btn').forEach(btn => {
        const btnLetter = btn.dataset.letter;
        const isSelected = (!state.roommateLetter && btnLetter === 'ALL') || (state.roommateLetter === btnLetter);
        btn.classList.toggle('active', isSelected);
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      });
    }

    // Update active filter chips
    const chipsContainer = document.getElementById('roommateActiveChips');
    if (chipsContainer) {
      const chips = [];
      if (state.roommateLetter) {
        chips.push(`
          <span class="active-filter-chip">
            Letter: <strong>${state.roommateLetter}</strong>
            <button type="button" class="chip-remove-btn" id="chipRemoveLetter" title="Clear letter filter" aria-label="Clear letter filter">&times;</button>
          </span>
        `);
      }
      if (q) {
        chips.push(`
          <span class="active-filter-chip">
            Search: <strong>&ldquo;${escapeHtml(q)}&rdquo;</strong>
            <button type="button" class="chip-remove-btn" id="chipRemoveSearch" title="Clear search" aria-label="Clear search">&times;</button>
          </span>
        `);
      }
      if (chips.length > 0) {
        chips.push(`
          <button type="button" class="clear-all-link" id="clearAllFiltersBtn">Reset All</button>
        `);
        chipsContainer.innerHTML = chips.join('');

        const chipRemoveLetter = document.getElementById('chipRemoveLetter');
        if (chipRemoveLetter) {
          chipRemoveLetter.addEventListener('click', () => {
            updateRoommateFilter(searchInput ? searchInput.value : '', 'ALL');
          });
        }
        const chipRemoveSearch = document.getElementById('chipRemoveSearch');
        if (chipRemoveSearch) {
          chipRemoveSearch.addEventListener('click', () => {
            if (searchInput) {
              searchInput.value = '';
              searchInput.focus();
            }
            updateRoommateFilter('', state.roommateLetter || 'ALL');
          });
        }
        const clearAllFiltersBtn = document.getElementById('clearAllFiltersBtn');
        if (clearAllFiltersBtn) {
          clearAllFiltersBtn.addEventListener('click', () => {
            if (searchInput) {
              searchInput.value = '';
              searchInput.focus();
            }
            updateRoommateFilter('', 'ALL');
          });
        }
      } else {
        chipsContainer.innerHTML = '';
      }
    }

    // Render results or empty state
    if (filtered.length === 0) {
      let emptyMsg = '';
      if (state.roommateLetter && q) {
        emptyMsg = `No roommates starting with &ldquo;<strong style="color: var(--accent-cyan);">${escapeHtml(state.roommateLetter)}</strong>&rdquo; matching &ldquo;<strong style="color: var(--accent-coral);">${escapeHtml(q)}</strong>&rdquo;.`;
      } else if (state.roommateLetter) {
        emptyMsg = `No roommates found starting with letter &ldquo;<strong style="color: var(--accent-cyan);">${escapeHtml(state.roommateLetter)}</strong>&rdquo;.`;
      } else {
        emptyMsg = `No penthouse roommates matching &ldquo;<strong style="color: var(--accent-cyan);">${escapeHtml(q)}</strong>&rdquo;.`;
      }

      gridEl.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 2rem; color: var(--text-muted);">
          <div style="font-size: 3rem; margin-bottom: 0.75rem;">🔍</div>
          <h3 style="font-family: var(--font-brand); color: #fff; margin-bottom: 0.5rem; font-size: 1.25rem;">No Roommates Found</h3>
          <p style="margin-bottom: 1.5rem;">${emptyMsg}</p>
          <div style="display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap;">
            ${q ? `<button type="button" class="btn btn-secondary" id="emptyClearSearchBtn">Clear Search</button>` : ''}
            ${state.roommateLetter ? `<button type="button" class="btn btn-secondary" id="emptyClearLetterBtn">Show All Letters</button>` : ''}
            ${(q && state.roommateLetter) ? `<button type="button" class="btn btn-primary" id="emptyResetAllBtn">Reset All Filters</button>` : ''}
          </div>
        </div>
      `;

      const emptyClearSearch = document.getElementById('emptyClearSearchBtn');
      if (emptyClearSearch) {
        emptyClearSearch.addEventListener('click', () => {
          if (searchInput) {
            searchInput.value = '';
            searchInput.focus();
          }
          updateRoommateFilter('', state.roommateLetter || 'ALL');
        });
      }
      const emptyClearLetter = document.getElementById('emptyClearLetterBtn');
      if (emptyClearLetter) {
        emptyClearLetter.addEventListener('click', () => {
          updateRoommateFilter(searchInput ? searchInput.value : '', 'ALL');
        });
      }
      const emptyResetAll = document.getElementById('emptyResetAllBtn');
      if (emptyResetAll) {
        emptyResetAll.addEventListener('click', () => {
          if (searchInput) {
            searchInput.value = '';
            searchInput.focus();
          }
          updateRoommateFilter('', 'ALL');
        });
      }
    } else {
      gridEl.innerHTML = filtered.map(r => renderRoommateCardHtml(r, q)).join('');
    }

    // Sync URL hash
    const params = new URLSearchParams();
    if (state.roommateLetter && state.roommateLetter !== 'ALL') {
      params.set('letter', state.roommateLetter);
    }
    if (q) {
      params.set('search', q);
    }
    const paramStr = params.toString();
    const newHash = paramStr ? `#/roommates?${paramStr}` : '#/roommates';
    history.replaceState(null, '', newHash);
  }

  window.app.filterRoommates = (val) => {
    updateRoommateFilter(val, state.roommateLetter || 'ALL');
  };

  // Attach alphabet button click listeners
  if (navBar) {
    navBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.alphabet-btn');
      if (!btn || btn.disabled || btn.classList.contains('disabled')) return;
      const clicked = btn.dataset.letter;
      // Toggle logic: if user clicks currently active letter, revert to ALL
      if (state.roommateLetter === clicked) {
        updateRoommateFilter(searchInput ? searchInput.value : '', 'ALL');
      } else {
        updateRoommateFilter(searchInput ? searchInput.value : '', clicked);
      }
    });
  }

  // Initial filter application
  updateRoommateFilter(initialSearch, initialLetter);

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      updateRoommateFilter(e.target.value, state.roommateLetter || 'ALL');
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        searchInput.value = '';
        updateRoommateFilter('', state.roommateLetter || 'ALL');
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      updateRoommateFilter('', state.roommateLetter || 'ALL');
    });
  }
}

function renderSilhouetteSvg(heightCm = 168, color = '#06b6d4', measurements = '34C-24-35') {
  // Parse bust-waist-hip to subtly calibrate torso curve
  const parts = String(measurements).split('-');
  const waistNum = parseInt(parts[1], 10) || 24;
  const hipNum = parseInt(parts[2], 10) || 35;
  const waistFactor = Math.max(0.85, Math.min(1.15, waistNum / 24));
  const hipFactor = Math.max(0.9, Math.min(1.2, hipNum / 35));

  const wHalf = Math.round(11 * waistFactor);
  const hHalf = Math.round(17 * hipFactor);

  return `
    <svg viewBox="0 0 100 220" class="performer-silhouette-svg" role="img" aria-label="Calibrated Performer Silhouette">
      <defs>
        <linearGradient id="silGrad-${color.replace('#', '')}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.85"/>
          <stop offset="65%" stop-color="${color}" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="${color}" stop-opacity="0.15"/>
        </linearGradient>
      </defs>
      <!-- Head -->
      <circle cx="50" cy="22" r="12" fill="url(#silGrad-${color.replace('#', '')})" stroke="${color}" stroke-width="1.5"/>
      <!-- Neck & Body Silhouette -->
      <path d="
        M 45 34
        L 45 40
        C 34 42, 28 48, 27 58
        C 26 70, 31 82, 33 88
        C 35 76, 36 62, 37 56
        C 37 68, ${50 - wHalf} 82, ${50 - wHalf} 94
        C ${50 - wHalf} 104, ${50 - hHalf} 112, ${50 - hHalf} 126
        C ${50 - hHalf} 142, 38 175, 39 212
        L 46 212
        L 49 138
        L 51 138
        L 54 212
        L 61 212
        C 62 175, ${50 + hHalf} 142, ${50 + hHalf} 126
        C ${50 + hHalf} 112, ${50 + wHalf} 104, ${50 + wHalf} 94
        C ${50 + wHalf} 82, 63 68, 63 56
        C 64 62, 65 76, 67 88
        C 69 82, 74 70, 73 58
        C 72 48, 66 42, 55 40
        L 55 34
        Z
      " fill="url(#silGrad-${color.replace('#', '')})" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/>
    </svg>
  `;
}

function formatTotalRuntime(seconds) {
  const totalMins = Math.round((seconds || 0) / 60);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

async function renderRoommateDetail(slug) {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading performer dossier...</div>';
  const [roommate, comp] = await Promise.all([
    API.getRoommateBySlug(slug),
    API.getRoommateCompletion(slug).catch(() => ({ total: 0, vaultCount: 0, missingCount: 0, completionPct: 100, missingScenes: [] }))
  ]);
  if (!roommate) {
    viewContainer.innerHTML = `
      <div style="text-align: center; padding: 4rem 2rem;">
        <h2 style="font-family: var(--font-brand); margin-bottom: 0.75rem;">Performer Not Found</h2>
        <p style="color: var(--text-muted); margin-bottom: 1.5rem;">The requested roommate profile could not be located in the penthouse archive.</p>
        <a href="#/roommates" class="btn btn-primary">← Back to Roommates</a>
      </div>
    `;
    return;
  }

  const dossier = roommate.dossier || {};
  const stats = roommate.stats || {};
  let scenes = roommate.scenes || [];
  if (state.showMissingGaps && Array.isArray(comp.missingScenes) && comp.missingScenes.length > 0) {
    scenes = [...scenes, ...comp.missingScenes];
  }
  const coStars = roommate.coStars || [];
  const roomBreakdown = roommate.roomBreakdown || [];
  const relatedPhotos = roommate.relatedPhotos || [];
  const nav = roommate.navigation || {};

  const topScene = scenes[0] || null;
  const heroBackdrop = topScene ? topScene.cover_image : '';
  const initials = (roommate.name || 'W')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p.charAt(0).toUpperCase())
    .join('');

  const favPerformers = JSON.parse(localStorage.getItem('wlt_fav_performers') || '[]');
  const isFavPerformer = favPerformers.includes(roommate.slug);

  const specialtiesLine = Array.isArray(dossier.specialties) && dossier.specialties.length > 0
    ? dossier.specialties.map(s => escapeHtml(s)).join(' · ')
    : 'Miami Penthouse Resident · 1080p Archive';

  const avgViewsPerScene = scenes.length > 0
    ? Math.round((stats.total_views || 0) / scenes.length).toLocaleString()
    : '0';

  // Local filter/sort state for this performer's filmography
  let activeRoomFilter = 'all';
  let activeCoStarFilter = 'all';
  let activeSort = 'date_desc';
  let selectedCoStarSlug = coStars[0] ? coStars[0].slug : null;

  viewContainer.innerHTML = `
    <!-- Breadcrumb & Performer Cycle Bar -->
    <div class="performer-utility-bar">
      <a href="#/roommates" class="performer-back-link">← All Penthouse Roommates</a>
      <div class="performer-cycle-nav">
        ${nav.prev ? `<a href="#/roommates/${nav.prev.slug}" class="performer-cycle-link" title="Previous Roommate: ${escapeHtml(nav.prev.name)}">‹ ${escapeHtml(nav.prev.name)}</a>` : ''}
        <span class="performer-cycle-divider" aria-hidden="true">·</span>
        <span class="performer-cycle-index">${nav.index || 1} of ${nav.total || 12}</span>
        ${nav.next ? `<span class="performer-cycle-divider" aria-hidden="true">·</span><a href="#/roommates/${nav.next.slug}" class="performer-cycle-link" title="Next Roommate: ${escapeHtml(nav.next.name)}">${escapeHtml(nav.next.name)} ›</a>` : ''}
      </div>
    </div>

    <!-- Split-Column Performer Dossier Hero -->
    <section class="performer-hero-split">
      <!-- Left Column: Portrait Monogram & Featured Encounter Frame -->
      <div class="performer-portrait-card" ${heroBackdrop ? `style="background-image: linear-gradient(180deg, rgba(12, 16, 23, 0.35) 0%, rgba(12, 16, 23, 0.92) 100%), url('${heroBackdrop}')"` : ''}>
        <div class="performer-portrait-top">
          <span class="performer-index-kicker">RESIDENT ARCHIVE #${String(nav.index || 1).padStart(2, '0')}</span>
          <span class="performer-rating-figure">★ ${stats.avg_rating || roommate.rating || 9.6}</span>
        </div>
        <div class="performer-monogram-seal">
          <span>${initials}</span>
        </div>
        <div class="performer-portrait-footer">
          <div class="performer-portrait-caption">
            ${topScene ? `Featured in ${escapeHtml(topScene.room_location)} · ${escapeHtml(topScene.release_date)}` : 'Miami Penthouse Resident'}
          </div>
          <div class="performer-cta-group">
            <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerCvModal('${roommate.slug}', 'comp-card')" title="Generate Roommate Talent CV, Comp Card & Print Dossier">
              📄 Roommate CV / Comp Card
            </button>
            <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerIdCardModal('${roommate.slug}')" title="Generate Studio VIP ID Card & Work Pass" style="border-color:rgba(0,229,255,0.35); color:#38bdf8;">
              🪪 Studio ID Card
            </button>
            <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerCertificateModal('${roommate.slug}')" title="Generate Top Featured Hall of Fame Certificate" style="border-color:rgba(245,158,11,0.45); color:#fbbf24;">
              🏆 Award Certificate
            </button>
            <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerMagazineModal('${roommate.slug}')" title="Generate Luxury Editorial Magazine Cover & Spread" style="border-color:rgba(244,63,94,0.45); color:#fb7185;">
              📰 Magazine Cover
            </button>
            ${topScene ? `<button type="button" class="btn btn-primary" id="playTopPerformerSceneBtn">▶ Watch Featured</button>` : ''}
            <button type="button" class="btn btn-secondary ${isFavPerformer ? 'active-fav' : ''}" id="toggleFavPerformerBtn">
              ${isFavPerformer ? '★ Favorited' : '☆ Favorite'}
            </button>
          </div>
        </div>
      </div>

      <!-- Right Column: Editorial Hierarchy, Bio & Structured Vitals -->
      <div class="performer-dossier-column">
        <div class="performer-kicker">
          ${escapeHtml(dossier.loft_role || 'Resident Roommate')} · ${escapeHtml(dossier.hometown || 'Miami, FL')} · Active ${escapeHtml(dossier.active_tenure || '2012–2016')}
        </div>
        <h1 class="performer-headline">${escapeHtml(roommate.name)}</h1>
        <div class="performer-specialties-line">${specialtiesLine}</div>
        <p class="performer-editorial-bio">${escapeHtml(dossier.extended_bio || roommate.bio || '')}</p>

        <!-- 6-Cell Vitals & Physical Dossier Grid -->
        <div class="performer-vitals-grid">
          <div class="vital-cell">
            <span class="vital-label">Height</span>
            <span class="vital-value">${escapeHtml(dossier.height_imperial || '5\'6"')} (${dossier.height_cm || 168} cm)</span>
          </div>
          <div class="vital-cell">
            <span class="vital-label">Measurements</span>
            <span class="vital-value">${escapeHtml(dossier.measurements || '34C-24-35')}</span>
          </div>
          <div class="vital-cell">
            <span class="vital-label">Hair & Eyes</span>
            <span class="vital-value">${escapeHtml(dossier.hair_color || 'Blonde')} / ${escapeHtml(dossier.eye_color || 'Hazel')}</span>
          </div>
          <div class="vital-cell">
            <span class="vital-label">Hometown</span>
            <span class="vital-value">${escapeHtml(dossier.hometown || 'Miami, FL')}</span>
          </div>
          <div class="vital-cell">
            <span class="vital-label">Signature Room</span>
            <span class="vital-value">${escapeHtml(stats.signature_room || 'Master Suite & Bed')}</span>
          </div>
          <div class="vital-cell">
            <span class="vital-label">Primary Era</span>
            <span class="vital-value">${escapeHtml(stats.primary_era || 'Golden Loft Era')}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Full-Width 4-Column Quantitative KPI Strip -->
    <section class="performer-kpi-strip" aria-label="Performer Archive Metrics">
      <div class="performer-kpi-cell">
        <span class="kpi-label">Loft Encounters</span>
        <span class="kpi-number">${stats.scene_count || scenes.length} Releases</span>
        <span class="kpi-subtext">${escapeHtml(stats.first_appearance || '2011')} to ${escapeHtml(stats.latest_appearance || '2018')}</span>
      </div>
      <div class="performer-kpi-cell">
        <span class="kpi-label">Archive Views</span>
        <span class="kpi-number">${Number(stats.total_views || 0).toLocaleString()}</span>
        <span class="kpi-subtext">Avg ${avgViewsPerScene} views per release</span>
      </div>
      <div class="performer-kpi-cell">
        <span class="kpi-label">Total Screen Time</span>
        <span class="kpi-number">${formatTotalRuntime(stats.total_duration)}</span>
        <span class="kpi-subtext">1080p Full HD Mastered</span>
      </div>
      <div class="performer-kpi-cell">
        <span class="kpi-label">Composite Rating</span>
        <span class="kpi-number">★ ${stats.avg_rating || roommate.rating || 9.6} / 10</span>
        <span class="kpi-subtext">Across ${stats.co_star_count || coStars.length} Co-Star ${coStars.length === 1 ? 'Partner' : 'Partners'}</span>
      </div>
    </section>

    <!-- Loft Room Footprint & Co-Star Chemistry / Duo Visualizer Split -->
    <section class="performer-analytics-grid">
      <!-- Left: Penthouse Room Footprint Breakdown -->
      <div class="performer-panel">
        <div class="performer-panel-header">
          <div>
            <h2 class="performer-panel-title">Penthouse Room Footprint</h2>
            <p class="performer-panel-sub">Click any loft zone to isolate ${escapeHtml(roommate.name)}'s encounters in that room.</p>
          </div>
        </div>
        <div class="room-footprint-list" id="performerRoomFootprint">
          ${roomBreakdown.map(rm => `
            <button type="button" class="room-footprint-row" data-room="${escapeHtml(rm.room_location)}">
              <div class="room-footprint-meta">
                <span class="room-footprint-name">${escapeHtml(rm.room_location)}</span>
                <span class="room-footprint-count">${rm.count} ${rm.count === 1 ? 'shoot' : 'shoots'} · ${rm.percentage}%</span>
              </div>
              <div class="room-footprint-bar-track">
                <div class="room-footprint-bar-fill" style="width: ${Math.max(8, rm.percentage)}%"></div>
              </div>
            </button>
          `).join('')}
        </div>

        <!-- Co-Star Chemistry Roster -->
        <div class="performer-panel-header" style="margin-top: 2rem;">
          <div>
            <h3 class="performer-panel-title" style="font-size: 1.1rem;">Co-Star Chemistry Partners (${coStars.length})</h3>
            <p class="performer-panel-sub">Select a co-star to compare proportions and mutual encounters.</p>
          </div>
        </div>
        <div class="costar-selector-list" id="coStarSelectorList">
          ${coStars.length > 0 ? coStars.map((cs, idx) => `
            <button type="button" class="costar-selector-item ${idx === 0 ? 'active' : ''}" data-costar-slug="${escapeHtml(cs.slug)}">
              <div class="costar-avatar-mini">${escapeHtml(cs.name.charAt(0))}</div>
              <div class="costar-selector-info">
                <div class="costar-selector-name">${escapeHtml(cs.name)}</div>
                <div class="costar-selector-meta">${cs.shared_count} Mutual ${cs.shared_count === 1 ? 'Shoot' : 'Shoots'} · ★ ${cs.combined_rating} · ${escapeHtml(cs.height_imperial)}</div>
              </div>
            </button>
          `).join('') : '<p style="color: var(--text-muted); font-size: 0.9rem;">Solo penthouse appearances.</p>'}
        </div>
      </div>

      <!-- Right: Calibrated Duo Proportions & Chemistry Visualizer -->
      <div class="performer-panel" id="duoVisualizerPanel">
        <!-- Populated dynamically by renderDuoComparison() -->
      </div>
    </section>

    <!-- Roommate Career Archive Completion Progress Bar -->
    <section class="roommate-completion-box" id="roommateCompletionBox">
      <div class="roommate-completion-header">
        <div class="roommate-completion-title">
          <span>🌴 Reality Loft Career Archive Completion</span>
          <span style="font-size:0.8rem; font-weight:600; color:var(--text-muted);">(Project1Service Official Catalog)</span>
        </div>
        <div class="roommate-completion-pct">${comp.completionPct}% Archived</div>
      </div>
      <div class="roommate-completion-track">
        <div class="roommate-completion-fill" style="width: ${Math.max(3, comp.completionPct)}%;"></div>
      </div>
      <div class="roommate-completion-stats">
        <span>🎬 <strong>${comp.total}</strong> Total Career Encounters</span>
        <span>•</span>
        <span style="color:#22d3ee;">🏛️ <strong>${comp.vaultCount}</strong> Vault Archived</span>
        <span>•</span>
        <span style="color:#fda4af;">🌫️ <strong>${comp.missingCount}</strong> Missing Official Gaps</span>
      </div>
    </section>

    <!-- Filterable & Sortable Performer Filmography -->
    <section class="performer-filmography-section" id="performerFilmographySection">
      <div class="section-header" style="margin-top: 2.5rem; margin-bottom: 1.25rem;">
        <div>
          <h2 class="section-title">Recorded Loft Encounters (<span id="performerScenesCount">${scenes.length}</span>)</h2>
          <p style="color: var(--text-muted); font-size: 0.9rem;">Filter ${escapeHtml(roommate.name)}'s archive by loft location, co-star partner, or release order.</p>
        </div>
        <div class="controls-toolbar">
          <div class="filter-control-group">
            <label for="performerCoStarSelect" class="sort-label">Co-Star:</label>
            <select id="performerCoStarSelect" class="sort-select">
              <option value="all">All Co-Stars (${scenes.length})</option>
              ${coStars.map(cs => `<option value="${escapeHtml(cs.slug)}">${escapeHtml(cs.name)} (${cs.shared_count})</option>`).join('')}
            </select>
          </div>
          <div class="sort-control-group">
            <label for="performerSortSelect" class="sort-label">Sort:</label>
            <select id="performerSortSelect" class="sort-select">
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="shoot_date">Shoot Date (Newest)</option>
              <option value="shoot_date_asc">Shoot Date (Oldest)</option>
              <option value="views_desc">Most Viewed</option>
              <option value="rating_desc">Highest Rated</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Interactive Room Filter Bar -->
      <div class="performer-room-tabs" id="performerRoomTabs" role="tablist" aria-label="Filter performer scenes by room">
        <button type="button" class="performer-room-tab active" data-room="all">All Loft Rooms (${scenes.length})</button>
        ${roomBreakdown.map(rm => `
          <button type="button" class="performer-room-tab" data-room="${escapeHtml(rm.room_location)}">
            ${escapeHtml(rm.room_location)} (${rm.count})
          </button>
        `).join('')}
      </div>

      <div id="performerScenesGrid" class="cards-grid"></div>
    </section>

    <!-- Related Penthouse Photo Galleries -->
    ${relatedPhotos.length > 0 ? `
      <div class="section-header" style="margin-top: 3rem;">
        <div>
          <h2 class="section-title">Associated Loft Photo Galleries (${relatedPhotos.length})</h2>
          <p style="color: var(--text-muted); font-size: 0.9rem;">High-resolution still photography sets filmed in ${escapeHtml(roommate.name)}'s signature loft zones.</p>
        </div>
        <a href="#/photos" class="section-link">Open Photo Vault →</a>
      </div>
      <div class="cards-grid">${relatedPhotos.map(p => renderPhotoCard(p)).join('')}</div>
    ` : ''}
  `;

  // Wire Featured Play & Favorite Performer Buttons
  const playTopBtn = document.getElementById('playTopPerformerSceneBtn');
  if (playTopBtn && topScene) {
    playTopBtn.addEventListener('click', () => playScene(topScene.slug));
  }

  const favBtn = document.getElementById('toggleFavPerformerBtn');
  if (favBtn) {
    favBtn.addEventListener('click', () => {
      const current = JSON.parse(localStorage.getItem('wlt_fav_performers') || '[]');
      const idx = current.indexOf(roommate.slug);
      if (idx >= 0) {
        current.splice(idx, 1);
        favBtn.textContent = '☆ Favorite';
        favBtn.classList.remove('active-fav');
        showToast(`Removed ${roommate.name} from favorite roommates`);
      } else {
        current.push(roommate.slug);
        favBtn.textContent = '★ Favorited';
        favBtn.classList.add('active-fav');
        showToast(`Added ${roommate.name} to favorite roommates`);
      }
      localStorage.setItem('wlt_fav_performers', JSON.stringify(current));
    });
  }

  // Render Calibrated Duo Visualizer
  const duoPanel = document.getElementById('duoVisualizerPanel');
  function renderDuoComparison(partnerSlug) {
    if (!duoPanel) return;
    const partner = coStars.find(c => c.slug === partnerSlug) || coStars[0];
    if (!partner) {
      duoPanel.innerHTML = `
        <div class="performer-panel-header">
          <h2 class="performer-panel-title">Performer Proportions Visualizer</h2>
        </div>
        <p style="color: var(--text-muted);">No co-star pairings recorded yet.</p>
      `;
      return;
    }

    const hA = dossier.height_cm || 168;
    const hB = partner.height_cm || 165;
    const maxScaleCm = 185;
    const pctA = Math.round((hA / maxScaleCm) * 100);
    const pctB = Math.round((hB / maxScaleCm) * 100);
    const diffCm = Math.abs(hA - hB);
    const diffInches = (diffCm / 2.54).toFixed(1);
    const tallerName = hA === hB ? 'Identical Height' : (hA > hB ? `${roommate.name} is +${diffCm} cm (${diffInches}") taller` : `${partner.name} is +${diffCm} cm (${diffInches}") taller`);

    duoPanel.innerHTML = `
      <div class="performer-panel-header">
        <div>
          <h2 class="performer-panel-title">Duo Chemistry & Proportions Visualizer</h2>
          <p class="performer-panel-sub">Calibrated 185 cm height baseline · ${escapeHtml(tallerName)}</p>
        </div>
        <a href="#/roommates/${escapeHtml(partner.slug)}" class="section-link">View ${escapeHtml(partner.name)} →</a>
      </div>

      <div class="duo-stage">
        <!-- Height Reference Grid Lines -->
        <div class="duo-grid-line" style="bottom: 97%;"><span>180 cm (5'11")</span></div>
        <div class="duo-grid-line" style="bottom: 92%;"><span>170 cm (5'7")</span></div>
        <div class="duo-grid-line" style="bottom: 86%;"><span>160 cm (5'3")</span></div>

        <div class="duo-figures-row">
          <!-- Primary Performer -->
          <div class="duo-figure-column">
            <div class="duo-figure-scaler" style="height: ${pctA}%;">
              ${renderSilhouetteSvg(hA, '#06b6d4', dossier.measurements)}
            </div>
            <div class="duo-figure-caption">
              <div class="duo-figure-name" style="color: var(--accent-cyan);">${escapeHtml(roommate.name)}</div>
              <div class="duo-figure-specs">${escapeHtml(dossier.height_imperial || '5\'6"')} (${hA} cm) · ${escapeHtml(dossier.measurements || '34C-24-35')}</div>
            </div>
          </div>

          <!-- Delta Badge -->
          <div class="duo-delta-column">
            <div class="duo-delta-metric">Δh ${diffCm} cm</div>
            <div class="duo-delta-sub">${partner.shared_count} Mutual ${partner.shared_count === 1 ? 'Shoot' : 'Shoots'}</div>
            <div class="duo-delta-rating">★ ${partner.combined_rating}</div>
          </div>

          <!-- Selected Co-Star -->
          <div class="duo-figure-column">
            <div class="duo-figure-scaler" style="height: ${pctB}%;">
              ${renderSilhouetteSvg(hB, '#f43f5e', partner.measurements)}
            </div>
            <div class="duo-figure-caption">
              <div class="duo-figure-name" style="color: var(--accent-coral);">${escapeHtml(partner.name)}</div>
              <div class="duo-figure-specs">${escapeHtml(partner.height_imperial || '5\'5"')} (${hB} cm) · ${escapeHtml(partner.measurements || '34B-24-34')}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Shared Encounters Quick List -->
      <div class="duo-shared-footer">
        <div class="duo-shared-list">
          ${(partner.shared_scenes || []).map(sc => `
            <button type="button" class="duo-scene-link" data-play-slug="${escapeHtml(sc.slug)}">
              <span>▶ ${escapeHtml(sc.title)}</span>
              <span style="color: var(--text-muted);">${escapeHtml(sc.room_location)} · ★ ${sc.rating || 9.6}</span>
            </button>
          `).join('')}
        </div>
        <div class="duo-actions-row">
          <button type="button" class="btn btn-secondary" id="filterByDuoPartnerBtn">
            Filter Filmography to ${escapeHtml(partner.name)} (${partner.shared_count})
          </button>
        </div>
      </div>
    `;

    duoPanel.querySelectorAll('.duo-scene-link').forEach(btn => {
      btn.addEventListener('click', () => playScene(btn.dataset.playSlug));
    });

    const filterDuoBtn = document.getElementById('filterByDuoPartnerBtn');
    if (filterDuoBtn) {
      filterDuoBtn.addEventListener('click', () => {
        activeCoStarFilter = partner.slug;
        const coStarSelect = document.getElementById('performerCoStarSelect');
        if (coStarSelect) coStarSelect.value = partner.slug;
        updatePerformerFilmography();
        const filmSection = document.getElementById('performerFilmographySection');
        if (filmSection) filmSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  // Filter & Sort Performer Filmography
  const scenesGrid = document.getElementById('performerScenesGrid');
  const scenesCountEl = document.getElementById('performerScenesCount');
  const roomTabsContainer = document.getElementById('performerRoomTabs');
  const coStarSelectEl = document.getElementById('performerCoStarSelect');
  const sortSelectEl = document.getElementById('performerSortSelect');

  function updatePerformerFilmography() {
    let list = [...scenes];

    if (activeRoomFilter && activeRoomFilter !== 'all') {
      list = list.filter(s => s.room_location === activeRoomFilter);
    }

    if (activeCoStarFilter && activeCoStarFilter !== 'all') {
      list = list.filter(s => (s.roommates || []).some(r => r.slug === activeCoStarFilter));
    }

    if (activeSort === 'date_asc') {
      list.sort((a, b) => String(a.release_date || '').localeCompare(String(b.release_date || '')));
    } else if (activeSort === 'views_desc') {
      list.sort((a, b) => (b.views || 0) - (a.views || 0));
    } else if (activeSort === 'rating_desc') {
      list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else {
      list.sort((a, b) => String(b.release_date || '').localeCompare(String(a.release_date || '')));
    }

    if (scenesCountEl) scenesCountEl.textContent = list.length;

    if (roomTabsContainer) {
      roomTabsContainer.querySelectorAll('.performer-room-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.room === activeRoomFilter);
      });
    }

    document.querySelectorAll('.room-footprint-row').forEach(row => {
      row.classList.toggle('active', row.dataset.room === activeRoomFilter);
    });

    if (list.length === 0) {
      scenesGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1.5rem; color: var(--text-muted);">
          <p style="margin-bottom: 1rem;">No encounters match the selected room and co-star combination.</p>
          <button type="button" class="btn btn-secondary" id="resetPerformerScenesFilterBtn">Reset Filmography Filters</button>
        </div>
      `;
      const resetBtn = document.getElementById('resetPerformerScenesFilterBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          activeRoomFilter = 'all';
          activeCoStarFilter = 'all';
          if (coStarSelectEl) coStarSelectEl.value = 'all';
          updatePerformerFilmography();
        });
      }
    } else {
      scenesGrid.innerHTML = list.map(s => renderSceneCard(s)).join('');
      initHoverScrubbers();
    }
  }

  // Wire Co-Star selector buttons
  const coStarListEl = document.getElementById('coStarSelectorList');
  if (coStarListEl) {
    coStarListEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.costar-selector-item');
      if (!btn) return;
      selectedCoStarSlug = btn.dataset.costarSlug;
      coStarListEl.querySelectorAll('.costar-selector-item').forEach(item => {
        item.classList.toggle('active', item.dataset.costarSlug === selectedCoStarSlug);
      });
      renderDuoComparison(selectedCoStarSlug);
    });
  }

  // Wire Room Footprint rows
  const footprintEl = document.getElementById('performerRoomFootprint');
  if (footprintEl) {
    footprintEl.addEventListener('click', (e) => {
      const row = e.target.closest('.room-footprint-row');
      if (!row) return;
      const clickedRoom = row.dataset.room;
      activeRoomFilter = activeRoomFilter === clickedRoom ? 'all' : clickedRoom;
      updatePerformerFilmography();
    });
  }

  // Wire Room Tabs
  if (roomTabsContainer) {
    roomTabsContainer.addEventListener('click', (e) => {
      const tab = e.target.closest('.performer-room-tab');
      if (!tab) return;
      activeRoomFilter = tab.dataset.room;
      updatePerformerFilmography();
    });
  }

  if (coStarSelectEl) {
    coStarSelectEl.addEventListener('change', (e) => {
      activeCoStarFilter = e.target.value;
      if (activeCoStarFilter !== 'all') {
        selectedCoStarSlug = activeCoStarFilter;
        if (coStarListEl) {
          coStarListEl.querySelectorAll('.costar-selector-item').forEach(item => {
            item.classList.toggle('active', item.dataset.costarSlug === selectedCoStarSlug);
          });
        }
        renderDuoComparison(selectedCoStarSlug);
      }
      updatePerformerFilmography();
    });
  }

  if (sortSelectEl) {
    sortSelectEl.addEventListener('change', (e) => {
      activeSort = e.target.value;
      updatePerformerFilmography();
    });
  }

  // Initial render of Duo Visualizer & Filmography
  renderDuoComparison(selectedCoStarSlug);
  updatePerformerFilmography();
}

async function renderFavorites() {
  if (state.favorites.length === 0) {
    viewContainer.innerHTML = `
      <div style="text-align: center; padding: 5rem 2rem;">
        <h2 style="font-family: var(--font-brand); margin-bottom: 0.5rem;">No Favorites Saved</h2>
        <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Save your favorite reality encounters to easily stream them later.</p>
        <a href="#/scenes" class="btn btn-primary">Browse Encounters</a>
      </div>
    `;
    return;
  }

  const all = await API.getScenes({ limit: 200 });
  const favs = all.scenes.filter(s => state.favorites.includes(s.id));

  viewContainer.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">My Favorite Encounters (${favs.length})</h2>
    </div>
    <div class="cards-grid">${favs.map(s => renderSceneCard(s)).join('')}</div>
  `;

  initHoverScrubbers();
}

// Components
function renderSceneCard(s) {
  const isGap = Boolean(s.is_gap || s.is_missing || !s.in_vault && s.in_vault !== undefined);
  const clickAction = isGap ? `app.openMissingSceneModal('${s.id}')` : `app.playScene('${s.slug}')`;
  const posterUrl = s.cover_image || '';

  return `
    <div class="scene-card ${isGap ? 'is-missing-gap-card' : ''}" data-slug="${s.slug}" onclick="${clickAction}" title="${isGap ? 'Official Missing Release - Click for Gap Details' : 'Watch Encounter'}">
      <div class="card-poster-wrapper">
        <img class="card-poster" src="${posterUrl}" alt="${s.title}" loading="lazy" data-default="${posterUrl}">
        <div class="badge-cyan">${s.resolution || '1080p HD'}</div>
        <div class="badge-room">${s.room_location}</div>
        ${isGap ? '<div class="badge-gap">🌫️ MISSING GAP</div>' : ''}
        ${!isGap ? `
        <div class="scrubber-track">
          <div class="scrubber-segment" data-idx="0"></div>
          <div class="scrubber-segment" data-idx="1"></div>
          <div class="scrubber-segment" data-idx="2"></div>
          <div class="scrubber-segment" data-idx="3"></div>
          <div class="scrubber-segment" data-idx="4"></div>
        </div>` : ''}
      </div>
      <div class="card-content">
        <div class="card-room-tag">${s.room_location}</div>
        <h3 class="card-title">${s.title}</h3>
        <div class="card-roommates">${(s.roommates || []).map(r => r.name).join(' & ') || 'Roommates Encounter'}</div>
        <div class="card-footer">
          <span>★ ${s.rating || 9.5}</span>
          <span style="display: flex; align-items: center; gap: 0.5rem;">
            <span>${s.release_date || 'Official Release'}</span>
            ${s.views ? `<span style="color: var(--accent-cyan); font-weight: 600;">• 👁 ${s.views.toLocaleString()}</span>` : ''}
          </span>
        </div>
      </div>
    </div>
  `;
}

function renderPhotoCard(p) {
  return `
    <div class="photo-card scene-card" data-slug="${p.slug}" data-type="photo">
      <div class="card-poster-wrapper">
        <img class="card-poster" src="${p.cover_image || ''}" alt="${p.title}" loading="lazy" data-default="${p.cover_image || ''}">
        <div class="badge-cyan">📸 ${p.photo_count || 42} Stills</div>
        <div class="badge-room">${p.room_location}</div>
        <div class="scrubber-track">
          <div class="scrubber-segment" data-idx="0"></div>
          <div class="scrubber-segment" data-idx="1"></div>
          <div class="scrubber-segment" data-idx="2"></div>
          <div class="scrubber-segment" data-idx="3"></div>
          <div class="scrubber-segment" data-idx="4"></div>
        </div>
      </div>
      <div class="card-content">
        <div class="card-room-tag">${p.room_location}</div>
        <h3 class="card-title">${p.title}</h3>
        <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 0.75rem;">${p.description || 'Miami penthouse photo set.'}</p>
        <div class="card-footer">
          <span>★ ${p.rating || 9.8}</span>
          <span>${p.release_date}</span>
        </div>
      </div>
    </div>
  `;
}

function renderPairingCard(p) {
  return `
    <a href="#/scenes?search=${encodeURIComponent(p.model_a_name + ' ' + p.model_b_name)}" class="pairing-card">
      <div style="display: flex; align-items: center; justify-content: center; margin-bottom: 1rem; position: relative;">
        <div class="avatar-circle">${p.model_a_name.charAt(0)}</div>
        <div class="avatar-circle">${p.model_b_name.charAt(0)}</div>
        <div class="pairing-heart">♥</div>
      </div>
      <div style="font-family: var(--font-brand); font-weight: 800; margin-bottom: 0.25rem;">${p.model_a_name} & ${p.model_b_name}</div>
      <div style="font-size: 0.85rem; color: var(--accent-cyan); font-weight: 700;">${p.shared_count} Co-Star ${p.shared_count === 1 ? 'Shoot' : 'Shoots'}</div>
    </a>
  `;
}

function renderRoomCard(r) {
  return `
    <a href="#/scenes?room=${encodeURIComponent(r.name)}" class="room-card">
      <div class="room-icon">${r.icon || '🚪'}</div>
      <h3 class="room-title">${r.name}</h3>
      <div class="room-count">${r.scene_count || 0} Shoots</div>
      <p style="font-size: 0.85rem; color: var(--text-muted);">${r.description || 'Loft floorplan room.'}</p>
    </a>
  `;
}

// Configurable Hover Scrubber Controller (Supports: Both, Videos, Photos, Disabled)
function initHoverScrubbers() {
  const mode = state.scrubberMode || 'both'; // 'both' | 'videos' | 'photos' | 'disabled'
  const points = state.scrubberPoints || 5;

  // Video Scene Cards
  document.querySelectorAll('.scene-card:not(.photo-card)').forEach(card => {
    const wrapper = card.querySelector('.card-poster-wrapper');
    const poster = card.querySelector('.card-poster');
    const track = card.querySelector('.scrubber-track');
    const slug = card.dataset.slug;
    if (!wrapper || !poster || !slug) return;

    const isVideoEnabled = (mode === 'both' || mode === 'videos');

    if (!isVideoEnabled) {
      if (track) track.style.display = 'none';
      wrapper.onmousemove = null;
      wrapper.onmouseleave = null;
      poster.src = poster.dataset.default || poster.src;
      return;
    }

    if (track) track.style.display = state.scrubberShowTrack ? 'flex' : 'none';

    let activeZone = -1;

    wrapper.onmousemove = (e) => {
      const rect = wrapper.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const zone = Math.max(0, Math.min(points - 1, Math.floor((x / rect.width) * points)));

      if (zone !== activeZone) {
        activeZone = zone;
        const segments = card.querySelectorAll('.scrubber-segment');
        segments.forEach((seg, i) => seg.classList.toggle('active', i === Math.floor((zone / points) * (segments.length || 5))));
        const scrubIdx = Math.min(4, Math.floor((zone / points) * 5));
        poster.src = `/cache/thumbs/scenes/${slug}/scrub_${scrubIdx}.webp`;
      }
    };

    wrapper.onmouseleave = () => {
      activeZone = -1;
      const segments = card.querySelectorAll('.scrubber-segment');
      segments.forEach(seg => seg.classList.remove('active'));
      if (state.scrubberAutoReset !== false) {
        poster.src = poster.dataset.default || poster.src;
      }
    };
  });

  // Photo Cards
  document.querySelectorAll('.photo-card').forEach(card => {
    const wrapper = card.querySelector('.card-poster-wrapper');
    const poster = card.querySelector('.card-poster');
    const track = card.querySelector('.scrubber-track');
    const slug = card.dataset.slug;
    if (!wrapper || !poster || !slug) return;

    const isPhotoEnabled = (mode === 'both' || mode === 'photos');

    if (!isPhotoEnabled) {
      if (track) track.style.display = 'none';
      wrapper.onmousemove = null;
      wrapper.onmouseleave = null;
      poster.src = poster.dataset.default || poster.src;
      return;
    }

    if (track) track.style.display = state.scrubberShowTrack ? 'flex' : 'none';

    let activeZone = -1;

    wrapper.onmousemove = (e) => {
      const rect = wrapper.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const zone = Math.max(0, Math.min(points - 1, Math.floor((x / rect.width) * points)));

      if (zone !== activeZone) {
        activeZone = zone;
        const segments = card.querySelectorAll('.scrubber-segment');
        segments.forEach((seg, i) => seg.classList.toggle('active', i === Math.floor((zone / points) * (segments.length || 5))));
        const scrubIdx = Math.min(4, Math.floor((zone / points) * 5));
        poster.src = `/cache/thumbs/photos/${slug}/scrub_${scrubIdx}.webp`;
      }
    };

    wrapper.onmouseleave = () => {
      activeZone = -1;
      const segments = card.querySelectorAll('.scrubber-segment');
      segments.forEach(seg => seg.classList.remove('active'));
      if (state.scrubberAutoReset !== false) {
        poster.src = poster.dataset.default || poster.src;
      }
    };
  });
}

// Player
async function playScene(slug) {
  const scene = await API.getSceneBySlug(slug);
  if (!scene) return;

  const existingNotice = document.getElementById('cinemaErrorNotice');
  if (existingNotice) existingNotice.remove();

  cinemaVideo.src = `/video/${scene.id}`;
  cinemaTitle.textContent = scene.title;
  cinemaRoomBadge.textContent = scene.room_location;
  cinemaResBadge.textContent = scene.resolution || '1080p HD';
  cinemaRoommates.textContent = (scene.roommates || []).map(r => r.name).join(' & ');

  cinemaFavBtn.textContent = state.favorites.includes(scene.id) ? '★ Favorited' : '★ Add Favorite';
  cinemaFavBtn.onclick = () => {
    toggleFavorite(scene.id);
    cinemaFavBtn.textContent = state.favorites.includes(scene.id) ? '★ Favorited' : '★ Add Favorite';
  };

  cinemaVideo.onerror = () => {
    let errNotice = document.getElementById('cinemaErrorNotice');
    if (!errNotice) {
      errNotice = document.createElement('div');
      errNotice.id = 'cinemaErrorNotice';
      errNotice.style.cssText = 'position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(12, 16, 23, 0.94); color: #f1f5f9; padding: 2rem; text-align: center; font-size: 0.95rem; border-radius: var(--radius-md); z-index: 10;';
      errNotice.innerHTML = `
        <div style="font-size: 2.5rem; margin-bottom: 0.75rem;">🌴</div>
        <div style="font-family: var(--font-brand); font-weight: 800; font-size: 1.25rem; margin-bottom: 0.5rem; color: var(--accent-cyan-light);">Video Media Not Mounted</div>
        <p style="color: var(--text-muted); max-width: 460px; margin-bottom: 1.25rem; line-height: 1.5;">This encounter is indexed in the Miami loft database. In this web environment, copy MP4 files into <code>./media</code> or configure custom storage paths in Settings and click <strong>Scan Media Folders Now</strong>.</p>
        <button class="btn btn-secondary" onclick="document.getElementById('openSettingsBtn').click()">Open Loft Settings</button>
      `;
      cinemaVideo.parentElement.style.position = 'relative';
      cinemaVideo.parentElement.appendChild(errNotice);
    }
  };

  cinemaVideo.onloadeddata = () => {
    const errNotice = document.getElementById('cinemaErrorNotice');
    if (errNotice) errNotice.remove();
  };

  cinemaModal.classList.remove('hidden');
  cinemaVideo.play().catch(() => {});
}

function closePlayer() {
  cinemaVideo.pause();
  cinemaVideo.src = '';
  const errNotice = document.getElementById('cinemaErrorNotice');
  if (errNotice) errNotice.remove();
  cinemaModal.classList.add('hidden');
}

function toggleFavorite(id) {
  const idx = state.favorites.indexOf(id);
  if (idx > -1) {
    state.favorites.splice(idx, 1);
    showToast('Removed from favorites');
  } else {
    state.favorites.push(id);
    showToast('Added to favorites ♥');
  }
  localStorage.setItem('wlt_favs', JSON.stringify(state.favorites));
}

// Settings Modal Handler
async function openSettings() {
  try {
    const config = await API.getConfig();
    storagePathsList.innerHTML = (config.mediaPaths || []).map(p => `
      <div class="path-item">
        <span>${p.name} (${p.path})</span>
        <span style="color: ${p.enabled ? '#06b6d4' : '#ef4444'}">${p.enabled ? 'ACTIVE' : 'DISABLED'}</span>
      </div>
    `).join('');

    const modeEl = document.getElementById('settingScrubberMode');
    if (modeEl) modeEl.value = config.scrubber?.mode || 'both';

    const pointsEl = document.getElementById('settingScrubberPoints');
    if (pointsEl) pointsEl.value = String(config.scrubber?.points || 5);

    const trackEl = document.getElementById('settingScrubberTrack');
    if (trackEl) trackEl.checked = config.scrubber?.showTrack !== false;

    const resetEl = document.getElementById('settingScrubberAutoReset');
    if (resetEl) resetEl.checked = config.scrubber?.autoReset !== false;

    const themeEl = document.getElementById('settingTheme');
    if (themeEl) themeEl.value = config.gallery?.theme || 'theme-cyan-coral';

    const providerEl = document.getElementById('settingOfficialProvider');
    if (providerEl) providerEl.checked = config.metadata?.officialApiProvider !== false;

    const datesEl = document.getElementById('settingParseDates');
    if (datesEl) datesEl.checked = config.metadata?.parseDates !== false;

    const roomsEl = document.getElementById('settingLoftRooms');
    if (roomsEl) roomsEl.checked = config.metadata?.loftRooms !== false;

    const minPairingsEl = document.getElementById('settingMinPairings');
    if (minPairingsEl) minPairingsEl.value = config.ai?.minPairings || 1;

  } catch (err) {}
  settingsModal.classList.remove('hidden');
}

async function saveSettings() {
  try {
    const currentConfig = await API.getConfig();
    const updatedConfig = {
      ...currentConfig,
      gallery: {
        ...currentConfig.gallery,
        theme: document.getElementById('settingTheme')?.value || 'theme-cyan-coral'
      },
      scrubber: {
        mode: document.getElementById('settingScrubberMode')?.value || 'both',
        points: parseInt(document.getElementById('settingScrubberPoints')?.value || '5', 10),
        showTrack: document.getElementById('settingScrubberTrack')?.checked !== false,
        autoReset: document.getElementById('settingScrubberAutoReset')?.checked !== false
      },
      metadata: {
        officialApiProvider: document.getElementById('settingOfficialProvider')?.checked !== false,
        parseDates: document.getElementById('settingParseDates')?.checked !== false,
        loftRooms: document.getElementById('settingLoftRooms')?.checked !== false
      },
      ai: {
        minPairings: parseInt(document.getElementById('settingMinPairings')?.value || '1', 10)
      }
    };

    await API.saveConfig(updatedConfig);

    state.scrubberMode = updatedConfig.scrubber.mode;
    state.scrubberPoints = updatedConfig.scrubber.points;
    state.scrubberShowTrack = updatedConfig.scrubber.showTrack;
    state.scrubberAutoReset = updatedConfig.scrubber.autoReset;

    document.body.className = updatedConfig.gallery.theme;

    settingsModal.classList.add('hidden');
    showToast(`Vault settings saved! Scrubber scope: ${updatedConfig.scrubber.mode.toUpperCase()}`);

    initHoverScrubbers();
    if (state.route === 'scenes' || state.route === 'photos') renderRoute();
  } catch (err) {
    showToast('Failed to save settings');
  }
}


function setScope(newScope) {
  state.availabilityScope = newScope;
  localStorage.setItem('wlt_availability_scope', newScope);
  if (newScope !== 'vault' && !state.showMissingGaps) {
    state.showMissingGaps = true;
    localStorage.setItem('wlt_missing_toggle', 'true');
  }
  showToast(`Scope: ${newScope === 'missing' ? '🌫️ Missing Gaps' : (newScope === 'all' ? '🌐 Unified Catalog' : '🏛️ Vault Encounters')}`);
  renderScenesList();
}

function toggleMissingPill() {
  state.showMissingGaps = !state.showMissingGaps;
  localStorage.setItem('wlt_missing_toggle', state.showMissingGaps ? 'true' : 'false');
  if (!state.showMissingGaps && state.availabilityScope !== 'vault') {
    state.availabilityScope = 'vault';
    localStorage.setItem('wlt_availability_scope', 'vault');
  }
  showToast(`Missing Gaps: ${state.showMissingGaps ? 'ON' : 'OFF'}`);
  renderScenesList();
}

async function openMissingSceneModal(sceneId) {
  let scene = cachedUnifiedScenes.find(s => s.id === sceneId || String(s.release_id) === String(sceneId) || s.slug === sceneId);
  if (!scene) {
    try {
      const res = await API.getMissingScenes({ limit: 1000 });
      const items = res.scenes || res.items || [];
      scene = items.find(s => s.id === sceneId || String(s.release_id) === String(sceneId) || s.slug === sceneId);
    } catch (_) {}
  }

  if (!scene) {
    scene = {
      id: sceneId,
      title: 'WeLiveTogether Release',
      release_date: 'Official Release',
      duration: 1800,
      room_location: 'Master Suite & Bed',
      era: 'Golden Loft Era',
      description: 'Official WeLiveTogether reality loft encounter indexed in official Project1Service catalog and missing from local vault.',
      roommates: [{ name: 'WeLiveTogether Roommates', slug: 'roommates' }]
    };
  }

  activeMissingScene = scene;

  if (missingModalPoster) missingModalPoster.src = scene.cover_image || '';
  if (missingModalTitle) missingModalTitle.textContent = scene.title || 'Official Loft Encounter';
  if (missingModalDate) missingModalDate.textContent = scene.release_date || 'Official Release';
  if (missingModalDuration) {
    const mins = Math.round((scene.duration || 1800) / 60);
    missingModalDuration.textContent = `${mins} minutes`;
  }
  if (missingModalRoom) missingModalRoom.textContent = scene.room_location || 'Miami Penthouse';
  if (missingModalEra) missingModalEra.textContent = scene.era || 'Reality Era';
  if (missingModalSynopsis) {
    missingModalSynopsis.textContent = scene.description || 'Official We Live Together encounter recorded in Project1Service catalog.';
  }

  if (missingModalRoommates) {
    missingModalRoommates.innerHTML = (scene.roommates || []).map(r => `
      <a href="#/roommates/${r.slug}" class="missing-roommate-chip" onclick="app.closeMissingSceneModal()">
        <span>💃</span>
        <span>${r.name}</span>
      </a>
    `).join('') || '<span class="missing-roommate-chip">🌴 Loft Residents</span>';
  }

  if (missingModalCopyBtn) {
    missingModalCopyBtn.onclick = () => {
      navigator.clipboard.writeText(scene.title).then(() => {
        showToast('Encounter title copied to clipboard!');
      });
    };
  }

  if (missingModalOfficialLink) {
    const searchUrl = `https://www.welivetogether.com/search?q=${encodeURIComponent(scene.title)}`;
    missingModalOfficialLink.href = searchUrl;
  }

  if (missingSceneModal) missingSceneModal.classList.remove('hidden');
}

function closeMissingSceneModal() {
  if (missingSceneModal) missingSceneModal.classList.add('hidden');
}


window.app = {
  playScene,
  toggleFavorite,
  filterRoommates: null,
  setScope,
  toggleMissingPill,
  openMissingSceneModal,
  closeMissingSceneModal
};

window.addEventListener('hashchange', renderRoute);
window.addEventListener('DOMContentLoaded', () => {
  // Sync initial config defaults
  API.getConfig().then(cfg => {
    if (cfg.scrubber) {
      state.scrubberMode = cfg.scrubber.mode || 'both';
      state.scrubberPoints = cfg.scrubber.points || 5;
      state.scrubberShowTrack = cfg.scrubber.showTrack !== false;
      state.scrubberAutoReset = cfg.scrubber.autoReset !== false;
    }
    if (cfg.gallery?.theme) {
      document.body.className = cfg.gallery.theme;
    }
  }).catch(() => {});

  renderRoute();

  globalSearch.addEventListener('input', (e) => {
    const val = e.target.value;
    if (state.route === 'roommates') {
      const roommateInput = document.getElementById('roommateSearchInput');
      if (roommateInput && roommateInput.value !== val) {
        roommateInput.value = val;
      }
      if (typeof window.app.filterRoommates === 'function') {
        window.app.filterRoommates(val);
      }
    } else {
      state.searchQuery = val.trim();
      if (state.route === 'scenes' || state.route === 'photos') renderRoute();
    }
  });

  globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      if (state.route === 'roommates') {
        e.preventDefault();
      } else {
        window.location.hash = '#/scenes';
      }
    }
  });

  closeCinemaBtn.addEventListener('click', closePlayer);

  if (closeMissingSceneBtn) {
    closeMissingSceneBtn.addEventListener('click', closeMissingSceneModal);
  }
  if (missingSceneModal) {
    missingSceneModal.addEventListener('click', (e) => {
      if (e.target === missingSceneModal) closeMissingSceneModal();
    });
  }

  const syncOfficialCatalogBtn = document.getElementById('syncOfficialCatalogBtn');
  const syncOfficialStatus = document.getElementById('syncOfficialStatus');
  if (syncOfficialCatalogBtn) {
    syncOfficialCatalogBtn.addEventListener('click', async () => {
      syncOfficialCatalogBtn.disabled = true;
      syncOfficialStatus.textContent = 'Syncing official Project1Service catalog...';
      try {
        const res = await API.syncOfficialMetadata();
        syncOfficialStatus.textContent = `Synced ${res.catalogTotal || 0} official releases!`;
        showToast(`Synced ${res.catalogTotal || 0} WeLiveTogether releases`);
        renderRoute();
      } catch (e) {
        syncOfficialStatus.textContent = 'Sync failed: ' + e.message;
      } finally {
        syncOfficialCatalogBtn.disabled = false;
      }
    });
  }

  const settingShowMissingGaps = document.getElementById('settingShowMissingGaps');
  if (settingShowMissingGaps) {
    settingShowMissingGaps.checked = state.showMissingGaps;
    settingShowMissingGaps.addEventListener('change', (e) => {
      state.showMissingGaps = e.target.checked;
      localStorage.setItem('wlt_missing_toggle', state.showMissingGaps ? 'true' : 'false');
      renderRoute();
    });
  }

  cinemaModal.addEventListener('click', (e) => {
    if (e.target === cinemaModal) closePlayer();
  });

  openSettingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', () => settingsModal.classList.add('hidden'));
  if (saveSettingsBtn) saveSettingsBtn.addEventListener('click', saveSettings);

  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) settingsModal.classList.add('hidden');
  });

  document.querySelectorAll('.settings-tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.settings-tabs .tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const panel = document.getElementById(btn.dataset.tab);
      if (panel) panel.classList.add('active');
    });
  });

  triggerScanBtn.addEventListener('click', async () => {
    showToast('Starting media scanner in background...');
    triggerScanBtn.disabled = true;
    const res = await API.triggerScan();
    triggerScanBtn.disabled = false;
    showToast(`Scan completed: added ${res.totalAdded || 0} encounters.`);
    renderRoute();
  });

  recreateDbBtn.addEventListener('click', async () => {
    if (!confirm('Recreate clean database? All cached indexes will be refreshed from disk.')) return;
    showToast('Recreating database...');
    recreateDbBtn.disabled = true;
    const res = await API.recreateDatabase();
    recreateDbBtn.disabled = false;
    showToast('Database wiped and re-indexed successfully.');
    renderRoute();
  });
});
