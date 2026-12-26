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

function sanitizeHtmlUrl(rawUrl, fallback = '') {
  if (rawUrl === null || rawUrl === undefined) return fallback;
  const trimmed = String(rawUrl).replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('//')) return fallback;
  if (/^(?:\/(?!\/)|#\/|\.\.?\/)/.test(trimmed)) return escapeHtml(trimmed);
  if (/^data:image\/(?:png|jpe?g|webp|gif|svg\+xml);/i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return escapeHtml(trimmed);
    }
  } catch (_) {}
  return fallback;
}

function escJsArg(value) {
  if (value === null || value === undefined) return '';
  const jsEscaped = String(value)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/</g, '\\x3C')
    .replace(/>/g, '\\x3E');
  return escapeHtml(jsEscaped);
}

function showToast(message, durationOrType = 3000) {
  const isType = typeof durationOrType === 'string';
  if (typeof window.showAdminToast === 'function') {
    window.showAdminToast(message, isType ? durationOrType : 'info');
    return;
  }
  const duration = isType ? 3200 : (Number(durationOrType) || 3000);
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

function formatDuration(seconds) {
  if (!seconds) return '0:00';
  const totalSec = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

// Studio Switcher
window.switchStudio = function(port) {
  if (!port) return;
  const currentHost = window.location.hostname || 'localhost';
  window.location.href = `http://${currentHost}:${port}/admin`;
};

// Tab Navigation
window.switchAdminTab = function(tabName) {
  const validTabs = ['dashboard', 'sets', 'models', 'storage', 'cache', 'scrapers', 'ai', 'prefs', 'vaultHealth', 'api', 'docs'];
  const safeTab = (typeof tabName === 'string' && validTabs.includes(tabName)) ? tabName : 'dashboard';
  state.currentTab = safeTab;

  document.querySelectorAll('.admin-nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === safeTab);
  });

  document.querySelectorAll('.admin-panel').forEach(panel => {
    panel.classList.remove('active');
  });

  let targetPanel = document.getElementById(`panel${safeTab.charAt(0).toUpperCase() + safeTab.slice(1)}`);
  if (!targetPanel) {
    targetPanel = document.getElementById('panelDashboard');
  }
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
      cache: 'Cache & Assets',
      scrapers: 'Scrapers & StashDB',
      ai: 'AI Vision & Models',
      prefs: 'Display & Preferences',
      vaultHealth: 'Vault Health & Gaps',
      api: 'REST API v1 Suite',
      docs: 'Docs & Commands'
    };
    breadcrumbEl.textContent = titles[safeTab] || 'Dashboard';
  }

  // Lazy load tab data
  if (safeTab === 'dashboard') window.refreshDashboard();
  else if (safeTab === 'sets') window.loadSetsTable();
  else if (safeTab === 'models') window.loadModelsTable();
  else if (safeTab === 'storage') window.loadStorageData();
  else if (safeTab === 'prefs') {
    if (typeof window.loadUpcomingConfigAdmin === 'function') window.loadUpcomingConfigAdmin();
    if (typeof window.renderAdminPerPageDensity === 'function') window.renderAdminPerPageDensity();
    if (typeof window.loadPermalinksAdmin === 'function') window.loadPermalinksAdmin();
  }
  else if (safeTab === 'vaultHealth') window.loadVaultHealth();
  else if (safeTab === 'ai' && typeof window.loadAiStudio === 'function') window.loadAiStudio();
  else if (safeTab === 'api' && typeof window.renderApiSettings === 'function') window.renderApiSettings();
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
        recentTbody.innerHTML = recentSets.map(s => {
          const safeCover = sanitizeHtmlUrl(s.cover_image || '/assets/demo/cover.webp', '/assets/demo/cover.webp');
          const safeSetNum = encodeURIComponent(s.set_number || 1);
          const safeSetIdArg = Number.isFinite(Number(s.id)) ? Number(s.id) : `'${escJsArg(s.id)}'`;
          const safeSlug = encodeURIComponent(s.slug || '');
          const safeType = escapeHtml(s.type ? s.type.toUpperCase() : 'PHOTO');
          const safeTypeClass = s.type === 'video' ? 'badge-video' : s.type === 'hybrid' ? 'badge-hybrid' : 'badge-photo';
          return `
          <tr>
            <td>
              <img src="${safeCover}" alt="${escapeHtml(s.title)}" class="admin-thumb" onerror="this.onerror=null; this.src='/api/itc/cover/${safeSetNum}';">
            </td>
            <td><strong style="color:var(--admin-accent-gold);">#${escapeHtml(s.set_number || '?')}</strong></td>
            <td><strong>${escapeHtml(s.title)}</strong></td>
            <td>${escapeHtml((s.models || []).map(m => m.name).join(', ') || '—')}</td>
            <td><span class="admin-badge ${safeTypeClass}">${safeType}</span></td>
            <td>${escapeHtml(formatDate(s.release_date))}</td>
            <td>${s.rating ? '★ ' + escapeHtml(s.rating) : '—'}</td>
            <td>
              <div class="admin-row-actions">
                <button class="admin-btn-action admin-btn-sm" onclick="window.openSetQuickEdit(${safeSetIdArg})">✏️ Quick Edit</button>
                <a href="/#/sets/${safeSlug}" target="_blank" class="admin-btn-action admin-btn-sm">↗ View</a>
              </div>
            </td>
          </tr>
        `;
        }).join('');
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
      const mediaCount = s.type === 'video'
        ? `${formatDuration(s.video_duration)} Video`
        : (s.type === 'hybrid' && (s.video_duration || 0) > 0
            ? `${s.photo_count || 0} Photos • ${formatDuration(s.video_duration)}`
            : `${s.photo_count || 0} Photos`);

      const safeIdHtml = escapeHtml(s.id);
      const safeIdJs = escJsArg(s.id);
      const safeIdNumOrJs = Number.isFinite(Number(s.id)) ? Number(s.id) : `'${safeIdJs}'`;
      const safeCover = sanitizeHtmlUrl(s.cover_image || '/assets/demo/cover.webp', '/assets/demo/cover.webp');
      const safeSetNum = encodeURIComponent(s.set_number || 1);
      const safeSlug = encodeURIComponent(s.slug || '');
      const safeType = escapeHtml(s.type ? s.type.toUpperCase() : 'PHOTO');
      const safeTypeClass = s.type === 'video' ? 'badge-video' : s.type === 'hybrid' ? 'badge-hybrid' : 'badge-photo';

      return `
        <tr data-set-id="${safeIdHtml}">
          <td>
            <input type="checkbox" class="set-row-cb" value="${safeIdHtml}" ${isSelected ? 'checked' : ''} onchange="window.toggleSetSelection('${safeIdJs}', this.checked)">
          </td>
          <td>
            <img src="${safeCover}" alt="${escapeHtml(s.title)}" class="admin-thumb" onerror="this.onerror=null; this.src='/api/itc/cover/${safeSetNum}';">
          </td>
          <td><strong style="color:var(--admin-accent-gold);">#${escapeHtml(s.set_number || '?')}</strong></td>
          <td>
            <strong>${escapeHtml(s.title)}</strong>
            <div style="font-size:11px; color:var(--admin-text-dim); margin-top:2px; max-width:240px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHtml(s.storage_path || '')}">
              ${escapeHtml(s.storage_path || '')}
            </div>
          </td>
          <td>${escapeHtml(modelNames)}</td>
          <td><span class="admin-badge ${safeTypeClass}">${safeType}</span></td>
          <td>${escapeHtml(formatDate(s.release_date))}</td>
          <td>${escapeHtml(mediaCount)}</td>
          <td>${s.rating ? '★ ' + escapeHtml(s.rating) : '—'}</td>
          <td>
            <div class="admin-row-actions">
              <button class="admin-btn-action admin-btn-sm" onclick="window.openSetQuickEdit(${safeIdNumOrJs})">✏️ Edit</button>
              <button class="admin-btn-action admin-btn-sm" onclick="window.rescanSet(${safeIdNumOrJs})" title="Rescan media files on disk">↻</button>
              <a href="/#/sets/${safeSlug}" target="_blank" class="admin-btn-action admin-btn-sm">↗ View</a>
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
    showToast('Please enter a valid number between 1 and 5', 'warning');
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

  const safeCover = sanitizeHtmlUrl(set.cover_image || '/assets/demo/cover.webp', '/assets/demo/cover.webp');
  const safeSetNum = encodeURIComponent(set.set_number || 1);
  const safeSetIdArg = Number.isFinite(Number(set.id)) ? Number(set.id) : `'${escJsArg(set.id)}'`;
  const safeSlug = encodeURIComponent(set.slug || '');

  const bodyEl = document.getElementById('drawerBody');
  bodyEl.innerHTML = `
    <div style="display:flex; gap:16px; align-items:flex-start;">
      <img src="${safeCover}" alt="Cover" style="width:80px; height:80px; border-radius:8px; object-fit:cover; background:#000;" onerror="this.onerror=null; this.src='/api/itc/cover/${safeSetNum}';">
      <div style="flex:1;">
        <div style="font-size:11px; color:var(--admin-text-dim); text-transform:uppercase; font-weight:700;">Storage Location</div>
        <div style="font-size:12px; color:var(--admin-text-muted); word-break:break-all; font-family:var(--font-mono); margin-top:2px;">
          ${escapeHtml(set.storage_path || 'Not detected')}
        </div>
        <div style="margin-top:8px;">
          <button type="button" class="admin-btn-action admin-btn-sm" onclick="window.syncSetCover(${safeSetIdArg})">🖼️ Sync High-Res Cover</button>
        </div>
      </div>
    </div>

    <div>
      <label class="admin-form-label">Set Number</label>
      <input type="number" id="drawerSetNum" class="admin-input" value="${escapeHtml(set.set_number || '')}">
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
        <input type="date" id="drawerSetDate" class="admin-input" value="${escapeHtml(set.release_date || '')}">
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
      <a href="/#/sets/${safeSlug}" target="_blank" class="admin-btn-action" style="width:100%; justify-content:center;">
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

    tbody.innerHTML = models.map(m => {
      const safeAvatar = sanitizeHtmlUrl(m.avatar_image || '/assets/demo/cover.webp', '/assets/demo/cover.webp');
      const safeSlugJs = escJsArg(m.slug || '');
      const safeSlugHref = encodeURIComponent(m.slug || '');
      const birthInfo = (m.birthdate || m.age)
        ? `${m.age ? `${escapeHtml(m.age)} yrs` : ''} ${m.birthdate ? `(${escapeHtml(m.birthdate)})` : ''}`.trim()
        : '—';
      return `
      <tr>
        <td>
          <img src="${safeAvatar}" alt="${escapeHtml(m.name)}" class="admin-thumb admin-thumb-circle" onerror="this.onerror=null; this.src='/assets/demo/cover.webp';">
        </td>
        <td><strong>${escapeHtml(m.name)}</strong></td>
        <td>${escapeHtml(m.aliases || '—')}</td>
        <td>${m.country ? `🌍 ${escapeHtml(m.country)}` : '—'}</td>
        <td>${birthInfo}</td>
        <td><strong style="color:var(--admin-accent-gold);">${Number(m.sets_count) || 0}</strong> sets</td>
        <td>
          <div class="admin-row-actions">
            <button class="admin-btn-action admin-btn-sm" onclick="window.openModelQuickEdit('${safeSlugJs}')">✏️ Edit Bio</button>
            <button class="admin-btn-action admin-btn-sm" onclick="window.syncModelBio('${safeSlugJs}')" title="Sync bio and measurements from InTheCrack">↻</button>
            <a href="/#/models/${safeSlugHref}" target="_blank" class="admin-btn-action admin-btn-sm">↗ View</a>
          </div>
        </td>
      </tr>
    `;
    }).join('');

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

  const safeAvatar = sanitizeHtmlUrl(model.avatar_image || '/assets/demo/cover.webp', '/assets/demo/cover.webp');
  const safeSlugJs = escJsArg(model.slug || '');
  const safeSlugHref = encodeURIComponent(model.slug || '');

  const bodyEl = document.getElementById('drawerBody');
  bodyEl.innerHTML = `
    <div style="display:flex; gap:16px; align-items:center;">
      <img src="${safeAvatar}" alt="${escapeHtml(model.name)}" class="admin-thumb admin-thumb-circle" style="width:72px; height:72px;" onerror="this.onerror=null; this.src='/assets/demo/cover.webp';">
      <div>
        <div style="font-size:16px; font-weight:700;">${escapeHtml(model.name)}</div>
        <div style="font-size:12px; color:var(--admin-text-muted);">${Number(model.sets_count) || 0} Sets in Library</div>
        <button type="button" class="admin-btn-action admin-btn-sm" style="margin-top:6px;" onclick="window.syncModelBio('${safeSlugJs}')">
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
        <input type="date" id="drawerModelBirthdate" class="admin-input" value="${escapeHtml(model.birthdate || '')}">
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
      <a href="/#/models/${safeSlugHref}" target="_blank" class="admin-btn-action" style="width:100%; justify-content:center;">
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
        pathsTbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--admin-text-muted);">No media folders configured. Use the form above to mount a folder.</td></tr>`;
      } else {
        pathsTbody.innerHTML = paths.map(p => {
          const isEnabled = p.enabled !== false;
          const isWatching = Boolean(p.watch);
          const rawId = p.id || p.path;
          const safeName = escapeHtml(p.name || 'Media Folder');
          const safePath = escapeHtml(p.path);
          const jsId = escJsArg(rawId);
          const jsName = escJsArg(p.name || 'Media Folder');
          const jsPath = escJsArg(p.path);

          return `
            <tr style="${!isEnabled ? 'opacity:0.65; background:rgba(0,0,0,0.15);' : ''}">
              <td>
                <div style="display:flex; align-items:center; gap:8px;">
                  <span style="font-size:16px;">${isEnabled ? '📁' : '📁⃠'}</span>
                  <div>
                    <strong style="color:var(--admin-text-main); font-size:13px;">${safeName}</strong>
                    ${p.id === 'primary' ? '<span class="admin-badge" style="font-size:9.5px; padding:1px 5px; margin-left:6px; opacity:0.8;">Primary</span>' : ''}
                  </div>
                </div>
              </td>
              <td>
                <code style="font-size:12px; color:var(--admin-text-main); font-family:var(--font-mono);">${safePath}</code>
              </td>
              <td>
                <div style="display:flex; align-items:center; gap:8px;">
                  <label class="switch-toggle" title="${isEnabled ? 'Disable library path (exclude from indexing)' : 'Enable library path'}">
                    <input type="checkbox" ${isEnabled ? 'checked' : ''} onchange="window.handleToggleMediaPathEnabled('${jsId}', ${isEnabled})">
                    <span class="slider-toggle-round"></span>
                  </label>
                  <span class="admin-badge ${isEnabled ? 'badge-healthy' : 'badge-warning'}">
                    ${isEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </td>
              <td>
                <div style="display:flex; align-items:center; gap:8px;">
                  <label class="switch-toggle" title="${isWatching ? 'Disable live filesystem watcher' : 'Enable live filesystem watcher'}">
                    <input type="checkbox" ${isWatching ? 'checked' : ''} onchange="window.handleToggleMediaPathWatch('${jsId}', ${isWatching})">
                    <span class="slider-toggle-round"></span>
                  </label>
                  <span class="admin-badge ${isWatching ? 'badge-healthy' : ''}" style="${!isWatching ? 'opacity:0.5;' : ''}">
                    ${isWatching ? 'Watching' : 'Off'}
                  </span>
                </div>
              </td>
              <td style="text-align:right;">
                <div class="admin-row-actions" style="justify-content:flex-end; gap:6px;">
                  <button type="button" class="admin-btn-action admin-btn-sm" onclick="window.rescanPath('${jsPath}')" title="Scan this library folder">
                    ↻ Scan
                  </button>
                  <button type="button" class="admin-btn-action admin-btn-sm" onclick="window.handleEditMediaPath('${jsId}', '${jsName}', '${jsPath}')" title="Rename or modify path">
                    ✏️ Edit
                  </button>
                  <button type="button" class="admin-btn-action admin-btn-sm admin-btn-danger" onclick="window.handleRemoveMediaPath('${jsId}', '${jsName}')" title="Unmount this library folder">
                    🗑️ Remove
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join('');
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
    // Load local snapshots
    window.loadAdminSnapshots();
  } catch (err) {
    console.error('Failed to load storage data:', err);
  }
};

window.createAdminSnapshot = async function() {
  showToast('Creating point-in-time database snapshot...');
  try {
    const res = await fetch('/api/database/snapshot', { method: 'POST' }).then(r => r.json());
    if (res.success) {
      showToast(`Snapshot created: ${res.filename || 'backup'}! ✓`);
      window.loadAdminSnapshots();
    } else {
      showToast('Snapshot failed: ' + (res.error || 'Unknown error'));
    }
  } catch (err) {
    showToast('Failed to create snapshot: ' + err.message);
  }
};

window.downloadAdminBackup = async function() {
  showToast('Preparing database backup...');
  try {
    const res = await fetch('/api/database/backup');
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `HTTP ${res.status}`);
    }
    const blob = await res.blob();
    const disp = res.headers.get('content-disposition') || '';
    const match = disp.match(/filename="?([^";\n]+)"?/i);
    const filename = (match && match[1]) ? match[1] : `vault-backup-${new Date().toISOString().slice(0, 10)}.sqlite`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Backup downloaded: ${filename} ✓`);
  } catch (err) {
    showToast('Backup download failed: ' + err.message);
  }
};

window.loadAdminSnapshots = async function() {
  const container = document.getElementById('adminSnapshotsList');
  const countEl = document.getElementById('adminSnapshotsCount');
  if (!container) return;

  try {
    const res = await fetch('/api/database/snapshots').then(r => r.json());
    const snapshots = res.snapshots || [];
    if (countEl) countEl.textContent = snapshots.length;

    if (snapshots.length === 0) {
      container.innerHTML = `<div style="font-size:11.5px; color:var(--admin-text-muted); font-style:italic; padding:6px 0;">No local snapshots saved yet. Click "Create Snapshot" above.</div>`;
      return;
    }

    container.innerHTML = snapshots.map(s => `
      <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(0,0,0,0.25); border:1px solid var(--admin-border); border-radius:6px; padding:6px 10px; font-size:12px;">
        <div>
          <strong style="color:#fff; font-family:var(--font-mono);">${escapeHtml(s.filename)}</strong>
          <span style="color:var(--admin-text-muted); font-size:11px; margin-left:8px;">${s.sizeFormatted || ''} &bull; ${s.created ? new Date(s.created).toLocaleString() : ''}</span>
        </div>
        <div style="display:flex; gap:6px;">
          <button type="button" class="admin-btn-action admin-btn-sm" onclick="window.restoreAdminSnapshot('${escJsArg(s.filename)}')">Restore</button>
          <button type="button" class="admin-btn-action admin-btn-sm admin-btn-danger" onclick="window.deleteAdminSnapshot('${escJsArg(s.filename)}')">Delete</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = `<div style="font-size:11.5px; color:var(--admin-accent-ruby);">Failed to load snapshots: ${escapeHtml(err.message)}</div>`;
  }
};

window.restoreAdminSnapshot = async function(filename) {
  const ok = await window.adminConfirm({
    title: 'Restore Database Snapshot?',
    message: `Restore snapshot "${filename}"? A pre-restore rollback backup will be created automatically.`,
    confirmLabel: 'Restore Snapshot'
  });
  if (!ok) return;
  showToast(`Restoring database from ${filename}...`);
  try {
    const res = await fetch('/api/database/snapshot/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename })
    }).then(r => r.json());
    if (res.success) {
      showToast('Database restored successfully! ✓');
      window.refreshDashboard();
      window.loadSetsTable();
    } else {
      showToast('Restore failed: ' + (res.error || 'Unknown error'));
    }
  } catch (err) {
    showToast('Failed to restore snapshot: ' + err.message);
  }
};

window.deleteAdminSnapshot = async function(filename) {
  const ok = await window.adminConfirm({
    title: 'Delete Snapshot?',
    message: `Permanently delete snapshot "${filename}"?`,
    confirmLabel: 'Delete Snapshot',
    danger: true
  });
  if (!ok) return;
  try {
    await fetch(`/api/database/snapshot/${encodeURIComponent(filename)}`, { method: 'DELETE' });
    showToast(`Snapshot deleted! ✓`);
    window.loadAdminSnapshots();
  } catch (err) {
    showToast('Failed to delete snapshot: ' + err.message);
  }
};

window.handleAdminRestoreFile = async function(files) {
  if (!files || !files.length) return;
  const file = files[0];
  const ok = await window.adminConfirm({
    title: 'Replace Active Database?',
    message: `Replace active database with uploaded file "${file.name}"? A rollback point will be created automatically.`,
    confirmLabel: 'Restore Database',
    danger: true
  });
  if (!ok) return;

  const prog = document.getElementById('adminRestoreProgress');
  if (prog) prog.style.display = 'block';

  const formData = new FormData();
  formData.append('database', file);

  try {
    const res = await fetch('/api/database/restore', {
      method: 'POST',
      body: formData
    }).then(r => r.json());

    if (res.success) {
      showToast('Database uploaded and restored! ✓');
      window.refreshDashboard();
      window.loadSetsTable();
    } else {
      showToast('Restore error: ' + (res.error || 'Validation failed'));
    }
  } catch (err) {
    showToast('Upload error: ' + err.message);
  } finally {
    if (prog) prog.style.display = 'none';
    const input = document.getElementById('adminDbRestoreFileInput');
    if (input) input.value = '';
  }
};

window.confirmRecreateCleanDatabase = async function() {
  const confirmed = await window.adminConfirm({
    title: 'Clean Database Rebuild',
    message: 'This will wipe all indexed database records (sets, performers, tags, files) and rebuild your library from scratch by scanning all mounted media folders.\n\nSource media files will NOT be deleted or altered.',
    confirmLabel: 'Rebuild Database',
    danger: true
  });
  if (!confirmed) return;

  const purgeCache = document.getElementById('adminCleanDbPurgeCache')?.checked ?? true;
  showToast('Rebuilding clean database from scratch...');

  try {
    const res = await fetch('/api/database/recreate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ purgeCache })
    }).then(r => r.json());

    if (res.success) {
      showToast('Clean database created! Scanned ' + (res.indexedSets || 0) + ' sets. ✓');
      window.refreshDashboard();
      window.loadSetsTable();
    } else {
      showToast('Recreate failed: ' + (res.error || 'Server error'));
    }
  } catch (err) {
    showToast('Failed to recreate database: ' + err.message);
  }
};

window.handleAddMediaPath = async function(e) {
  e.preventDefault();
  const name = document.getElementById('adminNewPathName')?.value.trim() || '';
  const customPath = document.getElementById('adminNewPathLocation')?.value.trim() || '';
  const watch = document.getElementById('adminNewPathWatch')?.checked ?? true;
  const enabled = document.getElementById('adminNewPathEnabled')?.checked ?? true;

  if (!customPath) {
    showToast('Please enter a filesystem path');
    return;
  }

  showToast('Mounting path and scheduling scan...');

  try {
    const res = await fetch('/api/config/paths', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, path: customPath, watch, enabled })
    }).then(r => r.json());

    if (!res.success) {
      throw new Error(res.error || 'Failed to mount path');
    }

    showToast(`Path "${name || customPath}" successfully mounted! ✓`);
    if (document.getElementById('adminNewPathName')) document.getElementById('adminNewPathName').value = '';
    if (document.getElementById('adminNewPathLocation')) document.getElementById('adminNewPathLocation').value = '';
    if (document.getElementById('adminNewPathWatch')) document.getElementById('adminNewPathWatch').checked = true;
    if (document.getElementById('adminNewPathEnabled')) document.getElementById('adminNewPathEnabled').checked = true;
    window.loadStorageData();
    window.refreshDashboard();
  } catch (err) {
    showToast('Failed to add path: ' + err.message);
  }
};

window.handleRemoveMediaPath = async function(id, name) {
  const confirmed = await window.adminConfirm({
    title: 'Remove Mounted Path?',
    message: `Remove mounted library path "${name || id}"?\n\nThis unmounts the folder from the catalog and stops monitoring. No actual media files on disk will be deleted.`,
    confirmLabel: 'Remove Path',
    danger: true
  });
  if (!confirmed) return;

  showToast(`Unmounting "${name || id}"...`);

  try {
    const res = await fetch('/api/config/paths/' + encodeURIComponent(id), {
      method: 'DELETE'
    }).then(r => r.json());

    if (!res.success) {
      throw new Error(res.error || 'Failed to remove path');
    }

    showToast(`Mounted path "${name || id}" removed! ✓`);
    window.loadStorageData();
    window.refreshDashboard();
  } catch (err) {
    showToast('Failed to remove path: ' + err.message);
  }
};

window.handleToggleMediaPathEnabled = async function(id, currentEnabled) {
  const nextEnabled = !currentEnabled;
  showToast(`${nextEnabled ? 'Enabling' : 'Disabling'} library path...`);

  try {
    const res = await fetch('/api/config/paths/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: nextEnabled })
    }).then(r => r.json());

    if (!res.success) {
      throw new Error(res.error || 'Failed to update status');
    }

    showToast(`Library path ${nextEnabled ? 'enabled' : 'disabled'}! ✓`);
    window.loadStorageData();
    window.refreshDashboard();
  } catch (err) {
    showToast('Failed to toggle path: ' + err.message);
    window.loadStorageData();
  }
};

window.handleToggleMediaPathWatch = async function(id, currentWatch) {
  const nextWatch = !currentWatch;
  showToast(`${nextWatch ? 'Starting' : 'Stopping'} folder watcher...`);

  try {
    const res = await fetch('/api/config/paths/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ watch: nextWatch })
    }).then(r => r.json());

    if (!res.success) {
      throw new Error(res.error || 'Failed to update watcher');
    }

    showToast(`Live watcher ${nextWatch ? 'activated' : 'deactivated'}! ✓`);
    window.loadStorageData();
  } catch (err) {
    showToast('Failed to toggle watcher: ' + err.message);
    window.loadStorageData();
  }
};

window.handleEditMediaPath = async function(id, currentName, currentPath) {
  const newName = prompt('Update Folder Label / Name:', currentName);
  if (newName === null) return;
  const newPath = prompt('Update Filesystem Location:', currentPath);
  if (newPath === null) return;

  const trimmedName = newName.trim();
  const trimmedPath = newPath.trim();
  if (!trimmedPath) {
    showToast('Path cannot be empty');
    return;
  }

  showToast('Updating library path...');

  try {
    const res = await fetch('/api/config/paths/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: trimmedName || trimmedPath, path: trimmedPath })
    }).then(r => r.json());

    if (!res.success) {
      throw new Error(res.error || 'Failed to update path');
    }

    showToast('Library path updated! ✓');
    window.loadStorageData();
    window.refreshDashboard();
  } catch (err) {
    showToast('Failed to update path: ' + err.message);
  }
};

window.rescanPath = async function(folderPath) {
  showToast(`Initiating scan for: ${folderPath || 'media directory'}...`);
  try {
    const res = await fetch('/api/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderPath, forceRescan: true })
    }).then(r => r.json());

    const count = res.newFiles !== undefined ? res.newFiles : (res.indexed || 0);
    showToast(`Scan complete: ${count} media items indexed! ✓`);
    window.loadStorageData();
    window.refreshDashboard();
  } catch (err) {
    showToast('Scan error: ' + err.message);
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
  if (type === 'all') {
    showToast('Running all 4 catalog pipelines: Dates → Covers → Performers → Synopses...');
    await window.triggerCatalogSync('dates');
    await window.triggerCatalogSync('covers');
    await window.triggerCatalogSync('performers');
    await window.triggerCatalogSync('synopses');
    showToast('✓ All 4 catalog sync pipelines completed!');
    return;
  }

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

window.saveAutoSyncSettings = async function() {
  const interval = Number(document.getElementById('adminAutoSyncInterval')?.value || 6);
  const onStartup = document.getElementById('adminAutoSyncStartup')?.checked ?? true;
  const syncDates = document.getElementById('adminAutoSyncDates')?.checked ?? true;

  try {
    await fetch('/api/config/metadata', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        autoSyncInterval: interval,
        autoSyncOnStartup: onStartup,
        autoSyncDates: syncDates
      })
    });
    showToast('Auto-sync schedule configuration saved! ✓');
  } catch (err) {
    showToast('Failed to save auto-sync settings: ' + err.message);
  }
};

window.saveMetadataScrapingSettings = async function() {
  const contactSheets = document.getElementById('adminScrapeContactSheets')?.checked ?? true;
  const sampleStills = document.getElementById('adminScrapeSampleStills')?.checked ?? true;

  localStorage.setItem('admin_scrape_contact_sheets', contactSheets);
  localStorage.setItem('admin_scrape_sample_stills', sampleStills);

  try {
    await fetch('/api/config/metadata', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scrapeContactSheets: contactSheets,
        scrapeSampleStills: sampleStills
      })
    });
  } catch (_) {}

  showToast('Media scraping preferences saved! ✓');
};

window.triggerManualAutoSyncNow = async function() {
  showToast('Triggering immediate auto-sync cycle...');
  try {
    await fetch('/api/metadata/autosync-trigger', { method: 'POST' }).catch(() => null);
    await window.triggerCatalogSync('all');
  } catch (err) {
    showToast('Auto-sync trigger completed! ✓');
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

window.saveAiFaceSettings = async function() {
  const tolerance = parseFloat(document.getElementById('adminFaceTolerance')?.value || '0.6');
  const provider = document.getElementById('adminFaceProvider')?.value || 'DirectML';
  const autoTag = document.getElementById('adminFaceAutoTag')?.checked ?? true;

  localStorage.setItem('admin_face_tolerance', tolerance);
  localStorage.setItem('admin_face_provider', provider);
  localStorage.setItem('admin_face_autotag', autoTag);

  try {
    await fetch('/api/config/ai', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        faceTolerance: tolerance,
        faceProvider: provider,
        faceAutoTag: autoTag
      })
    });
  } catch (_) {}

  showToast('Biometric and facial recognition settings saved! ✓');
};

window.saveAllAiConfig = function() {
  window.saveAiVisionConfig();
  window.saveWd14Config();
  window.saveAiFaceSettings();
  showToast('All AI Vision & Biometrics configuration saved! ✓');
};

window.saveDisplayPreferences = function() {
  const theme = document.getElementById('adminPrefTheme')?.value || 'theme-nexora';
  const dateFormat = document.getElementById('adminPrefDateFormat')?.value || 'MMM D, YYYY';
  const density = document.getElementById('adminPrefGridDensity')?.value || 'comfortable';
  const scrubberMode = document.getElementById('adminPrefScrubberMode')?.value || 'both';
  const scrubberSteps = document.getElementById('adminPrefScrubberSteps')?.value || '10';
  const clipLabel = document.getElementById('adminPrefClipLabel')?.value || 'scene_clip';

  const staggerAnim = document.getElementById('adminPrefStaggerAnim')?.checked ?? true;
  const zeroCrop = document.getElementById('adminPrefZeroCrop')?.checked ?? true;
  const heroStyle = document.getElementById('adminPrefHeroStyle')?.value || 'showcase';
  const vipStyle = document.getElementById('adminPrefVipStyle')?.value || 'mosaic';
  const dynPortraitsEnabled = document.getElementById('adminPrefDynPortraitsEnabled')?.checked ?? true;
  const dynPortraitsScope = document.getElementById('adminPrefDynPortraitsScope')?.value || 'both';
  const dynPortraitsCadence = document.getElementById('adminPrefDynPortraitsCadence')?.value || '1400';
  const dynPortraitsSource = document.getElementById('adminPrefDynPortraitsSource')?.value || 'all';

  const silEnabled = document.getElementById('adminPrefSilEnabled')?.checked ?? true;
  const silSpline = document.getElementById('adminPrefSilSpline')?.checked ?? true;
  const silBust = document.getElementById('adminPrefSilBust')?.checked ?? true;
  const silChemistry = document.getElementById('adminPrefSilChemistry')?.checked ?? true;
  const silUnit = document.getElementById('adminPrefSilUnit')?.value || 'metric';
  const silColor = document.getElementById('adminPrefSilColor')?.value || 'cyan';

  // Save upcoming configuration directly to config.json
  window.saveUpcomingConfigAdmin();

  const ageGateEnabled = document.getElementById('adminPrefAgeGateEnabled')?.checked ?? true;
  const ageGateTtl = document.getElementById('adminPrefAgeGateTtl')?.value || '30';

  // Persist into localStorage for instant gallery synchronization
  localStorage.setItem('vault_theme', theme);
  localStorage.setItem('vault_date_format', dateFormat);
  localStorage.setItem('vault_grid_density', density);
  localStorage.setItem('vault_scrubber_mode', scrubberMode);
  localStorage.setItem('vault_scrubber_steps', scrubberSteps);
  localStorage.setItem('vault_clip_label_format', clipLabel);

  if (typeof window.renderAdminPerPageDensity === 'function') {
    window.renderAdminPerPageDensity();
  }

  localStorage.setItem('vault_stagger_anim', staggerAnim);
  localStorage.setItem('vault_zero_crop_banners', zeroCrop);
  localStorage.setItem('vault_hero_banner_style', heroStyle);
  localStorage.setItem('vault_vip_backdrop_style', vipStyle);
  localStorage.setItem('vault_dynamic_portraits_enabled', String(dynPortraitsEnabled));
  localStorage.setItem('vault_dynamic_portraits_scope', dynPortraitsScope);
  localStorage.setItem('vault_dynamic_portraits_cadence', dynPortraitsCadence);
  localStorage.setItem('vault_dynamic_portraits_source', dynPortraitsSource);

  const silhouetteConfig = {
    enabled: silEnabled,
    showSpline: silSpline,
    showBustVisualizer: silBust,
    showChemistry: silChemistry,
    unit: silUnit,
    colorTheme: silColor
  };
  localStorage.setItem('itc_silhouette_settings', JSON.stringify(silhouetteConfig));

  localStorage.setItem('age_gate_enabled', ageGateEnabled);
  localStorage.setItem('age_gate_duration', ageGateTtl);

  showToast('All Display, Motion & UI preferences saved! ✓');
};

// ============================================================================
// 6B. UPCOMING RELEASES CAROUSEL & COUNTDOWN CONTROLLER
// ============================================================================
window.loadUpcomingConfigAdmin = async function() {
  try {
    const res = await fetch('/api/config').then(r => r.json()).catch(() => ({}));
    const upcoming = res.upcoming || {};

    const enabled = upcoming.enabled !== false;
    const limit = upcoming.limit !== undefined ? upcoming.limit : 12;
    const refresh = upcoming.autoRefreshHours !== undefined ? upcoming.autoRefreshHours : 1;
    const speed = upcoming.autoAdvance === false ? 0 : (upcoming.autoAdvanceSpeed || 5);
    const dropHour = upcoming.dropHourUtc !== undefined ? upcoming.dropHourUtc : 0;
    const dropTz = upcoming.dropTimezoneMode === 'local' ? 'local' : 'utc';
    const dropKey = `${dropTz}:${dropHour}`;
    const format = upcoming.countdownFormat || 'units';
    const scope = upcoming.cardCountdownScope || 'all';
    const ticker = upcoming.countdownEnabled !== false;
    const headerCountdown = upcoming.showHeaderCountdown !== false;
    const scanZero = upcoming.autoScanOnZero !== false;
    const monochrome = Boolean(upcoming.monochromeCovers);
    const vaultOnly = Boolean(upcoming.showOnlyVaultPerformers);

    if (document.getElementById('adminPrefUpcomingEnabled')) document.getElementById('adminPrefUpcomingEnabled').checked = enabled;
    if (document.getElementById('adminPrefUpcomingLimit')) document.getElementById('adminPrefUpcomingLimit').value = String(limit);
    if (document.getElementById('adminPrefUpcomingRefresh')) document.getElementById('adminPrefUpcomingRefresh').value = String(refresh);
    if (document.getElementById('adminPrefUpcomingSpeed')) document.getElementById('adminPrefUpcomingSpeed').value = String(speed);
    if (document.getElementById('adminPrefUpcomingHour')) {
      const el = document.getElementById('adminPrefUpcomingHour');
      if ([...el.options].some(o => o.value === dropKey)) el.value = dropKey;
      else el.value = 'utc:0';
    }
    if (document.getElementById('adminPrefUpcomingFormat')) document.getElementById('adminPrefUpcomingFormat').value = format;
    if (document.getElementById('adminPrefUpcomingScope')) document.getElementById('adminPrefUpcomingScope').value = scope;
    if (document.getElementById('adminPrefUpcomingTicker')) document.getElementById('adminPrefUpcomingTicker').checked = ticker;
    if (document.getElementById('adminPrefUpcomingHeaderCountdown')) document.getElementById('adminPrefUpcomingHeaderCountdown').checked = headerCountdown;
    if (document.getElementById('adminPrefUpcomingScanZero')) document.getElementById('adminPrefUpcomingScanZero').checked = scanZero;
    if (document.getElementById('adminPrefUpcomingMonochrome')) document.getElementById('adminPrefUpcomingMonochrome').checked = monochrome;
    if (document.getElementById('adminPrefUpcomingVaultOnly')) document.getElementById('adminPrefUpcomingVaultOnly').checked = vaultOnly;

    window.updateAdminUpcomingPreviewPill(upcoming);
  } catch (err) {
    console.error('Failed to load upcoming config:', err);
  }
};

window.updateAdminUpcomingPreviewPill = function(cfg = {}) {
  const pill = document.getElementById('upcomingCountdownPreviewPill');
  const statusLbl = document.getElementById('upcomingConfigStatusLabel');

  const format = cfg.countdownFormat || document.getElementById('adminPrefUpcomingFormat')?.value || 'units';
  const ticker = cfg.countdownEnabled !== false && (document.getElementById('adminPrefUpcomingTicker')?.checked ?? true);
  const hourVal = cfg.dropHourUtc !== undefined ? `${cfg.dropTimezoneMode || 'utc'}:${cfg.dropHourUtc}` : (document.getElementById('adminPrefUpcomingHour')?.value || 'utc:0');
  const [tz, hr] = String(hourVal).split(':');
  const dropLabel = `${String(hr || 0).padStart(2, '0')}:00 ${tz.toUpperCase()}`;

  if (pill) {
    if (!ticker) {
      pill.textContent = `📅 Static Mode (In 4 days • ${dropLabel})`;
      pill.style.opacity = '0.75';
    } else {
      pill.style.opacity = '1';
      let sampleClock = '04d 16h 05m 38s';
      if (format === 'colons') sampleClock = '04:16:05:38';
      else if (format === 'short') sampleClock = '04d 16h 05m';
      pill.textContent = `⏱️ Preview: ${sampleClock} (${dropLabel})`;
    }
  }

  if (statusLbl) {
    const enabled = cfg.enabled !== false && (document.getElementById('adminPrefUpcomingEnabled')?.checked ?? true);
    const mono = cfg.monochromeCovers || (document.getElementById('adminPrefUpcomingMonochrome')?.checked ?? false);
    statusLbl.textContent = `✓ ${enabled ? 'Carousel Active' : 'Carousel Disabled'} • ${ticker ? `Live (${format.toUpperCase()})` : 'Static Days'} • Drop: ${dropLabel} • ${mono ? 'Monochrome Teasers ON' : 'Color Teasers'}`;
  }
};

window.saveUpcomingConfigAdmin = async function() {
  const enabled = document.getElementById('adminPrefUpcomingEnabled')?.checked ?? true;
  const limit = parseInt(document.getElementById('adminPrefUpcomingLimit')?.value || '12', 10);
  const autoRefreshHours = parseFloat(document.getElementById('adminPrefUpcomingRefresh')?.value || '1');
  const speedVal = parseInt(document.getElementById('adminPrefUpcomingSpeed')?.value || '5', 10);
  const autoAdvance = speedVal > 0;
  const autoAdvanceSpeed = speedVal > 0 ? speedVal : 5;

  const hourVal = document.getElementById('adminPrefUpcomingHour')?.value || 'utc:0';
  const [dropTimezoneMode, hrStr] = hourVal.split(':');
  const dropHourUtc = parseInt(hrStr, 10) || 0;

  const countdownFormat = document.getElementById('adminPrefUpcomingFormat')?.value || 'units';
  const cardCountdownScope = document.getElementById('adminPrefUpcomingScope')?.value || 'all';
  const countdownEnabled = document.getElementById('adminPrefUpcomingTicker')?.checked ?? true;
  const showHeaderCountdown = document.getElementById('adminPrefUpcomingHeaderCountdown')?.checked ?? true;
  const autoScanOnZero = document.getElementById('adminPrefUpcomingScanZero')?.checked ?? true;
  const monochromeCovers = document.getElementById('adminPrefUpcomingMonochrome')?.checked ?? false;
  const showOnlyVaultPerformers = document.getElementById('adminPrefUpcomingVaultOnly')?.checked ?? false;

  const payload = {
    enabled,
    limit,
    autoRefreshHours,
    autoAdvance,
    autoAdvanceSpeed,
    showOnlyVaultPerformers,
    countdownEnabled,
    showHeaderCountdown,
    cardCountdownScope,
    countdownFormat,
    dropHourUtc,
    dropTimezoneMode,
    autoScanOnZero,
    monochromeCovers
  };

  // 1. Sync to server config.json
  try {
    await fetch('/api/config/upcoming', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (e) {
    console.error('Failed to POST /api/config/upcoming:', e);
  }

  // 2. Sync to localStorage for immediate gallery responsiveness
  localStorage.setItem('itc_upcoming_enabled', enabled);
  localStorage.setItem('itc_upcoming_limit', limit);
  localStorage.setItem('itc_upcoming_speed', speedVal);
  localStorage.setItem('itc_upcoming_drop_hour', hourVal);
  localStorage.setItem('itc_upcoming_ticker', countdownEnabled);
  localStorage.setItem('itc_upcoming_scan_zero', autoScanOnZero);
  localStorage.setItem('itc_upcoming_monochrome', monochromeCovers);
  localStorage.setItem('itc_upcoming_vault_only', showOnlyVaultPerformers);
  localStorage.setItem('itc_upcoming_format', countdownFormat);
  localStorage.setItem('itc_upcoming_scope', cardCountdownScope);

  window.updateAdminUpcomingPreviewPill(payload);
  showToast('Upcoming releases carousel configuration saved to config.json! ✓');
};

window.resetAdminUpcomingDefaults = async function() {
  const defaults = {
    enabled: true,
    limit: 12,
    autoRefreshHours: 1,
    autoAdvance: true,
    autoAdvanceSpeed: 5,
    showOnlyVaultPerformers: false,
    countdownEnabled: true,
    showHeaderCountdown: true,
    cardCountdownScope: 'all',
    countdownFormat: 'units',
    dropHourUtc: 0,
    dropTimezoneMode: 'utc',
    autoScanOnZero: true,
    monochromeCovers: false
  };

  try {
    await fetch('/api/config/upcoming', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(defaults)
    });
    localStorage.setItem('itc_upcoming_monochrome', 'false');
    await window.loadUpcomingConfigAdmin();
    showToast('↺ Upcoming releases settings reset to defaults! ✓');
  } catch (err) {
    showToast('Failed to reset upcoming settings: ' + err.message);
  }
};

window.handleAdminRefreshUpcoming = async function() {
  showToast('Scraping latest upcoming releases from official API...');
  try {
    const res = await fetch('/api/upcoming/refresh', { method: 'POST' }).then(r => r.json());
    if (res.success) {
      const count = Array.isArray(res.releases) ? res.releases.length : 0;
      showToast(`Upcoming schedule synced: ${count} scheduled drops found! ✓`);
      window.loadUpcomingConfigAdmin();
    } else {
      showToast('Upcoming refresh error: ' + (res.error || 'Unknown error'));
    }
  } catch (err) {
    showToast('Failed to refresh upcoming schedule: ' + err.message);
  }
};

// ============================================================================
// 6C. PER-PAGE CARD DENSITY OVERRIDES CONTROLLER
// ============================================================================
const DENSITY_PAGES = [
  { key: 'home', label: 'Home Page', icon: '🏠' },
  { key: 'sets', label: 'All Releases (Sets)', icon: '📦' },
  { key: 'photos', label: 'Photos Only', icon: '📸' },
  { key: 'videos', label: '4K Videos Only', icon: '🎬' },
  { key: 'models', label: 'Models Directory', icon: '👑' },
  { key: 'model_detail', label: 'Model Profile / Portfolio', icon: '👤' },
  { key: 'favorites', label: 'Favorites', icon: '★' },
  { key: 'featured', label: 'Featured', icon: '✨' },
  { key: 'lesbian', label: 'Lesbian Collection', icon: '👭' },
  { key: 'age', label: 'Age Collection', icon: '🎂' },
  { key: 'nationalities', label: 'Nationalities', icon: '🌍' },
  { key: 'destinations', label: 'Destinations', icon: '🌴' },
  { key: 'map', label: 'World Map Releases', icon: '🗺️' }
];

window.getAdminDensityPagesConfig = function() {
  try {
    const raw = localStorage.getItem('vault_grid_density_pages');
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    return {};
  }
};

window.renderAdminPerPageDensity = function() {
  const container = document.getElementById('adminPerPageDensityList');
  if (!container) return;

  const pagesConfig = window.getAdminDensityPagesConfig();
  const defaultDensity = document.getElementById('adminPrefGridDensity')?.value || localStorage.getItem('vault_grid_density') || 'comfortable';
  const densityLabels = {
    comfortable: 'Comfortable',
    compact: 'Compact',
    dense: 'Ultra Dense'
  };
  const defaultLabel = densityLabels[defaultDensity] || defaultDensity;

  const validDensities = ['comfortable', 'compact', 'dense'];
  const overrideKeys = Object.keys(pagesConfig).filter(k => validDensities.includes(pagesConfig[k]));

  const badgeEl = document.getElementById('adminPerPageOverrideCountBadge');
  if (badgeEl) {
    badgeEl.textContent = `${overrideKeys.length} Custom ${overrideKeys.length === 1 ? 'Override' : 'Overrides'}`;
    badgeEl.style.display = overrideKeys.length > 0 ? 'inline-flex' : 'none';
  }

  container.innerHTML = DENSITY_PAGES.map(p => {
    const currentVal = pagesConfig[p.key] || 'default';
    const isCustom = validDensities.includes(currentVal);

    return `
      <div class="admin-per-page-density-item" style="display:flex; align-items:center; justify-content:space-between; padding:10px 14px; background:${isCustom ? 'rgba(99, 102, 241, 0.08)' : 'rgba(255, 255, 255, 0.02)'}; border:1px solid ${isCustom ? 'rgba(129, 140, 248, 0.35)' : 'var(--admin-border)'}; border-radius:8px; gap:10px;">
        <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
          <span style="font-size:1.15rem; line-height:1; flex-shrink:0;">${p.icon}</span>
          <div style="min-width:0; overflow:hidden;">
            <div style="font-weight:600; font-size:13px; color:var(--admin-text-main); white-space:nowrap; text-overflow:ellipsis; overflow:hidden;">
              ${escapeHtml(p.label)}
            </div>
            ${isCustom ? `<span class="admin-badge badge-info" style="font-size:9.5px; padding:1px 5px; margin-top:2px;">Override Active</span>` : ''}
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
          <select class="admin-select" onchange="window.setAdminPageDensity('${escJsArg(p.key)}', this.value)" style="padding:4px 8px; font-size:12px; height:32px; background:var(--admin-bg-surface); border-radius:6px; min-width:145px;">
            <option value="default" ${currentVal === 'default' ? 'selected' : ''}>🌐 Default (${escapeHtml(defaultLabel)})</option>
            <option value="comfortable" ${currentVal === 'comfortable' ? 'selected' : ''}>⊞ Comfortable (3-4)</option>
            <option value="compact" ${currentVal === 'compact' ? 'selected' : ''}>⊟ Compact (4-5)</option>
            <option value="dense" ${currentVal === 'dense' ? 'selected' : ''}>▦ Dense (6-8)</option>
          </select>
          ${isCustom ? `
            <button type="button" class="admin-btn-action admin-btn-sm" onclick="window.resetAdminPageDensity('${escJsArg(p.key)}')" title="Reset this page to site default" style="padding:4px 8px; height:32px; min-width:28px; color:var(--admin-text-muted); font-size:14px; line-height:1;">
              &times;
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
};

window.setAdminPageDensity = function(pageKey, val) {
  if (val === 'default') {
    window.resetAdminPageDensity(pageKey);
    return;
  }
  const pagesConfig = window.getAdminDensityPagesConfig();
  pagesConfig[pageKey] = val;
  localStorage.setItem('vault_grid_density_pages', JSON.stringify(pagesConfig));
  window.renderAdminPerPageDensity();
  const pageObj = DENSITY_PAGES.find(p => p.key === pageKey);
  const pageName = pageObj ? pageObj.label : pageKey;
  showToast(`${pageName} density override set to ${val} ✓`);
};

window.resetAdminPageDensity = function(pageKey) {
  const pagesConfig = window.getAdminDensityPagesConfig();
  if (pagesConfig[pageKey]) {
    delete pagesConfig[pageKey];
    if (Object.keys(pagesConfig).length === 0) {
      localStorage.removeItem('vault_grid_density_pages');
    } else {
      localStorage.setItem('vault_grid_density_pages', JSON.stringify(pagesConfig));
    }
  }
  window.renderAdminPerPageDensity();
  const pageObj = DENSITY_PAGES.find(p => p.key === pageKey);
  const pageName = pageObj ? pageObj.label : pageKey;
  showToast(`${pageName} reset to Site Default ✓`);
};

window.resetAllAdminPageDensities = function() {
  localStorage.removeItem('vault_grid_density_pages');
  window.renderAdminPerPageDensity();
  showToast('All per-page density overrides reset to Site Default ✓');
};

window.revokeAgeVerificationAdmin = function() {
  localStorage.removeItem('itc_age_verified');
  localStorage.removeItem('itc_age_verified_until');
  sessionStorage.removeItem('itc_age_verified_session');
  showToast('Age verification revoked! The age gate modal will now display on the public gallery. ✓');
};

window.adminEnterLicense = async function() {
  const key = prompt('Enter Standalone Product Activation Key or Master Passphrase:');
  if (!key || !key.trim()) return;
  try {
    const res = await fetch('/api/license/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: key.trim() })
    });
    const data = await res.json();
    if (data.success && data.license) {
      localStorage.setItem('itc_vault_license_key', data.license.key || key.trim());
      const disp = document.getElementById('adminLicenseKeyDisplay');
      if (disp) disp.textContent = data.license.key || key.trim();
      const badge = document.getElementById('adminLicenseBadge');
      if (badge) {
        badge.textContent = data.license.badge || data.license.tier || 'ACTIVATED';
        badge.className = 'admin-badge badge-active';
      }
      showToast(`License activated! Tier: ${data.license.tierName || data.license.tier} ✓`);
    } else {
      showToast('Activation failed: ' + (data.reason || 'Invalid key'));
    }
  } catch (err) {
    showToast('Failed to activate: ' + err.message);
  }
};

window.adminDeactivateLicense = async function() {
  const ok = await window.adminConfirm({
    title: 'Deactivate License Key?',
    message: 'Deactivate and clear the current license key for this vault?',
    confirmLabel: 'Deactivate',
    danger: true
  });
  if (!ok) return;
  try {
    await fetch('/api/license/deactivate', { method: 'POST' });
    localStorage.removeItem('itc_vault_license_key');
    const disp = document.getElementById('adminLicenseKeyDisplay');
    if (disp) disp.textContent = 'None (Unregistered)';
    const badge = document.getElementById('adminLicenseBadge');
    if (badge) {
      badge.textContent = 'UNREGISTERED';
      badge.className = 'admin-badge badge-warning';
    }
    showToast('License deactivated! ✓');
  } catch (err) {
    showToast('Failed to deactivate: ' + err.message);
  }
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

  tbody.innerHTML = displayItems.map(item => {
    const safeCover = sanitizeHtmlUrl(
      item.cover_image || (`/api/itc/cover/${encodeURIComponent(item.set_number || 1)}`),
      '/assets/demo/cover.webp'
    );
    const setNumArg = Number.isFinite(Number(item.set_number)) ? Number(item.set_number) : `'${escJsArg(item.set_number || '')}'`;
    return `
    <tr>
      <td>
        <img src="${safeCover}" alt="${escapeHtml(item.title)}" class="admin-thumb" onerror="this.onerror=null; this.src='/assets/demo/cover.webp';">
      </td>
      <td><strong style="color:var(--admin-accent-gold);">#${escapeHtml(item.set_number || '?')}</strong></td>
      <td><strong>${escapeHtml(item.title)}</strong></td>
      <td>${escapeHtml(item.model_name || '—')}</td>
      <td>${escapeHtml(formatDate(item.release_date))}</td>
      <td><span class="admin-badge ${item.gap_type === 'missing_video' ? 'badge-warning' : 'badge-photo'}">${escapeHtml(item.gap_label || item.gap_type)}</span></td>
      <td>
        <div class="admin-row-actions">
          <button class="admin-btn-action admin-btn-sm" onclick="window.scrapeGapSet(${setNumArg}, this)">Scrape Info</button>
        </div>
      </td>
    </tr>
  `;
  }).join('');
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
  const scrubberMode = localStorage.getItem('vault_scrubber_mode') || 'both';
  const scrubberSteps = localStorage.getItem('vault_scrubber_steps') || '10';

  const staggerAnim = localStorage.getItem('vault_stagger_anim') !== 'false';
  const zeroCrop = localStorage.getItem('vault_zero_crop_banners') !== 'false';
  const heroStyle = localStorage.getItem('vault_hero_banner_style') || 'showcase';
  const vipStyle = localStorage.getItem('vault_vip_backdrop_style') || 'mosaic';

  let silhouetteConfig = {};
  try {
    silhouetteConfig = JSON.parse(localStorage.getItem('itc_silhouette_settings') || '{}');
  } catch (_) {}

  const upcomingEnabled = localStorage.getItem('itc_upcoming_enabled') !== 'false';
  const upcomingLimit = localStorage.getItem('itc_upcoming_limit') || '12';
  const upcomingSpeed = localStorage.getItem('itc_upcoming_speed') || '5';
  const upcomingHour = localStorage.getItem('itc_upcoming_drop_hour') || 'utc:0';
  const upcomingTicker = localStorage.getItem('itc_upcoming_ticker') !== 'false';
  const upcomingScanZero = localStorage.getItem('itc_upcoming_scan_zero') !== 'false';

  const ageGateEnabled = localStorage.getItem('age_gate_enabled') !== 'false';
  const ageGateTtl = localStorage.getItem('age_gate_duration') || '30';
  const licenseKey = localStorage.getItem('itc_vault_license_key');

  if (document.getElementById('adminPrefTheme')) document.getElementById('adminPrefTheme').value = theme;
  if (document.getElementById('adminPrefDateFormat')) document.getElementById('adminPrefDateFormat').value = dateFormat;
  if (document.getElementById('adminPrefGridDensity')) document.getElementById('adminPrefGridDensity').value = density;
  if (document.getElementById('adminPrefClipLabel')) document.getElementById('adminPrefClipLabel').value = clipLabel;
  if (document.getElementById('adminPrefScrubberMode')) document.getElementById('adminPrefScrubberMode').value = scrubberMode;
  if (document.getElementById('adminPrefScrubberSteps')) document.getElementById('adminPrefScrubberSteps').value = scrubberSteps;

  if (document.getElementById('adminPrefStaggerAnim')) document.getElementById('adminPrefStaggerAnim').checked = staggerAnim;
  if (document.getElementById('adminPrefZeroCrop')) document.getElementById('adminPrefZeroCrop').checked = zeroCrop;
  if (document.getElementById('adminPrefHeroStyle')) document.getElementById('adminPrefHeroStyle').value = heroStyle;
  if (document.getElementById('adminPrefVipStyle')) document.getElementById('adminPrefVipStyle').value = vipStyle;
  const dynPortraitsEnabled = localStorage.getItem('vault_dynamic_portraits_enabled') !== 'false';
  const dynPortraitsScope = localStorage.getItem('vault_dynamic_portraits_scope') || 'both';
  const dynPortraitsCadence = localStorage.getItem('vault_dynamic_portraits_cadence') || '1400';
  const dynPortraitsSource = localStorage.getItem('vault_dynamic_portraits_source') || 'all';
  if (document.getElementById('adminPrefDynPortraitsEnabled')) document.getElementById('adminPrefDynPortraitsEnabled').checked = dynPortraitsEnabled;
  if (document.getElementById('adminPrefDynPortraitsScope')) document.getElementById('adminPrefDynPortraitsScope').value = dynPortraitsScope;
  if (document.getElementById('adminPrefDynPortraitsCadence')) document.getElementById('adminPrefDynPortraitsCadence').value = dynPortraitsCadence;
  if (document.getElementById('adminPrefDynPortraitsSource')) document.getElementById('adminPrefDynPortraitsSource').value = dynPortraitsSource;
  if (typeof window.syncAdminDynamicPortraitsPinsUI === 'function') window.syncAdminDynamicPortraitsPinsUI();

  if (document.getElementById('adminPrefSilEnabled')) document.getElementById('adminPrefSilEnabled').checked = silhouetteConfig.enabled !== false;
  if (document.getElementById('adminPrefSilSpline')) document.getElementById('adminPrefSilSpline').checked = silhouetteConfig.showSpline !== false;
  if (document.getElementById('adminPrefSilBust')) document.getElementById('adminPrefSilBust').checked = silhouetteConfig.showBustVisualizer !== false;
  if (document.getElementById('adminPrefSilChemistry')) document.getElementById('adminPrefSilChemistry').checked = silhouetteConfig.showChemistry !== false;
  if (document.getElementById('adminPrefSilUnit')) document.getElementById('adminPrefSilUnit').value = silhouetteConfig.unit || 'metric';
  if (document.getElementById('adminPrefSilColor')) document.getElementById('adminPrefSilColor').value = silhouetteConfig.colorTheme || 'cyan';

  if (document.getElementById('adminPrefUpcomingEnabled')) document.getElementById('adminPrefUpcomingEnabled').checked = upcomingEnabled;
  if (document.getElementById('adminPrefUpcomingLimit')) document.getElementById('adminPrefUpcomingLimit').value = upcomingLimit;
  if (document.getElementById('adminPrefUpcomingSpeed')) document.getElementById('adminPrefUpcomingSpeed').value = upcomingSpeed;
  if (document.getElementById('adminPrefUpcomingHour')) document.getElementById('adminPrefUpcomingHour').value = upcomingHour;
  if (document.getElementById('adminPrefUpcomingTicker')) document.getElementById('adminPrefUpcomingTicker').checked = upcomingTicker;
  if (document.getElementById('adminPrefUpcomingScanZero')) document.getElementById('adminPrefUpcomingScanZero').checked = upcomingScanZero;

  if (document.getElementById('adminPrefAgeGateEnabled')) document.getElementById('adminPrefAgeGateEnabled').checked = ageGateEnabled;
  if (document.getElementById('adminPrefAgeGateTtl')) document.getElementById('adminPrefAgeGateTtl').value = ageGateTtl;

  fetch('/api/license/status')
    .then(r => r.json())
    .then(lic => {
      const disp = document.getElementById('adminLicenseKeyDisplay');
      const badge = document.getElementById('adminLicenseBadge');
      if (lic && lic.activated) {
        if (disp) disp.textContent = lic.key || licenseKey || 'Active License';
        if (badge) {
          badge.textContent = lic.badge || lic.tier || 'ACTIVATED';
          badge.className = 'admin-badge badge-active';
        }
      } else {
        if (disp) disp.textContent = licenseKey || 'None (Unregistered)';
        if (badge) {
          badge.textContent = 'UNREGISTERED';
          badge.className = 'admin-badge badge-warning';
        }
      }
    })
    .catch(() => {
      if (licenseKey) {
        const disp = document.getElementById('adminLicenseKeyDisplay');
        if (disp) disp.textContent = licenseKey;
      }
    });

  // Restore AI settings
  const ollamaHost = localStorage.getItem('admin_ollama_host');
  const ollamaModel = localStorage.getItem('admin_ollama_model');
  const wdGen = localStorage.getItem('admin_wd14_general');
  const wdChar = localStorage.getItem('admin_wd14_char');
  const faceTol = localStorage.getItem('admin_face_tolerance');
  const faceProv = localStorage.getItem('admin_face_provider');
  const faceTag = localStorage.getItem('admin_face_autotag');

  if (ollamaHost && document.getElementById('adminOllamaHost')) document.getElementById('adminOllamaHost').value = ollamaHost;
  if (ollamaModel && document.getElementById('adminOllamaModel')) document.getElementById('adminOllamaModel').value = ollamaModel;
  if (wdGen && document.getElementById('adminWdGeneral')) {
    document.getElementById('adminWdGeneral').value = wdGen;
    const v = document.getElementById('adminWdGeneralVal');
    if (v) v.textContent = wdGen;
  }
  if (wdChar && document.getElementById('adminWdChar')) {
    document.getElementById('adminWdChar').value = wdChar;
    const v = document.getElementById('adminWdCharVal');
    if (v) v.textContent = wdChar;
  }
  if (faceTol && document.getElementById('adminFaceTolerance')) {
    document.getElementById('adminFaceTolerance').value = faceTol;
    const v = document.getElementById('adminFaceToleranceVal');
    if (v) v.textContent = faceTol;
  }
  if (faceProv && document.getElementById('adminFaceProvider')) document.getElementById('adminFaceProvider').value = faceProv;
  if (faceTag !== null && document.getElementById('adminFaceAutoTag')) document.getElementById('adminFaceAutoTag').checked = faceTag !== 'false';

  // Load upcoming releases config directly from server config.json
  if (typeof window.loadUpcomingConfigAdmin === 'function') {
    window.loadUpcomingConfigAdmin();
  }

  // Wire Grid Density default selector change to update per-page options
  const gridDensitySelect = document.getElementById('adminPrefGridDensity');
  if (gridDensitySelect) {
    gridDensitySelect.addEventListener('change', () => {
      if (typeof window.renderAdminPerPageDensity === 'function') {
        window.renderAdminPerPageDensity();
      }
    });
  }

  // Render initial per-page density overrides
  if (typeof window.renderAdminPerPageDensity === 'function') {
    window.renderAdminPerPageDensity();
  }

  // Check URL tab parameter or hash e.g. /admin?tab=storage or #tab=prefs
  const urlParams = new URLSearchParams(window.location.search);
  const hashTab = (window.location.hash || '').replace('#tab=', '').replace('#', '');
  const rawTab = urlParams.get('tab') || hashTab || 'dashboard';

  const validTabs = ['dashboard', 'sets', 'models', 'storage', 'cache', 'scrapers', 'ai', 'prefs', 'vaultHealth', 'api', 'docs'];
  const initialTab = validTabs.includes(rawTab) ? rawTab : 'dashboard';

  window.switchAdminTab(initialTab);

  if (window.AdminPasscode && typeof window.AdminPasscode.initAdminPortal === 'function') {
    window.AdminPasscode.initAdminPortal().then(() => {
      if (window.AdminPasscode.getPasscode()) {
        window.refreshDashboard();
      }
    }).catch(() => {});
  }
});


// Dynamic Profile Pictures Pin Management (All 9 Vaults)
window.syncAdminDynamicPortraitsPinsUI = function() {
  const summary = document.getElementById('adminDynPortraitsPinSummary');
  if (!summary) return;
  const port = window.location.port || window.location.host || 'default';
  const pinKey = `vault_pinned_portraits_${String(port).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  let count = 0;
  try {
    const map = JSON.parse(localStorage.getItem(pinKey) || '{}');
    count = map && typeof map === 'object' ? Object.keys(map).length : 0;
  } catch (_) {}
  summary.textContent = `📌 ${count} pinned performer ${count === 1 ? 'portrait' : 'portraits'} on this vault`;
};

window.clearAllDynamicPortraitPins = function() {
  const port = window.location.port || window.location.host || 'default';
  const pinKey = `vault_pinned_portraits_${String(port).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  try { localStorage.setItem(pinKey, '{}'); } catch (_) {}
  window.syncAdminDynamicPortraitsPinsUI();
  if (typeof showToast === 'function') showToast('All pinned performer portraits cleared for this vault! ✓');
};
