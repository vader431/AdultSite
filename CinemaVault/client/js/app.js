/**
 * CinemaVault Application & Theatrical Router
 * Includes Official Provider Integration & Filmography Gap Analysis Engine
 */

const state = {
  route: 'home',
  currentSlug: null,
  queryParams: {},
  searchQuery: '',
  watchlist: JSON.parse(localStorage.getItem('cv_watchlist') || '[]'),
  showMissing: localStorage.getItem('cv_show_missing') !== 'false',
  scope: localStorage.getItem('cv_scope') || 'complete', // 'vault' | 'missing' | 'complete'
  sortOrder: localStorage.getItem('cv_sort_order') || 'release_date', // 'release_date' | 'title' | 'duration'
  hoverScrubber: localStorage.getItem('cv_hover_scrubber') !== 'false',
  theme: localStorage.getItem('cv_theme') || 'theme-gold',
  currentMovie: null,
  recreatePending: false
};

// DOM References
const viewContainer = document.getElementById('viewContainer');
const globalSearch = document.getElementById('globalSearch');
const toggleMissingBtn = document.getElementById('toggleMissingBtn');
const missingToggleState = document.getElementById('missingToggleState');

const cinemaModal = document.getElementById('cinemaModal');
const cinemaVideo = document.getElementById('cinemaVideo');
const cinemaTitle = document.getElementById('cinemaTitle');
const cinemaCredits = document.getElementById('cinemaCredits');
const cinemaResBadge = document.getElementById('cinemaResBadge');
const cinemaYearBadge = document.getElementById('cinemaYearBadge');
const cinemaFavBtn = document.getElementById('cinemaFavBtn');
const closeCinemaBtn = document.getElementById('closeCinemaBtn');
const chapterBar = document.getElementById('chapterBar');
const chapterDrawer = document.getElementById('chapterDrawer');
const drawerScenesList = document.getElementById('drawerScenesList');
const toggleChaptersBtn = document.getElementById('toggleChaptersBtn');
const closeDrawerBtn = document.getElementById('closeDrawerBtn');
const chapterCountDisplay = document.getElementById('chapterCountDisplay');

// 3D Box Modal References
const boxArtModal = document.getElementById('boxArtModal');
const closeBoxArtBtn = document.getElementById('closeBoxArtBtn');
const boxFlipper = document.getElementById('boxFlipper');
const boxFrontImg = document.getElementById('boxFrontImg');
const boxArtTitle = document.getElementById('boxArtTitle');
const backBoxMovieTitle = document.getElementById('backBoxMovieTitle');
const backBoxRating = document.getElementById('backBoxRating');
const backBoxRuntime = document.getElementById('backBoxRuntime');
const backBoxStudio = document.getElementById('backBoxStudio');
const backBoxSynopsis = document.getElementById('backBoxSynopsis');
const backBoxCast = document.getElementById('backBoxCast');
const backBoxChapters = document.getElementById('backBoxChapters');
const boxPlayNowBtn = document.getElementById('boxPlayNowBtn');

// Missing Movie Modal References
const missingMovieModal = document.getElementById('missingMovieModal');
const closeMissingModalBtn = document.getElementById('closeMissingModalBtn');
const missingModalPoster = document.getElementById('missingModalPoster');
const missingModalProvider = document.getElementById('missingModalProvider');
const missingModalTitle = document.getElementById('missingModalTitle');
const missingModalTagline = document.getElementById('missingModalTagline');
const missingModalYear = document.getElementById('missingModalYear');
const missingModalRuntime = document.getElementById('missingModalRuntime');
const missingModalRes = document.getElementById('missingModalRes');
const missingModalRating = document.getElementById('missingModalRating');
const missingModalDirector = document.getElementById('missingModalDirector');
const missingModalStudio = document.getElementById('missingModalStudio');
const missingModalAwards = document.getElementById('missingModalAwards');
const missingModalSynopsis = document.getElementById('missingModalSynopsis');
const missingModalCast = document.getElementById('missingModalCast');
const copyMissingTitleBtn = document.getElementById('copyMissingTitleBtn');
const missingTmdbLink = document.getElementById('missingTmdbLink');
const missingStashLink = document.getElementById('missingStashLink');
const importGapMovieBtn = document.getElementById('importGapMovieBtn');

// Settings Modal References
const settingsModal = document.getElementById('settingsModal');
const openSettingsBtn = document.getElementById('openSettingsBtn');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const triggerScanBtn = document.getElementById('triggerScanBtn');
const recreateDbBtn = document.getElementById('recreateDbBtn');
const storagePathsList = document.getElementById('storagePathsList');
const settingTheme = document.getElementById('settingTheme');
const settingShowMissing = document.getElementById('settingShowMissing');
const settingHoverScrubber = document.getElementById('settingHoverScrubber');
const toastEl = document.getElementById('toast');

function showToast(msg, duration = 3000) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  setTimeout(() => toastEl.classList.add('hidden'), duration);
}

function applyThemeAndToggleState() {
  document.body.className = state.theme || 'theme-gold';
  if (toggleMissingBtn && missingToggleState) {
    toggleMissingBtn.classList.toggle('active', state.showMissing);
    missingToggleState.textContent = state.showMissing ? 'ON' : 'OFF';
  }
  if (settingShowMissing) settingShowMissing.checked = state.showMissing;
  if (settingHoverScrubber) settingHoverScrubber.checked = state.hoverScrubber;
  if (settingTheme) settingTheme.value = state.theme;
}

function setScope(newScope) {
  state.scope = newScope;
  localStorage.setItem('cv_scope', newScope);
  if (newScope === 'missing' && !state.showMissing) {
    state.showMissing = true;
    localStorage.setItem('cv_show_missing', 'true');
    applyThemeAndToggleState();
  }
  renderRoute();
}

function setSortOrder(newSort) {
  state.sortOrder = newSort;
  localStorage.setItem('cv_sort_order', newSort);
  renderRoute();
}

function sortMoviesArray(movies, sortKey = state.sortOrder) {
  return [...(movies || [])].sort((a, b) => {
    if (sortKey === 'recently_added') {
      const timeA = Date.parse(a.created_at || '') || 0;
      const timeB = Date.parse(b.created_at || '') || 0;
      return timeB - timeA || String(a.title || '').localeCompare(String(b.title || ''));
    }
    if (sortKey === 'title') {
      return String(a.title || '').localeCompare(String(b.title || ''));
    }
    if (sortKey === 'duration') {
      return (Number(b.duration) || 0) - (Number(a.duration) || 0) || String(a.title || '').localeCompare(String(b.title || ''));
    }
    // Default: 'release_date'
    const dateA = String(a.release_date || `${a.release_year || 0}-01-01`);
    const dateB = String(b.release_date || `${b.release_year || 0}-01-01`);
    return dateB.localeCompare(dateA) || (Number(b.release_year) || 0) - (Number(a.release_year) || 0) || String(a.title || '').localeCompare(String(b.title || ''));
  });
}

function filterMoviesByScope(auditData) {
  let list;
  if (!state.showMissing || state.scope === 'vault') {
    list = auditData.vaultMovies || [];
  } else if (state.scope === 'missing') {
    list = auditData.missingMovies || [];
  } else {
    list = auditData.completeFilmography || [];
  }
  return sortMoviesArray(list, state.sortOrder);
}

function renderScopeSwitcherToolbar(auditData, extraLeftHtml = '', includeSortDropdown = true) {
  const vaultCount = (auditData.vaultMovies || []).length;
  const missingCount = (auditData.missingMovies || []).length;
  const totalCount = (auditData.completeFilmography || []).length;
  const activeScope = !state.showMissing ? 'vault' : state.scope;

  const sortDropdownHtml = includeSortDropdown ? `
    <div class="sort-control-group">
      <label for="movieSortSelect" class="sort-control-label">Sort By</label>
      <select id="movieSortSelect" class="sort-select" onchange="app.setSortOrder(this.value)">
        <option value="recently_added" ${state.sortOrder === 'recently_added' ? 'selected' : ''}>Recently Added</option>
        <option value="release_date" ${state.sortOrder === 'release_date' ? 'selected' : ''}>Release Date</option>
        <option value="shoot_date" ${state.sortOrder === 'shoot_date' ? 'selected' : ''}>Shoot Date (Newest)</option>
        <option value="shoot_date_asc" ${state.sortOrder === 'shoot_date_asc' ? 'selected' : ''}>Shoot Date (Oldest)</option>
        <option value="title" ${state.sortOrder === 'title' ? 'selected' : ''}>Alphabetical (A-Z)</option>
        <option value="duration" ${state.sortOrder === 'duration' ? 'selected' : ''}>Runtime</option>
      </select>
    </div>
  ` : '';

  return `
    <div class="toolbar-filter-bar">
      <div>${extraLeftHtml}</div>
      <div class="toolbar-controls-right">
        ${sortDropdownHtml}
        <div class="scope-switcher" role="group" aria-label="Filmography Scope Switcher">
          <button class="scope-btn ${activeScope === 'vault' ? 'active' : ''}" onclick="app.setScope('vault')">
            Vault Features (${vaultCount})
          </button>
          <button class="scope-btn ${activeScope === 'missing' ? 'active' : ''}" onclick="app.setScope('missing')">
            Missing Gaps (${missingCount})
          </button>
          <button class="scope-btn ${activeScope === 'complete' ? 'active' : ''}" onclick="app.setScope('complete')">
            Complete Filmography (${totalCount})
          </button>
        </div>
      </div>
    </div>
  `;
}

// Router
function parseRoute() {
  const rawHash = window.location.hash.slice(1) || '/';
  const [pathPart, queryPart] = rawHash.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const queryParams = Object.fromEntries(new URLSearchParams(queryPart || ''));

  if (parts.length === 0) return { route: 'home', param: null, queryParams };
  if (parts[0] === 'movies') return { route: 'movies', param: parts[1] || null, queryParams };
  if (parts[0] === 'cast') return { route: 'cast', param: parts[1] || null, queryParams };
  if (parts[0] === 'directors') return { route: 'directors', param: parts[1] || null, queryParams };
  if (parts[0] === 'studios') return { route: 'studios', param: parts[1] || null, queryParams };
  if (parts[0] === 'favorites') return { route: 'favorites', param: null, queryParams };
  return { route: 'home', param: null, queryParams };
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
  state.queryParams = queryParams || {};

  document.querySelectorAll('.vault-nav .nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.route === route);
  });

  if (route === 'home') await renderHome();
  else if (route === 'movies') {
    if (param) await renderMovieDetail(param);
    else await renderMoviesList();
  } else if (route === 'cast') {
    if (param) await renderCastDetail(param);
    else await renderCastList();
  } else if (route === 'directors') await renderDirectors();
  else if (route === 'studios') await renderStudios();
  else if (route === 'favorites') await renderFavorites();
}

// Views
async function renderHome() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading Theatrical Marquee...</div>';
  const [auditData, stats] = await Promise.all([
    API.getGapAudit({ search: state.searchQuery, sort: state.sortOrder }),
    API.getStats()
  ]);

  const featured = auditData.vaultMovies[0] || auditData.completeFilmography[0] || null;
  let heroHtml = '';
  if (featured) {
    heroHtml = `
      <div class="theatrical-hero" style="background-image: url('${featured.backdrop_image || featured.poster_image}')">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <div class="hero-marquee-tag">★ PREMIERE SELECTION • ${featured.resolution || '4K UHD'} • ${featured.studio || 'CinemaVault'}</div>
          <h1 class="hero-title">${featured.title}</h1>
          <div class="hero-tagline">${featured.tagline ? `"${featured.tagline}"` : ''}</div>
          <div class="hero-meta">
            <span>${featured.release_year || '2020'}</span>
            <span>·</span>
            <span>${Math.floor((featured.duration || 6600) / 60)} min</span>
            <span>·</span>
            <span>Directed by ${featured.director || 'Cinema Feature'}</span>
            <span>·</span>
            <span>★ ${featured.rating || 8.5} / 10</span>
          </div>
          <div class="hero-actions">
            <button class="btn btn-primary" onclick="app.playMovie('${featured.slug}')">▶ Watch Feature Film</button>
            <button class="btn btn-secondary" onclick="app.openBoxArt('${featured.slug}')">3D Box Art</button>
          <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerCvModal('${castMember?.slug || slug}', 'comp-card')" title="Generate Star Talent CV & Filmography Dossier">
            📄 Star CV / Filmography
          </button>
          <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerIdCardModal('${castMember?.slug || slug}')" title="Generate Studio VIP ID Card & Work Pass" style="border-color:rgba(0,229,255,0.35); color:#38bdf8;">
            🪪 Studio ID Card
          </button>
          <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerCertificateModal('${castMember?.slug || slug}')" title="Generate Top Featured Hall of Fame Certificate" style="border-color:rgba(245,158,11,0.45); color:#fbbf24;">
            🏆 Award Certificate
          </button>
          <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerMagazineModal('${castMember?.slug || slug}')" title="Generate Luxury Editorial Magazine Cover & Spread" style="border-color:rgba(244,63,94,0.45); color:#fb7185;">
            📰 Magazine Cover
          </button>
            <a href="#/movies/${featured.slug}" class="btn btn-secondary">Scene Breakdown</a>
          </div>
        </div>
      </div>
    `;
  }

  const displayedMovies = filterMoviesByScope(auditData);
  const summary = auditData.summary || { vaultCount: stats.movieCount || 0, missingCount: 0, totalCatalog: stats.movieCount || 0, completionPercent: 100 };

  const completionBanner = `
    <div class="completion-summary-banner">
      <div class="completion-stats-row">
        <span><strong>Archive Filmography Audit</strong> · Gamma Algolia + Project1Service + StashDB</span>
        <span><strong>${summary.vaultCount} / ${summary.totalCatalog}</strong> Full Feature Films Archived (${summary.completionPercent}%) · <strong>${summary.missingCount}</strong> Missing Gaps</span>
      </div>
      <div class="completion-bar-wrap">
        <div class="completion-bar-fill" style="width: ${summary.completionPercent}%"></div>
      </div>
    </div>
  `;

  viewContainer.innerHTML = `
    ${heroHtml}
    ${completionBanner}
    ${renderScopeSwitcherToolbar(
      auditData,
      `<h2 class="section-title">Theatrical Archive (${displayedMovies.length})</h2>`
    )}
    <div class="movies-grid">${displayedMovies.map(m => renderMovieCard(m)).join('')}</div>
  `;

  initHoverScrubbers();
}

async function renderMoviesList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading feature films...</div>';
  const directorFilter = state.queryParams.director || '';
  const studioFilter = state.queryParams.studio || '';

  const auditData = await API.getGapAudit({
    search: state.searchQuery,
    director: directorFilter,
    studio: studioFilter,
    sort: state.sortOrder
  });

  const displayedMovies = filterMoviesByScope(auditData);
  const filterSubtitle = directorFilter
    ? `Directed by ${directorFilter}`
    : (studioFilter ? `Studio Imprint: ${studioFilter}` : 'Complete Feature Film Catalog');

  const clearFilterBtn = (directorFilter || studioFilter)
    ? `<a href="#/movies" class="section-link" style="margin-left: 1rem;">Clear Filter &times;</a>`
    : '';

  viewContainer.innerHTML = `
    ${renderScopeSwitcherToolbar(
      auditData,
      `<div>
        <h2 class="section-title">Feature Films (${displayedMovies.length})</h2>
        <div style="color: var(--text-muted); font-size: 0.9rem; margin-top: 0.2rem;">${filterSubtitle} ${clearFilterBtn}</div>
      </div>`,
      true
    )}
    <div class="movies-grid">${displayedMovies.map(m => renderMovieCard(m)).join('')}</div>
  `;

  initHoverScrubbers();
}

async function renderMovieDetail(slug) {
  let movie = await API.getMovieBySlug(slug);
  if (!movie) {
    const gapMovie = await API.getGapMovie(slug);
    if (gapMovie && gapMovie.is_missing) {
      openMissingMovieModal(slug);
      await renderMoviesList();
      return;
    }
    viewContainer.innerHTML = '<p>Movie not found.</p>';
    return;
  }

  viewContainer.innerHTML = `
    <div class="theatrical-hero" style="background-image: url('${movie.backdrop_image || movie.poster_image}')">
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <div class="hero-marquee-tag">THEATRICAL FEATURE • ${movie.studio || 'Cinema Vault'}</div>
        <h1 class="hero-title">${movie.title}</h1>
        <div class="hero-tagline">${movie.tagline ? `"${movie.tagline}"` : ''}</div>
        <div class="hero-meta">
          <span>${movie.release_year || '2020'}</span>
          <span>·</span>
          <span>${Math.floor((movie.duration || 6600) / 60)} min</span>
          <span>·</span>
          <span>Directed by ${movie.director || 'Cinema Feature'}</span>
          <span>·</span>
          <span>★ ${movie.rating || 8.5} / 10</span>
        </div>
        <div class="hero-actions">
          <button class="btn btn-primary" onclick="app.playMovie('${movie.slug}')">▶ Stream Film</button>
          <button class="btn btn-secondary" onclick="app.openBoxArt('${movie.slug}')">3D Box Art</button>
          <button class="btn btn-secondary" onclick="app.toggleWatchlist('${movie.id}')">★ ${state.watchlist.includes(movie.id) ? 'Saved' : 'Add to Watchlist'}</button>
        </div>
      </div>
    </div>

    <div style="margin-top: 2.5rem;">
      <h3 style="font-family: var(--font-title); font-size: 1.4rem; margin-bottom: 0.75rem;">Synopsis</h3>
      <p style="color: var(--text-muted); max-width: 900px; line-height: 1.7; margin-bottom: 2.5rem;">${movie.synopsis || 'Theatrical feature presentation.'}</p>

      <h3 style="font-family: var(--font-title); font-size: 1.4rem; margin-bottom: 1rem;">Chapters & Scenes (${(movie.scenes || []).length})</h3>
      <div class="drawer-scenes-grid" style="margin-bottom: 3rem;">
        ${(movie.scenes || []).map(sc => `
          <div class="scene-tile" onclick="app.playMovie('${movie.slug}', ${sc.start_time})">
            <div class="scene-tile-num">Chapter ${sc.scene_number}</div>
            <div class="scene-tile-title">${sc.title}</div>
            <div class="scene-tile-time">${Math.floor(sc.start_time / 60)}m - ${Math.floor(sc.end_time / 60)}m</div>
          </div>
        `).join('')}
      </div>

      <h3 style="font-family: var(--font-title); font-size: 1.4rem; margin-bottom: 1rem;">Principal Cast</h3>
      <div style="display: flex; flex-wrap: wrap; gap: 1rem; margin-bottom: 3rem;">
        ${(movie.cast || []).map(p => `
          <a href="#/cast/${p.slug}" style="display: flex; align-items: center; gap: 0.75rem; background: var(--bg-surface); padding: 0.6rem 1.2rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
            <span style="font-weight: 700;">${p.name}</span>
            <span style="color: var(--text-dim); font-size: 0.8rem;">(${p.role_name || 'Cast'})</span>
          </a>
        `).join('')}
      </div>
    </div>
  `;
}

async function renderCastList() {
  viewContainer.innerHTML = '<div style="text-align: center; padding: 4rem;">Loading cast...</div>';
  const [data, auditData] = await Promise.all([
    API.getCast({ search: state.searchQuery, limit: 100 }),
    API.getGapAudit({ search: state.searchQuery })
  ]);

  // Merge local performers and catalog performers so stars with missing movies appear
  const mergedMap = new Map();
  for (const p of (data.performers || [])) {
    mergedMap.set(p.slug, p);
  }
  for (const gp of (auditData.performerAudit || [])) {
    if (!mergedMap.has(gp.slug)) {
      mergedMap.set(gp.slug, {
        id: `p-${gp.slug}`,
        name: gp.name,
        slug: gp.slug,
        rating: gp.rating,
        country: gp.country,
        vault_count: gp.vault_count,
        missing_count: gp.missing_count,
        total_catalog: gp.total_catalog,
        completion_percent: gp.completion_percent
      });
    }
  }

  const performers = Array.from(mergedMap.values());

  viewContainer.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Cast & Stars (${performers.length})</h2>
    </div>
    <div class="movies-grid">
      ${performers.map(p => {
        const vaultCnt = p.vault_count ?? p.movie_count ?? 1;
        const totalCnt = p.total_catalog ?? vaultCnt;
        const pct = p.completion_percent ?? Math.round((vaultCnt / Math.max(1, totalCnt)) * 100);
        return `
          <a href="#/cast/${p.slug}" class="movie-poster-card" style="text-align: center; padding: 1.75rem 1.25rem;">
            <div style="width: 84px; height: 84px; border-radius: 50%; background: var(--bg-card); margin: 0 auto 1rem auto; display: flex; align-items: center; justify-content: center; font-size: 1.85rem; font-family: var(--font-title); color: var(--accent-gold); border: 1px solid var(--border-gold);">
              ${p.name.charAt(0)}
            </div>
            <h3 class="movie-title" style="margin-bottom: 0.35rem;">${p.name}</h3>
            <div style="color: var(--text-muted); font-size: 0.8rem; margin-bottom: 0.75rem;">
              ${vaultCnt} / ${totalCnt} Full Feature Films Archived
            </div>
            <div class="completion-bar-wrap">
              <div class="completion-bar-fill" style="width: ${pct}%"></div>
            </div>
          </a>
        `;
      }).join('')}
    </div>
  `;
}

async function renderCastDetail(slug) {
  const performer = await API.getCastBySlug(slug);
  if (!performer) {
    viewContainer.innerHTML = '<p>Performer not found.</p>';
    return;
  }

  const vaultCount = performer.vault_count ?? (performer.movies || []).length;
  const totalCatalog = performer.total_catalog ?? vaultCount;
  const completionPct = performer.completion_percent ?? 100;

  const auditLike = {
    vaultMovies: (performer.complete_filmography || performer.movies || []).filter(m => !m.is_missing),
    missingMovies: performer.missing_movies || [],
    completeFilmography: performer.complete_filmography || performer.movies || []
  };
  const displayedMovies = filterMoviesByScope(auditLike);

  viewContainer.innerHTML = `
    <div class="theatrical-hero" style="min-height: 280px;">
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <div class="hero-marquee-tag">PERFORMER FILMOGRAPHY & GAP AUDIT</div>
        <h1 class="hero-title">${performer.name}</h1>
        <div class="hero-meta">
          <span>${performer.name} — ${vaultCount} / ${totalCatalog} Full Feature Films Archived (${completionPct}%)</span>
          <span>·</span>
          <span>Rating: ★ ${performer.rating || 9.2}</span>
        </div>
        <div class="completion-bar-wrap" style="max-width: 520px;">
          <div class="completion-bar-fill" style="width: ${completionPct}%"></div>
        </div>
      </div>
    </div>
    ${renderScopeSwitcherToolbar(
      auditLike,
      `<h2 class="section-title">Starring Filmography (${displayedMovies.length})</h2>`
    )}
    <div class="movies-grid">${displayedMovies.map(m => renderMovieCard(m)).join('')}</div>
  `;

  initHoverScrubbers();
}

async function renderDirectors() {
  const directors = await API.getDirectors();
  viewContainer.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Auteurs & Directors — Filmography Gap Audit (${directors.length})</h2>
    </div>
    <div class="movies-grid">
      ${directors.map(d => `
        <a href="#/movies?director=${encodeURIComponent(d.director)}" class="movie-poster-card" style="padding: 1.5rem; display: flex; flex-direction: column; gap: 0.65rem;">
          <div style="color: var(--accent-gold); font-size: 0.72rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">
            ${(d.studios || []).slice(0, 2).join(' · ') || 'THEATRICAL AUTEUR'}
          </div>
          <h3 class="movie-title" style="font-size: 1.2rem;">${d.director}</h3>
          <div style="color: var(--text-muted); font-size: 0.82rem;">
            <strong>${d.vault_count} / ${d.total_catalog}</strong> Features Archived · ${d.missing_count} Missing
          </div>
          <div class="completion-bar-wrap">
            <div class="completion-bar-fill" style="width: ${d.completion_percent || 0}%"></div>
          </div>
          <div class="movie-card-footer" style="margin-top: 0.35rem;">
            <span>★ ${d.avg_rating || 9.0} Avg</span>
            <span>${d.completion_percent || 0}% Complete</span>
          </div>
        </a>
      `).join('')}
    </div>
  `;
}

async function renderStudios() {
  const studios = await API.getStudios();
  viewContainer.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Classic Studio Imprints — Catalog Gap Audit (${studios.length})</h2>
    </div>
    <div class="movies-grid">
      ${studios.map(s => `
        <a href="#/movies?studio=${encodeURIComponent(s.studio)}" class="movie-poster-card" style="padding: 1.5rem; display: flex; flex-direction: column; gap: 0.65rem;">
          <div style="color: var(--accent-gold); font-size: 0.72rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;">
            STUDIO IMPRINT
          </div>
          <h3 class="movie-title" style="font-size: 1.2rem;">${s.studio}</h3>
          <div style="color: var(--text-muted); font-size: 0.82rem;">
            <strong>${s.vault_count} / ${s.total_catalog}</strong> Features Archived · ${s.missing_count} Missing
          </div>
          <div class="completion-bar-wrap">
            <div class="completion-bar-fill" style="width: ${s.completion_percent || 0}%"></div>
          </div>
          <div class="movie-card-footer" style="margin-top: 0.35rem;">
            <span>★ ${s.avg_rating || 9.0} Avg</span>
            <span>${s.completion_percent || 0}% Complete</span>
          </div>
        </a>
      `).join('')}
    </div>
  `;
}

async function renderFavorites() {
  if (state.watchlist.length === 0) {
    viewContainer.innerHTML = `
      <div style="text-align: center; padding: 5rem 2rem;">
        <h2 style="font-family: var(--font-title); margin-bottom: 0.5rem;">Your Watchlist is Empty</h2>
        <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Save theatrical movies to your watchlist to stream them anytime.</p>
        <a href="#/movies" class="btn btn-primary">Browse Feature Films</a>
      </div>
    `;
    return;
  }

  const all = await API.getMovies({ limit: 200 });
  const favs = all.movies.filter(m => state.watchlist.includes(m.id));

  viewContainer.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">My Watchlist (${favs.length})</h2>
    </div>
    <div class="movies-grid">${favs.map(m => renderMovieCard(m)).join('')}</div>
  `;

  initHoverScrubbers();
}

// Components
function formatMovieDate(m) {
  const fmt = state.serverConfig?.gallery?.dateFormat || 'YYYY';
  if (fmt === 'YYYY-MM-DD') {
    return m.release_date || `${m.release_year || '2020'}-01-01`;
  }
  if (fmt === 'MARQUEE') {
    const raw = m.release_date || `${m.release_year || '2020'}-01-01`;
    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    }
  }
  return String(m.release_year || '2020');
}

function renderMovieCard(m) {
  const isMissing = Boolean(m.is_missing);
  const is4k = m.resolution && /4k|2160p/i.test(m.resolution);
  const clickAction = isMissing
    ? `app.openMissingMovieModal('${m.slug}')`
    : `app.playMovie('${m.slug}')`;

  const badgeHtml = isMissing
    ? `<div class="badge-missing">MISSING GAP</div>`
    : `<div class="badge-gold">${is4k ? '4K UHD' : '1080p'}</div>`;

  const secondaryBtnHtml = isMissing
    ? `<button class="box-flip-btn-mini" onclick="event.stopPropagation(); app.openMissingMovieModal('${m.slug}')">Gap Info</button>`
    : `<button class="box-flip-btn-mini" onclick="event.stopPropagation(); app.openBoxArt('${m.slug}')">3D Box</button>`;

  const genresList = (m.genres || []).map(g => g.name || g).slice(0, 2).join(' · ') || 'FEATURE FILM';

  return `
    <div class="movie-poster-card ${isMissing ? 'is-missing' : ''}" data-slug="${m.slug}" onclick="${clickAction}">
      <div class="poster-wrapper">
        <img class="poster-img" src="${m.poster_image || `/api/gap/poster/${m.slug}`}" alt="${m.title}" loading="lazy" data-default="${m.poster_image || `/api/gap/poster/${m.slug}`}">
        ${badgeHtml}
        ${secondaryBtnHtml}
        <div class="scrubber-track">
          <div class="scrubber-segment" data-idx="0"></div>
          <div class="scrubber-segment" data-idx="1"></div>
          <div class="scrubber-segment" data-idx="2"></div>
          <div class="scrubber-segment" data-idx="3"></div>
          <div class="scrubber-segment" data-idx="4"></div>
        </div>
      </div>
      <div class="movie-card-body">
        <div class="movie-genre-list">${genresList} · ${m.studio || 'Studio'}</div>
        <h3 class="movie-title">${m.title}</h3>
        <div class="movie-card-footer">
          <span>★ ${m.rating || 8.5} · ${Math.floor((m.duration || 6600) / 60)} min</span>
          <span>${formatMovieDate(m)}</span>
        </div>
      </div>
    </div>
  `;
}

// 5-Point Hover Scrubber Controller
function initHoverScrubbers() {
  if (!state.hoverScrubber) return;

  document.querySelectorAll('.movie-poster-card').forEach(card => {
    const wrapper = card.querySelector('.poster-wrapper');
    const poster = card.querySelector('.poster-img');
    const segments = card.querySelectorAll('.scrubber-segment');
    const slug = card.dataset.slug;
    if (!wrapper || !poster || !slug) return;

    let activeZone = -1;

    wrapper.addEventListener('mousemove', (e) => {
      const rect = wrapper.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const zone = Math.max(0, Math.min(4, Math.floor((x / rect.width) * 5)));

      if (zone !== activeZone) {
        activeZone = zone;
        segments.forEach((seg, i) => seg.classList.toggle('active', i === zone));
        poster.src = `/cache/thumbs/movies/${slug}/scrub_${zone}.webp`;
      }
    });

    wrapper.addEventListener('mouseleave', () => {
      activeZone = -1;
      segments.forEach(seg => seg.classList.remove('active'));
      poster.src = poster.dataset.default || poster.src;
    });
  });
}

// Missing Movie Details Modal Controller
async function openMissingMovieModal(slug) {
  const movie = await API.getGapMovie(slug);
  if (!movie) {
    showToast('Catalog details unavailable.');
    return;
  }

  missingModalPoster.src = movie.poster_image || `/api/gap/poster/${movie.slug}`;
  missingModalProvider.textContent = `${movie.provider_source || 'OFFICIAL CATALOG'} • UNARCHIVED FEATURE GAP`;
  missingModalTitle.textContent = movie.title;
  missingModalTagline.textContent = movie.tagline ? `"${movie.tagline}"` : '';
  missingModalYear.textContent = movie.release_year || '2020';
  missingModalRuntime.textContent = `${Math.floor((movie.duration || 7200) / 60)} min`;
  missingModalRes.textContent = movie.resolution || '4K UHD';
  missingModalRating.textContent = `★ ${movie.rating || 9.0} / 10`;
  missingModalDirector.textContent = movie.director || 'Theatrical Auteur';
  missingModalStudio.textContent = movie.studio || 'Studio Imprint';
  missingModalAwards.textContent = movie.awards || 'Official Feature Selection';
  missingModalSynopsis.textContent = movie.synopsis || 'Full-length theatrical feature presentation.';

  missingModalCast.innerHTML = (movie.cast || []).map(c => `
    <a href="#/cast/${c.slug || ''}" class="missing-cast-link" onclick="document.getElementById('missingMovieModal').classList.add('hidden')">
      ${c.name}${c.role_name ? ` (${c.role_name})` : ''}
    </a>
  `).join(' · ');

  copyMissingTitleBtn.onclick = () => {
    const textToCopy = `${movie.title} (${movie.release_year}) - ${movie.studio}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(textToCopy).then(() => showToast(`Copied: ${textToCopy}`));
    } else {
      showToast(`Title: ${textToCopy}`);
    }
  };

  const tmdbQuery = encodeURIComponent(movie.title);
  missingTmdbLink.href = `https://www.themoviedb.org/search?query=${tmdbQuery}`;
  missingStashLink.href = `https://stashdb.org/scenes?q=${tmdbQuery}`;

  importGapMovieBtn.onclick = async () => {
    importGapMovieBtn.disabled = true;
    importGapMovieBtn.textContent = 'Archiving...';
    const res = await API.importGapMovie(movie.slug);
    importGapMovieBtn.disabled = false;
    importGapMovieBtn.textContent = 'Archive Metadata to Vault';
    if (res && res.success) {
      missingMovieModal.classList.add('hidden');
      showToast(`"${movie.title}" archived into Local Vault!`);
      renderRoute();
    }
  };

  missingMovieModal.classList.remove('hidden');
}

// VOD Progressive Player & Chapters
async function playMovie(slug, seekSeconds = 0) {
  const movie = await API.getMovieBySlug(slug);
  if (!movie) {
    openMissingMovieModal(slug);
    return;
  }

  state.currentMovie = movie;
  cinemaVideo.src = `/video/${movie.id}`;
  cinemaTitle.textContent = movie.title;
  cinemaResBadge.textContent = movie.resolution || '1080p Full HD';
  cinemaYearBadge.textContent = movie.release_year ? `· ${movie.release_year}` : '';
  cinemaCredits.textContent = `Directed by ${movie.director || 'Cinema Feature'} · ${movie.studio || 'Studio'}`;

  chapterCountDisplay.textContent = (movie.scenes || []).length;
  renderChapterBar(movie.scenes || [], movie.duration || 6600);
  renderChapterDrawer(movie.scenes || []);

  cinemaFavBtn.textContent = state.watchlist.includes(movie.id) ? '★ Watchlisted' : '★ Add to Watchlist';
  cinemaFavBtn.onclick = () => {
    toggleWatchlist(movie.id);
    cinemaFavBtn.textContent = state.watchlist.includes(movie.id) ? '★ Watchlisted' : '★ Add to Watchlist';
  };

  cinemaModal.classList.remove('hidden');

  if (seekSeconds > 0) {
    cinemaVideo.addEventListener('loadedmetadata', () => {
      cinemaVideo.currentTime = seekSeconds;
    }, { once: true });
  }

  cinemaVideo.play().catch(() => {});
}

function renderChapterBar(scenes, totalDur) {
  chapterBar.innerHTML = '';
  if (scenes.length === 0) return;

  scenes.forEach(sc => {
    const seg = document.createElement('div');
    seg.className = 'chapter-segment';
    seg.title = `${sc.title} (${Math.floor(sc.start_time / 60)}m)`;
    seg.onclick = () => {
      cinemaVideo.currentTime = sc.start_time;
    };
    chapterBar.appendChild(seg);
  });
}

function renderChapterDrawer(scenes) {
  drawerScenesList.innerHTML = scenes.map(sc => `
    <div class="scene-tile" onclick="cinemaVideo.currentTime = ${sc.start_time}">
      <div class="scene-tile-num">Chapter ${sc.scene_number}</div>
      <div class="scene-tile-title">${sc.title}</div>
      <div class="scene-tile-time">${Math.floor(sc.start_time / 60)}m - ${Math.floor(sc.end_time / 60)}m</div>
    </div>
  `).join('');
}

function closePlayer() {
  cinemaVideo.pause();
  cinemaVideo.src = '';
  cinemaModal.classList.add('hidden');
  chapterDrawer.classList.add('hidden');
}

// 3D Box-Art Controller
async function openBoxArt(slug) {
  const movie = (await API.getMovieBySlug(slug)) || (await API.getGapMovie(slug));
  if (!movie) return;

  boxArtTitle.textContent = movie.title;
  boxFrontImg.src = movie.poster_image || `/api/gap/poster/${movie.slug}`;
  backBoxMovieTitle.textContent = movie.title;
  backBoxRating.textContent = `★ ${movie.rating || 8.5}/10`;
  backBoxRuntime.textContent = `${Math.floor((movie.duration || 6600) / 60)} min`;
  backBoxStudio.textContent = movie.studio || 'Theatrical Feature';
  backBoxSynopsis.textContent = movie.synopsis || 'Feature film presentation.';
  backBoxCast.textContent = (movie.cast || []).map(p => p.name).join(', ') || 'Ensemble Cast';

  boxPlayNowBtn.onclick = () => {
    boxArtModal.classList.add('hidden');
    playMovie(movie.slug);
  };

  const defaultSide = state.serverConfig?.gallery?.defaultBoxView || 'front';
  boxFlipper.classList.toggle('flipped', defaultSide === 'back');
  document.querySelectorAll('.box-tab').forEach(b => b.classList.toggle('active', b.dataset.side === defaultSide));
  boxArtModal.classList.remove('hidden');
}

function toggleWatchlist(id) {
  const idx = state.watchlist.indexOf(id);
  if (idx > -1) {
    state.watchlist.splice(idx, 1);
    showToast('Removed from Watchlist');
  } else {
    state.watchlist.push(id);
    showToast('Added to Watchlist ★');
  }
  localStorage.setItem('cv_watchlist', JSON.stringify(state.watchlist));
}

// Settings State & Helpers
function renderStoragePathsInModal(paths = []) {
  if (!storagePathsList) return;
  if (paths.length === 0) {
    storagePathsList.innerHTML = '<div style="padding: 0.75rem; color: var(--text-dim); font-size: 0.85rem;">No storage volumes configured. Add a folder below.</div>';
    return;
  }

  storagePathsList.innerHTML = paths.map((p, idx) => `
    <div class="path-item">
      <div class="path-item-info">
        <span class="path-item-name">${p.name || 'Media Volume'}</span>
        <span class="path-item-dir">${p.path}</span>
      </div>
      <div class="path-item-actions">
        <button type="button" class="path-action-btn ${p.watch ? 'is-enabled' : ''}" onclick="app.toggleStorageWatch(${idx})">
          ${p.watch ? 'Auto-Watch: ON' : 'Auto-Watch: OFF'}
        </button>
        <button type="button" class="path-action-btn ${p.enabled ? 'is-enabled' : ''}" onclick="app.toggleStorageEnabled(${idx})">
          ${p.enabled ? 'ACTIVE' : 'DISABLED'}
        </button>
        <button type="button" class="path-action-btn" onclick="app.removeStoragePath(${idx})" title="Remove Volume">&times;</button>
      </div>
    </div>
  `).join('');
}

function toggleStorageEnabled(index) {
  if (!state.serverConfig || !Array.isArray(state.serverConfig.mediaPaths)) return;
  const item = state.serverConfig.mediaPaths[index];
  if (!item) return;
  item.enabled = !item.enabled;
  renderStoragePathsInModal(state.serverConfig.mediaPaths);
}

function toggleStorageWatch(index) {
  if (!state.serverConfig || !Array.isArray(state.serverConfig.mediaPaths)) return;
  const item = state.serverConfig.mediaPaths[index];
  if (!item) return;
  item.watch = !item.watch;
  renderStoragePathsInModal(state.serverConfig.mediaPaths);
}

function removeStoragePath(index) {
  if (!state.serverConfig || !Array.isArray(state.serverConfig.mediaPaths)) return;
  state.serverConfig.mediaPaths.splice(index, 1);
  renderStoragePathsInModal(state.serverConfig.mediaPaths);
}

function applyBrandingFromConfig(cfg) {
  const brandTitleEl = document.querySelector('.brand-title');
  const brandSubtitleEl = document.querySelector('.brand-subtitle');
  if (brandTitleEl && cfg?.gallery?.name) brandTitleEl.textContent = cfg.gallery.name;
  if (brandSubtitleEl && cfg?.gallery?.tagline) brandSubtitleEl.textContent = cfg.gallery.tagline;
}

function syncSettingsControlsFromConfig(cfg) {
  if (!cfg) return;
  renderStoragePathsInModal(cfg.mediaPaths || []);

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el && val !== undefined) el.value = String(val);
  };
  const setCheck = (id, val) => {
    const el = document.getElementById(id);
    if (el && val !== undefined) el.checked = Boolean(val);
  };

  setVal('settingDateFormat', cfg.gallery?.dateFormat || 'YYYY');
  setVal('settingChapterCount', cfg.scanner?.defaultChapterCount || 6);
  setCheck('settingParseNfo', cfg.scanner?.nfoParsing ?? true);
  setCheck('settingAutoChapters', cfg.scanner?.extractChapters ?? true);

  setCheck('settingProviderAlgolia', cfg.providers?.gammaAlgolia ?? true);
  setCheck('settingProviderProject1', cfg.providers?.project1Service ?? true);
  setCheck('settingProviderStash', cfg.providers?.stashDbGraphql ?? true);

  setVal('settingBrandName', cfg.gallery?.name || 'CINEMAVAULT');
  setVal('settingBrandTagline', cfg.gallery?.tagline || 'THEATRICAL ARCHIVE');
  setVal('settingDefaultBoxView', cfg.gallery?.defaultBoxView || 'front');
  setVal('settingDefaultSort', state.sortOrder || cfg.gallery?.defaultSort || 'release_date');

  setVal('settingAiProvider', cfg.ai?.executionProvider || 'directml');
  setVal('settingMaxWorkers', cfg.ai?.maxWorkers || 4);
  setVal('settingFfmpegQuality', cfg.ai?.ffmpegQuality || '80');
  setCheck('settingAiCast', cfg.ai?.sceneCastRecognition ?? true);
  setCheck('settingFaststart', cfg.ai?.faststartValidation ?? true);

  document.querySelectorAll('#themeCardsContainer .theme-option-card').forEach(card => {
    card.classList.toggle('active', card.dataset.themeVal === state.theme);
  });
}

async function openSettings() {
  try {
    const [config, stats, scanStatus] = await Promise.all([
      API.getConfig(),
      API.getStats(),
      API.getScanStatus()
    ]);
    state.serverConfig = config;
    syncSettingsControlsFromConfig(config);

    const setStat = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setStat('statVaultMovies', stats.movieCount || 0);
    setStat('statMissingMovies', stats.gapSummary?.missingCount ?? 0);
    setStat('statTotalScenes', stats.sceneCount || 0);
    setStat('statTotalPerformers', stats.performerCount || 0);
    const activeW = scanStatus?.queue?.active || 0;
    const pendingW = scanStatus?.queue?.pending || 0;
    setStat('statWorkerQueue', activeW > 0 || pendingW > 0 ? `${activeW} Active / ${pendingW} Queued` : 'Idle (Ready)');

    const scanInd = document.getElementById('scanStatusIndicator');
    if (scanInd && scanStatus?.lastScan?.completedAt) {
      scanInd.textContent = `Last scan: ${scanStatus.lastScan.totalAdded || 0} added (${scanStatus.lastScan.durationMs || 0}ms)`;
    }
  } catch (err) {}
  applyThemeAndToggleState();
  settingsModal.classList.remove('hidden');
}

window.app = {
  playMovie,
  openBoxArt,
  openMissingMovieModal,
  toggleWatchlist,
  setScope,
  setSortOrder,
  toggleStorageEnabled,
  toggleStorageWatch,
  removeStoragePath
};

window.addEventListener('hashchange', renderRoute);
window.addEventListener('DOMContentLoaded', async () => {
  applyThemeAndToggleState();
  try {
    const cfg = await API.getConfig();
    state.serverConfig = cfg;
    applyBrandingFromConfig(cfg);
  } catch (_) {}
  renderRoute();

  // Header Missing Movies Toggle
  if (toggleMissingBtn) {
    toggleMissingBtn.addEventListener('click', () => {
      state.showMissing = !state.showMissing;
      localStorage.setItem('cv_show_missing', String(state.showMissing));
      if (!state.showMissing && state.scope === 'missing') {
        state.scope = 'vault';
        localStorage.setItem('cv_scope', 'vault');
      } else if (state.showMissing && state.scope === 'vault') {
        state.scope = 'complete';
        localStorage.setItem('cv_scope', 'complete');
      }
      applyThemeAndToggleState();
      showToast(`Missing Filmography Gaps: ${state.showMissing ? 'ON' : 'OFF'}`);
      renderRoute();
    });
  }

  // Search
  globalSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim();
    if (state.route === 'movies' || state.route === 'cast' || state.route === 'home') renderRoute();
  });
  globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') window.location.hash = '#/movies';
  });

  // Modal close handlers
  closeCinemaBtn.addEventListener('click', closePlayer);
  cinemaModal.addEventListener('click', (e) => {
    if (e.target === cinemaModal) closePlayer();
  });

  toggleChaptersBtn.addEventListener('click', () => {
    chapterDrawer.classList.toggle('hidden');
  });
  closeDrawerBtn.addEventListener('click', () => {
    chapterDrawer.classList.add('hidden');
  });

  closeBoxArtBtn.addEventListener('click', () => boxArtModal.classList.add('hidden'));
  boxArtModal.addEventListener('click', (e) => {
    if (e.target === boxArtModal) boxArtModal.classList.add('hidden');
  });

  if (closeMissingModalBtn) {
    closeMissingModalBtn.addEventListener('click', () => missingMovieModal.classList.add('hidden'));
  }
  if (missingMovieModal) {
    missingMovieModal.addEventListener('click', (e) => {
      if (e.target === missingMovieModal) missingMovieModal.classList.add('hidden');
    });
  }

  // 3D Box Flipper Tabs
  document.querySelectorAll('.box-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.box-tab').forEach(b => b.classList.remove('active'));
      tab.classList.add('active');
      const side = tab.dataset.side;
      if (side === 'back') boxFlipper.classList.add('flipped');
      else boxFlipper.classList.remove('flipped');
    });
  });

  openSettingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', () => settingsModal.classList.add('hidden'));
  const cancelSettingsBtn = document.getElementById('cancelSettingsBtn');
  if (cancelSettingsBtn) {
    cancelSettingsBtn.addEventListener('click', () => settingsModal.classList.add('hidden'));
  }
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) settingsModal.classList.add('hidden');
  });

  // Add Storage Volume Handler
  const addPathBtn = document.getElementById('addPathBtn');
  if (addPathBtn) {
    addPathBtn.addEventListener('click', () => {
      const labelEl = document.getElementById('newPathLabel');
      const dirEl = document.getElementById('newPathDir');
      const name = (labelEl?.value || '').trim() || 'Custom Film Volume';
      const dir = (dirEl?.value || '').trim();
      if (!dir) {
        showToast('Please enter a directory path for the storage volume.');
        return;
      }
      if (!state.serverConfig) state.serverConfig = { mediaPaths: [] };
      if (!Array.isArray(state.serverConfig.mediaPaths)) state.serverConfig.mediaPaths = [];
      state.serverConfig.mediaPaths.push({
        id: `vol-${Date.now()}`,
        name,
        path: dir,
        watch: true,
        enabled: true
      });
      if (labelEl) labelEl.value = '';
      if (dirEl) dirEl.value = '';
      renderStoragePathsInModal(state.serverConfig.mediaPaths);
      showToast(`Added storage volume "${name}". Click Save Settings to persist.`);
    });
  }

  // Live Provider Diagnostic Lookup Handler
  const providerTestBtn = document.getElementById('providerTestBtn');
  if (providerTestBtn) {
    providerTestBtn.addEventListener('click', async () => {
      const q = (document.getElementById('providerTestInput')?.value || '').trim();
      const resultEl = document.getElementById('providerTestResult');
      if (resultEl) resultEl.textContent = `Querying Gamma Algolia, Project1Service, and Official Catalog for "${q || 'all'}"...`;
      providerTestBtn.disabled = true;
      try {
        const res = await API.searchProviders(q);
        const count = (res.results || []).length;
        const titles = (res.results || []).slice(0, 4).map(r => `${r.title} (${r.release_year || 2020})`).join(' · ');
        if (resultEl) {
          resultEl.innerHTML = `<strong>${count} Matches Found</strong> (Catalog: ${res.providers?.officialCatalog || 0}, Algolia: ${res.providers?.gammaAlgolia || 0}, Project1: ${res.providers?.project1Service || 0})${titles ? `<br><span style="color: var(--accent-gold);">${titles}</span>` : ''}`;
        }
      } catch (err) {
        if (resultEl) resultEl.textContent = 'Provider query failed.';
      }
      providerTestBtn.disabled = false;
    });
  }

  // Theme Option Cards Live Selection
  document.querySelectorAll('#themeCardsContainer .theme-option-card').forEach(card => {
    card.addEventListener('click', () => {
      const val = card.dataset.themeVal || 'theme-gold';
      state.theme = val;
      if (settingTheme) settingTheme.value = val;
      document.querySelectorAll('#themeCardsContainer .theme-option-card').forEach(c => {
        c.classList.toggle('active', c.dataset.themeVal === val);
      });
      applyThemeAndToggleState();
    });
  });

  // Reset Settings to Defaults
  const resetSettingsBtn = document.getElementById('resetSettingsBtn');
  if (resetSettingsBtn) {
    resetSettingsBtn.addEventListener('click', async () => {
      const res = await API.resetConfig();
      if (res && res.config) {
        state.serverConfig = res.config;
        state.theme = res.config.gallery?.theme || 'theme-gold';
        state.showMissing = res.config.gallery?.showMissingGaps ?? true;
        state.hoverScrubber = res.config.gallery?.hoverScrubber ?? true;
        state.sortOrder = res.config.gallery?.defaultSort || 'release_date';
        localStorage.setItem('cv_theme', state.theme);
        localStorage.setItem('cv_show_missing', String(state.showMissing));
        localStorage.setItem('cv_hover_scrubber', String(state.hoverScrubber));
        localStorage.setItem('cv_sort_order', state.sortOrder);
        applyBrandingFromConfig(res.config);
        syncSettingsControlsFromConfig(res.config);
        applyThemeAndToggleState();
        showToast('Restored default CinemaVault configuration.');
        renderRoute();
      }
    });
  }

  // Save Settings
  if (saveSettingsBtn) {
    saveSettingsBtn.addEventListener('click', async () => {
      if (settingTheme) {
        state.theme = settingTheme.value;
        localStorage.setItem('cv_theme', state.theme);
      }
      if (settingShowMissing) {
        state.showMissing = settingShowMissing.checked;
        localStorage.setItem('cv_show_missing', String(state.showMissing));
      }
      if (settingHoverScrubber) {
        state.hoverScrubber = settingHoverScrubber.checked;
        localStorage.setItem('cv_hover_scrubber', String(state.hoverScrubber));
      }
      const defaultSortEl = document.getElementById('settingDefaultSort');
      if (defaultSortEl) {
        state.sortOrder = defaultSortEl.value;
        localStorage.setItem('cv_sort_order', state.sortOrder);
      }

      const updatedConfig = {
        ...(state.serverConfig || {}),
        mediaPaths: state.serverConfig?.mediaPaths || [],
        gallery: {
          ...(state.serverConfig?.gallery || {}),
          name: (document.getElementById('settingBrandName')?.value || 'CINEMAVAULT').trim(),
          tagline: (document.getElementById('settingBrandTagline')?.value || 'THEATRICAL ARCHIVE').trim(),
          theme: state.theme,
          defaultBoxView: document.getElementById('settingDefaultBoxView')?.value || 'front',
          dateFormat: document.getElementById('settingDateFormat')?.value || 'YYYY',
          defaultSort: state.sortOrder,
          showMissingGaps: state.showMissing,
          hoverScrubber: state.hoverScrubber
        },
        scanner: {
          ...(state.serverConfig?.scanner || {}),
          nfoParsing: document.getElementById('settingParseNfo')?.checked ?? true,
          extractChapters: document.getElementById('settingAutoChapters')?.checked ?? true,
          defaultChapterCount: parseInt(document.getElementById('settingChapterCount')?.value || '6', 10)
        },
        providers: {
          gammaAlgolia: document.getElementById('settingProviderAlgolia')?.checked ?? true,
          project1Service: document.getElementById('settingProviderProject1')?.checked ?? true,
          stashDbGraphql: document.getElementById('settingProviderStash')?.checked ?? true,
          tmdbEnrichment: true
        },
        ai: {
          executionProvider: document.getElementById('settingAiProvider')?.value || 'directml',
          maxWorkers: parseInt(document.getElementById('settingMaxWorkers')?.value || '4', 10),
          ffmpegQuality: document.getElementById('settingFfmpegQuality')?.value || '80',
          sceneCastRecognition: document.getElementById('settingAiCast')?.checked ?? true,
          faststartValidation: document.getElementById('settingFaststart')?.checked ?? true
        }
      };

      const saved = await API.saveConfig(updatedConfig);
      if (saved && saved.config) {
        state.serverConfig = saved.config;
        applyBrandingFromConfig(saved.config);
      }
      applyThemeAndToggleState();
      settingsModal.classList.add('hidden');
      showToast('CinemaVault configuration & preferences saved.');
      renderRoute();
    });
  }

  // Settings tabs
  document.querySelectorAll('.settings-tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.settings-tabs .tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });

  // Scan Triggers
  triggerScanBtn.addEventListener('click', async () => {
    showToast('Starting feature films scanner...');
    triggerScanBtn.disabled = true;
    const res = await API.triggerScan();
    triggerScanBtn.disabled = false;
    const scanInd = document.getElementById('scanStatusIndicator');
    if (scanInd) scanInd.textContent = `Scan complete: ${res.totalAdded || 0} added, ${res.totalSkipped || 0} skipped (${res.durationMs || 0}ms)`;
    showToast(`Scan completed: added ${res.totalAdded || 0} movies.`);
    renderRoute();
  });

  recreateDbBtn.addEventListener('click', async () => {
    if (!state.recreatePending) {
      state.recreatePending = true;
      recreateDbBtn.textContent = 'Click Again to Confirm Clean Reset';
      setTimeout(() => {
        state.recreatePending = false;
        recreateDbBtn.textContent = 'Recreate Clean Database';
      }, 4000);
      return;
    }
    state.recreatePending = false;
    recreateDbBtn.textContent = 'Recreate Clean Database';
    showToast('Recreating database...');
    recreateDbBtn.disabled = true;
    await API.recreateDatabase();
    recreateDbBtn.disabled = false;
    showToast('Clean database recreated successfully.');
    renderRoute();
  });
});
