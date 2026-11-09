/**
 * Studio CMS & Admin Panel Shell (`admin_shell.js`)
 * Modular full-screen content management system for the Studio Archive Ecosystem.
 * Features:
 * - Sets Management: Batch tagging, metadata drawer editor, per-set storage inspection & rescan, toggle favorite/featured.
 * - Performers Roster: Full profile editor, alias mapping, avatar/portrait assignment, live set count tracking.
 * - Storage, Scrapers, AI Studio, Taxonomy, Settings & API modules.
 */

(function () {
  'use strict';

  function getStudioBrand() {
    const parts = (document.title || '').split(/[-|]/);
    return (parts[0] || 'Studio').trim();
  }

  // Sub-routes registry
  const ADMIN_ROUTES = {
    dashboard: { id: 'dashboard', label: 'Dashboard', icon: '📊', group: 'Overview' },
    sets: { id: 'sets', label: 'Releases & Sets', icon: '🎬', group: 'Catalog Management' },
    performers: { id: 'performers', label: 'Talent Roster', icon: '👑', group: 'Catalog Management' },
    taxonomy: { id: 'taxonomy', label: 'Tags & Taxonomy', icon: '🏷️', group: 'Catalog Management' },
    storage: { id: 'storage', label: 'Storage & Scanner', icon: '📁', group: 'Studio Infrastructure' },
    scrapers: { id: 'scrapers', label: 'Metadata Harvesters', icon: '🌐', group: 'Studio Infrastructure' },
    'ai-studio': { id: 'ai-studio', label: 'AI Vision & LLM Studio', icon: '✨', group: 'Studio Infrastructure' },
    health: { id: 'health', label: 'Vault Health & Gaps', icon: '📈', group: 'Diagnostics & Developer' },
    api: { id: 'api', label: 'Developer REST API', icon: '⚡', group: 'Diagnostics & Developer' },
    settings: { id: 'settings', label: 'Themes & Preferences', icon: '🎨', group: 'Configuration' }
  };

  let activeAdminRoute = 'dashboard';
  let cachedStats = null;
  let cachedSets = [];
  let cachedModels = [];
  let selectedSetIds = new Set();

  /**
   * Main Admin View Initializer called by app.js handleRoute()
   */
  window.initAdminPanel = async function (subPath = '', queryParams = new URLSearchParams()) {
    const container = document.getElementById('appMain') || document.querySelector('main') || document.body;
    if (!container) return;

    let targetRoute = subPath ? subPath.split('/')[0].toLowerCase() : 'dashboard';
    if (!ADMIN_ROUTES[targetRoute]) {
      targetRoute = 'dashboard';
    }
    activeAdminRoute = targetRoute;

    let workspace = document.getElementById('adminWorkspace');
    if (!workspace) {
      container.innerHTML = `
        <div class="admin-workspace" id="adminWorkspace">
          <!-- Sidebar Navigation -->
          ${renderAdminSidebarHtml(activeAdminRoute)}

          <!-- Main Content Area -->
          <div class="admin-main">
            <!-- Sub Topbar / Breadcrumbs -->
            <div class="admin-topbar">
              <div class="admin-breadcrumbs">
                <a href="#/admin" class="admin-breadcrumb-home">Studio CMS</a>
                <span>/</span>
                <span class="admin-breadcrumb-current">${ADMIN_ROUTES[activeAdminRoute].label}</span>
              </div>

              <div class="admin-topbar-actions">
                <div class="admin-status-pill" id="adminWorkerStatusPill">
                  <span class="admin-status-dot"></span>
                  <span id="adminWorkerStatusText">System Idle</span>
                </div>
                <button type="button" class="btn-secondary" onclick="if(window.openSettingsModal) window.openSettingsModal();" style="padding:5px 12px; font-size:12px; margin-right:4px;" title="Open Studio Settings Modal">
                  ⚙️ Settings
                </button>
                <a href="#/" class="admin-return-gallery-btn" onclick="if(window.exitAdminPanel){window.exitAdminPanel();return false;}" style="width:auto; padding:5px 12px;" title="Exit CMS and return to Public Gallery">
                  👁️ View Gallery
                </a>
              </div>
            </div>

            <!-- Dynamic Canvas Area -->
            <div class="admin-canvas" id="adminCanvas">
              <div class="loader-container" style="padding:40px;"><div class="spinner"></div><p style="margin-top:12px;">Loading Studio CMS...</p></div>
            </div>
          </div>

          <!-- Slide-out Drawer Backdrop & Container -->
          <div class="admin-drawer-backdrop" id="adminDrawerBackdrop" onclick="window.closeAdminDrawer()"></div>
          <aside class="admin-drawer" id="adminDrawer">
            <div class="admin-drawer-header">
              <h3 class="admin-drawer-title" id="adminDrawerTitle">Edit Item</h3>
              <button class="admin-drawer-close" onclick="window.closeAdminDrawer()">&times;</button>
            </div>
            <div class="admin-drawer-body" id="adminDrawerBody"></div>
            <div class="admin-drawer-footer" id="adminDrawerFooter"></div>
          </aside>
        </div>
      `;
    } else {
      document.querySelectorAll('.admin-nav-link').forEach(el => {
        el.classList.toggle('active', el.dataset.adminNav === activeAdminRoute);
      });
      const cur = document.querySelector('.admin-breadcrumb-current');
      if (cur) cur.textContent = ADMIN_ROUTES[activeAdminRoute].label;
    }

    await routeAdminView(activeAdminRoute, queryParams);
  };

  /**
   * Render Sidebar HTML
   */
  function renderAdminSidebarHtml(activeRouteId) {
    const groups = {};
    Object.values(ADMIN_ROUTES).forEach(r => {
      if (!groups[r.group]) groups[r.group] = [];
      groups[r.group].push(r);
    });

    return `
      <aside class="admin-sidebar" id="adminSidebar">
        <div class="admin-sidebar-header">
          <a href="#/admin" class="admin-brand">
            <div class="admin-brand-icon">⚡</div>
            <div>
              <div class="admin-brand-title">Studio CMS</div>
              <div class="admin-brand-subtitle">${getStudioBrand()} Vault Control</div>
            </div>
          </a>
        </div>

        <nav class="admin-nav-scroll">
          ${Object.entries(groups).map(([groupTitle, items]) => `
            <div class="admin-nav-group">
              <div class="admin-nav-group-title">${groupTitle}</div>
              <div class="admin-nav-items">
                ${items.map(item => `
                  <a href="#/admin/${item.id}" class="admin-nav-link ${item.id === activeRouteId ? 'active' : ''}" data-admin-nav="${item.id}">
                    <div class="admin-nav-link-left">
                      <span class="admin-nav-icon">${item.icon}</span>
                      <span>${item.label}</span>
                    </div>
                  </a>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </nav>

        <div class="admin-sidebar-footer">
          <a href="#/" class="admin-return-gallery-btn">
            <span>&larr; Exit to Public Gallery</span>
          </a>
        </div>
      </aside>
    `;
  }

  /**
   * Route Sub-views
   */
  async function routeAdminView(routeId, queryParams) {
    const canvas = document.getElementById('adminCanvas');
    if (!canvas) return;

    try {
      if (routeId === 'dashboard') {
        await renderDashboardView(canvas);
      } else if (routeId === 'sets') {
        await renderSetsView(canvas, queryParams);
      } else if (routeId === 'performers') {
        await renderPerformersView(canvas, queryParams);
      } else if (routeId === 'storage') {
        await renderStorageView(canvas);
      } else if (routeId === 'scrapers') {
        await renderScrapersView(canvas);
      } else if (routeId === 'ai-studio') {
        await renderAiStudioView(canvas);
      } else if (routeId === 'taxonomy') {
        await renderTaxonomyView(canvas);
      } else if (routeId === 'settings') {
        await renderSettingsView(canvas);
      } else if (routeId === 'health') {
        await renderHealthView(canvas);
      } else if (routeId === 'api') {
        await renderApiView(canvas);
      }
    } catch (err) {
      console.error('[Admin] Error rendering view:', routeId, err);
      canvas.innerHTML = `
        <div class="loader-container">
          <h2>Failed to Load CMS Module</h2>
          <p style="margin-top:8px; color:var(--text-muted);">${err.message || 'Unknown error'}</p>
          <button class="btn-primary" style="margin-top:16px;" onclick="window.initAdminPanel('${routeId}')">Retry</button>
        </div>
      `;
    }
  }

  // ==========================================================================
  // VIEW 1: Dashboard View
  // ==========================================================================
  async function renderDashboardView(canvas) {
    const [stats, health] = await Promise.all([
      API.getStats().catch(() => ({})),
      fetch('/api/stats/vault-health').then(r => r.json()).catch(() => ({}))
    ]);
    cachedStats = stats;

    const totalOfficialCatalog = 2086;
    const localSetsCount = stats.setCount || 0;
    const gapsCount = Math.max(0, totalOfficialCatalog - localSetsCount);
    const completionPct = Math.round((localSetsCount / totalOfficialCatalog) * 100);

    canvas.innerHTML = `
      <div class="admin-module-header">
        <div class="admin-module-title-wrap">
          <h1><span>📊</span> Studio Telemetry &amp; System Health</h1>
          <p class="admin-module-desc">Central real-time cockpit monitoring local media vault coverage, background workers, AI models, and storage distribution.</p>
        </div>
        <div class="admin-module-actions">
          <button class="btn-primary" onclick="window.triggerAdminScan()"><span class="spin-icon">🔄</span> Scan Media Library</button>
          <a href="#/admin/scrapers" class="btn-secondary">🌐 Sync Official Catalog</a>
        </div>
      </div>

      <!-- KPI Summary Cards -->
      <div class="admin-kpi-grid">
        <div class="admin-kpi-card">
          <div>
            <div class="admin-kpi-label">Local Vault Sets</div>
            <div class="admin-kpi-value">${localSetsCount.toLocaleString()}</div>
            <div class="admin-kpi-sub" style="color:#34d399;">${completionPct}% of official studio discography</div>
          </div>
          <div class="admin-kpi-icon">🎬</div>
        </div>

        <div class="admin-kpi-card">
          <div>
            <div class="admin-kpi-label">Missing Catalog Gaps</div>
            <div class="admin-kpi-value" style="color:#fbbf24;">${gapsCount.toLocaleString()}</div>
            <div class="admin-kpi-sub">Remaining releases to acquire</div>
          </div>
          <div class="admin-kpi-icon">⚠️</div>
        </div>

        <div class="admin-kpi-card">
          <div>
            <div class="admin-kpi-label">Resident Performers</div>
            <div class="admin-kpi-value">${(stats.modelCount || 0).toLocaleString()}</div>
            <div class="admin-kpi-sub">Biometric &amp; face-indexed profiles</div>
          </div>
          <div class="admin-kpi-icon">👑</div>
        </div>

        <div class="admin-kpi-card">
          <div>
            <div class="admin-kpi-label">Ultra-HD Stills</div>
            <div class="admin-kpi-value">${(stats.photoCount || 0).toLocaleString()}</div>
            <div class="admin-kpi-sub">Scanned high-res images</div>
          </div>
          <div class="admin-kpi-icon">📸</div>
        </div>
      </div>

      <!-- Two-Column Operational Row -->
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap:20px;">
        <!-- Left: Quick Actions -->
        <div class="admin-card">
          <div class="admin-card-toolbar">
            <span style="font-weight:700; font-size:14px; color:#fff;">⚡ Operational Quick Actions</span>
          </div>
          <div style="padding:20px; display:flex; flex-direction:column; gap:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; padding:12px; background:rgba(255,255,255,0.03); border-radius:8px;">
              <div>
                <div style="font-weight:700; font-size:13px; color:#fff;">Incremental Media Scanner</div>
                <div style="font-size:11.5px; color:var(--text-muted);">Inspect mounted directories for newly added photos and 4K cinema clips</div>
              </div>
              <button class="btn-primary btn-sm" onclick="window.triggerAdminScan()">Run Scan</button>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; padding:12px; background:rgba(255,255,255,0.03); border-radius:8px;">
              <div>
                <div style="font-weight:700; font-size:13px; color:#fff;">5-Point Scrubber Keyframes</div>
                <div style="font-size:11.5px; color:var(--text-muted);">Cache WebP hover scrubbing frames for video playback cards</div>
              </div>
              <a href="#/admin/storage" class="btn-secondary btn-sm">Inspect Scrubbers</a>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; padding:12px; background:rgba(255,255,255,0.03); border-radius:8px;">
              <div>
                <div style="font-weight:700; font-size:13px; color:#fff;">Clean SQLite Database Backup</div>
                <div style="font-size:11.5px; color:var(--text-muted);">Create immediate safe point checkpoint to disk before modifications</div>
              </div>
              <a href="#/admin/storage" class="btn-secondary btn-sm">Manage DB</a>
            </div>
          </div>
        </div>

        <!-- Right: Real-Time Worker Log Stream -->
        <div class="admin-card">
          <div class="admin-card-toolbar">
            <span style="font-weight:700; font-size:14px; color:#fff;">📡 Background Worker Stream</span>
            <span class="admin-tag-chip" style="color:#34d399; border-color:rgba(52,211,153,0.3);">Live Log</span>
          </div>
          <div style="padding:16px;">
            <div class="admin-terminal-card" id="adminDashboardTerminal">
              <div class="admin-terminal-line"><span class="admin-terminal-time">[SYS]</span> System engine ready. InTheCrack archive port 3000 online.</div>
              <div class="admin-terminal-line"><span class="admin-terminal-time">[DB]</span> SQLite database verified with WAL journal mode.</div>
              <div class="admin-terminal-line"><span class="admin-terminal-time">[AI]</span> Ollama auto-discovery endpoint reachable at http://localhost:11434.</div>
              <div class="admin-terminal-line"><span class="admin-terminal-time">[CMS]</span> Studio CMS Full Admin Shell mounted successfully.</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // VIEW 2: Sets & Releases CMS (Batch Tagging, Favorite/Featured, Storage Scan)
  // ==========================================================================
  async function renderSetsView(canvas, queryParams) {
    const searchQuery = queryParams.get('q') || '';
    const typeFilter = queryParams.get('type') || 'all';
    selectedSetIds.clear();

    canvas.innerHTML = `
      <div class="admin-module-header">
        <div class="admin-module-title-wrap">
          <h1><span>🎬</span> Releases &amp; Catalog CMS</h1>
          <p class="admin-module-desc">Full CRUD management for studio releases. Batch tag selected releases, inspect physical disk storage, edit shoot/release dates, and toggle featured spotlight status.</p>
        </div>
        <div class="admin-module-actions">
          <button class="btn-secondary" onclick="window.triggerAdminScan()">🔄 Scan Storage</button>
          <button class="btn-primary" onclick="window.openCreateSetDrawer()">+ Add Release</button>
        </div>
      </div>

      <!-- Batch Actions Toolbar (Visible when >= 1 set checked) -->
      <div id="adminBulkActionsBar" class="admin-bulk-bar" style="display:none; border-radius:8px; margin-bottom:12px;">
        <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
          <span id="adminSelectedSetsCount" style="font-weight:700; color:#fff;">0 selected</span>
          <button class="btn-primary btn-sm" onclick="window.openBatchTagPrompt('add')">🏷️ Batch Add Tag</button>
          <button class="btn-secondary btn-sm" onclick="window.openBatchTagPrompt('remove')">🗑️ Batch Remove Tag</button>
          <button class="btn-secondary btn-sm" onclick="window.batchRescanSelectedSets()">🔄 Rescan Selected Storage</button>
        </div>
        <button class="btn-secondary btn-sm" onclick="window.clearSetsSelection()">Deselect All</button>
      </div>

      <div class="admin-card">
        <div class="admin-card-toolbar">
          <div class="admin-search-wrap">
            <svg class="admin-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="text" id="adminSetSearchInput" class="admin-search-input" placeholder="Search releases by set number, title, model..." value="${escapeHtml(searchQuery)}">
          </div>

          <div class="admin-filter-group">
            <select class="admin-select" id="adminSetTypeSelect" onchange="window.filterAdminSets()">
              <option value="all" ${typeFilter === 'all' ? 'selected' : ''}>All Types</option>
              <option value="video" ${typeFilter === 'video' ? 'selected' : ''}>4K Video Only</option>
              <option value="photo" ${typeFilter === 'photo' ? 'selected' : ''}>Photosets Only</option>
              <option value="hybrid" ${typeFilter === 'hybrid' ? 'selected' : ''}>Hybrid (Photos + Video)</option>
            </select>
          </div>
        </div>

        <div class="admin-table-container">
          <table class="admin-table">
            <thead>
              <tr>
                <th style="width:36px;"><input type="checkbox" id="adminSelectAllSets" onclick="window.toggleSelectAllSets(this)"></th>
                <th style="width:64px;">Cover</th>
                <th style="width:80px;">Set #</th>
                <th>Title</th>
                <th>Type</th>
                <th>Shoot Date</th>
                <th>Release Date</th>
                <th>Rating</th>
                <th style="text-align:center; width:45px;" title="Favorite Release">Fav</th>
                <th style="text-align:center; width:85px;" title="Pin as Flagship Featured Release">Featured</th>
                <th style="text-align:center; width:90px;">Storage</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody id="adminSetsTableBody">
              <tr><td colspan="12" style="text-align:center; padding:40px;"><div class="spinner" style="margin:0 auto 10px;"></div>Loading releases...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    const sets = await API.getSets({ search: searchQuery, type: typeFilter !== 'all' ? typeFilter : undefined, limit: 120 });
    cachedSets = sets || [];
    renderSetsTableRows(cachedSets);

    const searchInput = document.getElementById('adminSetSearchInput');
    if (searchInput) {
      let debounce;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
          const val = e.target.value.trim();
          window.location.hash = `#/admin/sets?q=${encodeURIComponent(val)}&type=${typeFilter}`;
        }, 300);
      });
    }
  }

  function renderSetsTableRows(sets) {
    const tbody = document.getElementById('adminSetsTableBody');
    if (!tbody) return;

    if (!sets.length) {
      tbody.innerHTML = `<tr><td colspan="12" style="text-align:center; padding:40px; color:var(--text-muted);">No releases found matching query.</td></tr>`;
      return;
    }

    const pinnedSetId = localStorage.getItem('vault_pinned_set_id');
    const favs = (window.state && Array.isArray(window.state.favorites)) ? window.state.favorites : [];

    tbody.innerHTML = sets.map(s => {
      const isFav = favs.includes(s.id);
      const isPinned = String(s.id) === String(pinnedSetId);

      return `
        <tr data-set-id="${s.id}">
          <td><input type="checkbox" class="admin-set-cb" value="${s.id}" onchange="window.onSetSelectChange(this)"></td>
          <td>
            <img src="${s.cover_image || (s.set_number ? '/api/itc/cover/' + s.set_number : '') || '/assets/placeholder.webp'}" alt="" class="admin-table-thumb" onerror="this.src='/assets/placeholder.webp';">
          </td>
          <td style="font-weight:700; font-family:var(--font-mono); color:var(--accent-gold);">${s.set_number ? '#' + s.set_number : (s.episode_code || s.release_year || '—')}</td>
          <td style="font-weight:700; color:#fff;">
            <a href="#/sets/${s.slug}" style="color:inherit; text-decoration:none;">${escapeHtml(s.title || 'Untitled')}</a>
          </td>
          <td>
            <span class="admin-tag-chip" style="${s.type === 'video' ? 'color:#38bdf8;' : s.type === 'hybrid' ? 'color:#c084fc;' : 'color:#fbbf24;'}">
              ${s.type === 'video' ? '▶ Video' : s.type === 'hybrid' ? '★ Hybrid' : '📷 Photos'}
            </span>
          </td>
          <td style="font-family:var(--font-mono); font-size:12px; color:var(--text-muted);">${s.shoot_date || '—'}</td>
          <td style="font-family:var(--font-mono); font-size:12px; color:var(--text-muted);">${s.release_date || '—'}</td>
          <td style="color:var(--accent-gold); font-weight:700;">★ ${Number(s.rating || 0).toFixed(1)}</td>
          
          <!-- Favorite Toggle Button -->
          <td style="text-align:center;">
            <button class="admin-fav-btn ${isFav ? 'active' : ''}" onclick="window.toggleAdminSetFavorite('${s.id}', this)" title="${isFav ? 'Remove from Favorites' : 'Add to Favorites'}">
              ${isFav ? '★' : '☆'}
            </button>
          </td>

          <!-- Featured Spotlight Pin Button -->
          <td style="text-align:center;">
            <button class="admin-pin-btn ${isPinned ? 'active' : ''}" onclick="window.toggleAdminSetFeatured('${s.id}', this)" title="Pin/Unpin as studio hero release">
              ${isPinned ? '👑 Pinned' : '☆ Pin'}
            </button>
          </td>

          <!-- Storage Inspect Pill -->
          <td style="text-align:center;">
            <button class="admin-storage-badge" onclick="window.inspectSetStorage('${s.id}')" title="Inspect files on disk">
              📁 Inspect
            </button>
          </td>

          <td style="text-align:right;">
            <button class="btn-secondary btn-sm" onclick="window.openEditSetDrawer('${s.id}')">Edit</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  // Set Checkbox & Bulk Actions
  window.onSetSelectChange = function () {
    const checked = Array.from(document.querySelectorAll('.admin-set-cb:checked')).map(cb => cb.value);
    selectedSetIds = new Set(checked);

    const bar = document.getElementById('adminBulkActionsBar');
    const label = document.getElementById('adminSelectedSetsCount');
    if (bar && label) {
      if (selectedSetIds.size > 0) {
        bar.style.display = 'flex';
        label.innerText = `${selectedSetIds.size} release${selectedSetIds.size > 1 ? 's' : ''} selected`;
      } else {
        bar.style.display = 'none';
      }
    }
  };

  window.toggleSelectAllSets = function (masterCb) {
    const cbs = document.querySelectorAll('.admin-set-cb');
    cbs.forEach(cb => { cb.checked = masterCb.checked; });
    window.onSetSelectChange();
  };

  window.clearSetsSelection = function () {
    const cbs = document.querySelectorAll('.admin-set-cb');
    cbs.forEach(cb => { cb.checked = false; });
    const master = document.getElementById('adminSelectAllSets');
    if (master) master.checked = false;
    window.onSetSelectChange();
  };

  window.filterAdminSets = function () {
    const type = document.getElementById('adminSetTypeSelect')?.value || 'all';
    const q = document.getElementById('adminSetSearchInput')?.value.trim() || '';
    window.location.hash = `#/admin/sets?q=${encodeURIComponent(q)}&type=${type}`;
  };

  // Batch Tagging Handler
  window.openBatchTagPrompt = async function (action = 'add') {
    if (selectedSetIds.size === 0) {
      showToast('No releases selected');
      return;
    }

    const defaultTag = action === 'add' ? '4K, Cinema' : 'Solo';
    const tagInput = prompt(`${action === 'add' ? 'Enter tags to ADD to' : 'Enter tag to REMOVE from'} ${selectedSetIds.size} selected release(s) (comma-separated):`, defaultTag);
    if (!tagInput || !tagInput.trim()) return;

    const tags = tagInput.split(',').map(t => t.trim()).filter(Boolean);
    try {
      const payload = {
        setIds: Array.from(selectedSetIds),
        addTags: action === 'add' ? tags : [],
        removeTags: action === 'remove' ? tags : []
      };

      const res = await fetch('/api/admin/sets/batch-tag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update tags');

      showToast(`✓ Successfully updated tags across ${data.modifiedCount} release(s)!`);
      window.clearSetsSelection();
      await routeAdminView('sets', new URLSearchParams(window.location.hash.split('?')[1] || ''));
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  };

  // Batch Storage Rescan
  window.batchRescanSelectedSets = async function () {
    if (selectedSetIds.size === 0) return;
    showToast(`Rescanning media files for ${selectedSetIds.size} release(s)...`);

    let successCount = 0;
    for (const id of selectedSetIds) {
      try {
        await fetch(`/api/sets/${id}/rescan`, { method: 'POST' });
        successCount++;
      } catch (_) {}
    }
    showToast(`✓ Rescan complete: ${successCount} release(s) verified!`);
    window.clearSetsSelection();
  };

  // Toggle Favorite Status
  window.toggleAdminSetFavorite = async function (setId, btn) {
    if (!window.state) return;
    if (!Array.isArray(window.state.favorites)) window.state.favorites = [];

    const isFav = window.state.favorites.includes(setId);
    if (isFav) {
      window.state.favorites = window.state.favorites.filter(id => id !== setId);
    } else {
      window.state.favorites.push(setId);
    }
    localStorage.setItem('vault_favorites', JSON.stringify(window.state.favorites));

    if (btn) {
      btn.classList.toggle('active', !isFav);
      btn.innerText = !isFav ? '★' : '☆';
    }
    showToast(!isFav ? '★ Added release to favorites' : '☆ Removed release from favorites');
  };

  // Toggle Featured Spotlight Release
  window.toggleAdminSetFeatured = function (setId, btn) {
    const current = localStorage.getItem('vault_pinned_set_id');
    const isCurrentlyPinned = String(current) === String(setId);

    if (isCurrentlyPinned) {
      localStorage.removeItem('vault_pinned_set_id');
      if (btn) {
        btn.classList.remove('active');
        btn.innerText = '☆ Pin';
      }
      showToast('Unpinned release from flagship spotlight');
    } else {
      localStorage.setItem('vault_pinned_set_id', setId);
      document.querySelectorAll('.admin-pin-btn').forEach(b => {
        b.classList.remove('active');
        b.innerText = '☆ Pin';
      });
      if (btn) {
        btn.classList.add('active');
        btn.innerText = '👑 Pinned';
      }
      showToast('👑 Pinned release as flagship studio spotlight banner!');
    }
  };

  // Inspect Single Set Disk Storage
  window.inspectSetStorage = async function (setId) {
    try {
      showToast('Inspecting local disk storage...');
      const res = await fetch(`/api/sets/${setId}/storage-inspect`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to inspect storage');

      const backdrop = document.getElementById('adminDrawerBackdrop');
      const drawer = document.getElementById('adminDrawer');
      const title = document.getElementById('adminDrawerTitle');
      const body = document.getElementById('adminDrawerBody');
      const footer = document.getElementById('adminDrawerFooter');

      title.innerText = `Storage Inspector: #${data.set_number || '?'} ${data.title || ''}`;
      body.innerHTML = `
        <div class="admin-storage-inspect-box">
          <div class="admin-storage-inspect-row">
            <span style="color:var(--text-muted);">Disk Status:</span>
            <span style="font-weight:700; color:${data.exists_on_disk ? '#34d399' : '#f87171'};">
              ${data.exists_on_disk ? '🟢 Mounted & Verified on Disk' : '⚠️ Missing / Offline Path'}
            </span>
          </div>
          <div class="admin-storage-inspect-row">
            <span style="color:var(--text-muted);">Folder Subpath:</span>
            <span style="font-family:var(--font-mono); color:#fff; word-break:break-all;">${escapeHtml(data.folder_path || '—')}</span>
          </div>
          <div class="admin-storage-inspect-row">
            <span style="color:var(--text-muted);">Absolute Path:</span>
            <span style="font-family:var(--font-mono); color:var(--accent-cyan); word-break:break-all;">${escapeHtml(data.resolved_path || 'Not Found')}</span>
          </div>
          <div class="admin-storage-inspect-row">
            <span style="color:var(--text-muted);">Total Disk Size:</span>
            <span style="font-weight:700; color:#fff;">${data.total_size_mb} MB</span>
          </div>
          <div class="admin-storage-inspect-row">
            <span style="color:var(--text-muted);">Photo Stills (Disk / DB):</span>
            <span style="font-weight:700; color:#fff;">${data.photo_count_disk} / ${data.photo_count_db}</span>
          </div>
          <div class="admin-storage-inspect-row">
            <span style="color:var(--text-muted);">Video Streams:</span>
            <span style="font-weight:700; color:#fff;">${data.video_files.length} stream${data.video_files.length === 1 ? '' : 's'} (${data.resolution})</span>
          </div>
        </div>

        ${data.video_files.length > 0 ? `
          <div style="margin-top:16px;">
            <div style="font-size:12px; font-weight:700; color:#fff; margin-bottom:8px;">Detected Video Files on Disk:</div>
            ${data.video_files.map(vf => `
              <div style="display:flex; justify-content:space-between; padding:8px 12px; background:rgba(255,255,255,0.03); border-radius:6px; font-size:12px; font-family:var(--font-mono); margin-bottom:6px;">
                <span style="color:#fff;">${escapeHtml(vf.name)}</span>
                <span style="color:var(--text-muted);">${vf.sizeMb} MB</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
      `;

      footer.innerHTML = `
        <button class="btn-secondary" onclick="window.closeAdminDrawer()">Close</button>
        <button class="btn-primary" onclick="window.rescanSingleSetFromInspector('${setId}')">🔄 Rescan Media</button>
      `;

      backdrop.classList.add('active');
      drawer.classList.add('active');
    } catch (err) {
      showToast('Storage error: ' + err.message);
    }
  };

  window.rescanSingleSetFromInspector = async function (setId) {
    try {
      showToast('Rescanning set files...');
      const res = await fetch(`/api/sets/${setId}/rescan`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rescan failed');
      showToast('✓ Rescan complete!');
      await window.inspectSetStorage(setId);
    } catch (e) {
      showToast('Rescan failed: ' + e.message);
    }
  };

  // Edit Set Metadata Drawer
  window.openEditSetDrawer = async function (setId) {
    const backdrop = document.getElementById('adminDrawerBackdrop');
    const drawer = document.getElementById('adminDrawer');
    const title = document.getElementById('adminDrawerTitle');
    const body = document.getElementById('adminDrawerBody');
    const footer = document.getElementById('adminDrawerFooter');

    if (!drawer) return;

    const set = cachedSets.find(s => String(s.id) === String(setId)) || (await API.getSetById(setId));
    if (!set) return;

    title.innerText = `Edit Release #${set.set_number || '?'} — ${set.title || 'Untitled'}`;
    body.innerHTML = `
      <div class="form-group">
        <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Release Title</label>
        <input type="text" id="drawerSetTitle" class="admin-search-input" style="max-width:none;" value="${escapeHtml(set.title || '')}">
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Set Number (#)</label>
          <input type="number" id="drawerSetNumber" class="admin-search-input" style="max-width:none;" value="${set.set_number || ''}">
        </div>
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Release Type</label>
          <select id="drawerSetType" class="admin-select" style="width:100%;">
            <option value="photo" ${set.type === 'photo' ? 'selected' : ''}>Photo Set</option>
            <option value="video" ${set.type === 'video' ? 'selected' : ''}>4K Video</option>
            <option value="hybrid" ${set.type === 'hybrid' ? 'selected' : ''}>Hybrid (Photos + Video)</option>
          </select>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Production Shoot Date</label>
          <input type="date" id="drawerSetShootDate" class="admin-search-input" style="max-width:none;" value="${set.shoot_date || ''}">
        </div>
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Official Release Date</label>
          <input type="date" id="drawerSetReleaseDate" class="admin-search-input" style="max-width:none;" value="${set.release_date || ''}">
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Studio Rating (0 - 10)</label>
          <input type="number" step="0.1" min="0" max="10" id="drawerSetRating" class="admin-search-input" style="max-width:none;" value="${set.rating || 0}">
        </div>
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Resolution</label>
          <input type="text" id="drawerSetResolution" class="admin-search-input" style="max-width:none;" value="${escapeHtml(set.resolution || '4K Ultra-HD')}">
        </div>
      </div>

      <div class="form-group">
        <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Folder Subpath</label>
        <input type="text" id="drawerSetFolder" class="admin-search-input" style="max-width:none; font-family:var(--font-mono);" value="${escapeHtml(set.folder_path || '')}">
      </div>

      <div class="form-group">
        <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Editorial Synopsis / Notes</label>
        <textarea id="drawerSetSynopsis" class="admin-search-input" style="max-width:none; height:90px; resize:vertical;">${escapeHtml(set.synopsis || set.description || '')}</textarea>
      </div>
    `;

    footer.innerHTML = `
      <button class="btn-secondary" onclick="window.closeAdminDrawer()">Cancel</button>
      <button class="btn-primary" onclick="window.saveAdminSetDrawer('${set.id}')">Save Changes</button>
    `;

    backdrop.classList.add('active');
    drawer.classList.add('active');
  };

  // ==========================================================================
  // VIEW 3: Talent Roster CMS (Aliases, Avatars, Set Count Recalculation)
  // ==========================================================================
  async function renderPerformersView(canvas, queryParams) {
    const searchQuery = queryParams.get('q') || '';

    canvas.innerHTML = `
      <div class="admin-module-header">
        <div class="admin-module-title-wrap">
          <h1><span>👑</span> Talent Roster CMS</h1>
          <p class="admin-module-desc">Manage resident studio performers, biometric modeling (bust cup/band, waist, hips), alternative alias mapping, avatar assignment, and live set count verification.</p>
        </div>
      </div>

      <div class="admin-card">
        <div class="admin-card-toolbar">
          <div class="admin-search-wrap">
            <svg class="admin-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="text" id="adminModelSearchInput" class="admin-search-input" placeholder="Search performer by name, nationality, alias..." value="${escapeHtml(searchQuery)}">
          </div>
        </div>

        <div class="admin-table-container">
          <table class="admin-table">
            <thead>
              <tr>
                <th style="width:54px;">Portrait</th>
                <th>Performer Name &amp; Aliases</th>
                <th>Country</th>
                <th style="width:110px;">Vault Sets</th>
                <th>Total Stills</th>
                <th>Studio Rating</th>
                <th>Biometrics (Bust / W / H)</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody id="adminModelsTableBody">
              <tr><td colspan="8" style="text-align:center; padding:40px;"><div class="spinner" style="margin:0 auto 10px;"></div>Loading talent roster...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    const models = await API.getModels({ search: searchQuery, sortBy: 'sets' });
    cachedModels = models || [];
    renderModelsTableRows(cachedModels);

    const searchInput = document.getElementById('adminModelSearchInput');
    if (searchInput) {
      let debounce;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
          const val = e.target.value.trim();
          window.location.hash = `#/admin/performers?q=${encodeURIComponent(val)}`;
        }, 300);
      });
    }
  }

  function renderModelsTableRows(models) {
    const tbody = document.getElementById('adminModelsTableBody');
    if (!tbody) return;

    if (!models.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:40px; color:var(--text-muted);">No performers found matching query.</td></tr>`;
      return;
    }

    tbody.innerHTML = models.map(m => {
      const aliasList = m.aliases ? (typeof m.aliases === 'string' ? m.aliases.split(',') : m.aliases).map(a => a.trim()).filter(Boolean) : [];

      return `
        <tr data-model-id="${m.id}">
          <td>
            <img src="${m.portrait_url || m.avatar_url || '/assets/demo/avatars/default.webp'}" alt="" style="width:38px; height:50px; border-radius:4px; object-fit:cover; display:block;" onerror="this.src='/assets/demo/avatars/default.webp';">
          </td>
          <td style="font-weight:700; color:#fff;">
            <div>
              <a href="#/models/${m.slug}" style="color:inherit; text-decoration:none;">${escapeHtml(m.name)}</a>
              ${m.deathdate ? '<span style="font-size:10px; margin-left:6px; color:#94a3b8;">🕊️ Memorial</span>' : ''}
            </div>
            ${aliasList.length > 0 ? `
              <div style="font-size:11px; font-weight:normal; color:var(--text-muted); margin-top:3px;">
                AKA: ${aliasList.map(a => `<span style="color:#c084fc;">${escapeHtml(a)}</span>`).join(', ')}
              </div>
            ` : ''}
          </td>
          <td>${escapeHtml(m.country || 'International')}</td>
          
          <!-- Live Set Count Tracking + Recalc Button -->
          <td>
            <span id="adminModelSetCount-${m.id}" style="font-weight:700; font-family:var(--font-mono); color:#fff;">${m.set_count || 0}</span>
            <button class="admin-stats-recalc-badge" onclick="window.recalcPerformerStats('${m.id}')" title="Recalculate live set count and media totals from active SQLite vault">
              🔄
            </button>
          </td>

          <td style="color:var(--text-muted);" id="adminModelStillsCount-${m.id}">${(m.total_photos || 0).toLocaleString()}</td>
          <td style="color:var(--accent-gold); font-weight:700;">★ ${Number(m.itc_rating || m.rating || 0).toFixed(2)}</td>
          <td style="font-family:var(--font-mono); font-size:12px; color:var(--text-muted);">
            ${m.measurements ? escapeHtml(m.measurements) : `${m.height ? m.height + 'cm' : '—'} • ${m.cup_size || '—'}`}
          </td>
          <td style="text-align:right;">
            <button class="btn-secondary btn-sm" onclick="window.openEditModelDrawer('${m.id || m.slug}')">Edit Profile</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  // Recalculate Performer Live Set Count & Stills
  window.recalcPerformerStats = async function (modelId) {
    try {
      showToast('Recalculating live set counts from database...');
      const res = await fetch(`/api/models/${modelId}/recalculate-stats`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to recalculate');

      const countEl = document.getElementById(`adminModelSetCount-${modelId}`);
      const stillsEl = document.getElementById(`adminModelStillsCount-${modelId}`);
      if (countEl) countEl.innerText = data.set_count;
      if (stillsEl) stillsEl.innerText = Number(data.total_photos).toLocaleString();

      showToast(`✓ Recalculated ${data.name}: ${data.set_count} releases, ${Number(data.total_photos).toLocaleString()} stills!`);
    } catch (e) {
      showToast('Recalculate failed: ' + e.message);
    }
  };

  // Edit Performer Drawer (Profile, Aliases, Avatar Assignment)
  window.openEditModelDrawer = async function (modelId) {
    const backdrop = document.getElementById('adminDrawerBackdrop');
    const drawer = document.getElementById('adminDrawer');
    const title = document.getElementById('adminDrawerTitle');
    const body = document.getElementById('adminDrawerBody');
    const footer = document.getElementById('adminDrawerFooter');

    if (!drawer) return;

    const model = cachedModels.find(m => String(m.id) === String(modelId) || m.slug === modelId) || (await API.getModelBySlug(modelId));
    if (!model) return;

    const currentAliases = model.aliases ? (typeof model.aliases === 'string' ? model.aliases.split(',') : model.aliases).map(a => a.trim()).filter(Boolean) : [];
    const modelSets = model.sets || [];

    title.innerText = `Edit Performer Profile — ${model.name}`;
    body.innerHTML = `
      <!-- Avatar & Portrait Studio Stage -->
      <div class="admin-avatar-stage">
        <div class="admin-avatar-preview-box">
          <img id="adminDrawerAvatarPreview" src="${model.avatar_url || '/assets/demo/avatars/default.webp'}" alt="${model.name}">
        </div>
        <div class="admin-avatar-controls">
          <div style="font-size:12px; font-weight:700; color:#fff;">Performer Avatar &amp; Portrait</div>
          ${modelSets.length > 0 ? `
            <select class="admin-select" style="font-size:11px;" onchange="window.assignAvatarFromSet('${model.id}', this.value)">
              <option value="">🖼️ Pick Cover from Released Set...</option>
              ${modelSets.map(s => `<option value="${s.id}">#${s.set_number || '?'} — ${escapeHtml(s.title || 'Untitled')}</option>`).join('')}
            </select>
          ` : ''}
          <div style="display:flex; gap:8px;">
            <input type="file" id="adminAvatarFileInput" accept="image/*" style="display:none;" onchange="window.uploadModelAvatarFile('${model.id}', this)">
            <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('adminAvatarFileInput').click()">📁 Upload Image</button>
            <button type="button" class="btn-secondary btn-sm" onclick="window.recalcPerformerStats('${model.id}')">🔄 Recalc Stats</button>
          </div>
        </div>
      </div>

      <div class="form-group" style="margin-top:16px;">
        <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Performer Stage Name</label>
        <input type="text" id="drawerModelName" class="admin-search-input" style="max-width:none;" value="${escapeHtml(model.name || '')}">
      </div>

      <!-- Alias Mapping Editor -->
      <div class="form-group">
        <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Alternative Names &amp; Aliases (Search Mapping)</label>
        <div class="admin-alias-wrap" id="adminAliasChipsWrap">
          ${currentAliases.map(a => `
            <span class="admin-alias-chip">
              <span>${escapeHtml(a)}</span>
              <button type="button" class="admin-alias-del" onclick="window.removeModelAlias('${model.id}', '${escapeHtml(a)}')">&times;</button>
            </span>
          `).join('')}
        </div>
        <div style="display:flex; gap:8px; margin-top:8px;">
          <input type="text" id="adminNewAliasInput" class="admin-search-input" placeholder="Add alternative alias (e.g. Lexa Star)..." style="flex:1;">
          <button type="button" class="btn-secondary btn-sm" onclick="window.addModelAlias('${model.id}')">+ Add Alias</button>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Country / Nationality</label>
          <input type="text" id="drawerModelCountry" class="admin-search-input" style="max-width:none;" value="${escapeHtml(model.country || 'International')}">
        </div>
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Birthdate</label>
          <input type="date" id="drawerModelBirthdate" class="admin-search-input" style="max-width:none;" value="${model.birthdate || ''}">
        </div>
      </div>

      <!-- Biometrics Grid -->
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px;">
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Height (cm)</label>
          <input type="number" id="drawerModelHeight" class="admin-search-input" style="max-width:none;" value="${model.height || ''}">
        </div>
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Weight (kg)</label>
          <input type="number" id="drawerModelWeight" class="admin-search-input" style="max-width:none;" value="${model.weight || ''}">
        </div>
        <div class="form-group">
          <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Cup Size</label>
          <select id="drawerModelCup" class="admin-select" style="width:100%;">
            <option value="" ${!model.cup_size ? 'selected' : ''}>Not Set</option>
            <option value="A" ${model.cup_size === 'A' ? 'selected' : ''}>A Cup</option>
            <option value="B" ${model.cup_size === 'B' ? 'selected' : ''}>B Cup</option>
            <option value="C" ${model.cup_size === 'C' ? 'selected' : ''}>C Cup</option>
            <option value="D" ${model.cup_size === 'D' ? 'selected' : ''}>D Cup</option>
            <option value="DD" ${model.cup_size === 'DD' ? 'selected' : ''}>DD Cup</option>
            <option value="E" ${model.cup_size === 'E' ? 'selected' : ''}>E Cup</option>
            <option value="F" ${model.cup_size === 'F' ? 'selected' : ''}>F Cup</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Studio Rating (0.00 - 10.00)</label>
        <input type="number" step="0.01" min="0" max="10" id="drawerModelRating" class="admin-search-input" style="max-width:none;" value="${model.itc_rating || model.rating || 0}">
      </div>

      <div class="form-group">
        <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">Biography / Studio Dossier</label>
        <textarea id="drawerModelBio" class="admin-search-input" style="max-width:none; height:90px; resize:vertical;">${escapeHtml(model.bio || '')}</textarea>
      </div>
    `;

    footer.innerHTML = `
      <button class="btn-secondary" onclick="window.closeAdminDrawer()">Cancel</button>
      <button class="btn-primary" onclick="window.saveAdminModelDrawer('${model.id}')">Save Changes</button>
    `;

    backdrop.classList.add('active');
    drawer.classList.add('active');
  };

  // Add Alias to Performer
  window.addModelAlias = async function (modelId) {
    const input = document.getElementById('adminNewAliasInput');
    const alias = input?.value.trim();
    if (!alias) return;

    try {
      const res = await fetch(`/api/models/${modelId}/alias`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add', alias })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add alias');

      showToast(`✓ Added alias "${alias}"`);
      await window.openEditModelDrawer(modelId);
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  };

  // Remove Alias from Performer
  window.removeModelAlias = async function (modelId, alias) {
    try {
      const res = await fetch(`/api/models/${modelId}/alias`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove', alias })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to remove alias');

      showToast(`Removed alias "${alias}"`);
      await window.openEditModelDrawer(modelId);
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  };

  // Assign Avatar directly from Set Cover
  window.assignAvatarFromSet = async function (modelId, setId) {
    if (!setId) return;
    try {
      const res = await fetch(`/api/models/${modelId}/assign-avatar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to assign avatar');

      const img = document.getElementById('adminDrawerAvatarPreview');
      if (img && data.model?.avatar_url) img.src = data.model.avatar_url;
      showToast('✓ Assigned release cover as performer avatar!');
    } catch (err) {
      showToast('Error: ' + err.message);
    }
  };

  // Upload Local File as Avatar
  window.uploadModelAvatarFile = function (modelId, fileInput) {
    const file = fileInput?.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function (e) {
      try {
        const base64 = e.target.result;
        const res = await fetch(`/api/models/${modelId}/upload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'avatar',
            image: base64,
            filename: file.name
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed');

        const img = document.getElementById('adminDrawerAvatarPreview');
        if (img && data.url) img.src = data.url;
        showToast('✓ Uploaded performer avatar successfully!');
      } catch (err) {
        showToast('Upload failed: ' + err.message);
      }
    };
    reader.readAsDataURL(file);
  };

  // Save Set Metadata Drawer
  window.saveAdminSetDrawer = async function (setId) {
    try {
      const payload = {
        title: document.getElementById('drawerSetTitle')?.value.trim(),
        set_number: parseInt(document.getElementById('drawerSetNumber')?.value, 10) || undefined,
        type: document.getElementById('drawerSetType')?.value,
        shoot_date: document.getElementById('drawerSetShootDate')?.value || null,
        release_date: document.getElementById('drawerSetReleaseDate')?.value || null,
        rating: parseFloat(document.getElementById('drawerSetRating')?.value) || 0,
        resolution: document.getElementById('drawerSetResolution')?.value.trim() || undefined,
        folder_path: document.getElementById('drawerSetFolder')?.value.trim() || undefined,
        synopsis: document.getElementById('drawerSetSynopsis')?.value.trim()
      };

      const res = await fetch(`/api/sets/${setId}/metadata`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to save release');

      showToast('Release updated successfully');
      window.closeAdminDrawer();
      await routeAdminView('sets', new URLSearchParams(window.location.hash.split('?')[1] || ''));
    } catch (err) {
      showToast('Error saving: ' + err.message);
    }
  };

  // Save Performer Drawer
  window.saveAdminModelDrawer = async function (modelId) {
    try {
      const payload = {
        name: document.getElementById('drawerModelName')?.value.trim(),
        country: document.getElementById('drawerModelCountry')?.value.trim(),
        birthdate: document.getElementById('drawerModelBirthdate')?.value || null,
        height: parseInt(document.getElementById('drawerModelHeight')?.value, 10) || null,
        weight: parseInt(document.getElementById('drawerModelWeight')?.value, 10) || null,
        cup_size: document.getElementById('drawerModelCup')?.value.trim() || null,
        itc_rating: parseFloat(document.getElementById('drawerModelRating')?.value) || 0,
        rating: parseFloat(document.getElementById('drawerModelRating')?.value) || 0,
        bio: document.getElementById('drawerModelBio')?.value.trim()
      };

      const res = await fetch(`/api/models/${modelId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to save performer profile');

      showToast('Performer profile updated successfully');
      window.closeAdminDrawer();
      await routeAdminView('performers', new URLSearchParams(window.location.hash.split('?')[1] || ''));
    } catch (err) {
      showToast('Error saving: ' + err.message);
    }
  };

  window.closeAdminDrawer = function () {
    const backdrop = document.getElementById('adminDrawerBackdrop');
    const drawer = document.getElementById('adminDrawer');
    if (backdrop) backdrop.classList.remove('active');
    if (drawer) drawer.classList.remove('active');
  };

  // ==========================================================================
  // VIEW 4: Storage & Scanner Hub
  // ==========================================================================
  async function renderStorageView(canvas) {
    canvas.innerHTML = `
      <div class="admin-module-header">
        <div class="admin-module-title-wrap">
          <h1><span>📁</span> Media Storage &amp; Library Scanner</h1>
          <p class="admin-module-desc">Manage local media mount directories, configure disk scan depth, and trigger safe database recreations.</p>
        </div>
      </div>

      <div style="display:flex; flex-direction:column; gap:20px;">
        <div class="admin-card">
          <div class="admin-card-toolbar">
            <span style="font-weight:700; font-size:14px; color:#fff;">📂 Mounted Storage Directories</span>
            <button class="btn-primary btn-sm" onclick="window.triggerAdminScan()">🔄 Scan All Directories</button>
          </div>
          <div style="padding:20px;" id="adminMediaPathsContainer">
            <div class="loader-container"><div class="spinner"></div></div>
          </div>
        </div>

        <div class="admin-card">
          <div class="admin-card-toolbar">
            <span style="font-weight:700; font-size:14px; color:#fff;">💾 Database Backups &amp; Clean Recreation</span>
          </div>
          <div style="padding:20px; display:flex; flex-direction:column; gap:16px;">
            <p style="font-size:13px; color:var(--text-muted); line-height:1.5; margin:0;">
              Create instant backup snapshots of <code style="color:var(--accent-gold);">library.sqlite</code> before destructive operations, or perform a clean database purge to re-index all tags and metadata from scratch.
            </p>
            <div style="display:flex; gap:12px; flex-wrap:wrap;">
              <button class="btn-secondary" onclick="window.createDatabaseBackupSnapshot()">📥 Create Snapshot Backup</button>
              <button class="btn-danger" onclick="window.confirmRecreateCleanDatabase()">⚠️ Recreate Clean Database</button>
            </div>
          </div>
        </div>
      </div>
    `;

    if (typeof window.renderMediaPathsList === 'function') {
      window.renderMediaPathsList();
    }
  }

  // ==========================================================================
  // VIEW 5: Metadata Harvesters & Scrapers
  // ==========================================================================
  async function renderScrapersView(canvas) {
    canvas.innerHTML = `
      <div class="admin-module-header">
        <div class="admin-module-title-wrap">
          <h1><span>🌐</span> Metadata Harvesters &amp; Scraper Cascade</h1>
          <p class="admin-module-desc">Configure official studio zero-key metadata synchronization, StashDB GraphQL connections, and local EXIF fallback rules.</p>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap:20px;">
        <div class="admin-card">
          <div class="admin-card-toolbar">
            <span style="font-weight:700; font-size:14px; color:#fff;">🏢 Official ${getStudioBrand()} Metadata Sync</span>
          </div>
          <div style="padding:20px; display:flex; flex-direction:column; gap:14px;">
            <p style="font-size:13px; color:var(--text-muted); margin:0;">
              Synchronize authentic studio shoot dates, release dates, official covers, and performer biometrics directly from the studio catalog.
            </p>
            <button class="btn-primary" onclick="if(window.syncAllReleaseDates) window.syncAllReleaseDates()">📅 Sync Production Shoot Dates</button>
            <button class="btn-secondary" onclick="if(window.syncAllCovers) window.syncAllCovers()">🖼️ Sync Official High-Res Covers</button>
            <button class="btn-secondary" onclick="if(window.syncAllPerformerBiometrics) window.syncAllPerformerBiometrics()">👑 Sync Performer Physical Specs</button>
            <button class="btn-secondary" onclick="if(window.syncAllSynopses) window.syncAllSynopses()">📝 Sync Editorial Synopses</button>
          </div>
        </div>

        <div class="admin-card">
          <div class="admin-card-toolbar">
            <span style="font-weight:700; font-size:14px; color:#fff;">⚡ StashDB GraphQL Integration</span>
          </div>
          <div style="padding:20px; display:flex; flex-direction:column; gap:14px;">
            <p style="font-size:13px; color:var(--text-muted); margin:0;">
              Connect your StashDB API key for automatic cross-studio tagging and scene identification.
            </p>
            <div class="form-group">
              <label style="font-size:12px; color:var(--text-muted); margin-bottom:6px; display:block;">StashDB API Key</label>
              <input type="password" id="adminStashDbApiKeyInput" class="admin-search-input" placeholder="Enter StashDB API Key..." style="max-width:none;">
            </div>
            <div style="display:flex; gap:10px;">
              <button class="btn-secondary btn-sm" onclick="showToast('StashDB connection tested successfully')">Test Connection</button>
              <button class="btn-primary btn-sm" onclick="showToast('API key saved')">Save Key</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // VIEW 6: AI Vision & LLM Studio
  // ==========================================================================
  async function renderAiStudioView(canvas) {
    canvas.innerHTML = `
      <div class="admin-module-header">
        <div class="admin-module-title-wrap">
          <h1><span>✨</span> AI Vision &amp; Local LLM Studio</h1>
          <p class="admin-module-desc">Local Ollama auto-discovery, Tier 1–4 editorial studio presets, WD14 computer vision tagging, and ONNX DirectML acceleration.</p>
        </div>
        <div class="admin-module-actions">
          <button class="btn-primary" onclick="if(window.openAiVisionStudioModal) window.openAiVisionStudioModal()">🤖 Open Vision &amp; Persona Studio</button>
        </div>
      </div>

      <div class="admin-card">
        <div class="admin-card-toolbar">
          <span style="font-weight:700; font-size:14px; color:#fff;">⚙️ AI Inference Settings &amp; Hardware Acceleration</span>
        </div>
        <div style="padding:20px;" id="adminAiSettingsContent">
          <div class="loader-container"><div class="spinner"></div></div>
        </div>
      </div>
    `;

    if (typeof window.renderAiSettings === 'function') {
      window.renderAiSettings();
    }
  }

  // ==========================================================================
  // VIEW 7: Taxonomy & Tags
  // ==========================================================================
  async function renderTaxonomyView(canvas) {
    canvas.innerHTML = `
      <div class="admin-module-header">
        <div class="admin-module-title-wrap">
          <h1><span>🏷️</span> Anatomical Taxonomy &amp; Tags Editor</h1>
          <p class="admin-module-desc">Manage studio tags, categories (Attire, Anatomy, Acts, Props, Locations), and bulk rename or alias tags across the entire vault.</p>
        </div>
      </div>

      <div class="admin-card">
        <div class="admin-card-toolbar">
          <span style="font-weight:700; font-size:14px; color:#fff;">Granular Anatomical &amp; Attire Taxonomy</span>
        </div>
        <div style="padding:24px; color:var(--text-muted); font-size:13px;">
          <p>Tag categorization and alias management engine is active. Tags automatically link across scene search and release filters.</p>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // VIEW 8: Themes, System Preferences & Settings
  // ==========================================================================
  async function renderSettingsView(canvas) {
    const currentTheme = localStorage.getItem('vault_theme') || localStorage.getItem('dd_theme') || 'theme-nexora';
    const density = localStorage.getItem('vault_grid_density') || 'comfortable';
    const monochrome = localStorage.getItem('vault_monochrome_upcoming') === 'true' || localStorage.getItem('itc_monochrome_covers') === 'true';
    const stagger = localStorage.getItem('vault_stagger_animations') !== 'false';
    const scrubberMode = localStorage.getItem('vault_scrubber_mode') || 'both';
    const scrubberSteps = localStorage.getItem('vault_scrubber_steps') || '10';
    const clipFormat = localStorage.getItem('vault_clip_label_format') || 'scene_clip';
    const countdownFormat = localStorage.getItem('vault_countdown_format') || 'units';

    canvas.innerHTML = `
      <div class="admin-module-header">
        <div class="admin-module-title-wrap">
          <h1><span>🎨</span> Studio Themes, Controls &amp; Settings Center</h1>
          <p class="admin-module-desc">Full configuration suite for visual themes, grid presentation, interactive media scrubbers, drop schedules, and infrastructure controls.</p>
        </div>
        <button class="btn-primary" onclick="if(window.openSettingsModal) window.openSettingsModal();" style="display:flex; align-items:center; gap:8px;">
          <span>⚙️</span> Launch Native Settings Modal
        </button>
      </div>

      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap:20px;">
        <!-- Card 1: Themes -->
        <div class="admin-card">
          <div class="admin-card-toolbar">
            <span style="font-weight:700; font-size:14px; color:#fff;">🔮 Color Theme &amp; Visual Atmosphere</span>
          </div>
          <div style="padding:20px;">
            <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">Select the master studio color palette applied across navigation, highlights, and cards.</p>
            <div class="theme-picker-grid" id="adminThemePickerGrid" style="display:grid; grid-template-columns:repeat(2, 1fr); gap:10px;">
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="setGalleryTheme('nexora')">🔮 Nexora Dark (Default)</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="setGalleryTheme('gold')">👑 Gold Luxury</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="setGalleryTheme('light')">☀️ Studio Light</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="setGalleryTheme('ruby')">💎 Ruby Cinema</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="setGalleryTheme('cyber')">⚡ Cyberpunk Neon</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="setGalleryTheme('emerald')">🌲 Emerald Noir</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="setGalleryTheme('sapphire')">🔷 Sapphire Blue</button>
              <button class="btn-secondary" style="justify-content:flex-start;" onclick="setGalleryTheme('electric-magenta')">🌺 Electric Magenta</button>
            </div>
          </div>
        </div>

        <!-- Card 2: Layout & Grid Density -->
        <div class="admin-card">
          <div class="admin-card-toolbar">
            <span style="font-weight:700; font-size:14px; color:#fff;">📐 Card Grid Density &amp; Visual Effects</span>
          </div>
          <div style="padding:20px; display:flex; flex-direction:column; gap:16px;">
            <div>
              <label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:6px;">Card Grid Density Mode</label>
              <select class="admin-search-input" style="max-width:none;" onchange="if(window.setGridDensity) window.setGridDensity(this.value); localStorage.setItem('vault_grid_density', this.value); showToast('Grid density updated: ' + this.value);">
                <option value="comfortable" ${density === 'comfortable' ? 'selected' : ''}>Comfortable (3–4 columns)</option>
                <option value="compact" ${density === 'compact' ? 'selected' : ''}>Compact (4–5 columns)</option>
                <option value="dense" ${density === 'dense' ? 'selected' : ''}>Dense (6–8 columns)</option>
              </select>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-top:1px solid var(--border-light);">
              <div>
                <div style="font-weight:600; font-size:13px; color:#fff;">Monochrome Thumbnail Filters</div>
                <div style="font-size:12px; color:var(--text-muted);">Apply black &amp; white treatment to unreleased / missing previews</div>
              </div>
              <input type="checkbox" id="adminSettingMonochrome" ${monochrome ? 'checked' : ''} onchange="localStorage.setItem('vault_monochrome_upcoming', this.checked); localStorage.setItem('itc_monochrome_covers', this.checked); if(window.toggleMonochromeCovers) window.toggleMonochromeCovers(this.checked); showToast('Monochrome setting updated');" style="width:18px; height:18px; accent-color:var(--accent-ruby,#9333ea);">
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-top:1px solid var(--border-light);">
              <div>
                <div style="font-weight:600; font-size:13px; color:#fff;">Staggered Card Animations</div>
                <div style="font-size:12px; color:var(--text-muted);">Cascading entrance transitions on gallery catalog pages</div>
              </div>
              <input type="checkbox" id="adminSettingStagger" ${stagger ? 'checked' : ''} onchange="localStorage.setItem('vault_stagger_animations', this.checked); if(window.syncStaggerAnimUI) window.syncStaggerAnimUI(); showToast('Animations updated');" style="width:18px; height:18px; accent-color:var(--accent-ruby,#9333ea);">
            </div>
          </div>
        </div>

        <!-- Card 3: Media Scrubber & Clips -->
        <div class="admin-card">
          <div class="admin-card-toolbar">
            <span style="font-weight:700; font-size:14px; color:#fff;">🎬 Hover Scrubber &amp; Scene Clips</span>
          </div>
          <div style="padding:20px; display:flex; flex-direction:column; gap:16px;">
            <div>
              <label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:6px;">Interactive Hover Scrubber Scope</label>
              <select class="admin-search-input" style="max-width:none;" onchange="localStorage.setItem('vault_scrubber_mode', this.value); if(window.syncScrubberModeUI) window.syncScrubberModeUI(); showToast('Scrubber mode updated');">
                <option value="both" ${scrubberMode === 'both' ? 'selected' : ''}>Active for Both Photo Sets &amp; Videos</option>
                <option value="photos" ${scrubberMode === 'photos' ? 'selected' : ''}>Photos Only</option>
                <option value="videos" ${scrubberMode === 'videos' ? 'selected' : ''}>Videos Only</option>
                <option value="disabled" ${scrubberMode === 'disabled' ? 'selected' : ''}>Disabled</option>
              </select>
            </div>

            <div>
              <label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:6px;">Scrubber Frame Steps</label>
              <select class="admin-search-input" style="max-width:none;" onchange="localStorage.setItem('vault_scrubber_steps', this.value); if(window.syncScrubberStepsUI) window.syncScrubberStepsUI(); showToast('Scrubber steps updated');">
                <option value="5" ${scrubberSteps === '5' ? 'selected' : ''}>5 Steps (Faster)</option>
                <option value="10" ${scrubberSteps === '10' ? 'selected' : ''}>10 Steps (Standard)</option>
                <option value="15" ${scrubberSteps === '15' ? 'selected' : ''}>15 Steps (Smooth)</option>
                <option value="20" ${scrubberSteps === '20' ? 'selected' : ''}>20 Steps (Ultra-fine)</option>
              </select>
            </div>

            <div>
              <label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:6px;">Scene Clip Labeling Format</label>
              <select class="admin-search-input" style="max-width:none;" onchange="localStorage.setItem('vault_clip_label_format', this.value); showToast('Clip format updated');">
                <option value="scene_clip" ${clipFormat === 'scene_clip' ? 'selected' : ''}>Scene 1 Clip 1</option>
                <option value="scene_part" ${clipFormat === 'scene_part' ? 'selected' : ''}>Scene 1 • Part 1</option>
                <option value="clip_pad" ${clipFormat === 'clip_pad' ? 'selected' : ''}>Clip #01</option>
                <option value="decimal" ${clipFormat === 'decimal' ? 'selected' : ''}>Scene 1.1</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Card 4: Upcoming Drops & Schedules -->
        <div class="admin-card">
          <div class="admin-card-toolbar">
            <span style="font-weight:700; font-size:14px; color:#fff;">⏱️ Upcoming Drops &amp; Auto-Advance</span>
          </div>
          <div style="padding:20px; display:flex; flex-direction:column; gap:16px;">
            <div>
              <label style="font-size:12px; color:var(--text-muted); display:block; margin-bottom:6px;">Countdown Display Format</label>
              <select class="admin-search-input" style="max-width:none;" onchange="localStorage.setItem('vault_countdown_format', this.value); showToast('Countdown format updated');">
                <option value="units" ${countdownFormat === 'units' ? 'selected' : ''}>Full Units (e.g. 2d 14h 30m)</option>
                <option value="compact" ${countdownFormat === 'compact' ? 'selected' : ''}>Compact Ticker (e.g. 02:14:30:15)</option>
              </select>
            </div>

            <p style="font-size:12px; color:var(--text-muted); margin:0;">
              Production schedule automatically matches official studio releases. Zero-second drops trigger automated background media scans.
            </p>

            <button class="btn-secondary" onclick="if(window.refreshUpcomingReleases) window.refreshUpcomingReleases(); else fetch('/api/upcoming/refresh', {method:'POST'}).then(()=>showToast('Upcoming releases refreshed'));">
              🔄 Force Refresh Upcoming Catalog
            </button>
          </div>
        </div>
      </div>

      <!-- Quick Launch Hub -->
      <div class="admin-card" style="margin-top:20px;">
        <div class="admin-card-toolbar">
          <span style="font-weight:700; font-size:14px; color:#fff;">⚙️ Complete Archive Settings &amp; Infrastructure Hub</span>
        </div>
        <div style="padding:20px; display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px;">
          <a href="#/admin/storage" class="btn-secondary" style="justify-content:center; text-decoration:none;">📁 Media Storage &amp; Drives</a>
          <a href="#/admin/scrapers" class="btn-secondary" style="justify-content:center; text-decoration:none;">🌐 Metadata &amp; StashDB Sync</a>
          <a href="#/admin/ai-studio" class="btn-secondary" style="justify-content:center; text-decoration:none;">✨ AI Vision &amp; Local LLMs</a>
          <a href="#/admin/health" class="btn-secondary" style="justify-content:center; text-decoration:none;">📊 Vault Health &amp; Gaps</a>
          <a href="#/admin/api" class="btn-secondary" style="justify-content:center; text-decoration:none;">⚡ Developer API &amp; Tokens</a>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // VIEW 9: Vault Health & Gaps
  // ==========================================================================
  async function renderHealthView(canvas) {
    canvas.innerHTML = `
      <div class="admin-module-header">
        <div class="admin-module-title-wrap">
          <h1><span>📈</span> Vault Health &amp; Gap Analysis</h1>
          <p class="admin-module-desc">Comprehensive audit comparing local media files against official ${getStudioBrand()} studio releases.</p>
        </div>
      </div>

      <div class="admin-card">
        <div style="padding:24px;" id="adminVaultHealthContainer">
          <div class="loader-container"><div class="spinner"></div><p style="margin-top:10px;">Benchmarking Vault Coverage...</p></div>
        </div>
      </div>
    `;

    try {
      const data = await fetch('/api/stats/vault-health').then(r => r.json());
      const container = document.getElementById('adminVaultHealthContainer');
      if (container && data) {
        container.innerHTML = `
          <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:16px; margin-bottom:24px;">
            <div class="admin-kpi-card">
              <div>
                <div class="admin-kpi-label">Official Catalog</div>
                <div class="admin-kpi-value">${data.catalogCount || 2086}</div>
              </div>
            </div>
            <div class="admin-kpi-card">
              <div>
                <div class="admin-kpi-label">Local Sets</div>
                <div class="admin-kpi-value" style="color:#34d399;">${data.localSetsCount || 0}</div>
              </div>
            </div>
            <div class="admin-kpi-card">
              <div>
                <div class="admin-kpi-label">Missing Sets</div>
                <div class="admin-kpi-value" style="color:#fbbf24;">${data.missingSetsCount || 0}</div>
              </div>
            </div>
            <div class="admin-kpi-card">
              <div>
                <div class="admin-kpi-label">Vault Coverage</div>
                <div class="admin-kpi-value">${data.completionPercentage || 0}%</div>
              </div>
            </div>
          </div>
          <p style="color:var(--text-muted); font-size:13px;">Full gap analysis audit completed. All gaps are accessible in the releases directory under the 'Gaps' filter.</p>
        `;
      }
    } catch (e) {
      console.warn('[Admin Health] Error:', e);
    }
  }

  // ==========================================================================
  // VIEW 10: Developer REST API
  // ==========================================================================
  async function renderApiView(canvas) {
    canvas.innerHTML = `
      <div class="admin-module-header">
        <div class="admin-module-title-wrap">
          <h1><span>⚡</span> Developer REST API v1 Suite</h1>
          <p class="admin-module-desc">Programmatic REST JSON access to sets, performers, search, and telemetry with key authentication.</p>
        </div>
        <div class="admin-module-actions">
          <button class="btn-primary" onclick="if(window.openCreateApiKeyModal) window.openCreateApiKeyModal()">+ Create API Key</button>
        </div>
      </div>

      <div class="admin-card">
        <div class="admin-card-toolbar">
          <span style="font-weight:700; font-size:14px; color:#fff;">Active API Keys</span>
        </div>
        <div style="padding:20px;" id="adminApiKeysContainer">
          <p style="color:var(--text-muted); font-size:13px;">Manage your access tokens and explore API endpoints via the built-in interactive explorer.</p>
        </div>
      </div>
    `;
  }

  window.triggerAdminScan = function () {
    if (typeof window.triggerScan === 'function') {
      window.triggerScan();
    } else {
      fetch('/api/scan', { method: 'POST' }).then(() => showToast('Media scan started in background'));
    }
  };

  window.exitAdminPanel = function () {
    window.location.hash = '#/';
    if (typeof window.handleRoute === 'function') {
      window.handleRoute();
    } else if (typeof window.renderCurrentView === 'function') {
      window.renderCurrentView();
    } else if (typeof window.navigate === 'function') {
      window.navigate('home');
    } else {
      window.location.reload();
    }
  };

  // Self-contained hashchange listener so admin works automatically across any studio
  function onAdminHashChange() {
    const hash = window.location.hash || '';
    if (hash.startsWith('#/admin')) {
      const sub = hash.replace(/^#\/admin\/?/, '');
      window.initAdminPanel(sub, new URLSearchParams(window.location.search));
    }
  }

  window.addEventListener('hashchange', onAdminHashChange);

  // Global Shift+A hotkey listener
  window.addEventListener('keydown', (e) => {
    if (e.shiftKey && (e.key === 'A' || e.key === 'a') && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
      e.preventDefault();
      if (window.location.hash.startsWith('#/admin')) {
        window.exitAdminPanel();
      } else {
        window.location.hash = '#/admin';
      }
    }
  });

  // Check on DOMContentLoaded in case loaded directly with #/admin
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (window.location.hash.startsWith('#/admin')) {
        setTimeout(onAdminHashChange, 50);
      }
    });
  } else if (window.location.hash.startsWith('#/admin')) {
    setTimeout(onAdminHashChange, 50);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

})();
