/**
 * StudioSites Universal Catalog & Performer Interactive Discovery Engine (All 9 Vaults)
 * - Deterministic biometric & demographic parsers (cup/bust, height, weight, ethnicity, age)
 * - Per-vault Saved Views manager (no window.prompt / window.alert)
 * - 2-Performer Comparison Dock & Split Modal with Co-Star Overlap
 * - Zero-scroll-loss Quick Peek Release Drawer (preserves Photo Sets runtime invariant)
 * - Unified Multi-Facet Filter Modal fallback for all sister vaults
 */
(function () {
  'use strict';
  if (window.DiscoveryStudio) return;

  const CUP_RANK = {
    AA: 0, A: 1, B: 2, C: 3, D: 4, DD: 5, E: 5, DDD: 6, F: 6, DDDD: 7, G: 7, H: 8, I: 9, J: 10
  };

  const FALLBACK_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 260'%3E%3Crect width='400' height='260' fill='%23121822'/%3E%3Ctext x='200' y='136' fill='%2364748b' font-family='sans-serif' font-size='14' text-anchor='middle'%3EStudio Archive%3C/text%3E%3C/svg%3E";

  const prefillReleases = new Map();
  let compareQueue = [];
  let lastSurpriseReleaseId = null;
  let lastSurpriseModelSlug = null;

  function esc(val) {
    if (typeof escapeHtml === 'function') return escapeHtml(val);
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(raw, fallback = '') {
    if (typeof sanitizeHtmlUrl === 'function') return sanitizeHtmlUrl(raw, fallback);
    const s = String(raw ?? '').trim();
    if (!s) return fallback;
    if (/^(javascript|data|vbscript):/i.test(s) && !s.startsWith('data:image/')) return fallback;
    return s;
  }

  function safeHashRoute(raw) {
    const s = String(raw ?? '').trim();
    if (!s) return '';
    if (s === '#/') return s;
    if (!/^#\/[a-z0-9\-_\/%?=&#.+]+$/i.test(s)) return '';
    if (/^#\/(?:admin|api|media|cache|stream)(?:[/?#]|$)/i.test(s)) return '';
    return s;
  }

  function notify(msg) {
    if (typeof showToast === 'function') {
      showToast(msg);
    }
  }

  function vaultStorageKey(suffix) {
    const port = (window.location && window.location.port) || '3000';
    return `vault_${suffix}_${port}_v1`;
  }

  function fmtDur(seconds) {
    if (typeof formatDuration === 'function') return formatDuration(seconds);
    const n = Number(seconds || 0);
    if (!Number.isFinite(n) || n <= 0) return '';
    const total = Math.round(n);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${m}:${String(s).padStart(2, '0')}`;
  }

  function fmtDate(val) {
    if (!val) return '';
    if (typeof formatDate === 'function') return formatDate(val);
    return String(val).slice(0, 10);
  }

  function computeAge(birthdate, deathdate = '') {
    const b = String(birthdate || '').trim();
    const bm = b.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!bm) return null;
    const by = Number.parseInt(bm[1], 10);
    const bmo = Number.parseInt(bm[2], 10);
    const bd = Number.parseInt(bm[3], 10);
    if (!Number.isFinite(by) || by < 1940 || by > 2020) return null;

    let refY;
    let refM;
    let refD;
    const dm = String(deathdate || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (dm) {
      refY = Number.parseInt(dm[1], 10);
      refM = Number.parseInt(dm[2], 10);
      refD = Number.parseInt(dm[3], 10);
    } else {
      const now = new Date();
      refY = now.getUTCFullYear();
      refM = now.getUTCMonth() + 1;
      refD = now.getUTCDate();
    }
    let age = refY - by;
    if (refM < bmo || (refM === bmo && refD < bd)) age -= 1;
    return age >= 18 && age <= 99 ? age : null;
  }

  function parseMeasurement(raw) {
    const text = String(raw || '').trim().toUpperCase();
    if (!text) return null;
    const usMatch = text.match(/(\d{2})\s*(AA|DDDD|DDD|DD|[A-J])(?:\s*[-/x\s]\s*(\d{2})(?:\s*[-/x\s]\s*(\d{2}))?)?/);
    if (usMatch) {
      const cupRaw = usMatch[2];
      return {
        band: Number.parseInt(usMatch[1], 10),
        cupRaw,
        cupRank: Object.prototype.hasOwnProperty.call(CUP_RANK, cupRaw) ? CUP_RANK[cupRaw] : null,
        waist: usMatch[3] ? Number.parseInt(usMatch[3], 10) : null,
        hip: usMatch[4] ? Number.parseInt(usMatch[4], 10) : null
      };
    }
    const cupOnly = text.match(/\b(AA|DDDD|DDD|DD|[A-J])\s*(?:CUP)?\b/);
    if (cupOnly && Object.prototype.hasOwnProperty.call(CUP_RANK, cupOnly[1])) {
      return { band: null, cupRaw: cupOnly[1], cupRank: CUP_RANK[cupOnly[1]], waist: null, hip: null };
    }
    return null;
  }

  function matchesBustBracket(rawMeasurements, bracket) {
    if (!bracket || bracket === 'all') return true;
    const parsed = parseMeasurement(rawMeasurements);
    if (!parsed || parsed.cupRank === null) return false;
    if (bracket === 'small') return parsed.cupRank <= 2; // AA-B
    if (bracket === 'medium') return parsed.cupRank === 3; // C
    if (bracket === 'large') return parsed.cupRank === 4; // D
    if (bracket === 'busty') return parsed.cupRank >= 5; // DD+
    return true;
  }

  function matchesHeightBracket(heightVal, bracket) {
    if (!bracket || bracket === 'all') return true;
    const cm = Number(heightVal);
    if (!Number.isFinite(cm) || cm <= 0) return false;
    if (bracket === 'petite') return cm <= 160;
    if (bracket === 'average') return cm >= 161 && cm <= 172;
    if (bracket === 'tall') return cm >= 173;
    return true;
  }

  function matchesAgeBracket(birthdate, deathdate, bracket) {
    if (!bracket || bracket === 'all') return true;
    const age = computeAge(birthdate, deathdate);
    if (age === null) return false;
    if (bracket === '18-21') return age >= 18 && age <= 21;
    if (bracket === '22-25') return age >= 22 && age <= 25;
    if (bracket === '26-29') return age >= 26 && age <= 29;
    if (bracket === '30+') return age >= 30;
    return true;
  }

  function matchesModelAttributes(model, filters = {}) {
    if (!model) return false;
    if (filters.bust && filters.bust !== 'all' && !matchesBustBracket(model.measurements, filters.bust)) return false;
    if (filters.height && filters.height !== 'all' && !matchesHeightBracket(model.height, filters.height)) return false;
    if (filters.ethnicity && filters.ethnicity !== 'all') {
      const eth = String(model.ethnicity || '').trim().toLowerCase();
      if (!eth || eth !== String(filters.ethnicity).trim().toLowerCase()) return false;
    }
    if (filters.ageBracket && filters.ageBracket !== 'all' && !matchesAgeBracket(model.birthdate, model.deathdate, filters.ageBracket)) return false;
    if (filters.mediaType === 'prolific' && (Number(model.set_count) || 0) < 3) return false;
    return true;
  }

  function getDistinctEthnicities(models) {
    const counts = new Map();
    for (const m of (models || [])) {
      const val = String(m?.ethnicity || '').trim();
      if (!val || /^unknown|n\/a|-$/i.test(val)) continue;
      counts.set(val, (counts.get(val) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 12)
      .map(([name, count]) => ({ name, count }));
  }

  function formatModelSpecsLine(model) {
    if (!model) return '';
    const parts = [];
    if (model.measurements) parts.push(String(model.measurements).trim());
    if (Number(model.height) > 0) parts.push(`${Math.round(Number(model.height))} cm`);
    if (Number(model.weight) > 0) parts.push(`${Math.round(Number(model.weight))} kg`);
    if (model.ethnicity) parts.push(String(model.ethnicity).trim());
    return parts.join(' · ');
  }

  function loadCompareQueue() {
    try {
      const raw = localStorage.getItem(vaultStorageKey('compare_queue'));
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        compareQueue = parsed.filter(x => x && x.slug && x.name).slice(0, 2);
      }
    } catch (_) {
      compareQueue = [];
    }
  }

  function saveCompareQueue() {
    try {
      localStorage.setItem(vaultStorageKey('compare_queue'), JSON.stringify(compareQueue.slice(0, 2)));
    } catch (_) {}
  }

  function syncCompareButtonsInDom() {
    const selectedSlugs = new Set(compareQueue.map(x => x.slug));
    document.querySelectorAll('[data-ds-compare-slug]').forEach((btn) => {
      const slug = btn.getAttribute('data-ds-compare-slug');
      const active = selectedSlugs.has(slug);
      btn.classList.toggle('is-compared', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.textContent = active ? '✓ Compared' : '+ Compare';
    });
  }

  function renderCompareDock() {
    let dock = document.getElementById('dsCompareDock');
    if (compareQueue.length === 0) {
      if (dock) dock.remove();
      syncCompareButtonsInDom();
      return;
    }
    if (!dock) {
      dock = document.createElement('div');
      dock.id = 'dsCompareDock';
      dock.className = 'ds-compare-dock';
      dock.setAttribute('role', 'region');
      dock.setAttribute('aria-label', 'Performer comparison queue');
      document.body.appendChild(dock);
    }

    const slotsHtml = compareQueue.map((item) => {
      const thumb = safeUrl(item.avatar_url, FALLBACK_SVG);
      return `
        <div class="ds-dock-chip">
          <img src="${esc(thumb)}" alt="" class="ds-dock-avatar" referrerpolicy="no-referrer" onerror="this.style.display='none'">
          <span class="ds-dock-name">${esc(item.name)}</span>
          <button type="button" class="ds-dock-rm" data-ds-remove-compare="${esc(item.slug)}" aria-label="Remove ${esc(item.name)} from compare">&times;</button>
        </div>
      `;
    }).join('');

    const canCompare = compareQueue.length === 2;
    dock.innerHTML = `
      <div class="ds-dock-slots">
        ${slotsHtml}
        ${compareQueue.length === 1 ? '<span class="ds-dock-hint">Pick 1 more to compare</span>' : ''}
      </div>
      <div class="ds-dock-actions">
        <button type="button" class="ds-btn ds-btn--primary" id="dsOpenCompareBtn" ${canCompare ? '' : 'disabled'}>Compare (${compareQueue.length}/2)</button>
        <button type="button" class="ds-btn ds-btn--ghost" id="dsClearCompareBtn">Clear</button>
      </div>
    `;

    dock.querySelectorAll('[data-ds-remove-compare]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slug = btn.getAttribute('data-ds-remove-compare');
        compareQueue = compareQueue.filter(x => x.slug !== slug);
        saveCompareQueue();
        renderCompareDock();
      });
    });

    const openBtn = dock.querySelector('#dsOpenCompareBtn');
    if (openBtn) openBtn.addEventListener('click', openCompareModal);
    const clearBtn = dock.querySelector('#dsClearCompareBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        compareQueue = [];
        saveCompareQueue();
        renderCompareDock();
      });
    }

    syncCompareButtonsInDom();
  }

  function registerPrefillModels(models) {
    if (!Array.isArray(models)) return;
    window._dsModelBySlug = window._dsModelBySlug || new Map();
    for (const m of models) {
      if (m && m.slug) window._dsModelBySlug.set(m.slug, m);
    }
  }

  function registerPrefillRelease(setObj) {
    if (!setObj) return;
    const key = String(setObj.slug || setObj.id || setObj.set_number || '');
    if (key) prefillReleases.set(key, setObj);
  }

  function toggleComparePerformer(slug, event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const existingIdx = compareQueue.findIndex(x => x.slug === slug);
    if (existingIdx !== -1) {
      compareQueue.splice(existingIdx, 1);
      saveCompareQueue();
      renderCompareDock();
      return;
    }

    const fromCache = window._dsModelBySlug && window._dsModelBySlug.get(slug);
    const entry = fromCache
      ? {
          slug: fromCache.slug,
          id: fromCache.id,
          name: fromCache.name,
          avatar_url: fromCache.avatar_url || '',
          country: fromCache.country || '',
          measurements: fromCache.measurements || '',
          height: fromCache.height || null,
          weight: fromCache.weight || null,
          ethnicity: fromCache.ethnicity || '',
          birthdate: fromCache.birthdate || '',
          deathdate: fromCache.deathdate || '',
          set_count: fromCache.set_count || 0,
          total_photos: fromCache.total_photos || 0,
          total_video_duration: fromCache.total_video_duration || 0,
          itc_rating: fromCache.itc_rating || null
        }
      : { slug, name: slug, avatar_url: '' };

    if (compareQueue.length >= 2) {
      compareQueue[1] = entry;
      notify(`Updated 2nd comparison slot to ${entry.name}`);
    } else {
      compareQueue.push(entry);
    }
    saveCompareQueue();
    renderCompareDock();
  }

  function closeActiveModal(id) {
    const existing = document.getElementById(id);
    if (existing) existing.remove();
  }

  function createModalShell(id, title, bodyHtml) {
    closeActiveModal(id);
    const overlay = document.createElement('div');
    overlay.id = id;
    overlay.className = 'ds-modal-backdrop';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', title);

    overlay.innerHTML = `
      <div class="ds-modal-panel">
        <div class="ds-modal-header">
          <h3 class="ds-modal-title">${esc(title)}</h3>
          <button type="button" class="ds-modal-close" aria-label="Close modal" title="Close (Esc)">&times;</button>
        </div>
        <div class="ds-modal-body">${bodyHtml}</div>
      </div>
    `;

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('.ds-modal-close')) {
        closeActiveModal(id);
      }
    });

    document.body.appendChild(overlay);
    const closeBtn = overlay.querySelector('.ds-modal-close');
    if (closeBtn) closeBtn.focus();
    return overlay;
  }

  async function openCompareModal() {
    if (compareQueue.length < 2) return;
    const [aSummary, bSummary] = compareQueue;
    const shell = createModalShell(
      'dsCompareModal',
      `${aSummary.name} vs ${bSummary.name}`,
      '<div class="ds-loading">Loading detailed performer profiles & co-star overlap...</div>'
    );
    const body = shell.querySelector('.ds-modal-body');

    let fullA = aSummary;
    let fullB = bSummary;
    try {
      if (typeof API !== 'undefined' && typeof API.getModelBySlug === 'function') {
        const [resA, resB] = await Promise.all([
          API.getModelBySlug(aSummary.slug).catch(() => aSummary),
          API.getModelBySlug(bSummary.slug).catch(() => bSummary)
        ]);
        if (resA) fullA = resA;
        if (resB) fullB = resB;
      }
    } catch (_) {}

    const setsA = Array.isArray(fullA.sets) ? fullA.sets : [];
    const setsB = Array.isArray(fullB.sets) ? fullB.sets : [];
    const keysA = new Set(setsA.map(s => String(s.slug || s.set_number || s.id)));
    const sharedSets = setsB.filter(s => keysA.has(String(s.slug || s.set_number || s.id)));

    const renderHeadCol = (p) => {
      const href = window.getModelUrl ? window.getModelUrl(p) : `#/models/${encodeURIComponent(p.slug)}`;
      const img = safeUrl(p.avatar_url, FALLBACK_SVG);
      const age = computeAge(p.birthdate, p.deathdate);
      return `
        <div class="ds-cmp-head-card">
          <img src="${esc(img)}" alt="${esc(p.name)}" class="ds-cmp-avatar" referrerpolicy="no-referrer" onerror="this.src='${FALLBACK_SVG}'">
          <div class="ds-cmp-identity">
            <a href="${esc(safeHashRoute(href) || '#/models')}" class="ds-cmp-name" data-ds-close-modal="dsCompareModal">${esc(p.name)}</a>
            <div class="ds-cmp-sub">${esc([p.country || 'International', age ? `${age} yrs` : ''].filter(Boolean).join(' · '))}</div>
          </div>
        </div>
      `;
    };

    const spanYears = (sets) => {
      const yrs = sets.map(s => String(s.release_date || '').slice(0, 4)).filter(Boolean).sort();
      if (!yrs.length) return '—';
      return yrs[0] === yrs[yrs.length - 1] ? yrs[0] : `${yrs[0]}–${yrs[yrs.length - 1]}`;
    };

    const rows = [
      ['Origin', fullA.country || '—', fullB.country || '—'],
      ['Age', computeAge(fullA.birthdate, fullA.deathdate) ? `${computeAge(fullA.birthdate, fullA.deathdate)} yrs` : '—', computeAge(fullB.birthdate, fullB.deathdate) ? `${computeAge(fullB.birthdate, fullB.deathdate)} yrs` : '—'],
      ['Measurements', fullA.measurements || '—', fullB.measurements || '—'],
      ['Height', fullA.height ? `${Math.round(Number(fullA.height))} cm` : '—', fullB.height ? `${Math.round(Number(fullB.height))} cm` : '—'],
      ['Weight', fullA.weight ? `${Math.round(Number(fullA.weight))} kg` : '—', fullB.weight ? `${Math.round(Number(fullB.weight))} kg` : '—'],
      ['Ethnicity', fullA.ethnicity || '—', fullB.ethnicity || '—'],
      ['Releases', String(setsA.length || fullA.set_count || 0), String(setsB.length || fullB.set_count || 0)],
      ['4K Video', fmtDur(fullA.total_video_duration) || '—', fmtDur(fullB.total_video_duration) || '—'],
      ['Studio Rating', fullA.itc_rating ? `★ ${Number(fullA.itc_rating).toFixed(2)}` : '—', fullB.itc_rating ? `★ ${Number(fullB.itc_rating).toFixed(2)}` : '—'],
      ['Career Span', spanYears(setsA), spanYears(setsB)]
    ];

    body.innerHTML = `
      <div class="ds-cmp-grid-head">
        ${renderHeadCol(fullA)}
        ${renderHeadCol(fullB)}
      </div>
      <table class="ds-cmp-table">
        <thead>
          <tr>
            <th>Attribute</th>
            <th>${esc(fullA.name)}</th>
            <th>${esc(fullB.name)}</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(([label, valA, valB]) => `
            <tr>
              <td class="ds-cmp-attr">${esc(label)}</td>
              <td class="ds-tabular">${esc(valA)}</td>
              <td class="ds-tabular">${esc(valB)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div class="ds-cmp-shared">
        <div class="ds-section-label">Shared Co-Star Releases (${sharedSets.length})</div>
        ${sharedSets.length > 0 ? `
          <div class="ds-shared-list">
            ${sharedSets.slice(0, 6).map(s => {
              const sHref = window.getSetUrl ? window.getSetUrl(s) : `#/sets/${encodeURIComponent(s.slug || s.id)}`;
              return `<a href="${esc(safeHashRoute(sHref) || '#/sets')}" class="ds-shared-link" data-ds-close-modal="dsCompareModal">${esc(s.title)} · ${esc(fmtDate(s.release_date))}</a>`;
            }).join('')}
          </div>
        ` : `<p class="ds-muted-copy">No joint releases recorded between ${esc(fullA.name)} and ${esc(fullB.name)} in this vault.</p>`}
      </div>
    `;

    body.querySelectorAll('[data-ds-close-modal]').forEach((el) => {
      el.addEventListener('click', () => closeActiveModal('dsCompareModal'));
    });
  }

  async function openQuickPeek(slugOrKey, viewModeHint = '', event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const key = String(slugOrKey || '').trim();
    if (!key) return;
    const prefill = prefillReleases.get(key) || {};
    const initialTitle = prefill.title || `Release ${key}`;

    const shell = createModalShell('dsQuickPeekModal', initialTitle, '<div class="ds-loading">Loading release preview...</div>');
    const body = shell.querySelector('.ds-modal-body');

    let detail = prefill;
    try {
      if (typeof API !== 'undefined' && typeof API.getSet === 'function') {
        const fetched = await API.getSet(key).catch(() => null);
        if (fetched && typeof fetched === 'object') {
          detail = { ...prefill, ...fetched };
        }
      }
    } catch (_) {}

    const activeRouteMode = viewModeHint || (typeof getActiveRouteMediaType === 'function' ? getActiveRouteMediaType() : '');
    const isPhotoView = activeRouteMode === 'photo';
    const cover = safeUrl(detail.cover_image, FALLBACK_SVG);
    const performers = Array.isArray(detail.models) && detail.models.length > 0
      ? detail.models
      : (detail.model_name ? [{ name: detail.model_name, slug: detail.model_slug }] : []);
    const tags = Array.isArray(detail.tags) ? detail.tags : [];
    const stills = Array.isArray(detail.media)
      ? detail.media.filter(m => m && m.type === 'photo' && (m.thumb_path || m.relative_path)).slice(0, 4)
      : [];

    const setHref = window.getSetUrl ? window.getSetUrl(detail) : `#/sets/${encodeURIComponent(detail.slug || key)}`;
    const runtimeStr = detail.video_duration ? fmtDur(detail.video_duration) : '';
    const photoCountVal = Number(detail.photo_count) || 0;
    const mediaMetric = isPhotoView
      ? (photoCountVal > 0 ? `${photoCountVal} photos` : 'Photo Set')
      : (runtimeStr || (photoCountVal > 0 ? `${photoCountVal} photos` : ''));

    const metaParts = [
      detail.set_number ? `#${detail.set_number}` : '',
      detail.release_date ? fmtDate(detail.release_date) : '',
      detail.shoot_location ? detail.shoot_location : '',
      mediaMetric,
      detail.rating ? `★ ${Number(detail.rating).toFixed(1)}` : ''
    ].filter(Boolean);

    const titleEl = shell.querySelector('.ds-modal-title');
    if (titleEl && detail.title) titleEl.textContent = detail.title;

    body.innerHTML = `
      <div class="ds-peek-layout">
        <div class="ds-peek-media">
          <img src="${esc(cover)}" alt="${esc(detail.title || 'Release cover')}" class="ds-peek-cover" referrerpolicy="no-referrer" onerror="this.src='${FALLBACK_SVG}'">
          ${stills.length > 0 ? `
            <div class="ds-peek-stills">
              ${stills.map(st => `<img src="${esc(safeUrl(st.thumb_path || st.relative_path, FALLBACK_SVG))}" alt="" class="ds-peek-still" referrerpolicy="no-referrer" onerror="this.style.display='none'">`).join('')}
            </div>
          ` : ''}
        </div>
        <div class="ds-peek-info">
          <div class="ds-peek-meta ds-tabular">${metaParts.map(p => `<span>${esc(p)}</span>`).join('<span aria-hidden="true"> · </span>')}</div>
          ${performers.length > 0 ? `
            <div class="ds-peek-row">
              <span class="ds-peek-label">Performers</span>
              <span class="ds-peek-links">
                ${performers.map(p => {
                  const pHref = window.getModelUrl ? window.getModelUrl(p) : `#/models/${encodeURIComponent(p.slug || p.id || '')}`;
                  return `<a href="${esc(safeHashRoute(pHref) || '#/models')}" class="ds-inline-link" data-ds-close-modal="dsQuickPeekModal">${esc(p.name)}</a>`;
                }).join('<span aria-hidden="true"> · </span>')}
              </span>
            </div>
          ` : ''}
          ${tags.length > 0 ? `
            <div class="ds-peek-row">
              <span class="ds-peek-label">Tags</span>
              <span class="ds-peek-links">
                ${tags.slice(0, 12).map(t => {
                  const tagVal = t.slug || t.name || t;
                  return `<a href="#/sets?tag=${encodeURIComponent(tagVal)}" class="ds-inline-link" data-ds-close-modal="dsQuickPeekModal">#${esc(t.name || t)}</a>`;
                }).join('<span aria-hidden="true"> · </span>')}
              </span>
            </div>
          ` : ''}
          <p class="ds-peek-desc">${esc(detail.description || 'Studio archive release with synchronized metadata.')}</p>
          <div class="ds-peek-actions">
            <a href="${esc(safeHashRoute(setHref) || '#/sets')}" class="ds-btn ds-btn--primary" data-ds-close-modal="dsQuickPeekModal">Open Full Release &rarr;</a>
            <button type="button" class="ds-btn ds-btn--ghost" data-ds-close-modal="dsQuickPeekModal">Close</button>
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll('[data-ds-close-modal]').forEach((el) => {
      el.addEventListener('click', () => closeActiveModal('dsQuickPeekModal'));
    });
  }

  function getSavedViews() {
    try {
      const raw = localStorage.getItem(vaultStorageKey('saved_views'));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter(v => v && v.name && safeHashRoute(v.hash)).slice(0, 16)
        : [];
    } catch (_) {
      return [];
    }
  }

  function saveViewEntry(name, hash, scope) {
    const cleanName = String(name || '').trim().slice(0, 48);
    const cleanHash = safeHashRoute(hash);
    if (!cleanName || !cleanHash) return false;
    const current = getSavedViews().filter(v => v.name.toLowerCase() !== cleanName.toLowerCase());
    const next = [{ name: cleanName, hash: cleanHash, scope: scope || 'catalog', ts: Date.now() }, ...current].slice(0, 16);
    try {
      localStorage.setItem(vaultStorageKey('saved_views'), JSON.stringify(next));
    } catch (_) {}
    return true;
  }

  function deleteSavedView(name) {
    const target = String(name || '').trim().toLowerCase();
    const next = getSavedViews().filter(v => v.name.toLowerCase() !== target);
    try {
      localStorage.setItem(vaultStorageKey('saved_views'), JSON.stringify(next));
    } catch (_) {}
  }

  function openSavedViewsModal({ scope = 'catalog', getTargetHash } = {}) {
    const renderViewsBody = () => {
      const views = getSavedViews();
      const filtered = views.filter(v => !scope || v.scope === scope);
      const others = views.filter(v => scope && v.scope !== scope);
      const combined = [...filtered, ...others];

      return `
        <form id="dsSaveViewForm" class="ds-save-view-form">
          <input type="text" id="dsSaveViewName" class="ds-text-input" maxlength="48" placeholder="Name this filter view (e.g. Czech 4K 2025)" required>
          <button type="submit" class="ds-btn ds-btn--primary">Save Current View</button>
        </form>
        <div class="ds-section-label" style="margin-top:16px;">Saved Filter Views (${combined.length})</div>
        ${combined.length === 0 ? `
          <p class="ds-muted-copy">No saved views yet. Filter any catalog or performer attribute combination and save it here for 1-click access.</p>
        ` : `
          <div class="ds-views-list">
            ${combined.map(v => `
              <div class="ds-view-row">
                <a href="${esc(v.hash)}" class="ds-view-link" data-ds-apply-view="${esc(v.hash)}">
                  <span class="ds-view-name">${esc(v.name)}</span>
                  <span class="ds-view-meta">${esc(v.scope === 'models' ? 'Performers' : 'Catalog')} · ${esc(v.hash)}</span>
                </a>
                <button type="button" class="ds-view-del" data-ds-del-view="${esc(v.name)}" aria-label="Delete ${esc(v.name)}">&times;</button>
              </div>
            `).join('')}
          </div>
        `}
      `;
    };

    const shell = createModalShell('dsSavedViewsModal', 'Saved Discovery Views', renderViewsBody());
    const bindHandlers = () => {
      const body = shell.querySelector('.ds-modal-body');
      const form = body.querySelector('#dsSaveViewForm');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const input = body.querySelector('#dsSaveViewName');
          const rawName = input ? input.value : '';
          const hash = (typeof getTargetHash === 'function' ? getTargetHash() : '') || (window.location.hash || '#/');
          if (saveViewEntry(rawName, hash, scope)) {
            notify(`Saved view "${rawName.trim()}"`);
            body.innerHTML = renderViewsBody();
            bindHandlers();
          }
        });
      }
      body.querySelectorAll('[data-ds-del-view]').forEach((btn) => {
        btn.addEventListener('click', () => {
          deleteSavedView(btn.getAttribute('data-ds-del-view'));
          body.innerHTML = renderViewsBody();
          bindHandlers();
        });
      });
      body.querySelectorAll('[data-ds-apply-view]').forEach((link) => {
        link.addEventListener('click', () => closeActiveModal('dsSavedViewsModal'));
      });
    };
    bindHandlers();
  }

  function triggerSurpriseRelease(list, viewModeHint = '') {
    const pool = Array.isArray(list) && list.length > 0 ? list : (window.currentSetsList || []);
    if (!pool.length) {
      notify('No loaded releases match current filters.');
      return;
    }
    const candidates = pool.length > 1 ? pool.filter(r => String(r.slug || r.id) !== String(lastSurpriseReleaseId)) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    lastSurpriseReleaseId = pick.slug || pick.id;
    registerPrefillRelease(pick);
    openQuickPeek(pick.slug || pick.id, viewModeHint);
  }

  function triggerSurprisePerformer(list) {
    const pool = Array.isArray(list) && list.length > 0 ? list : (window._dsCurrentModels || []);
    if (!pool.length) {
      notify('No performers match active filters.');
      return;
    }
    const candidates = pool.length > 1 ? pool.filter(m => m.slug !== lastSurpriseModelSlug) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    lastSurpriseModelSlug = pick.slug;
    const age = computeAge(pick.birthdate, pick.deathdate);
    const specs = formatModelSpecsLine(pick);
    const img = safeUrl(pick.avatar_url, FALLBACK_SVG);
    const href = window.getModelUrl ? window.getModelUrl(pick) : `#/models/${encodeURIComponent(pick.slug)}`;
    const safeHref = safeHashRoute(href) || '#/models';

    const shell = createModalShell('dsSurpriseModelModal', `Spotlight: ${pick.name}`, `
      <div class="ds-peek-layout">
        <div class="ds-peek-media">
          <img src="${esc(img)}" alt="${esc(pick.name)}" class="ds-peek-cover" referrerpolicy="no-referrer" onerror="this.src='${FALLBACK_SVG}'">
        </div>
        <div class="ds-peek-info">
          <div class="ds-peek-meta ds-tabular">${[pick.country || 'International', age ? `${age} yrs` : '', `${pick.set_count || 0} releases`].filter(Boolean).map(v => `<span>${esc(v)}</span>`).join('<span aria-hidden="true"> · </span>')}</div>
          ${specs ? `<div class="ds-peek-row"><span class="ds-peek-label">Profile Specs</span><span class="ds-tabular">${esc(specs)}</span></div>` : ''}
          <p class="ds-peek-desc">${esc(pick.bio || 'Resident studio performer featured in ultra-HD sets.')}</p>
          <div class="ds-peek-actions">
            <a href="${esc(safeHref)}" class="ds-btn ds-btn--primary" id="dsOpenSurprisePerf">Open Performer Archive &rarr;</a>
            <button type="button" class="ds-btn ds-btn--ghost" id="dsNextSurprisePerf">Roll Another</button>
          </div>
        </div>
      </div>
    `);
    const openBtn = shell.querySelector('#dsOpenSurprisePerf');
    if (openBtn) openBtn.addEventListener('click', () => closeActiveModal('dsSurpriseModelModal'));
    const nextBtn = shell.querySelector('#dsNextSurprisePerf');
    if (nextBtn) nextBtn.addEventListener('click', () => triggerSurprisePerformer(pool));
  }

  function openCatalogFacetDrawer(options = {}) {
    if (typeof window.openFilterDrawer === 'function') {
      window.openFilterDrawer();
      return;
    }

    const currentType = options.typeFilter || '';
    const currentYear = options.yearFilter || 'all';
    const currentCountry = options.countryFilter || 'all';
    const currentSort = options.sortBy || 'newest';
    const currentTag = options.tagFilter || '';
    const years = Array.isArray(options.years) ? options.years.slice(0, 26) : [];
    const countries = Array.isArray(options.countries) ? options.countries.slice(0, 40) : [];
    const tags = Array.isArray(options.tags) ? options.tags.slice(0, 24) : [];

    const shell = createModalShell('dsCatalogFacetModal', 'Catalog Discovery Filters', `
      <form id="dsFacetForm" class="ds-facet-form">
        <div class="ds-facet-grid">
          <label class="ds-field">
            <span>Media Format</span>
            <select id="dsFacetType" class="ds-select">
              <option value="" ${!currentType ? 'selected' : ''}>All Formats</option>
              <option value="video" ${currentType === 'video' ? 'selected' : ''}>4K Videos Only</option>
              <option value="photo" ${currentType === 'photo' ? 'selected' : ''}>Photo Sets Only</option>
            </select>
          </label>
          <label class="ds-field">
            <span>Release Year</span>
            <select id="dsFacetYear" class="ds-select">
              <option value="all">All Years</option>
              ${years.map(y => `<option value="${esc(y)}" ${String(currentYear) === String(y) ? 'selected' : ''}>${esc(y)}</option>`).join('')}
            </select>
          </label>
          <label class="ds-field">
            <span>Origin Country</span>
            <select id="dsFacetCountry" class="ds-select">
              <option value="all">All Countries</option>
              ${countries.map(c => `<option value="${esc(c)}" ${currentCountry === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </label>
          <label class="ds-field">
            <span>Tag</span>
            <select id="dsFacetTag" class="ds-select">
              <option value="">All Tags</option>
              ${tags.map(t => `<option value="${esc(t.slug || t.name)}" ${currentTag === (t.slug || t.name) ? 'selected' : ''}>#${esc(t.name)}</option>`).join('')}
            </select>
          </label>
          <label class="ds-field">
            <span>Sort Order</span>
            <select id="dsFacetSort" class="ds-select">
              <option value="newest" ${currentSort === 'newest' ? 'selected' : ''}>Newest First</option>
              <option value="oldest" ${currentSort === 'oldest' ? 'selected' : ''}>Oldest First</option>
              <option value="rating" ${currentSort === 'rating' ? 'selected' : ''}>Highest Studio Rating</option>
              <option value="views" ${currentSort === 'views' ? 'selected' : ''}>Most Viewed</option>
              <option value="title" ${currentSort === 'title' ? 'selected' : ''}>Title A → Z</option>
            </select>
          </label>
        </div>
        <div class="ds-peek-actions" style="margin-top:16px;">
          <button type="submit" class="ds-btn ds-btn--primary">Apply Filters</button>
          <button type="button" class="ds-btn ds-btn--ghost" id="dsFacetResetBtn">Reset All</button>
        </div>
      </form>
    `);

    const form = shell.querySelector('#dsFacetForm');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const type = shell.querySelector('#dsFacetType').value || null;
        const year = shell.querySelector('#dsFacetYear').value || 'all';
        const country = shell.querySelector('#dsFacetCountry').value || 'all';
        const tag = shell.querySelector('#dsFacetTag').value || null;
        const sort = shell.querySelector('#dsFacetSort').value || 'newest';
        closeActiveModal('dsCatalogFacetModal');
        if (typeof window.getSetFilterUrl === 'function') {
          window.location.hash = window.getSetFilterUrl({ type, year, country, tag, sort });
        } else {
          const p = new URLSearchParams();
          if (type) p.set('type', type);
          if (year !== 'all') p.set('year', year);
          if (country !== 'all') p.set('country', country);
          if (tag) p.set('tag', tag);
          if (sort !== 'newest') p.set('sort', sort);
          const qs = p.toString();
          window.location.hash = `#/sets${qs ? `?${qs}` : ''}`;
        }
      });
    }
    const resetBtn = shell.querySelector('#dsFacetResetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        closeActiveModal('dsCatalogFacetModal');
        if (typeof window.resetSetFilters === 'function') window.resetSetFilters();
        else window.location.hash = '#/sets';
      });
    }
  }

  function initGlobalListeners() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        ['dsQuickPeekModal', 'dsCompareModal', 'dsSavedViewsModal', 'dsCatalogFacetModal', 'dsSurpriseModelModal'].forEach(closeActiveModal);
      }
    });
    loadCompareQueue();
    if (document.readyState !== 'loading') renderCompareDock();
    else document.addEventListener('DOMContentLoaded', renderCompareDock);
  }

  initGlobalListeners();

  window.DiscoveryStudio = {
    parseMeasurement,
    computeAge,
    matchesBustBracket,
    matchesHeightBracket,
    matchesAgeBracket,
    matchesModelAttributes,
    getDistinctEthnicities,
    formatModelSpecsLine,
    registerPrefillModels,
    registerPrefillRelease,
    toggleComparePerformer,
    getCompareQueue: () => compareQueue.slice(),
    clearCompareQueue: () => {
      compareQueue = [];
      saveCompareQueue();
      renderCompareDock();
    },
    renderCompareDock,
    openCompareModal,
    openQuickPeek,
    closeQuickPeek: () => closeActiveModal('dsQuickPeekModal'),
    getSavedViews,
    saveViewEntry,
    deleteSavedView,
    openSavedViewsModal,
    triggerSurpriseRelease,
    triggerSurprisePerformer,
    openCatalogFacetDrawer
  };
})();
