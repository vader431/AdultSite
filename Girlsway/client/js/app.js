/**
 * Girlsway Cinema Vault Application & Router
 */

// State
const state = {
  route: 'home',
  currentSlug: null,
  searchQuery: '',
  favorites: JSON.parse(localStorage.getItem('girlsway_favs') || '[]'),
  modelFavorites: JSON.parse(localStorage.getItem('girlsway_model_favs') || '[]'),
  currentModelSets: [],
  currentModelFilter: 'all',
  currentModelSort: 'newest',
  currentVideoQueue: [],
  currentVideoIdx: -1
};

// DOM Elements
const viewContainer = document.getElementById('viewContainer');
const globalSearch = document.getElementById('globalSearch');
const cinemaModal = document.getElementById('cinemaModal');
const cinemaVideo = document.getElementById('cinemaVideo');
const cinemaTitle = document.getElementById('cinemaTitle');
const cinemaCast = document.getElementById('cinemaCast');
const cinemaResBadge = document.getElementById('cinemaResBadge');
const cinemaSeriesBadge = document.getElementById('cinemaSeriesBadge');
const cinemaNextBtn = document.getElementById('cinemaNextEpisodeBtn');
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

// Toast helper
function showToast(msg, duration = 3000) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  setTimeout(() => toastEl.classList.add('hidden'), duration);
}

// Router
function parseRoute() {
  const hash = window.location.hash.slice(1) || '/';
  const parts = hash.split('/').filter(Boolean);
  
  if (parts.length === 0) {
    return { route: 'home', param: null };
  }
  if (parts[0] === 'sets') {
    return { route: 'sets', param: parts[1] || null };
  }
  if (parts[0] === 'pairings') {
    return { route: 'pairings', param: parts[1] || null };
  }
  if (parts[0] === 'series') {
    return { route: 'series', param: parts[1] || null };
  }
  if (parts[0] === 'models') {
    return { route: 'models', param: parts[1] || null };
  }
  if (parts[0] === 'favorites') {
    return { route: 'favorites', param: null };
  }
  return { route: 'home', param: null };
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
  const { route, param } = parseRoute();
  state.route = route;
  state.currentSlug = param;

  // Update header nav active state
  document.querySelectorAll('.vault-nav .nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.route === route);
  });

  if (route === 'home') {
    await renderHome();
  } else if (route === 'sets') {
    if (param) await renderSetDetail(param);
    else await renderSetsList();
  } else if (route === 'pairings') {
    await renderPairings();
  } else if (route === 'series') {
    await renderSeries();
  } else if (route === 'models') {
    if (param) await renderModelDetail(param);
    else await renderModelsList();
  } else if (route === 'favorites') {
    await renderFavorites();
  }
}

// Views
async function renderHome() {
  viewContainer.innerHTML = '<div class="loading">Loading cinema archive...</div>';
  const [setsData, pairingsData, seriesData] = await Promise.all([
    API.getSets({ limit: 12 }),
    API.getPairings({ limit: 6 }),
    API.getSeries()
  ]);

  const featured = setsData.sets[0] || null;
  let heroHtml = '';
  if (featured) {
    heroHtml = `
      <div class="hero-banner" style="background-image: linear-gradient(180deg, rgba(19, 15, 36, 0.4) 0%, rgba(10, 8, 18, 0.95) 100%), url('${featured.cover_image || ''}')">
        <div class="hero-tagline">✨ FEATURED CINEMATIC RELEASE</div>
        <h1 class="hero-title">${featured.title}</h1>
        <div class="hero-meta">
          <span>Directed by ${featured.director || 'Bree Mills'}</span>
          <span>•</span>
          <span>${featured.resolution || '1080p Full HD'}</span>
          <span>•</span>
          <span>★ ${featured.rating || 9.5} / 10</span>
        </div>
        <div class="hero-actions">
          <button class="btn btn-primary" onclick="app.playSet('${featured.slug}')">▶ Watch Film</button>
          <a href="#/sets/${featured.slug}" class="btn btn-secondary">Scene Details</a>
        </div>
      </div>
    `;
  }

  const recentSetsHtml = setsData.sets.map(s => renderMediaCard(s)).join('');
  const pairingsHtml = pairingsData.map(p => renderPairingCard(p)).join('');
  const seriesHtml = seriesData.slice(0, 4).map(sr => renderSeriesCard(sr)).join('');

  viewContainer.innerHTML = `
    ${heroHtml}
    
    <div class="section-header">
      <h2 class="section-title">Latest Romantic Releases</h2>
      <a href="#/sets" class="section-link">View All Releases &rarr;</a>
    </div>
    <div class="cards-grid">${recentSetsHtml}</div>

    <div class="section-header">
      <h2 class="section-title">Duo & Co-Star Chemistry Matrix</h2>
      <a href="#/pairings" class="section-link">Full Matrix &rarr;</a>
    </div>
    <div class="cards-grid">${pairingsHtml}</div>

    ${seriesData.length > 0 ? `
      <div class="section-header">
        <h2 class="section-title">Episodic Series & Story Arcs</h2>
        <a href="#/series" class="section-link">All Series &rarr;</a>
      </div>
      <div class="cards-grid">${seriesHtml}</div>
    ` : ''}
  `;

  initHoverScrubbers();
}

async function renderSetsList() {
  viewContainer.innerHTML = '<div class="loading">Loading films...</div>';
  const data = await API.getSets({ search: state.searchQuery, limit: 100 });
  
  viewContainer.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Cinema Releases (${data.total})</h2>
    </div>
    <div class="cards-grid">
      ${data.sets.map(s => renderMediaCard(s)).join('')}
    </div>
  `;

  initHoverScrubbers();
}

async function renderSetDetail(slug) {
  const set = await API.getSetBySlug(slug);
  if (!set) {
    viewContainer.innerHTML = '<p>Film not found.</p>';
    return;
  }

  viewContainer.innerHTML = `
    <div class="hero-banner" style="background-image: linear-gradient(180deg, rgba(19, 15, 36, 0.4) 0%, rgba(10, 8, 18, 0.95) 100%), url('${set.cover_image || ''}')">
      <div class="hero-tagline">${set.series_title ? `SERIES: ${set.series_title} (Ep ${set.episode_number || 1})` : 'ROMANTIC CINEMA'}</div>
      <h1 class="hero-title">${set.title}</h1>
      <div class="hero-meta">
        <span>Directed by ${set.director || 'Bree Mills'}</span>
        <span>•</span>
        <span>${set.resolution || '1080p Full HD'}</span>
        <span>•</span>
        <span>Release: ${set.release_date || 'N/A'}</span>
      </div>
      <div class="hero-actions">
        <button class="btn btn-primary" onclick="app.playSet('${set.slug}')">▶ Stream Video</button>
        <button class="btn btn-secondary" onclick="app.toggleFavorite('${set.id}')">★ ${state.favorites.includes(set.id) ? 'Favorited' : 'Add to Favorites'}</button>
      </div>
    </div>

    <div style="margin-top: 2rem;">
      <h3 style="font-family: var(--font-editorial); margin-bottom: 0.5rem;">Performers</h3>
      <div style="display: flex; gap: 1rem; margin-bottom: 2rem;">
        ${(set.models || []).map(m => `
          <a href="#/models/${m.slug}" style="display: flex; align-items: center; gap: 0.75rem; background: var(--bg-surface); padding: 0.5rem 1rem; border-radius: var(--radius-full); border: 1px solid var(--border-color);">
            <span style="font-weight: 600;">${m.name}</span>
          </a>
        `).join('')}
      </div>

      <h3 style="font-family: var(--font-editorial); margin-bottom: 0.5rem;">Synopsis</h3>
      <p style="color: var(--text-muted); max-width: 800px; line-height: 1.6;">${set.description || 'No description provided.'}</p>
    </div>
  `;
}

async function renderPairings() {
  viewContainer.innerHTML = '<div class="loading">Loading chemistry matrix...</div>';
  const pairings = await API.getPairings({ limit: 60 });
  
  viewContainer.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">Duo & Co-Star Chemistry Matrix</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Performer pairings ranked by shared scene volume and romantic on-screen synergy.</p>
      </div>
    </div>
    <div class="cards-grid">
      ${pairings.map(p => renderPairingCard(p)).join('')}
    </div>
  `;
}

async function renderSeries() {
  viewContainer.innerHTML = '<div class="loading">Loading series...</div>';
  const series = await API.getSeries();
  
  viewContainer.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">Episodic Series & Story Arcs</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Multi-part romantic narratives and episodic collections.</p>
      </div>
    </div>
    <div class="cards-grid">
      ${series.map(sr => renderSeriesCard(sr)).join('')}
    </div>
  `;
}

async function renderModelsList() {
  viewContainer.innerHTML = '<div class="loading">Loading starlets...</div>';
  const data = await API.getModels({ search: state.searchQuery, limit: 100 });
  const modelsList = Array.isArray(data) ? data : (data?.models || []);
  const total = data?.total ?? modelsList.length;
  
  viewContainer.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Featured Starlets (${total})</h2>
    </div>
    <div class="cards-grid">
      ${modelsList.map(m => `
        <a href="#/models/${m.slug}" class="media-card" style="text-align: center; padding: 2rem 1.5rem;">
          <div class="avatar-circle" style="width: 100px; height: 100px; margin: 0 auto 1rem auto; font-size: 2rem;">
            ${(m.name || 'S').charAt(0)}
          </div>
          <h3 style="font-family: var(--font-editorial); font-size: 1.25rem; margin-bottom: 0.25rem;">${m.name}</h3>
          <span style="color: var(--accent-rose); font-size: 0.85rem; font-weight: 600;">${m.set_count || 0} Releases</span>
        </a>
      `).join('')}
    </div>
  `;
}

async function renderModelDetail(slug) {
  viewContainer.innerHTML = `
    <div style="text-align: center; padding: 4rem 2rem;">
      <div style="width: 44px; height: 44px; border: 3px solid var(--accent-mauve); border-top-color: transparent; border-radius: 50%; margin: 0 auto 1.5rem auto; animation: spin 0.8s linear infinite;"></div>
      <p style="color: var(--text-muted); font-size: 0.95rem; font-family: var(--font-editorial);">Accessing cinema archive for starlet dossier...</p>
    </div>
  `;

  const model = await API.getModelBySlug(slug);
  if (!model) {
    viewContainer.innerHTML = `
      <div style="text-align: center; padding: 5rem 2rem;">
        <h2 style="font-family: var(--font-editorial); margin-bottom: 0.5rem; font-size: 2rem;">Starlet Dossier Not Found</h2>
        <p style="color: var(--text-muted); margin-bottom: 1.5rem;">The requested performer profile could not be located in the vault records.</p>
        <a href="#/models" class="btn btn-primary">Browse All Starlets</a>
      </div>
    `;
    return;
  }

  const stats = model.stats || {};
  const sets = model.sets || [];
  const coStars = model.frequentCoStars || [];
  const series = model.seriesAppearances || [];
  const otherModels = model.otherModels || [];
  const officialScenes = model.officialScenes || [];
  const isFavorite = state.modelFavorites.includes(model.id);

  // Top featured scene for hero spotlight
  const featuredSet = sets[0] || null;

  // Bio / narrative description
  const narrativeQuote = model.bio || `${model.name} is a celebrated starlet of narrative romance cinema, known for profound on-screen vulnerability, electric chemistry, and unforgettable collaborative scenes under the direction of Bree Mills.`;

  // Hero section
  const heroHtml = `
    <div class="performer-hero-card">
      <div class="performer-hero-split">
        <div class="performer-identity">
          <div class="performer-avatar-large">
            <img src="${model.avatar_url || ''}" alt="${model.name}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" loading="lazy">
            <div class="performer-avatar-fallback" style="display: none;">${(model.name || 'S').charAt(0)}</div>
          </div>
          <div class="performer-text-block">
            <div class="performer-kicker">GIRLSWAY ARTIST PROFILE · NARRATIVE ROMANCE MUSE</div>
            <h1 class="performer-name">${model.name}</h1>
            <div class="performer-meta-strip">
              <span>${model.country || 'International'}</span>
              <span class="meta-dot">·</span>
              <span>★ ${stats.avgRating || 9.5} / 10 Rating</span>
              <span class="meta-dot">·</span>
              <span>${stats.formattedDuration || '3h 40m'} Screen Time</span>
              <span class="meta-dot">·</span>
              <span>Directed by Bree Mills</span>
            </div>
            <p class="performer-quote">${narrativeQuote}</p>
            <div class="performer-actions">
              <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerCvModal('${model.slug}', 'comp-card')" title="Generate Girlsway Starlet Talent CV & Comp Card">
                📄 Starlet CV / Comp Card
              </button>
              <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerIdCardModal('${model.slug}')" title="Generate Studio VIP ID Card & Work Pass" style="border-color:rgba(0,229,255,0.35); color:#38bdf8;">
                🪪 Studio ID Card
              </button>
              <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerCertificateModal('${model.slug}')" title="Generate Top Featured Hall of Fame Certificate" style="border-color:rgba(245,158,11,0.45); color:#fbbf24;">
                🏆 Award Certificate
              </button>
              <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerMagazineModal('${model.slug}')" title="Generate Luxury Editorial Magazine Cover & Spread" style="border-color:rgba(244,63,94,0.45); color:#fb7185;">
                📰 Magazine Cover
              </button>
              <button id="modelFavBtn" class="${isFavorite ? 'btn btn-primary' : 'btn btn-secondary'}" onclick="app.toggleModelFavorite('${model.id}')">
                ★ ${isFavorite ? 'Favorited Starlet' : 'Add to Favorites'}
              </button>
              <a href="#releases-anchor" class="btn btn-secondary" onclick="document.getElementById('releases-anchor')?.scrollIntoView({ behavior: 'smooth' }); return false;">
                Browse Filmography (${sets.length})
              </a>
              ${coStars.length > 0 ? `
                <a href="#chemistry-anchor" class="btn btn-secondary" onclick="document.getElementById('chemistry-anchor')?.scrollIntoView({ behavior: 'smooth' }); return false;">
                  Chemistry (${coStars.length})
                </a>
              ` : ''}
              <button class="btn btn-secondary" onclick="app.copyPerformerLink('${model.name}')" title="Copy profile URL">
                Share Profile
              </button>
            </div>
          </div>
        </div>

        ${featuredSet ? `
          <div class="performer-spotlight-card">
            <div class="spotlight-header">
              <span class="spotlight-badge-label">✨ Top Rated Release</span>
              <span style="font-size: 0.8rem; color: var(--accent-rose); font-weight: 600;">★ ${featuredSet.rating || 9.8}</span>
            </div>
            <div class="spotlight-media-wrapper" onclick="app.playSet('${featuredSet.slug}')">
              <img src="${featuredSet.cover_image || ''}" alt="${featuredSet.title}" loading="lazy">
              <div class="spotlight-play-overlay">
                <div class="play-circle">▶</div>
              </div>
            </div>
            <div class="spotlight-info">
              <h3 class="spotlight-title">${featuredSet.title}</h3>
              <div class="spotlight-meta">
                ${featuredSet.series_title ? `Series: ${featuredSet.series_title} • ` : ''}${featuredSet.resolution || '4K UHD'} • ${Math.round((featuredSet.video_duration || 1800) / 60)} mins
              </div>
              <p class="spotlight-synopsis">${featuredSet.description || 'Emotional cinematic romance release directed by Bree Mills.'}</p>
            </div>
            <button class="btn btn-primary" onclick="app.playSet('${featuredSet.slug}')" style="width: 100%;">
              ▶ Watch Featured Film
            </button>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  // Tabular KPI metrics
  const metricsHtml = `
    <div class="performer-metrics-grid">
      <div class="profile-metric-card">
        <span class="metric-label">Cinema Releases</span>
        <span class="metric-value">${stats.totalSets || sets.length}</span>
        <span class="metric-subtext">Vault catalog films</span>
      </div>
      <div class="profile-metric-card">
        <span class="metric-label">Screen Duration</span>
        <span class="metric-value">${stats.formattedDuration || '2h 45m'}</span>
        <span class="metric-subtext">Total runtime on film</span>
      </div>
      <div class="profile-metric-card">
        <span class="metric-label">Chemistry Synergy</span>
        <span class="metric-value">★ ${stats.avgRating || 9.5}</span>
        <span class="metric-subtext">Critical romance index</span>
      </div>
      <div class="profile-metric-card">
        <span class="metric-label">Top Co-Star Synergy</span>
        <span class="metric-value" style="font-size: 1.35rem; line-height: 2.2rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
          ${stats.topPairing ? stats.topPairing : 'Ensemble Cast'}
        </span>
        <span class="metric-subtext">${stats.topPairing ? `★ ${stats.topPairingScore || 9.8} Synergy Score` : 'Collaborative cast'}</span>
      </div>
    </div>
  `;

  // Bento: Artistic Profile & Dossier
  const bentoHtml = `
    <div class="performer-bento">
      <div class="bento-card">
        <h3 class="bento-title">
          <span>Artistic Profile & Performance Philosophy</span>
          <span style="font-size: 0.8rem; color: var(--accent-rose); font-weight: 500;">Director: Bree Mills</span>
        </h3>
        <p class="bio-prose">${narrativeQuote}</p>
        <p class="bio-prose">Across her releases in the GirlsWay and Sweetheart Video archives, ${model.name} exemplifies deliberate storytelling, nuanced pacing, and genuine intimacy. Each performance builds on conversational subtext and magnetic duo chemistry rather than formulaic pacing.</p>
        
        <div class="bio-highlights">
          <div class="highlight-item">
            <span class="highlight-icon">✦</span>
            <span><strong>Signature Aesthetic:</strong> Slow-burn romantic tension, heartfelt narrative dialogue, and evocative natural lighting.</span>
          </div>
          <div class="highlight-item">
            <span class="highlight-icon">✦</span>
            <span><strong>Director Collaboration:</strong> Core ensemble muse across Bree Mills' acclaimed cinematic story arcs and European romance anthologies.</span>
          </div>
          <div class="highlight-item">
            <span class="highlight-icon">✦</span>
            <span><strong>Production Standard:</strong> Shot with cinema-grade prime lenses and mastered in native 4K Ultra HD audio-visual quality.</span>
          </div>
        </div>
      </div>

      <div class="bento-card">
        <h3 class="bento-title">Performer Dossier</h3>
        <div class="dossier-list">
          <div class="dossier-row">
            <span class="dossier-term">Studio Label</span>
            <span class="dossier-val">GirlsWay & Sweetheart Video</span>
          </div>
          <div class="dossier-row">
            <span class="dossier-term">Origin & Nationality</span>
            <span class="dossier-val">${model.country || 'International'}</span>
          </div>
          <div class="dossier-row">
            <span class="dossier-term">Critical Chemistry Score</span>
            <span class="dossier-val" style="color: var(--accent-rose);">★ ${model.rating || 9.5} / 10</span>
          </div>
          <div class="dossier-row">
            <span class="dossier-term">Episodic Series Arcs</span>
            <span class="dossier-val">${stats.seriesCount || series.length} Arcs</span>
          </div>
          <div class="dossier-row">
            <span class="dossier-term">Chemistry Partners</span>
            <span class="dossier-val">${stats.coStarCount || coStars.length} Co-Stars</span>
          </div>
          <div class="dossier-row">
            <span class="dossier-term">Mastered Formats</span>
            <span class="dossier-val">4K UHD & 1080p Full HD</span>
          </div>
          <div class="dossier-row">
            <span class="dossier-term">Catalog Status</span>
            <span class="dossier-val" style="color: #34d399;">Active Vault Starlet</span>
          </div>
        </div>
      </div>
    </div>
  `;

  // Co-Star Chemistry Matrix Section
  let chemistryHtml = '';
  if (coStars.length > 0) {
    chemistryHtml = `
      <div id="chemistry-anchor">
        <div class="section-header">
          <div>
            <h2 class="section-title">Chemistry Matrix & Frequent Co-Stars</h2>
            <p style="color: var(--text-muted); font-size: 0.9rem;">Ranked by on-screen synergy, shared film volume, and romantic rapport.</p>
          </div>
          <a href="#/pairings" class="section-link">View Full Vault Matrix &rarr;</a>
        </div>
        <div class="co-star-matrix-grid">
          ${coStars.map(cs => {
            const score = cs.combined_rating || 9.7;
            const pct = Math.min(100, Math.round((score / 10) * 100));
            return `
              <div class="co-star-card">
                <div class="co-star-header">
                  <div class="co-star-avatar">
                    ${cs.name.charAt(0)}
                  </div>
                  <div class="co-star-names">
                    <h4 class="co-star-name">${cs.name}</h4>
                    <span class="co-star-relation">${cs.shared_count} Shared Release${cs.shared_count === 1 ? '' : 's'} · ${cs.country || 'International'}</span>
                  </div>
                </div>
                <div class="co-star-stats">
                  <span style="font-size: 0.8rem; color: var(--text-muted);">Synergy Score</span>
                  <span class="synergy-label">★ ${score} / 10</span>
                </div>
                <div class="chemistry-meter" style="margin-bottom: 0;">
                  <div class="chemistry-bar" style="width: ${pct}%;"></div>
                </div>
                <div class="co-star-actions">
                  <a href="#/models/${cs.slug}" class="btn btn-secondary" style="flex: 1; padding: 0.5rem 0.85rem; font-size: 0.8rem;">
                    Starlet Profile
                  </a>
                  <a href="#/sets?q=${encodeURIComponent(model.name + ' ' + cs.name)}" class="btn btn-primary" style="flex: 1; padding: 0.5rem 0.85rem; font-size: 0.8rem;">
                    Shared Scenes
                  </a>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // Episodic Series Arcs Section
  let seriesHtml = '';
  if (series.length > 0) {
    seriesHtml = `
      <div>
        <div class="section-header">
          <div>
            <h2 class="section-title">Episodic Series & Story Arcs</h2>
            <p style="color: var(--text-muted); font-size: 0.9rem;">Multi-part narrative franchises featuring ${model.name}.</p>
          </div>
          <a href="#/series" class="section-link">All Series &rarr;</a>
        </div>
        <div class="cards-grid">
          ${series.map(sr => `
            <a href="#/sets?series=${encodeURIComponent(sr.slug)}" class="series-card">
              <div class="series-body">
                <h3 class="series-title">${sr.title}</h3>
                <div class="series-meta">${sr.episode_count || 1} Episodes with ${model.name} • Directed by ${sr.director || 'Bree Mills'}</div>
                <p style="font-size: 0.85rem; color: var(--text-muted); line-height: 1.5; margin-top: 0.5rem;">${sr.description || 'Award-winning episodic romantic narrative.'}</p>
              </div>
            </a>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Filmography with Filter & Sort Controls
  const filmographyHtml = `
    <div id="releases-anchor">
      <div class="section-header">
        <div>
          <h2 class="section-title">Cinema Filmography (${sets.length})</h2>
          <p style="color: var(--text-muted); font-size: 0.9rem;">Complete collection of romantic cinema releases featuring ${model.name}.</p>
        </div>
      </div>

      <div class="filmography-filter-bar">
        <div class="segmented-group">
          <button class="segmented-btn active" data-filter="all" onclick="app.filterPerformerReleases('all')">
            All Releases (${sets.length})
          </button>
          <button class="segmented-btn" data-filter="4k" onclick="app.filterPerformerReleases('4k')">
            4K Ultra HD
          </button>
          <button class="segmented-btn" data-filter="series" onclick="app.filterPerformerReleases('series')">
            Episodic Series
          </button>
        </div>

        <div style="display: flex; align-items: center; gap: 0.75rem;">
          <span style="font-size: 0.82rem; color: var(--text-muted);">Sort By:</span>
          <select id="filmographySortSelect" class="sort-select" onchange="app.sortPerformerReleases(this.value)">
            <option value="newest">Release Date (Newest)</option>
            <option value="shoot_date">Shoot Date (Newest)</option>
            <option value="shoot_date_asc">Shoot Date (Oldest)</option>
            <option value="rating">Rating (Highest)</option>
            <option value="duration">Runtime (Longest)</option>
            <option value="title">Title (A-Z)</option>
          </select>
        </div>
      </div>

      <div id="performerSetsGrid" class="cards-grid">
        ${sets.map(s => renderMediaCard(s)).join('')}
      </div>
    </div>
  `;

  // Official GirlsWay Studio Archive Releases (Algolia Provider)
  let officialHtml = '';
  if (officialScenes.length > 0) {
    officialHtml = `
      <div>
        <div class="section-header">
          <div>
            <h2 class="section-title">Official GirlsWay Studio Archive (${officialScenes.length})</h2>
            <p style="color: var(--text-muted); font-size: 0.9rem;">Official releases, synopses, and Gamma production catalog for ${model.name}.</p>
          </div>
        </div>
        <div class="official-scenes-grid">
          ${officialScenes.map(item => `
            <div class="official-scene-card">
              <div class="official-thumb-wrapper">
                <img src="${item.cover_image || ''}" alt="${item.title}" loading="lazy" onerror="this.src='/cache/thumbs/sets/${item.id}/cover.webp'">
                <div class="official-badge">Official Archive</div>
              </div>
              <div class="official-content">
                <h4 class="official-title">${item.title}</h4>
                <div class="official-meta">
                  <span>${item.release_date || 'Catalog'}</span>
                  <span>•</span>
                  <span>Directed by ${item.director || 'Bree Mills'}</span>
                </div>
                <p class="official-synopsis">${item.description || 'Official GirlsWay cinema scene.'}</p>
                <div class="official-cast">
                  Cast: ${(item.actors || []).join(', ') || model.name}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Other Starlets Carousel / Strip
  let otherModelsHtml = '';
  if (otherModels.length > 0) {
    otherModelsHtml = `
      <div>
        <div class="section-header">
          <div>
            <h2 class="section-title">Explore More Starlets in Vault</h2>
            <p style="color: var(--text-muted); font-size: 0.9rem;">Discover other resident actresses in the GirlsWay narrative archive.</p>
          </div>
          <a href="#/models" class="section-link">All Starlets &rarr;</a>
        </div>
        <div class="starlets-strip-grid">
          ${otherModels.map(om => `
            <a href="#/models/${om.slug}" class="starlet-strip-item">
              <div class="starlet-strip-avatar">
                ${om.name.charAt(0)}
              </div>
              <span class="starlet-strip-name">${om.name}</span>
              <span class="starlet-strip-count">${om.set_count || 1} Releases</span>
            </a>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Store in state for client-side filtering and sorting
  state.currentModelSets = [...sets];
  state.currentModelFilter = 'all';
  state.currentModelSort = 'newest';

  // Assemble complete layout
  viewContainer.innerHTML = `
    <div class="performer-profile">
      ${heroHtml}
      ${metricsHtml}
      ${bentoHtml}
      ${chemistryHtml}
      ${seriesHtml}
      ${filmographyHtml}
      ${officialHtml}
      ${otherModelsHtml}
    </div>
  `;

  initHoverScrubbers();
}

async function renderFavorites() {
  if (state.favorites.length === 0) {
    viewContainer.innerHTML = `
      <div style="text-align: center; padding: 5rem 2rem;">
        <h2 style="font-family: var(--font-editorial); margin-bottom: 0.5rem;">No Favorites Saved Yet</h2>
        <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Add romantic scenes to your favorites list to easily watch them later.</p>
        <a href="#/sets" class="btn btn-primary">Browse Releases</a>
      </div>
    `;
    return;
  }

  const allSets = await API.getSets({ limit: 300 });
  const favSets = allSets.sets.filter(s => state.favorites.includes(s.id));

  viewContainer.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">My Favorite Films (${favSets.length})</h2>
    </div>
    <div class="cards-grid">
      ${favSets.map(s => renderMediaCard(s)).join('')}
    </div>
  `;

  initHoverScrubbers();
}

// Components
function renderMediaCard(s) {
  const is4k = s.resolution && /4k|2160p/i.test(s.resolution);
  return `
    <div class="media-card" data-slug="${s.slug}" onclick="app.playSet('${s.slug}')">
      <div class="card-poster-wrapper">
        <img class="card-poster" src="${s.cover_image || ''}" alt="${s.title}" loading="lazy" data-default="${s.cover_image || ''}">
        <div class="badge-res ${is4k ? 'badge-4k' : ''}">${is4k ? '4K UHD' : '1080p HD'}</div>
        <div class="scrubber-track">
          <div class="scrubber-segment" data-idx="0"></div>
          <div class="scrubber-segment" data-idx="1"></div>
          <div class="scrubber-segment" data-idx="2"></div>
          <div class="scrubber-segment" data-idx="3"></div>
          <div class="scrubber-segment" data-idx="4"></div>
        </div>
      </div>
      <div class="card-content">
        ${s.series_title ? `<div class="card-series-tag">${s.series_title} ${s.episode_number ? `#${s.episode_number}` : ''}</div>` : ''}
        <h3 class="card-title">${s.title}</h3>
        <div class="card-performers">${(s.models || []).map(m => m.name).join(' & ') || 'Romantic Feature'}</div>
        <div class="card-footer">
          <span>★ ${s.rating || 9.5}</span>
          <span>${s.release_date || '2025'}</span>
        </div>
      </div>
    </div>
  `;
}

function renderPairingCard(p) {
  const name1 = p.model1_name || p.model_a_name || 'Starlet';
  const name2 = p.model2_name || p.model_b_name || 'Starlet';
  const sceneCount = p.scene_count ?? p.shared_count ?? 1;
  const synergyScore = p.synergy_score ?? p.combined_rating ?? 9.5;
  const pct = Math.min(100, Math.round((sceneCount / 8) * 100));
  return `
    <a href="#/sets" class="pairing-card">
      <div class="pairing-avatars">
        <div class="avatar-circle">${name1.charAt(0)}</div>
        <div class="avatar-circle">${name2.charAt(0)}</div>
        <div class="pairing-heart">♥</div>
      </div>
      <div class="pairing-names">${name1} & ${name2}</div>
      <div class="pairing-scenes-count">${sceneCount} Co-Star ${sceneCount === 1 ? 'Scene' : 'Scenes'}</div>
      <div class="chemistry-meter">
        <div class="chemistry-bar" style="width: ${pct}%"></div>
      </div>
      <span style="font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.1em;">Synergy Score ${synergyScore}</span>
    </a>
  `;
}

function renderSeriesCard(sr) {
  return `
    <a href="#/sets?series=${encodeURIComponent(sr.slug)}" class="series-card">
      <div class="series-body">
        <h3 class="series-title">${sr.title}</h3>
        <div class="series-meta">${sr.episode_count || 1} Episodes • Directed by ${sr.director || 'Bree Mills'}</div>
        <p style="font-size: 0.85rem; color: var(--text-muted);">${sr.description || 'Episodic story arc release.'}</p>
      </div>
    </a>
  `;
}

// 5-Point Hover Scrubber Controller
function initHoverScrubbers() {
  document.querySelectorAll('.media-card').forEach(card => {
    const wrapper = card.querySelector('.card-poster-wrapper');
    const poster = card.querySelector('.card-poster');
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
        poster.src = `/cache/thumbs/sets/${slug}/scrub_${zone}.webp`;
      }
    });

    wrapper.addEventListener('mouseleave', () => {
      activeZone = -1;
      segments.forEach(seg => seg.classList.remove('active'));
      poster.src = poster.dataset.default || poster.src;
    });
  });
}

// Player
async function playSet(slug) {
  const set = await API.getSetBySlug(slug);
  if (!set || !set.media || set.media.length === 0) {
    showToast('Media stream not ready for this set.');
    return;
  }

  const mediaItem = set.media[0];
  cinemaVideo.src = `/video/${mediaItem.id}`;
  cinemaTitle.textContent = set.title;
  cinemaResBadge.textContent = set.resolution || '1080p Full HD';
  cinemaCast.textContent = (set.models || []).map(m => m.name).join(' & ');

  if (set.series_title) {
    cinemaSeriesBadge.textContent = `• ${set.series_title} (Ep ${set.episode_number || 1})`;
  } else {
    cinemaSeriesBadge.textContent = '';
  }

  cinemaFavBtn.textContent = state.favorites.includes(set.id) ? '★ Favorited' : '★ Add Favorite';
  cinemaFavBtn.onclick = () => {
    toggleFavorite(set.id);
    cinemaFavBtn.textContent = state.favorites.includes(set.id) ? '★ Favorited' : '★ Add Favorite';
  };

  cinemaModal.classList.remove('hidden');
  cinemaVideo.play().catch(() => {});
}

function closePlayer() {
  cinemaVideo.pause();
  cinemaVideo.src = '';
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
  localStorage.setItem('girlsway_favs', JSON.stringify(state.favorites));
}

// Settings Modal Controller
async function openSettings() {
  try {
    const config = await API.getConfig();
    renderStoragePaths(config.mediaPaths || []);
    if (config.gallery?.theme) document.getElementById('settingTheme').value = config.gallery.theme;
  } catch (err) {
    console.error('Failed to load settings:', err);
  }
  settingsModal.classList.remove('hidden');
}

function closeSettings() {
  settingsModal.classList.add('hidden');
}

function renderStoragePaths(paths) {
  storagePathsList.innerHTML = paths.map(p => `
    <div class="path-item">
      <span>${p.name} (${p.path})</span>
      <span style="color: ${p.enabled ? '#34d399' : '#f87171'}">${p.enabled ? 'ACTIVE' : 'DISABLED'}</span>
    </div>
  `).join('');
}

function toggleModelFavorite(id) {
  const idx = state.modelFavorites.indexOf(id);
  if (idx > -1) {
    state.modelFavorites.splice(idx, 1);
    showToast('Starlet removed from favorites');
  } else {
    state.modelFavorites.push(id);
    showToast('Starlet added to favorites ★');
  }
  localStorage.setItem('girlsway_model_favs', JSON.stringify(state.modelFavorites));
  const btn = document.getElementById('modelFavBtn');
  if (btn) {
    const isFav = state.modelFavorites.includes(id);
    btn.textContent = isFav ? '★ Favorited Starlet' : '★ Add to Favorites';
    btn.className = isFav ? 'btn btn-primary' : 'btn btn-secondary';
  }
}

function copyPerformerLink(name) {
  const url = window.location.href;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(() => {
      showToast(`Copied profile link for ${name}!`);
    }).catch(() => {
      showToast(`Profile: ${url}`);
    });
  } else {
    showToast(`Profile: ${url}`);
  }
}

function filterPerformerReleases(filterType) {
  state.currentModelFilter = filterType;
  document.querySelectorAll('.segmented-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === filterType);
  });
  applyPerformerReleasesFilter();
}

function sortPerformerReleases(sortType) {
  state.currentModelSort = sortType;
  applyPerformerReleasesFilter();
}

function applyPerformerReleasesFilter() {
  if (!state.currentModelSets) return;
  let filtered = [...state.currentModelSets];

  if (state.currentModelFilter === '4k') {
    filtered = filtered.filter(s => /4k|2160p/i.test(s.resolution || ''));
  } else if (state.currentModelFilter === 'series') {
    filtered = filtered.filter(s => !!s.series_title || !!s.series_id);
  }

  if (state.currentModelSort === 'newest') {
    filtered.sort((a, b) => new Date(b.release_date || 0) - new Date(a.release_date || 0));
  } else if (state.currentModelSort === 'shoot_date') {
    filtered.sort((a, b) => new Date(b.shoot_date || b.release_date || 0) - new Date(a.shoot_date || a.release_date || 0));
  } else if (state.currentModelSort === 'shoot_date_asc') {
    filtered.sort((a, b) => new Date(a.shoot_date || a.release_date || 0) - new Date(b.shoot_date || b.release_date || 0));
  } else if (state.currentModelSort === 'rating') {
    filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  } else if (state.currentModelSort === 'duration') {
    filtered.sort((a, b) => (b.video_duration || 0) - (a.video_duration || 0));
  } else if (state.currentModelSort === 'title') {
    filtered.sort((a, b) => a.title.localeCompare(b.title));
  }

  const grid = document.getElementById('performerSetsGrid');
  if (grid) {
    if (filtered.length === 0) {
      grid.innerHTML = '<p style="color: var(--text-muted); padding: 2.5rem; text-align: center; grid-column: 1 / -1; background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: var(--radius-md);">No releases match the selected filter criteria.</p>';
    } else {
      grid.innerHTML = filtered.map(s => renderMediaCard(s)).join('');
      initHoverScrubbers();
    }
  }
}

// Global App Object
window.app = {
  playSet,
  toggleFavorite,
  toggleModelFavorite,
  copyPerformerLink,
  filterPerformerReleases,
  sortPerformerReleases
};

// Event Listeners
window.addEventListener('hashchange', renderRoute);
window.addEventListener('DOMContentLoaded', () => {
  renderRoute();

  // Search
  globalSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim();
    if (state.route === 'sets' || state.route === 'models') {
      renderRoute();
    }
  });

  globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      window.location.hash = '#/sets';
    }
  });

  // Modal controls
  closeCinemaBtn.addEventListener('click', closePlayer);
  cinemaModal.addEventListener('click', (e) => {
    if (e.target === cinemaModal) closePlayer();
  });

  openSettingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', closeSettings);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettings();
  });

  // Settings tabs
  document.querySelectorAll('.settings-tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.settings-tabs .tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });

  // Scan triggers
  triggerScanBtn.addEventListener('click', async () => {
    showToast('Starting media scanner in background...');
    triggerScanBtn.disabled = true;
    const res = await API.triggerScan();
    triggerScanBtn.disabled = false;
    showToast(`Scan finished: added ${res.totalAdded || 0} films.`);
    renderRoute();
  });

  recreateDbBtn.addEventListener('click', async () => {
    if (recreateDbBtn.dataset.confirming !== 'true') {
      recreateDbBtn.dataset.confirming = 'true';
      recreateDbBtn.textContent = 'Click Again to Confirm Clean Database';
      showToast('Click Recreate again to confirm full reset');
      setTimeout(() => {
        recreateDbBtn.dataset.confirming = 'false';
        recreateDbBtn.textContent = 'Recreate Clean Database';
      }, 4000);
      return;
    }
    recreateDbBtn.dataset.confirming = 'false';
    recreateDbBtn.textContent = 'Recreating...';
    showToast('Recreating database...');
    recreateDbBtn.disabled = true;
    const res = await API.recreateDatabase();
    recreateDbBtn.disabled = false;
    recreateDbBtn.textContent = 'Recreate Clean Database';
    showToast('Database wiped and re-indexed successfully.');
    renderRoute();
  });
});
