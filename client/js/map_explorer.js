/**
 * InTheCrack Collection #6 — Simplified Shoot Location World Map Explorer
 * Static full world map always visible (no zooming), shiny 3D pins,
 * clicking a pin shows the location name (e.g. Colombia) and filters collections below.
 * Unfiltered view shows all 2,085 collections sorted from newest (#2085) to oldest (#1).
 */

(function() {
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
  let mapScrollObserver = null;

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
        <p>Loading World Map & All 2,085 Filming Collections...</p>
      </div>
    `;

    // Parse initial location from query parameter if present
    const locParam = urlParams ? (urlParams.get('location') || urlParams.get('city') || urlParams.get('q')) : null;
    const regParam = urlParams ? urlParams.get('region') : null;

    try {
      // Fetch full unified catalog (all 2,085 collections, newest to oldest) with fallback to local sets
      let setsResponse = null;
      if (typeof API.getUnifiedSets === 'function') {
        setsResponse = await API.getUnifiedSets({ limit: 'all', sortBy: 'newest' }).catch(() => null);
      }
      if (!setsResponse || (!Array.isArray(setsResponse) && !Array.isArray(setsResponse.sets))) {
        setsResponse = await API.getSets({ limit: 'all', sortBy: 'newest' }).catch(() => []);
      }

      allSets = Array.isArray(setsResponse) ? setsResponse : (setsResponse.sets || []);

      // Ensure default newest-to-oldest order (#2085 -> #1)
      allSets.sort((a, b) => {
        const dA = a.release_date || '';
        const dB = b.release_date || '';
        if (dA !== dB) return dB.localeCompare(dA);
        return (b.set_number || 0) - (a.set_number || 0);
      });

      // Calculate total collections & vault counts per pin
      ITC_PINS.forEach(p => {
        const matching = allSets.filter(s => matchesPin(s, p));
        p.count = matching.length;
        p.vaultCount = matching.filter(s => !s.is_missing).length;
      });

      // Match initial pin from URL
      if (regParam) {
        const rId = parseInt(regParam, 10);
        activePin = ITC_PINS.find(p => p.regionId === rId) || null;
      } else if (locParam) {
        const lower = locParam.toLowerCase().trim();
        activePin = ITC_PINS.find(p =>
          p.id === lower ||
          p.name.toLowerCase() === lower ||
          p.name.toLowerCase().includes(lower) ||
          p.match.some(m => lower.includes(m) || m.includes(lower))
        ) || null;
      } else {
        activePin = null;
      }

      // Render HTML Viewport
      container.innerHTML = `
        <div class="itc-map-page-container">
          <!-- Map Frame (Matches the exact layout of InTheCrack Collection 6) -->
          <div class="itc-map-frame">
            <!-- Top Bar: Sort Dropdown -->
            <div class="itc-map-topbar">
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
              <img src="/assets/world_map.svg" class="itc-map-svg-base" alt="World Map">

              <!-- Shiny 3D Pins Layer -->
              <div class="itc-pins-layer" id="itcPinsLayer">
                ${ITC_PINS.map(p => `
                  <button type="button"
                          class="itc-pin ${activePin && activePin.id === p.id ? 'is-active' : ''}"
                          style="left: ${p.x}%; top: ${p.y}%;"
                          data-pin-id="${p.id}"
                          data-tooltip="${p.name} (${p.count} collections • ${p.vaultCount} in Vault)"
                          aria-label="${p.name}">
                  </button>
                `).join('')}
              </div>
            </div>

            <!-- Bottom Bar: Selected Location Name (e.g. Colombia) & Show All -->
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

            <!-- Divider Line -->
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

            <div class="media-grid sets-grid" id="itcSetsGrid">
              <!-- Rendered dynamically -->
            </div>

            <div id="itcMapLoadMoreWrap" style="text-align:center; padding:28px 0; display:none;">
              <button type="button" id="itcMapLoadMoreBtn" class="btn-secondary" style="padding:10px 24px; font-size:13px;">
                Load More Collections
              </button>
            </div>
          </div>
        </div>
      `;

      // Render Initial Results
      renderResultsGrid();

      // Setup Event Handlers
      setupEvents();

    } catch (err) {
      console.error('[MapExplorer] Error rendering simple world map:', err);
      container.innerHTML = `
        <div class="loader-container">
          <h3>Failed to load World Map</h3>
          <p style="color:var(--text-dim); margin-top:8px;">${err.message || 'Error initializing'}</p>
          <a href="#/" class="btn-primary" style="margin-top:16px;">Return Home</a>
        </div>
      `;
    }
  }

  /**
   * Compute filtered and sorted list of collections
   */
  function getFilteredSets() {
    let filtered = activePin
      ? allSets.filter(s => matchesPin(s, activePin))
      : [...allSets];

    // Sort sets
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

  /**
   * Append next batch of cards to grid
   */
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

  /**
   * Render set cards below the map
   */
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

    // Render initial batch and attach intersection observer for seamless scrolling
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

  /**
   * Handle clicking a pin on the map
   */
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

  /**
   * Clear location filter and restore all 2,085 collections
   */
  function clearLocationFilter() {
    activePin = null;
    document.querySelectorAll('.itc-pin').forEach(btn => btn.classList.remove('is-active'));
    renderResultsGrid();
  }

  /**
   * Setup event listeners
   */
  function setupEvents() {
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
    clearFilter: clearLocationFilter
  };

  window.renderWorldMapExplorer = renderWorldMapExplorer;
})();
