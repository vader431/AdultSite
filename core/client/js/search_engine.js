/**
 * Studio Archive — Search Autocomplete, Recent Searches, Spotlight Modal & Advanced Search Engine
 * Extracted from core/client/js/app.js for modular maintainability.
 */

/* ==========================================================================
   Shared Search Autocomplete Suggestions Engine
   (Performers, Releases, Tags, Locations, Years + Inline SVG Empty States)
   ========================================================================== */
const _searchSuggestionCache = new Map();
const _SEARCH_CACHE_TTL_MS = 60 * 1000;
const _facetCache = { ts: 0, tags: [], countries: [], locations: [], years: [] };
const _FACET_CACHE_TTL_MS = 5 * 60 * 1000;
const _DEFAULT_AUTOCOMPLETE_TAGS = [
  'solo', 'natural', 'outdoors', 'bedroom', 'lingerie',
  'lesbian', 'stockings', 'bikini', 'nude', 'feet',
  'glamour', '4k', 'hd', 'studio', 'beach', 'pool'
];
let _spotlightReqSeq = 0;
let _spotlightActiveIdx = -1;
const _RECENT_SEARCHES_KEY = 'cptjack_recent_searches_v1';
const _MAX_RECENT_SEARCHES = 8;

function getRecentSearches() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(_RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(entry => {
        if (typeof entry === 'string') return { query: entry.trim(), ts: 0 };
        if (entry && typeof entry.query === 'string') return { query: entry.query.trim(), ts: Number(entry.ts) || 0 };
        return null;
      })
      .filter(e => e && e.query.length > 0)
      .slice(0, _MAX_RECENT_SEARCHES);
  } catch (_) {
    return [];
  }
}

function saveRecentSearch(rawQuery) {
  const q = String(rawQuery || '').trim().slice(0, 120);
  if (!q) return getRecentSearches();
  try {
    if (typeof localStorage === 'undefined') return [];
    const existing = getRecentSearches().filter(e => e.query.toLowerCase() !== q.toLowerCase());
    const next = [{ query: q, ts: Date.now() }, ...existing].slice(0, _MAX_RECENT_SEARCHES);
    localStorage.setItem(_RECENT_SEARCHES_KEY, JSON.stringify(next));
    return next;
  } catch (_) {
    return [];
  }
}

function removeRecentSearch(rawQuery) {
  const target = String(rawQuery || '').trim().toLowerCase();
  if (!target) return getRecentSearches();
  try {
    if (typeof localStorage === 'undefined') return [];
    const next = getRecentSearches().filter(e => e.query.toLowerCase() !== target);
    localStorage.setItem(_RECENT_SEARCHES_KEY, JSON.stringify(next));
    return next;
  } catch (_) {
    return [];
  }
}

function clearRecentSearches() {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(_RECENT_SEARCHES_KEY);
  } catch (_) {}
}

function buildEmptySearchPanelHtml({
  idPrefix = 'emptyAc',
  includeQuickChips = true,
  footerHtml = ''
} = {}) {
  const recents = getRecentSearches();
  let idx = 0;
  let html = '';

  if (recents.length > 0) {
    html += `
      <div class="search-ac-group-title">
        <span>Recent Searches</span>
        <button type="button" class="search-ac-clear-all-btn" data-ac-clear-recent="1" aria-label="Clear all recent searches">Clear all</button>
      </div>
    `;
    html += recents.map(entry => {
      const optIdx = idx++;
      const q = entry.query;
      const href = `#/search?search=${encodeURIComponent(q)}`;
      return `
        <div class="search-ac-recent-row">
          <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="recent" data-ac-value="${escapeHtml(q)}" data-ac-href="${href}" href="${href}" class="search-ac-item search-ac-recent-item">
            <span class="search-ac-facet-icon" aria-hidden="true"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="8" cy="8" r="6"/><path d="M8 4.8V8l2.2 1.4"/></svg></span>
            <span class="search-ac-title">${escapeHtml(q)}</span>
            <span class="search-ac-badge">Recent</span>
          </a>
          <button type="button" class="search-ac-recent-remove" data-ac-remove-recent="${escapeHtml(q)}" aria-label="Remove ${escapeHtml(q)} from recent searches" title="Remove">&times;</button>
        </div>
      `;
    }).join('');
  }

  if (includeQuickChips) {
    const yearItems = (_facetCache.years && _facetCache.years.length > 0)
      ? [..._facetCache.years].sort((a, b) => Number(b.year) - Number(a.year)).slice(0, 3).map(y => String(y.year))
      : ['2026', '2025', '2024'];
    const locItems = (_facetCache.countries && _facetCache.countries.length > 0)
      ? _facetCache.countries.slice(0, 3).map(c => ({ type: 'country', value: String(c.country || c.name || '').trim() })).filter(x => x.value)
      : (_facetCache.locations && _facetCache.locations.length > 0)
        ? _facetCache.locations.slice(0, 3).map(l => ({ type: 'location', value: String(l.city || l.name || '').trim() })).filter(x => x.value)
        : [];
    const tagItems = (_facetCache.tags && _facetCache.tags.length > 0)
      ? _facetCache.tags.slice(0, 4).map(t => String(t.name || '').trim().toLowerCase()).filter(Boolean)
      : _DEFAULT_AUTOCOMPLETE_TAGS.slice(0, 4);

    const chips = [];
    for (const yr of yearItems) {
      const optIdx = idx++;
      const href = `#/search?year=${encodeURIComponent(yr)}`;
      chips.push(`<a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="year" data-ac-value="${escapeHtml(yr)}" data-ac-href="${href}" href="${href}" class="search-ac-item search-ac-quick-chip search-ac-quick-year">${escapeHtml(yr)}</a>`);
    }
    for (const loc of locItems) {
      const optIdx = idx++;
      const href = loc.type === 'country'
        ? `#/search?country=${encodeURIComponent(loc.value)}`
        : `#/search?search=${encodeURIComponent(loc.value)}`;
      chips.push(`<a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="${loc.type}" data-ac-value="${escapeHtml(loc.value)}" data-ac-href="${href}" href="${href}" class="search-ac-item search-ac-quick-chip search-ac-quick-loc">${escapeHtml(loc.value)}</a>`);
    }
    for (const tg of tagItems) {
      const optIdx = idx++;
      const href = `#/search?tags=${encodeURIComponent(tg)}`;
      chips.push(`<a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="tag" data-ac-value="${escapeHtml(tg)}" data-ac-href="${href}" href="${href}" class="search-ac-item search-ac-quick-chip search-ac-quick-tag">#${escapeHtml(tg)}</a>`);
    }
    if (chips.length > 0) {
      html += `<div class="search-ac-group-title" style="${html ? 'margin-top:6px;' : ''}"><span>Quick Discover</span><span>Years &bull; Locations &bull; Tags</span></div>`;
      html += `<div class="search-ac-quick-chips">${chips.join('')}</div>`;
    }
  }

  return html + footerHtml;
}

window.getRecentSearches = getRecentSearches;
window.saveRecentSearch = saveRecentSearch;
window.removeRecentSearch = removeRecentSearch;
window.clearRecentSearches = clearRecentSearches;
window.buildEmptySearchPanelHtml = buildEmptySearchPanelHtml;

function wireEmptySearchPanelHandlers(containerEl, { onRefresh, onPick, onHover, preventDefaultOnPick = false } = {}) {
  if (!containerEl) return;
  containerEl.querySelectorAll('.search-ac-item[data-ac-idx]').forEach((item) => {
    if (typeof onHover === 'function') {
      item.addEventListener('mouseenter', () => {
        const i = parseInt(item.getAttribute('data-ac-idx'), 10);
        if (!isNaN(i)) onHover(i);
      });
    }
    item.addEventListener('click', (ev) => {
      if (preventDefaultOnPick) ev.preventDefault();
      if (typeof onPick === 'function') onPick(item, ev);
    });
  });
  const clearBtn = containerEl.querySelector('[data-ac-clear-recent]');
  if (clearBtn) {
    clearBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      clearRecentSearches();
      if (typeof onRefresh === 'function') onRefresh();
    });
  }
  containerEl.querySelectorAll('[data-ac-remove-recent]').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      removeRecentSearch(btn.getAttribute('data-ac-remove-recent'));
      if (typeof onRefresh === 'function') onRefresh();
    });
  });
}
window.wireEmptySearchPanelHandlers = wireEmptySearchPanelHandlers;

function getSearchEmptyStateSvg(variant = 'search') {
  if (variant === 'error') {
    return `<svg class="search-empty-svg search-empty-svg-error" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="26" stroke="currentColor" stroke-width="2.5" stroke-opacity="0.35"/>
      <path d="M32 18v18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      <circle cx="32" cy="44" r="2.2" fill="currentColor"/>
    </svg>`;
  }
  if (variant === 'idle') {
    return `<svg class="search-empty-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="28" cy="28" r="16" stroke="currentColor" stroke-width="2.5" stroke-opacity="0.7"/>
      <path d="M40 40l13 13" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      <circle cx="23" cy="24" r="2" fill="currentColor" fill-opacity="0.8"/>
      <path d="M22 31c1.8 2 4 3 6 3s4.2-1 6-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-opacity="0.5"/>
    </svg>`;
  }
  return `<svg class="search-empty-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <circle cx="28" cy="28" r="16" stroke="currentColor" stroke-width="2.5" stroke-opacity="0.6"/>
    <path d="M40 40l13 13" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    <path d="M22 22l12 12M34 22L22 34" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-opacity="0.85"/>
  </svg>`;
}

function highlightSearchMatch(text, query) {
  const raw = String(text || '');
  const cleanQ = String(query || '').trim().replace(/^#/, '');
  if (!cleanQ) return escapeHtml(raw);

  const escapedRegex = cleanQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let re;
  try {
    re = new RegExp(`(${escapedRegex})`, 'ig');
  } catch (_) {
    return escapeHtml(raw);
  }

  let out = '';
  let lastIdx = 0;
  let match;
  while ((match = re.exec(raw)) !== null) {
    if (match[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    if (match.index > lastIdx) {
      out += escapeHtml(raw.slice(lastIdx, match.index));
    }
    out += `<mark class="search-ac-match">${escapeHtml(match[0])}</mark>`;
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < raw.length) {
    out += escapeHtml(raw.slice(lastIdx));
  }
  return out;
}

async function ensureSearchFacetsLoaded() {
  if (_facetCache.ts > 0 && (Date.now() - _facetCache.ts) < _FACET_CACHE_TTL_MS) {
    return _facetCache;
  }

  const safeFetchJson = async (url) => {
    try {
      if (typeof fetch !== 'function') return [];
      const res = await fetch(url);
      if (!res || !res.ok) return [];
      return await res.json();
    } catch (_) {
      return [];
    }
  };

  const [tagsRaw, countriesRaw, yearsRaw, locationsRaw] = await Promise.all([
    (window.API && typeof API.getTags === 'function')
      ? API.getTags().catch(() => [])
      : safeFetchJson('/api/tags'),
    (window.API && typeof API.getCountries === 'function')
      ? API.getCountries().catch(() => [])
      : safeFetchJson('/api/countries'),
    (window.API && typeof API.getYears === 'function')
      ? API.getYears().catch(() => [])
      : safeFetchJson('/api/years'),
    safeFetchJson('/api/locations')
  ]);

  const tagMap = new Map();
  const addTag = (t) => {
    const name = typeof t === 'string' ? t : (t && (t.name || t.tag));
    if (!name) return;
    const key = String(name).trim().toLowerCase();
    if (!key) return;
    const count = typeof t === 'object' && t ? (t.count || t.sets_count || 0) : 0;
    if (!tagMap.has(key) || count > tagMap.get(key).count) {
      tagMap.set(key, { name: key, count });
    }
  };
  (Array.isArray(tagsRaw) ? tagsRaw : []).forEach(addTag);
  _DEFAULT_AUTOCOMPLETE_TAGS.forEach(addTag);

  _facetCache.tags = Array.from(tagMap.values());
  _facetCache.countries = Array.isArray(countriesRaw) ? countriesRaw : [];
  _facetCache.years = Array.isArray(yearsRaw) ? yearsRaw : [];
  _facetCache.locations = Array.isArray(locationsRaw) ? locationsRaw : [];
  _facetCache.ts = Date.now();
  return _facetCache;
}

function matchSearchFacets(rawQuery, facets, sets = [], { tagLimit = 4, locationLimit = 4, yearLimit = 3 } = {}) {
  const qRaw = String(rawQuery || '').trim().toLowerCase();
  const qNoHash = qRaw.replace(/^#/, '');
  if (!qNoHash) return { tags: [], locations: [], years: [] };

  const tags = (facets.tags || [])
    .filter(t => String((t && t.name) || '').toLowerCase().includes(qNoHash))
    .sort((a, b) => (b.count || 0) - (a.count || 0) || a.name.localeCompare(b.name))
    .slice(0, tagLimit);

  const seenLoc = new Set();
  const locations = [];
  const pushLoc = (loc) => {
    if (!loc || !loc.label) return;
    const key = loc.label.toLowerCase();
    if (seenLoc.has(key)) return;
    seenLoc.add(key);
    locations.push(loc);
  };

  for (const c of (facets.countries || [])) {
    const label = String(c.country || c.name || '').trim();
    if (!label) continue;
    if (label.toLowerCase().includes(qNoHash)) {
      pushLoc({
        kind: 'country',
        value: label,
        label,
        meta: c.count ? `${c.count} performers` : 'Country',
        flag: c.flag || ''
      });
    }
  }

  for (const l of (facets.locations || [])) {
    const name = String(l.name || l.city || '').trim();
    const country = String(l.country || '').trim();
    const aliases = Array.isArray(l.aliases) ? l.aliases : [];
    const matched = name.toLowerCase().includes(qNoHash)
      || country.toLowerCase().includes(qNoHash)
      || aliases.some(a => String(a).toLowerCase().includes(qNoHash));
    if (matched && name) {
      pushLoc({
        kind: 'location',
        value: l.city || name,
        label: name,
        meta: country || (l.catalogCount ? `${l.catalogCount} releases` : 'Location'),
        flag: l.flag || ''
      });
    }
  }

  for (const s of sets) {
    if (s && s.shoot_location && String(s.shoot_location).toLowerCase().includes(qNoHash)) {
      const label = String(s.shoot_location).trim();
      pushLoc({ kind: 'location', value: label, label, meta: 'Shoot location', flag: '' });
    }
  }

  const years = (facets.years || [])
    .filter(y => String(y.year || '').includes(qNoHash))
    .sort((a, b) => Number(b.year) - Number(a.year))
    .slice(0, yearLimit)
    .map(y => ({
      year: String(y.year),
      count: y.count || y.catalog_count || y.sets_count || 0
    }));

  if (years.length === 0 && /^(199\d|20[0-3]\d)$/.test(qNoHash)) {
    years.push({ year: qNoHash, count: 0 });
  }

  return {
    tags,
    locations: locations.slice(0, locationLimit),
    years
  };
}

function extractReleaseYear(item) {
  if (!item) return '';
  const raw = String(item.release_year || item.year || item.release_date || item.date || item.shoot_date || '').trim();
  const m = raw.match(/\b(19\d{2}|20\d{2})\b/);
  return m ? m[1] : '';
}

async function fetchSearchSuggestions(rawQuery, { modelLimit = 5, setLimit = 6, tagLimit = 4, locationLimit = 4, yearLimit = 3 } = {}) {
  const q = String(rawQuery || '').trim();
  if (!q) return { models: [], sets: [], tags: [], locations: [], years: [] };

  const qNoHash = q.replace(/^#/, '').trim();
  const isYearQuery = /^(199\d|20[0-3]\d)$/.test(qNoHash);

  const cacheKey = `${q.toLowerCase()}|${modelLimit}|${setLimit}|${tagLimit}|${locationLimit}|${yearLimit}`;
  const cached = _searchSuggestionCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < _SEARCH_CACHE_TTL_MS) {
    return cached.data;
  }

  const [modelsRes, setsRes, facets] = await Promise.all([
    (window.API && typeof API.getModels === 'function')
      ? API.getModels({ search: q, limit: modelLimit }).catch(() => [])
      : Promise.resolve([]),
    (window.API && typeof API.getSets === 'function')
      ? API.getSets(isYearQuery ? { year: qNoHash, limit: setLimit } : { search: q, limit: setLimit }).catch(() => [])
      : Promise.resolve([]),
    ensureSearchFacetsLoaded()
  ]);

  let models = Array.isArray(modelsRes) ? modelsRes : (modelsRes?.models || []);
  let sets = Array.isArray(setsRes) ? setsRes : (setsRes?.sets || []);

  // Merge/fallback to unified catalog when local DB has no/few matching sets or for 4-digit year queries
  const seenSetKeys = new Set(sets.map(s => String(s?.slug || s?.id || s?.set_number || '').toLowerCase()).filter(Boolean));
  const pushUniqueSets = (incoming) => {
    for (const s of incoming) {
      const key = String(s?.slug || s?.id || s?.set_number || '').toLowerCase();
      if (!key || seenSetKeys.has(key)) continue;
      seenSetKeys.add(key);
      sets.push(s);
    }
  };

  if (window.API && typeof API.getUnifiedSets === 'function' && (sets.length === 0 || (isYearQuery && sets.length < setLimit))) {
    try {
      const unifiedRes = await API.getUnifiedSets(
        isYearQuery ? { year: qNoHash, limit: setLimit } : { search: q, limit: setLimit }
      );
      const unifiedSets = Array.isArray(unifiedRes) ? unifiedRes : (unifiedRes?.sets || []);
      if (sets.length === 0) {
        sets = unifiedSets;
      } else {
        pushUniqueSets(unifiedSets);
      }
    } catch (_) {}
  }

  const matchedFacets = matchSearchFacets(q, facets, sets, { tagLimit, locationLimit, yearLimit });

  const data = {
    models: models.slice(0, modelLimit),
    sets: sets.slice(0, setLimit),
    tags: matchedFacets.tags,
    locations: matchedFacets.locations,
    years: matchedFacets.years
  };

  if (_searchSuggestionCache.size >= 30) {
    const oldestKey = _searchSuggestionCache.keys().next().value;
    if (oldestKey !== undefined) _searchSuggestionCache.delete(oldestKey);
  }
  _searchSuggestionCache.set(cacheKey, { ts: Date.now(), data });
  return data;
}

function buildSearchAutocompleteHtml(query, models, sets, {
  idPrefix = 'acOpt',
  onPickAttr = '',
  footerHtml = '',
  tags = [],
  locations = [],
  years = []
} = {}) {
  let idx = 0;
  let html = '';

  if (models.length > 0) {
    html += `<div class="search-ac-group-title"><span>Performers &amp; Models</span><span>${models.length}</span></div>`;
    html += models.map(m => {
      const optIdx = idx++;
      const slug = encodeURIComponent(m.slug || '');
      const mSlug = String(m.slug || '').trim().toLowerCase();
      const mName = String(m.name || '').trim().toLowerCase();
      const count = m.set_count !== undefined ? m.set_count : (m.sets_count || 0);
      const avatar = sanitizeHtmlUrl(m.avatar_url || m.avatar_image || '/assets/demo/cover.webp', '/assets/demo/cover.webp');
      const matchedSets = (sets || []).filter(s => {
        if (!s) return false;
        const sSlug = String(s.model_slug || '').trim().toLowerCase();
        const sName = String(s.model_name || '').trim().toLowerCase();
        return (mSlug && sSlug === mSlug) || (mName && sName === mName);
      });
      const yearNums = matchedSets
        .map(s => Number(extractReleaseYear(s)))
        .filter(n => Number.isFinite(n) && n >= 1990 && n <= 2039);
      let yearRange = '';
      if (yearNums.length > 0) {
        const minY = Math.min(...yearNums);
        const maxY = Math.max(...yearNums);
        yearRange = minY === maxY ? String(minY) : `${minY}–${maxY}`;
      } else if (m.active_years || m.release_year || m.year) {
        yearRange = String(m.active_years || m.release_year || m.year).trim();
      }
      const shootLocs = [];
      const seenLocs = new Set();
      for (const s of matchedSets) {
        const loc = String(s.shoot_location || s.location || s.city || '').trim();
        if (!loc) continue;
        const key = loc.toLowerCase();
        if (seenLocs.has(key)) continue;
        seenLocs.add(key);
        shootLocs.push(loc);
        if (shootLocs.length >= 2) break;
      }
      const locLabel = shootLocs.length > 0
        ? shootLocs.join(' • ')
        : String(m.shoot_location || m.country || '').trim();
      return `
        <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="link" data-ac-href="#/models/${slug}"${yearRange ? ` data-ac-year="${escapeHtml(yearRange)}"` : ''}${locLabel ? ` data-ac-location="${escapeHtml(locLabel)}"` : ''} href="#/models/${slug}" ${onPickAttr} class="search-ac-item">
          <img src="${avatar}" alt="${escapeHtml(m.name)}" class="search-ac-thumb search-ac-thumb-circle${m.is_missing ? ' is-missing-thumb itc-missing-thumb' : ''}" loading="lazy" onerror="this.onerror=null; this.src='/assets/demo/cover.webp';">
          <div class="search-ac-info">
            <div class="search-ac-title">${highlightSearchMatch(m.name, query)}</div>
            <div class="search-ac-sub">
              <span>${count} ${count === 1 ? 'set' : 'sets'}</span>
              ${m.total_video_duration > 0 ? `<span>• ${formatDuration(m.total_video_duration)}</span>` : ''}
              ${yearRange ? `<span class="search-ac-meta-pill search-ac-meta-year" title="Release years"><svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M5 1.8v2.4M11 1.8v2.4M2 6.5h12"/></svg>${highlightSearchMatch(yearRange, query)}</span>` : ''}
              ${locLabel ? `<span class="search-ac-meta-pill search-ac-meta-loc" title="${shootLocs.length > 0 ? 'Shooting locations' : 'Country'}"><svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 14.2s4.5-3.9 4.5-7.4a4.5 4.5 0 1 0-9 0c0 3.5 4.5 7.4 4.5 7.4z"/><circle cx="8" cy="6.8" r="1.6"/></svg>${highlightSearchMatch(locLabel, query)}</span>` : ''}
            </div>
          </div>
          <span class="search-ac-badge search-ac-badge-performer">Performer</span>
        </a>
      `;
    }).join('');
  }

  if (sets.length > 0) {
    html += `<div class="search-ac-group-title" style="${html ? 'margin-top:6px;' : ''}"><span>Releases &amp; Sets</span><span>${sets.length}</span></div>`;
    html += sets.map(s => {
      const optIdx = idx++;
      const slug = encodeURIComponent(s.slug || '');
      const cover = sanitizeHtmlUrl(s.cover_image || '/assets/demo/cover.webp', '/assets/demo/cover.webp');
      const fallback = `/api/itc/cover/${encodeURIComponent(s.set_number || 1)}`;
      const typeLabel = s.type === 'hybrid'
        ? 'Hybrid'
        : s.type === 'video'
          ? 'Video'
          : 'Photo Set';
      const badgeText = s.is_missing ? 'Catalog' : (s.type === 'hybrid' ? 'Hybrid' : s.type === 'video' ? 'Video' : 'Photo');
      const badgeClass = s.is_missing ? 'search-ac-badge search-ac-badge-catalog' : 'search-ac-badge';
      const releaseYear = extractReleaseYear(s);
      const shootLocation = String(s.shoot_location || s.location || s.city || '').trim();
      return `
        <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="link" data-ac-href="#/sets/${slug}"${releaseYear ? ` data-ac-year="${escapeHtml(releaseYear)}"` : ''}${shootLocation ? ` data-ac-location="${escapeHtml(shootLocation)}"` : ''} href="#/sets/${slug}" ${onPickAttr} class="search-ac-item">
          <img src="${cover}" alt="${escapeHtml(s.title)}" class="search-ac-thumb${s.is_missing ? ' is-missing-thumb itc-missing-thumb' : ''}" loading="lazy" onerror="this.onerror=null; this.src='${fallback}';">
          <div class="search-ac-info">
            <div class="search-ac-title">
              ${s.set_number ? `<strong class="search-ac-num">#${highlightSearchMatch(String(s.set_number), query)}</strong> ` : ''}${highlightSearchMatch(s.title, query)}
            </div>
            <div class="search-ac-sub">
              <span>${typeLabel}</span>
              ${s.type === 'photo'
                ? (s.photo_count > 0 ? `<span>• ${s.photo_count} ${s.photo_count === 1 ? 'photo' : 'photos'}</span>` : '')
                : (s.type === 'hybrid'
                    ? `${s.photo_count > 0 ? `<span>• ${s.photo_count} photos</span>` : ''}${s.video_duration > 0 ? `<span>• ${formatDuration(s.video_duration)}</span>` : ''}`
                    : (s.video_duration > 0 ? `<span>• ${formatDuration(s.video_duration)}</span>` : ''))}
              ${releaseYear ? `<span class="search-ac-meta-pill search-ac-meta-year" title="Release year${s.release_date ? ` (${escapeHtml(formatDate(s.release_date))})` : ''}"><svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2"/><path d="M5 1.8v2.4M11 1.8v2.4M2 6.5h12"/></svg>${highlightSearchMatch(releaseYear, query)}</span>` : (s.release_date ? `<span>• ${escapeHtml(formatDate(s.release_date))}</span>` : '')}
              ${shootLocation ? `<span class="search-ac-meta-pill search-ac-meta-loc" title="Shooting location"><svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 14.2s4.5-3.9 4.5-7.4a4.5 4.5 0 1 0-9 0c0 3.5 4.5 7.4 4.5 7.4z"/><circle cx="8" cy="6.8" r="1.6"/></svg>${highlightSearchMatch(shootLocation, query)}</span>` : ''}
            </div>
          </div>
          <span class="${badgeClass}">${badgeText}</span>
        </a>
      `;
    }).join('');
  }

  if (tags.length > 0) {
    html += `<div class="search-ac-group-title" style="${html ? 'margin-top:6px;' : ''}"><span>Tags</span><span>${tags.length}</span></div>`;
    html += `<div class="search-ac-chip-grid">` + tags.map(t => {
      const optIdx = idx++;
      const tagVal = String(t.name || '').toLowerCase();
      const href = `#/search?tags=${encodeURIComponent(tagVal)}`;
      return `
        <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="tag" data-ac-value="${escapeHtml(tagVal)}" data-ac-href="${href}" href="${href}" ${onPickAttr} class="search-ac-item search-ac-facet-item">
          <span class="search-ac-facet-icon" aria-hidden="true">#</span>
          <span class="search-ac-title">${highlightSearchMatch(tagVal, query)}</span>
          ${t.count > 0 ? `<span class="search-ac-count">${Number(t.count)}</span>` : ''}
          <span class="search-ac-badge search-ac-badge-tag">Tag</span>
        </a>
      `;
    }).join('') + `</div>`;
  }

  if (locations.length > 0) {
    html += `<div class="search-ac-group-title" style="${html ? 'margin-top:6px;' : ''}"><span>Locations</span><span>${locations.length}</span></div>`;
    html += locations.map(loc => {
      const optIdx = idx++;
      const isCountry = loc.kind === 'country';
      const href = isCountry
        ? `#/search?country=${encodeURIComponent(loc.value)}`
        : `#/search?search=${encodeURIComponent(loc.value)}`;
      const flagPrefix = loc.flag ? `${escapeHtml(loc.flag)} ` : '';
      return `
        <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="${isCountry ? 'country' : 'location'}" data-ac-value="${escapeHtml(loc.value)}" data-ac-href="${href}" href="${href}" ${onPickAttr} class="search-ac-item search-ac-facet-item">
          <span class="search-ac-facet-icon" aria-hidden="true"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 18s6-5.1 6-9.5a6 6 0 1 0-12 0C4 12.9 10 18 10 18z"/><circle cx="10" cy="8.5" r="2.2"/></svg></span>
          <div class="search-ac-info">
            <div class="search-ac-title">${flagPrefix}${highlightSearchMatch(loc.label, query)}</div>
            <div class="search-ac-sub"><span>${escapeHtml(loc.meta || (isCountry ? 'Country' : 'Location'))}</span></div>
          </div>
          <span class="search-ac-badge search-ac-badge-location">${isCountry ? 'Country' : 'Location'}</span>
        </a>
      `;
    }).join('');
  }

  if (years.length > 0) {
    html += `<div class="search-ac-group-title" style="${html ? 'margin-top:6px;' : ''}"><span>Years</span><span>${years.length}</span></div>`;
    html += `<div class="search-ac-chip-grid">` + years.map(y => {
      const optIdx = idx++;
      const yr = String(y.year || '');
      const href = `#/search?year=${encodeURIComponent(yr)}`;
      return `
        <a id="${idPrefix}-${optIdx}" role="option" aria-selected="false" data-ac-idx="${optIdx}" data-ac-type="year" data-ac-value="${escapeHtml(yr)}" data-ac-href="${href}" href="${href}" ${onPickAttr} class="search-ac-item search-ac-facet-item">
          <span class="search-ac-facet-icon" aria-hidden="true"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4.5" width="14" height="12.5" rx="2"/><path d="M3 8.5h14M7 2.5v3M13 2.5v3"/></svg></span>
          <span class="search-ac-title">${highlightSearchMatch(yr, query)}</span>
          ${y.count > 0 ? `<span class="search-ac-count">${Number(y.count)}</span>` : ''}
          <span class="search-ac-badge search-ac-badge-year">Year</span>
        </a>
      `;
    }).join('') + `</div>`;
  }

  return html + footerHtml;
}

window.fetchSearchSuggestions = fetchSearchSuggestions;
window.highlightSearchMatch = highlightSearchMatch;
window.buildSearchAutocompleteHtml = buildSearchAutocompleteHtml;
window.getSearchEmptyStateSvg = getSearchEmptyStateSvg;
window.matchSearchFacets = matchSearchFacets;

function attachHeaderSearchAutocomplete() {
  if (typeof document === 'undefined') return;
  const inputEl = document.getElementById('searchInput');
  if (!inputEl || String(inputEl.type || '').toLowerCase() === 'hidden') return;
  if (inputEl.dataset.acWired === '1') return;
  const hostBox = inputEl.closest('.search-box') || inputEl.parentElement;
  if (!hostBox) return;
  inputEl.dataset.acWired = '1';
  hostBox.classList.add('search-ac-host');

  let acEl = document.getElementById('headerSearchAutocomplete');
  if (!acEl) {
    acEl = document.createElement('div');
    acEl.id = 'headerSearchAutocomplete';
    acEl.className = 'search-ac-dropdown';
    acEl.setAttribute('role', 'listbox');
    acEl.setAttribute('aria-label', 'Search suggestions with release years and shooting locations');
    acEl.hidden = true;
    hostBox.appendChild(acEl);
  }

  inputEl.setAttribute('role', 'combobox');
  inputEl.setAttribute('aria-autocomplete', 'list');
  inputEl.setAttribute('aria-expanded', 'false');
  inputEl.setAttribute('aria-controls', acEl.id);
  inputEl.setAttribute('aria-haspopup', 'listbox');

  let reqSeq = 0;
  let activeIdx = -1;
  let timer = null;

  const close = () => {
    acEl.hidden = true;
    activeIdx = -1;
    inputEl.setAttribute('aria-expanded', 'false');
    inputEl.removeAttribute('aria-activedescendant');
  };

  const setActive = (nextIdx) => {
    const opts = Array.from(acEl.querySelectorAll('.search-ac-item[data-ac-idx]'));
    if (!opts.length) {
      activeIdx = -1;
      inputEl.removeAttribute('aria-activedescendant');
      return;
    }
    const wrapped = ((nextIdx % opts.length) + opts.length) % opts.length;
    activeIdx = wrapped;
    opts.forEach((el, i) => {
      const isAct = i === wrapped;
      el.classList.toggle('active', isAct);
      el.setAttribute('aria-selected', isAct ? 'true' : 'false');
      if (isAct) {
        inputEl.setAttribute('aria-activedescendant', el.id);
        if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
      }
    });
  };

  const render = async (rawQuery) => {
    const q = String(rawQuery || '').trim();
    if (!q) {
      renderEmpty();
      return;
    }
    const reqId = ++reqSeq;
    activeIdx = -1;
    acEl.innerHTML = '<div class="search-ac-status">Searching sets, performers, years &amp; locations...</div>';
    acEl.hidden = false;
    inputEl.setAttribute('aria-expanded', 'true');

    try {
      const { models, sets, tags, locations, years } = await fetchSearchSuggestions(q, {
        modelLimit: 4,
        setLimit: 6,
        tagLimit: 4,
        locationLimit: 4,
        yearLimit: 3
      });
      if (reqId !== reqSeq) return;
      if (!models.length && !sets.length && !tags.length && !locations.length && !years.length) {
        acEl.innerHTML = `<div class="search-empty-state search-empty-state-compact">${getSearchEmptyStateSvg('empty')}<div class="search-empty-title">No instant matches</div><div class="search-empty-desc">No matches for "<strong>${escapeHtml(q)}</strong>".</div></div>`;
        return;
      }
      const footerHtml = `<div class="search-ac-footer"><span><kbd class="search-ac-kbd">↑↓</kbd> Navigate • <kbd class="search-ac-kbd">↵</kbd> Open • <kbd class="search-ac-kbd">Esc</kbd> Dismiss</span><a href="#/search?search=${encodeURIComponent(q)}" class="search-ac-footer-btn">All results &rarr;</a></div>`;
      acEl.innerHTML = buildSearchAutocompleteHtml(q, models, sets, {
        idPrefix: 'hdrAcOpt',
        footerHtml,
        tags,
        locations,
        years
      });
      acEl.querySelectorAll('.search-ac-item[data-ac-idx]').forEach((item) => {
        item.addEventListener('mouseenter', () => {
          const i = parseInt(item.getAttribute('data-ac-idx'), 10);
          if (!isNaN(i)) setActive(i);
        });
        item.addEventListener('click', () => {
          const val = item.getAttribute('data-ac-value') || inputEl.value.trim();
          if (val) saveRecentSearch(val);
          close();
        });
      });
      const footerLink = acEl.querySelector('.search-ac-footer-btn');
      if (footerLink) footerLink.addEventListener('click', () => close());
    } catch (_) {
      if (reqId !== reqSeq) return;
      acEl.innerHTML = `<div class="search-empty-state search-empty-state-compact">${getSearchEmptyStateSvg('error')}<div class="search-empty-title">Search unavailable</div><div class="search-empty-desc">Could not load suggestions.</div></div>`;
    }
  };

  inputEl.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => render(inputEl.value), 160);
  });
  const renderEmpty = async () => {
    const reqId = ++reqSeq;
    activeIdx = -1;
    await ensureSearchFacetsLoaded().catch(() => {});
    if (reqId !== reqSeq || String(inputEl.value || '').trim()) return;
    const footerHtml = '<div class="search-ac-footer"><span><kbd class="search-ac-kbd">↑↓</kbd> Navigate • <kbd class="search-ac-kbd">↵</kbd> Open • <kbd class="search-ac-kbd">Esc</kbd> Dismiss</span><a href="#/search" class="search-ac-footer-btn">Full search &rarr;</a></div>';
    acEl.innerHTML = buildEmptySearchPanelHtml({ idPrefix: 'hdrEmptyOpt', footerHtml });
    acEl.hidden = false;
    inputEl.setAttribute('aria-expanded', 'true');
    wireEmptySearchPanelHandlers(acEl, {
      onHover: setActive,
      onPick: (item) => {
        const val = item.getAttribute('data-ac-value') || '';
        if (val) saveRecentSearch(val);
        close();
      },
      onRefresh: renderEmpty
    });
    const footerLink = acEl.querySelector('.search-ac-footer-btn');
    if (footerLink) footerLink.addEventListener('click', () => close());
  };

  inputEl.addEventListener('focus', () => {
    if (String(inputEl.value || '').trim()) {
      render(inputEl.value);
    } else {
      renderEmpty();
    }
  });
  inputEl.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      close();
    } else if (ev.key === 'ArrowDown' && !acEl.hidden) {
      ev.preventDefault();
      setActive(activeIdx + 1);
    } else if (ev.key === 'ArrowUp' && !acEl.hidden) {
      ev.preventDefault();
      setActive(activeIdx - 1);
    } else if (ev.key === 'Enter') {
      if (!acEl.hidden && activeIdx >= 0) {
        const opts = acEl.querySelectorAll('.search-ac-item[data-ac-idx]');
        const active = opts[activeIdx];
        if (active && active.getAttribute('data-ac-href')) {
          ev.preventDefault();
          const val = active.getAttribute('data-ac-value') || inputEl.value.trim();
          if (val) saveRecentSearch(val);
          window.location.hash = active.getAttribute('data-ac-href');
          close();
          return;
        }
      }
      if (inputEl.value.trim()) saveRecentSearch(inputEl.value.trim());
    }
  });
  if (window._headerAcDocClickHandler) {
    document.removeEventListener('click', window._headerAcDocClickHandler);
  }
  window._headerAcDocClickHandler = (ev) => {
    if (!hostBox.isConnected) {
      document.removeEventListener('click', window._headerAcDocClickHandler);
      window._headerAcDocClickHandler = null;
      return;
    }
    if (!hostBox.contains(ev.target)) close();
  };
  document.addEventListener('click', window._headerAcDocClickHandler);
}

window.attachHeaderSearchAutocomplete = attachHeaderSearchAutocomplete;
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachHeaderSearchAutocomplete);
  } else {
    attachHeaderSearchAutocomplete();
  }
}

/* ==========================================================================
   Spotlight Quick Search Modal (Ctrl+K / Cmd+K / 'S')
   ========================================================================== */
function updateSpotlightActiveOption(container, input, newIdx) {
  const options = Array.from(container.querySelectorAll('.search-ac-item[data-ac-idx]'));
  if (options.length === 0) {
    _spotlightActiveIdx = -1;
    input.removeAttribute('aria-activedescendant');
    return;
  }
  const wrapped = ((newIdx % options.length) + options.length) % options.length;
  _spotlightActiveIdx = wrapped;
  options.forEach((el, i) => {
    const isActive = i === wrapped;
    el.classList.toggle('active', isActive);
    el.setAttribute('aria-selected', isActive ? 'true' : 'false');
    if (isActive) {
      input.setAttribute('aria-activedescendant', el.id);
      if (typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'nearest' });
      }
    }
  });
}

window.openSpotlightSearch = function() {
  const modal = document.getElementById('spotlightModal');
  const input = document.getElementById('spotlightSearchInput');
  if (!modal || !input) return;

  modal.style.display = 'flex';
  input.value = '';
  _spotlightActiveIdx = -1;
  input.removeAttribute('aria-activedescendant');
  input.focus();

  if (!input.dataset.spotlightBound) {
    input.dataset.spotlightBound = '1';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', 'spotlightResults');
    let debounceTimer = null;

    input.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      _spotlightActiveIdx = -1;
      debounceTimer = setTimeout(() => {
        window.renderSpotlightResults(input.value.trim());
      }, 140);
    });

    input.addEventListener('keydown', (e) => {
      const resultsEl = document.getElementById('spotlightResults');
      const options = resultsEl ? Array.from(resultsEl.querySelectorAll('.search-ac-item[data-ac-idx]')) : [];
      if (e.key === 'ArrowDown' && options.length > 0 && resultsEl) {
        e.preventDefault();
        updateSpotlightActiveOption(resultsEl, input, _spotlightActiveIdx + 1);
      } else if (e.key === 'ArrowUp' && options.length > 0 && resultsEl) {
        e.preventDefault();
        updateSpotlightActiveOption(resultsEl, input, _spotlightActiveIdx <= 0 ? options.length - 1 : _spotlightActiveIdx - 1);
      } else if (e.key === 'Enter') {
        const activeEl = (_spotlightActiveIdx >= 0 && options[_spotlightActiveIdx]) ? options[_spotlightActiveIdx] : null;
        if (activeEl) {
          e.preventDefault();
          const href = activeEl.getAttribute('data-ac-href');
          window.closeSpotlightSearch();
          if (href) window.location.hash = href;
          return;
        }
        const q = input.value.trim();
        window.closeSpotlightSearch();
        window.location.hash = q ? `#/search?search=${encodeURIComponent(q)}` : `#/search`;
      } else if (e.key === 'Escape') {
        window.closeSpotlightSearch();
      }
    });
  }

  window.renderSpotlightResults('');
};

window.closeSpotlightSearch = function() {
  const modal = document.getElementById('spotlightModal');
  if (modal) modal.style.display = 'none';
  _spotlightActiveIdx = -1;
};

window.renderSpotlightResults = async function(rawQuery) {
  const container = document.getElementById('spotlightResults');
  if (!container) return;

  const q = (rawQuery || '').trim();
  _spotlightActiveIdx = -1;
  const reqId = ++_spotlightReqSeq;

  if (!q) {
    await ensureSearchFacetsLoaded().catch(() => {});
    if (reqId !== _spotlightReqSeq) return;
    const recents = getRecentSearches();
    const hintsHtml = `
      <div class="spotlight-hints">
        <span><kbd class="search-ac-kbd">↑↓</kbd> Navigate • <kbd class="search-ac-kbd">↵</kbd> Open</span>
        <span><kbd class="search-ac-kbd">Esc</kbd> Close</span>
      </div>
    `;
    const emptyHeader = recents.length === 0
      ? `<div class="search-empty-state search-empty-state-compact" style="padding: 16px 12px 10px;">
          ${getSearchEmptyStateSvg('idle')}
          <div class="search-empty-title">Quick Vault Search</div>
          <div class="search-empty-desc">Type a set number (e.g. <strong>#2096</strong>), performer, tag, location, or year.</div>
        </div>`
      : '';
    container.setAttribute('role', 'listbox');
    container.innerHTML = emptyHeader + buildEmptySearchPanelHtml({
      idPrefix: 'spotlightEmptyOpt',
      includeQuickChips: true,
      footerHtml: hintsHtml
    });
    wireEmptySearchPanelHandlers(container, {
      onPick: (item) => {
        const val = item.getAttribute('data-ac-value') || '';
        if (val) saveRecentSearch(val);
        window.closeSpotlightSearch();
      },
      onRefresh: () => window.renderSpotlightResults('')
    });
    return;
  }

  container.innerHTML = `<div class="loader-container" style="padding: 20px;"><div class="spinner"></div></div>`;

  try {
    const { models, sets, tags, locations, years } = await fetchSearchSuggestions(q, {
      modelLimit: 4,
      setLimit: 6,
      tagLimit: 4,
      locationLimit: 4,
      yearLimit: 3
    });
    if (reqId !== _spotlightReqSeq) return;

    if (sets.length === 0 && models.length === 0 && tags.length === 0 && locations.length === 0 && years.length === 0) {
      container.innerHTML = `
        <div class="search-empty-state search-empty-state-compact">
          ${getSearchEmptyStateSvg('empty')}
          <div class="search-empty-title">No instant matches</div>
          <div class="search-empty-desc">Nothing matched "<strong>${escapeHtml(q)}</strong>".</div>
          <div style="margin-top: 12px;">
            <a href="#/search?search=${encodeURIComponent(q)}" onclick="closeSpotlightSearch()" class="btn-primary" style="display:inline-block; padding:6px 14px; font-size:12px; border-radius:6px; text-decoration:none;">
              Try Multi-Level Faceted Search &rarr;
            </a>
          </div>
        </div>
      `;
      return;
    }

    const footerHtml = `
      <div class="search-ac-footer">
        <span><kbd class="search-ac-kbd">↑↓</kbd> Select • <kbd class="search-ac-kbd">↵</kbd> Open</span>
        <a href="#/search?search=${encodeURIComponent(q)}" onclick="closeSpotlightSearch()" class="search-ac-footer-btn">
          See all matches in Search &rarr;
        </a>
      </div>
    `;

    container.setAttribute('role', 'listbox');
    container.innerHTML = buildSearchAutocompleteHtml(q, models, sets, {
      idPrefix: 'spotlightOpt',
      onPickAttr: 'onclick="saveRecentSearch(document.getElementById(\'spotlightInput\')?.value || this.getAttribute(\'data-ac-value\') || \'\'); window.closeSpotlightSearch()"',
      footerHtml,
      tags,
      locations,
      years
    });
  } catch (err) {
    if (reqId !== _spotlightReqSeq) return;
    console.error('Spotlight search error:', err);
    container.innerHTML = `
      <div class="search-empty-state search-empty-state-compact">
        ${getSearchEmptyStateSvg('error')}
        <div class="search-empty-title">Search unavailable</div>
        <div class="search-empty-desc">Failed to search studio vault.</div>
      </div>
    `;
  }
};

/* ==========================================================================
   Advanced Multi-Level Search View (#/search)
   ========================================================================== */
window.renderAdvancedSearch = async function(container, urlParams) {
  container.innerHTML = '<div class="loader-container"><div class="spinner"></div><p>Opening Advanced Search &amp; Multi-Level Filter Center...</p></div>';

  const initialSearch = urlParams?.get('search') || urlParams?.get('q') || '';
  const initialType = urlParams?.get('type') || 'all';
  const initialRes = urlParams?.get('resolution') || urlParams?.get('res') || 'all';
  const initialEra = urlParams?.get('era') || 'all';
  const initialYear = urlParams?.get('year') || 'all';
  const initialCountry = urlParams?.get('country') || 'all';
  const initialSort = urlParams?.get('sort') || 'newest';
  const rawTags = urlParams?.get('tags') || urlParams?.get('tag') || '';
  const initialTags = rawTags ? rawTags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean) : [];

  const searchState = {
    search: initialSearch,
    type: initialType,
    resolution: initialRes,
    era: initialEra,
    year: initialYear,
    country: initialCountry,
    tags: initialTags,
    sort: initialSort
  };

  let allTags = [];
  let allCountries = [];
  let allYears = [];

  try {
    const [tagsData, countriesData, yearsData] = await Promise.all([
      API.getTags().catch(() => []),
      API.getCountries().catch(() => []),
      API.getYears().catch(() => [])
    ]);
    allTags = tagsData || [];
    allCountries = countriesData || [];
    allYears = yearsData || [];
  } catch (e) {
    console.warn('Failed to load auxiliary search filters:', e);
  }

  // Pre-selected popular tags for quick clicking
  const popularTagsList = [
    'solo', 'natural', 'outdoors', 'bedroom', 'lingerie', 
    'lesbian', 'stockings', 'bikini', 'nude', 'feet', 'glamour'
  ];

  function getQueryForApi() {
    let minYear = undefined;
    let maxYear = undefined;
    if (searchState.era === '2020s') { minYear = 2020; maxYear = 2029; }
    else if (searchState.era === '2010s') { minYear = 2010; maxYear = 2019; }
    else if (searchState.era === '2000s') { minYear = 2000; maxYear = 2009; }

    return {
      search: searchState.search || undefined,
      type: searchState.type !== 'all' ? searchState.type : undefined,
      resolution: searchState.resolution !== 'all' ? searchState.resolution : undefined,
      era: searchState.era !== 'all' ? searchState.era : undefined,
      year: searchState.year !== 'all' ? searchState.year : undefined,
      minYear,
      maxYear,
      country: searchState.country !== 'all' ? searchState.country : undefined,
      tags: searchState.tags.length > 0 ? searchState.tags : undefined,
      tagMode: 'and',
      sortBy: searchState.sort,
      limit: 60,
      includeTotal: true
    };
  }

  function syncUrlHash() {
    const p = new URLSearchParams();
    if (searchState.search) p.set('search', searchState.search);
    if (searchState.type !== 'all') p.set('type', searchState.type);
    if (searchState.resolution !== 'all') p.set('resolution', searchState.resolution);
    if (searchState.era !== 'all') p.set('era', searchState.era);
    if (searchState.year !== 'all') p.set('year', searchState.year);
    if (searchState.country !== 'all') p.set('country', searchState.country);
    if (searchState.tags.length > 0) p.set('tags', searchState.tags.join(','));
    if (searchState.sort !== 'newest') p.set('sort', searchState.sort);

    const qs = p.toString();
    const newHash = qs ? `#/search?${qs}` : `#/search`;
    if (window.location.hash !== newHash) {
      window.history.replaceState(null, '', newHash);
    }
  }

  async function executeSearch() {
    const resultsContainer = document.getElementById('advSearchResultsArea');
    const metaBar = document.getElementById('advResultsMetaBar');
    if (!resultsContainer) return;

    resultsContainer.innerHTML = '<div class="loader-container" style="padding:40px;"><div class="spinner"></div><p>Searching studio vault...</p></div>';

    syncUrlHash();
    updateActivePillsUi();

    try {
      const q = getQueryForApi();
      const res = await API.getSets(q);
      const sets = Array.isArray(res) ? res : (res?.sets || []);
      const total = typeof res?.total === 'number' ? res.total : sets.length;

      // Update meta count
      if (metaBar) {
        metaBar.innerHTML = `
          <div class="adv-count-badge">
            Found <span style="color:var(--accent-ruby);">${total}</span> ${total === 1 ? 'Release' : 'Releases'}
          </div>
        `;
      }

      if (sets.length === 0) {
        resultsContainer.innerHTML = `
          <div class="search-empty-state search-empty-state-card">
            ${getSearchEmptyStateSvg('empty')}
            <h3 class="search-empty-title">No Matching Releases Found</h3>
            <p class="search-empty-desc">
              No vault sets matched your current combination of filters${searchState.search ? ` for "<strong>${escapeHtml(searchState.search)}</strong>"` : ''}. Try clearing some filters or picking a suggestion above.
            </p>
            <button type="button" class="btn-primary" onclick="window.resetAdvSearchFilters()" style="padding:8px 20px; font-size:13px; border-radius:6px; cursor:pointer;">
              Reset All Filters
            </button>
          </div>
        `;
        return;
      }

      resultsContainer.innerHTML = `
        <div class="media-grid sets-grid" id="advSearchGrid">
          ${sets.map(s => createSetCardHtml(s)).join('')}
        </div>
      `;

      if (typeof window.applyGridStaggerAnimations === 'function') {
        window.applyGridStaggerAnimations(resultsContainer, true);
      }
      if (typeof window.initLazyImages === 'function') {
        window.initLazyImages(resultsContainer);
      }
    } catch (err) {
      console.error('Execute search error:', err);
      resultsContainer.innerHTML = `
        <div class="search-empty-state search-empty-state-card">
          ${getSearchEmptyStateSvg('error')}
          <h3 class="search-empty-title">Search Failed</h3>
          <p class="search-empty-desc">${escapeHtml(err.message || 'Unable to load search results.')}</p>
        </div>
      `;
    }
  }

  function updateActivePillsUi() {
    const pillsContainer = document.getElementById('advActivePillsList');
    if (!pillsContainer) return;

    const pills = [];

    if (searchState.search) {
      pills.push({ label: `Query: "${searchState.search}"`, clearFn: () => { searchState.search = ''; const i = document.getElementById('advSearchInput'); if (i) i.value = ''; executeSearch(); } });
    }
    if (searchState.type !== 'all') {
      const typeLabel = searchState.type === 'photo' ? 'Photos Only' : searchState.type === 'video' ? 'Videos Only' : 'Hybrid';
      pills.push({ label: typeLabel, clearFn: () => { searchState.type = 'all'; updateChipsUi(); executeSearch(); } });
    }
    if (searchState.resolution !== 'all') {
      pills.push({ label: searchState.resolution.toUpperCase(), clearFn: () => { searchState.resolution = 'all'; updateChipsUi(); executeSearch(); } });
    }
    if (searchState.era !== 'all') {
      pills.push({ label: searchState.era, clearFn: () => { searchState.era = 'all'; updateChipsUi(); executeSearch(); } });
    }
    if (searchState.year !== 'all') {
      pills.push({ label: `Year: ${searchState.year}`, clearFn: () => { searchState.year = 'all'; updateChipsUi(); executeSearch(); } });
    }
    if (searchState.country !== 'all') {
      pills.push({ label: `Country: ${searchState.country}`, clearFn: () => { searchState.country = 'all'; updateChipsUi(); executeSearch(); } });
    }
    searchState.tags.forEach(t => {
      pills.push({ label: `#${t}`, clearFn: () => { searchState.tags = searchState.tags.filter(tag => tag !== t); updateChipsUi(); executeSearch(); } });
    });

    if (pills.length === 0) {
      pillsContainer.innerHTML = '';
      return;
    }

    pillsContainer.innerHTML = pills.map((p, idx) => `
      <span class="adv-active-tag">
        ${escapeHtml(p.label)}
        <span class="adv-active-tag-remove" data-pill-idx="${idx}">&times;</span>
      </span>
    `).join('') + `
      <button type="button" class="adv-reset-all-btn" onclick="window.resetAdvSearchFilters()">Clear All</button>
    `;

    pillsContainer.querySelectorAll('.adv-active-tag-remove').forEach(el => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.dataset.pillIdx, 10);
        if (pills[idx]) pills[idx].clearFn();
      });
    });
  }

  function updateChipsUi() {
    // Type chips
    document.querySelectorAll('[data-adv-type]').forEach(el => {
      el.classList.toggle('active', el.dataset.advType === searchState.type);
    });
    // Resolution chips
    document.querySelectorAll('[data-adv-res]').forEach(el => {
      el.classList.toggle('active', el.dataset.advRes === searchState.resolution);
    });
    // Era chips
    document.querySelectorAll('[data-adv-era]').forEach(el => {
      el.classList.toggle('active', el.dataset.advEra === searchState.era);
    });
    // Tag chips
    document.querySelectorAll('[data-adv-tag]').forEach(el => {
      el.classList.toggle('active', searchState.tags.includes(el.dataset.advTag.toLowerCase()));
    });
    // Year select
    const yearSelect = document.getElementById('advYearSelect');
    if (yearSelect) yearSelect.value = searchState.year;
    // Country select
    const countrySelect = document.getElementById('advCountrySelect');
    if (countrySelect) countrySelect.value = searchState.country;
    // Sort select
    const sortSelect = document.getElementById('advSortSelect');
    if (sortSelect) sortSelect.value = searchState.sort;
  }

  window.resetAdvSearchFilters = function() {
    searchState.search = '';
    searchState.type = 'all';
    searchState.resolution = 'all';
    searchState.era = 'all';
    searchState.year = 'all';
    searchState.country = 'all';
    searchState.tags = [];
    searchState.sort = 'newest';

    const input = document.getElementById('advSearchInput');
    if (input) input.value = '';

    updateChipsUi();
    executeSearch();
  };

  // Render Full Multi-Level Filter UI Shell
  container.innerHTML = `
    <div class="adv-search-container">
      <div class="adv-search-hero">
        <div class="adv-search-title-row">
          <div>
            <h1 class="adv-search-title">
              <span>🔍 Multi-Level Vault Search &amp; Explorer</span>
            </h1>
            <p class="adv-search-subtitle">
              Precision multi-faceted filter matrix across media format, 4K quality, decades, performer nationalities, and tags.
            </p>
          </div>
          <div style="display:flex; align-items:center; gap:10px;">
            <select id="advSortSelect" class="adv-select" style="padding:8px 14px; font-weight:600;">
              <option value="newest" ${searchState.sort === 'newest' ? 'selected' : ''}>⏳ Newest Releases First</option>
              <option value="oldest" ${searchState.sort === 'oldest' ? 'selected' : ''}>🕰️ Oldest Releases First</option>
              <option value="rating" ${searchState.sort === 'rating' ? 'selected' : ''}>★ Highest Rated</option>
              <option value="photos" ${searchState.sort === 'photos' ? 'selected' : ''}>📸 Most Photos</option>
              <option value="duration" ${searchState.sort === 'duration' ? 'selected' : ''}>🎬 Longest Video</option>
              <option value="title" ${searchState.sort === 'title' ? 'selected' : ''}>🔤 Title (A &rarr; Z)</option>
            </select>
          </div>
        </div>

        <!-- Global Text Search Box -->
        <div class="adv-search-input-box" id="advSearchInputBox">
          <svg class="adv-search-icon-left" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="advSearchInput" class="adv-search-input" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="advSearchAutocomplete" aria-haspopup="listbox" placeholder="Search by set # (e.g. #2096), model name, location, or scene description..." value="${escapeHtml(searchState.search)}" autocomplete="off">
          <button type="button" id="advSearchClearBtn" class="adv-search-clear-btn" style="${searchState.search ? '' : 'display:none;'}" title="Clear Search">&times;</button>
          <div id="advSearchAutocomplete" class="search-ac-dropdown" role="listbox" aria-label="Set and performer suggestions" hidden></div>
        </div>

        <!-- Multi-Level Facets Deck -->
        <div class="adv-facets-deck">
          <!-- Level 1: Media Type -->
          <div class="adv-facet-level">
            <div class="adv-facet-label">
              <span>🎬 Format</span>
            </div>
            <div class="adv-facet-chips">
              <span class="adv-chip ${searchState.type === 'all' ? 'active' : ''}" data-adv-type="all">All Media</span>
              <span class="adv-chip ${searchState.type === 'photo' ? 'active' : ''}" data-adv-type="photo">📷 Photo Sets</span>
              <span class="adv-chip ${searchState.type === 'video' ? 'active' : ''}" data-adv-type="video">🎬 4K/HD Videos</span>
              <span class="adv-chip ${searchState.type === 'hybrid' ? 'active' : ''}" data-adv-type="hybrid">💎 Hybrid Releases</span>
            </div>
          </div>

          <!-- Level 2: Resolution & Quality -->
          <div class="adv-facet-level">
            <div class="adv-facet-label">
              <span>🌟 Quality</span>
            </div>
            <div class="adv-facet-chips">
              <span class="adv-chip ${searchState.resolution === 'all' ? 'active' : ''}" data-adv-res="all">All Resolutions</span>
              <span class="adv-chip ${searchState.resolution === '4k' ? 'active' : ''}" data-adv-res="4k">🌟 4K UHD (2160p)</span>
              <span class="adv-chip ${searchState.resolution === '1080p' ? 'active' : ''}" data-adv-res="1080p">📺 Full HD (1080p)</span>
              <span class="adv-chip ${searchState.resolution === '720p' ? 'active' : ''}" data-adv-res="720p">🎞️ Classic HD (720p)</span>
            </div>
          </div>

          <!-- Level 3: Era & Decades -->
          <div class="adv-facet-level">
            <div class="adv-facet-label">
              <span>📅 Era &amp; Year</span>
            </div>
            <div class="adv-facet-chips">
              <span class="adv-chip ${searchState.era === 'all' ? 'active' : ''}" data-adv-era="all">All Time</span>
              <span class="adv-chip ${searchState.era === '2020s' ? 'active' : ''}" data-adv-era="2020s">Modern 2020s</span>
              <span class="adv-chip ${searchState.era === '2010s' ? 'active' : ''}" data-adv-era="2010s">Golden 2010s</span>
              <span class="adv-chip ${searchState.era === '2000s' ? 'active' : ''}" data-adv-era="2000s">Classic 2000s</span>
              
              <select id="advYearSelect" class="adv-select" style="margin-left: 6px;">
                <option value="all">📅 Any Specific Year</option>
                ${allYears.map(y => `
                  <option value="${escapeHtml(String(y.year))}" ${String(y.year) === String(searchState.year) ? 'selected' : ''}>
                    ${escapeHtml(String(y.year))} (${escapeHtml(String(y.count || y.sets_count || ''))})
                  </option>
                `).join('')}
              </select>
            </div>
          </div>

          <!-- Level 4: Country / Origin -->
          <div class="adv-facet-level">
            <div class="adv-facet-label">
              <span>🌍 Nationality</span>
            </div>
            <div class="adv-facet-chips">
              <select id="advCountrySelect" class="adv-select" style="min-width: 220px;">
                <option value="all">🌍 All Countries &amp; Nationalities</option>
                ${allCountries.map(c => {
                  const cname = String(c.country || c.name || '');
                  return `
                  <option value="${escapeHtml(cname)}" ${cname === searchState.country ? 'selected' : ''}>
                    ${escapeHtml(c.flag || '🏳️')} ${escapeHtml(cname)} (${escapeHtml(String(c.count || c.models_count || ''))})
                  </option>`;
                }).join('')}
              </select>
            </div>
          </div>

          <!-- Level 5: Popular Multi-Select Tags -->
          <div class="adv-facet-level">
            <div class="adv-facet-label">
              <span>🏷️ Tags</span>
            </div>
            <div class="adv-facet-chips">
              ${popularTagsList.map(tag => `
                <span class="adv-chip ${searchState.tags.includes(tag) ? 'active' : ''}" data-adv-tag="${escapeHtml(tag)}">
                  #${escapeHtml(tag)}
                </span>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- Active Filters Toolbar & Live Counter -->
      <div class="adv-results-toolbar">
        <div id="advResultsMetaBar">
          <div class="adv-count-badge">Calculating results...</div>
        </div>
        <div class="adv-active-pills" id="advActivePillsList">
          <!-- Injected via updateActivePillsUi -->
        </div>
      </div>

      <!-- Results Grid Container -->
      <div id="advSearchResultsArea">
        <div class="loader-container" style="padding:40px;"><div class="spinner"></div><p>Searching studio vault...</p></div>
      </div>
    </div>
  `;

  // Attach Listeners
  const inputBoxEl = document.getElementById('advSearchInputBox');
  const inputEl = document.getElementById('advSearchInput');
  const clearEl = document.getElementById('advSearchClearBtn');
  const acEl = document.getElementById('advSearchAutocomplete');
  let debounceTimeout = null;
  let acDebounceTimeout = null;
  let acReqSeq = 0;
  let acActiveIdx = -1;

  function closeAutocomplete() {
    if (!acEl || !inputEl) return;
    acEl.hidden = true;
    acActiveIdx = -1;
    inputEl.setAttribute('aria-expanded', 'false');
    inputEl.removeAttribute('aria-activedescendant');
  }

  function updateAcActiveOption(newIdx) {
    if (!acEl || !inputEl) return;
    const options = Array.from(acEl.querySelectorAll('.search-ac-item[data-ac-idx]'));
    if (options.length === 0) {
      acActiveIdx = -1;
      inputEl.removeAttribute('aria-activedescendant');
      return;
    }
    const wrapped = ((newIdx % options.length) + options.length) % options.length;
    acActiveIdx = wrapped;
    options.forEach((el, i) => {
      const isActive = i === wrapped;
      el.classList.toggle('active', isActive);
      el.setAttribute('aria-selected', isActive ? 'true' : 'false');
      if (isActive) {
        inputEl.setAttribute('aria-activedescendant', el.id);
        if (typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ block: 'nearest' });
        }
      }
    });
  }

  function applyAutocompleteSelection(optionEl) {
    if (!optionEl) return;
    const type = optionEl.getAttribute('data-ac-type') || 'link';
    const val = optionEl.getAttribute('data-ac-value') || '';
    const href = optionEl.getAttribute('data-ac-href') || '';
    closeAutocomplete();

    if (type === 'recent' && val) {
      saveRecentSearch(val);
      searchState.search = val;
      if (inputEl) inputEl.value = val;
      if (clearEl) clearEl.style.display = 'flex';
      executeSearch();
      return;
    }
    if (type === 'tag' && val) {
      saveRecentSearch(val);
      if (!searchState.tags.includes(val.toLowerCase())) {
        searchState.tags.push(val.toLowerCase());
      }
      searchState.search = '';
      if (inputEl) inputEl.value = '';
      if (clearEl) clearEl.style.display = 'none';
      updateChipsUi();
      executeSearch();
      return;
    }
    if (type === 'country' && val) {
      saveRecentSearch(val);
      searchState.country = val;
      searchState.search = '';
      if (inputEl) inputEl.value = '';
      if (clearEl) clearEl.style.display = 'none';
      updateChipsUi();
      executeSearch();
      return;
    }
    if (type === 'year' && val) {
      saveRecentSearch(val);
      searchState.year = val;
      searchState.era = 'all';
      searchState.search = '';
      if (inputEl) inputEl.value = '';
      if (clearEl) clearEl.style.display = 'none';
      updateChipsUi();
      executeSearch();
      return;
    }
    if (type === 'location' && val) {
      saveRecentSearch(val);
      searchState.search = val;
      if (inputEl) inputEl.value = val;
      if (clearEl) clearEl.style.display = 'flex';
      executeSearch();
      return;
    }
    if (href) {
      if (inputEl && inputEl.value.trim()) saveRecentSearch(inputEl.value.trim());
      window.location.hash = href;
    }
  }

  async function renderAutocomplete(rawQuery) {
    if (!acEl || !inputEl) return;
    const q = String(rawQuery || '').trim();
    if (!q) {
      const reqId = ++acReqSeq;
      acActiveIdx = -1;
      inputEl.removeAttribute('aria-activedescendant');
      await ensureSearchFacetsLoaded().catch(() => {});
      if (reqId !== acReqSeq || !inputEl.isConnected || inputEl.value.trim().length > 0) return;
      const footerHtml = `
        <div class="search-ac-footer">
          <span><kbd class="search-ac-kbd">↑↓</kbd> Navigate • <kbd class="search-ac-kbd">↵</kbd> Select • <kbd class="search-ac-kbd">Esc</kbd> Dismiss</span>
          <span class="search-ac-hint-muted">Saved locally on this device</span>
        </div>
      `;
      acEl.innerHTML = buildEmptySearchPanelHtml({
        idPrefix: 'advEmptyOpt',
        includeQuickChips: true,
        footerHtml
      });
      acEl.hidden = false;
      inputEl.setAttribute('aria-expanded', 'true');
      wireEmptySearchPanelHandlers(acEl, {
        preventDefaultOnPick: true,
        onHover: updateAcActiveOption,
        onPick: (item) => applyAutocompleteSelection(item),
        onRefresh: () => renderAutocomplete('')
      });
      return;
    }

    const reqId = ++acReqSeq;
    acActiveIdx = -1;
    inputEl.removeAttribute('aria-activedescendant');
    acEl.innerHTML = `<div class="search-ac-status">Searching sets, performers, tags, locations &amp; years...</div>`;
    acEl.hidden = false;
    inputEl.setAttribute('aria-expanded', 'true');

    try {
      const { models, sets, tags, locations, years } = await fetchSearchSuggestions(q, {
        modelLimit: 5,
        setLimit: 6,
        tagLimit: 4,
        locationLimit: 4,
        yearLimit: 3
      });
      if (reqId !== acReqSeq || !inputEl.isConnected) return;

      if (models.length === 0 && sets.length === 0 && tags.length === 0 && locations.length === 0 && years.length === 0) {
        acEl.innerHTML = `
          <div class="search-empty-state search-empty-state-compact">
            ${getSearchEmptyStateSvg('empty')}
            <div class="search-empty-title">No instant matches</div>
            <div class="search-empty-desc">Try another name, set #, tag, location, or year for "<strong>${escapeHtml(q)}</strong>".</div>
          </div>
        `;
        return;
      }

      const footerHtml = `
        <div class="search-ac-footer">
          <span><kbd class="search-ac-kbd">↑↓</kbd> Navigate • <kbd class="search-ac-kbd">↵</kbd> Open • <kbd class="search-ac-kbd">Esc</kbd> Dismiss</span>
          <button type="button" class="search-ac-footer-btn" id="advAcShowAllBtn">Filter grid for "${escapeHtml(q)}" &rarr;</button>
        </div>
      `;

      acEl.innerHTML = buildSearchAutocompleteHtml(q, models, sets, {
        idPrefix: 'advAcOpt',
        footerHtml,
        tags,
        locations,
        years
      });

      acEl.querySelectorAll('.search-ac-item[data-ac-idx]').forEach((item) => {
        item.addEventListener('mouseenter', () => {
          const i = parseInt(item.getAttribute('data-ac-idx'), 10);
          if (!isNaN(i)) updateAcActiveOption(i);
        });
        item.addEventListener('click', (ev) => {
          const acType = item.getAttribute('data-ac-type') || 'link';
          if (acType !== 'link') {
            ev.preventDefault();
            applyAutocompleteSelection(item);
          } else {
            if (inputEl && inputEl.value.trim()) saveRecentSearch(inputEl.value.trim());
            closeAutocomplete();
          }
        });
      });

      const showAllBtn = document.getElementById('advAcShowAllBtn');
      if (showAllBtn) {
        showAllBtn.addEventListener('click', () => {
          saveRecentSearch(q);
          closeAutocomplete();
          searchState.search = q;
          executeSearch();
        });
      }
    } catch (err) {
      if (reqId !== acReqSeq) return;
      acEl.innerHTML = `
        <div class="search-empty-state search-empty-state-compact">
          ${getSearchEmptyStateSvg('error')}
          <div class="search-empty-title">Suggestions unavailable</div>
          <div class="search-empty-desc">Could not load search suggestions right now.</div>
        </div>
      `;
    }
  }

  if (inputEl) {
    inputEl.addEventListener('input', () => {
      const val = inputEl.value;
      if (clearEl) clearEl.style.display = val ? 'flex' : 'none';

      clearTimeout(acDebounceTimeout);
      if (val.trim().length > 0) {
        acDebounceTimeout = setTimeout(() => {
          renderAutocomplete(val);
        }, 140);
      } else {
        renderAutocomplete('');
      }

      clearTimeout(debounceTimeout);
      debounceTimeout = setTimeout(() => {
        searchState.search = val.trim();
        executeSearch();
      }, 280);
    });

    inputEl.addEventListener('focus', () => {
      if (acEl && acEl.hidden) {
        renderAutocomplete(inputEl.value);
      }
    });

    inputEl.addEventListener('keydown', (e) => {
      const isOpen = acEl && !acEl.hidden;
      const options = acEl ? Array.from(acEl.querySelectorAll('.search-ac-item[data-ac-idx]')) : [];

      if (e.key === 'ArrowDown') {
        if (!isOpen && inputEl.value.trim()) {
          e.preventDefault();
          renderAutocomplete(inputEl.value);
        } else if (options.length > 0) {
          e.preventDefault();
          updateAcActiveOption(acActiveIdx + 1);
        }
      } else if (e.key === 'ArrowUp' && isOpen && options.length > 0) {
        e.preventDefault();
        updateAcActiveOption(acActiveIdx <= 0 ? options.length - 1 : acActiveIdx - 1);
      } else if (e.key === 'Enter') {
        if (isOpen && acActiveIdx >= 0 && options[acActiveIdx]) {
          e.preventDefault();
          applyAutocompleteSelection(options[acActiveIdx]);
          return;
        }
        clearTimeout(debounceTimeout);
        closeAutocomplete();
        const entered = inputEl.value.trim();
        if (entered) saveRecentSearch(entered);
        searchState.search = entered;
        executeSearch();
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeAutocomplete();
      }
    });
  }

  if (clearEl) {
    clearEl.addEventListener('click', () => {
      if (inputEl) {
        inputEl.value = '';
        inputEl.focus();
      }
      clearEl.style.display = 'none';
      closeAutocomplete();
      searchState.search = '';
      executeSearch();
    });
  }

  // Close dropdown on outside click (auto-cleans if user navigates off #/search)
  if (window._advSearchDocClickHandler) {
    document.removeEventListener('click', window._advSearchDocClickHandler);
  }
  window._advSearchDocClickHandler = (e) => {
    if (!inputBoxEl || !inputBoxEl.isConnected) {
      document.removeEventListener('click', window._advSearchDocClickHandler);
      window._advSearchDocClickHandler = null;
      return;
    }
    if (!inputBoxEl.contains(e.target)) {
      closeAutocomplete();
    }
  };
  document.addEventListener('click', window._advSearchDocClickHandler);

  // Type Chips click
  container.querySelectorAll('[data-adv-type]').forEach(el => {
    el.addEventListener('click', () => {
      searchState.type = el.dataset.advType;
      updateChipsUi();
      executeSearch();
    });
  });

  // Resolution Chips click
  container.querySelectorAll('[data-adv-res]').forEach(el => {
    el.addEventListener('click', () => {
      searchState.resolution = el.dataset.advRes;
      updateChipsUi();
      executeSearch();
    });
  });

  // Era Chips click
  container.querySelectorAll('[data-adv-era]').forEach(el => {
    el.addEventListener('click', () => {
      searchState.era = el.dataset.advEra;
      searchState.year = 'all'; // Reset individual year if era changes
      updateChipsUi();
      executeSearch();
    });
  });

  // Tag Chips click
  container.querySelectorAll('[data-adv-tag]').forEach(el => {
    el.addEventListener('click', () => {
      const tag = el.dataset.advTag.toLowerCase();
      if (searchState.tags.includes(tag)) {
        searchState.tags = searchState.tags.filter(t => t !== tag);
      } else {
        searchState.tags.push(tag);
      }
      updateChipsUi();
      executeSearch();
    });
  });

  // Year select change
  const yearSelect = document.getElementById('advYearSelect');
  if (yearSelect) {
    yearSelect.addEventListener('change', () => {
      searchState.year = yearSelect.value;
      if (searchState.year !== 'all') {
        searchState.era = 'all'; // Reset decade if specific year chosen
      }
      updateChipsUi();
      executeSearch();
    });
  }

  // Country select change
  const countrySelect = document.getElementById('advCountrySelect');
  if (countrySelect) {
    countrySelect.addEventListener('change', () => {
      searchState.country = countrySelect.value;
      updateChipsUi();
      executeSearch();
    });
  }

  // Sort select change
  const sortSelect = document.getElementById('advSortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      searchState.sort = sortSelect.value;
      executeSearch();
    });
  }

  // Initial Run
  await executeSearch();
};



