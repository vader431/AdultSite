/**
 * CRACK ARCHIVE — Advanced Multi-Facet Filter Drawer & Discovery Engine
 * Real-time facet counting, URL deep linking & interactive discovery controls.
 */

(function() {
  // Global filter state
  window.filterState = {
    minRating: null,
    maxRating: null,
    minAge: null,
    maxAge: null,
    cast: 'all',
    regionId: 'all',
    country: 'all',
    resolution: 'all',
    minYear: null,
    maxYear: null,
    tags: [],
    tagMode: 'and'
  };

  let cachedRegions = null;
  let cachedFacets = null;

  // Count how many filters are currently active
  window.getActiveFiltersCount = function() {
    let count = 0;
    const fs = window.filterState;
    if (fs.minRating !== null && fs.minRating !== '') count++;
    if (fs.maxRating !== null && fs.maxRating !== '') count++;
    if (fs.minAge !== null && fs.minAge !== '') count++;
    if (fs.maxAge !== null && fs.maxAge !== '') count++;
    if (fs.cast && fs.cast !== 'all') count++;
    if (fs.regionId && fs.regionId !== 'all') count++;
    if (fs.country && fs.country !== 'all') count++;
    if (fs.resolution && fs.resolution !== 'all') count++;
    if (fs.minYear !== null && fs.minYear !== '') count++;
    if (fs.maxYear !== null && fs.maxYear !== '') count++;
    if (Array.isArray(fs.tags) && fs.tags.length > 0) count += fs.tags.length;
    return count;
  };

  // Open the slide-out drawer
  window.openFilterDrawer = async function() {
    let drawer = document.getElementById('filterDrawer');
    let overlay = document.getElementById('filterDrawerOverlay');
    if (!drawer) {
      injectFilterDrawerMarkup();
      drawer = document.getElementById('filterDrawer');
      overlay = document.getElementById('filterDrawerOverlay');
    }

    syncInputsFromFilterState();
    drawer.classList.add('active');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Populate regions dropdown if not already cached
    await populateRegionsDropdown();
    // Fetch live facet counts and update pill badges
    await refreshDrawerFacets();
  };

  // Close the slide-out drawer
  window.closeFilterDrawer = function() {
    const drawer = document.getElementById('filterDrawer');
    const overlay = document.getElementById('filterDrawerOverlay');
    if (drawer) drawer.classList.remove('active');
    if (overlay) overlay.classList.remove('active');
    document.body.style.overflow = '';
  };

  // Populate regions select dropdown
  async function populateRegionsDropdown() {
    const sel = document.getElementById('fdRegionSelect');
    if (!sel || (cachedRegions && sel.options.length > 1)) return;

    try {
      if (!cachedRegions) {
        const res = await fetch('/api/regions');
        if (res.ok) cachedRegions = await res.json();
      }
      if (Array.isArray(cachedRegions)) {
        sel.innerHTML = '<option value="all">🌍 All Filming Destinations (Worldwide)</option>';
        cachedRegions.forEach(r => {
          const opt = document.createElement('option');
          opt.value = r.id;
          opt.textContent = `${r.name} (${r.vaultCount || 0} in vault / ${r.catalogCount || 0} official)`;
          sel.appendChild(opt);
        });
        if (window.filterState.regionId) {
          sel.value = String(window.filterState.regionId);
        }
      }
    } catch (err) {
      console.warn('Failed to populate regions dropdown:', err);
    }
  }

  // Refresh live facet numbers from API
  async function refreshDrawerFacets() {
    try {
      const scope = (window.state && window.state.catalogScope) || 'vault';
      const type = (window.state && window.state.setTypeFilter) || null;
      const search = (window.state && window.state.setSearchQuery) || '';

      const queryParams = {
        scope,
        type,
        search,
        minRating: window.filterState.minRating,
        minAge: window.filterState.minAge,
        maxAge: window.filterState.maxAge,
        cast: window.filterState.cast,
        regionId: window.filterState.regionId,
        country: window.filterState.country,
        resolution: window.filterState.resolution
      };

      const facets = await API.getFacets(queryParams);
      cachedFacets = facets;

      // Update total counter in drawer
      const counterEl = document.getElementById('fdMatchedCount');
      if (counterEl) {
        counterEl.textContent = facets.total !== undefined ? facets.total : '—';
      }

      // Update cast counts
      if (facets.cast) {
        const cSolo = document.getElementById('fdCastSoloCount');
        if (cSolo) cSolo.textContent = facets.cast.solo || 0;
        const cDuo = document.getElementById('fdCastDuoCount');
        if (cDuo) cDuo.textContent = facets.cast.duo || 0;
        const cGroup = document.getElementById('fdCastGroupCount');
        if (cGroup) cGroup.textContent = facets.cast.group || 0;
      }

      // Update rating counts
      if (facets.ratings) {
        const r96 = document.getElementById('fdRating96Count');
        if (r96) r96.textContent = facets.ratings.r96_plus || 0;
        const r94 = document.getElementById('fdRating94Count');
        if (r94) r94.textContent = facets.ratings.r94_plus || 0;
        const r90 = document.getElementById('fdRating90Count');
        if (r90) r90.textContent = facets.ratings.r90_plus || 0;
      }

      // Update age counts
      if (facets.age) {
        const a18 = document.getElementById('fdAge18Count');
        if (a18) a18.textContent = facets.age.age18_21 || 0;
        const a22 = document.getElementById('fdAge22Count');
        if (a22) a22.textContent = facets.age.age22_24 || 0;
        const a25 = document.getElementById('fdAge25Count');
        if (a25) a25.textContent = facets.age.age25_28 || 0;
        const a29 = document.getElementById('fdAge29Count');
        if (a29) a29.textContent = facets.age.age29_plus || 0;
      }
    } catch (err) {
      console.warn('refreshDrawerFacets error:', err);
    }
  }

  // Synchronize drawer inputs to current filterState
  function syncInputsFromFilterState() {
    const fs = window.filterState;

    // Studio Rating
    const rSlider = document.getElementById('fdRatingSlider');
    const rVal = document.getElementById('fdRatingVal');
    if (rSlider && rVal) {
      rSlider.value = fs.minRating || 8.5;
      rVal.textContent = fs.minRating ? `${parseFloat(fs.minRating).toFixed(2)} ★` : 'Any ★';
    }
    document.querySelectorAll('.fd-rating-preset').forEach(btn => {
      const target = btn.getAttribute('data-min-rating');
      if (!target && !fs.minRating) btn.classList.add('active');
      else if (target && String(target) === String(fs.minRating)) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    // Cast composition
    document.querySelectorAll('.fd-cast-pill').forEach(btn => {
      const c = btn.getAttribute('data-cast');
      if (c === (fs.cast || 'all')) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    // Age
    const minAgeInput = document.getElementById('fdMinAge');
    const maxAgeInput = document.getElementById('fdMaxAge');
    if (minAgeInput) minAgeInput.value = fs.minAge || '';
    if (maxAgeInput) maxAgeInput.value = fs.maxAge || '';

    // Resolution
    document.querySelectorAll('.fd-res-pill').forEach(btn => {
      const res = btn.getAttribute('data-resolution');
      if (res === (fs.resolution || 'all')) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    // Region & Country
    const regSel = document.getElementById('fdRegionSelect');
    if (regSel && fs.regionId) regSel.value = String(fs.regionId);

    const cntSel = document.getElementById('fdCountrySelect');
    if (cntSel && fs.country) cntSel.value = fs.country;

    // Presets list
    populatePresetsDropdown();
  }

  // Collect values from drawer inputs and apply
  window.applyFilterDrawer = async function() {
    const fs = window.filterState;

    // Rating
    const rSlider = document.getElementById('fdRatingSlider');
    const activeRatingPreset = document.querySelector('.fd-rating-preset.active');
    if (activeRatingPreset && activeRatingPreset.getAttribute('data-min-rating')) {
      fs.minRating = parseFloat(activeRatingPreset.getAttribute('data-min-rating'));
    } else if (rSlider && parseFloat(rSlider.value) > 8.5) {
      fs.minRating = parseFloat(rSlider.value);
    } else {
      fs.minRating = null;
    }

    // Cast
    const activeCast = document.querySelector('.fd-cast-pill.active');
    fs.cast = activeCast ? activeCast.getAttribute('data-cast') : 'all';

    // Age
    const minAgeInput = document.getElementById('fdMinAge');
    const maxAgeInput = document.getElementById('fdMaxAge');
    fs.minAge = minAgeInput && minAgeInput.value ? parseInt(minAgeInput.value, 10) : null;
    fs.maxAge = maxAgeInput && maxAgeInput.value ? parseInt(maxAgeInput.value, 10) : null;

    // Resolution
    const activeRes = document.querySelector('.fd-res-pill.active');
    fs.resolution = activeRes ? activeRes.getAttribute('data-resolution') : 'all';

    // Region & Country
    const regSel = document.getElementById('fdRegionSelect');
    fs.regionId = regSel && regSel.value !== 'all' ? parseInt(regSel.value, 10) : 'all';

    const cntSel = document.getElementById('fdCountrySelect');
    fs.country = cntSel && cntSel.value !== 'all' ? cntSel.value : 'all';

    window.closeFilterDrawer();
    window.syncFilterStateToUrl();
    await refreshActiveCatalogView();
    window.renderActiveFilterChips();
  };

  // Reset all facet filters
  window.resetFilterDrawer = async function() {
    window.filterState = {
      minRating: null,
      maxRating: null,
      minAge: null,
      maxAge: null,
      cast: 'all',
      regionId: 'all',
      country: 'all',
      resolution: 'all',
      minYear: null,
      maxYear: null,
      tags: [],
      tagMode: 'and'
    };

    syncInputsFromFilterState();
    window.syncFilterStateToUrl();
    await refreshActiveCatalogView();
    window.renderActiveFilterChips();
    await refreshDrawerFacets();
  };

  // Remove a single filter criterion via chip dismiss
  window.removeFilterCriterion = async function(key) {
    if (key === 'rating') {
      window.filterState.minRating = null;
      window.filterState.maxRating = null;
    } else if (key === 'cast') {
      window.filterState.cast = 'all';
    } else if (key === 'age') {
      window.filterState.minAge = null;
      window.filterState.maxAge = null;
    } else if (key === 'region') {
      window.filterState.regionId = 'all';
    } else if (key === 'country') {
      window.filterState.country = 'all';
    } else if (key === 'resolution') {
      window.filterState.resolution = 'all';
    } else if (key.startsWith('tag:')) {
      const tagToRemove = key.replace('tag:', '');
      window.filterState.tags = (window.filterState.tags || []).filter(t => t !== tagToRemove);
    }

    window.syncFilterStateToUrl();
    await refreshActiveCatalogView();
    window.renderActiveFilterChips();
  };

  // Render the sticky active filter chips ribbon above the media grid
  window.renderActiveFilterChips = function() {
    const fs = window.filterState;
    const chipsContainer = document.getElementById('activeFilterChipsRibbon');
    const triggerBtn = document.getElementById('filterDrawerTriggerBtn');

    const count = window.getActiveFiltersCount();

    // Update toolbar button badge & glow
    if (triggerBtn) {
      if (count > 0) {
        triggerBtn.classList.add('has-active-filters');
        triggerBtn.innerHTML = `
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px; height:14px;">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
          </svg>
          <span>Filters</span>
          <span class="filter-badge-count">${count}</span>
        `;
      } else {
        triggerBtn.classList.remove('has-active-filters');
        triggerBtn.innerHTML = `
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px; height:14px;">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
          </svg>
          <span>Filters</span>
        `;
      }
    }

    if (!chipsContainer) return;

    if (count === 0) {
      chipsContainer.style.display = 'none';
      chipsContainer.innerHTML = '';
      return;
    }

    chipsContainer.style.display = 'flex';
    let chipsHtml = `
      <div class="filter-chips-label">
        <span>⚡ Active Filters:</span>
      </div>
    `;

    // Rating chip
    if (fs.minRating) {
      chipsHtml += `
        <div class="filter-chip">
          <span class="chip-key">Rating:</span>
          <span class="chip-val">≥ ${parseFloat(fs.minRating).toFixed(2)} ★</span>
          <button type="button" class="filter-chip-remove" onclick="removeFilterCriterion('rating')" title="Remove rating filter">&times;</button>
        </div>
      `;
    }

    // Cast chip
    if (fs.cast && fs.cast !== 'all') {
      const castLabel = fs.cast === 'solo' ? 'Solo Performer' : (fs.cast === 'duo' || fs.cast === 'lesbian' ? 'Lesbian Duo' : 'Group (3+)');
      chipsHtml += `
        <div class="filter-chip">
          <span class="chip-key">Cast:</span>
          <span class="chip-val">${castLabel}</span>
          <button type="button" class="filter-chip-remove" onclick="removeFilterCriterion('cast')" title="Remove cast filter">&times;</button>
        </div>
      `;
    }

    // Age chip
    if (fs.minAge || fs.maxAge) {
      let ageText = '';
      if (fs.minAge && fs.maxAge) ageText = `${fs.minAge}–${fs.maxAge} yrs`;
      else if (fs.minAge) ageText = `≥ ${fs.minAge} yrs`;
      else if (fs.maxAge) ageText = `≤ ${fs.maxAge} yrs`;

      chipsHtml += `
        <div class="filter-chip">
          <span class="chip-key">Age at Shoot:</span>
          <span class="chip-val">${ageText}</span>
          <button type="button" class="filter-chip-remove" onclick="removeFilterCriterion('age')" title="Remove age filter">&times;</button>
        </div>
      `;
    }

    // Region chip
    if (fs.regionId && fs.regionId !== 'all') {
      const regName = cachedRegions ? (cachedRegions.find(r => r.id === parseInt(fs.regionId, 10))?.name || `Region #${fs.regionId}`) : `Region #${fs.regionId}`;
      chipsHtml += `
        <div class="filter-chip">
          <span class="chip-key">Destination:</span>
          <span class="chip-val">🏝️ ${regName}</span>
          <button type="button" class="filter-chip-remove" onclick="removeFilterCriterion('region')" title="Remove destination filter">&times;</button>
        </div>
      `;
    }

    // Country chip
    if (fs.country && fs.country !== 'all') {
      chipsHtml += `
        <div class="filter-chip">
          <span class="chip-key">Country:</span>
          <span class="chip-val">🌍 ${fs.country}</span>
          <button type="button" class="filter-chip-remove" onclick="removeFilterCriterion('country')" title="Remove country filter">&times;</button>
        </div>
      `;
    }

    // Resolution chip
    if (fs.resolution && fs.resolution !== 'all') {
      const resLabel = fs.resolution === '4k' ? '🌟 Master 4K' : (fs.resolution === '1080p' ? '📺 1080p Full HD' : '📸 Photo Stills');
      chipsHtml += `
        <div class="filter-chip">
          <span class="chip-key">Format:</span>
          <span class="chip-val">${resLabel}</span>
          <button type="button" class="filter-chip-remove" onclick="removeFilterCriterion('resolution')" title="Remove format filter">&times;</button>
        </div>
      `;
    }

    // Tags chips
    if (Array.isArray(fs.tags)) {
      fs.tags.forEach(t => {
        chipsHtml += `
          <div class="filter-chip">
            <span class="chip-key">Tag:</span>
            <span class="chip-val">#${t}</span>
            <button type="button" class="filter-chip-remove" onclick="removeFilterCriterion('tag:${t}')" title="Remove tag #${t}">&times;</button>
          </div>
        `;
      });
    }

    chipsHtml += `
      <button type="button" class="filter-chips-clear-btn" onclick="resetFilterDrawer()" title="Clear all active discovery filters">
        <span>↺ Clear All</span>
      </button>
    `;

    chipsContainer.innerHTML = chipsHtml;
  };

  // Re-run the active catalog view query with all current filters
  async function refreshActiveCatalogView() {
    if (typeof window.renderSets === 'function') {
      const main = document.getElementById('appMain');
      if (main) {
        await window.renderSets(
          main,
          window.state?.setTypeFilter || null,
          window.state?.setSearchQuery || '',
          window.state?.setTagFilter || null,
          window.state?.setFilterYear || 'all',
          window.state?.setSortBy || 'newest',
          window.filterState.country || window.state?.setFilterCountry || 'all'
        );
      }
    }
  }

  // URL Hash Query Synchronization
  window.syncFilterStateToUrl = function() {
    const hash = window.location.hash || '#/sets';
    const [pathPart] = hash.split('?');
    const params = new URLSearchParams();

    // Preserve core routing params
    if (window.state?.setTypeFilter) params.set('type', window.state.setTypeFilter);
    if (window.state?.setFilterYear && window.state.setFilterYear !== 'all') params.set('year', window.state.setFilterYear);
    if (window.state?.setSearchQuery) params.set('search', window.state.setSearchQuery);
    if (window.state?.setSortBy && window.state.setSortBy !== 'newest') params.set('sortBy', window.state.setSortBy);

    const fs = window.filterState;
    if (fs.minRating) params.set('minRating', fs.minRating);
    if (fs.minAge) params.set('minAge', fs.minAge);
    if (fs.maxAge) params.set('maxAge', fs.maxAge);
    if (fs.cast && fs.cast !== 'all') params.set('cast', fs.cast);
    if (fs.regionId && fs.regionId !== 'all') params.set('regionId', fs.regionId);
    if (fs.country && fs.country !== 'all') params.set('country', fs.country);
    if (fs.resolution && fs.resolution !== 'all') params.set('resolution', fs.resolution);
    if (fs.tags && fs.tags.length > 0) params.set('tags', fs.tags.join(','));

    const qs = params.toString();
    const newHash = qs ? `${pathPart}?${qs}` : pathPart;
    if (window.location.hash !== newHash) {
      history.replaceState(null, '', newHash);
    }
  };

  window.syncFilterStateFromUrl = function(searchParams) {
    if (!searchParams) return;
    const fs = window.filterState;
    if (searchParams.has('minRating')) fs.minRating = parseFloat(searchParams.get('minRating'));
    if (searchParams.has('minAge')) fs.minAge = parseInt(searchParams.get('minAge'), 10);
    if (searchParams.has('maxAge')) fs.maxAge = parseInt(searchParams.get('maxAge'), 10);
    if (searchParams.has('cast')) fs.cast = searchParams.get('cast');
    if (searchParams.has('regionId')) fs.regionId = parseInt(searchParams.get('regionId'), 10);
    if (searchParams.has('country')) fs.country = searchParams.get('country');
    if (searchParams.has('resolution')) fs.resolution = searchParams.get('resolution');
    if (searchParams.has('tags')) fs.tags = searchParams.get('tags').split(',').map(t => t.trim()).filter(Boolean);
  };

  // Smart Collections (User Saved Filter Presets)
  window.saveCurrentFilterPreset = function() {
    const input = document.getElementById('fdPresetNameInput');
    const name = input ? input.value.trim() : '';
    if (!name) {
      alert('Please enter a name for this custom collection preset (e.g. "9.5+ Solo Masterpieces").');
      return;
    }

    try {
      const presets = JSON.parse(localStorage.getItem('vault_filter_presets') || '{}');
      presets[name] = { ...window.filterState, savedAt: Date.now() };
      localStorage.setItem('vault_filter_presets', JSON.stringify(presets));
      if (input) input.value = '';
      populatePresetsDropdown();
      alert(`✨ Preset "${name}" saved to your Smart Collections!`);
    } catch (e) {
      console.error('Failed to save preset:', e);
    }
  };

  function populatePresetsDropdown() {
    const sel = document.getElementById('fdSavedPresetsSelect');
    if (!sel) return;

    try {
      const presets = JSON.parse(localStorage.getItem('vault_filter_presets') || '{}');
      const names = Object.keys(presets);
      sel.innerHTML = '<option value="">⭐ Select a saved Smart Collection preset...</option>';
      names.forEach(name => {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = `★ ${name}`;
        sel.appendChild(opt);
      });
    } catch (_) {}
  }

  window.loadSelectedFilterPreset = async function(name) {
    if (!name) return;
    try {
      const presets = JSON.parse(localStorage.getItem('vault_filter_presets') || '{}');
      if (presets[name]) {
        window.filterState = { ...presets[name] };
        syncInputsFromFilterState();
        await window.applyFilterDrawer();
      }
    } catch (e) {
      console.error('Failed to load preset:', e);
    }
  };

  // DOM Injection of the Filter Drawer Markup
  function injectFilterDrawerMarkup() {
    if (document.getElementById('filterDrawer')) return;

    const overlay = document.createElement('div');
    overlay.id = 'filterDrawerOverlay';
    overlay.className = 'filter-drawer-overlay';
    overlay.onclick = window.closeFilterDrawer;

    const drawer = document.createElement('aside');
    drawer.id = 'filterDrawer';
    drawer.className = 'filter-drawer';
    drawer.setAttribute('aria-label', 'Advanced Discovery Filters');

    drawer.innerHTML = `
      <div class="filter-drawer-header">
        <div class="filter-drawer-title-group">
          <div class="filter-drawer-icon">⚡</div>
          <div>
            <div class="filter-drawer-title">Discovery Engine</div>
            <div class="filter-drawer-sub">Multi-Facet Vault Filters</div>
          </div>
        </div>
        <button type="button" class="filter-drawer-close-btn" onclick="closeFilterDrawer()" title="Close Drawer">&times;</button>
      </div>

      <div class="filter-drawer-body">
        <!-- 1. Studio Rating Range -->
        <div class="filter-section">
          <div class="filter-section-header">
            <span class="filter-section-title">🌟 Official Studio Rating</span>
            <span class="filter-section-badge" id="fdRatingVal">Any ★</span>
          </div>
          <div class="filter-pills-row">
            <button type="button" class="filter-pill-opt fd-rating-preset active" data-min-rating="" onclick="setDrawerRatingPreset('')">
              <span>All Ratings</span>
            </button>
            <button type="button" class="filter-pill-opt fd-rating-preset" data-min-rating="9.6" onclick="setDrawerRatingPreset('9.6')">
              <span>≥ 9.60 ★ Hall of Fame</span>
              <span class="filter-pill-count" id="fdRating96Count">0</span>
            </button>
            <button type="button" class="filter-pill-opt fd-rating-preset" data-min-rating="9.4" onclick="setDrawerRatingPreset('9.4')">
              <span>≥ 9.40 ★ Top Tier</span>
              <span class="filter-pill-count" id="fdRating94Count">0</span>
            </button>
            <button type="button" class="filter-pill-opt fd-rating-preset" data-min-rating="9.0" onclick="setDrawerRatingPreset('9.0')">
              <span>≥ 9.00 ★ Great</span>
              <span class="filter-pill-count" id="fdRating90Count">0</span>
            </button>
          </div>
          <input type="range" id="fdRatingSlider" class="filter-slider" min="8.5" max="9.8" step="0.05" value="8.5" oninput="onDrawerRatingSlider(this.value)">
        </div>

        <!-- 2. Cast Composition -->
        <div class="filter-section">
          <div class="filter-section-header">
            <span class="filter-section-title">👥 Cast Composition</span>
          </div>
          <div class="filter-pills-row">
            <button type="button" class="filter-pill-opt fd-cast-pill active" data-cast="all" onclick="setDrawerCastPill('all')">
              <span>All Casts</span>
            </button>
            <button type="button" class="filter-pill-opt fd-cast-pill" data-cast="solo" onclick="setDrawerCastPill('solo')">
              <span>Solo</span>
              <span class="filter-pill-count" id="fdCastSoloCount">0</span>
            </button>
            <button type="button" class="filter-pill-opt fd-cast-pill" data-cast="duo" onclick="setDrawerCastPill('duo')">
              <span>Lesbian Duo</span>
              <span class="filter-pill-count" id="fdCastDuoCount">0</span>
            </button>
            <button type="button" class="filter-pill-opt fd-cast-pill" data-cast="group" onclick="setDrawerCastPill('group')">
              <span>Group (3+)</span>
              <span class="filter-pill-count" id="fdCastGroupCount">0</span>
            </button>
          </div>
        </div>

        <!-- 3. Performer Age at Shoot -->
        <div class="filter-section">
          <div class="filter-section-header">
            <span class="filter-section-title">🎂 Performer Age at Filming</span>
          </div>
          <div class="filter-pills-row" style="margin-bottom: 6px;">
            <button type="button" class="filter-pill-opt fd-age-preset" onclick="setDrawerAgePreset(18, 21)">
              <span>18–21</span>
              <span class="filter-pill-count" id="fdAge18Count">0</span>
            </button>
            <button type="button" class="filter-pill-opt fd-age-preset" onclick="setDrawerAgePreset(22, 24)">
              <span>22–24</span>
              <span class="filter-pill-count" id="fdAge22Count">0</span>
            </button>
            <button type="button" class="filter-pill-opt fd-age-preset" onclick="setDrawerAgePreset(25, 28)">
              <span>25–28</span>
              <span class="filter-pill-count" id="fdAge25Count">0</span>
            </button>
            <button type="button" class="filter-pill-opt fd-age-preset" onclick="setDrawerAgePreset(29, 99)">
              <span>29+</span>
              <span class="filter-pill-count" id="fdAge29Count">0</span>
            </button>
          </div>
          <div class="filter-range-inputs">
            <div class="filter-range-input-box">
              <span>MIN AGE:</span>
              <input type="number" id="fdMinAge" placeholder="18" min="18" max="50">
            </div>
            <div class="filter-range-input-box">
              <span>MAX AGE:</span>
              <input type="number" id="fdMaxAge" placeholder="Any" min="18" max="60">
            </div>
          </div>
        </div>

        <!-- 4. Filming Destination & Region -->
        <div class="filter-section">
          <div class="filter-section-header">
            <span class="filter-section-title">🏝️ Filming Destination &amp; Region</span>
          </div>
          <select id="fdRegionSelect" class="filter-select">
            <option value="all">🌍 All Filming Destinations (Worldwide)</option>
          </select>
        </div>

        <!-- 5. Media Resolution & Quality Mode -->
        <div class="filter-section">
          <div class="filter-section-header">
            <span class="filter-section-title">📺 Media Format &amp; Quality</span>
          </div>
          <div class="filter-pills-row">
            <button type="button" class="filter-pill-opt fd-res-pill active" data-resolution="all" onclick="setDrawerResPill('all')">
              <span>All Formats</span>
            </button>
            <button type="button" class="filter-pill-opt fd-res-pill" data-resolution="4k" onclick="setDrawerResPill('4k')">
              <span>🌟 Master 4K Cinema</span>
            </button>
            <button type="button" class="filter-pill-opt fd-res-pill" data-resolution="1080p" onclick="setDrawerResPill('1080p')">
              <span>📺 1080p Full HD</span>
            </button>
            <button type="button" class="filter-pill-opt fd-res-pill" data-resolution="photos" onclick="setDrawerResPill('photos')">
              <span>📸 Photo Stills</span>
            </button>
          </div>
        </div>

        <!-- 6. Smart Collections / Saved Presets -->
        <div class="filter-section">
          <div class="filter-section-header">
            <span class="filter-section-title">💾 Smart Collections</span>
          </div>
          <select id="fdSavedPresetsSelect" class="filter-select" onchange="loadSelectedFilterPreset(this.value)" style="margin-bottom:8px;">
            <option value="">⭐ Select a saved Smart Collection preset...</option>
          </select>
          <div class="filter-preset-box">
            <input type="text" id="fdPresetNameInput" class="filter-preset-input" placeholder="Preset name (e.g. 9.5+ Solo 4K)...">
            <button type="button" class="filter-preset-save-btn" onclick="saveCurrentFilterPreset()">+ Save Preset</button>
          </div>
        </div>
      </div>

      <!-- Drawer Footer -->
      <div class="filter-drawer-footer">
        <div class="filter-drawer-counter">
          <span>Matching:</span> <span id="fdMatchedCount">...</span>
        </div>
        <div class="filter-drawer-actions">
          <button type="button" class="btn-filter-reset" onclick="resetFilterDrawer()">Reset</button>
          <button type="button" class="btn-filter-apply" onclick="applyFilterDrawer()">Apply Filters</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    document.body.appendChild(drawer);
  }

  // Drawer UI interaction helper functions
  window.setDrawerRatingPreset = function(minRatingStr) {
    document.querySelectorAll('.fd-rating-preset').forEach(btn => {
      if (btn.getAttribute('data-min-rating') === minRatingStr) btn.classList.add('active');
      else btn.classList.remove('active');
    });
    const slider = document.getElementById('fdRatingSlider');
    const valEl = document.getElementById('fdRatingVal');
    if (minRatingStr) {
      if (slider) slider.value = minRatingStr;
      if (valEl) valEl.textContent = `≥ ${minRatingStr} ★`;
    } else {
      if (slider) slider.value = 8.5;
      if (valEl) valEl.textContent = 'Any ★';
    }
  };

  window.onDrawerRatingSlider = function(val) {
    const valEl = document.getElementById('fdRatingVal');
    const num = parseFloat(val);
    if (num <= 8.5) {
      if (valEl) valEl.textContent = 'Any ★';
    } else {
      if (valEl) valEl.textContent = `≥ ${num.toFixed(2)} ★`;
    }
    // Deselect static presets if slider is dragged manually
    document.querySelectorAll('.fd-rating-preset').forEach(btn => {
      const pVal = btn.getAttribute('data-min-rating');
      if (pVal && parseFloat(pVal) === num) btn.classList.add('active');
      else if (!pVal && num <= 8.5) btn.classList.add('active');
      else btn.classList.remove('active');
    });
  };

  window.setDrawerCastPill = function(cast) {
    document.querySelectorAll('.fd-cast-pill').forEach(btn => {
      if (btn.getAttribute('data-cast') === cast) btn.classList.add('active');
      else btn.classList.remove('active');
    });
  };

  window.setDrawerResPill = function(res) {
    document.querySelectorAll('.fd-res-pill').forEach(btn => {
      if (btn.getAttribute('data-resolution') === res) btn.classList.add('active');
      else btn.classList.remove('active');
    });
  };

  window.setDrawerAgePreset = function(minA, maxA) {
    const minInput = document.getElementById('fdMinAge');
    const maxInput = document.getElementById('fdMaxAge');
    if (minInput) minInput.value = minA;
    if (maxInput) maxInput.value = maxA >= 90 ? '' : maxA;
  };

  // Auto-initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectFilterDrawerMarkup);
  } else {
    injectFilterDrawerMarkup();
  }
})();
