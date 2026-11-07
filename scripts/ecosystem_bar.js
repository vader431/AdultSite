/**
 * StudioSites Universal Ecosystem Bar, Cross-Studio Performer Bridge,
 * Side-by-Side Biometric Silhouette Comparison Modal, and Unified Keyboard Protocol.
 */
(function () {
  if (window.__studioSitesEcosystemLoaded) return;
  window.__studioSitesEcosystemLoaded = true;

  let ecosystemData = null;
  let performersIndexCache = null;

  function injectStyles() {
    if (document.getElementById('studiosites-ecosystem-styles')) return;
    const style = document.createElement('style');
    style.id = 'studiosites-ecosystem-styles';
    style.textContent = `
      .ss-eco-bar {
        position: relative;
        z-index: 9990;
        background: linear-gradient(90deg, rgba(8,10,16,0.97) 0%, rgba(15,19,30,0.97) 50%, rgba(8,10,16,0.97) 100%);
        border-bottom: 1px solid rgba(255,255,255,0.09);
        padding: 5px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 11.5px;
        color: #cbd5e1;
        flex-wrap: wrap;
      }
      .ss-eco-left, .ss-eco-right {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .ss-eco-hub-badge {
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        font-size: 10px;
        padding: 3px 8px;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.14);
        color: #38bdf8;
        border: 1px solid rgba(56, 189, 248, 0.32);
        margin-right: 4px;
      }
      .ss-studio-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 9px;
        border-radius: 999px;
        text-decoration: none;
        color: #cbd5e1;
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.08);
        font-weight: 600;
        font-size: 11px;
        transition: all 0.16s ease;
      }
      .ss-studio-pill:hover {
        background: rgba(255,255,255,0.11);
        color: #fff;
        transform: translateY(-1px);
      }
      .ss-studio-pill.is-current {
        background: rgba(56, 189, 248, 0.16);
        border-color: rgba(56, 189, 248, 0.5);
        color: #fff;
        font-weight: 700;
      }
      .ss-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #475569;
        display: inline-block;
      }
      .ss-dot.online {
        background: #10b981;
        box-shadow: 0 0 6px rgba(16,185,129,0.8);
      }
      .ss-eco-btn {
        background: rgba(255,255,255,0.06);
        border: 1px solid rgba(255,255,255,0.12);
        color: #e2e8f0;
        border-radius: 999px;
        padding: 3px 10px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        transition: all 0.15s ease;
      }
      .ss-eco-btn:hover {
        background: rgba(56, 189, 248, 0.18);
        border-color: rgba(56, 189, 248, 0.45);
        color: #fff;
      }
      .ss-eco-select {
        background: rgba(15, 23, 42, 0.9);
        border: 1px solid rgba(255,255,255,0.14);
        color: #e2e8f0;
        border-radius: 999px;
        padding: 2px 8px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }
      .ss-cross-banner {
        margin: 14px 0 18px 0;
        padding: 12px 16px;
        border-radius: 12px;
        background: linear-gradient(135deg, rgba(15,23,42,0.92), rgba(9,13,22,0.96));
        border: 1px solid rgba(56, 189, 248, 0.28);
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px;
      }
      .ss-cross-badges {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .ss-cross-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 12px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 700;
        text-decoration: none;
        color: #fff;
        background: rgba(255,255,255,0.07);
        border: 1px solid rgba(255,255,255,0.16);
        transition: all 0.15s ease;
      }
      .ss-cross-pill:hover {
        transform: translateY(-1px);
        border-color: #38bdf8;
        background: rgba(56, 189, 248, 0.18);
      }
      .ss-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 999990;
        background: rgba(3, 6, 12, 0.84);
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
        background: #0b0f19;
        border: 1px solid rgba(255,255,255,0.14);
        border-radius: 16px;
        padding: 22px 24px;
        color: #f8fafc;
        box-shadow: 0 24px 60px rgba(0,0,0,0.75);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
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
        <span class="ss-eco-hub-badge">StudioSites Hub</span>
        <span style="color:#94a3b8; font-size:11px;">Loading studio network...</span>
      </div>
      <div class="ss-eco-right">
        <select id="ssSoloPortalsSelect" class="ss-eco-select" title="Jump to SinglePerformer Dedicated Portal (:3020–:3039)">
          <option value="">👑 Solo Portals (20)...</option>
        </select>
        <button type="button" class="ss-eco-btn" id="ssBtnBiometricCompare" title="Compare 2 Performers' Biometric Silhouettes Side-by-Side (Alt+C)">
          💃 Compare Biometrics
        </button>
        <button type="button" class="ss-eco-btn" id="ssBtnApiExplorer" title="Interactive REST API v1 Explorer (Alt+A)">
          🔍 API v1
        </button>
        <button type="button" class="ss-eco-btn" id="ssBtnShortcuts" title="Keyboard Shortcuts Cheat-Sheet (?)">
          ⌨️ ?
        </button>
      </div>
    `;
    document.body.insertBefore(bar, document.body.firstChild);

    document.getElementById('ssBtnBiometricCompare')?.addEventListener('click', () => window.openBiometricCompareModal());
    document.getElementById('ssBtnApiExplorer')?.addEventListener('click', () => {
      if (typeof window.openApiExplorerModal === 'function') {
        window.openApiExplorerModal();
      } else {
        window.open('/api/v1/vault/health', '_blank');
      }
    });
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
          <a href="${st.url}" class="ss-studio-pill ${st.isCurrent ? 'is-current' : ''}" title="${st.name} (Port :${st.port}) • ${st.releaseCount} Releases • ${st.performerCount} Performers">
            <span class="ss-dot ${st.online ? 'online' : ''}"></span>
            <span>${st.shortName}</span>
            <span style="opacity:0.65; font-size:10px;">:${st.port}</span>
          </a>
        `).join('');
    }
    if (soloSel && Array.isArray(data.soloPortals)) {
      soloSel.innerHTML = `<option value="">👑 Solo Portals (${data.soloPortals.length})...</option>` +
        data.soloPortals.map(sp => `
          <option value="${sp.url}">${sp.online ? '🟢' : '⚪'} ${sp.name} (:${sp.port})</option>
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
            <a href="${data.soloPortal.url}" target="_blank" class="ss-cross-pill" style="background:rgba(245,158,11,0.18); border-color:rgba(245,158,11,0.55); color:#fde047;">
              👑 Dedicated Solo Portal (:${data.soloPortal.port}) &rarr;
            </a>
          `);
        }
        for (const st of otherStudios) {
          badgesHtml.push(`
            <a href="${st.deepLink}" target="_blank" class="ss-cross-pill" style="border-color:${st.accent}66;">
              <span style="color:${st.accent};">●</span>
              <span>${st.studioName}</span>
              <span style="opacity:0.75; font-size:11px;">(${st.releaseCount} releases)</span>
            </a>
          `);
        }

        banner.innerHTML = `
          <div>
            <div style="font-size:10.5px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:#38bdf8; margin-bottom:3px;">
              🌐 StudioSites Cross-Vault Network • ${performerName}
            </div>
            <div style="font-size:12px; color:#94a3b8;">
              ${otherStudios.length > 0 || data.soloPortal
                ? `Found in ${otherStudios.length + 1} studio vault(s)${data.soloPortal ? ' + Dedicated Solo Portal' : ''}.`
                : `Exclusive to this studio vault so far.`}
            </div>
          </div>
          <div class="ss-cross-badges">
            ${badgesHtml.join('')}
            <button type="button" class="ss-eco-btn" style="padding:5px 12px; font-size:11.5px; border-color:rgba(236,72,153,0.5); color:#f472b6;" onclick="window.openBiometricCompareModal('${slug.replace(/'/g, "\\'")}')">
              💃 Compare Silhouette vs Another Performer
            </button>
          </div>
        `;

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
        <text x="${cx}" y="432" text-anchor="middle" fill="${color}" font-size="12" font-weight="800">${label}</text>
        <text x="${cx}" y="448" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="11">${bio.raw} • ${bio.heightCm}cm • WHR ${bio.whr}</text>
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
              ${performersIndexCache.map((p, i) => `<option value="${i}" ${i === idxA ? 'selected' : ''}>${p.name} (${p.measurements || '34C-24-35'} • ${p.studios.map(s => s.name).join(', ')})</option>`).join('')}
            </select>
          </div>
          <div style="background:rgba(244,63,94,0.08); border:1px solid rgba(244,63,94,0.3); padding:10px 14px; border-radius:10px;">
            <label style="font-size:11px; font-weight:700; color:#fb7185; display:block; margin-bottom:5px;">PERFORMER B (ROSE CONTOUR)</label>
            <select id="ssBioSelectB" style="width:100%; padding:7px 10px; background:#090d16; color:#fff; border:1px solid rgba(255,255,255,0.15); border-radius:8px; font-size:13px;">
              ${performersIndexCache.map((p, i) => `<option value="${i}" ${i === idxB ? 'selected' : ''}>${p.name} (${p.measurements || '34C-24-35'} • ${p.studios.map(s => s.name).join(', ')})</option>`).join('')}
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
                <span style="color:#38bdf8;">${pA.name}: ${bA.heightCm} cm</span>
                <span style="color:#fb7185;">${pB.name}: ${bB.heightCm} cm</span>
              </div>
              <div style="font-size:11.5px; color:#cbd5e1; margin-top:4px;">Difference: ${Math.abs(bA.heightCm - bB.heightCm)} cm</div>
            </div>

            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px 14px;">
              <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; margin-bottom:6px;">Bust-Waist-Hip Proportions</div>
              <div style="display:flex; justify-content:space-between; font-size:13.5px; font-weight:700; font-family:monospace;">
                <span style="color:#38bdf8;">${bA.raw}</span>
                <span style="color:#fb7185;">${bB.raw}</span>
              </div>
            </div>

            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px 14px;">
              <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; margin-bottom:6px;">Golden Waist-to-Hip Ratio (WHR)</div>
              <div style="display:flex; justify-content:space-between; font-size:13.5px; font-weight:700; font-family:monospace;">
                <span style="color:#38bdf8;">WHR ${bA.whr}</span>
                <span style="color:#fb7185;">WHR ${bB.whr}</span>
              </div>
              <div style="font-size:11.5px; color:#cbd5e1; margin-top:4px;">Classical 0.70 Hourglass Closeness: <strong>${Math.abs(bA.whr - 0.7) <= Math.abs(bB.whr - 0.7) ? pA.name : pB.name}</strong></div>
            </div>

            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px 14px;">
              <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; margin-bottom:6px;">Studio Vault Presence</div>
              <div style="font-size:12px; color:#38bdf8; margin-bottom:4px;"><strong>${pA.name}:</strong> ${(pA.studios || []).map(s => s.name).join(', ')}</div>
              <div style="font-size:12px; color:#fb7185;"><strong>${pB.name}:</strong> ${(pB.studios || []).map(s => s.name).join(', ')}</div>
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
      document.getElementById('ssBiometricCompareModal')?.remove();
      document.getElementById('ssKeyboardShortcutsModal')?.remove();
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initEcosystemBar();
      checkAndRenderCrossStudioPerformer();
    });
  } else {
    initEcosystemBar();
    checkAndRenderCrossStudioPerformer();
  }
})();

