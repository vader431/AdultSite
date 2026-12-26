/**
 * StudioSites Universal Ecosystem Bar, Cross-Studio Performer Bridge,
 * Side-by-Side Biometric Silhouette Comparison Modal, and Unified Keyboard Protocol.
 */
(function () {
  if (window.__studioSitesEcosystemLoaded) return;
  window.__studioSitesEcosystemLoaded = true;

  let ecosystemData = null;
  let performersIndexCache = null;

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeHref(url) {
    const raw = String(url ?? '').trim();
    if (/^(https?:\/\/|\/|#)/i.test(raw)) return escapeHtml(raw);
    return '#';
  }

  function injectStyles() {
    if (document.getElementById('studiosites-ecosystem-styles')) return;
    const style = document.createElement('style');
    style.id = 'studiosites-ecosystem-styles';
    style.textContent = `
      /* Fix Linux WebKitGTK / GTK-3 white-on-white native <select> & <option> dropdowns */
      :root {
        color-scheme: dark;
      }
      body.theme-light,
      body.theme-fluent-light,
      body.fluent-light-resolved {
        color-scheme: light;
      }
      select,
      select.admin-select,
      select.ss-eco-select,
      select.chemistry-partner-select {
        color-scheme: dark;
        background-color: var(--ui-input-bg, #0f172a) !important;
        color: var(--ui-text, #f1f5f9) !important;
      }
      select option,
      select optgroup {
        background-color: var(--ui-surface-elevated, #0b1120) !important;
        color: var(--ui-text, #f1f5f9) !important;
      }
      select option:checked,
      select option:hover {
        background-color: var(--ui-surface-hover, #1e293b) !important;
        color: var(--ui-accent, #38bdf8) !important;
      }
      body.theme-light select,
      body.theme-light select option,
      body.theme-light select optgroup,
      body.theme-fluent-light select,
      body.theme-fluent-light select option,
      body.theme-fluent-light select optgroup,
      body.fluent-light-resolved select,
      body.fluent-light-resolved select option,
      body.fluent-light-resolved select optgroup {
        color-scheme: light;
        background-color: var(--ui-input-bg, #ffffff) !important;
        color: var(--ui-text, #0f172a) !important;
      }
      @media (prefers-color-scheme: light) {
        body.theme-fluent-system {
          color-scheme: light;
        }
        body.theme-fluent-system select,
        body.theme-fluent-system select option,
        body.theme-fluent-system select optgroup {
          color-scheme: light;
          background-color: var(--ui-input-bg, #ffffff) !important;
          color: var(--ui-text, #0f172a) !important;
        }
      }
      .ss-eco-bar {
        position: relative;
        z-index: 9990;
        background: var(--ui-surface, #10141e);
        border-bottom: 1px solid var(--ui-border, rgba(255,255,255,0.09));
        padding: 6px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        font-family: var(--ui-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
        font-size: 11.5px;
        color: var(--ui-text-muted, #cbd5e1);
        flex-wrap: nowrap;
        overflow-x: auto;
        scrollbar-width: none;
      }
      .ss-eco-bar::-webkit-scrollbar {
        display: none;
      }
      .ss-eco-left, .ss-eco-right {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: nowrap;
        white-space: nowrap;
      }
      .ss-eco-hub-badge {
        font-weight: 700;
        letter-spacing: 0.01em;
        font-size: 11px;
        padding: 2px 6px;
        border-radius: var(--ui-radius-xs, 4px);
        background: transparent;
        color: var(--ui-text-muted, #94a3b8);
        border: none;
        margin-right: 4px;
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .ss-studio-pill, .ss-eco-btn, .ss-eco-select {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        min-height: 28px;
        padding: 3px 10px;
        border-radius: var(--ui-radius-sm, 6px);
        text-decoration: none;
        color: var(--ui-text-muted, #cbd5e1);
        background: var(--ui-surface-subtle, rgba(255,255,255,0.045));
        border: 1px solid var(--ui-border, rgba(255,255,255,0.1));
        font-weight: 500;
        font-size: 11.5px;
        font-family: inherit;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
      }
      .ss-studio-pill:hover, .ss-eco-btn:hover {
        background: var(--ui-surface-hover, rgba(255,255,255,0.09));
        border-color: var(--ui-border-strong, rgba(255,255,255,0.22));
        color: var(--ui-text, #fff);
      }
      .ss-eco-btn--accent,
      .ss-studio-pill.is-current {
        background: var(--ui-accent-soft, rgba(59, 130, 246, 0.16));
        border-color: var(--ui-accent-border, rgba(96, 165, 250, 0.52));
        color: var(--ui-text, #fff);
        font-weight: 600;
      }
      .ss-eco-btn--accent:hover {
        background: var(--ui-accent, #3b82f6);
        border-color: var(--ui-accent, #3b82f6);
        color: var(--ui-accent-ink, #fff);
      }
      .ss-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #475569;
        display: inline-block;
      }
      .ss-dot.online {
        background: var(--ui-success, #10b981);
      }
      .ss-eco-select {
        background: var(--ui-input-bg, rgba(15, 23, 42, 0.92));
        color: var(--ui-text, #e2e8f0);
      }
      .ss-cross-banner {
        margin: 14px 0 18px 0;
        padding: 12px 16px;
        border-radius: var(--ui-radius-card, 10px);
        background: var(--ui-surface, rgba(15,23,42,0.72));
        border: 1px solid var(--ui-border, rgba(255,255,255,0.12));
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px;
      }
      .ss-cross-badges {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .ss-cross-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 30px;
        padding: 4px 10px;
        border-radius: var(--ui-radius-sm, 6px);
        font-size: 12px;
        font-weight: 500;
        text-decoration: none;
        color: var(--ui-text, #fff);
        background: var(--ui-surface-subtle, rgba(255,255,255,0.05));
        border: 1px solid var(--ui-border, rgba(255,255,255,0.12));
        transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
      }
      .ss-cross-pill:hover {
        border-color: var(--ui-accent-border, rgba(96, 165, 250, 0.55));
        background: var(--ui-accent-soft, rgba(59, 130, 246, 0.14));
      }
      .ss-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 999990;
        background: var(--ui-backdrop, rgba(3, 6, 12, 0.72));
        backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .ss-modal-card {
        width: 100%;
        max-width: 980px;
        max-height: 90vh;
        overflow-y: auto;
        background: var(--ui-surface-elevated, #0b0f19);
        border: 1px solid var(--ui-border-strong, rgba(255,255,255,0.14));
        border-radius: var(--ui-radius-modal, 12px);
        padding: 22px 24px;
        color: var(--ui-text, #f8fafc);
        box-shadow: var(--ui-shadow-modal, 0 18px 42px rgba(0,0,0,0.45));
        font-family: var(--ui-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
      }
    `;
    document.head.appendChild(style);
  }

  async function initEcosystemBar() {
    injectStyles();
    if (document.getElementById('ssEcosystemTopBar')) return;

    const bar = document.createElement('div');
    bar.id = 'ssEcosystemTopBar';
    bar.className = 'ss-eco-bar';
    bar.innerHTML = `
      <div class="ss-eco-left" id="ssEcoStudiosStrip">
        <span class="ss-eco-hub-badge">🌐 StudioSites Hub</span>
        <a href="http://localhost:3000" class="ss-studio-pill is-current" title="AdultSite :3000">
          <span class="ss-dot online"></span>
          <span>AdultSite</span>
          <span style="opacity:0.65; font-size:10px;">:3000</span>
        </a>
        <a href="http://localhost:3002" class="ss-studio-pill" title="MetArtArchive :3002">
          <span class="ss-dot online"></span>
          <span>MetArt</span>
          <span style="opacity:0.65; font-size:10px;">:3002</span>
        </a>
        <a href="http://localhost:3003" class="ss-studio-pill" title="TwistysArchive :3003">
          <span class="ss-dot online"></span>
          <span>Twistys</span>
          <span style="opacity:0.65; font-size:10px;">:3003</span>
        </a>
        <a href="http://localhost:3001" class="ss-studio-pill" title="DigitalDesire :3001">
          <span class="ss-dot online"></span>
          <span>DigitalDesire</span>
          <span style="opacity:0.65; font-size:10px;">:3001</span>
        </a>
      </div>
      <div class="ss-eco-right">
        <select id="ssSoloPortalsSelect" class="ss-eco-select" title="Jump to SinglePerformer Dedicated Portal (:3020–:3039)">
          <option value="">👑 Solo Portals (20)...</option>
        </select>
        <a href="/admin" target="_blank" class="ss-eco-btn ss-eco-btn--accent" id="ssBtnAdminCms" title="Open Studio CMS & Admin Portal (Quick Edit, Scanners, AI Vision, Database)">
          ⚡ Admin CMS
        </a>
        <button type="button" class="ss-eco-btn" id="ssBtnSignatureSuite" title="Open Studio Bespoke Signature Features (3 tailored modules for this vault)">
          ✨ Signature Suite
        </button>
        <button type="button" class="ss-eco-btn" id="ssBtnAiVisionStudio" title="Local LLM & Multimodal Vision Keyframe/Cover Inspector + Studio Persona Presets (Alt+V)">
          🤖 AI Vision &amp; Persona
        </button>
        <button type="button" class="ss-eco-btn" id="ssBtnBiometricCompare" title="Compare 2 Performers' Biometric Silhouettes Side-by-Side (Alt+C)">
          💃 Compare Biometrics
        </button>
        <button type="button" class="ss-eco-btn" id="ssBtnApiExplorer" title="Interactive REST API v1 Explorer (Alt+A)">
          🔍 API v1
        </button>
        <button type="button" class="ss-eco-btn" id="ssBtnBasicSetup" title="Open Basic Setup Wizard">
          ⚙️ Setup
        </button>
        <button type="button" class="ss-eco-btn" id="ssBtnShortcuts" title="Keyboard Shortcuts Cheat-Sheet (?)">
          ⌨️ ?
        </button>
      </div>
    `;
    document.body.insertBefore(bar, document.body.firstChild);

    document.getElementById('ssBtnSignatureSuite')?.addEventListener('click', () => {
      if (typeof window.openStudioSignatureSuite === 'function') {
        window.openStudioSignatureSuite(0);
      }
    });
    document.getElementById('ssBtnAiVisionStudio')?.addEventListener('click', () => window.openAiVisionStudioModal());
    document.getElementById('ssBtnBiometricCompare')?.addEventListener('click', () => window.openBiometricCompareModal());
    document.getElementById('ssBtnApiExplorer')?.addEventListener('click', () => {
      if (typeof window.openApiExplorerModal === 'function') {
        window.openApiExplorerModal();
      } else {
        window.open('/api/v1/vault/health', '_blank');
      }
    });
    document.getElementById('ssBtnBasicSetup')?.addEventListener('click', () => window.openBasicSetupWizard());
    document.getElementById('ssBtnShortcuts')?.addEventListener('click', () => window.openKeyboardShortcutsModal());
    document.getElementById('ssSoloPortalsSelect')?.addEventListener('change', (e) => {
      if (e.target.value) {
        window.open(e.target.value, '_blank');
        e.target.value = '';
      }
    });

    try {
      const res = await fetch('/api/ecosystem/studios');
      if (!res.ok) return;
      ecosystemData = await res.json();
      renderStudiosStrip(ecosystemData);
    } catch (_) {}
  }

  function renderStudiosStrip(data) {
    const strip = document.getElementById('ssEcoStudiosStrip');
    const soloSel = document.getElementById('ssSoloPortalsSelect');
    if (strip && Array.isArray(data.studios)) {
      strip.innerHTML = `<span class="ss-eco-hub-badge">StudioSites Hub</span>` +
        data.studios.map(st => `
          <a href="${safeHref(st.url)}" class="ss-studio-pill ${st.isCurrent ? 'is-current' : ''}" title="${escapeHtml(st.name)} (Port :${escapeHtml(st.port)}) • ${escapeHtml(st.releaseCount)} Releases • ${escapeHtml(st.performerCount)} Performers">
            <span class="ss-dot ${st.online ? 'online' : ''}"></span>
            <span>${escapeHtml(st.shortName)}</span>
            <span style="opacity:0.65; font-size:10px;">:${escapeHtml(st.port)}</span>
          </a>
        `).join('');
    }
    if (soloSel && Array.isArray(data.soloPortals)) {
      soloSel.innerHTML = `<option value="">👑 Solo Portals (${data.soloPortals.length})...</option>` +
        data.soloPortals.map(sp => `
          <option value="${safeHref(sp.url)}">${sp.online ? '🟢' : '⚪'} ${escapeHtml(sp.name)} (:${escapeHtml(sp.port)})</option>
        `).join('');
    }
  }

  // =========================================================================
  // CROSS-STUDIO PERFORMER APPEARANCES & SOLO PORTAL BADGE INJECTION
  // =========================================================================
  let lastCheckedSlug = '';
  async function checkAndRenderCrossStudioPerformer() {
    const hash = window.location.hash || '';
    const match = hash.match(/^#\/(models|performers|roommates|pets)\/([^/?#]+)/i);
    if (!match) {
      lastCheckedSlug = '';
      return;
    }
    const slug = decodeURIComponent(match[2]);
    if (!slug) return;

    setTimeout(async () => {
      try {
        const res = await fetch(`/api/cross-studio/performer/${encodeURIComponent(slug)}`);
        if (!res.ok) return;
        const data = await res.json();
        const otherStudios = (data.studioAppearances || []).filter(s => !s.isCurrent);
        const currentEntry = (data.studioAppearances || []).find(s => s.isCurrent);
        const performerName = currentEntry?.performerName || data.soloPortal?.name || slug;

        let existing = document.getElementById('ssCrossStudioBanner');
        if (existing) existing.remove();

        const targetContainer =
          document.querySelector('.performer-hero-card') ||
          document.querySelector('.model-profile-header') ||
          document.querySelector('.pet-dossier-hero') ||
          document.querySelector('.roommate-hero') ||
          document.querySelector('main h1')?.parentElement;

        if (!targetContainer) return;

        const banner = document.createElement('div');
        banner.id = 'ssCrossStudioBanner';
        banner.className = 'ss-cross-banner';

        const badgesHtml = [];
        if (data.soloPortal) {
          badgesHtml.push(`
            <a href="${safeHref(data.soloPortal.url)}" target="_blank" rel="noopener noreferrer" class="ss-cross-pill" style="background:rgba(245,158,11,0.18); border-color:rgba(245,158,11,0.55); color:#fde047;">
              👑 Dedicated Solo Portal (:${escapeHtml(data.soloPortal.port)}) &rarr;
            </a>
          `);
        }
        for (const st of otherStudios) {
          badgesHtml.push(`
            <a href="${safeHref(st.deepLink)}" target="_blank" rel="noopener noreferrer" class="ss-cross-pill" style="border-color:${escapeHtml(st.accent)}66;">
              <span style="color:${escapeHtml(st.accent)};">●</span>
              <span>${escapeHtml(st.studioName)}</span>
              <span style="opacity:0.75; font-size:11px;">(${escapeHtml(st.releaseCount)} releases)</span>
            </a>
          `);
        }

        banner.innerHTML = `
          <div>
            <div style="font-size:10.5px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:#38bdf8; margin-bottom:3px;">
              🌐 StudioSites Cross-Vault Network • ${escapeHtml(performerName)}
            </div>
            <div style="font-size:12px; color:#94a3b8;">
              ${otherStudios.length > 0 || data.soloPortal
                ? `Found in ${otherStudios.length + 1} studio vault(s)${data.soloPortal ? ' + Dedicated Solo Portal' : ''}.`
                : `Exclusive to this studio vault so far.`}
            </div>
          </div>
          <div class="ss-cross-badges">
            ${badgesHtml.join('')}
            <button type="button" id="ssCrossCompareBtn" class="ss-eco-btn" style="padding:5px 12px; font-size:11.5px; border-color:rgba(236,72,153,0.5); color:#f472b6;">
              💃 Compare Silhouette vs Another Performer
            </button>
          </div>
        `;

        banner.querySelector('#ssCrossCompareBtn')?.addEventListener('click', () => {
          window.openBiometricCompareModal(slug);
        });
        targetContainer.insertAdjacentElement('afterend', banner);
      } catch (_) {}
    }, 320);
  }

  window.addEventListener('hashchange', checkAndRenderCrossStudioPerformer);

  // =========================================================================
  // SIDE-BY-SIDE PERFORMER BIOMETRIC SILHOUETTE COMPARISON MODAL (PHASE 4)
  // =========================================================================
  function parseBioMetrics(p) {
    const raw = String(p?.measurements || '34C-24-35').trim();
    const m = raw.match(/(\d{2})([A-Za-z]{0,3})[-/\s]+(\d{2})[-/\s]+(\d{2})/);
    const band = m ? parseInt(m[1], 10) : 34;
    const cup = m ? (m[2] || 'C').toUpperCase() : 'C';
    const waist = m ? parseInt(m[3], 10) : 24;
    const hips = m ? parseInt(m[4], 10) : 35;
    const cupMap = { AA: 1, A: 2, B: 3, C: 4, D: 5, DD: 6, E: 6, F: 7, G: 8 };
    const cupIdx = cupMap[cup] || 4;
    const bustIn = band + Math.round(cupIdx * 0.55);

    const hStr = String(p?.height || '168 cm');
    const cmMatch = hStr.match(/(\d{3})\s*cm/i);
    const heightCm = cmMatch ? parseInt(cmMatch[1], 10) : 168;
    const whr = (waist / hips).toFixed(2);

    return {
      band,
      cup,
      bustIn,
      waist,
      hips,
      heightCm,
      whr,
      raw: `${band}${cup}-${waist}-${hips}`,
      bustRx: Math.min(54, Math.max(36, Math.round(bustIn * 1.2))),
      waistRx: Math.min(38, Math.max(23, Math.round(waist * 1.12))),
      hipsRx: Math.min(56, Math.max(38, Math.round(hips * 1.26)))
    };
  }

  function renderSilhouettePath(cx, bio, color, label) {
    const scaleY = Math.max(0.88, Math.min(1.08, bio.heightCm / 170));
    const topY = Math.round(115 - (scaleY - 1) * 90);
    const bRx = bio.bustRx;
    const wRx = bio.waistRx;
    const hRx = bio.hipsRx;

    return `
      <g>
        <ellipse cx="${cx}" cy="${topY - 34}" rx="15" ry="20" fill="${color}22" stroke="${color}" stroke-width="2"/>
        <path d="
          M ${cx - 38} ${topY}
          C ${cx - bRx - 5} ${topY + 18}, ${cx - bRx} ${topY + 42}, ${cx - bRx + 2} ${topY + 58}
          C ${cx - wRx - 4} ${topY + 76}, ${cx - wRx} ${topY + 94}, ${cx - wRx} ${topY + 108}
          C ${cx - wRx} ${topY + 122}, ${cx - hRx} ${topY + 138}, ${cx - hRx} ${topY + 162}
          C ${cx - hRx} ${topY + 194}, ${cx - 30} ${topY + 245}, ${cx - 20} 405
          L ${cx - 7} 405
          L ${cx - 2} ${topY + 185}
          L ${cx + 2} ${topY + 185}
          L ${cx + 7} 405
          L ${cx + 20} 405
          C ${cx + 30} ${topY + 245}, ${cx + hRx} ${topY + 194}, ${cx + hRx} ${topY + 162}
          C ${cx + hRx} ${topY + 138}, ${cx + wRx} ${topY + 122}, ${cx + wRx} ${topY + 108}
          C ${cx + wRx} ${topY + 94}, ${cx + wRx + 4} ${topY + 76}, ${cx + bRx - 2} ${topY + 58}
          C ${cx + bRx} ${topY + 42}, ${cx + bRx + 5} ${topY + 18}, ${cx + 38} ${topY}
          Z
        " fill="${color}26" stroke="${color}" stroke-width="2.2"/>
        <ellipse cx="${cx}" cy="${topY + 46}" rx="${bRx}" ry="8" fill="none" stroke="${color}" stroke-dasharray="3 2" stroke-width="1.2"/>
        <ellipse cx="${cx}" cy="${topY + 108}" rx="${wRx}" ry="7" fill="none" stroke="${color}" stroke-width="1.3"/>
        <ellipse cx="${cx}" cy="${topY + 162}" rx="${hRx}" ry="9" fill="none" stroke="${color}" stroke-dasharray="3 2" stroke-width="1.2"/>
        <text x="${cx}" y="432" text-anchor="middle" fill="${color}" font-size="12" font-weight="800">${escapeHtml(label)}</text>
        <text x="${cx}" y="448" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="11">${escapeHtml(bio.raw)} • ${escapeHtml(bio.heightCm)}cm • WHR ${escapeHtml(bio.whr)}</text>
      </g>
    `;
  }

  window.openBiometricCompareModal = async function (initialSlugA = '', initialSlugB = '') {
    let existing = document.getElementById('ssBiometricCompareModal');
    if (existing) existing.remove();

    if (!performersIndexCache) {
      try {
        const res = await fetch('/api/cross-studio/performers-index');
        const data = await res.json();
        performersIndexCache = data.performers || [];
      } catch (_) {
        performersIndexCache = [];
      }
    }

    if (performersIndexCache.length < 2) {
      performersIndexCache = [
        { key: 'jennasativa', name: 'Jenna Sativa', slug: 'jenna-sativa', height: '165 cm', measurements: '34C-24-35', country: 'USA', studios: [{ name: 'ITC' }] },
        { key: 'abigailmac', name: 'Abigail Mac', slug: 'abigail-mac', height: '170 cm', measurements: '36D-25-37', country: 'USA', studios: [{ name: 'Twistys' }] }
      ];
    }

    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    let idxA = performersIndexCache.findIndex(p => norm(p.slug) === norm(initialSlugA) || norm(p.name) === norm(initialSlugA));
    if (idxA < 0) idxA = 0;
    let idxB = performersIndexCache.findIndex(p => norm(p.slug) === norm(initialSlugB) || norm(p.name) === norm(initialSlugB));
    if (idxB < 0 || idxB === idxA) idxB = idxA === 0 ? 1 : 0;

    let overlayMode = false;

    const modal = document.createElement('div');
    modal.id = 'ssBiometricCompareModal';
    modal.className = 'ss-modal-backdrop';
    modal.innerHTML = `
      <div class="ss-modal-card" onclick="event.stopPropagation()">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:12px;">
          <div>
            <h3 style="margin:0; font-size:19px; font-weight:800; color:#fff;">💃 Side-by-Side Performer Biometric &amp; Silhouette Comparison</h3>
            <p style="margin:3px 0 0 0; font-size:12px; color:#94a3b8;">Compare parametric bust-waist-hip contours, stature, and waist-to-hip ratios across all 9 StudioSites vaults.</p>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <button type="button" class="ss-eco-btn" id="ssBioToggleModeBtn">🔄 Toggle Overlay / Side-by-Side</button>
            <button type="button" class="ss-eco-btn" onclick="document.getElementById('ssBiometricCompareModal').remove()">✕ Close</button>
          </div>
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:14px; margin-bottom:16px;">
          <div style="background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.3); padding:10px 14px; border-radius:10px;">
            <label style="font-size:11px; font-weight:700; color:#38bdf8; display:block; margin-bottom:5px;">PERFORMER A (CYAN CONTOUR)</label>
            <select id="ssBioSelectA" style="width:100%; padding:7px 10px; background:#090d16; color:#fff; border:1px solid rgba(255,255,255,0.15); border-radius:8px; font-size:13px;">
              ${performersIndexCache.map((p, i) => `<option value="${i}" ${i === idxA ? 'selected' : ''}>${escapeHtml(p.name)} (${escapeHtml(p.measurements || '34C-24-35')} • ${escapeHtml((p.studios || []).map(s => s.name).join(', '))})</option>`).join('')}
            </select>
          </div>
          <div style="background:rgba(244,63,94,0.08); border:1px solid rgba(244,63,94,0.3); padding:10px 14px; border-radius:10px;">
            <label style="font-size:11px; font-weight:700; color:#fb7185; display:block; margin-bottom:5px;">PERFORMER B (ROSE CONTOUR)</label>
            <select id="ssBioSelectB" style="width:100%; padding:7px 10px; background:#090d16; color:#fff; border:1px solid rgba(255,255,255,0.15); border-radius:8px; font-size:13px;">
              ${performersIndexCache.map((p, i) => `<option value="${i}" ${i === idxB ? 'selected' : ''}>${escapeHtml(p.name)} (${escapeHtml(p.measurements || '34C-24-35')} • ${escapeHtml((p.studios || []).map(s => s.name).join(', '))})</option>`).join('')}
            </select>
          </div>
        </div>

        <div id="ssBioStageContainer"></div>
      </div>
    `;

    modal.addEventListener('click', () => modal.remove());
    document.body.appendChild(modal);

    function updateStage() {
      const pA = performersIndexCache[idxA] || performersIndexCache[0];
      const pB = performersIndexCache[idxB] || performersIndexCache[1] || pA;
      const bA = parseBioMetrics(pA);
      const bB = parseBioMetrics(pB);

      const cxA = overlayMode ? 310 : 185;
      const cxB = overlayMode ? 310 : 435;

      const stage = document.getElementById('ssBioStageContainer');
      if (!stage) return;

      stage.innerHTML = `
        <div style="display:grid; grid-template-columns: 1.35fr 1fr; gap:18px; align-items:center;">
          <div style="background:#060911; border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:12px; text-align:center;">
            <svg viewBox="0 0 620 465" style="width:100%; max-height:410px;">
              <rect x="16" y="16" width="588" height="434" rx="8" fill="none" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 4"/>
              <line x1="16" y1="405" x2="604" y2="405" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
              ${renderSilhouettePath(cxA, bA, '#38bdf8', pA.name)}
              ${renderSilhouettePath(cxB, bB, '#fb7185', pB.name)}
            </svg>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px;">
            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px 14px;">
              <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; margin-bottom:6px;">Stature &amp; Height Delta</div>
              <div style="display:flex; justify-content:space-between; font-size:13.5px; font-weight:700;">
                <span style="color:#38bdf8;">${escapeHtml(pA.name)}: ${escapeHtml(bA.heightCm)} cm</span>
                <span style="color:#fb7185;">${escapeHtml(pB.name)}: ${escapeHtml(bB.heightCm)} cm</span>
              </div>
              <div style="font-size:11.5px; color:#cbd5e1; margin-top:4px;">Difference: ${Math.abs(bA.heightCm - bB.heightCm)} cm</div>
            </div>

            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px 14px;">
              <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; margin-bottom:6px;">Bust-Waist-Hip Proportions</div>
              <div style="display:flex; justify-content:space-between; font-size:13.5px; font-weight:700; font-family:monospace;">
                <span style="color:#38bdf8;">${escapeHtml(bA.raw)}</span>
                <span style="color:#fb7185;">${escapeHtml(bB.raw)}</span>
              </div>
            </div>

            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px 14px;">
              <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; margin-bottom:6px;">Golden Waist-to-Hip Ratio (WHR)</div>
              <div style="display:flex; justify-content:space-between; font-size:13.5px; font-weight:700; font-family:monospace;">
                <span style="color:#38bdf8;">WHR ${escapeHtml(bA.whr)}</span>
                <span style="color:#fb7185;">WHR ${escapeHtml(bB.whr)}</span>
              </div>
              <div style="font-size:11.5px; color:#cbd5e1; margin-top:4px;">Classical 0.70 Hourglass Closeness: <strong>${escapeHtml(Math.abs(bA.whr - 0.7) <= Math.abs(bB.whr - 0.7) ? pA.name : pB.name)}</strong></div>
            </div>

            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px 14px;">
              <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; margin-bottom:6px;">Studio Vault Presence</div>
              <div style="font-size:12px; color:#38bdf8; margin-bottom:4px;"><strong>${escapeHtml(pA.name)}:</strong> ${escapeHtml((pA.studios || []).map(s => s.name).join(', '))}</div>
              <div style="font-size:12px; color:#fb7185;"><strong>${escapeHtml(pB.name)}:</strong> ${escapeHtml((pB.studios || []).map(s => s.name).join(', '))}</div>
            </div>
          </div>
        </div>
      `;
    }

    document.getElementById('ssBioSelectA')?.addEventListener('change', (e) => {
      idxA = parseInt(e.target.value, 10) || 0;
      updateStage();
    });
    document.getElementById('ssBioSelectB')?.addEventListener('change', (e) => {
      idxB = parseInt(e.target.value, 10) || 0;
      updateStage();
    });
    document.getElementById('ssBioToggleModeBtn')?.addEventListener('click', () => {
      overlayMode = !overlayMode;
      updateStage();
    });

    updateStage();
  };

  // =========================================================================
  // LOCAL LLM & MULTIMODAL VISION STUDIO MODAL (ALL 9 STUDIOS)
  // =========================================================================
  window.openAiVisionStudioModal = async function (initialReleaseId = '') {
    let existing = document.getElementById('ssAiVisionStudioModal');
    if (existing) existing.remove();

    // Auto-detect release slug/id from URL hash if on a set/movie/scene page
    if (!initialReleaseId) {
      const hash = window.location.hash || '';
      const m = hash.match(/^#\/(sets|movies|scenes|photosets|releases)\/([^/?#]+)/i);
      if (m) initialReleaseId = decodeURIComponent(m[2]);
    }

    let modelsPayload = null;
    let releasesSample = [];
    try {
      const [mRes, rRes] = await Promise.all([
        fetch('/api/ai/models'),
        fetch('/api/ai/releases-sample?limit=60')
      ]);
      if (mRes.ok) modelsPayload = await mRes.json();
      if (rRes.ok) {
        const rData = await rRes.json();
        releasesSample = rData.releases || [];
      }
    } catch (_) {}

    const activeStudio = modelsPayload?.studio || 'AdultSite';
    const allPersonas = modelsPayload?.allPersonas || {};
    const defaultPersona = modelsPayload?.personaPreset || Object.values(allPersonas)[0] || {
      id: 'itc',
      folder: activeStudio,
      studioName: activeStudio,
      name: `${activeStudio} Editorial Persona`,
      shortDesc: 'Studio-specific aesthetic persona preset',
      options: { temperature: 0.70 }
    };
    const tiers = modelsPayload?.modelTiers || { tier1: [], tier2: [], tier3: [], tier4: [] };

    const modal = document.createElement('div');
    modal.id = 'ssAiVisionStudioModal';
    modal.className = 'ss-modal-backdrop';

    function renderModelOptionsHtml(selectedModel, installedModels = []) {
      const instSet = new Set(installedModels);
      let html = `<option value="auto" ${selectedModel === 'auto' ? 'selected' : ''}>✨ Auto-Select Best Available Vision / Editorial Model</option>`;
      if (installedModels.length > 0) {
        html += `<optgroup label="🟢 Installed on Local Endpoint (${installedModels.length})">`;
        for (const m of installedModels) {
          html += `<option value="${escapeHtml(m)}" ${selectedModel === m ? 'selected' : ''}>🟢 ${escapeHtml(m)} (Installed)</option>`;
        }
        html += `</optgroup>`;
      }
      const groupDefs = [
        ['tier3', '👁️ Tier 3: Multimodal Vision — Keyframe & Cover Inspection'],
        ['tier2', '✍️ Tier 2: Flagship Editorial Prose & Deep Biographies (7B–14B)'],
        ['tier1', '⚡ Tier 1: Ultra-Fast Lightweight Editorial & Summary Chips (1B–4B)'],
        ['tier4', '🧭 Tier 4: Vector Embedding Models for Semantic Search']
      ];
      for (const [key, label] of groupDefs) {
        const list = tiers[key] || [];
        if (list.length === 0) continue;
        html += `<optgroup label="${escapeHtml(label)}">`;
        for (const item of list) {
          const isInst = instSet.has(item.id) || installedModels.some(x => x.startsWith(item.id.split(':')[0]));
          html += `<option value="${escapeHtml(item.id)}" ${selectedModel === item.id ? 'selected' : ''}>${isInst ? '🟢 ' : ''}${escapeHtml(item.name)} — ${escapeHtml(item.id)} (${escapeHtml(item.vram)})</option>`;
        }
        html += `</optgroup>`;
      }
      html += `<optgroup label="🏛️ Deterministic Offline Mode">`;
      html += `<option value="synthesizer" ${selectedModel === 'synthesizer' ? 'selected' : ''}>🏛️ Studio Deterministic Vision & Editorial Synthesizer (0 VRAM)</option>`;
      html += `</optgroup>`;
      return html;
    }

    const personaEntries = Object.values(allPersonas);
    const selectedRelIdx = Math.max(0, releasesSample.findIndex(r => String(r.id) === String(initialReleaseId) || String(r.slug) === String(initialReleaseId)));

    modal.innerHTML = `
      <div class="ss-modal-card" style="max-width:1040px;" onclick="event.stopPropagation()">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:12px;">
          <div>
            <h3 style="margin:0; font-size:19px; font-weight:800; color:#fff;">🤖 Local LLM &amp; Multimodal Vision Keyframe/Cover Studio</h3>
            <p style="margin:3px 0 0 0; font-size:12px; color:#94a3b8;">Dynamic Ollama &amp; OpenAI-Compatible Model Auto-Discovery • 9 Studio Aesthetic Personas • Base64 Cover &amp; Keyframe Inspection</p>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <span id="ssAiOnlineBadge" style="font-size:11.5px; font-weight:600; color:${modelsPayload?.online ? '#34d399' : '#fbbf24'};">
              ${modelsPayload?.online ? `🟢 ${modelsPayload.provider === 'openai-compatible' ? 'OpenAI Endpoint' : 'Ollama'} Online (${(modelsPayload.models || []).length} models)` : '✨ Smart Studio Synthesizer Active (Endpoint Offline)'}
            </span>
            <button type="button" class="ss-eco-btn" onclick="document.getElementById('ssAiVisionStudioModal').remove()">✕ Close</button>
          </div>
        </div>

        <!-- 1. Endpoint & Dynamic Model Auto-Discovery -->
        <div style="display:grid; grid-template-columns: 1.15fr 1.35fr; gap:14px; margin-bottom:14px;">
          <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.09); border-radius:12px; padding:12px 14px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <label style="font-size:11px; font-weight:800; text-transform:uppercase; color:#38bdf8;">1. Local LLM Endpoint (Ollama / OpenAI v1)</label>
              <div style="display:flex; gap:4px;">
                <button type="button" class="ss-eco-btn" style="padding:2px 7px; font-size:10px;" data-ep="http://localhost:11434">Ollama :11434</button>
                <button type="button" class="ss-eco-btn" style="padding:2px 7px; font-size:10px;" data-ep="http://localhost:1234/v1">LM Studio :1234</button>
                <button type="button" class="ss-eco-btn" style="padding:2px 7px; font-size:10px;" data-ep="http://localhost:8000/v1">vLLM :8000</button>
              </div>
            </div>
            <div style="display:flex; gap:8px;">
              <input type="text" id="ssAiEndpointInput" value="${escapeHtml(modelsPayload?.url || 'http://localhost:11434')}" style="flex:1; padding:7px 10px; background:#070a12; color:#fff; border:1px solid rgba(255,255,255,0.16); border-radius:8px; font-size:12.5px; font-family:monospace;"/>
              <button type="button" class="ss-eco-btn" id="ssAiProbeBtn" style="padding:7px 12px; background:rgba(56,189,248,0.16); border-color:rgba(56,189,248,0.45); color:#38bdf8;">🔄 Auto-Discover</button>
            </div>
          </div>

          <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.09); border-radius:12px; padding:12px 14px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <label style="font-size:11px; font-weight:800; text-transform:uppercase; color:#c084fc;">2. Standardized Tier 1–4 Vision / LLM Model</label>
              <button type="button" class="ss-eco-btn" id="ssAiCopyPullBtn" style="padding:2px 8px; font-size:10px;">📋 Copy ollama pull</button>
            </div>
            <select id="ssAiModelSelect" style="width:100%; padding:7px 10px; background:#070a12; color:#fff; border:1px solid rgba(255,255,255,0.16); border-radius:8px; font-size:12.5px;">
              ${renderModelOptionsHtml(modelsPayload?.currentModel || 'llama3.2-vision:11b', modelsPayload?.models || [])}
            </select>
          </div>
        </div>

        <!-- 2. Studio Aesthetic Persona Preset Switcher -->
        <div style="background:rgba(168,85,247,0.06); border:1px solid rgba(168,85,247,0.28); border-radius:12px; padding:12px 14px; margin-bottom:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
            <div>
              <span style="font-size:11px; font-weight:800; text-transform:uppercase; color:#e9d5ff;">3. Studio-Specific Aesthetic Persona Preset</span>
              <span id="ssAiPersonaMetaBadge" style="margin-left:8px; font-size:11px; color:#c084fc; font-family:monospace;">temp: ${escapeHtml(defaultPersona.options?.temperature || 0.70)}</span>
            </div>
            <button type="button" class="ss-eco-btn" id="ssAiSaveConfigBtn" style="padding:3px 10px; font-size:11px; border-color:rgba(16,185,129,0.45); color:#34d399;">💾 Save Default AI Config for Vault</button>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1.6fr; gap:12px; align-items:center;">
            <select id="ssAiPersonaSelect" style="width:100%; padding:8px 10px; background:#070a12; color:#fff; border:1px solid rgba(255,255,255,0.18); border-radius:8px; font-size:12.5px; font-weight:600;">
              ${personaEntries.map(p => `
                <option value="${escapeHtml(p.folder)}" ${p.folder === defaultPersona.folder ? 'selected' : ''}>
                  🏛️ ${escapeHtml(p.studioName)} — ${escapeHtml(String(p.shortDesc || '').slice(0, 48))} (temp: ${escapeHtml(p.options?.temperature)})
                </option>
              `).join('')}
            </select>
            <div id="ssAiPersonaToneBox" style="font-size:12px; color:#cbd5e1; background:rgba(0,0,0,0.35); padding:8px 12px; border-radius:8px; border-left:3px solid #c084fc;">
              <strong>${escapeHtml(defaultPersona.name)}:</strong> ${escapeHtml(defaultPersona.tone || defaultPersona.shortDesc)}
            </div>
          </div>
        </div>

        <!-- 3. Vision Keyframe & Cover Inspection Workbench -->
        <div style="background:rgba(255,255,255,0.025); border:1px solid rgba(255,255,255,0.09); border-radius:12px; padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
            <div style="flex:1; min-width:260px;">
              <label style="font-size:11px; font-weight:800; text-transform:uppercase; color:#fbbf24; display:block; margin-bottom:5px;">4. Target Release for Vision Cover &amp; Keyframe Inspection</label>
              <select id="ssAiReleaseSelect" style="width:100%; padding:8px 10px; background:#070a12; color:#fff; border:1px solid rgba(255,255,255,0.16); border-radius:8px; font-size:13px;">
                ${releasesSample.map((r, idx) => `
                  <option value="${idx}" ${idx === selectedRelIdx ? 'selected' : ''}>
                    ${escapeHtml(r.title)} — ${escapeHtml(r.performer)} (${escapeHtml(r.date || 'Vault Release')} • ${escapeHtml(r.resolution || '4K UHD')})
                  </option>
                `).join('')}
              </select>
            </div>
            <div style="display:flex; gap:8px; align-items:flex-end;">
              <button type="button" class="ss-eco-btn" id="ssAiRunVisionBtn" style="padding:9px 16px; font-size:12.5px; font-weight:800; background:linear-gradient(135deg, rgba(56,189,248,0.25), rgba(168,85,247,0.28)); border-color:#38bdf8; color:#fff;">
                🔍 Inspect Cover &amp; Keyframes
              </button>
              <button type="button" class="ss-eco-btn" id="ssAiSaveToDbBtn" style="padding:9px 14px; font-size:12px; font-weight:700; border-color:rgba(16,185,129,0.5); color:#34d399;">
                💾 Inspect &amp; Save Synopsis to Vault DB
              </button>
            </div>
          </div>

          <div id="ssAiVisionResultStage" style="min-height:180px;"></div>
        </div>
      </div>
    `;

    modal.addEventListener('click', () => modal.remove());
    document.body.appendChild(modal);

    // Preset endpoint buttons
    modal.querySelectorAll('[data-ep]').forEach(btn => {
      btn.addEventListener('click', () => {
        const epInput = document.getElementById('ssAiEndpointInput');
        if (epInput) {
          epInput.value = btn.getAttribute('data-ep');
          document.getElementById('ssAiProbeBtn')?.click();
        }
      });
    });

    // Copy ollama pull button
    document.getElementById('ssAiCopyPullBtn')?.addEventListener('click', () => {
      const sel = document.getElementById('ssAiModelSelect');
      const modelId = (sel?.value && sel.value !== 'auto' && sel.value !== 'synthesizer') ? sel.value : 'llama3.2-vision:11b';
      const cmd = `ollama pull ${modelId}`;
      navigator.clipboard?.writeText(cmd).catch(() => {});
      const btn = document.getElementById('ssAiCopyPullBtn');
      if (btn) {
        btn.textContent = `✓ Copied: ${cmd}`;
        setTimeout(() => { btn.textContent = '📋 Copy ollama pull'; }, 2200);
      }
    });

    // Persona switcher
    document.getElementById('ssAiPersonaSelect')?.addEventListener('change', (e) => {
      const p = allPersonas[e.target.value];
      if (!p) return;
      const badge = document.getElementById('ssAiPersonaMetaBadge');
      const box = document.getElementById('ssAiPersonaToneBox');
      if (badge) badge.textContent = `temp: ${p.options?.temperature || 0.70}`;
      if (box) box.innerHTML = `<strong>${escapeHtml(p.name)}:</strong> ${escapeHtml(p.tone || p.shortDesc)}`;
    });

    // Probe / Auto-Discover Models
    document.getElementById('ssAiProbeBtn')?.addEventListener('click', async () => {
      const epInput = document.getElementById('ssAiEndpointInput');
      const probeBtn = document.getElementById('ssAiProbeBtn');
      const badge = document.getElementById('ssAiOnlineBadge');
      const sel = document.getElementById('ssAiModelSelect');
      const url = epInput?.value?.trim() || 'http://localhost:11434';
      if (probeBtn) probeBtn.textContent = '⏳ Probing...';
      try {
        const res = await fetch(`/api/ai/models?url=${encodeURIComponent(url)}`);
        const data = await res.json();
        modelsPayload = data;
        if (sel) sel.innerHTML = renderModelOptionsHtml(sel.value, data.models || []);
        if (badge) {
          badge.style.background = data.online ? 'rgba(16,185,129,0.18)' : 'rgba(245,158,11,0.18)';
          badge.style.color = data.online ? '#34d399' : '#fbbf24';
          badge.textContent = data.online
            ? `🟢 ${data.provider === 'openai-compatible' ? 'OpenAI Endpoint' : 'Ollama'} Online (${(data.models || []).length} models)`
            : `✨ Smart Studio Synthesizer Active (Endpoint Offline)`;
        }
      } catch (_) {}
      if (probeBtn) probeBtn.textContent = '🔄 Auto-Discover';
    });

    // Save default AI config
    document.getElementById('ssAiSaveConfigBtn')?.addEventListener('click', async () => {
      const ollamaUrl = document.getElementById('ssAiEndpointInput')?.value?.trim() || 'http://localhost:11434';
      const ollamaModel = document.getElementById('ssAiModelSelect')?.value || 'llama3.2-vision:11b';
      const personaId = document.getElementById('ssAiPersonaSelect')?.value || activeStudio;
      const btn = document.getElementById('ssAiSaveConfigBtn');
      try {
        await fetch('/api/ai/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ollamaUrl, ollamaModel, personaId })
        });
        if (btn) {
          btn.textContent = '✓ Saved to config.json!';
          setTimeout(() => { btn.textContent = '💾 Save Default AI Config for Vault'; }, 2000);
        }
      } catch (_) {}
    });

    async function runInspection(saveToDb = false) {
      const stage = document.getElementById('ssAiVisionResultStage');
      const relIdx = parseInt(document.getElementById('ssAiReleaseSelect')?.value || '0', 10) || 0;
      const rel = releasesSample[relIdx] || { id: 'preview', title: 'Studio Showcase Release', performer: 'Featured Performer', resolution: '4K UHD' };
      const endpointUrl = document.getElementById('ssAiEndpointInput')?.value?.trim() || 'http://localhost:11434';
      const model = document.getElementById('ssAiModelSelect')?.value || 'llama3.2-vision:11b';
      const personaId = document.getElementById('ssAiPersonaSelect')?.value || activeStudio;

      if (stage) {
        stage.innerHTML = `<div style="padding:28px; text-align:center; color:#38bdf8; font-weight:700;">🔍 Running Multimodal Vision Keyframe &amp; Studio Persona Analysis on "${escapeHtml(rel.title)}"...</div>`;
      }

      try {
        const res = await fetch('/api/ai/vision-inspect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            releaseId: rel.id || rel.slug,
            title: rel.title,
            performerName: rel.performer,
            imageUrl: rel.cover,
            endpointUrl,
            model,
            personaId,
            saveToDb
          })
        });
        const report = await res.json();
        const va = report.visionAnalysis || {};
        const tel = report.imageTelemetry || {};

        if (stage) {
          stage.innerHTML = `
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-bottom:12px;">
              <div style="background:rgba(56,189,248,0.06); border:1px solid rgba(56,189,248,0.25); border-radius:10px; padding:10px 12px;">
                <div style="font-size:10.5px; font-weight:800; color:#38bdf8; text-transform:uppercase; margin-bottom:4px;">👗 Lingerie, Attire &amp; Fabrics</div>
                <div style="font-size:12.5px; color:#f1f5f9;">${escapeHtml(va.attireAndFabrics || 'Studio couture')}</div>
              </div>
              <div style="background:rgba(245,158,11,0.06); border:1px solid rgba(245,158,11,0.25); border-radius:10px; padding:10px 12px;">
                <div style="font-size:10.5px; font-weight:800; color:#fbbf24; text-transform:uppercase; margin-bottom:4px;">🏛️ Architectural Setting &amp; Backdrop</div>
                <div style="font-size:12.5px; color:#f1f5f9;">${escapeHtml(va.settingAndArchitecture || 'Private studio set')}</div>
              </div>
              <div style="background:rgba(168,85,247,0.06); border:1px solid rgba(168,85,247,0.25); border-radius:10px; padding:10px 12px;">
                <div style="font-size:10.5px; font-weight:800; color:#c084fc; text-transform:uppercase; margin-bottom:4px;">💡 Lighting &amp; Cinematography</div>
                <div style="font-size:12.5px; color:#f1f5f9;">${escapeHtml(va.lightingAndColor || 'High-contrast 4K studio key-lighting')}</div>
              </div>
              <div style="background:rgba(244,63,94,0.06); border:1px solid rgba(244,63,94,0.25); border-radius:10px; padding:10px 12px;">
                <div style="font-size:10.5px; font-weight:800; color:#fb7185; text-transform:uppercase; margin-bottom:4px;">📐 Pose Geometry &amp; Framing</div>
                <div style="font-size:12.5px; color:#f1f5f9;">${escapeHtml(va.poseAndFraming || 'Expressive close-up portraiture')}</div>
              </div>
            </div>

            <div style="background:rgba(16,185,129,0.06); border:1px solid rgba(16,185,129,0.3); border-radius:10px; padding:12px 14px;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                <span style="font-size:11px; font-weight:800; color:#34d399; text-transform:uppercase;">
                  ✍️ ${escapeHtml(report.persona?.name || 'Studio')} Editorial Synopsis (${escapeHtml(report.modelUsed || 'Synthesizer')})
                </span>
                <span style="font-size:11px; color:#94a3b8; font-family:monospace;">
                  Frame: ${escapeHtml(tel.format || 'COVER')} ${escapeHtml(tel.width || 1400)}×${escapeHtml(tel.height || 933)} • Scrubber Frames: ${escapeHtml(tel.scrubberKeyframesFound || 0)} ${report.savedToDb ? '• ✅ Saved to SQLite DB' : ''}
                </span>
              </div>
              <div style="font-size:13px; line-height:1.55; color:#f8fafc; margin-bottom:8px;">${escapeHtml(va.editorialSynopsis || '')}</div>
              <div style="display:flex; flex-wrap:wrap; gap:6px;">
                ${(va.suggestedTags || []).map(t => `<span style="font-size:11.5px; color:#cbd5e1;">#${escapeHtml(t)}</span>`).join(' <span style="opacity:0.4;">·</span> ')}
              </div>
            </div>
          `;
        }
      } catch (err) {
        if (stage) {
          stage.innerHTML = `<div style="padding:16px; color:#fb7185;">Error running vision inspection: ${escapeHtml(err.message)}</div>`;
        }
      }
    }

    document.getElementById('ssAiRunVisionBtn')?.addEventListener('click', () => runInspection(false));
    document.getElementById('ssAiSaveToDbBtn')?.addEventListener('click', () => runInspection(true));
    document.getElementById('ssAiReleaseSelect')?.addEventListener('change', () => runInspection(false));

    // Automatically run initial inspection so the workbench is live immediately
    runInspection(false);
  };

  // =========================================================================
  // UNIFIED MEDIA CENTER KEYBOARD PROTOCOL & SHORTCUT OVERLAY (PHASE 4)
  // =========================================================================
  window.openKeyboardShortcutsModal = function () {
    let existing = document.getElementById('ssKeyboardShortcutsModal');
    if (existing) {
      existing.remove();
      return;
    }

    const modal = document.createElement('div');
    modal.id = 'ssKeyboardShortcutsModal';
    modal.className = 'ss-modal-backdrop';
    modal.innerHTML = `
      <div class="ss-modal-card" style="max-width:680px;" onclick="event.stopPropagation()">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:12px;">
          <h3 style="margin:0; font-size:18px; font-weight:800; color:#fff;">⌨️ StudioSites Unified Keyboard Protocol</h3>
          <button type="button" class="ss-eco-btn" onclick="document.getElementById('ssKeyboardShortcutsModal').remove()">✕ Close (Esc)</button>
        </div>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:14px; font-size:13px;">
          <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px;">
            <div style="font-weight:800; color:#38bdf8; margin-bottom:8px; font-size:11.5px; text-transform:uppercase;">Navigation &amp; Ecosystem</div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Focus Global Search</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">/</kbd></div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>AI Vision &amp; Persona Studio</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">Alt + V</kbd></div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Biometric Comparison Modal</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">Alt + C</kbd></div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>REST API v1 Explorer</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">Alt + A</kbd></div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Toggle Top Hub Bar</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">Alt + S</kbd></div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Keyboard Cheat-Sheet</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">?</kbd></div>
          </div>
          <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px;">
            <div style="font-weight:800; color:#fb7185; margin-bottom:8px; font-size:11.5px; text-transform:uppercase;">Cinema &amp; Lightbox Playback</div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Play / Pause Active Video</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">Space / K</kbd></div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Rewind / Fast-Forward 10s</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">J / L</kbd></div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Toggle Fullscreen</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">F</kbd></div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Toggle Audio Mute</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">M</kbd></div>
            <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Close Active Modal</span><kbd style="background:#1e293b; padding:2px 7px; border-radius:4px; font-family:monospace;">Esc</kbd></div>
          </div>
        </div>
      </div>
    `;
    modal.addEventListener('click', () => modal.remove());
    document.body.appendChild(modal);
  };

  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    const isInput = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;

    if (e.key === 'Escape') {
      document.getElementById('ssAiVisionStudioModal')?.remove();
      document.getElementById('ssBiometricCompareModal')?.remove();
      document.getElementById('ssKeyboardShortcutsModal')?.remove();
      return;
    }

    if (e.altKey && (e.key === 'v' || e.key === 'V')) {
      e.preventDefault();
      window.openAiVisionStudioModal();
      return;
    }
    if (e.altKey && (e.key === 'c' || e.key === 'C')) {
      e.preventDefault();
      window.openBiometricCompareModal();
      return;
    }
    if (e.altKey && (e.key === 'a' || e.key === 'A')) {
      e.preventDefault();
      if (typeof window.openApiExplorerModal === 'function') window.openApiExplorerModal();
      return;
    }
    if (e.altKey && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      const bar = document.getElementById('ssEcosystemTopBar');
      if (bar) bar.style.display = bar.style.display === 'none' ? 'flex' : 'none';
      return;
    }

    if (isInput) return;

    if (e.key === '?') {
      e.preventDefault();
      window.openKeyboardShortcutsModal();
    } else if (e.key === '/') {
      const searchInput = document.querySelector('input[type="search"], input[id*="search" i], input[placeholder*="search" i]');
      if (searchInput) {
        e.preventDefault();
        searchInput.focus();
      }
    } else {
      const video = document.querySelector('video');
      if (video && video.offsetParent !== null) {
        if (e.key === 'k' || e.key === 'K') {
          e.preventDefault();
          video.paused ? video.play() : video.pause();
        } else if (e.key === 'j' || e.key === 'J') {
          e.preventDefault();
          video.currentTime = Math.max(0, video.currentTime - 10);
        } else if (e.key === 'l' || e.key === 'L') {
          e.preventDefault();
          video.currentTime = Math.min(video.duration || 999999, video.currentTime + 10);
        } else if (e.key === 'm' || e.key === 'M') {
          e.preventDefault();
          video.muted = !video.muted;
        } else if (e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
          else video.requestFullscreen?.().catch(() => {});
        }
      }
    }
  });

  async function checkFirstRunSetup(forceOpen = false) {
    if (!forceOpen && window.location.pathname.startsWith('/admin')) return;
    try {
      const res = await fetch('/api/setup/status');
      if (!res.ok) return;
      const st = await res.json();
      if (!st) return;
      if (!forceOpen && st.setupCompleted) return;
      if (document.getElementById('firstRunSetupModal')) return;

      const wrap = document.createElement('div');
      wrap.id = 'firstRunSetupModal';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:999995;background:rgba(6,8,13,0.92);backdrop-filter:blur(18px);display:flex;align-items:center;justify-content:center;padding:20px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;overflow-y:auto;';
      wrap.innerHTML = `
        <div style="background:linear-gradient(145deg,#131826,#0b0f19);border:1px solid rgba(212,175,55,0.4);border-radius:18px;max-width:540px;width:100%;padding:28px;color:#f1f5f9;box-shadow:0 24px 64px rgba(0,0,0,0.75);position:relative;">
          <button type="button" id="setupDismissBtn" title="Close Setup Wizard" style="position:absolute;top:16px;right:16px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);color:#cbd5e1;border-radius:8px;padding:4px 10px;cursor:pointer;font-size:13px;">✕</button>
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
            <span style="font-size:28px;">🎬</span>
            <div>
              <h2 style="margin:0;font-size:20px;font-weight:700;color:#fff;">${escapeHtml(st.studioName || 'StudioSites')} — Basic Setup</h2>
              <div style="font-size:12px;color:#94a3b8;">Configure your initial vault preferences (editable anytime in Settings)</div>
            </div>
          </div>

          <div style="margin-top:18px;display:flex;flex-direction:column;gap:14px;">
            <!-- 1. Media Library Folder -->
            <div style="padding:12px 14px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.09);">
              <label for="setupMediaPathInput" style="display:block;font-size:12px;font-weight:600;color:#cbd5e1;margin-bottom:6px;">📁 Primary Media Library Folder</label>
              <div style="display:flex;gap:8px;">
                <input type="text" id="setupMediaPathInput" value="${String(st.mediaPath || './media').replace(/"/g, '&quot;')}" placeholder="e.g. D:\\Media\\Studio" style="flex:1;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:#070a12;color:#f8fafc;font-size:12.5px;font-family:monospace;">
                <button type="button" id="setupCheckPathBtn" style="padding:8px 12px;border-radius:8px;border:1px solid rgba(0,229,255,0.35);background:rgba(0,229,255,0.12);color:#67e8f9;font-size:12px;font-weight:600;cursor:pointer;">Check</button>
              </div>
              <div id="setupPathStatus" style="font-size:11px;color:#94a3b8;margin-top:5px;">Leave default if you haven't mounted local media yet.</div>
            </div>

            <!-- 2. Demo Showcase Data Checkbox -->
            <label style="display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border-radius:12px;background:rgba(212,175,55,0.06);border:1px solid rgba(212,175,55,0.28);cursor:pointer;">
              <input type="checkbox" id="setupDemoDataCheckbox" checked style="margin-top:3px;width:16px;height:16px;accent-color:#d4af37;cursor:pointer;">
              <div>
                <div style="font-size:13px;font-weight:600;color:#fbbf24;margin-bottom:2px;">Enable Demo Showcase Data</div>
                <div style="font-size:11.5px;color:#94a3b8;line-height:1.4;">
                  Pre-populate sample releases, performer profiles, and silhouettes. Uncheck for a clean empty vault.
                </div>
              </div>
            </label>

            <!-- 3. Look & Measurements -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div>
                <label for="setupThemeSelect" style="display:block;font-size:11.5px;font-weight:600;color:#cbd5e1;margin-bottom:5px;">🎨 Visual Theme</label>
                <select id="setupThemeSelect" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:#070a12;color:#f8fafc;font-size:12.5px;">
                  <option value="theme-nexora" ${st.theme === 'theme-nexora' ? 'selected' : ''}>🔮 Nexora Dark</option>
                  <option value="theme-gold" ${st.theme === 'theme-gold' ? 'selected' : ''}>👑 Gold Luxury</option>
                  <option value="theme-ruby" ${st.theme === 'theme-ruby' ? 'selected' : ''}>🌹 Ruby Crimson</option>
                  <option value="theme-cyber" ${st.theme === 'theme-cyber' ? 'selected' : ''}>⚡ Cyber Neon</option>
                  <option value="theme-emerald" ${st.theme === 'theme-emerald' ? 'selected' : ''}>💚 Emerald Glow</option>
                  <option value="theme-light" ${st.theme === 'theme-light' ? 'selected' : ''}>☀️ Clean Light</option>
                </select>
              </div>
              <div>
                <label for="setupUnitsSelect" style="display:block;font-size:11.5px;font-weight:600;color:#cbd5e1;margin-bottom:5px;">📐 Biometric Units</label>
                <select id="setupUnitsSelect" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:#070a12;color:#f8fafc;font-size:12.5px;">
                  <option value="metric" ${st.biometricUnit !== 'imperial' ? 'selected' : ''}>Metric (cm / kg)</option>
                  <option value="imperial" ${st.biometricUnit === 'imperial' ? 'selected' : ''}>Imperial (in / lbs)</option>
                </select>
              </div>
            </div>

            <!-- 4. Permalinks & Automation -->
            <div style="display:grid;grid-template-columns:1fr;gap:8px;padding:12px 14px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.09);">
              <div>
                <label for="setupPermalinkSelect" style="display:block;font-size:11.5px;font-weight:600;color:#cbd5e1;margin-bottom:5px;">🔗 URL Permalink Style</label>
                <select id="setupPermalinkSelect" style="width:100%;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:#070a12;color:#f8fafc;font-size:12px;">
                  <option value="numeric_slug" ${st.permalinkPreset === 'numeric_slug' ? 'selected' : ''}>/scenes/111-performer-name (Recommended)</option>
                  <option value="clean_slug" ${st.permalinkPreset === 'clean_slug' ? 'selected' : ''}>/scenes/performer-name (Clean Slug)</option>
                  <option value="default" ${st.permalinkPreset === 'default' ? 'selected' : ''}>/scenes/111 (Numeric ID)</option>
                </select>
              </div>
              <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#cbd5e1;cursor:pointer;margin-top:4px;">
                <input type="checkbox" id="setupAutoWatchCheckbox" ${st.autoWatch !== false ? 'checked' : ''} style="accent-color:#00e5ff;">
                <span>Auto-watch media folder for new drops</span>
              </label>
              <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#cbd5e1;cursor:pointer;">
                <input type="checkbox" id="setupAutoSyncCheckbox" ${st.autoSync !== false ? 'checked' : ''} style="accent-color:#00e5ff;">
                <span>Auto-sync official metadata &amp; upcoming schedule</span>
              </label>
              <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#cbd5e1;cursor:pointer;">
                <input type="checkbox" id="setupAutostartCheckbox" ${st.autostart ? 'checked' : ''} style="accent-color:#00e5ff;">
                <span>🚀 Start automatically on system login (Autostart)</span>
              </label>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#cbd5e1;cursor:pointer;">
                  <input type="checkbox" id="setupNotificationsCheckbox" ${st.notificationsEnabled !== false ? 'checked' : ''} style="accent-color:#00e5ff;">
                  <span>🔔 Enable Desktop Notifications</span>
                </label>
                <button type="button" id="setupTestNotifBtn" style="padding:3px 9px;border-radius:6px;border:1px solid rgba(0,229,255,0.35);background:rgba(0,229,255,0.1);color:#67e8f9;font-size:11px;font-weight:600;cursor:pointer;">Test</button>
              </div>
            </div>
          </div>

          <button type="button" id="setupCompleteBtn" style="margin-top:20px;width:100%;padding:12px 18px;border:none;border-radius:10px;background:linear-gradient(135deg,#d4af37,#b45309);color:#000;font-size:14px;font-weight:700;cursor:pointer;">
            🚀 Save Basic Config &amp; Enter Vault
          </button>
        </div>
      `;
      document.body.appendChild(wrap);

      document.getElementById('setupDismissBtn')?.addEventListener('click', () => {
        wrap.remove();
      });

      document.getElementById('setupTestNotifBtn')?.addEventListener('click', async () => {
        if (typeof window.sendStudioNotification === 'function') {
          await window.sendStudioNotification(`${st.studioName || 'StudioSites'}`, 'Desktop notifications are active and working!');
        }
      });

      document.getElementById('setupCheckPathBtn').addEventListener('click', async () => {
        const pathVal = document.getElementById('setupMediaPathInput').value.trim();
        const statusEl = document.getElementById('setupPathStatus');
        statusEl.textContent = 'Checking folder...';
        try {
          const r = await fetch('/api/setup/validate-path', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: pathVal })
          }).then(x => x.json());
          statusEl.style.color = r.valid ? '#34d399' : '#fbbf24';
          statusEl.textContent = r.message || (r.valid ? 'Folder found' : 'Will be created');
        } catch (e) {
          statusEl.style.color = '#f87171';
          statusEl.textContent = 'Could not validate path';
        }
      });

      document.getElementById('setupCompleteBtn').addEventListener('click', async () => {
        const btn = document.getElementById('setupCompleteBtn');
        const enableDemoData = Boolean(document.getElementById('setupDemoDataCheckbox')?.checked);
        const mediaPath = document.getElementById('setupMediaPathInput')?.value.trim() || './media';
        const theme = document.getElementById('setupThemeSelect')?.value || 'theme-nexora';
        const biometricUnit = document.getElementById('setupUnitsSelect')?.value || 'metric';
        const permalinkPreset = document.getElementById('setupPermalinkSelect')?.value || 'numeric_slug';
        const autoWatch = Boolean(document.getElementById('setupAutoWatchCheckbox')?.checked);
        const autoSync = Boolean(document.getElementById('setupAutoSyncCheckbox')?.checked);
        const autostart = Boolean(document.getElementById('setupAutostartCheckbox')?.checked);
        const notificationsEnabled = Boolean(document.getElementById('setupNotificationsCheckbox')?.checked);

        btn.disabled = true;
        btn.textContent = '⏳ Saving Configuration...';
        try {
          await fetch('/api/setup/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              enableDemoData,
              mediaPath,
              theme,
              biometricUnit,
              permalinkPreset,
              autoWatch,
              autoSync,
              autostart,
              notificationsEnabled
            })
          });
          try {
            localStorage.setItem('vault_theme', theme);
            localStorage.setItem('vault_biometric_units', biometricUnit);
          } catch (_) {}

          if (enableDemoData) {
            await fetch('/api/demo/seed', { method: 'POST' }).catch(() => {});
          } else {
            await fetch('/api/demo/remove', { method: 'POST' }).catch(() => {});
          }
          if (mediaPath && mediaPath !== './media') {
            await fetch('/api/scan', { method: 'POST' }).catch(() => {});
          }
          window.location.reload();
        } catch (err) {
          btn.disabled = false;
          btn.textContent = '🚀 Save Basic Config & Enter Vault';
        }
      });
    } catch (_) {}
  }

  // =========================================================================
  // INTERACTIVE VIDEO TIMELINE HEATMAP, HOVER SCRUBBING FILMSTRIP & A-B LOOP
  // =========================================================================
  function fmtTimecode(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    return h > 0 ? `${h}:${pad(m)}:${pad(rem)}` : `${m}:${pad(rem)}`;
  }

  function buildHeatmapSvgPath(buckets, width = 400, height = 34) {
    const arr = Array.isArray(buckets) && buckets.length === 40 ? buckets : new Array(40).fill(1);
    const maxVal = Math.max(1, ...arr);
    const pts = arr.map((v, idx) => {
      const x = (idx / 39) * width;
      const y = height - 4 - ((v / maxVal) * (height - 10));
      return [x, y];
    });
    let d = `M 0 ${height} L ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const xc = ((pts[i - 1][0] + pts[i][0]) / 2).toFixed(1);
      const yc = ((pts[i - 1][1] + pts[i][1]) / 2).toFixed(1);
      d += ` Q ${pts[i - 1][0].toFixed(1)} ${pts[i - 1][1].toFixed(1)}, ${xc} ${yc}`;
    }
    d += ` L ${width} ${pts[pts.length - 1][1].toFixed(1)} L ${width} ${height} Z`;
    return d;
  }

  function attachVideoHeatmapAndScrubber(videoEl) {
    if (!videoEl || videoEl.dataset.ssHeatmapAttached === 'true') return;
    videoEl.dataset.ssHeatmapAttached = 'true';

    const srcEl = videoEl.querySelector('source');
    const mediaKey = (srcEl?.getAttribute('src') || videoEl.currentSrc || videoEl.getAttribute('src') || window.location.pathname + window.location.hash).slice(-120);
    let buckets = new Array(40).fill(1);
    let loopA = null;
    let loopB = null;
    let lastRecordedBucket = -1;

    const barWrap = document.createElement('div');
    barWrap.className = 'ss-video-heatmap-wrap';
    barWrap.style.cssText = 'position:relative;margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(10,14,24,0.9);border:1px solid rgba(0,229,255,0.22);user-select:none;';
    barWrap.innerHTML = `
      <div class="ss-hm-track" style="position:relative;height:36px;border-radius:6px;background:rgba(255,255,255,0.04);overflow:hidden;cursor:pointer;">
        <svg viewBox="0 0 400 34" preserveAspectRatio="none" style="width:100%;height:100%;display:block;">
          <defs>
            <linearGradient id="ssHmGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#00e5ff" stop-opacity="0.65"/>
              <stop offset="100%" stop-color="#c084fc" stop-opacity="0.08"/>
            </linearGradient>
          </defs>
          <path class="ss-hm-area" d="${buildHeatmapSvgPath(buckets)}" fill="url(#ssHmGrad)" stroke="#00e5ff" stroke-width="1.2"/>
        </svg>
        <div class="ss-hm-playhead" style="position:absolute;top:0;bottom:0;left:0%;width:2px;background:#fbbf24;box-shadow:0 0 6px #fbbf24;pointer-events:none;"></div>
        <div class="ss-hm-loop-band" style="display:none;position:absolute;top:0;bottom:0;background:rgba(251,191,36,0.22);border-left:2px solid #fbbf24;border-right:2px solid #fbbf24;pointer-events:none;"></div>
      </div>
      <div class="ss-hm-tooltip" style="display:none;position:absolute;bottom:52px;transform:translateX(-50%);background:#070a12;border:1px solid rgba(0,229,255,0.5);border-radius:8px;padding:4px;box-shadow:0 10px 28px rgba(0,0,0,0.75);pointer-events:none;z-index:100;">
        <canvas width="144" height="81" style="display:block;border-radius:5px;background:#05070d;"></canvas>
        <div class="ss-hm-tip-time" style="text-align:center;font-size:11px;font-weight:700;color:#67e8f9;margin-top:3px;">0:00</div>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:6px;font-size:11px;color:#94a3b8;">
        <span>🔥 Engagement Heatmap &amp; Hover Scrubbing Filmstrip (click bar to seek)</span>
        <div style="display:flex;align-items:center;gap:6px;">
          <button type="button" class="ss-eco-btn ss-hm-btn-a" title="Set Loop Start (A)">🔁 Set A</button>
          <button type="button" class="ss-eco-btn ss-hm-btn-b" title="Set Loop End (B)">Set B</button>
          <button type="button" class="ss-eco-btn ss-hm-btn-clr" style="display:none;color:#fb7185;">✕ Clear Loop</button>
          <span class="ss-hm-loop-label" style="color:#fbbf24;font-weight:600;"></span>
        </div>
      </div>
    `;

    const parent = videoEl.parentElement || videoEl;
    parent.insertAdjacentElement('afterend', barWrap);

    const track = barWrap.querySelector('.ss-hm-track');
    const areaPath = barWrap.querySelector('.ss-hm-area');
    const playhead = barWrap.querySelector('.ss-hm-playhead');
    const loopBand = barWrap.querySelector('.ss-hm-loop-band');
    const tooltip = barWrap.querySelector('.ss-hm-tooltip');
    const tipCanvas = tooltip.querySelector('canvas');
    const tipCtx = tipCanvas.getContext('2d');
    const tipTime = barWrap.querySelector('.ss-hm-tip-time');
    const btnA = barWrap.querySelector('.ss-hm-btn-a');
    const btnB = barWrap.querySelector('.ss-hm-btn-b');
    const btnClr = barWrap.querySelector('.ss-hm-btn-clr');
    const loopLbl = barWrap.querySelector('.ss-hm-loop-label');

    // Hidden offscreen video for hover frame preview grabs
    const previewVid = document.createElement('video');
    previewVid.muted = true;
    previewVid.preload = 'metadata';
    previewVid.crossOrigin = 'anonymous';
    const srcUrl = srcEl?.getAttribute('src') || videoEl.currentSrc || videoEl.getAttribute('src') || '';
    if (srcUrl) previewVid.src = srcUrl;
    let seekTimer = null;

    previewVid.addEventListener('seeked', () => {
      try {
        tipCtx.drawImage(previewVid, 0, 0, tipCanvas.width, tipCanvas.height);
      } catch (_) {}
    });

    // Fetch existing heatmap buckets
    fetch(`/api/video/heatmap?key=${encodeURIComponent(mediaKey)}`)
      .then(r => r.json())
      .then(data => {
        if (data && Array.isArray(data.buckets)) {
          buckets = data.buckets;
          areaPath.setAttribute('d', buildHeatmapSvgPath(buckets));
        }
      })
      .catch(() => {});

    const updateLoopUi = () => {
      const dur = videoEl.duration || 0;
      if (loopA !== null && loopB !== null && dur > 0 && loopB > loopA) {
        loopBand.style.display = 'block';
        loopBand.style.left = `${(loopA / dur) * 100}%`;
        loopBand.style.width = `${((loopB - loopA) / dur) * 100}%`;
        btnClr.style.display = 'inline-flex';
        loopLbl.textContent = `Loop: ${fmtTimecode(loopA)} → ${fmtTimecode(loopB)}`;
      } else if (loopA !== null) {
        loopBand.style.display = 'none';
        btnClr.style.display = 'inline-flex';
        loopLbl.textContent = `A: ${fmtTimecode(loopA)} (click Set B)`;
      } else {
        loopBand.style.display = 'none';
        btnClr.style.display = 'none';
        loopLbl.textContent = '';
      }
    };

    btnA.addEventListener('click', () => {
      loopA = videoEl.currentTime || 0;
      if (loopB !== null && loopB <= loopA) loopB = null;
      updateLoopUi();
    });
    btnB.addEventListener('click', () => {
      const cur = videoEl.currentTime || 0;
      if (loopA === null) loopA = Math.max(0, cur - 5);
      loopB = Math.max(loopA + 1, cur);
      updateLoopUi();
    });
    btnClr.addEventListener('click', () => {
      loopA = null;
      loopB = null;
      updateLoopUi();
    });

    track.addEventListener('mousemove', (e) => {
      const rect = track.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const dur = videoEl.duration || previewVid.duration || 0;
      const targetSec = pct * dur;
      tooltip.style.display = 'block';
      tooltip.style.left = `${pct * 100}%`;
      tipTime.textContent = dur > 0 ? fmtTimecode(targetSec) : `${Math.round(pct * 100)}%`;
      if (dur > 0 && previewVid.readyState >= 1) {
        clearTimeout(seekTimer);
        seekTimer = setTimeout(() => {
          try { previewVid.currentTime = targetSec; } catch (_) {}
        }, 65);
      }
    });

    track.addEventListener('mouseleave', () => {
      tooltip.style.display = 'none';
    });

    track.addEventListener('click', (e) => {
      const rect = track.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const dur = videoEl.duration || 0;
      if (dur > 0) {
        videoEl.currentTime = pct * dur;
      }
      const b = Math.max(0, Math.min(39, Math.floor(pct * 40)));
      buckets[b] = (buckets[b] || 0) + 1;
      areaPath.setAttribute('d', buildHeatmapSvgPath(buckets));
      fetch('/api/video/heatmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: mediaKey, bucket: b })
      }).catch(() => {});
    });

    videoEl.addEventListener('loadedmetadata', () => {
      const dur = videoEl.duration || 0;
      if (dur > 0 && Math.round(dur) % 60 !== 0) {
        const exactStr = fmtTimecode(dur);
        document.querySelectorAll('.itc-col-tab-count, .itc-clips-selector-title').forEach(el => {
          if (el.textContent && /\b\d+:00\b/.test(el.textContent)) {
            el.textContent = el.textContent.replace(/\b\d+:00\b/, exactStr);
          }
        });
      }
    });

    videoEl.addEventListener('timeupdate', () => {
      const dur = videoEl.duration || 0;
      if (dur <= 0) return;
      const cur = videoEl.currentTime || 0;
      playhead.style.left = `${(cur / dur) * 100}%`;
      if (loopA !== null && loopB !== null && loopB > loopA && cur >= loopB) {
        videoEl.currentTime = loopA;
      }
      const b = Math.max(0, Math.min(39, Math.floor((cur / dur) * 40)));
      if (b !== lastRecordedBucket && !videoEl.paused) {
        lastRecordedBucket = b;
        buckets[b] = (buckets[b] || 0) + 1;
        areaPath.setAttribute('d', buildHeatmapSvgPath(buckets));
        fetch('/api/video/heatmap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: mediaKey, bucket: b })
        }).catch(() => {});
      }
    });
  }

  function initVideoHeatmapObserver() {
    document.querySelectorAll('video').forEach(attachVideoHeatmapAndScrubber);
    const obs = new MutationObserver(() => {
      document.querySelectorAll('video').forEach(attachVideoHeatmapAndScrubber);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  async function injectAdminAutostartAndNotificationsCard() {
    const panelPrefs = document.getElementById('panelPrefs');
    if (!panelPrefs || document.getElementById('adminAutostartNotifCard')) return;

    const card = document.createElement('div');
    card.id = 'adminAutostartNotifCard';
    card.className = 'admin-card';
    card.style.marginTop = '20px';
    card.innerHTML = `
      <div class="admin-card-header">
        <h2 class="admin-card-title">🚀 System Autostart &amp; Native Desktop Notifications</h2>
        <span class="admin-badge badge-info" id="adminAutostartPlatformBadge">Loading...</span>
      </div>
      <div style="padding:16px 0; display:grid; grid-template-columns:1fr 1fr; gap:18px;">
        <div style="padding:14px; border-radius:10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08);">
          <div style="font-size:13px; font-weight:700; color:#f8fafc; margin-bottom:8px;">System Startup (Autostart)</div>
          <label style="display:flex; align-items:flex-start; gap:10px; cursor:pointer; font-size:12.5px; color:#cbd5e1;">
            <input type="checkbox" id="adminAutostartChk" style="margin-top:2px; width:16px; height:16px; accent-color:#00e5ff;">
            <div>
              <div style="font-weight:600; color:#fff;">Start automatically on system login</div>
              <div id="adminAutostartHint" style="font-size:11.5px; color:#94a3b8; margin-top:3px;">Checking OS autostart support...</div>
            </div>
          </label>
        </div>

        <div style="padding:14px; border-radius:10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08);">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
            <span style="font-size:13px; font-weight:700; color:#f8fafc;">Desktop Notifications</span>
            <button type="button" id="adminTestNotifBtn" class="admin-btn-action" style="padding:3px 10px; font-size:11.5px;">🔔 Test Notification</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:7px; font-size:12px; color:#cbd5e1;">
            <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
              <input type="checkbox" id="adminNotifEnabledChk" style="accent-color:#00e5ff;">
              <strong style="color:#fff;">Enable Native Desktop Notifications</strong>
            </label>
            <label style="display:flex; align-items:center; gap:8px; cursor:pointer; padding-left:18px;">
              <input type="checkbox" id="adminNotifNewMediaChk" style="accent-color:#00e5ff;">
              <span>Notify on new media drops</span>
            </label>
            <label style="display:flex; align-items:center; gap:8px; cursor:pointer; padding-left:18px;">
              <input type="checkbox" id="adminNotifBatchAiChk" style="accent-color:#00e5ff;">
              <span>Notify when Batch AI Vision / Silhouette Sync finishes</span>
            </label>
            <label style="display:flex; align-items:center; gap:8px; cursor:pointer; padding-left:18px;">
              <input type="checkbox" id="adminNotifMetaSyncChk" style="accent-color:#00e5ff;">
              <span>Notify on metadata sync &amp; upcoming schedule alerts</span>
            </label>
          </div>
        </div>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.08); padding-top:12px;">
        <span id="adminAutostartNotifStatus" style="font-size:12px; color:#94a3b8;">Changes apply immediately to OS startup &amp; notification config.</span>
        <button type="button" id="adminSaveAutostartNotifBtn" class="admin-btn-action admin-btn-accent">💾 Save Autostart &amp; Notifications</button>
      </div>
    `;
    panelPrefs.appendChild(card);

    try {
      const [autoRes, notifRes] = await Promise.all([
        fetch('/api/setup/autostart').then(r => r.json()).catch(() => null),
        fetch('/api/notifications/config').then(r => r.json()).catch(() => null)
      ]);
      const badge = document.getElementById('adminAutostartPlatformBadge');
      const hint = document.getElementById('adminAutostartHint');
      const autoChk = document.getElementById('adminAutostartChk');
      if (autoRes && autoRes.ok) {
        if (badge) badge.textContent = autoRes.supported ? `OS: ${autoRes.platform}` : 'Docker Container';
        if (autoChk) {
          autoChk.checked = Boolean(autoRes.enabled);
          if (!autoRes.supported) autoChk.disabled = true;
        }
        if (hint) {
          hint.textContent = autoRes.supported
            ? (autoRes.platform === 'linux'
              ? 'Writes XDG ~/.config/autostart/studiosites-*.desktop'
              : 'Writes HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run')
            : 'Managed by Docker restart policy (restart: unless-stopped).';
        }
      }
      if (notifRes && notifRes.ok && notifRes.notifications) {
        const n = notifRes.notifications;
        document.getElementById('adminNotifEnabledChk').checked = n.enabled !== false;
        document.getElementById('adminNotifNewMediaChk').checked = n.onNewMedia !== false;
        document.getElementById('adminNotifBatchAiChk').checked = n.onBatchAi !== false;
        document.getElementById('adminNotifMetaSyncChk').checked = n.onMetadataSync !== false;
      }
    } catch (_) {}

    document.getElementById('adminTestNotifBtn')?.addEventListener('click', async () => {
      if (typeof window.sendStudioNotification === 'function') {
        await window.sendStudioNotification('StudioSites Admin', 'Desktop notifications are enabled and working!');
      }
    });

    document.getElementById('adminSaveAutostartNotifBtn')?.addEventListener('click', async () => {
      const statusEl = document.getElementById('adminAutostartNotifStatus');
      const autostart = Boolean(document.getElementById('adminAutostartChk')?.checked);
      const notifPayload = {
        enabled: Boolean(document.getElementById('adminNotifEnabledChk')?.checked),
        onNewMedia: Boolean(document.getElementById('adminNotifNewMediaChk')?.checked),
        onBatchAi: Boolean(document.getElementById('adminNotifBatchAiChk')?.checked),
        onMetadataSync: Boolean(document.getElementById('adminNotifMetaSyncChk')?.checked)
      };
      try {
        await Promise.all([
          fetch('/api/setup/autostart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: autostart })
          }),
          fetch('/api/notifications/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(notifPayload)
          })
        ]);
        if (statusEl) {
          statusEl.style.color = '#34d399';
          statusEl.textContent = '✓ Saved Autostart & Desktop Notification settings!';
        }
        if (typeof window.showAdminToast === 'function') {
          window.showAdminToast('✓ Saved Autostart & Desktop Notification settings!');
        }
      } catch (err) {
        if (statusEl) {
          statusEl.style.color = '#fb7185';
          statusEl.textContent = 'Failed to save: ' + err.message;
        }
      }
    });
  }

  window.openBasicSetupWizard = function () {
    checkFirstRunSetup(true);
  };

  window.sendStudioNotification = async function (title, body) {
    try {
      await fetch('/api/notifications/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body })
      }).catch(() => {});

      if ('Notification' in window) {
        if (Notification.permission === 'default') {
          await Notification.requestPermission().catch(() => {});
        }
        if (Notification.permission === 'granted') {
          new Notification(title || 'StudioSites', { body: body || '' });
        }
      }
      if (typeof window.showToast === 'function') {
        window.showToast(`🔔 ${title}: ${body}`);
      }
    } catch (_) {}
  };

  function loadStudioSignatureScript() {
    if (document.getElementById('ssStudioSignatureScript')) return;
    const s = document.createElement('script');
    s.id = 'ssStudioSignatureScript';
    s.src = '/js/studio_signature.js';
    s.defer = true;
    document.head.appendChild(s);
  }

  function loadArchiveAssistantScript() {
    if (document.getElementById('ssArchiveAssistantScript')) return;
    const s = document.createElement('script');
    s.id = 'ssArchiveAssistantScript';
    s.src = '/js/assistant_drawer.js?v=1.4';
    s.defer = true;
    document.head.appendChild(s);
  }

  function loadDynamicPortraitsAssets() {
    if (!document.getElementById('ssDynamicPortraitsCss')) {
      const link = document.createElement('link');
      link.id = 'ssDynamicPortraitsCss';
      link.rel = 'stylesheet';
      link.href = '/css/dynamic_portraits.css?v=2.1';
      document.head.appendChild(link);
    }
    if (!document.getElementById('ssDynamicPortraitsScript')) {
      const s = document.createElement('script');
      s.id = 'ssDynamicPortraitsScript';
      s.src = '/js/dynamic_portraits.js?v=2.3';
      s.defer = true;
      document.head.appendChild(s);
    }
  }

  function loadAgeTimelineAssets() {
    if (!document.getElementById('ssAgeTimelineCss')) {
      const link = document.createElement('link');
      link.id = 'ssAgeTimelineCss';
      link.rel = 'stylesheet';
      link.href = '/css/age_timeline.css?v=1.1';
      document.head.appendChild(link);
    }
    if (!document.getElementById('ssAgeTimelineScript')) {
      const s = document.createElement('script');
      s.id = 'ssAgeTimelineScript';
      s.src = '/js/age_timeline.js?v=1.1';
      s.defer = true;
      document.head.appendChild(s);
    }
  }

  function loadCollectionLinkingAssets() {
    if (!document.getElementById('ssCollectionLinkingCss')) {
      const link = document.createElement('link');
      link.id = 'ssCollectionLinkingCss';
      link.rel = 'stylesheet';
      link.href = '/css/collection_linking.css?v=2.1';
      document.head.appendChild(link);
    }
    let scriptEl = document.getElementById('ssCollectionLinkingScript');
    if (scriptEl) {
      scriptEl.remove();
    }
    scriptEl = document.createElement('script');
    scriptEl.id = 'ssCollectionLinkingScript';
    scriptEl.src = '/js/collection_linking.js?v=2.1';
    scriptEl.defer = true;
    document.head.appendChild(scriptEl);
  }

  function loadDiscoveryStudioAssets() {
    if (!document.getElementById('ssDiscoveryStudioCss')) {
      const link = document.createElement('link');
      link.id = 'ssDiscoveryStudioCss';
      link.rel = 'stylesheet';
      link.href = '/css/discovery_studio.css?v=1.0';
      document.head.appendChild(link);
    }
    if (!document.getElementById('ssDiscoveryStudioScript')) {
      const s = document.createElement('script');
      s.id = 'ssDiscoveryStudioScript';
      s.src = '/js/discovery_studio.js?v=1.0';
      s.defer = true;
      document.head.appendChild(s);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initEcosystemBar();
      loadStudioSignatureScript();
      loadArchiveAssistantScript();
      loadDynamicPortraitsAssets();
      loadAgeTimelineAssets();
      loadCollectionLinkingAssets();
      loadDiscoveryStudioAssets();
      checkAndRenderCrossStudioPerformer();
      checkFirstRunSetup();
      initVideoHeatmapObserver();
      injectAdminAutostartAndNotificationsCard();
    });
  } else {
    initEcosystemBar();
    loadStudioSignatureScript();
    loadArchiveAssistantScript();
    loadDynamicPortraitsAssets();
    loadAgeTimelineAssets();
    loadCollectionLinkingAssets();
    loadDiscoveryStudioAssets();
    checkAndRenderCrossStudioPerformer();
    checkFirstRunSetup();
    initVideoHeatmapObserver();
    injectAdminAutostartAndNotificationsCard();
  }
})();

