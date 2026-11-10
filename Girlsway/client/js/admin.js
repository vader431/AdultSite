/**
 * Studio CMS Standalone Admin Portal Controller
 * Full-featured WordPress/Strapi style administration portal
 */

const state = {
  currentTab: 'dashboard',
  setsPage: 1,
  setsLimit: 25,
  setsTotal: 0,
  setsSearch: '',
  setsType: '',
  setsSort: 'newest',
  selectedSets: new Set(),
  modelsSearch: '',
  modelsSort: 'sets',
  activeDrawerEntity: null, // { type: 'set' | 'model', data: {...} }
  vaultHealthData: null,
  vaultHealthFilter: 'all'
};

// Utilities
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message, duration = 3000) {
  const toast = document.getElementById('adminToast');
  if (!toast) return;
  toast.textContent = message;
  toast.style.display = 'block';
  clearTimeout(window._toastTimeout);
  window._toastTimeout = setTimeout(() => {
    toast.style.display = 'none';
  }, duration);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const parts = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (parts) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[parseInt(parts[2], 10) - 1]} ${parseInt(parts[3], 10)}, ${parts[1]}`;
  }
  return dateStr;
}

// Studio Switcher
window.switchStudio = function(port) {
  if (!port) return;
  const currentHost = window.location.hostname || 'localhost';
  window.location.href = `http://${currentHost}:${port}/admin`;
};

// Tab Navigation
window.switchAdminTab = function(tabName) {
  state.currentTab = tabName;

  document.querySelectorAll('.admin-nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  document.querySelectorAll('.admin-panel').forEach(panel => {
    panel.classList.remove('active');
  });

  const targetPanel = document.getElementById(`panel${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`);
  if (targetPanel) {
    targetPanel.classList.add('active');
  }

  // Update Breadcrumb
  const breadcrumbEl = document.getElementById('adminBreadcrumbCurrent');
  if (breadcrumbEl) {
    const titles = {
      dashboard: 'Dashboard',
      sets: 'Releases & Sets',
      models: 'Performers & Talent',
      storage: 'Folders & Scanner',
      scrapers: 'Scrapers & StashDB',
      ai: 'AI Vision & Models',
      prefs: 'Display & Preferences',
      vaultHealth: 'Vault Health & Gaps',
      api: 'REST API v1 Suite'
    };
    breadcrumbEl.textContent = titles[tabName] || tabName;
  }

  // Lazy load tab data
  if (tabName === 'dashboard') window.refreshDashboard();
  else if (tabName === 'sets') window.loadSetsTable();
  else if (tabName === 'models') window.loadModelsTable();
  else if (tabName === 'storage') window.loadStorageData();
  else if (tabName === 'vaultHealth') window.loadVaultHealth();
};

// ============================================================================
// 1. DASHBOARD
// ============================================================================
window.refreshDashboard = async function() {
  try {
    const [stats, health, recentSetsRes] = await Promise.all([
      fetch('/api/stats').then(r => r.json()).catch(() => ({})),
      fetch('/api/stats/vault-health').then(r => r.json()).catch(() => ({})),
      fetch('/api/sets?limit=6&sortBy=newest').then(r => r.json()).catch(() => [])
    ]);

    // Update KPI values
    const setsCount = stats.totalSets || 0;
    const modelsCount = stats.totalModels || 0;
    const mediaSize = stats.totalSizeFormatted || '0 B';
    const totalFiles = stats.totalFiles || 0;
    const coveragePct = health.coveragePercentage || 0;

    document.getElementById('dashValSets').textContent = setsCount.toLocaleString();
    document.getElementById('dashSubSets').textContent = `${stats.totalPhotos || 0} photos • ${stats.totalVideos || 0} videos`;

    document.getElementById('dashValModels').textContent = modelsCount.toLocaleString();
    document.getElementById('dashSubModels').textContent = `Cross-studio indexed`;

    document.getElementById('dashValSize').textContent = mediaSize;
    document.getElementById('dashSubFiles').textContent = `${totalFiles.toLocaleString()} files on disk`;

    document.getElementById('dashValCoverage').textContent = `${coveragePct}%`;
    document.getElementById('dashSubCoverage').textContent = `${setsCount} of ${health.officialCatalogCount || 2083} official releases`;

    // Header Stats Pill
    const headerPill = document.getElementById('adminHeaderStatsPill');
    if (headerPill) {
      headerPill.innerHTML = `<span>${setsCount} Releases</span> &bull; <span>${modelsCount} Performers</span> &bull; <span>${mediaSize}</span>`;
    }

    // Sidebar Badges
    const navSetsBadge = document.getElementById('navSetsBadge');
    if (navSetsBadge) navSetsBadge.textContent = setsCount;
    const navModelsBadge = document.getElementById('navModelsBadge');
    if (navModelsBadge) navModelsBadge.textContent = modelsCount;
    const navGapsBadge = document.getElementById('navGapsBadge');
    if (navGapsBadge) navGapsBadge.textContent = health.unarchivedCount || '...';

    // Recent Sets Table
    const recentSets = Array.isArray(recentSetsRes) ? recentSetsRes : (recentSetsRes?.sets || []);
    const recentTbody = document.getElementById('dashRecentSetsTbody');
    if (recentTbody) {
      if (recentSets.length === 0) {
        recentTbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:20px;">No releases found in vault.</td></tr>`;
      } else {
        recentTbody.innerHTML = recentSets.map(s => `
          <tr>
            <td>
              <img src="${s.cover_image || '/assets/demo/cover.webp'}" alt="${escapeHtml(s.title)}" class="admin-thumb" onerror="this.onerror=null; this.src='/api/itc/cover/${s.set_number || 1}';">
            </td>
            <td><strong style="color:var(--admin-accent-gold);">#${s.set_number || '?'}</strong></td>
            <td><strong>${escapeHtml(s.title)}</strong></td>
            <td>${escapeHtml((s.models || []).map(m => m.name).join(', ') || '—')}</td>
            <td><span class="admin-badge ${s.type === 'video' ? 'badge-video' : s.type === 'hybrid' ? 'badge-hybrid' : 'badge-photo'}">${s.type ? s.type.toUpperCase() : 'PHOTO'}</span></td>
            <td>${formatDate(s.release_date)}</td>
            <td>${s.rating ? '★ ' + s.rating : '—'}</td>
            <td>
              <div class="admin-row-actions">
                <button class="admin-btn-action admin-btn-sm" onclick="window.openSetQuickEdit(${s.id})">✏️ Quick Edit</button>
                <a href="/#/sets/${s.slug}" target="_blank" class="admin-btn-action admin-btn-sm">↗ View</a>
              </div>
            </td>
          </tr>
        `).join('');
      }
    }
  } catch (err) {
    console.error('Failed to refresh admin dashboard:', err);
  }
};

// ============================================================================
// 2. RELEASES & SETS MANAGEMENT
// ============================================================================
window.debounceSetsFilter = function() {
  clearTimeout(window._setsFilterTimer);
  window._setsFilterTimer = setTimeout(() => {
    state.setsSearch = document.getElementById('setsFilterSearch').value.trim();
    state.setsPage = 1;
    window.loadSetsTable();
  }, 220);
};

window.changeSetsPage = function(delta) {
  state.setsPage = Math.max(1, state.setsPage + delta);
  window.loadSetsTable();
};

window.loadSetsTable = async function() {
  const tbody = document.getElementById('adminSetsTbody');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:30px;"><div class="spinner"></div><p style="margin-top:8px;">Loading releases...</p></td></tr>`;

  state.setsType = document.getElementById('setsFilterType')?.value || '';
  state.setsSort = document.getElementById('setsFilterSort')?.value || 'newest';

  const params = new URLSearchParams({
    limit: String(state.setsLimit),
    offset: String((state.setsPage - 1) * state.setsLimit),
    sortBy: state.setsSort,
    includeTotal: 'true'
  });
  if (state.setsSearch) params.set('search', state.setsSearch);
  if (state.setsType) params.set('type', state.setsType);

  try {
    const res = await fetch(`/api/sets?${params.toString()}`).then(r => r.json());
    const sets = Array.isArray(res) ? res : (res?.sets || []);
    state.setsTotal = typeof res?.total === 'number' ? res.total : sets.length;

    // Pagination info
    const startIdx = state.setsTotal === 0 ? 0 : (state.setsPage - 1) * state.setsLimit + 1;
    const endIdx = Math.min(state.setsPage * state.setsLimit, state.setsTotal);
    document.getElementById('setsPaginationInfo').textContent = `Showing ${startIdx}-${endIdx} of ${state.setsTotal.toLocaleString()} releases`;
    document.getElementById('setsCurrentPageNum').textContent = `Page ${state.setsPage}`;
    document.getElementById('btnSetsPrevPage').disabled = state.setsPage <= 1;
    document.getElementById('btnSetsNextPage').disabled = endIdx >= state.setsTotal;

    if (sets.length === 0) {
      tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:30px; color:var(--admin-text-muted);">No releases found matching criteria.</td></tr>`;
      return;
    }

    tbody.innerHTML = sets.map(s => {
      const isSelected = state.selectedSets.has(String(s.id));
      const modelNames = (s.models || []).map(m => m.name).join(', ') || '—';
      const mediaCount = s.type === 'video' ? `${Math.round((s.video_duration || 0) / 60)}m Video` : `${s.photo_count || 0} Photos`;

      return `
        <tr data-set-id="${s.id}">
          <td>
            <input type="checkbox" class="set-row-cb" value="${s.id}" ${isSelected ? 'checked' : ''} onchange="window.toggleSetSelection('${s.id}', this.checked)">
          </td>
          <td>
            <img src="${s.cover_image || '/assets/demo/cover.webp'}" alt="${escapeHtml(s.title)}" class="admin-thumb" onerror="this.onerror=null; this.src='/api/itc/cover/${s.set_number || 1}';">
          </td>
          <td><strong style="color:var(--admin-accent-gold);">#${s.set_number || '?'}</strong></td>
          <td>
            <strong>${escapeHtml(s.title)}</strong>
            <div style="font-size:11px; color:var(--admin-text-dim); margin-top:2px; max-width:240px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHtml(s.storage_path || '')}">
              ${escapeHtml(s.storage_path || '')}
            </div>
          </td>
          <td>${escapeHtml(modelNames)}</td>
          <td><span class="admin-badge ${s.type === 'video' ? 'badge-video' : s.type === 'hybrid' ? 'badge-hybrid' : 'badge-photo'}">${s.type ? s.type.toUpperCase() : 'PHOTO'}</span></td>
          <td>${formatDate(s.release_date)}</td>
          <td>${mediaCount}</td>
          <td>${s.rating ? '★ ' + s.rating : '—'}</td>
          <td>
            <div class="admin-row-actions">
              <button class="admin-btn-action admin-btn-sm" onclick="window.openSetQuickEdit(${s.id})">✏️ Edit</button>
              <button class="admin-btn-action admin-btn-sm" onclick="window.rescanSet(${s.id})" title="Rescan media files on disk">↻</button>
              <a href="/#/sets/${s.slug}" target="_blank" class="admin-btn-action admin-btn-sm">↗ View</a>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Cache loaded sets for quick edit access
    window._cachedSetsMap = new Map();
    sets.forEach(s => window._cachedSetsMap.set(String(s.id), s));
  } catch (err) {
    console.error('Failed to load sets table:', err);
    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:30px; color:var(--admin-accent-ruby);">Failed to load releases: ${escapeHtml(err.message)}</td></tr>`;
  }
};

// Batch Selection
window.toggleSetSelection = function(id, isChecked) {
  if (isChecked) state.selectedSets.add(String(id));
  else state.selectedSets.delete(String(id));
  window.updateBatchBar();
};

window.toggleSelectAllSets = function(isChecked) {
  document.querySelectorAll('.set-row-cb').forEach(cb => {
    cb.checked = isChecked;
    if (isChecked) state.selectedSets.add(String(cb.value));
    else state.selectedSets.delete(String(cb.value));
  });
  window.updateBatchBar();
};

window.clearBatchSelection = function() {
  state.selectedSets.clear();
  document.querySelectorAll('.set-row-cb').forEach(cb => cb.checked = false);
  const selectAll = document.getElementById('selectAllSetsCb');
  if (selectAll) selectAll.checked = false;
  window.updateBatchBar();
};

window.updateBatchBar = function() {
  const bar = document.getElementById('batchActionBar');
  const countEl = document.getElementById('batchSelectedCount');
  if (!bar || !countEl) return;

  const count = state.selectedSets.size;
  countEl.textContent = count;
  bar.style.display = count > 0 ? 'flex' : 'none';
};

window.promptBatchAddTag = async function() {
  const tag = prompt(`Enter tag to add to ${state.selectedSets.size} selected releases:`);
  if (!tag || !tag.trim()) return;

  const cleanTag = tag.trim().toLowerCase();
  showToast(`Applying tag #${cleanTag}...`);

  for (const id of state.selectedSets) {
    try {
      await fetch(`/api/sets/${id}/tags`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanTag })
      });
    } catch (_) {}
  }

  showToast(`Successfully added #${cleanTag} to ${state.selectedSets.size} releases! ✓`);
  window.clearBatchSelection();
  window.loadSetsTable();
};

window.promptBatchSetRating = async function() {
  const ratingStr = prompt(`Set star rating (1 to 5) for ${state.selectedSets.size} releases:`);
  if (!ratingStr) return;
  const rating = parseInt(ratingStr, 10);
  if (isNaN(rating) || rating < 1 || rating > 5) {
    alert('Please enter a valid number between 1 and 5');
    return;
  }

  showToast(`Updating ratings to ${rating} stars...`);

  for (const id of state.selectedSets) {
    try {
      await fetch(`/api/sets/${id}/rating`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating })
      });
    } catch (_) {}
  }

  showToast(`Updated rating for ${state.selectedSets.size} releases! ✓`);
  window.clearBatchSelection();
  window.loadSetsTable();
};

window.runBatchRescan = async function() {
  showToast(`Rescanning ${state.selectedSets.size} releases...`);
  for (const id of state.selectedSets) {
    try {
      await fetch(`/api/sets/${id}/rescan`, { method: 'POST' });
    } catch (_) {}
  }
  showToast(`Completed rescan of selected releases! ✓`);
  window.clearBatchSelection();
  window.loadSetsTable();
};

window.rescanSet = async function(id) {
  showToast(`Rescanning Set #${id}...`);
  try {
    const res = await fetch(`/api/sets/${id}/rescan`, { method: 'POST' }).then(r => r.json());
    showToast(`Set rescan complete! ✓`);
    window.loadSetsTable();
  } catch (err) {
    showToast(`Rescan failed: ` + err.message);
  }
};

// ============================================================================
// QUICK EDIT INSPECTOR DRAWER
// ============================================================================
window.openSetQuickEdit = async function(setId) {
  let set = window._cachedSetsMap ? window._cachedSetsMap.get(String(setId)) : null;

  if (!set) {
    try {
      set = await fetch(`/api/sets/${setId}`).then(r => r.json());
    } catch (e) {
      showToast('Failed to load release details');
      return;
    }
  }

  state.activeDrawerEntity = { type: 'set', data: set };

  document.getElementById('drawerTitle').textContent = `Quick Edit: #${set.set_number || '?'} ${set.title}`;
  document.getElementById('drawerSubtitle').textContent = `Physical ID: ${set.id} • ${set.slug || ''}`;

  const tagsString = Array.isArray(set.tags) ? set.tags.map(t => typeof t === 'object' ? t.name : t).join(', ') : '';
  const performersString = Array.isArray(set.models) ? set.models.map(m => m.name).join(', ') : '';

  const bodyEl = document.getElementById('drawerBody');
  bodyEl.innerHTML = `
    <div style="display:flex; gap:16px; align-items:flex-start;">
      <img src="${set.cover_image || '/assets/demo/cover.webp'}" alt="Cover" style="width:80px; height:80px; border-radius:8px; object-fit:cover; background:#000;" onerror="this.onerror=null; this.src='/api/itc/cover/${set.set_number || 1}';">
      <div style="flex:1;">
        <div style="font-size:11px; color:var(--admin-text-dim); text-transform:uppercase; font-weight:700;">Storage Location</div>
        <div style="font-size:12px; color:var(--admin-text-muted); word-break:break-all; font-family:var(--font-mono); margin-top:2px;">
          ${escapeHtml(set.storage_path || 'Not detected')}
        </div>
        <div style="margin-top:8px;">
          <button type="button" class="admin-btn-action admin-btn-sm" onclick="window.syncSetCover(${set.id})">🖼️ Sync High-Res Cover</button>
        </div>
      </div>
    </div>

    <div>
      <label class="admin-form-label">Set Number</label>
      <input type="number" id="drawerSetNum" class="admin-input" value="${set.set_number || ''}">
    </div>

    <div>
      <label class="admin-form-label">Title</label>
      <input type="text" id="drawerSetTitle" class="admin-input" value="${escapeHtml(set.title || '')}" required>
    </div>

    <div>
      <label class="admin-form-label">Performers (Comma Separated)</label>
      <input type="text" id="drawerSetPerformers" class="admin-input" value="${escapeHtml(performersString)}">
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
      <div>
        <label class="admin-form-label">Release Date</label>
        <input type="date" id="drawerSetDate" class="admin-input" value="${set.release_date || ''}">
      </div>
      <div>
        <label class="admin-form-label">User Star Rating</label>
        <select id="drawerSetRating" class="admin-select" style="width:100%;">
          <option value="" ${!set.rating ? 'selected' : ''}>No Rating</option>
          <option value="1" ${set.rating === 1 ? 'selected' : ''}>★ 1 Star</option>
          <option value="2" ${set.rating === 2 ? 'selected' : ''}>★★ 2 Stars</option>
          <option value="3" ${set.rating === 3 ? 'selected' : ''}>★★★ 3 Stars</option>
          <option value="4" ${set.rating === 4 ? 'selected' : ''}>★★★★ 4 Stars</option>
          <option value="5" ${set.rating === 5 ? 'selected' : ''}>★★★★★ 5 Stars</option>
        </select>
      </div>
    </div>

    <div>
      <label class="admin-form-label">Media Format</label>
      <select id="drawerSetType" class="admin-select" style="width:100%;">
        <option value="photo" ${set.type === 'photo' ? 'selected' : ''}>📷 Photo Set</option>
        <option value="video" ${set.type === 'video' ? 'selected' : ''}>🎬 4K / HD Video</option>
        <option value="hybrid" ${set.type === 'hybrid' ? 'selected' : ''}>💎 Hybrid (Photos + Video)</option>
      </select>
    </div>

    <div>
      <label class="admin-form-label">Tags (Comma-Separated)</label>
      <textarea id="drawerSetTags" class="admin-input" rows="3" style="resize:vertical;">${escapeHtml(tagsString)}</textarea>
    </div>

    <div style="padding-top:10px;">
      <a href="/#/sets/${set.slug}" target="_blank" class="admin-btn-action" style="width:100%; justify-content:center;">
        ↗ Open Set in Public Front-End
      </a>
    </div>
  `;

  document.getElementById('drawerSaveBtn').onclick = window.saveSetQuickEdit;
  window.openDrawer();
};

window.saveSetQuickEdit = async function() {
  const entity = state.activeDrawerEntity;
  if (!entity || entity.type !== 'set') return;

  const setId = entity.data.id;
  const setNumber = parseInt(document.getElementById('drawerSetNum').value, 10) || null;
  const title = document.getElementById('drawerSetTitle').value.trim();
  const releaseDate = document.getElementById('drawerSetDate').value || null;
  const ratingVal = document.getElementById('drawerSetRating').value;
  const rating = ratingVal ? parseInt(ratingVal, 10) : null;
  const type = document.getElementById('drawerSetType').value;
  const rawTags = document.getElementById('drawerSetTags').value;
  const tags = rawTags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);

  showToast('Saving changes to release...');

  try {
    // 1. Update set metadata
    await fetch(`/api/sets/${setId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        set_number: setNumber,
        title,
        release_date: releaseDate,
        type,
        tags
      })
    });

    // 2. Update user rating
    if (rating !== null) {
      await fetch(`/api/sets/${setId}/rating`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating })
      });
    }

    showToast('Release saved successfully! ✓');
    window.closeQuickEditDrawer();
    window.loadSetsTable();
  } catch (err) {
    console.error('Save set failed:', err);
    showToast('Failed to save release: ' + err.message);
  }
};

window.syncSetCover = async function(setId) {
  showToast('Fetching original cover from InTheCrack...');
  try {
    await fetch(`/api/sets/${setId}/sync-cover`, { method: 'POST' });
    showToast('Cover synchronized successfully! ✓');
  } catch (e) {
    showToast('Failed to sync cover: ' + e.message);
  }
};

window.openDrawer = function() {
  document.getElementById('quickEditOverlay').classList.add('open');
  document.getElementById('quickEditDrawer').classList.add('open');
};

window.closeQuickEditDrawer = function() {
  document.getElementById('quickEditOverlay').classList.remove('open');
  document.getElementById('quickEditDrawer').classList.remove('open');
  state.activeDrawerEntity = null;
};

// ============================================================================
// 3. PERFORMERS & TALENT MANAGEMENT
// ============================================================================
window.debounceModelsFilter = function() {
  clearTimeout(window._modelsFilterTimer);
  window._modelsFilterTimer = setTimeout(() => {
    state.modelsSearch = document.getElementById('modelsFilterSearch').value.trim();
    window.loadModelsTable();
  }, 220);
};

window.loadModelsTable = async function() {
  const tbody = document.getElementById('adminModelsTbody');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px;"><div class="spinner"></div><p style="margin-top:8px;">Loading performers...</p></td></tr>`;

  state.modelsSort = document.getElementById('modelsFilterSort')?.value || 'sets';

  const params = new URLSearchParams({
    sortBy: state.modelsSort,
    limit: '60'
  });
  if (state.modelsSearch) params.set('search', state.modelsSearch);

  try {
    const res = await fetch(`/api/models?${params.toString()}`).then(r => r.json());
    const models = Array.isArray(res) ? res : (res?.models || []);

    if (models.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px; color:var(--admin-text-muted);">No performers found matching criteria.</td></tr>`;
      return;
    }

    tbody.innerHTML = models.map(m => `
      <tr>
        <td>
          <img src="${m.avatar_image || '/assets/demo/cover.webp'}" alt="${escapeHtml(m.name)}" class="admin-thumb admin-thumb-circle" onerror="this.onerror=null; this.src='/assets/demo/cover.webp';">
        </td>
        <td><strong>${escapeHtml(m.name)}</strong></td>
        <td>${escapeHtml(m.aliases || '—')}</td>
        <td>${m.country ? `🌍 ${escapeHtml(m.country)}` : '—'}</td>
        <td>${m.birthdate || m.age ? `${m.age ? m.age + ' yrs' : ''} ${m.birthdate ? `(${m.birthdate})` : ''}` : '—'}</td>
        <td><strong style="color:var(--admin-accent-gold);">${m.sets_count || 0}</strong> sets</td>
        <td>
          <div class="admin-row-actions">
            <button class="admin-btn-action admin-btn-sm" onclick="window.openModelQuickEdit('${m.slug}')">✏️ Edit Bio</button>
            <button class="admin-btn-action admin-btn-sm" onclick="window.syncModelBio('${m.slug}')" title="Sync bio and measurements from InTheCrack">↻</button>
            <a href="/#/models/${m.slug}" target="_blank" class="admin-btn-action admin-btn-sm">↗ View</a>
          </div>
        </td>
      </tr>
    `).join('');

    window._cachedModelsMap = new Map();
    models.forEach(m => window._cachedModelsMap.set(m.slug, m));
  } catch (err) {
    console.error('Failed to load performers table:', err);
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px; color:var(--admin-accent-ruby);">Failed to load performers: ${escapeHtml(err.message)}</td></tr>`;
  }
};

window.openModelQuickEdit = async function(slug) {
  let model = window._cachedModelsMap ? window._cachedModelsMap.get(slug) : null;
  if (!model) {
    try {
      model = await fetch(`/api/models/${slug}`).then(r => r.json());
    } catch (e) {
      showToast('Failed to load performer');
      return;
    }
  }

  state.activeDrawerEntity = { type: 'model', data: model };

  document.getElementById('drawerTitle').textContent = `Quick Edit: ${model.name}`;
  document.getElementById('drawerSubtitle').textContent = `Performer Profile Slug: ${model.slug}`;

  const bodyEl = document.getElementById('drawerBody');
  bodyEl.innerHTML = `
    <div style="display:flex; gap:16px; align-items:center;">
      <img src="${model.avatar_image || '/assets/demo/cover.webp'}" alt="${escapeHtml(model.name)}" class="admin-thumb admin-thumb-circle" style="width:72px; height:72px;" onerror="this.onerror=null; this.src='/assets/demo/cover.webp';">
      <div>
        <div style="font-size:16px; font-weight:700;">${escapeHtml(model.name)}</div>
        <div style="font-size:12px; color:var(--admin-text-muted);">${model.sets_count || 0} Sets in Library</div>
        <button type="button" class="admin-btn-action admin-btn-sm" style="margin-top:6px;" onclick="window.syncModelBio('${model.slug}')">
          ↻ Fetch Bio from InTheCrack
        </button>
      </div>
    </div>

    <div>
      <label class="admin-form-label">Full Stage Name</label>
      <input type="text" id="drawerModelName" class="admin-input" value="${escapeHtml(model.name || '')}" required>
    </div>

    <div>
      <label class="admin-form-label">Aliases / AKA (Comma Separated)</label>
      <input type="text" id="drawerModelAliases" class="admin-input" value="${escapeHtml(model.aliases || '')}">
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
      <div>
        <label class="admin-form-label">Nationality / Country</label>
        <input type="text" id="drawerModelCountry" class="admin-input" value="${escapeHtml(model.country || '')}">
      </div>
      <div>
        <label class="admin-form-label">Birthdate (YYYY-MM-DD)</label>
        <input type="date" id="drawerModelBirthdate" class="admin-input" value="${model.birthdate || ''}">
      </div>
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
      <div>
        <label class="admin-form-label">Measurements (e.g. 34C-24-34)</label>
        <input type="text" id="drawerModelMeasurements" class="admin-input" value="${escapeHtml(model.measurements || '')}">
      </div>
      <div>
        <label class="admin-form-label">Bra Cup</label>
        <input type="text" id="drawerModelCup" class="admin-input" value="${escapeHtml(model.cup || '')}">
      </div>
    </div>

    <div>
      <label class="admin-form-label">Biographical Synopsis</label>
      <textarea id="drawerModelBio" class="admin-input" rows="4" style="resize:vertical;">${escapeHtml(model.bio || '')}</textarea>
    </div>

    <div style="padding-top:10px;">
      <a href="/#/models/${model.slug}" target="_blank" class="admin-btn-action" style="width:100%; justify-content:center;">
        ↗ View Full Performer Profile
      </a>
    </div>
  `;

  document.getElementById('drawerSaveBtn').onclick = window.saveModelQuickEdit;
  window.openDrawer();
};

window.saveModelQuickEdit = async function() {
  const entity = state.activeDrawerEntity;
  if (!entity || entity.type !== 'model') return;

  const slug = entity.data.slug;
  const name = document.getElementById('drawerModelName').value.trim();
  const aliases = document.getElementById('drawerModelAliases').value.trim();
  const country = document.getElementById('drawerModelCountry').value.trim();
  const birthdate = document.getElementById('drawerModelBirthdate').value || null;
  const measurements = document.getElementById('drawerModelMeasurements').value.trim();
  const cup = document.getElementById('drawerModelCup').value.trim();
  const bio = document.getElementById('drawerModelBio').value.trim();

  showToast('Updating performer profile...');

  try {
    await fetch(`/api/models/${slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        aliases,
        country,
        birthdate,
        measurements,
        cup,
        bio
      })
    });

    showToast('Performer profile updated! ✓');
    window.closeQuickEditDrawer();
    window.loadModelsTable();
  } catch (err) {
    console.error('Update model failed:', err);
    showToast('Failed to update performer: ' + err.message);
  }
};

window.syncModelBio = async function(slug) {
  showToast(`Enriching bio for ${slug}...`);
  try {
    await fetch(`/api/models/${slug}/sync-itc`, { method: 'POST' });
    showToast(`Bio and measurements enriched! ✓`);
    window.loadModelsTable();
  } catch (e) {
    showToast('Failed to sync bio: ' + e.message);
  }
};

// ============================================================================
// 4. STORAGE & SCANNER
// ============================================================================
window.loadStorageData = async function() {
  const pathsTbody = document.getElementById('adminPathsTbody');
  const volumesGrid = document.getElementById('adminVolumesGrid');

  try {
    const [cfg, storageRes] = await Promise.all([
      fetch('/api/config').then(r => r.json()).catch(() => ({})),
      fetch('/api/system/storage').then(r => r.json()).catch(() => ({}))
    ]);

    // Render Paths
    const paths = cfg.mediaPaths || [];
    if (pathsTbody) {
      if (paths.length === 0) {
        pathsTbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px;">No media folders configured.</td></tr>`;
      } else {
        pathsTbody.innerHTML = paths.map(p => `
          <tr>
            <td><strong>${escapeHtml(p.name || 'Media Folder')}</strong></td>
            <td><code style="font-size:12px; color:var(--admin-text-main); font-family:var(--font-mono);">${escapeHtml(p.path)}</code></td>
            <td>${p.watch ? '<span class="admin-badge badge-healthy">Active Watcher</span>' : '<span class="admin-badge">Disabled</span>'}</td>
            <td><span class="admin-badge badge-healthy">Mounted</span></td>
            <td>
              <div class="admin-row-actions">
                <button class="admin-btn-action admin-btn-sm" onclick="window.rescanPath('${escapeHtml(p.path)}')">↻ Scan</button>
              </div>
            </td>
          </tr>
        `).join('');
      }
    }

    // Render Real Connected Volumes Telemetry
    if (volumesGrid) {
      const volumes = storageRes?.connectedVolumes || [];
      if (volumes.length > 0) {
        volumesGrid.innerHTML = volumes.map(v => {
          const usedPct = typeof v.usedPercent === 'number' ? v.usedPercent : 0;
          const statusClass = v.status === 'healthy' ? 'badge-healthy' : v.status === 'critical' ? 'badge-warning' : 'badge-info';
          return `
            <div class="admin-volume-card">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div style="font-size:11px; font-weight:700; text-transform:uppercase; color:var(--admin-text-dim);">${escapeHtml(v.label || 'Volume')}</div>
                <span class="admin-badge ${statusClass}">${escapeHtml((v.status || 'Active').toUpperCase())}</span>
              </div>
              <div style="font-size:18px; font-weight:800; color:#fff; font-family:var(--font-mono); margin:6px 0 2px;">
                Drive ${escapeHtml(v.drive)} <span style="font-size:12px; font-weight:600; color:var(--admin-text-muted);">(${v.totalFormatted || ''})</span>
              </div>
              <div style="display:flex; justify-content:space-between; font-size:11.5px; color:var(--admin-text-muted); margin-bottom:8px;">
                <span>Free: <strong style="color:#fff;">${v.freeFormatted || '—'}</strong></span>
                <span>Used: <strong style="color:#fff;">${v.usedFormatted || '—'}</strong> (${usedPct}%)</span>
              </div>
              <div class="admin-progress-track">
                <div class="admin-progress-fill" style="width: ${Math.min(100, Math.max(0, usedPct))}%; ${usedPct > 90 ? 'background:linear-gradient(90deg, #f59e0b, #ef4444);' : ''}"></div>
              </div>
            </div>
          `;
        }).join('');
      } else {
        volumesGrid.innerHTML = `
          <div class="admin-volume-card">
            <div style="font-size:11px; font-weight:700; text-transform:uppercase; color:var(--admin-text-dim);">Vault Storage Volume</div>
            <div style="font-size:18px; font-weight:800; color:#fff; font-family:var(--font-mono); margin:6px 0 2px;">Mounted Storage Drives</div>
            <div style="font-size:12px; color:var(--admin-text-muted); margin-bottom:8px;">${paths.length} library media path(s) active</div>
            <div class="admin-progress-track">
              <div class="admin-progress-fill" style="width: 100%;"></div>
            </div>
          </div>
        `;
      }
    }
  } catch (err) {
    console.error('Failed to load storage data:', err);
  }
};

window.handleAddMediaPath = async function(e) {
  e.preventDefault();
  const name = document.getElementById('adminNewPathName').value.trim();
  const customPath = document.getElementById('adminNewPathLocation').value.trim();
  const watch = document.getElementById('adminNewPathWatch').checked;

  if (!customPath) return;

  showToast('Mounting path and scheduling scan...');

  try {
    await fetch('/api/config/paths', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, path: customPath, watch })
    });

    showToast('Path successfully mounted! ✓');
    document.getElementById('adminNewPathName').value = '';
    document.getElementById('adminNewPathLocation').value = '';
    window.loadStorageData();
  } catch (err) {
    showToast('Failed to add path: ' + err.message);
  }
};

window.triggerAdminScan = async function() {
  const btn = document.getElementById('adminScanBtn');
  if (btn) btn.innerHTML = `<span class="spin-icon">↻</span> Scanning...`;

  showToast('Recursive media directory scanner started...');

  try {
    const res = await fetch('/api/scan', { method: 'POST' }).then(r => r.json());
    showToast(`Scan complete: ${res.newFiles || 0} new files indexed! ✓`);
    window.refreshDashboard();
    window.loadSetsTable();
  } catch (err) {
    showToast('Scan error: ' + err.message);
  } finally {
    if (btn) btn.innerHTML = `<span class="spin-icon">↻</span> Run Scan`;
  }
};

// ============================================================================
// 5. SCRAPERS & METADATA
// ============================================================================
window.saveStashConfig = async function() {
  const endpoint = document.getElementById('adminStashEndpoint').value.trim();
  const apiKey = document.getElementById('adminStashApiKey').value.trim();

  showToast('Saving StashDB configuration...');

  try {
    await fetch('/api/config/stashdb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint, apiKey })
    });

    showToast('StashDB configuration saved! ✓');
  } catch (err) {
    showToast('Failed to save StashDB config: ' + err.message);
  }
};

window.triggerCatalogSync = async function(type) {
  showToast(`Triggering catalog sync for ${type}...`);
  try {
    let url = `/api/metadata/sync-${type}`;
    if (type === 'performers') url = '/api/performers/enrich-all';

    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ forceRefresh: true })
    });

    showToast(`Synchronization for ${type} finished! ✓`);
  } catch (err) {
    showToast('Sync error: ' + err.message);
  }
};

// ============================================================================
// 6. AI VISION & PREFERENCES
// ============================================================================
window.saveAiVisionConfig = function() {
  const host = document.getElementById('adminOllamaHost').value.trim();
  const model = document.getElementById('adminOllamaModel').value;
  localStorage.setItem('admin_ollama_host', host);
  localStorage.setItem('admin_ollama_model', model);
  showToast('AI Vision configuration saved! ✓');
};

window.saveWd14Config = function() {
  const gen = document.getElementById('adminWdGeneral').value;
  const char = document.getElementById('adminWdChar').value;
  localStorage.setItem('admin_wd14_general', gen);
  localStorage.setItem('admin_wd14_char', char);
  showToast('WD-14 thresholds saved! ✓');
};

window.saveDisplayPreferences = function() {
  const theme = document.getElementById('adminPrefTheme').value;
  const dateFormat = document.getElementById('adminPrefDateFormat').value;
  const density = document.getElementById('adminPrefGridDensity').value;
  const clipLabel = document.getElementById('adminPrefClipLabel').value;

  localStorage.setItem('vault_theme', theme);
  localStorage.setItem('vault_date_format', dateFormat);
  localStorage.setItem('vault_grid_density', density);
  localStorage.setItem('vault_clip_label_format', clipLabel);

  showToast('Display and UI preferences saved! ✓');
};

// ============================================================================
// 7. VAULT HEALTH & GAPS
// ============================================================================
window.loadVaultHealth = async function() {
  const tbody = document.getElementById('adminVaultGapsTbody');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px;"><div class="spinner"></div><p style="margin-top:8px;">Auditing catalog against 2,083 official releases...</p></td></tr>`;

  try {
    const data = await fetch('/api/stats/vault-health').then(r => r.json());
    state.vaultHealthData = data;

    // Update gauge
    const coverage = data.coveragePercentage || 0;
    const archived = data.vaultSetsCount || 0;
    const total = data.officialCatalogCount || 2083;
    const missing = data.unarchivedCount || 0;

    document.getElementById('vhCoverageBadge').textContent = `${coverage}%`;
    document.getElementById('vhCoverageText').textContent = `${archived.toLocaleString()} archived of ${total.toLocaleString()} official releases`;
    document.getElementById('vhMissingCount').textContent = `${missing.toLocaleString()} Missing`;
    document.getElementById('vhProgressBar').style.width = `${coverage}%`;

    window.filterVaultGaps(state.vaultHealthFilter || 'all');
  } catch (err) {
    console.error('Failed to audit vault health:', err);
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px; color:var(--admin-accent-ruby);">Failed to audit vault: ${escapeHtml(err.message)}</td></tr>`;
  }
};

window.filterVaultGaps = function(filter) {
  state.vaultHealthFilter = filter;
  const data = state.vaultHealthData;
  const tbody = document.getElementById('adminVaultGapsTbody');
  if (!data || !tbody) return;

  document.querySelectorAll('#vhPillFilters .admin-chip').forEach(chip => {
    chip.classList.toggle('active', chip.dataset.gapFilter === filter);
  });

  let items = data.missingSets || [];
  if (filter !== 'all') {
    items = items.filter(item => item.gap_type === filter);
  }

  if (items.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px; color:var(--admin-accent-green);">No missing releases matching filter! ✓</td></tr>`;
    return;
  }

  // Show top 60 items
  const displayItems = items.slice(0, 60);

  tbody.innerHTML = displayItems.map(item => `
    <tr>
      <td>
        <img src="${item.cover_image || '/api/itc/cover/' + item.set_number}" alt="${escapeHtml(item.title)}" class="admin-thumb" onerror="this.onerror=null; this.src='/assets/demo/cover.webp';">
      </td>
      <td><strong style="color:var(--admin-accent-gold);">#${item.set_number || '?'}</strong></td>
      <td><strong>${escapeHtml(item.title)}</strong></td>
      <td>${escapeHtml(item.model_name || '—')}</td>
      <td>${formatDate(item.release_date)}</td>
      <td><span class="admin-badge ${item.gap_type === 'missing_video' ? 'badge-warning' : 'badge-photo'}">${escapeHtml(item.gap_label || item.gap_type)}</span></td>
      <td>
        <div class="admin-row-actions">
          <button class="admin-btn-action admin-btn-sm" onclick="window.scrapeGapSet(${item.set_number}, this)">Scrape Info</button>
        </div>
      </td>
    </tr>
  `).join('');
};

window.scrapeGapSet = async function(setNum, btn) {
  if (!setNum || !btn) return;
  const original = btn.textContent;
  btn.textContent = 'Scraping...';
  btn.disabled = true;

  try {
    await fetch(`/api/itc/scrape/${setNum}`, { method: 'POST' });
    btn.textContent = '✓ Scraped';
    showToast(`Scraped official metadata for Set #${setNum}! ✓`);
  } catch (err) {
    btn.textContent = original;
    btn.disabled = false;
    showToast('Failed to scrape: ' + err.message);
  }
};

// ============================================================================
// INITIALIZATION
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  // Sync port in studio switcher
  const currentPort = window.location.port || '3000';
  const selector = document.getElementById('adminStudioSelector');
  if (selector) selector.value = currentPort;

  // Restore preferences into inputs
  const theme = localStorage.getItem('vault_theme') || 'theme-nexora';
  const dateFormat = localStorage.getItem('vault_date_format') || 'MMM D, YYYY';
  const density = localStorage.getItem('vault_grid_density') || 'comfortable';
  const clipLabel = localStorage.getItem('vault_clip_label_format') || 'scene_clip';

  if (document.getElementById('adminPrefTheme')) document.getElementById('adminPrefTheme').value = theme;
  if (document.getElementById('adminPrefDateFormat')) document.getElementById('adminPrefDateFormat').value = dateFormat;
  if (document.getElementById('adminPrefGridDensity')) document.getElementById('adminPrefGridDensity').value = density;
  if (document.getElementById('adminPrefClipLabel')) document.getElementById('adminPrefClipLabel').value = clipLabel;

  // Load Dashboard initial telemetry
  window.refreshDashboard();
});

