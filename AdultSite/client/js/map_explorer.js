/**
 * Shoot Location World Map Explorer — Multi-Theme Vector Edition
 * Static full world map always visible (no zooming), 6 selectable vector themes,
 * optional lat/lng graticule grid, glossy 3D pins, and instant collection filtering.
 */

(function() {
  const MAP_THEMES = [
    { id: 'midnight', label: 'Midnight', ocean: '#111923', land: '#344860', accent: '#3b82f6' },
    { id: 'atlas', label: 'Atlas', ocean: '#d5e6f2', land: '#ebe6da', accent: '#1d4ed8' },
    { id: 'obsidian', label: 'Obsidian', ocean: '#2c2c2c', land: '#707070', accent: '#55a9f0' },
    { id: 'nautical', label: 'Nautical', ocean: '#0c233a', land: '#1f4d78', accent: '#38bdf8' },
    { id: 'parchment', label: 'Parchment', ocean: '#d8c5a3', land: '#efe2c6', accent: '#9a3412' },
    { id: 'topographic', label: 'Terrain', ocean: '#112224', land: '#436356', accent: '#14b8a6' }
  ];
  const MAP_THEME_STORAGE_KEY = 'cptjack_map_theme_v1';
  const MAP_GRID_STORAGE_KEY = 'cptjack_map_grid_v1';
  const DEFAULT_MAP_THEME = 'midnight';

  const ITC_PINS = [
    { id: 'colombia', regionId: 36, name: 'Colombia', lat: 4.57, lng: -74.3, x: 29.36, y: 61.07, match: ['colombia', 'medellin'] },
    { id: 'costa-rica', regionId: 27, name: 'Costa Rica', lat: 9.6, lng: -84.2, x: 26.61, y: 58.26, match: ['costa rica', 'dominical', 'malpais', 'quepos', 'tamarindo', 'herradura'] },
    { id: 'puerto-vallarta', regionId: 29, name: 'Puerto Vallarta, Mexico', lat: 20.65, lng: -105.2, x: 20.78, y: 51.99, match: ['puerto vallarta', 'zihuatanejo'] },
    { id: 'mayan-riviera', regionId: 26, name: 'Mayan Riviera, Mexico', lat: 20.4, lng: -87.2, x: 25.78, y: 52.13, match: ['mayan riviera', 'tulum', 'cozumel'] },
    { id: 'jamaica', regionId: 34, name: 'Jamaica', lat: 18.4, lng: -77.7, x: 28.42, y: 53.28, match: ['jamaica', 'montego bay', 'trelawny'] },
    { id: 'caribbean', regionId: 2, name: 'Caribbean', lat: 18.1, lng: -63.5, x: 32.36, y: 53.46, match: ['st martin', 'sint maarten', 'saint martin', 'turks & caicos', 'st. martin', 'virgin islands', 'bahamas', 'puerto rico'] },
    { id: 'miami', regionId: 10, name: 'Miami, Florida', lat: 25.76, lng: -80.19, x: 27.73, y: 49.0, match: ['miami'] },
    { id: 'los-angeles', regionId: 1, name: 'Los Angeles', lat: 34.05, lng: -118.24, x: 17.16, y: 43.96, match: ['los angeles', 'malibu'] },
    { id: 'palm-springs', regionId: 31, name: 'Palm Springs, California', lat: 33.83, lng: -116.54, x: 17.63, y: 44.1, match: ['palm springs', 'la quinta', 'rancho mirage'] },
    { id: 'las-vegas', regionId: 15, name: 'Las Vegas', lat: 36.17, lng: -115.14, x: 18.02, y: 42.63, match: ['las vegas'] },
    { id: 'calgary', regionId: 4, name: 'Calgary, Canada', lat: 51.05, lng: -114.07, x: 18.31, y: 32.54, match: ['calgary', 'banff', 'edmonton'] },
    { id: 'vancouver', regionId: 30, name: 'Vancouver, Canada', lat: 49.28, lng: -123.12, x: 15.8, y: 33.82, match: ['vancouver', 'nanaimo', 'kelowna', 'ucluelet'] },
    { id: 'montreal', regionId: 8, name: 'Montreal, Canada', lat: 45.5, lng: -73.57, x: 29.56, y: 36.48, match: ['montreal'] },
    { id: 'faroe-islands', regionId: 33, name: 'Faroe Islands', lat: 62.0, lng: -6.79, x: 48.11, y: 23.89, match: ['faroe'] },
    { id: 'france', regionId: 35, name: 'France', lat: 43.9, lng: 6.07, x: 51.69, y: 37.57, match: ['france', 'provence'] },
    { id: 'spain', regionId: 32, name: 'Spain', lat: 41.4, lng: 2.17, x: 50.6, y: 39.25, match: ['spain', 'barcelona', 'catalonia'] },
    { id: 'czech-republic', regionId: 3, name: 'Czech Republic', lat: 50.08, lng: 14.44, x: 54.01, y: 33.24, match: ['czech', 'prague', 'brno', 'luka nad jihlavou'] },
    { id: 'hungary', regionId: 5, name: 'Hungary', lat: 47.5, lng: 19.04, x: 55.29, y: 35.08, match: ['hungary', 'budapest'] },
    { id: 'italy', regionId: 16, name: 'Italy', lat: 43.2, lng: 12.0, x: 53.33, y: 38.04, match: ['italy', 'tuscany', 'umbria', 'amalfi', 'cortona', 'orvieto', 'san giovanni', 'venturina', 'positano', 'puglia', 'lecce'] },
    { id: 'croatia', regionId: 37, name: 'Croatia', lat: 42.65, lng: 18.09, x: 55.02, y: 38.41, match: ['croatia', 'dubrovnik'] },
    { id: 'greece', regionId: 24, name: 'Greece', lat: 37.5, lng: 24.5, x: 56.81, y: 41.78, match: ['greece', 'mykonos', 'santorini', 'zakynthos'] },
    { id: 'french-polynesia', regionId: 14, name: 'French Polynesia', lat: -15.5, lng: -147.7, x: 8.97, y: 72.27, match: ['french polynesia', 'rangiroa', 'tahiti'] },
    { id: 'palau', regionId: 25, name: 'Palau', lat: 7.5, lng: 134.58, x: 87.38, y: 59.44, match: ['palau'] },
    { id: 'new-zealand', regionId: 22, name: 'New Zealand', lat: -41.5, lng: 174.0, x: 98.33, y: 88.03, match: ['new zealand', 'queenstown', 'auckland', 'wanaka', 'russell', 'whangarei'] }
  ];

  const PAGE_BATCH_SIZE = 60;
  let activePin = null;
  let allSets = [];
  let filteredSetsCache = [];
  let renderedCount = 0;
  let currentSort = 'newest';
  let currentTheme = loadSavedTheme();
  let showGrid = loadSavedGrid();
  let cachedWorldPathD = null;
  let worldPathPromise = null;
  let mapScrollObserver = null;

  function isValidTheme(themeId) {
    return MAP_THEMES.some(t => t.id === themeId);
  }

  function loadSavedTheme() {
    try {
      const saved = localStorage.getItem(MAP_THEME_STORAGE_KEY);
      if (saved && isValidTheme(saved)) return saved;
    } catch (_) {}
    return DEFAULT_MAP_THEME;
  }

  function saveTheme(themeId) {
    try {
      localStorage.setItem(MAP_THEME_STORAGE_KEY, themeId);
    } catch (_) {}
  }

  function loadSavedGrid() {
    try {
      const saved = localStorage.getItem(MAP_GRID_STORAGE_KEY);
      if (saved === 'off') return false;
      if (saved === 'on') return true;
    } catch (_) {}
    return true;
  }

  function saveGrid(visible) {
    try {
      localStorage.setItem(MAP_GRID_STORAGE_KEY, visible ? 'on' : 'off');
    } catch (_) {}
  }

  function loadWorldPathData() {
    if (cachedWorldPathD) return Promise.resolve(cachedWorldPathD);
    if (worldPathPromise) return worldPathPromise;
    worldPathPromise = fetch('/assets/world_map.svg')
      .then(res => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(svgText => {
        const match = svgText.match(/<path[^>]*\bd="([^"]+)"/i);
        if (!match || !match[1]) throw new Error('Missing world map path');
        cachedWorldPathD = match[1];
        return cachedWorldPathD;
      })
      .catch(() => {
        worldPathPromise = null;
        return null;
      });
    return worldPathPromise;
  }

  function buildGraticuleSvg() {
    const meridians = [];
    for (let x = 100; x < 1000; x += 100) {
      meridians.push(`<line x1="${x}" y1="0" x2="${x}" y2="460" class="itc-map-grid-line" />`);
    }
    const parallels = [76, 152, 228, 304, 380].map(y =>
      `<line x1="0" y1="${y}" x2="1000" y2="${y}" class="itc-map-grid-line" />`
    );
    // Equator (~63.6% down in current projection) and subtle tropics guides
    const special = [
      `<line x1="0" y1="292.6" x2="1000" y2="292.6" class="itc-map-equator-line" />`,
      `<line x1="0" y1="229" x2="1000" y2="229" class="itc-map-tropic-line" />`,
      `<line x1="0" y1="355" x2="1000" y2="355" class="itc-map-tropic-line" />`
    ];
    return `<g class="itc-map-graticule" aria-hidden="true">${meridians.join('')}${parallels.join('')}${special.join('')}</g>`;
  }

  function buildInlineWorldSvg(pathD) {
    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid meet" class="itc-map-svg-base" role="img" aria-label="World Map">
        <defs>
          <linearGradient id="itcMapOceanGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" class="itc-map-ocean-stop-top" />
            <stop offset="100%" class="itc-map-ocean-stop-bottom" />
          </linearGradient>
          <linearGradient id="itcMapLandGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" class="itc-map-land-stop-1" />
            <stop offset="48%" class="itc-map-land-stop-2" />
            <stop offset="100%" class="itc-map-land-stop-3" />
          </linearGradient>
          <filter id="itcMapLandShadow" x="-4%" y="-4%" width="108%" height="108%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="2" class="itc-map-shadow-flood" />
          </filter>
        </defs>
        <rect x="0" y="0" width="1000" height="460" fill="url(#itcMapOceanGrad)" />
        ${buildGraticuleSvg()}
        <path d="${pathD}" class="itc-map-land-path" fill="url(#itcMapLandGrad)" filter="url(#itcMapLandShadow)" />
      </svg>
    `;
  }

  function applyThemeToDom(themeId) {
    const frame = document.getElementById('itcMapFrame');
    if (frame) {
      frame.setAttribute('data-map-theme', themeId);
    }
    document.querySelectorAll('.itc-theme-btn').forEach(btn => {
      const isActive = btn.dataset.mapTheme === themeId;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function setMapTheme(themeId) {
    const normalized = String(themeId || '').toLowerCase().trim();
    if (!isValidTheme(normalized)) return false;
    currentTheme = normalized;
    saveTheme(normalized);
    applyThemeToDom(normalized);
    return true;
  }

  function applyGridToDom(visible) {
    const frame = document.getElementById('itcMapFrame');
    if (frame) {
      frame.setAttribute('data-map-grid', visible ? 'on' : 'off');
    }
    const gridBtn = document.getElementById('itcGridToggleBtn');
    if (gridBtn) {
      gridBtn.classList.toggle('is-active', visible);
      gridBtn.setAttribute('aria-pressed', visible ? 'true' : 'false');
    }
  }

  function toggleMapGrid() {
    showGrid = !showGrid;
    saveGrid(showGrid);
    applyGridToDom(showGrid);
    return showGrid;
  }

  function matchesPin(set, pin) {
    if (!set || !pin) return false;
    if (pin.regionId && Number(set.region_id) === Number(pin.regionId)) return true;
    const loc = (set.shoot_location || '').toLowerCase();
    if (!loc) return false;
    return pin.match.some(m => loc.includes(m));
  }

  /**
   * Main Route Renderer for #/map and #/collections/6
   */
  async function renderWorldMapExplorer(container, urlParams) {
    if (mapScrollObserver) {
      mapScrollObserver.disconnect();
      mapScrollObserver = null;
    }

    container.innerHTML = `
      <div class="loader-container">
        <div class="spinner"></div>
        <p>Loading World Map &amp; Filming Collections...</p>
      </div>
    `;

    const locParam = urlParams ? (urlParams.get('location') || urlParams.get('pin') || urlParams.get('city') || urlParams.get('q')) : null;
    const regParam = urlParams ? urlParams.get('region') : null;
    const themeParam = urlParams ? urlParams.get('theme') : null;
    if (themeParam) {
      const normalizedTheme = themeParam.toLowerCase().trim();
      if (isValidTheme(normalizedTheme)) {
        currentTheme = normalizedTheme;
        saveTheme(normalizedTheme);
      }
    }

    try {
      const [setsResponseResult, worldPathD] = await Promise.all([
        (async () => {
          let res = null;
          if (typeof API.getUnifiedSets === 'function') {
            res = await API.getUnifiedSets({ limit: 'all', sortBy: 'newest' }).catch(() => null);
          }
          if (!res || (!Array.isArray(res) && !Array.isArray(res.sets))) {
            res = await API.getSets({ limit: 'all', sortBy: 'newest' }).catch(() => []);
          }
          return res;
        })(),
        loadWorldPathData()
      ]);

      allSets = Array.isArray(setsResponseResult) ? setsResponseResult : ((setsResponseResult && setsResponseResult.sets) || []);

      allSets.sort((a, b) => {
        const dA = a.release_date || '';
        const dB = b.release_date || '';
        if (dA !== dB) return dB.localeCompare(dA);
        return (b.set_number || 0) - (a.set_number || 0);
      });

      ITC_PINS.forEach(p => {
        const matching = allSets.filter(s => matchesPin(s, p));
        p.count = matching.length;
        p.vaultCount = matching.filter(s => !s.is_missing).length;
      });

      if (regParam) {
        const rId = parseInt(regParam, 10);
        activePin = ITC_PINS.find(p => p.regionId === rId) || null;
      } else if (locParam) {
        const lower = locParam.toLowerCase().trim();
        const slug = lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        activePin =
          ITC_PINS.find(p => p.id === lower || p.id === slug || p.name.toLowerCase() === lower) ||
          ITC_PINS.find(p => p.match.some(m => m === lower)) ||
          ITC_PINS.find(p => p.name.toLowerCase().includes(lower)) ||
          ITC_PINS.find(p => p.match.some(m => lower.includes(m) || m.includes(lower))) ||
          null;
      } else {
        activePin = null;
      }

      const mapGraphicMarkup = worldPathD
        ? buildInlineWorldSvg(worldPathD)
        : `<img src="/assets/world_map.svg" class="itc-map-svg-base" alt="World Map">`;

      const themeButtonsHtml = MAP_THEMES.map(t => {
        const isActive = t.id === currentTheme;
        return `
          <button type="button"
                  class="itc-theme-btn ${isActive ? 'is-active' : ''}"
                  data-map-theme="${t.id}"
                  aria-pressed="${isActive ? 'true' : 'false'}"
                  title="Switch map theme to ${t.label}">
            <span class="itc-theme-swatch" style="background: linear-gradient(135deg, ${t.ocean} 0%, ${t.ocean} 48%, ${t.land} 50%, ${t.accent} 100%);" aria-hidden="true"></span>
            <span>${t.label}</span>
          </button>
        `;
      }).join('');

      container.innerHTML = `
        <div class="itc-map-page-container">
          <div class="itc-map-frame" id="itcMapFrame" data-map-theme="${currentTheme}" data-map-grid="${showGrid ? 'on' : 'off'}">
            <!-- Top Bar: Theme Switcher, Grid Toggle & Sort Dropdown -->
            <div class="itc-map-topbar">
              <div class="itc-map-theme-controls">
                <div class="itc-theme-group" id="itcThemeGroup" role="group" aria-label="Map theme">
                  ${themeButtonsHtml}
                </div>
                <button type="button"
                        id="itcGridToggleBtn"
                        class="itc-grid-toggle-btn ${showGrid ? 'is-active' : ''}"
                        aria-pressed="${showGrid ? 'true' : 'false'}"
                        title="Toggle latitude and longitude grid">
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
                    <rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/>
                    <line x1="1.5" y1="8" x2="14.5" y2="8"/>
                    <line x1="6" y1="2.5" x2="6" y2="13.5"/>
                    <line x1="10" y1="2.5" x2="10" y2="13.5"/>
                  </svg>
                  <span>Grid</span>
                </button>
              </div>
              <div class="itc-sort-wrap">
                <label for="itcMapSort">Sort by:</label>
                <select id="itcMapSort" class="itc-sort-select">
                  <option value="newest" ${currentSort === 'newest' ? 'selected' : ''}>Newest to Oldest ▾</option>
                  <option value="oldest" ${currentSort === 'oldest' ? 'selected' : ''}>Oldest to Newest</option>
                  <option value="location" ${currentSort === 'location' ? 'selected' : ''}>Shoot Location</option>
                  <option value="rating" ${currentSort === 'rating' ? 'selected' : ''}>Highest Rated</option>
                  <option value="views" ${currentSort === 'views' ? 'selected' : ''}>Most Viewed</option>
                  <option value="title" ${currentSort === 'title' ? 'selected' : ''}>Alphabetical (A-Z)</option>
                </select>
              </div>
            </div>

            <!-- Static Map Viewport (100% visible, no zoom) -->
            <div class="itc-map-viewport" id="itcMapViewport">
              ${mapGraphicMarkup}

              <!-- Shiny 3D Pins Layer -->
              <div class="itc-pins-layer" id="itcPinsLayer">
                ${ITC_PINS.map(p => {
                  const edgeClass = p.x < 22 ? 'itc-pin--edge-left' : (p.x > 78 ? 'itc-pin--edge-right' : '');
                  return `
                  <button type="button"
                          class="itc-pin ${edgeClass} ${activePin && activePin.id === p.id ? 'is-active' : ''}"
                          style="left: ${p.x}%; top: ${p.y}%;"
                          data-pin-id="${p.id}"
                          data-tooltip="${p.name} (${p.count} collections • ${p.vaultCount} in Vault)"
                          aria-label="${p.name}">
                  </button>`;
                }).join('')}
              </div>
            </div>

            <!-- Bottom Bar: Selected Location Name & Show All -->
            <div class="itc-map-bottom-bar">
              <div class="itc-selected-location-group">
                <div class="itc-selected-location-label" id="itcSelectedLocationLabel">
                  ${activePin ? escapeHtml(activePin.name) : 'All Shoot Locations'}
                </div>
                <div class="itc-selected-location-count" id="itcSelectedLocationCount">
                  ${activePin
                    ? `(${activePin.count} collections • ${activePin.vaultCount} in vault)`
                    : `(${allSets.length.toLocaleString()} collections • Newest to Oldest)`}
                </div>
                <button type="button"
                        class="itc-show-all-btn"
                        id="itcShowAllBtn"
                        style="${activePin ? 'display:inline-block;' : 'display:none;'}"
                        onclick="window.StudioMapExplorer.clearFilter()">
                  ✕ Show All Locations
                </button>
              </div>
            </div>

            <div class="itc-map-divider"></div>
          </div>

          <!-- Filtered Collections / Releases Grid Below -->
          <div class="itc-filtered-results-wrap">
            <div class="itc-results-header-info">
              <h2>
                <span id="itcResultsTitle">${activePin ? `Collections Filmed in ${activePin.name}` : 'All Collections (Newest to Oldest)'}</span>
              </h2>
              <span class="itc-results-count-chip" id="itcResultsCountChip"></span>
            </div>

            <div class="media-grid sets-grid" id="itcSetsGrid"></div>

            <div id="itcMapLoadMoreWrap" style="text-align:center; padding:28px 0; display:none;">
              <button type="button" id="itcMapLoadMoreBtn" class="btn-secondary" style="padding:10px 24px; font-size:13px;">
                Load More Collections
              </button>
            </div>
          </div>
        </div>
      `;

      renderResultsGrid();
      setupEvents();
    } catch (err) {
      console.error('[MapExplorer] Error rendering world map:', err);
      container.innerHTML = `
        <div class="loader-container">
          <h3>Failed to load World Map</h3>
          <p style="color:var(--text-dim); margin-top:8px;">${err.message || 'Error initializing'}</p>
          <a href="#/" class="btn-primary" style="margin-top:16px;">Return Home</a>
        </div>
      `;
    }
  }

  function getFilteredSets() {
    let filtered = activePin
      ? allSets.filter(s => matchesPin(s, activePin))
      : [...allSets];

    if (currentSort === 'newest') {
      filtered.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || '') || (b.set_number || 0) - (a.set_number || 0));
    } else if (currentSort === 'oldest') {
      filtered.sort((a, b) => (a.release_date || '').localeCompare(b.release_date || '') || (a.set_number || 0) - (b.set_number || 0));
    } else if (currentSort === 'rating') {
      filtered.sort((a, b) => (b.user_rating || b.rating || 0) - (a.user_rating || a.rating || 0) || (b.set_number || 0) - (a.set_number || 0));
    } else if (currentSort === 'views') {
      filtered.sort((a, b) => (b.views || 0) - (a.views || 0) || (b.set_number || 0) - (a.set_number || 0));
    } else if (currentSort === 'title') {
      filtered.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else if (currentSort === 'location') {
      filtered.sort((a, b) => (a.shoot_location || '').localeCompare(b.shoot_location || '') || (b.release_date || '').localeCompare(a.release_date || '') || (b.set_number || 0) - (a.set_number || 0));
    }

    return filtered;
  }

  function renderCardItem(s) {
    if (typeof createSetCardHtml === 'function') {
      return createSetCardHtml(s);
    }
    return `
      <div class="media-card set-card">
        <a href="#/sets/${s.slug}">
          <img src="${s.cover_image || '/assets/demo/cover.webp'}" alt="${escapeHtml(s.title)}" class="card-thumb" loading="lazy">
        </a>
        <div class="card-info">
          <h3 class="card-title"><a href="#/sets/${s.slug}">${escapeHtml(s.title)}</a></h3>
          <div class="card-meta">
            <span>📍 ${escapeHtml(s.shoot_location || 'Unknown')}</span>
            <span>•</span>
            <span>${(s.release_date || '').slice(0, 10)}</span>
          </div>
        </div>
      </div>
    `;
  }

  function appendNextBatch() {
    const grid = document.getElementById('itcSetsGrid');
    const chipEl = document.getElementById('itcResultsCountChip');
    const loadMoreWrap = document.getElementById('itcMapLoadMoreWrap');
    const loadMoreBtn = document.getElementById('itcMapLoadMoreBtn');
    if (!grid) return;

    const nextSlice = filteredSetsCache.slice(renderedCount, renderedCount + PAGE_BATCH_SIZE);
    if (nextSlice.length > 0) {
      grid.insertAdjacentHTML('beforeend', nextSlice.map(renderCardItem).join(''));
      renderedCount += nextSlice.length;
    }

    if (chipEl) {
      chipEl.textContent = `Showing ${renderedCount.toLocaleString()} of ${filteredSetsCache.length.toLocaleString()} collections`;
    }

    if (loadMoreWrap) {
      if (renderedCount < filteredSetsCache.length) {
        loadMoreWrap.style.display = 'block';
        if (loadMoreBtn) {
          const remaining = filteredSetsCache.length - renderedCount;
          loadMoreBtn.textContent = `Load More Collections (${remaining.toLocaleString()} remaining)`;
        }
      } else {
        loadMoreWrap.style.display = 'none';
      }
    }
  }

  function renderResultsGrid() {
    const grid = document.getElementById('itcSetsGrid');
    const titleEl = document.getElementById('itcResultsTitle');
    const labelEl = document.getElementById('itcSelectedLocationLabel');
    const countEl = document.getElementById('itcSelectedLocationCount');
    const showAllBtn = document.getElementById('itcShowAllBtn');
    const loadMoreWrap = document.getElementById('itcMapLoadMoreWrap');

    filteredSetsCache = getFilteredSets();
    renderedCount = 0;

    if (labelEl) {
      labelEl.textContent = activePin ? activePin.name : 'All Shoot Locations';
    }
    if (countEl) {
      countEl.textContent = activePin
        ? `(${activePin.count} collections • ${activePin.vaultCount} in vault)`
        : `(${allSets.length.toLocaleString()} collections • Newest to Oldest)`;
    }
    if (showAllBtn) {
      showAllBtn.style.display = activePin ? 'inline-block' : 'none';
    }
    if (titleEl) {
      titleEl.textContent = activePin ? `Collections Filmed in ${activePin.name}` : 'All Collections (Newest to Oldest)';
    }

    if (!grid) return;
    grid.innerHTML = '';

    if (filteredSetsCache.length === 0) {
      if (loadMoreWrap) loadMoreWrap.style.display = 'none';
      grid.innerHTML = `
        <div class="loader-container" style="grid-column: 1 / -1; padding: 40px 20px;">
          <h3>No collections found for ${activePin ? activePin.name : 'this location'}</h3>
          <button type="button" class="btn-primary" style="margin-top:16px;" onclick="window.StudioMapExplorer.clearFilter()">
            Show All Locations
          </button>
        </div>
      `;
      return;
    }

    appendNextBatch();
    setupScrollObserver();
  }

  function setupScrollObserver() {
    if (mapScrollObserver) {
      mapScrollObserver.disconnect();
      mapScrollObserver = null;
    }
    const loadMoreWrap = document.getElementById('itcMapLoadMoreWrap');
    if (!loadMoreWrap || typeof IntersectionObserver === 'undefined') return;

    mapScrollObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && renderedCount < filteredSetsCache.length) {
          appendNextBatch();
        }
      }
    }, { rootMargin: '400px' });

    mapScrollObserver.observe(loadMoreWrap);
  }

  function handlePinClick(pinId) {
    if (activePin && activePin.id === pinId) {
      activePin = null;
    } else {
      activePin = ITC_PINS.find(p => p.id === pinId) || null;
    }

    document.querySelectorAll('.itc-pin').forEach(btn => {
      if (activePin && btn.dataset.pinId === activePin.id) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
    });

    renderResultsGrid();
  }

  function clearLocationFilter() {
    activePin = null;
    document.querySelectorAll('.itc-pin').forEach(btn => btn.classList.remove('is-active'));
    renderResultsGrid();
  }

  function setupEvents() {
    const themeGroup = document.getElementById('itcThemeGroup');
    if (themeGroup) {
      themeGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('.itc-theme-btn');
        if (btn && btn.dataset.mapTheme) {
          setMapTheme(btn.dataset.mapTheme);
        }
      });
      themeGroup.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const buttons = Array.from(themeGroup.querySelectorAll('.itc-theme-btn'));
        const idx = buttons.indexOf(document.activeElement);
        if (idx === -1) return;
        e.preventDefault();
        const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
        const nextBtn = buttons[nextIdx];
        if (nextBtn) {
          nextBtn.focus();
          setMapTheme(nextBtn.dataset.mapTheme);
        }
      });
    }

    const gridBtn = document.getElementById('itcGridToggleBtn');
    if (gridBtn) {
      gridBtn.addEventListener('click', () => {
        toggleMapGrid();
      });
    }

    const pinsLayer = document.getElementById('itcPinsLayer');
    if (pinsLayer) {
      pinsLayer.addEventListener('click', (e) => {
        const pinBtn = e.target.closest('.itc-pin');
        if (pinBtn && pinBtn.dataset.pinId) {
          handlePinClick(pinBtn.dataset.pinId);
        }
      });
    }

    const sortSelect = document.getElementById('itcMapSort');
    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        currentSort = sortSelect.value;
        renderResultsGrid();
      });
    }

    const loadMoreBtn = document.getElementById('itcMapLoadMoreBtn');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', () => {
        appendNextBatch();
      });
    }
  }

  window.StudioMapExplorer = {
    render: renderWorldMapExplorer,
    selectLocation: function(pinId) {
      handlePinClick(pinId);
    },
    clearFilter: clearLocationFilter,
    setTheme: setMapTheme,
    getTheme: function() {
      return currentTheme;
    },
    getThemes: function() {
      return MAP_THEMES.map(t => ({ ...t }));
    },
    toggleGrid: toggleMapGrid
  };

  window.renderWorldMapExplorer = renderWorldMapExplorer;
})();
