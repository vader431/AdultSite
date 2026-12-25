/**
 * Studio Archive — Upcoming Releases Countdown & Carousel Module
 * Extracted from core/client/js/app.js for modular maintainability.
 */

/**
 * Calculates live ticking countdown components for a target release date/timestamp
 * Pairs releaseDate (YYYY-MM-DD) with the configured studio drop hour (default 00:00:00 UTC)
 * and formats according to countdown configuration (units, colons, short, cardCountdownScope, countdownEnabled).
 */
function formatLiveCountdown(targetTimestamp, releaseDateStr = null, isNextImminent = false, customCfg = null) {
  const cfg = customCfg || window._activeUpcomingConfig || (window._upcomingCarouselState && window._upcomingCarouselState.config) || {};
  const countdownEnabled = cfg.countdownEnabled !== false;
  const format = cfg.countdownFormat || 'units';
  const cardScope = cfg.cardCountdownScope || 'all';

  let ts = typeof targetTimestamp === 'string' ? parseInt(targetTimestamp, 10) : targetTimestamp;
  if ((!ts || isNaN(ts)) && releaseDateStr) {
    const parts = String(releaseDateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (parts) ts = Date.parse(`${parts[1]}-${parts[2]}-${parts[3]}T00:00:00Z`);
    else ts = new Date(releaseDateStr).getTime();
  }
  if (!ts || isNaN(ts)) {
    return {
      text: 'Coming Soon',
      fullText: 'Coming Soon',
      headerClockText: 'Coming Soon',
      badgeClass: '',
      diffMs: null,
      isPast: false,
      isToday: false,
      isReleasingNow: false,
      isImminent: false
    };
  }

  const now = Date.now();
  const diffMs = ts - now;

  // Zero-State Transition: when timer hits 00:00:00 (or is within the 24h drop window)
  if (diffMs <= 0) {
    if (diffMs > -86400000) {
      return {
        text: '🎉 RELEASING NOW',
        fullText: '🎉 RELEASING NOW',
        headerClockText: '🎉 RELEASING NOW',
        badgeClass: 'today',
        diffMs,
        isPast: false,
        isToday: true,
        isReleasingNow: true,
        isImminent: true,
        days: 0, hours: 0, minutes: 0, seconds: 0
      };
    }
    return {
      text: '✓ JUST RELEASED',
      fullText: '✓ Released',
      headerClockText: '✓ Released',
      badgeClass: 'released',
      diffMs,
      isPast: true,
      isToday: false,
      isReleasingNow: false,
      isImminent: false,
      days: 0, hours: 0, minutes: 0, seconds: 0
    };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = n => String(n).padStart(2, '0');

  let clockStr = '';
  if (format === 'colons') {
    clockStr = days > 0
      ? `${pad(days)}:${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  } else if (format === 'short') {
    clockStr = days > 0
      ? `${pad(days)}d ${pad(hours)}h ${pad(minutes)}m`
      : `${pad(hours)}h ${pad(minutes)}m`;
  } else {
    clockStr = days > 0
      ? `${pad(days)}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
      : `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  }

  const headerClockText = clockStr;

  // Determine whether this card should display a live ticking clock or static day count
  const useStaticBadge = !countdownEnabled ||
    cardScope === 'static' ||
    (cardScope === 'next_only' && !isNextImminent) ||
    (cardScope === 'imminent_5d' && days > 5 && !isNextImminent);

  if (useStaticBadge) {
    const calendarDays = Math.max(1, Math.ceil(diffMs / 86400000));
    if (days === 0) {
      return {
        text: '⚡ RELEASING TODAY',
        fullText: clockStr,
        headerClockText,
        badgeClass: 'today',
        diffMs,
        isPast: false,
        isToday: true,
        isReleasingNow: false,
        isImminent: true,
        days, hours, minutes, seconds
      };
    } else if (calendarDays === 1) {
      return {
        text: '⚡ TOMORROW',
        fullText: clockStr,
        headerClockText,
        badgeClass: 'tomorrow',
        diffMs,
        isPast: false,
        isToday: false,
        isReleasingNow: false,
        isImminent: true,
        days, hours, minutes, seconds
      };
    } else if (calendarDays <= 5) {
      return {
        text: `🔥 IN ${calendarDays} DAYS`,
        fullText: clockStr,
        headerClockText,
        badgeClass: 'soon',
        diffMs,
        isPast: false,
        isToday: false,
        isReleasingNow: false,
        isImminent: true,
        days, hours, minutes, seconds
      };
    } else {
      return {
        text: `🗓️ IN ${calendarDays} DAYS`,
        fullText: clockStr,
        headerClockText,
        badgeClass: '',
        diffMs,
        isPast: false,
        isToday: false,
        isReleasingNow: false,
        isImminent: false,
        days, hours, minutes, seconds
      };
    }
  }

  if (days === 0) {
    return {
      text: `⏱️ ${clockStr}`,
      fullText: clockStr,
      headerClockText,
      badgeClass: 'today',
      diffMs,
      isPast: false,
      isToday: true,
      isReleasingNow: false,
      isImminent: true,
      days, hours, minutes, seconds
    };
  } else if (days === 1) {
    return {
      text: `⚡ ${clockStr}`,
      fullText: clockStr,
      headerClockText,
      badgeClass: 'tomorrow',
      diffMs,
      isPast: false,
      isToday: false,
      isReleasingNow: false,
      isImminent: true,
      days, hours, minutes, seconds
    };
  } else if (days <= 5 || isNextImminent) {
    return {
      text: `⏱️ ${clockStr}`,
      fullText: clockStr,
      headerClockText,
      badgeClass: 'soon',
      diffMs,
      isPast: false,
      isToday: false,
      isReleasingNow: false,
      isImminent: true,
      days, hours, minutes, seconds
    };
  } else {
    return {
      text: `🗓️ ${clockStr}`,
      fullText: clockStr,
      headerClockText,
      badgeClass: '',
      diffMs,
      isPast: false,
      isToday: false,
      isReleasingNow: false,
      isImminent: false,
      days, hours, minutes, seconds
    };
  }
}

/**
 * Selects the primary release for the Header Countdown Pill:
 * Prioritizes the next imminent future countdown (targetTimestamp > Date.now()),
 * or falls back to a release dropping today.
 */
function pickHeaderCountdownRelease(upcomingReleases = []) {
  if (!Array.isArray(upcomingReleases) || upcomingReleases.length === 0) return null;
  const now = Date.now();
  const nextFuture = upcomingReleases.find(r => {
    const ts = r.targetTimestamp || (r.releaseDate ? Date.parse(`${r.releaseDate}T00:00:00Z`) : 0);
    return ts > now;
  });
  if (nextFuture) return nextFuture;
  const releasingToday = upcomingReleases.find(r => {
    const ts = r.targetTimestamp || (r.releaseDate ? Date.parse(`${r.releaseDate}T00:00:00Z`) : 0);
    return (ts - now) <= 0 && (ts - now) > -86400000;
  });
  return releasingToday || upcomingReleases[0];
}

/**
 * Renders the full Upcoming Releases section wrapper (supports both populated track & Vault-Only empty state)
 */
function renderUpcomingSectionHtml(upcomingData = {}) {
  const upcomingReleases = Array.isArray(upcomingData.releases) ? upcomingData.releases : [];
  const upcomingConfig = upcomingData.config || window._activeUpcomingConfig || {};
  window._activeUpcomingConfig = { ...(window._activeUpcomingConfig || {}), ...upcomingConfig };

  const savedMonoPref = localStorage.getItem('itc_upcoming_monochrome');
  const isCatalogMono = typeof document !== 'undefined' && document.body && document.body.classList.contains('catalog-monochrome-mode');
  const monochromeCovers = upcomingConfig.monochromeCovers !== undefined
    ? Boolean(upcomingConfig.monochromeCovers)
    : (savedMonoPref !== null ? savedMonoPref === 'true' : Boolean(isCatalogMono));

  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('upcoming-monochrome-active', monochromeCovers);
  }

  const totalScraped = upcomingData.totalScraped || upcomingReleases.length;
  const vaultMatchCount = upcomingData.vaultMatchCount !== undefined
    ? upcomingData.vaultMatchCount
    : upcomingReleases.filter(r => r.in_archive).length;
  const isVaultOnly = Boolean(upcomingConfig.showOnlyVaultPerformers);
  const isAutoPlay = upcomingConfig.autoAdvance !== false;
  const speedSec = upcomingConfig.autoAdvanceSpeed || 5;
  const showHeaderCountdown = upcomingConfig.showHeaderCountdown !== false && upcomingConfig.countdownEnabled !== false;

  const headerTargetRelease = pickHeaderCountdownRelease(upcomingReleases);
  const headerCountdown = headerTargetRelease
    ? formatLiveCountdown(headerTargetRelease.targetTimestamp, headerTargetRelease.releaseDate, true, upcomingConfig)
    : null;
  const nextImminentId = headerTargetRelease ? headerTargetRelease.id : null;

  return `
    <section class="upcoming-carousel-section ${monochromeCovers ? 'is-monochrome' : ''}" id="upcomingSection">
      <div class="section-header upcoming-header">
        <div class="upcoming-title-group">
          <div class="upcoming-badge-pill">
            <span class="pulsing-dot"></span>
            <span>COMING SOON</span>
          </div>
          <h2 class="section-title">
            Upcoming Releases
            <span class="section-count">${isVaultOnly ? `Vault Performers (${upcomingReleases.length})` : `InTheCrack Schedule (${upcomingReleases.length})`}</span>
          </h2>
          ${showHeaderCountdown && headerTargetRelease && headerCountdown ? `
            <div class="upcoming-live-timer-pill" id="upcomingHeaderCountdownPill"
                 data-target-ts="${headerTargetRelease.targetTimestamp || ''}"
                 data-release-date="${escapeHtml(headerTargetRelease.releaseDate || '')}"
                 data-set-id="${escapeHtml(headerTargetRelease.id)}"
                 data-set-title="${escapeHtml(headerTargetRelease.title || '')}"
                 title="Live Studio Drop Countdown (${upcomingConfig.dropTimezoneMode === 'local' ? 'Local Drop' : `${String(upcomingConfig.dropHourUtc ?? 0).padStart(2, '0')}:00 UTC`})">
              <span class="timer-flame">⏱️</span>
              <span class="timer-sub">Next Release:</span>
              <span class="timer-model" id="upcomingHeaderTimerModel">${escapeHtml(headerTargetRelease.title)} (#${escapeHtml(headerTargetRelease.id)})</span>
              <span class="timer-sep" id="upcomingHeaderTimerSep">${headerCountdown.isReleasingNow ? '•' : 'in'}</span>
              <span class="timer-digits" id="upcomingHeaderTimerDigits">${escapeHtml(headerCountdown.headerClockText)}</span>
            </div>
          ` : ''}
        </div>

        <div class="upcoming-controls">
          <div class="upcoming-scope-pills" role="group" aria-label="Upcoming Releases Filter">
            <button type="button" class="upcoming-scope-pill ${!isVaultOnly ? 'active' : ''}" onclick="toggleUpcomingVaultOnly(false, event)" title="Show all scheduled InTheCrack drops">
              All Drops <span class="upcoming-pill-num">${totalScraped}</span>
            </button>
            <button type="button" class="upcoming-scope-pill ${isVaultOnly ? 'active' : ''}" onclick="toggleUpcomingVaultOnly(true, event)" title="Show only upcoming drops from performers already in your local vault">
              ★ In Vault <span class="upcoming-pill-num">${vaultMatchCount}</span>
            </button>
          </div>

          ${upcomingReleases.length > 0 ? `
            <div class="upcoming-nav-group">
              <button type="button" class="upcoming-nav-btn" id="upcomingPrevBtn" title="Previous Slide (Left Arrow)" aria-label="Previous">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"></polyline></svg>
              </button>
              <div class="upcoming-counter" id="upcomingCounter">1–${Math.min(4, upcomingReleases.length)} of ${upcomingReleases.length}</div>
              <button type="button" class="upcoming-nav-btn" id="upcomingNextBtn" title="Next Slide (Right Arrow)" aria-label="Next">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </button>
            </div>

            <button type="button" class="upcoming-autoplay-btn ${isAutoPlay ? 'active' : ''}" id="upcomingAutoPlayBtn" data-autoplay="${isAutoPlay ? 'true' : 'false'}" onclick="toggleUpcomingAutoPlay(event)" title="${isAutoPlay ? `Auto-Advancing every ${speedSec}s (Click to Pause)` : 'Auto-Advance Paused (Click to Resume)'}">
              <span class="autoplay-icon">${isAutoPlay ? '⏸' : '▶'}</span>
              <span class="autoplay-label">${isAutoPlay ? `${speedSec}s` : 'Paused'}</span>
            </button>
          ` : ''}

          <button type="button" class="upcoming-refresh-btn" id="upcomingRefreshBtn" onclick="handleRefreshUpcoming(event)" title="Refresh Live Schedule from InTheCrack">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
          </button>
        </div>
      </div>

      ${upcomingReleases.length > 0 ? `
        <div class="upcoming-carousel-viewport" id="upcomingViewport">
          <div class="upcoming-track" id="upcomingTrack">
            ${upcomingReleases.map((item, idx) => createUpcomingCardHtml(item, idx, item.id === nextImminentId)).join('')}
          </div>
        </div>

        <!-- Carousel Pagination Dots -->
        <div class="upcoming-dots" id="upcomingDots"></div>
      ` : `
        <div class="upcoming-empty-state">
          <div class="upcoming-empty-icon">🗓️</div>
          <div class="upcoming-empty-text">
            <strong>No upcoming drops match your "In Vault Performers Only" filter</strong>
            <span>There are currently ${totalScraped} scheduled studio releases queued on InTheCrack featuring new or unindexed performers.</span>
          </div>
          <button type="button" class="btn-primary" style="padding:8px 16px; font-size:12.5px;" onclick="toggleUpcomingVaultOnly(false, event)">
            Show All ${totalScraped} Scheduled Drops
          </button>
        </div>
      `}
    </section>
  `;
}

/**
 * Updates #upcomingSection in-place without reloading the entire Home page
 */
function updateUpcomingSectionDOM(upcomingData) {
  const existingSection = document.getElementById('upcomingSection');
  if (!existingSection) {
    if (state.currentRoute === '/' || state.currentRoute === '') {
      handleRoute();
    }
    return;
  }
  const newHtml = renderUpcomingSectionHtml(upcomingData);
  const wrapper = document.createElement('div');
  wrapper.innerHTML = newHtml.trim();
  const nextSection = wrapper.firstElementChild;
  if (nextSection) {
    existingSection.replaceWith(nextSection);
    const releases = Array.isArray(upcomingData.releases) ? upcomingData.releases : [];
    if (releases.length > 0) {
      initUpcomingCarousel(releases, upcomingData.config || {});
    }
  }
}

/**
 * Creates individual preview card for an upcoming scheduled release
 */
function createUpcomingCardHtml(item, idx, isNextImminent = false) {
  const liveState = formatLiveCountdown(item.targetTimestamp, item.releaseDate, isNextImminent);
  const countdownClass = liveState.badgeClass || '';
  const countdownText = liveState.text || item.countdownText || 'Coming Soon';

  const formattedDate = formatDate(item.releaseDate);
  const safeTitle = escapeHtml(item.title || `Release #${item.id}`);
  const safeImageUrl = escapeHtml(item.imageUrl || `/api/upcoming/image/${item.id}`);
  const safeRemoteUrl = escapeHtml(item.remoteImageUrl || `https://api.inthecrack.com/FileStore/images/coming_soon/${item.id}.jpg`);
  const safeAvatar = escapeHtml(item.model_avatar || '');

  const primaryHref = item.set_in_vault && item.set_slug
    ? `#/sets/${encodeURIComponent(item.set_slug)}`
    : (item.in_archive && item.model_slug
      ? `#/models/${encodeURIComponent(item.model_slug)}`
      : `#/sets?search=${encodeURIComponent(item.title || '')}`);

  const initials = (item.title || 'ITC')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('');

  const matchedModels = Array.isArray(item.models) && item.models.length > 0
    ? item.models
    : (item.in_archive && item.model_slug ? [{ name: item.model_name || item.title, slug: item.model_slug, country: item.model_country }] : []);

  const countryFlagHtml = item.model_country && typeof getCountryFlagImg === 'function'
    ? `<span class="upcoming-country-flag" title="${escapeHtml(item.model_country)}">${getCountryFlagImg(item.model_country, '16x12')}</span>`
    : '';

  return `
    <div class="upcoming-card upcoming-card-enter" data-idx="${idx}" data-set-id="${escapeHtml(item.id)}" style="--upcoming-idx: ${idx};" onanimationend="this.classList.remove('upcoming-card-enter')">
      <a href="${primaryHref}" class="upcoming-thumb-container" title="${safeTitle} — Set #${escapeHtml(item.id)} (${escapeHtml(formattedDate)})">
        <div class="upcoming-thumb-ambient" style="background-image: url('${safeImageUrl}');"></div>
        <img 
          src="${safeImageUrl}" 
          alt="${safeTitle}" 
          class="upcoming-thumb" 
          loading="lazy"
          onload="handleUpcomingThumbLoad(this)"
          onerror="handleUpcomingThumbError(this, '${safeRemoteUrl}', '${safeAvatar}')"
        >
        <div class="upcoming-thumb-fallback">
          <div class="upcoming-fallback-initials">${escapeHtml(initials)}</div>
          <div class="upcoming-fallback-sub">STUDIO TEASER #${escapeHtml(item.id)}</div>
        </div>
        <div class="upcoming-thumb-overlay"></div>
        <div class="upcoming-set-badge">SET #${escapeHtml(item.id)}</div>
        <div class="upcoming-countdown-badge ${countdownClass}"
             data-target-ts="${item.targetTimestamp || ''}"
             data-release-date="${escapeHtml(item.releaseDate || '')}"
             data-set-id="${escapeHtml(item.id)}"
             data-set-title="${safeTitle}"
             data-set-in-vault="${item.set_in_vault ? 'true' : 'false'}"
             data-imminent="${isNextImminent ? 'true' : 'false'}"
             data-countdown-state="${liveState.isReleasingNow ? 'releasing_now' : (liveState.isPast ? 'released' : 'counting')}"
             data-was-future="${liveState.diffMs !== null && liveState.diffMs > 0 ? 'true' : 'false'}">
          ${escapeHtml(countdownText)}
        </div>
      </a>

      <div class="upcoming-card-body">
        <div class="upcoming-card-meta">
          <div class="upcoming-model-header-row">
            <h3 class="upcoming-model-name" title="${safeTitle}">
              ${matchedModels.length > 0
                ? matchedModels.map(m => `<a href="#/models/${encodeURIComponent(m.slug)}" class="upcoming-model-link">${escapeHtml(m.name)}</a>`).join('<span class="card-model-sep"> &amp; </span>')
                : `<a href="${primaryHref}" class="upcoming-model-link">${safeTitle}</a>`
              }
            </h3>
            ${countryFlagHtml}
          </div>
          <div class="upcoming-date-row">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="upcoming-cal-icon">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            <span class="upcoming-date-val">${escapeHtml(formattedDate)}</span>
          </div>
        </div>

        <div class="upcoming-card-status" id="upcomingStatusChip_${escapeHtml(item.id)}">
          ${item.set_in_vault ? `
            <div class="upcoming-archive-chip in-vault">
              <span class="chip-dot"></span>
              <span>✓ Release Archived in Vault</span>
            </div>
          ` : item.in_archive ? `
            <div class="upcoming-archive-chip in-vault">
              <span class="chip-dot"></span>
              <span>⭐ In Vault: ${item.model_sets} ${item.model_sets === 1 ? 'Release' : 'Releases'}${item.model_rating ? ` • ★ ${Number(item.model_rating).toFixed(2)}` : ''}</span>
            </div>
          ` : `
            <div class="upcoming-archive-chip new-model">
              <span>✨ Debut Performer Drop</span>
            </div>
          `}
        </div>

        <div class="upcoming-actions-row" id="upcomingActionsRow_${escapeHtml(item.id)}">
          ${item.set_in_vault && item.set_slug ? `
            <a href="#/sets/${encodeURIComponent(item.set_slug)}" class="upcoming-card-btn primary">
              🎬 Open Release
            </a>
          ` : item.in_archive && item.model_slug ? `
            <a href="#/models/${encodeURIComponent(item.model_slug)}" class="upcoming-card-btn primary">
              👑 Performer Profile
            </a>
            <a href="#/sets?search=${encodeURIComponent(item.title)}" class="upcoming-card-btn secondary" title="Search Vault Sets for ${safeTitle}">
              🔍 Sets
            </a>
          ` : `
            <a href="#/sets?search=${encodeURIComponent(item.title)}" class="upcoming-card-btn primary" title="Search Vault Archive for ${safeTitle}">
              🔍 Search Vault
            </a>
          `}
          <a href="https://inthecrack.com/collection/${encodeURIComponent(item.id)}" target="_blank" rel="noopener noreferrer" class="upcoming-card-btn secondary upcoming-ext-btn" title="View Set #${escapeHtml(item.id)} on InTheCrack.com">
            ↗
          </a>
        </div>
      </div>
    </div>
  `;
}

/**
 * Zero-State Transition & Automatic Background Media Scan Mechanism:
 * Detects when an upcoming release countdown hits 00:00:00, changes badge text to '🎉 RELEASING NOW',
 * and triggers an automatic background scan of local media directories to see if the new set has been detected.
 */
const _zeroStateCheckedIds = new Set();
const _zeroStateScanningIds = new Set();

window.triggerUpcomingZeroStateScan = async function(setId, setTitle = '', badgeEl = null, manualRetry = false) {
  const key = String(setId || '');
  if (!key || _zeroStateScanningIds.has(key)) return;
  if (!manualRetry && _zeroStateCheckedIds.has(key)) return;

  _zeroStateCheckedIds.add(key);
  _zeroStateScanningIds.add(key);

  if (badgeEl) {
    badgeEl.textContent = '🎉 RELEASING NOW';
    badgeEl.className = 'upcoming-countdown-badge today';
    badgeEl.setAttribute('data-countdown-state', 'releasing_now');
  }

  const statusChipEl = document.getElementById(`upcomingStatusChip_${key}`);
  if (statusChipEl) {
    statusChipEl.innerHTML = `
      <div class="upcoming-archive-chip in-vault" style="border-color:rgba(56,189,248,0.45); background:rgba(56,189,248,0.12); color:var(--accent-cyan);">
        <span class="chip-dot" style="background:var(--accent-cyan); box-shadow:0 0 8px var(--accent-cyan);"></span>
        <span>🔍 Scanning local media directories for #${escapeHtml(key)}...</span>
      </div>
    `;
  }

  try {
    if (manualRetry) {
      showToast(`🔍 Scanning local media directories for Set #${key} (${setTitle || 'New Drop'})...`);
    } else {
      showToast(`🎉 Set #${key} (${setTitle || 'New Drop'}) hit 00:00:00! Scanning local media directories...`);
    }

    const scanRes = await API.checkUpcomingReleaseScan(key, setTitle);
    const detectedSet = scanRes && scanRes.detected && scanRes.set ? scanRes.set : null;
    const releaseObj = scanRes && scanRes.release ? scanRes.release : null;
    const isNowInVault = Boolean(detectedSet || (releaseObj && releaseObj.set_in_vault));
    const resolvedSlug = (detectedSet && detectedSet.slug) || (releaseObj && releaseObj.set_slug) || null;

    if (isNowInVault) {
      if (badgeEl) {
        badgeEl.setAttribute('data-set-in-vault', 'true');
      }
      const cardEl = document.querySelector(`.upcoming-card[data-set-id="${CSS.escape(key)}"]`);
      if (cardEl && resolvedSlug) {
        const thumbLink = cardEl.querySelector('.upcoming-thumb-container');
        if (thumbLink) thumbLink.setAttribute('href', `#/sets/${encodeURIComponent(resolvedSlug)}`);
      }
      if (statusChipEl) {
        statusChipEl.innerHTML = `
          <div class="upcoming-archive-chip in-vault">
            <span class="chip-dot"></span>
            <span>✓ Detected in Local Media &amp; Archived in Vault</span>
          </div>
        `;
      }
      const actionsRowEl = document.getElementById(`upcomingActionsRow_${key}`);
      if (actionsRowEl && resolvedSlug) {
        actionsRowEl.innerHTML = `
          <a href="#/sets/${encodeURIComponent(resolvedSlug)}" class="upcoming-card-btn primary">
            🎬 Open Release
          </a>
          <a href="https://inthecrack.com/collection/${encodeURIComponent(key)}" target="_blank" rel="noopener noreferrer" class="upcoming-card-btn secondary upcoming-ext-btn" title="View Set #${escapeHtml(key)} on InTheCrack.com">
            ↗
          </a>
        `;
      }
      if (window._upcomingCarouselState && Array.isArray(window._upcomingCarouselState.releases)) {
        const memItem = window._upcomingCarouselState.releases.find(r => String(r.id) === key);
        if (memItem) {
          memItem.set_in_vault = true;
          if (resolvedSlug) memItem.set_slug = resolvedSlug;
        }
      }
      showToast(`✓ Set #${key} (${setTitle}) detected in local media directories and indexed!`);
    } else {
      // Not yet found in local media folders; show status & allow re-scan or auto-retry
      if (statusChipEl) {
        const inArchivePerformer = releaseObj && releaseObj.in_archive;
        statusChipEl.innerHTML = `
          <div class="upcoming-archive-chip ${inArchivePerformer ? 'in-vault' : 'new-model'}"
               style="cursor:pointer;"
               title="Click to re-scan local media directories for Set #${escapeHtml(key)}"
               onclick="window.triggerUpcomingZeroStateScan('${escapeHtml(key)}', '${escapeHtml(setTitle)}', null, true)">
            <span class="chip-dot"></span>
            <span>📡 Local Media Scanned • Awaiting #${escapeHtml(key)} Folder (Click to Re-Scan)</span>
          </div>
        `;
      }
    }
  } catch (err) {
    console.warn('[Upcoming] Zero-state local media directory scan warning:', err.message);
  } finally {
    _zeroStateScanningIds.delete(key);
  }
};

/**
 * Interactive controller for Upcoming Releases Carousel
 * Supports responsive visible counts, sliding transitions, drag/touch gestures,
 * navigation buttons, dot indicators, pause-on-hover auto-advance, and live 1-second countdown ticker.
 */
let upcomingCarouselTimer = null;
let upcomingLiveClockTimer = null;
let upcomingCleanupFns = [];

function cleanupUpcomingCarousel() {
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.remove('upcoming-monochrome-active');
  }
  if (upcomingCarouselTimer) {
    clearInterval(upcomingCarouselTimer);
    upcomingCarouselTimer = null;
  }
  if (upcomingLiveClockTimer) {
    clearInterval(upcomingLiveClockTimer);
    upcomingLiveClockTimer = null;
  }
  if (upcomingCleanupFns.length > 0) {
    upcomingCleanupFns.forEach(fn => {
      try { fn(); } catch (e) {}
    });
    upcomingCleanupFns = [];
  }
}

function initUpcomingCarousel(releases, config = {}, initialIndex = 0) {
  cleanupUpcomingCarousel();

  window._activeUpcomingConfig = { ...(window._activeUpcomingConfig || {}), ...config };

  const savedMonoPref = localStorage.getItem('itc_upcoming_monochrome');
  const isCatalogMono = typeof document !== 'undefined' && document.body && document.body.classList.contains('catalog-monochrome-mode');
  const monochromeCovers = window._activeUpcomingConfig.monochromeCovers !== undefined
    ? Boolean(window._activeUpcomingConfig.monochromeCovers)
    : (savedMonoPref !== null ? savedMonoPref === 'true' : Boolean(isCatalogMono));

  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('upcoming-monochrome-active', monochromeCovers);
  }
  const sectionEl = document.getElementById('upcomingSection');
  if (sectionEl) {
    sectionEl.classList.toggle('is-monochrome', monochromeCovers);
  }

  const viewport = document.getElementById('upcomingViewport');
  const track = document.getElementById('upcomingTrack');
  const prevBtn = document.getElementById('upcomingPrevBtn');
  const nextBtn = document.getElementById('upcomingNextBtn');
  const counter = document.getElementById('upcomingCounter');
  const dotsContainer = document.getElementById('upcomingDots');

  if (!viewport || !track || releases.length === 0) return;

  // Live 1-Second State-Check & Countdown Ticker for Header Countdown Pill & Card Countdown Badges
  const tickUpcomingCountdowns = () => {
    if (!document.body.contains(track)) {
      if (upcomingLiveClockTimer) {
        clearInterval(upcomingLiveClockTimer);
        upcomingLiveClockTimer = null;
      }
      return;
    }

    const activeCfg = window._activeUpcomingConfig || config || {};
    const autoScanOnZero = activeCfg.autoScanOnZero !== false;

    // 1. Evaluate state-check & update all card countdown badges
    const badges = track.querySelectorAll('.upcoming-countdown-badge[data-target-ts]');
    badges.forEach(badge => {
      const ts = parseInt(badge.getAttribute('data-target-ts'), 10);
      const relDate = badge.getAttribute('data-release-date') || '';
      const isImminent = badge.getAttribute('data-imminent') === 'true';
      const wasFuture = badge.getAttribute('data-was-future') === 'true';
      const prevState = badge.getAttribute('data-countdown-state') || 'counting';
      const setInVault = badge.getAttribute('data-set-in-vault') === 'true';
      const setId = badge.getAttribute('data-set-id');
      const setTitle = badge.getAttribute('data-set-title') || '';

      const live = formatLiveCountdown(ts, relDate, isImminent, activeCfg);
      const nextState = live.isReleasingNow ? 'releasing_now' : (live.isPast ? 'released' : 'counting');

      // When countdown hits 00:00:00 (or is in Releasing Now zero-state), enforce '🎉 RELEASING NOW'
      const nextBadgeText = live.isReleasingNow ? '🎉 RELEASING NOW' : live.text;
      if (badge.textContent.trim() !== nextBadgeText) {
        badge.textContent = nextBadgeText;
      }
      badge.className = `upcoming-countdown-badge ${live.badgeClass || ''}`.trim();
      badge.setAttribute('data-countdown-state', nextState);

      // State-check trigger:
      // 1) Countdown just crossed 00:00:00 (from future/counting -> releasing_now), OR
      // 2) Release is currently in 'releasing_now' state, not yet in vault, and hasn't been background-scanned this session
      const hitZeroTransition = (wasFuture || prevState === 'counting') && live.isReleasingNow;
      const needsInitialZeroStateScan = live.isReleasingNow && !setInVault && !_zeroStateCheckedIds.has(String(setId));

      if ((hitZeroTransition || needsInitialZeroStateScan) && autoScanOnZero) {
        badge.setAttribute('data-was-future', 'false');
        window.triggerUpcomingZeroStateScan(setId, setTitle, badge, false);
      }
    });

    // 2. Update Header Countdown Pill & Settings Preview Pill
    const headerPill = document.getElementById('upcomingHeaderCountdownPill');
    if (headerPill) {
      const targetRel = pickHeaderCountdownRelease(releases);
      if (targetRel) {
        const liveHeader = formatLiveCountdown(targetRel.targetTimestamp, targetRel.releaseDate, true, activeCfg);
        const modelEl = document.getElementById('upcomingHeaderTimerModel');
        const sepEl = document.getElementById('upcomingHeaderTimerSep');
        const digitsEl = document.getElementById('upcomingHeaderTimerDigits');

        const expectedModel = `${targetRel.title} (#${targetRel.id})`;
        if (modelEl && modelEl.textContent !== expectedModel) {
          modelEl.textContent = expectedModel;
        }
        if (sepEl) {
          sepEl.textContent = liveHeader.isReleasingNow ? '•' : 'in';
        }
        const headerText = liveHeader.isReleasingNow ? '🎉 RELEASING NOW' : liveHeader.headerClockText;
        if (digitsEl && digitsEl.textContent !== headerText) {
          digitsEl.textContent = headerText;
        }
      }
    }

    if (document.getElementById('upcomingCountdownPreviewPill')) {
      window.updateUpcomingSettingsPreviewPill(activeCfg);
    }
  };

  tickUpcomingCountdowns();
  upcomingLiveClockTimer = setInterval(tickUpcomingCountdowns, 1000);

  let currentIndex = initialIndex || 0;
  let isHovered = false;

  window._upcomingCarouselState = {
    releases,
    config,
    currentIndex
  };

  function getInnerViewportWidth() {
    const style = window.getComputedStyle(viewport);
    const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    return Math.max(220, (viewport.clientWidth || window.innerWidth) - padX);
  }

  function getVisibleCount() {
    const width = viewport.clientWidth || window.innerWidth;
    if (width < 580) return 1;
    if (width < 940) return 2;
    if (width < 1320) return 3;
    return 4;
  }

  function getMaxIndex() {
    const visible = getVisibleCount();
    return Math.max(0, releases.length - visible);
  }

  function getCardMetrics() {
    const visible = getVisibleCount();
    const gap = 16;
    const innerWidth = getInnerViewportWidth();
    const cardWidth = Math.max(180, (innerWidth - (gap * (visible - 1))) / visible);
    return { visible, gap, cardWidth };
  }

  function updateLayout() {
    if (!document.body.contains(viewport)) {
      cleanupUpcomingCarousel();
      return;
    }
    const { cardWidth } = getCardMetrics();

    const cards = track.querySelectorAll('.upcoming-card');
    cards.forEach(c => {
      c.style.flex = `0 0 ${cardWidth}px`;
      c.style.maxWidth = `${cardWidth}px`;
    });

    renderDots();
    updatePosition();
  }

  function renderDots() {
    if (!dotsContainer) return;
    const maxIdx = getMaxIndex();
    const dotCount = maxIdx + 1;
    if (dotCount <= 1) {
      dotsContainer.innerHTML = '';
      return;
    }

    let dotsHtml = '';
    for (let i = 0; i <= maxIdx; i++) {
      dotsHtml += `<button type="button" class="upcoming-dot ${i === currentIndex ? 'active' : ''}" data-idx="${i}" title="Go to slide ${i + 1}" aria-label="Slide ${i + 1}"></button>`;
    }
    dotsContainer.innerHTML = dotsHtml;

    dotsContainer.querySelectorAll('.upcoming-dot').forEach(btn => {
      btn.addEventListener('click', (e) => {
        currentIndex = parseInt(e.currentTarget.dataset.idx, 10) || 0;
        updatePosition();
      });
    });
  }

  function updatePosition() {
    const maxIdx = getMaxIndex();
    if (currentIndex > maxIdx) currentIndex = maxIdx;
    if (currentIndex < 0) currentIndex = 0;

    if (window._upcomingCarouselState) {
      window._upcomingCarouselState.currentIndex = currentIndex;
    }

    const { visible, gap, cardWidth } = getCardMetrics();
    const offset = Math.round(currentIndex * (cardWidth + gap));

    track.style.transform = `translate3d(-${offset}px, 0, 0)`;

    // Update counter
    if (counter) {
      const start = currentIndex + 1;
      const end = Math.min(currentIndex + visible, releases.length);
      counter.textContent = `${start}–${end} of ${releases.length}`;
    }

    // Only disable prev/next when all cards fit in a single viewport (maxIdx === 0);
    // otherwise allow seamless looping at ends
    if (prevBtn) prevBtn.disabled = maxIdx === 0;
    if (nextBtn) nextBtn.disabled = maxIdx === 0;

    // Update dots
    if (dotsContainer) {
      dotsContainer.querySelectorAll('.upcoming-dot').forEach((d, idx) => {
        d.classList.toggle('active', idx === currentIndex);
      });
    }
  }

  function nextSlide() {
    const maxIdx = getMaxIndex();
    if (maxIdx <= 0) return;
    if (currentIndex >= maxIdx) {
      currentIndex = 0; // Loop back to start
    } else {
      currentIndex++;
    }
    updatePosition();
  }

  function prevSlide() {
    const maxIdx = getMaxIndex();
    if (maxIdx <= 0) return;
    if (currentIndex <= 0) {
      currentIndex = maxIdx; // Loop to end
    } else {
      currentIndex--;
    }
    updatePosition();
  }

  if (nextBtn) nextBtn.onclick = () => nextSlide();
  if (prevBtn) prevBtn.onclick = () => prevSlide();
  window.nextUpcomingSlide = nextSlide;
  window.prevUpcomingSlide = prevSlide;

  // Auto-advance slideshow with configurable speed and pause on hover
  const autoAdvance = config.autoAdvance !== false;
  const autoAdvanceSpeed = Math.max(2, Number(config.autoAdvanceSpeed) || 5) * 1000;

  if (autoAdvance && releases.length > getVisibleCount()) {
    upcomingCarouselTimer = setInterval(() => {
      if (!isHovered && document.visibilityState === 'visible') {
        nextSlide();
      }
    }, autoAdvanceSpeed);
  }

  viewport.onmouseenter = () => { isHovered = true; };
  viewport.onmouseleave = () => { isHovered = false; };

  // Touch Swipe & Mouse Drag Support
  let startX = 0;
  let isDragging = false;

  const onTouchStart = (e) => {
    if (e.touches && e.touches[0]) {
      startX = e.touches[0].clientX;
    }
  };
  const onTouchEnd = (e) => {
    if (e.changedTouches && e.changedTouches[0]) {
      const endX = e.changedTouches[0].clientX;
      const diff = startX - endX;
      if (Math.abs(diff) > 40) {
        if (diff > 0) nextSlide();
        else prevSlide();
      }
    }
  };
  const onMouseDown = (e) => {
    if (e.button !== 0 || e.target.closest('a') || e.target.closest('button')) return;
    startX = e.clientX;
    isDragging = true;
    track.style.cursor = 'grabbing';
  };
  const onMouseUp = (e) => {
    if (!isDragging) return;
    isDragging = false;
    track.style.cursor = '';
    const diff = startX - e.clientX;
    if (Math.abs(diff) > 50) {
      if (diff > 0) nextSlide();
      else prevSlide();
    }
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') {
      nextSlide();
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      prevSlide();
      e.preventDefault();
    }
  };

  let resizeTimeout;
  const onResize = () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(updateLayout, 80);
  };

  viewport.addEventListener('touchstart', onTouchStart, { passive: true });
  viewport.addEventListener('touchend', onTouchEnd, { passive: true });
  viewport.addEventListener('mousedown', onMouseDown);
  viewport.setAttribute('tabindex', '0');
  viewport.addEventListener('keydown', onKeyDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('resize', onResize);

  upcomingCleanupFns.push(() => {
    clearTimeout(resizeTimeout);
    viewport.removeEventListener('touchstart', onTouchStart);
    viewport.removeEventListener('touchend', onTouchEnd);
    viewport.removeEventListener('mousedown', onMouseDown);
    viewport.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('resize', onResize);
  });

  // Initial layout pass
  requestAnimationFrame(updateLayout);
  setTimeout(updateLayout, 60);
}

/**
 * Handle manual schedule refresh from InTheCrack
 */
async function handleRefreshUpcoming(event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const btn = event?.currentTarget || document.getElementById('upcomingRefreshBtn');
  if (btn) btn.classList.add('spinning');

  try {
    showToast('Syncing live upcoming schedule from InTheCrack...');
    const result = await API.refreshUpcoming();
    if (result && Array.isArray(result.releases)) {
      if (result.releases.length > 0) {
        showToast(`✓ Upcoming schedule synced! (${result.releases.length} scheduled drops)`);
      } else {
        showToast('✓ Upcoming schedule is up to date.');
      }
      if (result.config) window.syncUpcomingPrefsUI(result.config);
      if (document.getElementById('upcomingSection')) {
        updateUpcomingSectionDOM(result);
      } else if (state.currentRoute === '/' || state.currentRoute === '') {
        handleRoute();
      }
    }
  } catch (err) {
    console.error('Failed to refresh upcoming:', err);
    showToast('Could not refresh upcoming schedule: ' + err.message);
  } finally {
    if (btn) btn.classList.remove('spinning');
  }
}
