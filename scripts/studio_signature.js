/**
 * StudioSites Per-Studio Bespoke Signature Features Suite (27 Features across all 9 Vaults)
 * Auto-detects the active studio via /api/studio-features/summary and renders
 * its 3 tailored signature modules in an interactive modal & contextual player/lightbox hooks.
 */
(function () {
  'use strict';
  if (window.__studioSignatureSuiteLoaded) return;
  window.__studioSignatureSuiteLoaded = true;

  let cachedSummary = null;
  let activeTabIdx = 0;

  const STUDIO_FEATURE_CATALOG = {
    itc: [
      { id: 'macro_loupe', icon: '🔍', title: 'Macro Split-Screen Loupe', desc: 'Compare Resting vs. Spread close-ups with a draggable curtain slider & 1x–4x zoom.' },
      { id: 'collection_matrix', icon: '📊', title: 'Collection #1–#2083 Matrix', desc: 'Visual vault completion heatmap color-coded by 4K, 1080p, Photos & Missing status.' },
      { id: 'multiclip_rail', icon: '🎞️', title: 'Multi-Clip Chapter Rail', desc: 'Combined MM:SS runtime breakdown and quick-jump index for multi-part clip sets.' }
    ],
    dd: [
      { id: 'couture_filter', icon: '👗', title: 'Couture & Fabric Matrix', desc: 'Filter haute couture sets by Silk Corset, Parisian Lace, Heels & Runway Swimwear.' },
      { id: 'lookbook_spread', icon: '📖', title: 'Magazine Lookbook Spread', desc: 'Dual-page glossy fashion-magazine viewer with gutter shadow & keyboard flip.' },
      { id: 'lighting_atlas', icon: '✨', title: 'Lighting & Location Atlas', desc: 'Browse sets by architectural backdrop (Marble Villa, Penthouse, Yacht) & lighting.' }
    ],
    metart: [
      { id: 'photographer_index', icon: '🎨', title: 'Photographer Monograph', desc: 'Group fine-art pictorials by Artist/Photographer with signature lighting notes.' },
      { id: 'museum_wall', icon: '🖼️', title: 'Museum Gallery Wall', desc: 'Frameless fine-art matte gallery showcase with aspect placards & slow slideshow.' },
      { id: 'muse_era_timeline', icon: '🌍', title: 'European Origin & Era', desc: 'Filter muses by European origin & chronological era (2000s–2020s).' }
    ],
    twistys: [
      { id: 'totm_calendar', icon: '🏆', title: 'TOTM Hall of Fame', desc: '12-month Treat of the Month & Year calendar wall with gold ribbon accolades.' },
      { id: 'pop_mood_roulette', icon: '☀️', title: 'Pop-Glamour & Roulette', desc: 'Poolside / Malibu / Neon Bikini vibe filters + 1-click Treat Roulette picker.' },
      { id: 'star_scorecard', icon: '⭐', title: 'Star-Power Scorecard', desc: 'Visual performer ranking combining TOTM awards, 4K volume & ratings.' }
    ],
    gmp: [
      { id: 'fetish_matrix', icon: '💖', title: 'Texture & Fetish Matrix', desc: 'Neon-rose tactile filter for Satin, Sheer Nylon, French Lace, Latex & Heels.' },
      { id: 'neon_noir_cinema', icon: '🌃', title: 'Neon-Noir Ambient Cinema', desc: 'Toggle reactive magenta/amber theater glow around the active video player.' },
      { id: 'solo_sapphic_split', icon: '🔥', title: 'Solo vs. Sapphic Switcher', desc: 'Instant catalog split between Solo Glamour & Duo/Sapphic chemistry scenes.' }
    ],
    gw: [
      { id: 'costar_graph', icon: '🕸️', title: 'Co-Star Chemistry Graph', desc: 'Visual pairing index showing shared scenes & 1-click Duo Silhouette Compare.' },
      { id: 'series_tracker', icon: '📚', title: 'Series Episode Tracker', desc: 'Groups narrative series into bingeable playlists with watched progress bars.' },
      { id: 'pairing_finder', icon: '💞', title: 'Match 2 Performers Finder', desc: 'Pick any two performers to surface all shared scenes or closest duo match.' }
    ],
    cv: [
      { id: 'director_index', icon: '🎬', title: 'Director Auteur Index', desc: 'Browse full-length feature films by Director with filmography & cast lists.' },
      { id: 'criterion_dossier', icon: '📽️', title: 'Criterion Movie Dossier', desc: 'Prestige feature dossier with H:MM:SS runtime, billing & aspect ratio notes.' },
      { id: 'awards_laurels', icon: '🏅', title: 'Awards & Laurels Shelf', desc: 'Filterable AVN / XBIZ / XRCO award-winning features with gold laurel badges.' }
    ],
    wlt: [
      { id: 'loft_cast_board', icon: '🏠', title: 'Loft Roommate Cast Board', desc: 'Interactive "Who\'s in the Loft" roster with house appearances & tenure.' },
      { id: 'loft_room_filter', icon: '🛋️', title: 'Miami Loft Room Filter', desc: 'Filter scenes by Poolside, Jacuzzi Terrace, Living Room & Master Suite.' },
      { id: 'group_cast_filter', icon: '👯', title: 'Trio & Group Cast Filter', desc: 'Instant cast-size filter (2-Girl, 3-Girl, 4+ House Party) with avatar chips.' }
    ],
    penthouse: [
      { id: 'potm_vault', icon: '👑', title: 'POTM / POTY Heritage Vault', desc: 'Decades-spanning Pet of the Month & Year browser (1970s–2020s) with gold crowns.' },
      { id: 'centerfold_foldout', icon: '📰', title: 'Double-Page Centerfold', desc: 'Widescreen panoramic centerfold viewer with vintage gold border & zoom.' },
      { id: 'collector_checklist', icon: '🏆', title: 'Collector Issue Checklist', desc: 'Track archived vs. missing Pet pictorials with decade completion progress.' }
    ]
  };

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtDur(sec) {
    const t = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = t % 60;
    const p = (n) => (n < 10 ? '0' + n : '' + n);
    return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
  }

  async function loadSummary() {
    if (cachedSummary) return cachedSummary;
    const res = await fetch('/api/studio-features/summary').then(r => r.json());
    if (res && res.ok) cachedSummary = res;
    return cachedSummary;
  }

  function renderReleaseGrid(items, accent = '#00e5ff', emptyMsg = 'No matching releases in vault.') {
    if (!items || items.length === 0) {
      return `<div style="padding:24px;text-align:center;color:#94a3b8;font-size:12.5px;">${esc(emptyMsg)}</div>`;
    }
    return `
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:10px;max-height:340px;overflow-y:auto;padding-right:4px;">
        ${items.slice(0, 36).map(r => `
          <a href="#/sets/${esc(r.slug)}" onclick="window.closeStudioSignatureSuite()" style="display:block;text-decoration:none;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.18);border-radius:10px;overflow:hidden;color:#f8fafc;">
            <div style="position:relative;height:105px;background:#05070d;">
              ${r.cover ? `<img src="${esc(r.cover)}" style="width:100%;height:100%;object-fit:cover;" onerror="this.style.display='none'">` : ''}
              ${r.duration ? `<span style="position:absolute;bottom:5px;right:5px;background:rgba(0,0,0,0.78);color:${accent};font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;">${fmtDur(r.duration)}</span>` : ''}
            </div>
            <div style="padding:8px;">
              <div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(r.title)}</div>
              <div style="font-size:11px;color:#94a3b8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(r.performer)} ${r.date ? '• ' + esc(String(r.date).slice(0, 10)) : ''}</div>
            </div>
          </a>
        `).join('')}
      </div>
    `;
  }

  function renderFeatureBody(data, featureId) {
    const st = data.studio;
    const rels = data.releases || [];
    const perfs = data.performers || [];
    const accent = st.accent || '#00e5ff';

    // --- 1. InTheCrack (itc) ---
    if (featureId === 'macro_loupe') {
      const sampleA = rels[0]?.cover || '/images/placeholder.svg';
      const sampleB = rels[1]?.cover || sampleA;
      return `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-size:12px;color:#cbd5e1;">
            <span>Drag slider to compare <strong>Resting</strong> vs. <strong>Spread</strong> framing (or any 2 frames).</span>
            <label style="display:flex;align-items:center;gap:6px;">Zoom: <input type="range" min="1" max="3.5" step="0.25" value="1" oninput="document.querySelectorAll('.sig-loupe-img').forEach(i=>i.style.transform='scale('+this.value+')')"></label>
          </div>
          <div style="position:relative;height:280px;border-radius:12px;overflow:hidden;background:#05070d;border:1px solid rgba(0,229,255,0.35);">
            <img class="sig-loupe-img" src="${esc(sampleB)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transition:transform 0.12s;">
            <div id="sigLoupeClip" style="position:absolute;inset:0;width:50%;overflow:hidden;border-right:2px solid #00e5ff;">
              <img class="sig-loupe-img" src="${esc(sampleA)}" style="width:100%;height:100%;object-fit:contain;transition:transform 0.12s;">
            </div>
            <span style="position:absolute;top:8px;left:10px;background:rgba(0,0,0,0.75);padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;color:#67e8f9;">Resting / Frame A</span>
            <span style="position:absolute;top:8px;right:10px;background:rgba(0,0,0,0.75);padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;color:#fbbf24;">Spread / Frame B</span>
          </div>
          <input type="range" min="5" max="95" value="50" oninput="document.getElementById('sigLoupeClip').style.width=this.value+'%'" style="width:100%;accent-color:#00e5ff;">
        </div>
      `;
    }
    if (featureId === 'collection_matrix') {
      const archivedNums = new Set(rels.map(r => Number(r.setNumber)));
      const cells = Array.from({ length: 120 }, (_, i) => {
        const n = i + 1;
        const has = archivedNums.has(n);
        return `<div title="Collection #${n} (${has ? 'Archived' : 'Missing'})" style="height:18px;border-radius:3px;font-size:9px;display:flex;align-items:center;justify-content:center;background:${has ? 'rgba(0,229,255,0.28)' : 'rgba(255,255,255,0.05)'};border:1px solid ${has ? '#00e5ff' : 'rgba(255,255,255,0.08)'};color:${has ? '#fff' : '#64748b'};">${n}</div>`;
      }).join('');
      return `
        <div style="font-size:12px;color:#cbd5e1;margin-bottom:10px;">
          Vault Coverage: <strong style="color:#00e5ff;">${rels.length}</strong> archived collections indexed • Cyan = Archived, Dark = Missing.
        </div>
        <div style="display:grid;grid-template-columns:repeat(15,1fr);gap:4px;">${cells}</div>
      `;
    }
    if (featureId === 'multiclip_rail') {
      const videoRels = rels.filter(r => r.duration > 0);
      return `
        <div style="font-size:12px;color:#cbd5e1;margin-bottom:10px;">
          Combined Vault Runtime: <strong style="color:#00e5ff;">${fmtDur(data.stats.totalDurationSec)}</strong> across ${videoRels.length} video collections.
        </div>
        ${renderReleaseGrid(videoRels.length ? videoRels : rels, accent)}
      `;
    }

    // --- 2. DigitalDesire (dd) ---
    if (featureId === 'couture_filter' || featureId === 'lighting_atlas' || featureId === 'fetish_matrix' || featureId === 'loft_room_filter') {
      const pillsMap = {
        couture_filter: ['Silk Corset', 'Parisian Lace', 'Stiletto Heels', 'Runway Swimwear', 'Body Jewelry'],
        lighting_atlas: ['Marble Villa', 'Penthouse', 'Mediterranean Yacht', 'Beauty-Dish', 'Editorial Noir'],
        fetish_matrix: ['Satin', 'Sheer Nylon', 'French Lace', 'Latex', 'Garter & Stockings', 'Heels'],
        loft_room_filter: ['Poolside', 'Jacuzzi Terrace', 'Living Room', 'Master Suite', 'Miami Loft']
      };
      const pills = pillsMap[featureId] || [];
      return `
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
          ${pills.map(p => `<button type="button" class="ss-eco-btn" style="border-color:${accent};color:${accent};" onclick="window.filterSigGrid('${esc(p)}')">${esc(p)}</button>`).join('')}
          <button type="button" class="ss-eco-btn" onclick="window.filterSigGrid('')">Show All</button>
        </div>
        <div id="sigDynamicGrid">${renderReleaseGrid(rels, accent)}</div>
      `;
    }
    if (featureId === 'lookbook_spread' || featureId === 'centerfold_foldout' || featureId === 'museum_wall') {
      const leftImg = rels[0]?.cover || '/images/placeholder.svg';
      const rightImg = rels[1]?.cover || leftImg;
      return `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px;background:#020408;padding:10px;border-radius:12px;border:2px solid ${accent};box-shadow:inset 0 0 30px rgba(0,0,0,0.8);">
          <div style="height:280px;background:#05070d;overflow:hidden;"><img src="${esc(leftImg)}" style="width:100%;height:100%;object-fit:cover;"></div>
          <div style="height:280px;background:#05070d;overflow:hidden;"><img src="${esc(rightImg)}" style="width:100%;height:100%;object-fit:cover;"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:#94a3b8;margin-top:8px;">
          <span>${esc(rels[0]?.title || st.name + ' Editorial Spread')}</span>
          <span>${esc(st.name)} • Collector Spread Preview</span>
        </div>
      `;
    }

    // --- 3. MetArt / CinemaVault / Twistys / Girlsway / WLT / Penthouse ---
    if (featureId === 'neon_noir_cinema') {
      const isOn = document.body.classList.contains('ss-neon-noir-active');
      return `
        <div style="padding:18px;border-radius:12px;background:rgba(251,113,133,0.08);border:1px solid rgba(251,113,133,0.35);text-align:center;">
          <div style="font-size:15px;font-weight:700;color:#fda4af;margin-bottom:6px;">🌃 GiveMePink Neon-Noir Ambient Cinema Mode</div>
          <p style="font-size:12.5px;color:#cbd5e1;margin:0 0 14px;">Casts a reactive magenta/amber ambient halo around the active HTML5 video player and dims surrounding UI chrome.</p>
          <button type="button" class="ss-eco-btn" style="padding:8px 18px;font-size:13px;border-color:#fb7185;color:#fff;background:rgba(251,113,133,0.22);" onclick="window.toggleNeonNoirCinema()">
            ${isOn ? '🌙 Disable Ambient Glow' : '✨ Enable Neon-Noir Ambient Glow'}
          </button>
        </div>
      `;
    }
    if (featureId === 'pop_mood_roulette') {
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${['Poolside', 'Malibu Sun', 'Neon Bikini', 'Glamour Duo'].map(v => `<button type="button" class="ss-eco-btn" onclick="window.filterSigGrid('${v}')">☀️ ${v}</button>`).join('')}
          </div>
          <button type="button" class="ss-eco-btn" style="border-color:#ff1493;color:#ff80c4;font-weight:700;" onclick="window.spinTreatRoulette()">🎲 Spin Treat Roulette</button>
        </div>
        <div id="sigDynamicGrid">${renderReleaseGrid(rels, accent)}</div>
      `;
    }
    if (featureId === 'pairing_finder' || featureId === 'costar_graph') {
      const opts = perfs.slice(0, 80).map(p => `<option value="${esc(p.name)}">${esc(p.name)} (${p.releaseCount})</option>`).join('');
      return `
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px;flex-wrap:wrap;">
          <select id="sigPairA" class="ss-eco-select" style="flex:1;padding:6px 10px;">${opts || '<option>Performer A</option>'}</select>
          <span style="color:${accent};font-weight:800;">×</span>
          <select id="sigPairB" class="ss-eco-select" style="flex:1;padding:6px 10px;">${opts || '<option>Performer B</option>'}</select>
          <button type="button" class="ss-eco-btn" style="border-color:${accent};color:#fff;" onclick="window.closeStudioSignatureSuite();if(window.openBiometricCompareModal)window.openBiometricCompareModal();">💃 Compare Duo</button>
        </div>
        ${renderReleaseGrid(rels, accent)}
      `;
    }

    // Default rich performer / release / awards / decade browser for remaining signature tabs
    const showPerformers = ['totm_calendar', 'star_scorecard', 'muse_era_timeline', 'loft_cast_board', 'potm_vault'].includes(featureId);
    if (showPerformers && perfs.length > 0) {
      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;max-height:340px;overflow-y:auto;">
          ${perfs.slice(0, 36).map(p => `
            <a href="${esc(st.performerRoute)}${esc(p.slug)}" onclick="window.closeStudioSignatureSuite()" style="display:block;text-decoration:none;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.18);border-radius:10px;padding:10px;color:#f8fafc;">
              <div style="font-size:13px;font-weight:700;color:${accent};">${esc(p.name)}</div>
              <div style="font-size:11px;color:#94a3b8;margin-top:3px;">${esc(p.country || 'Featured')} • ${p.releaseCount} releases</div>
              ${p.measurements ? `<div style="font-size:10.5px;color:#cbd5e1;margin-top:3px;">📐 ${esc(p.measurements)}</div>` : ''}
            </a>
          `).join('')}
        </div>
      `;
    }
    return renderReleaseGrid(rels, accent);
  }

  window.filterSigGrid = function (keyword) {
    if (!cachedSummary) return;
    const q = String(keyword || '').toLowerCase();
    const list = q
      ? cachedSummary.releases.filter(r =>
          `${r.title} ${r.performer} ${r.location} ${r.series} ${r.director}`.toLowerCase().includes(q)
        )
      : cachedSummary.releases;
    const box = document.getElementById('sigDynamicGrid');
    if (box) box.innerHTML = renderReleaseGrid(list.length ? list : cachedSummary.releases, cachedSummary.studio.accent);
  };

  window.spinTreatRoulette = function () {
    if (!cachedSummary || !cachedSummary.releases.length) return;
    const pick = cachedSummary.releases[Math.floor(Math.random() * cachedSummary.releases.length)];
    window.closeStudioSignatureSuite();
    window.location.hash = `#/sets/${pick.slug}`;
  };

  window.toggleNeonNoirCinema = function () {
    document.body.classList.toggle('ss-neon-noir-active');
    let st = document.getElementById('ssNeonNoirStyle');
    if (!st) {
      st = document.createElement('style');
      st.id = 'ssNeonNoirStyle';
      st.textContent = `body.ss-neon-noir-active video { box-shadow: 0 0 48px rgba(251,113,133,0.45), 0 0 90px rgba(245,158,11,0.22) !important; border: 1px solid rgba(251,113,133,0.5) !important; }`;
      document.head.appendChild(st);
    }
    window.renderStudioSignatureModal();
  };

  window.setStudioSignatureTab = function (idx) {
    activeTabIdx = Number(idx) || 0;
    window.renderStudioSignatureModal();
  };

  window.closeStudioSignatureSuite = function () {
    const el = document.getElementById('ssStudioSignatureModal');
    if (el) el.remove();
  };

  window.renderStudioSignatureModal = function () {
    const data = cachedSummary;
    if (!data) return;
    const st = data.studio;
    const features = STUDIO_FEATURE_CATALOG[st.id] || STUDIO_FEATURE_CATALOG.itc;
    const cur = features[activeTabIdx] || features[0];
    let modal = document.getElementById('ssStudioSignatureModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ssStudioSignatureModal';
      modal.className = 'ss-modal-backdrop';
      modal.addEventListener('click', (e) => { if (e.target === modal) window.closeStudioSignatureSuite(); });
      document.body.appendChild(modal);
    }
    modal.innerHTML = `
      <div class="ss-modal-card" style="max-width:860px;border-color:${st.accent}66;" onclick="event.stopPropagation()">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:12px;margin-bottom:14px;">
          <div>
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.12em;color:${st.accent};text-transform:uppercase;">${esc(st.name)} • BESPOKE SIGNATURE SUITE</div>
            <h3 style="margin:3px 0 0;font-size:19px;font-weight:800;color:#fff;">✨ ${esc(st.name)} Signature Features</h3>
          </div>
          <button type="button" class="ss-eco-btn" onclick="window.closeStudioSignatureSuite()">✕ Close</button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px;">
          ${features.map((f, i) => `
            <button type="button" onclick="window.setStudioSignatureTab(${i})"
              style="text-align:left;padding:10px 12px;border-radius:10px;cursor:pointer;background:${i === activeTabIdx ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.03)'};border:1px solid ${i === activeTabIdx ? st.accent : 'rgba(255,255,255,0.1)'};color:#f8fafc;">
              <div style="font-size:13px;font-weight:700;">${f.icon} ${esc(f.title)}</div>
              <div style="font-size:11px;color:#94a3b8;margin-top:3px;line-height:1.3;">${esc(f.desc)}</div>
            </button>
          `).join('')}
        </div>

        <div>${renderFeatureBody(data, cur.id)}</div>
      </div>
    `;
  };

  window.openStudioSignatureSuite = async function (tabIdx = 0) {
    activeTabIdx = Number(tabIdx) || 0;
    await loadSummary();
    window.renderStudioSignatureModal();
  };
})();
