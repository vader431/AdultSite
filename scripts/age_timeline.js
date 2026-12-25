/**
 * StudioSites Shared Studio-Only Performer Age Progression Timeline Controller
 * Renders above Performer VIP Profile portfolio tabs across all 9 studio vaults.
 *
 * Guarantees:
 *  - Strictly studio-only portraits (blocks external public web image URLs)
 *  - Click age milestone -> filters performer releases + swaps VIP hero preview
 *  - Preserves user-pinned portraits via DynamicPortraits.setPreviewOverride()
 *  - Falls back gracefully to career years whenever birthdate is unavailable
 */
(function (global) {
  'use strict';

  const ALLOWED_STUDIO_PREFIXES = [
    '/media/',
    '/cache/',
    '/api/',
    '/thumbs/',
    '/covers/',
    '/photos/',
    '/images/'
  ];

  const timelineCache = new Map();
  let activeMountToken = 0;

  function normalizeSlug(slug) {
    return String(slug || '').trim().toLowerCase();
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Strict studio-only sanitizer — permits ONLY same-origin studio media/API paths.
   * Rejects public external http(s) URLs, protocol-relative //, data:, javascript:, and traversal.
   */
  function sanitizeStudioOnlyUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > 2048) return null;
    if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;

    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('http://') ||
      lower.startsWith('https://') ||
      lower.startsWith('//') ||
      lower.startsWith('javascript:') ||
      lower.startsWith('data:') ||
      lower.startsWith('vbscript:') ||
      lower.startsWith('file:')
    ) {
      return null;
    }

    if (!trimmed.startsWith('/')) return null;
    const pathOnly = trimmed.split(/[?#]/)[0];
    if (pathOnly.includes('..') || pathOnly.includes('\\')) return null;
    if (
      lower.includes('default.webp') ||
      lower.includes('default.svg') ||
      lower.includes('placeholder')
    ) {
      return null;
    }

    return ALLOWED_STUDIO_PREFIXES.some((prefix) => lower.startsWith(prefix)) ? trimmed : null;
  }

  function parseIsoDateParts(dateStr) {
    if (!dateStr) return null;
    const m = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (y < 1920 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { y, m: mo, d };
  }

  function extractYear(dateStr) {
    if (!dateStr) return null;
    const m = String(dateStr).trim().match(/^(\d{4})/);
    if (!m) return null;
    const y = Number(m[1]);
    return y >= 1970 && y <= 2100 ? y : null;
  }

  function calculateExactAge(birthdateStr, eventDateStr) {
    const birth = parseIsoDateParts(birthdateStr);
    const ev = parseIsoDateParts(eventDateStr);
    if (!birth || !ev) return null;
    let age = ev.y - birth.y;
    if (ev.m < birth.m || (ev.m === birth.m && ev.d < birth.d)) {
      age -= 1;
    }
    return Number.isFinite(age) && age >= 18 && age <= 99 ? age : null;
  }

  /**
   * Builds immediate client-side milestones from in-memory model & sets for zero-latency first paint.
   */
  function buildLocalMilestones(model, ownedSets, missingSets) {
    const combined = [];
    const seenKeys = new Set();

    const pushRelease = (s, isLocal) => {
      if (!s) return;
      const setNum = s.set_number && Number(s.set_number) > 0 ? Number(s.set_number) : null;
      const dedupeKey = setNum ? `num:${setNum}` : `id:${String(s.id || s.slug || s.title || '')}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      const effectiveDate = s.shoot_date || s.release_date || '';
      const explicitAge = Number.isInteger(s.shoot_age) ? s.shoot_age : null;
      const age = explicitAge != null
        ? explicitAge
        : calculateExactAge(model?.birthdate, effectiveDate);
      const year = extractYear(effectiveDate);

      const coverUrl = sanitizeStudioOnlyUrl(s.cover_image || (setNum ? `/api/itc/cover/${setNum}` : null));
      const verticalCandidate = sanitizeStudioOnlyUrl(
        s.portrait_url || (setNum ? `/api/itc/portrait/${setNum}` : null)
      );

      combined.push({
        id: s.id != null ? String(s.id) : null,
        setNumber: setNum,
        title: s.title || 'Studio Release',
        effectiveDate,
        age,
        year,
        portraitUrl: verticalCandidate || coverUrl,
        fallbackCoverUrl: coverUrl,
        isLocal
      });
    };

    (ownedSets || []).forEach((s) => pushRelease(s, true));
    (missingSets || []).forEach((s) => pushRelease(s, false));

    const hasAnyAge = combined.some((r) => r.age != null);
    const mode = hasAnyAge ? 'age' : 'year';
    const buckets = new Map();

    for (const r of combined) {
      const val = mode === 'age' ? r.age : r.year;
      if (val == null) continue;
      const key = mode === 'age' ? `age:${val}` : `year:${val}`;
      if (!buckets.has(key)) {
        buckets.set(key, {
          key,
          mode,
          sortValue: val,
          age: mode === 'age' ? val : null,
          year: mode === 'year' ? val : null,
          label: mode === 'age' ? `Age ${val}` : String(val),
          releases: []
        });
      }
      buckets.get(key).releases.push(r);
    }

    const sorted = Array.from(buckets.values()).sort((a, b) => a.sortValue - b.sortValue);
    const milestones = sorted.map((b, idx) => {
      const sortedRel = [...b.releases].sort((a, b2) => {
        if (a.isLocal !== b2.isLocal) return a.isLocal ? -1 : 1;
        return String(b2.effectiveDate || '').localeCompare(String(a.effectiveDate || '')) ||
          (b2.setNumber || 0) - (a.setNumber || 0);
      });
      const primary = sortedRel.find((r) => r.portraitUrl) || sortedRel[0];
      const cover = sortedRel.find((r) => r.fallbackCoverUrl) || primary;
      const years = Array.from(new Set(b.releases.map((r) => r.year).filter(Boolean))).sort((x, y) => x - y);
      const yearRange = years.length === 0
        ? ''
        : years.length === 1
          ? String(years[0])
          : `${years[0]}–${years[years.length - 1]}`;

      return {
        key: b.key,
        mode,
        label: b.label,
        age: b.age,
        year: b.year,
        yearRange,
        releaseCount: b.releases.length,
        setIds: b.releases.map((r) => r.id).filter(Boolean),
        setNumbers: b.releases.map((r) => r.setNumber).filter((n) => n != null),
        portraitUrl: primary?.portraitUrl || cover?.fallbackCoverUrl || null,
        fallbackCoverUrl: cover?.fallbackCoverUrl || null,
        sampleTitle: primary?.title || '',
        isDebut: idx === 0,
        isLatest: idx === sorted.length - 1
      };
    });

    return {
      slug: normalizeSlug(model?.slug || model?.name),
      mode,
      birthdate: model?.birthdate || null,
      totalReleases: combined.length,
      milestones
    };
  }

  /**
   * Determines whether a studio release matches the currently selected Age Timeline milestone.
   */
  function matchesAgeFilter(release, filter, birthdate) {
    if (!filter || !release) return true;

    const relNum = release.set_number != null ? Number(release.set_number) : null;
    if (relNum && Array.isArray(filter.setNumbers) && filter.setNumbers.includes(relNum)) {
      return true;
    }

    const relId = release.id != null ? String(release.id) : null;
    if (relId && Array.isArray(filter.setIds) && filter.setIds.includes(relId)) {
      return true;
    }

    const effectiveDate = release.shoot_date || release.release_date || '';
    if (filter.mode === 'age' && filter.age != null) {
      const age = Number.isInteger(release.shoot_age)
        ? release.shoot_age
        : calculateExactAge(birthdate, effectiveDate);
      return age === Number(filter.age);
    }

    if (filter.mode === 'year' && filter.year != null) {
      return extractYear(effectiveDate) === Number(filter.year);
    }

    return false;
  }

  async function fetchAgeTimeline(slug) {
    const cleanSlug = normalizeSlug(slug);
    if (!cleanSlug) return null;
    if (timelineCache.has(cleanSlug)) return timelineCache.get(cleanSlug);
    if (typeof global.fetch !== 'function') return null;

    try {
      const res = await global.fetch(`/api/performers/${encodeURIComponent(cleanSlug)}/age-timeline`);
      if (!res || !res.ok) return null;
      const data = await res.json();
      if (!data || !Array.isArray(data.milestones)) return null;
      // Re-sanitize every URL client-side to enforce strict studio-only guarantee
      const safeData = {
        ...data,
        milestones: data.milestones.map((m) => ({
          ...m,
          portraitUrl: sanitizeStudioOnlyUrl(m.portraitUrl),
          fallbackCoverUrl: sanitizeStudioOnlyUrl(m.fallbackCoverUrl)
        }))
      };
      timelineCache.set(cleanSlug, safeData);
      return safeData;
    } catch (_) {
      return null;
    }
  }

  function buildSummaryText(data) {
    const list = data?.milestones || [];
    if (!list.length) return '';
    const first = list[0];
    const last = list[list.length - 1];
    const spanText = list.length === 1
      ? first.label
      : data.mode === 'age'
        ? `Ages ${first.age}–${last.age}`
        : `${first.year}–${last.year}`;
    const totalReleases = list.reduce((sum, m) => sum + (m.releaseCount || 0), 0);
    const milestoneWord = list.length === 1 ? 'milestone' : 'milestones';
    const releaseWord = totalReleases === 1 ? 'studio release' : 'studio releases';
    return `${spanText} · ${list.length} ${milestoneWord} · ${totalReleases} ${releaseWord}`;
  }

  function renderTimelineInto(container, data, options) {
    if (!container) return;
    const milestones = data?.milestones || [];
    if (milestones.length === 0) {
      container.innerHTML = '';
      container.style.display = 'none';
      return;
    }

    container.style.display = '';
    const activeFilter = options?.activeFilter || null;
    const activeKey = activeFilter ? activeFilter.key : null;
    const slug = data.slug || normalizeSlug(options?.slug);
    const headingTitle = data.mode === 'age' ? 'Age Progression' : 'Career Years';
    const resetLabel = data.mode === 'age' ? 'All Ages' : 'All Years';
    const summaryText = buildSummaryText(data);

    const nodesHtml = milestones.map((m) => {
      const isActive = activeKey === m.key;
      const portraitUrl = sanitizeStudioOnlyUrl(m.portraitUrl) || sanitizeStudioOnlyUrl(m.fallbackCoverUrl);
      const fallbackUrl = sanitizeStudioOnlyUrl(m.fallbackCoverUrl);
      const bookend = milestones.length > 1
        ? (m.isDebut ? 'Debut' : (m.isLatest ? 'Latest' : ''))
        : '';
      const countText = `${m.releaseCount} ${m.releaseCount === 1 ? 'set' : 'sets'}`;
      const caption = data.mode === 'age' && m.yearRange
        ? `${m.yearRange} · ${countText}`
        : countText;
      const numBadge = data.mode === 'age' ? String(m.age) : String(m.year);

      const isMissingPortrait = Boolean(
        m.isMissing || m.is_missing || data.isCatalogOnly || options?.isMissing || (typeof portraitUrl === 'string' && portraitUrl.startsWith('/api/itc/'))
      );

      return `
        <button
          type="button"
          class="at-node ${isActive ? 'is-active' : ''}"
          data-at-key="${escapeHtml(m.key)}"
          aria-pressed="${isActive ? 'true' : 'false'}"
          title="Filter studio releases to ${escapeHtml(m.label)} (${escapeHtml(countText)})"
        >
          <div class="at-portrait-frame ${portraitUrl ? '' : 'at-has-fallback'}">
            ${portraitUrl ? `
              <img
                src="${escapeHtml(portraitUrl)}"
                ${fallbackUrl && fallbackUrl !== portraitUrl ? `data-at-fallback="${escapeHtml(fallbackUrl)}"` : ''}
                alt="${escapeHtml(m.label)} studio portrait"
                class="at-portrait-img${isMissingPortrait ? ' is-missing' : ''}"
                loading="lazy"
                referrerpolicy="no-referrer"
              >
            ` : ''}
            <div class="at-portrait-fallback" aria-hidden="true">
              <span class="at-fallback-num">${escapeHtml(numBadge)}</span>
              <span class="at-fallback-sub">Studio Archive</span>
            </div>
            <div class="at-portrait-scrim">
              <span class="at-age-label">${escapeHtml(m.label)}</span>
              ${bookend ? `<span class="at-bookend-tag">${escapeHtml(bookend)}</span>` : ''}
            </div>
          </div>
          <div class="at-axis-row" aria-hidden="true">
            <span class="at-axis-dot"></span>
          </div>
          <div class="at-meta">${escapeHtml(caption)}</div>
        </button>
      `;
    }).join('');

    container.innerHTML = `
      <section class="age-timeline-section" aria-label="${escapeHtml(headingTitle)}">
        <div class="at-header">
          <div class="at-heading-group">
            <h2 class="at-title">${escapeHtml(headingTitle)}</h2>
            <span class="at-summary">${escapeHtml(summaryText)}</span>
          </div>
          <div class="at-controls">
            ${activeFilter ? `
              <button type="button" class="at-reset-btn" data-at-reset="1" title="Clear ${escapeHtml(activeFilter.label)} filter">
                <span>Showing ${escapeHtml(activeFilter.label)}</span>
                <span aria-hidden="true">×</span>
              </button>
            ` : ''}
            <button type="button" class="at-nav-btn" data-at-scroll="prev" aria-label="Scroll timeline left" title="Scroll left">‹</button>
            <button type="button" class="at-nav-btn" data-at-scroll="next" aria-label="Scroll timeline right" title="Scroll right">›</button>
          </div>
        </div>
        <div class="at-rail" role="group" aria-label="${escapeHtml(headingTitle)} milestones">
          ${nodesHtml}
        </div>
      </section>
    `;

    // Wire image error fallbacks (vertical portrait -> studio cover -> clean monogram)
    container.querySelectorAll('.at-portrait-img').forEach((img) => {
      img.addEventListener('error', () => {
        const fallback = sanitizeStudioOnlyUrl(img.getAttribute('data-at-fallback'));
        if (fallback && img.getAttribute('src') !== fallback) {
          img.removeAttribute('data-at-fallback');
          img.src = fallback;
          return;
        }
        const frame = img.closest('.at-portrait-frame');
        if (frame) frame.classList.add('at-has-fallback');
      });
    });

    const rail = container.querySelector('.at-rail');
    const prevBtn = container.querySelector('[data-at-scroll="prev"]');
    const nextBtn = container.querySelector('[data-at-scroll="next"]');

    const syncScrollButtons = () => {
      if (!rail || !prevBtn || !nextBtn) return;
      const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);
      const hasOverflow = maxScroll > 6;
      prevBtn.style.display = hasOverflow ? 'inline-flex' : 'none';
      nextBtn.style.display = hasOverflow ? 'inline-flex' : 'none';
      prevBtn.disabled = rail.scrollLeft <= 2;
      nextBtn.disabled = rail.scrollLeft >= maxScroll - 2;
    };

    if (rail) {
      rail.addEventListener('scroll', syncScrollButtons, { passive: true });
      setTimeout(syncScrollButtons, 50);

      // Keep active node scrolled into view without jumping page
      const activeNode = rail.querySelector('.at-node.is-active');
      if (activeNode && typeof activeNode.scrollIntoView === 'function') {
        try {
          activeNode.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
        } catch (_) {}
      }

      // Keyboard Left/Right navigation along the milestone rail
      rail.addEventListener('keydown', (ev) => {
        if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
        const nodes = Array.from(rail.querySelectorAll('.at-node'));
        const idx = nodes.indexOf(global.document?.activeElement);
        if (idx < 0) return;
        ev.preventDefault();
        const nextIdx = ev.key === 'ArrowRight'
          ? Math.min(nodes.length - 1, idx + 1)
          : Math.max(0, idx - 1);
        nodes[nextIdx]?.focus();
      });
    }

    if (prevBtn && rail) {
      prevBtn.addEventListener('click', () => {
        rail.scrollBy({ left: -240, behavior: 'smooth' });
      });
    }
    if (nextBtn && rail) {
      nextBtn.addEventListener('click', () => {
        rail.scrollBy({ left: 240, behavior: 'smooth' });
      });
    }

    const applySelection = (milestoneOrNull) => {
      if (milestoneOrNull) {
        const previewUrl = sanitizeStudioOnlyUrl(milestoneOrNull.portraitUrl) ||
          sanitizeStudioOnlyUrl(milestoneOrNull.fallbackCoverUrl);
        if (previewUrl && global.DynamicPortraits && typeof global.DynamicPortraits.setPreviewOverride === 'function') {
          global.DynamicPortraits.setPreviewOverride(slug, previewUrl, milestoneOrNull.label);
        }
      } else if (global.DynamicPortraits && typeof global.DynamicPortraits.clearPreviewOverride === 'function') {
        global.DynamicPortraits.clearPreviewOverride(slug);
      }

      if (typeof options?.onSelect === 'function') {
        options.onSelect(milestoneOrNull);
      }
    };

    const resetBtn = container.querySelector('[data-at-reset]');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => applySelection(null));
    }

    container.querySelectorAll('.at-node').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-at-key');
        const matched = milestones.find((m) => m.key === key) || null;
        if (!matched) return;
        const nextFilter = activeKey === matched.key ? null : matched;
        applySelection(nextFilter);
      });
    });

    // Re-apply hero preview override if an age filter is already active after re-render
    if (activeFilter) {
      const activeMilestone = milestones.find((m) => m.key === activeFilter.key) || activeFilter;
      const previewUrl = sanitizeStudioOnlyUrl(activeMilestone.portraitUrl) ||
        sanitizeStudioOnlyUrl(activeMilestone.fallbackCoverUrl);
      if (previewUrl && global.DynamicPortraits && typeof global.DynamicPortraits.setPreviewOverride === 'function') {
        global.DynamicPortraits.setPreviewOverride(slug, previewUrl, activeMilestone.label);
      }
    }
  }

  function mount(containerOrId, model, options = {}) {
    if (!global.document || !model) return;
    const container = typeof containerOrId === 'string'
      ? global.document.getElementById(containerOrId)
      : containerOrId;
    if (!container) return;

    const token = ++activeMountToken;
    const slug = normalizeSlug(model.slug || model.name);

    // 1. Zero-latency first paint from already-loaded local + missing sets
    const seedData = buildLocalMilestones(model, options.ownedSets || model.sets || [], options.missingSets || []);
    renderTimelineInto(container, seedData, { ...options, slug });

    // 2. Hydrate authoritative server studio-only milestones (with local vertical stills + exact recorded shoot ages)
    if (slug) {
      fetchAgeTimeline(slug).then((serverData) => {
        if (token !== activeMountToken) return;
        if (!serverData || !Array.isArray(serverData.milestones) || serverData.milestones.length === 0) return;
        renderTimelineInto(container, serverData, { ...options, slug });
      });
    }
  }

  function clearCache(slug) {
    if (slug) timelineCache.delete(normalizeSlug(slug));
    else timelineCache.clear();
  }

  const api = {
    version: '1.0.0',
    sanitizeStudioOnlyUrl,
    calculateExactAge,
    buildLocalMilestones,
    matchesAgeFilter,
    fetchAgeTimeline,
    mount,
    clearCache
  };

  global.AgeTimeline = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
