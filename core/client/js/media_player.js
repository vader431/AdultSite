/**
 * Studio Archive — Hover Video Scrubber, Preview Stills, Chapter Timeline & Exact Duration Hydration
 * Extracted from core/client/js/app.js for modular maintainability.
 */

// Instant 10-Column Official Contact Sheet & 5-Point Hover Video Scrubber
function attachScrubberEvents() {
  document.querySelectorAll('.card-media[data-has-scrubber="true"]').forEach(box => {
    if (box._scrubberAttached) return;
    box._scrubberAttached = true;

    const img = box.querySelector('.card-thumb');
    const segments = box.querySelectorAll('.si-segment');
    const slug = box.getAttribute('data-slug');
    const setNum = box.getAttribute('data-set-number');
    const originalSrc = box.getAttribute('data-cover') || (img ? (img.getAttribute('data-src') || img.src) : '');
    if (!img || !slug) return;

    let csCanvas = null;
    let csImage = null;
    let csLoaded = false;
    let csFailed = false;

    if (setNum) {
      csCanvas = document.createElement('canvas');
      csCanvas.className = 'card-cs-canvas';
      csCanvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;display:none;z-index:2;pointer-events:none;border-radius:inherit;';
      box.appendChild(csCanvas);
    }

    const preloadContactSheet = () => {
      if (!setNum || csLoaded || csFailed || csImage) return;
      csImage = new Image();
      csImage.crossOrigin = 'anonymous';
      csImage.src = `/api/itc/contactsheet/${encodeURIComponent(setNum)}/1`;
      csImage.onload = () => {
        csLoaded = true;
        if (csCanvas) {
          csCanvas.width = 320;
          csCanvas.height = 180;
        }
      };
      csImage.onerror = () => {
        csFailed = true;
      };
    };

    let webpPreloaded = false;
    const preloadWebpFrames = () => {
      if (webpPreloaded) return;
      webpPreloaded = true;
      for (let z = 0; z < 5; z++) {
        const pre = new Image();
        pre.src = `/cache/thumbs/sets/${encodeURIComponent(slug)}/scrub_${z}.webp`;
      }
    };

    box.addEventListener('mouseenter', () => {
      const pendingSrc = img.getAttribute('data-src');
      if (pendingSrc) {
        img.removeAttribute('data-src');
        img.src = pendingSrc;
        img.classList.add('loaded');
        box.classList.remove('lazy-loading');
      }
      if (setNum) preloadContactSheet();
      preloadWebpFrames();
    });

    box.addEventListener('mousemove', (e) => {
      const rect = box.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const rawPct = Math.max(0, Math.min(0.999, x / rect.width));

      const configuredSteps = parseInt(state.scrubberSteps, 10) || 10;
      const stepIdx = Math.min(configuredSteps - 1, Math.max(0, Math.floor(rawPct * configuredSteps)));
      const pct = (stepIdx + 0.5) / configuredSteps;

      const segCount = segments.length || configuredSteps;
      const activeSegIdx = Math.min(segCount - 1, Math.max(0, Math.floor(rawPct * segCount)));
      segments.forEach((seg, idx) => seg.classList.toggle('active', idx === activeSegIdx));

      // 1. If Official Contact Sheet is loaded, render instantaneous frame via Canvas
      if (csLoaded && csCanvas && csImage) {
        csCanvas.style.display = 'block';
        const cols = 10;
        const tileW = 160;
        const tileH = 90;
        const rows = Math.floor(csImage.naturalHeight / tileH) || 12;
        const totalFrames = cols * rows;
        const frameIdx = Math.min(totalFrames - 1, Math.max(0, Math.floor(pct * totalFrames)));
        const col = frameIdx % cols;
        const row = Math.floor(frameIdx / cols);

        const ctx = csCanvas.getContext('2d');
        ctx.drawImage(
          csImage,
          col * tileW + 1, row * tileH + 1, tileW - 2, tileH - 2,
          0, 0, csCanvas.width, csCanvas.height
        );
        return;
      }

      // 2. Fallback to 5-point webp
      const zone = Math.min(4, Math.max(0, Math.floor(pct * 5)));
      const scrubSrc = `/cache/thumbs/sets/${encodeURIComponent(slug)}/scrub_${zone}.webp`;
      if (img.src !== scrubSrc) {
        img.src = scrubSrc;
      }
    });

    box.addEventListener('mouseleave', () => {
      if (csCanvas) {
        csCanvas.style.display = 'none';
      }
      const targetCover = box.getAttribute('data-cover') || originalSrc;
      if (targetCover && img.src !== targetCover) {
        img.src = targetCover;
      }
      segments.forEach((seg, idx) => seg.classList.toggle('active', idx === 0));
    });

    img.addEventListener('error', function onScrubErr() {
      const fallbackCover = box.getAttribute('data-cover') || originalSrc;
      if (fallbackCover && this.src !== fallbackCover) {
        this.src = fallbackCover;
      }
    });
  });
}



// ==========================================================================
// InTheCrack Official Direct Asset Scraper & Integration Pipeline Functions
// ==========================================================================

window.loadSetPreviewStills = async function(setNumber) {
  const container = document.getElementById(`itcPreviewStillsGrid_${setNumber}`);
  if (!container) return;

  try {
    const data = await API.getItcSamples(setNumber);
    if (!data || !Array.isArray(data.samples) || data.samples.length === 0) {
      container.innerHTML = '<div style="color:var(--text-dim); font-size:12px;">No preview stills available.</div>';
      return;
    }

    const safeSetNumArg = Number.isFinite(Number(setNumber)) ? Number(setNumber) : `'${escJsArg(setNumber)}'`;
    container.innerHTML = data.samples.map(s => {
      const idxNum = Math.max(0, Number(s.index) || 0);
      const safeSampleUrl = sanitizeHtmlUrl(s.url, PLACEHOLDER_THUMB_SVG);
      const rawCdn = String(s.cdnUrl || '').trim();
      const safeCdnArg = escJsArg(/^(?:\/(?!\/)|https?:\/\/)/i.test(rawCdn) ? rawCdn : '');
      return `
      <div class="itc-preview-still-card lazy-loading" onclick="openOfficialSamplesLightbox(${safeSetNumArg}, ${Math.max(0, idxNum - 1)})" title="Preview Still #${idxNum} - Click to enlarge">
        <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${safeSampleUrl}" alt="Still #${idxNum}" class="lazy-thumb" loading="lazy" onerror="this.onerror=null; this.src='${safeCdnArg}';">
        <span class="itc-preview-still-badge">#${String(idxNum).padStart(2, '0')}</span>
      </div>
    `;
    }).join('');
    if (typeof window.initLazyImages === 'function') {
      window.initLazyImages(container);
    }
  } catch (err) {
    container.innerHTML = `<div style="color:var(--text-dim); font-size:12px;">Could not load preview stills: ${escapeHtml(err.message)}</div>`;
  }
};

window.openOfficialSamplesLightbox = async function(setNumber, startIndex = 0) {
  try {
    const data = await API.getItcSamples(setNumber);
    if (!data || !data.samples || data.samples.length === 0) {
      showToast('No official sample stills found');
      return;
    }
    const photos = data.samples.map(s => ({
      url: s.url,
      relative_path: s.url,
      thumb_path: s.url,
      title: `Set #${setNumber} - Official Studio Master Still #${s.index}`
    }));
    if (window.lightbox) {
      window.lightbox.open(photos, startIndex, `Official Studio Preview Stills #${setNumber} (15 Photos)`);
    }
  } catch (err) {
    showToast('Failed to open sample stills: ' + err.message);
  }
};

window.loadSetPlayerChapters = async function(setNumber, totalRuntime) {
  const barContainer = document.getElementById(`itcChaptersBarContainer_${setNumber}`);
  const drawerContainer = document.getElementById(`itcChaptersDrawerContainer_${setNumber}`);
  if (!barContainer && !drawerContainer) return;

  try {
    const data = await API.getItcChapters(setNumber);
    if (!data || !Array.isArray(data.clips) || data.clips.length === 0) return;

    const clips = data.clips;
    const computedClipSum = clips.reduce((acc, c) => acc + (Number(c.duration) || 0), 0);
    const dur = (Number(data.totalDuration) > 0 ? Number(data.totalDuration) : 0) || computedClipSum || Number(totalRuntime) || 0;

    // Live-patch modal, header, and visible catalog cards with exact H:MM:SS / MM:SS seconds
    if (dur > 0) {
      const exactText = formatDuration(dur);
      const modalVal = document.getElementById(`msModalRuntimeVal_${setNumber}`);
      if (modalVal) modalVal.textContent = exactText;
      const modalDesc = document.getElementById(`msModalDescRuntime_${setNumber}`);
      if (modalDesc) modalDesc.textContent = exactText;
      const hdrVal = document.getElementById(`setHeaderVideoRuntime_${setNumber}`);
      if (hdrVal) hdrVal.textContent = hdrVal.textContent.replace(/\([^)]*\)/, `(${exactText})`);
      const tabVal = document.getElementById(`colTabVideoDur_${setNumber}`);
      if (tabVal) tabVal.textContent = tabVal.textContent.replace(/•\s*.+$/, `• ${exactText}`);
      const selTitle = document.getElementById(`clipsSelectorTitle_${setNumber}`);
      if (selTitle) selTitle.textContent = selTitle.textContent.replace(/Total Runtime:\s*[^)]+/, `Total Runtime: ${exactText}`);
      if (typeof window.applyExactDurationToCards === 'function') {
        window.applyExactDurationToCards(setNumber, dur);
      }
    }

    // 1. Timeline markers
    if (barContainer && dur > 0) {
      barContainer.innerHTML = `
        <div class="itc-chapters-timeline-bar" title="Video Timeline Chapters (click to jump)">
          ${clips.map((c, idx) => {
            const startSec = Math.max(0, Number(c.startSeconds) || 0);
            const pct = Math.min(100, (startSec / dur) * 100);
            const displayLabel = formatClipLabel(c.scene || 1, c.clip || (idx + 1), clips.length);
            const displayTitle = c.title || displayLabel;
            const tooltip = displayTitle !== displayLabel ? `${displayLabel}: ${displayTitle}` : displayLabel;
            return `<div class="itc-chapter-timeline-notch" style="left:${pct}%;" data-title="${escapeHtml(tooltip)} (${escapeHtml(formatDuration(startSec))})" onclick="jumpToSceneTimestamp(${startSec})"></div>`;
          }).join('')}
        </div>
      `;
    }

    // 2. Chapters Drawer
    if (drawerContainer) {
      drawerContainer.innerHTML = `
        <div class="itc-player-chapters-drawer">
          <div class="itc-chapters-drawer-header">
            <span style="font-weight:700; font-size:14px; color:#fff; display:flex; align-items:center; gap:8px;">
              <span>📑 Official Scene Chapters (${clips.length} ${clips.length === 1 ? 'Part' : 'Parts'} • Total ${escapeHtml(formatDuration(dur))})</span>
            </span>
            <span style="font-size:12px; color:var(--text-dim);">1-Click jump to scene clip</span>
          </div>
          <div class="itc-chapters-drawer-list">
            ${clips.map((c, idx) => {
              const startSec = Math.max(0, Number(c.startSeconds) || 0);
              const displayLabel = formatClipLabel(c.scene || 1, c.clip || (idx + 1), clips.length);
              const displayTitle = c.title || displayLabel;
              const safeCsUrl = sanitizeHtmlUrl(c.contactSheetUrl, PLACEHOLDER_THUMB_SVG);
              return `
                <div class="itc-chapter-drawer-item" onclick="jumpToSceneTimestamp(${startSec})">
                  <div class="itc-chapter-cs-thumb-wrap lazy-loading">
                    <img src="${PLACEHOLDER_THUMB_SVG}" data-src="${safeCsUrl}" alt="${escapeHtml(displayLabel)}" class="lazy-thumb" loading="lazy" onerror="this.style.display='none';">
                  </div>
                  <div class="itc-chapter-info">
                    <div class="itc-chapter-info-title">
                      <span class="itc-chapter-badge">${escapeHtml(displayLabel)}</span>
                      <span class="itc-chapter-title-text">${escapeHtml(displayTitle)}</span>
                    </div>
                    ${c.description ? `<div class="itc-chapter-info-desc">${escapeHtml(c.description)}</div>` : ''}
                  </div>
                  <div class="itc-chapter-jump-btn">
                    ▶ ${escapeHtml(formatDuration(startSec))}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
      if (typeof window.initLazyImages === 'function') {
        window.initLazyImages(drawerContainer);
      }
    }
  } catch (err) {
    console.warn('[Chapters] Could not load chapters for set', setNumber, err.message);
  }
};

window.applyExactDurationToCards = function(setNumber, exactSec) {
  const num = Number(setNumber);
  const sec = Math.round(Number(exactSec) || 0);
  if (!num || sec <= 0) return;
  const formatted = formatDuration(sec);
  document.querySelectorAll(`.set-card-missing[data-set-num="${num}"]`).forEach(card => {
    card.setAttribute('data-duration-exact', '1');
    const cardViewMode = card.getAttribute('data-view-mode') || getActiveRouteMediaType() || '';
    if (cardViewMode === 'photo') return;
    const badge = card.querySelector('.card-duration:not(.card-photo-count)');
    if (badge) badge.textContent = formatted;
    const mediaEl = card.querySelector('.card-media-count-text');
    if (mediaEl) {
      mediaEl.textContent = formatted;
    }
  });
  document.querySelectorAll(`.hero-showcase-missing[data-set-num="${num}"]`).forEach(frame => {
    frame.setAttribute('data-duration-exact', '1');
    const badge = frame.querySelector('.card-duration:not(.card-photo-count)');
    if (badge) badge.textContent = formatted;
  });
  document.querySelectorAll(`[data-hero-runtime="${num}"]`).forEach(el => {
    el.textContent = `🎬 ${formatted}`;
  });
};

window._exactHydrationInFlight = new Set();
window.hydrateVisibleExactDurations = async function(rootEl) {
  if (getActiveRouteMediaType() === 'photo') return;
  const scope = rootEl || document;
  const pendingIds = [];
  scope.querySelectorAll('.set-card-missing[data-set-num][data-duration-exact="0"], .hero-showcase-missing[data-set-num][data-duration-exact="0"]').forEach(card => {
    if (card.getAttribute('data-view-mode') === 'photo') return;
    const id = parseInt(card.getAttribute('data-set-num'), 10);
    if (!Number.isFinite(id) || id <= 0) return;
    if (window._exactHydrationInFlight.has(id)) return;
    pendingIds.push(id);
  });
  const unique = Array.from(new Set(pendingIds)).slice(0, 24);
  if (unique.length === 0) return;
  unique.forEach(id => window._exactHydrationInFlight.add(id));
  try {
    const res = await fetch('/api/catalog/exact-durations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ setNumbers: unique })
    });
    if (!res.ok) return;
    const data = await res.json();
    const map = data && data.durations ? data.durations : {};
    Object.entries(map).forEach(([id, sec]) => {
      window.applyExactDurationToCards(id, sec);
    });
  } catch (_) {}
  finally {
    unique.forEach(id => window._exactHydrationInFlight.delete(id));
  }
};
