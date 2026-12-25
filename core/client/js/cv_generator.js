/**
 * ============================================================================
 * PERFORMER TALENT CV, COMP CARD & STUDIO ID / WORK PASS GENERATOR
 * Interactive resume generator, comp card designer, dual-sided VIP ID / work
 * card creator, and high-fidelity print/PDF/PNG export for studio performers.
 * ============================================================================
 */

(function () {
  'use strict';

  // Internal Studio CV & ID Card State
  const cvState = {
    isOpen: false,
    model: null,
    allModels: [],
    activeTemplate: 'comp-card', // 'comp-card' | 'dossier' | 'classic' | 'id-card'
    selectedPhotos: {
      headshot: null,
      slot1: null, // Debut look
      slot2: null, // Signature look
      slot3: null, // Location / Scenic look
      slot4: null  // Latest look
    },
    sections: {
      biometrics: true,
      kpis: true,
      lookbook: true,
      tags: true,
      filmography: true,
      costars: true,
      locations: true,
      milestones: true,
      notes: true
    },
    idCard: {
      layout: 'vertical', // 'vertical' | 'horizontal'
      theme: 'cyan',      // 'cyan' | 'gold' | 'ruby' | 'emerald'
      clearance: 'LEVEL 5 • ALL-ACCESS VIP TALENT',
      department: '4K UHD PRODUCTION & EDITORIAL',
      badgeNumber: '',
      issueStatus: 'PERMANENT ARCHIVE PASS',
      showBack: true,
      showLanyard: true,
      showHologram: true,
      showBiometrics: true,
      showKpis: true,
      showBarcode: true,
      showSignature: true
    },
    certificate: {
      layout: 'landscape', // 'landscape' | 'portrait'
      theme: 'gold',       // 'gold' | 'platinum' | 'ruby' | 'parchment'
      awardTitle: '',
      citation: '',
      showFiligree: true,
      showSeal: true,
      showMetrics: true,
      showTriptych: true,
      showSignatures: true
    },
    magazine: {
      layout: 'vogue',     // 'vogue' | 'collector' | 'spread'
      theme: 'gold',       // 'gold' | 'ruby' | 'platinum' | 'noir'
      focalY: 'top',       // 'top' | 'center' | 'bottom'
      masthead: '',
      strapline: '',
      issueLine: '',
      priceLine: '$24.95 US • €22.00 EU • COLLECTOR\'S ARCHIVE',
      mainHeadline: '',
      subHeadline: '',
      storyLeft1: '',
      storyLeft2: '',
      storyRight1: '',
      showSeal: true,
      showInsetPhoto: true,
      showCoverStories: true,
      showStatsStrip: true,
      showBarcode: true
    },
    filmographyScope: 'all', // 'all' | 'highlights' | 'video' | 'photo'
    customNotes: '',
    photoPickerTarget: null
  };

  /**
   * Helper: Detect Studio Publication Identity for Magazine Masthead
   */
  function getStudioPublicationProfile() {
    const title = (document.title || '').toLowerCase();
    const bodyText = (document.querySelector('.logo-text, .brand-title, .nav-logo')?.textContent || '').toLowerCase();
    const combined = `${title} ${bodyText}`;

    if (combined.includes('penthouse')) {
      return {
        masthead: 'PENTHOUSE',
        strapline: 'THE INTERNATIONAL MAGAZINE OF LUXURY & PET OF THE MONTH ARCHIVE',
        price: '$29.95 US • £24.00 UK • PET OF THE MONTH ANNUAL',
        upc: '9 770090 430268 10'
      };
    }
    if (combined.includes('metart')) {
      return {
        masthead: 'METART',
        strapline: 'EUROPEAN FINE ART PHOTOGRAPHY & CLASSICAL FIGURE MONOGRAPH',
        price: '€28.00 EU • $32.00 US • ATELIER MONOGRAPH',
        upc: '9 771999 884021 04'
      };
    }
    if (combined.includes('digital desire') || combined.includes('digitaldesire')) {
      return {
        masthead: 'DIGITAL DESIRE',
        strapline: 'HAUTE COUTURE GLAMOUR, RUNWAY EROTICA & LUXURY EDITORIAL',
        price: '€26.00 EU • $29.95 US • COUTURE EDITION',
        upc: '9 772041 550019 08'
      };
    }
    if (combined.includes('twistys')) {
      return {
        masthead: 'TWISTYS',
        strapline: 'TREAT OF THE MONTH & PREMIER GLAMOUR COLLECTOR\'S ISSUE',
        price: '$24.95 US • $29.95 CAN • VIP EDITION',
        upc: '9 771880 331094 12'
      };
    }
    if (combined.includes('girlsway')) {
      return {
        masthead: 'GIRLSWAY',
        strapline: 'THE SAPPHIC CINEMA & ALL-GIRL ROMANCE QUARTERLY',
        price: '$24.95 US • €22.00 EU • CINEMA EDITION',
        upc: '9 772110 774018 06'
      };
    }
    if (combined.includes('give me pink') || combined.includes('givemepink')) {
      return {
        masthead: 'GIVE ME PINK',
        strapline: 'AVANT-GARDE PROVOCATEUR, LATEX COUTURE & NEON CINEMA',
        price: '€26.00 EU • $28.95 US • FETISH COUTURE',
        upc: '9 772301 992045 09'
      };
    }
    if (combined.includes('we live together') || combined.includes('welivetogether')) {
      return {
        masthead: 'WE LIVE TOGETHER',
        strapline: 'INTIMATE REALITY LOFT CHRONICLES & UNSCRIPTED DIARIES',
        price: '$22.95 US • €20.00 EU • LOFT ARCHIVE',
        upc: '9 771742 661033 11'
      };
    }
    if (combined.includes('cinema vault') || combined.includes('cinemavault')) {
      return {
        masthead: 'CINEMA VAULT',
        strapline: 'PRESTIGE FEATURE FILM ANTHOLOGY & DIRECTOR\'S CUT',
        price: '$29.95 US • €26.00 EU • PRESTIGE ANTHOLOGY',
        upc: '9 772409 118072 01'
      };
    }
    return {
      masthead: 'IN THE CRACK',
      strapline: 'ULTRA-HD 4K COLLECTOR\'S EDITION & INTIMATE STUDIO MONOGRAPH',
      price: '$26.95 US • €24.00 EU • COLLECTOR\'S ARCHIVE',
      upc: '9 771558 902041 05'
    };
  }

  /**
   * Helper: Escape HTML string
   */
  function safe(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Helper: Format duration in minutes / hours
   */
  function formatCvDuration(sec) {
    if (!sec || sec <= 0) return '';
    const totalSec = Math.max(0, Math.round(Number(sec) || 0));
    if (totalSec === 0) return '';
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${h}h ${m}m${s > 0 ? ` ${s}s` : ''}`;
    }
    if (m > 0) {
      return `${m}m${s > 0 ? ` ${s}s` : ''}`;
    }
    return `${s}s`;
  }

  /**
   * Helper: Format date string YYYY-MM-DD to Month Year
   */
  function formatCvDate(dateStr) {
    if (!dateStr) return '';
    if (typeof window.formatDate === 'function') {
      try {
        return window.formatDate(dateStr);
      } catch (_) {}
    }
    return dateStr;
  }

  /**
   * Helper: Calculate performer age at date or current
   */
  function calcCvAge(birthdate, atDate) {
    if (!birthdate) return null;
    const b = new Date(birthdate);
    const ref = atDate ? new Date(atDate) : new Date();
    if (isNaN(b.getTime()) || isNaN(ref.getTime())) return null;
    let age = ref.getFullYear() - b.getFullYear();
    const m = ref.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && ref.getDate() < b.getDate())) {
      age--;
    }
    return age >= 0 ? age : null;
  }

  /**
   * Helper: Generate deterministic studio badge serial number for a model
   */
  function generateDefaultBadgeNumber(model, sets) {
    const rawId = Number(model.id) || 1;
    const chrono = [...(sets || [])].sort((a, b) => {
      const dA = a.shoot_date || a.release_date || '';
      const dB = b.shoot_date || b.release_date || '';
      return dA.localeCompare(dB);
    });
    const firstDate = chrono[0] ? (chrono[0].shoot_date || chrono[0].release_date || '') : '';
    const year = firstDate && firstDate.length >= 4 ? firstDate.slice(0, 4) : '2024';
    const slugCode = String(model.slug || model.name || 'VIP')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 3)
      .padEnd(3, 'X');
    return `ITC-${year}-${String(rawId).padStart(4, '0')}-${slugCode}`;
  }

  /**
   * Helper: Generate deterministic SVG Code-128 style barcode
   */
  function generateBarcodeSvg(codeStr, height = 34) {
    const str = String(codeStr || 'ITC-ARCHIVE-PASS');
    let x = 4;
    const bars = [];
    // Start guard
    bars.push({ x: x, w: 2 }); x += 4;
    bars.push({ x: x, w: 1 }); x += 3;
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      const w1 = (code % 3) + 1;
      const g1 = ((code >> 2) % 2) + 1;
      const w2 = ((code >> 3) % 2) + 1;
      const g2 = ((code >> 4) % 2) + 1;
      bars.push({ x, w: w1 }); x += w1 + g1;
      bars.push({ x, w: w2 }); x += w2 + g2;
    }
    // End guard
    bars.push({ x: x, w: 2 }); x += 4;
    bars.push({ x: x, w: 1 }); x += 3;
    return `<svg viewBox="0 0 ${x + 2} ${height}" class="idcard-barcode-svg" preserveAspectRatio="none" aria-hidden="true">
      ${bars.map(b => `<rect x="${b.x}" y="2" width="${b.w}" height="${height - 4}" fill="currentColor" rx="0.4"/>`).join('')}
    </svg>`;
  }

  /**
   * Helper: Generate deterministic SVG QR Matrix
   */
  function generateQrSvg(seedStr) {
    const str = String(seedStr || 'studio-archive');
    const size = 15;
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const isFinder = (r, c) => {
      const inTL = r < 5 && c < 5;
      const inTR = r < 5 && c >= size - 5;
      const inBL = r >= size - 5 && c < 5;
      if (!inTL && !inTR && !inBL) return null;
      const lr = inBL ? r - (size - 5) : r;
      const lc = inTR ? c - (size - 5) : c;
      if (lr === 0 || lr === 4 || lc === 0 || lc === 4) return true;
      if (lr === 2 && lc === 2) return true;
      return false;
    };

    const rects = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const f = isFinder(r, c);
        let on = false;
        if (f !== null) {
          on = f;
        } else {
          const bitIdx = (r * size + c) % 31;
          const charBit = str.charCodeAt((r + c) % str.length) & (1 << ((r * 3 + c) % 7));
          on = Boolean(((hash >> bitIdx) & 1) ^ (charBit ? 1 : 0));
        }
        if (on) {
          rects.push(`<rect x="${c + 1}" y="${r + 1}" width="0.92" height="0.92" fill="currentColor" rx="0.15"/>`);
        }
      }
    }
    return `<svg viewBox="0 0 ${size + 2} ${size + 2}" class="idcard-qr-svg" aria-hidden="true">${rects.join('')}</svg>`;
  }

  /**
   * Initialize and open the Performer CV / ID Card Studio Modal
   */
  async function openPerformerCvModal(modelSlug, initialTemplate) {
    if (!modelSlug) return;

    const targetTemplate = initialTemplate || cvState.activeTemplate || 'comp-card';
    if (typeof window.showToast === 'function') {
      window.showToast(
        targetTemplate === 'id-card'
          ? 'Generating VIP Studio ID Card & Work Pass...'
          : 'Generating Performer Talent CV & Comp Card...'
      );
    }

    try {
      let model = null;
      if (window.currentModelData && (window.currentModelData.slug === modelSlug || String(window.currentModelData.id) === String(modelSlug))) {
        model = window.currentModelData;
      } else if (typeof API !== 'undefined') {
        if (typeof API.getModelBySlug === 'function') model = await API.getModelBySlug(modelSlug).catch(() => null);
        else if (typeof API.getModel === 'function') model = await API.getModel(modelSlug).catch(() => null);
        else if (typeof API.getRoommateBySlug === 'function') model = await API.getRoommateBySlug(modelSlug).catch(() => null);
        else if (typeof API.getPetBySlug === 'function') model = await API.getPetBySlug(modelSlug).catch(() => null);
        else if (typeof API.getCastBySlug === 'function') model = await API.getCastBySlug(modelSlug).catch(() => null);
      }

      if (!model) {
        const endpoints = [
          `/api/models/${encodeURIComponent(modelSlug)}`,
          `/api/roommates/${encodeURIComponent(modelSlug)}`,
          `/api/pets/${encodeURIComponent(modelSlug)}`,
          `/api/cast/${encodeURIComponent(modelSlug)}`
        ];
        for (const ep of endpoints) {
          try {
            const res = await fetch(ep);
            if (res.ok) { model = await res.json(); break; }
          } catch (_) {}
        }
      }

      if (!model) throw new Error('Performer profile not found');

      let allModels = [];
      if (typeof API !== 'undefined') {
        if (typeof API.getModels === 'function') allModels = await API.getModels({ sortBy: 'sets' }).catch(() => []);
        else if (typeof API.getRoommates === 'function') allModels = await API.getRoommates().catch(() => []);
        else if (typeof API.getPets === 'function') allModels = await API.getPets().catch(() => []);
        else if (typeof API.getCast === 'function') allModels = await API.getCast().catch(() => []);
      }
      if (!allModels || allModels.length === 0) {
        try {
          const res = await fetch('/api/models');
          if (res.ok) allModels = await res.json();
        } catch (_) {}
      }

      const sets = [...(model.sets || model.scenes || model.recent_sets || model.photosets || [])];
      const chronoSorted = [...sets].sort((a, b) => {
        const dA = a.shoot_date || a.release_date || '';
        const dB = b.shoot_date || b.release_date || '';
        if (dA && dB && dA !== dB) return dA.localeCompare(dB);
        return (a.set_number || 0) - (b.set_number || 0);
      });

      const debutSet = chronoSorted.length > 0 ? chronoSorted[0] : null;
      const latestSet = chronoSorted.length > 0 ? chronoSorted[chronoSorted.length - 1] : null;

      const sigSet = [...sets].sort((a, b) => {
        const score = (s) => {
          let sc = (Number(s.rating) || 5.0) * 30;
          if (s.type === 'hybrid') sc += 300;
          else if (s.type === 'video') sc += 200;
          sc += Math.min(60, (s.video_duration || 0) / 30);
          return sc;
        };
        return score(b) - score(a);
      })[0] || debutSet;

      const scenicSet = sets.find(s => s.shoot_location && s.id !== debutSet?.id && s.id !== sigSet?.id) || sets[1] || debutSet;

      cvState.model = model;
      cvState.allModels = allModels;
      cvState.isOpen = true;
      if (initialTemplate) {
        cvState.activeTemplate = initialTemplate;
      }
      cvState.selectedPhotos = {
        headshot: model.avatar_url || (sets[0] && sets[0].cover_image) || '/assets/demo/avatars/default.webp',
        slot1: debutSet?.cover_image || model.avatar_url,
        slot2: sigSet?.cover_image || model.banner_url || model.avatar_url,
        slot3: scenicSet?.cover_image || model.banner_url || model.avatar_url,
        slot4: latestSet?.cover_image || model.avatar_url
      };

      cvState.idCard.badgeNumber = generateDefaultBadgeNumber(model, sets);
      cvState.idCard.issueStatus = model.deathdate ? 'IN MEMORIAM • HONORARY VAULT PASS' : 'ACTIVE RESIDENT • ALL-STAGE CLEARANCE';

      // Compute performer rank for Certificate defaults
      const modelsBySets = [...allModels].sort((a, b) => (b.set_count || 0) - (a.set_count || 0));
      const rankIdx = modelsBySets.findIndex(x => String(x.id) === String(model.id) || x.slug === model.slug);
      const modelRank = rankIdx !== -1 ? rankIdx + 1 : 1;

      const rankTitles = {
        1: '👑 #1 MOST FEATURED STUDIO HEADLINER — GRAND IMPERIAL HALL OF FAME',
        2: '🥈 #2 MOST FEATURED STUDIO STAR — PLATINUM SOVEREIGN LAUREATE',
        3: '🥉 #3 MOST FEATURED STUDIO STAR — BRONZE CROWN DISTINCTION',
        4: '🏆 #4 TOP FEATURED STUDIO STAR — ELITE HALL OF FAME INDUCTEE',
        5: '🏆 #5 TOP FEATURED STUDIO STAR — ELITE HALL OF FAME INDUCTEE'
      };
      cvState.certificate.awardTitle = rankTitles[modelRank] || `🏆 RANK #${modelRank} STUDIO HALL OF FAME EXCELLENCE AWARD`;
      if (modelRank === 2) cvState.certificate.theme = 'platinum';
      else if (modelRank >= 4) cvState.certificate.theme = 'gold';
      else cvState.certificate.theme = 'gold';

      const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
      const videoSetsCount = sets.filter(s => s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0)).length;
      const avgRating = Number(model.itc_rating) || Number(model.stats?.studioRating) || 5.0;

      cvState.certificate.citation = `In formal recognition of extraordinary artistic distinction, iconic screen presence, and landmark contributions to the Studio Vault Archive. Having headlined ${sets.length} exclusive productions (${videoSetsCount} Ultra-HD 4K cinema releases and ${totalPhotos.toLocaleString()} master photographic stills) with an acclaimed ★ ${avgRating.toFixed(2)} Studio Rating, ${model.name} is hereby enshrined in the Top Featured Hall of Fame.`;

      // Initialize Magazine Cover defaults from studio & performer data
      const pubProfile = getStudioPublicationProfile();
      const debutYear = (debutSet?.shoot_date || debutSet?.release_date || '2022').slice(0, 4);
      const latestYear = (latestSet?.shoot_date || latestSet?.release_date || new Date().getFullYear().toString()).slice(0, 4);
      const uniqueLocs = [...new Set(sets.map(s => s.shoot_location).filter(Boolean))];
      const locHeadline = uniqueLocs.length > 0
        ? `SHOT ON LOCATION IN ${uniqueLocs.slice(0, 2).join(' & ').toUpperCase()}`
        : `EXCLUSIVE STUDIO SESSIONS (${debutYear}–${latestYear})`;

      cvState.magazine.masthead = pubProfile.masthead;
      cvState.magazine.strapline = pubProfile.strapline;
      cvState.magazine.priceLine = pubProfile.price;
      cvState.magazine.issueLine = `ISSUE NO. ${String(sets.length || 1).padStart(2, '0')} • ${modelRank <= 5 ? `#${modelRank} HALL OF FAME COLLECTOR'S ISSUE` : 'SPECIAL MONOGRAPH EDITION'}`;
      cvState.magazine.mainHeadline = String(model.name || 'COVER STAR').toUpperCase();
      cvState.magazine.subHeadline = `Inside Her ${sets.length}-Release Master Archive • ${videoSetsCount} Ultra-HD 4K Films & ${totalPhotos.toLocaleString()} Uncompressed Stills`;
      cvState.magazine.storyLeft1 = sigSet
        ? `SIGNATURE FEATURE: #${sigSet.set_number || 1} "${sigSet.title}"`
        : `DEBUT TO ICON: THE COMPLETE STUDIO RETROSPECTIVE`;
      cvState.magazine.storyLeft2 = locHeadline;
      cvState.magazine.storyRight1 = `THE VITAL DOSSIER: ${model.measurements || 'Pure Elegance'} • ${model.height ? `${model.height} CM` : 'Iconic Stature'} • ★ ${avgRating.toFixed(2)} RATED`;

      cvState.customNotes = (model.bio && model.bio.trim() && !model.bio.includes('Resident studio model featured across'))
        ? model.bio.trim()
        : `Featured exclusive resident artist renowned for exceptional on-screen charisma, 100% 4K UHD video productions, and acclaimed solo & collaborative performances across the studio vault archive.`;

      ensureCvModalDom();
      renderCvModal();

      document.body.classList.add('cv-modal-open');
    } catch (err) {
      console.error('[CV Generator] Failed to initialize:', err);
      if (typeof window.showToast === 'function') {
        window.showToast('Failed to open CV / ID Studio: ' + err.message);
      }
    }
  }

  /**
   * Direct shortcut to open the Studio ID Card / Work Pass Generator
   */
  function openPerformerIdCardModal(modelSlug) {
    return openPerformerCvModal(modelSlug, 'id-card');
  }

  /**
   * Direct shortcut to open the Luxury Editorial Magazine Cover Generator
   */
  function openPerformerMagazineModal(modelSlug) {
    return openPerformerCvModal(modelSlug, 'magazine');
  }

  /**
   * Direct shortcut to open the Hall of Fame Certificate Generator for a performer or Top #1 Star
   */
  async function openPerformerCertificateModal(modelSlug) {
    if (!modelSlug) {
      try {
        let models = cvState.allModels;
        if (!models || models.length === 0) {
          if (typeof API !== 'undefined' && typeof API.getModels === 'function') {
            models = await API.getModels({ sortBy: 'sets' });
          } else {
            const res = await fetch('/api/models');
            if (res.ok) models = await res.json();
          }
        }
        const sorted = [...(models || [])].sort((a, b) => (b.set_count || 0) - (a.set_count || 0));
        if (sorted.length > 0) {
          modelSlug = sorted[0].slug || sorted[0].id;
        }
      } catch (_) {}
    }
    return openPerformerCvModal(modelSlug, 'certificate');
  }

  /**
   * Close the CV modal
   */
  function closePerformerCvModal() {
    cvState.isOpen = false;
    cvState.photoPickerTarget = null;
    const backdrop = document.getElementById('cvModalBackdrop');
    if (backdrop) backdrop.classList.remove('active');
    document.body.classList.remove('cv-modal-open');
  }

  /**
   * Ensure modal wrapper exists in DOM
   */
  function ensureCvModalDom() {
    let backdrop = document.getElementById('cvModalBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'cvModalBackdrop';
      backdrop.className = 'cv-modal-backdrop';
      backdrop.innerHTML = `
        <div class="cv-modal-window" id="cvModalWindow">
          <!-- Injected dynamically via renderCvModal() -->
        </div>
      `;
      document.body.appendChild(backdrop);

      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closePerformerCvModal();
      });

      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && cvState.isOpen) {
          if (cvState.photoPickerTarget) {
            window.closeCvPhotoPicker();
          } else {
            closePerformerCvModal();
          }
        }
      });
    }
    backdrop.classList.add('active');
  }

  /**
   * Render Sidebar Controls based on activeTemplate ('id-card' | 'certificate' vs CV templates)
   */
  function renderSidebarControlsHtml() {
    const m = cvState.model;
    if (cvState.activeTemplate === 'magazine') {
      const mag = cvState.magazine;
      return `
        <!-- Cover & Feature Spread Photo Selection -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">
            <span>📰 Cover &amp; Feature Photos</span>
            <button type="button" class="cv-photo-slot-btn" style="background:rgba(251,191,36,0.16); border:1px solid rgba(251,191,36,0.45); color:#fbbf24; border-radius:4px; padding:2px 7px; cursor:pointer; font-size:9.5px;" onclick="window.cycleMagazineCoverPhoto()" title="Cycle through performer portrait and release cover artworks">
              🔄 Next Cover Art
            </button>
          </span>
          <div class="cv-photo-slots-grid">
            <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('headshot')" title="Click to choose Main Magazine Cover Photo">
              <img src="${cvState.selectedPhotos.headshot}" alt="Main Cover" class="cv-photo-slot-img">
              <div class="cv-photo-slot-meta">
                <span class="cv-photo-slot-tag">Main Cover</span>
                <span class="cv-photo-slot-btn">Swap</span>
              </div>
            </div>
            <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot2')" title="Click to choose Inset Cover Box Photo">
              <img src="${cvState.selectedPhotos.slot2}" alt="Inset Cover" class="cv-photo-slot-img">
              <div class="cv-photo-slot-meta">
                <span class="cv-photo-slot-tag">Inset Feature</span>
                <span class="cv-photo-slot-btn">Swap</span>
              </div>
            </div>
            <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot1')" title="Click to choose Inside Spread Photo 1">
              <img src="${cvState.selectedPhotos.slot1}" alt="Spread 1" class="cv-photo-slot-img">
              <div class="cv-photo-slot-meta">
                <span class="cv-photo-slot-tag">Spread #1</span>
                <span class="cv-photo-slot-btn">Swap</span>
              </div>
            </div>
            <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot4')" title="Click to choose Inside Spread Photo 2">
              <img src="${cvState.selectedPhotos.slot4}" alt="Spread 2" class="cv-photo-slot-img">
              <div class="cv-photo-slot-meta">
                <span class="cv-photo-slot-tag">Spread #2</span>
                <span class="cv-photo-slot-btn">Swap</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Magazine Edition Layout -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">📐 Magazine Layout &amp; Spread Mode</span>
          <div class="cv-toggle-pills" style="display:grid; grid-template-columns:1fr; gap:5px;">
            <div class="cv-toggle-pill ${mag.layout === 'vogue' ? 'active' : ''}" onclick="window.updateMagazineConfig('layout', 'vogue')">
              <span>📰 Haute Editorial Cover (Full-Bleed)</span>
            </div>
            <div class="cv-toggle-pill ${mag.layout === 'collector' ? 'active' : ''}" onclick="window.updateMagazineConfig('layout', 'collector')">
              <span>👑 Collector's Framed Monograph</span>
            </div>
            <div class="cv-toggle-pill ${mag.layout === 'spread' ? 'active' : ''}" onclick="window.updateMagazineConfig('layout', 'spread')">
              <span>📖 2-Page Cover + Inside Feature Spread</span>
            </div>
          </div>
        </div>

        <!-- Masthead & Foil Palette -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">🎨 Masthead &amp; Foil Palette</span>
          <div class="cv-toggle-pills" style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
            <div class="cv-toggle-pill ${mag.theme === 'gold' ? 'active' : ''}" onclick="window.updateMagazineConfig('theme', 'gold')">
              <span>👑 24K Gold Foil</span>
            </div>
            <div class="cv-toggle-pill ${mag.theme === 'ruby' ? 'active' : ''}" onclick="window.updateMagazineConfig('theme', 'ruby')">
              <span>💋 Crimson Vogue</span>
            </div>
            <div class="cv-toggle-pill ${mag.theme === 'platinum' ? 'active' : ''}" onclick="window.updateMagazineConfig('theme', 'platinum')">
              <span>💿 Silver &amp; Cyan</span>
            </div>
            <div class="cv-toggle-pill ${mag.theme === 'noir' ? 'active' : ''}" onclick="window.updateMagazineConfig('theme', 'noir')">
              <span>🤍 Ivory Minimal</span>
            </div>
          </div>
        </div>

        <!-- Cover Vertical Framing -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">🎯 Cover Photo Framing Focus</span>
          <div class="cv-toggle-pills" style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px;">
            <div class="cv-toggle-pill ${mag.focalY === 'top' ? 'active' : ''}" style="justify-content:center;" onclick="window.updateMagazineConfig('focalY', 'top')">
              <span>⬆️ Top</span>
            </div>
            <div class="cv-toggle-pill ${mag.focalY === 'center' ? 'active' : ''}" style="justify-content:center;" onclick="window.updateMagazineConfig('focalY', 'center')">
              <span>⏺️ Center</span>
            </div>
            <div class="cv-toggle-pill ${mag.focalY === 'bottom' ? 'active' : ''}" style="justify-content:center;" onclick="window.updateMagazineConfig('focalY', 'bottom')">
              <span>⬇️ Lower</span>
            </div>
          </div>
        </div>

        <!-- Masthead Title & Issue Line -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">🏛️ Magazine Masthead &amp; Issue</span>
          <input type="text" class="cv-ctrl-select" style="cursor:text; font-weight:700; margin-bottom:5px;" value="${safe(mag.masthead)}" placeholder="Masthead Title (e.g. IN THE CRACK)" oninput="window.updateMagazineConfig('masthead', this.value)">
          <input type="text" class="cv-ctrl-select" style="cursor:text; font-size:11px;" value="${safe(mag.issueLine)}" placeholder="Issue Number / Edition" oninput="window.updateMagazineConfig('issueLine', this.value)">
        </div>

        <!-- Cover Star Headline & Subhead -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">✨ Cover Star Headline &amp; Lead</span>
          <input type="text" class="cv-ctrl-select" style="cursor:text; font-weight:700; margin-bottom:5px;" value="${safe(mag.mainHeadline)}" placeholder="Cover Star Headline" oninput="window.updateMagazineConfig('mainHeadline', this.value)">
          <textarea class="cv-ctrl-textarea" style="min-height:48px;" oninput="window.updateMagazineConfig('subHeadline', this.value)">${safe(mag.subHeadline)}</textarea>
        </div>

        <!-- Cover Teaser Lines -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">📰 Cover Story Teasers</span>
          <input type="text" class="cv-ctrl-select" style="cursor:text; font-size:11px; margin-bottom:5px;" value="${safe(mag.storyLeft1)}" placeholder="Feature Teaser #1" oninput="window.updateMagazineConfig('storyLeft1', this.value)">
          <input type="text" class="cv-ctrl-select" style="cursor:text; font-size:11px; margin-bottom:5px;" value="${safe(mag.storyLeft2)}" placeholder="Feature Teaser #2" oninput="window.updateMagazineConfig('storyLeft2', this.value)">
          <input type="text" class="cv-ctrl-select" style="cursor:text; font-size:11px;" value="${safe(mag.storyRight1)}" placeholder="Vitals / Dossier Callout" oninput="window.updateMagazineConfig('storyRight1', this.value)">
        </div>

        <!-- Magazine Elements Toggles -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">⚙️ Cover Elements</span>
          <div class="cv-toggle-pills">
            ${renderMagazineTogglePill('showSeal', '🏅 Foil Issue Seal')}
            ${renderMagazineTogglePill('showInsetPhoto', '🖼️ Inset Preview')}
            ${renderMagazineTogglePill('showCoverStories', '📰 Story Teasers')}
            ${renderMagazineTogglePill('showStatsStrip', '📊 Career KPI Bar')}
            ${renderMagazineTogglePill('showBarcode', '🏷️ Retail UPC Code')}
          </div>
        </div>
      `;
    }
    if (cvState.activeTemplate === 'certificate') {
      const cert = cvState.certificate;
      const topFive = [...cvState.allModels]
        .sort((a, b) => (b.set_count || 0) - (a.set_count || 0))
        .slice(0, 5);
      const rankIcons = ['👑', '🥈', '🥉', '★', '★'];

      return `
        <!-- Top 5 Featured Stars Quick Switcher -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">
            <span>🏆 Top 5 Featured Stars</span>
            <span style="font-size:9.5px; color:#fbbf24; text-transform:none;">1-Click Switch</span>
          </span>
          <div class="cert-top5-switcher">
            ${topFive.map((star, idx) => {
              const isCurrent = String(star.id) === String(m.id) || star.slug === m.slug;
              return `
                <button type="button" class="cert-top5-btn ${isCurrent ? 'active' : ''}" onclick="window.openPerformerCertificateModal('${star.slug || star.id}')">
                  <span class="cert-top5-rank">${rankIcons[idx]} #${idx + 1}</span>
                  <img src="${star.avatar_url || '/assets/demo/avatars/default.webp'}" alt="${safe(star.name)}" class="cert-top5-avatar">
                  <span class="cert-top5-name">${safe(star.name)}</span>
                  <span class="cert-top5-sets">${star.set_count || 0} sets</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Certificate Medallion & Triptych Photos -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">
            <span>🖼️ Medallion &amp; Triptych Stills</span>
            <span style="font-size:9.5px; color:#38bdf8; text-transform:none;">Click to swap</span>
          </span>
          <div class="cv-photo-slots-grid">
            <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('headshot')" title="Click to swap Medallion Portrait">
              <img src="${cvState.selectedPhotos.headshot}" alt="Medallion" class="cv-photo-slot-img">
              <div class="cv-photo-slot-meta">
                <span class="cv-photo-slot-tag">Medallion</span>
                <span class="cv-photo-slot-btn">Swap</span>
              </div>
            </div>
            <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot1')" title="Click to swap Triptych Still 1">
              <img src="${cvState.selectedPhotos.slot1}" alt="Still 1" class="cv-photo-slot-img">
              <div class="cv-photo-slot-meta">
                <span class="cv-photo-slot-tag">Triptych #1</span>
                <span class="cv-photo-slot-btn">Swap</span>
              </div>
            </div>
            <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot2')" title="Click to swap Triptych Still 2">
              <img src="${cvState.selectedPhotos.slot2}" alt="Still 2" class="cv-photo-slot-img">
              <div class="cv-photo-slot-meta">
                <span class="cv-photo-slot-tag">Triptych #2</span>
                <span class="cv-photo-slot-btn">Swap</span>
              </div>
            </div>
            <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot4')" title="Click to swap Triptych Still 3">
              <img src="${cvState.selectedPhotos.slot4}" alt="Still 3" class="cv-photo-slot-img">
              <div class="cv-photo-slot-meta">
                <span class="cv-photo-slot-tag">Triptych #3</span>
                <span class="cv-photo-slot-btn">Swap</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Certificate Orientation -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">📐 Certificate Format</span>
          <div class="cv-toggle-pills" style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
            <div class="cv-toggle-pill ${cert.layout === 'landscape' ? 'active' : ''}" style="justify-content:center;" onclick="window.updateCertificateConfig('layout', 'landscape')">
              <span>📜 Landscape Diploma</span>
            </div>
            <div class="cv-toggle-pill ${cert.layout === 'portrait' ? 'active' : ''}" style="justify-content:center;" onclick="window.updateCertificateConfig('layout', 'portrait')">
              <span>🏛️ Portrait Plaque</span>
            </div>
          </div>
        </div>

        <!-- Ornamental Finish Theme -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">🎨 Ornamental Finish &amp; Foil</span>
          <div class="cv-toggle-pills" style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
            <div class="cv-toggle-pill ${cert.theme === 'gold' ? 'active' : ''}" onclick="window.updateCertificateConfig('theme', 'gold')">
              <span>👑 24K Imperial Gold</span>
            </div>
            <div class="cv-toggle-pill ${cert.theme === 'platinum' ? 'active' : ''}" onclick="window.updateCertificateConfig('theme', 'platinum')">
              <span>💿 Platinum &amp; Cyan</span>
            </div>
            <div class="cv-toggle-pill ${cert.theme === 'ruby' ? 'active' : ''}" onclick="window.updateCertificateConfig('theme', 'ruby')">
              <span>💎 Royal Crimson</span>
            </div>
            <div class="cv-toggle-pill ${cert.theme === 'parchment' ? 'active' : ''}" onclick="window.updateCertificateConfig('theme', 'parchment')">
              <span>🏛️ Ivory Parchment</span>
            </div>
          </div>
        </div>

        <!-- Award Honorific Title -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">🏅 Official Award Title</span>
          <input type="text" class="cv-ctrl-select" style="cursor:text;" value="${safe(cert.awardTitle)}" oninput="window.updateCertificateConfig('awardTitle', this.value)">
        </div>

        <!-- Formal Commendation Citation -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">✍️ Formal Commendation Citation</span>
          <textarea class="cv-ctrl-textarea" oninput="window.updateCertificateConfig('citation', this.value)">${safe(cert.citation)}</textarea>
        </div>

        <!-- Certificate Elements Toggles -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">⚙️ Certificate Elements</span>
          <div class="cv-toggle-pills">
            ${renderCertificateTogglePill('showFiligree', '✨ Corner Filigree')}
            ${renderCertificateTogglePill('showSeal', '🏅 24K Foil Seal')}
            ${renderCertificateTogglePill('showMetrics', '📊 5-Pillar Metrics')}
            ${renderCertificateTogglePill('showTriptych', '🖼️ 3-Still Triptych')}
            ${renderCertificateTogglePill('showSignatures', '✒️ Signatures &amp; QR')}
          </div>
        </div>
      `;
    }

    if (cvState.activeTemplate === 'id-card') {
      const ic = cvState.idCard;
      return `
        <!-- ID Card Photo Selection -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">
            <span>🪪 ID Portrait &amp; Action Photo</span>
            <span style="font-size:9.5px; color:#38bdf8; text-transform:none;">Click to swap</span>
          </span>
          <div class="cv-photo-slots-grid">
            <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('headshot')" title="Click to swap ID Badge Portrait">
              <img src="${cvState.selectedPhotos.headshot}" alt="ID Portrait" class="cv-photo-slot-img">
              <div class="cv-photo-slot-meta">
                <span class="cv-photo-slot-tag">ID Portrait</span>
                <span class="cv-photo-slot-btn">Swap</span>
              </div>
            </div>
            <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot2')" title="Click to swap Back Card Watermark / Secondary Still">
              <img src="${cvState.selectedPhotos.slot2}" alt="Secondary Still" class="cv-photo-slot-img">
              <div class="cv-photo-slot-meta">
                <span class="cv-photo-slot-tag">Back Still</span>
                <span class="cv-photo-slot-btn">Swap</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Badge Orientation / Format -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">📐 Badge Format &amp; Orientation</span>
          <div class="cv-toggle-pills" style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
            <div class="cv-toggle-pill ${ic.layout === 'vertical' ? 'active' : ''}" style="justify-content:center;" onclick="window.updateIdCardConfig('layout', 'vertical')">
              <span>🪪 Vertical VIP Pass</span>
            </div>
            <div class="cv-toggle-pill ${ic.layout === 'horizontal' ? 'active' : ''}" style="justify-content:center;" onclick="window.updateIdCardConfig('layout', 'horizontal')">
              <span>💳 Horizontal Work ID</span>
            </div>
          </div>
        </div>

        <!-- Accent Color Theme -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">🎨 Credential Security Theme</span>
          <div class="cv-toggle-pills" style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
            <div class="cv-toggle-pill ${ic.theme === 'cyan' ? 'active' : ''}" onclick="window.updateIdCardConfig('theme', 'cyan')">
              <span>🔮 Cyber Cyan</span>
            </div>
            <div class="cv-toggle-pill ${ic.theme === 'gold' ? 'active' : ''}" onclick="window.updateIdCardConfig('theme', 'gold')">
              <span>👑 Imperial Gold</span>
            </div>
            <div class="cv-toggle-pill ${ic.theme === 'ruby' ? 'active' : ''}" onclick="window.updateIdCardConfig('theme', 'ruby')">
              <span>💎 Crimson Ruby</span>
            </div>
            <div class="cv-toggle-pill ${ic.theme === 'emerald' ? 'active' : ''}" onclick="window.updateIdCardConfig('theme', 'emerald')">
              <span>🟢 Emerald VIP</span>
            </div>
          </div>
        </div>

        <!-- Clearance Tier -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">🛡️ Security Clearance Level</span>
          <select class="cv-ctrl-select" onchange="window.updateIdCardConfig('clearance', this.value)">
            <option value="LEVEL 5 • ALL-ACCESS VIP TALENT" ${ic.clearance === 'LEVEL 5 • ALL-ACCESS VIP TALENT' ? 'selected' : ''}>Level 5 • All-Access VIP Talent</option>
            <option value="LEVEL 4 • EXCLUSIVE CONTRACT ARTIST" ${ic.clearance === 'LEVEL 4 • EXCLUSIVE CONTRACT ARTIST' ? 'selected' : ''}>Level 4 • Exclusive Contract Artist</option>
            <option value="LEVEL 3 • FEATURED STUDIO CAST" ${ic.clearance === 'LEVEL 3 • FEATURED STUDIO CAST' ? 'selected' : ''}>Level 3 • Featured Studio Cast</option>
            <option value="LEVEL 5 • HALL OF FAME LEGEND" ${ic.clearance === 'LEVEL 5 • HALL OF FAME LEGEND' ? 'selected' : ''}>Level 5 • Hall of Fame Legend</option>
          </select>
        </div>

        <!-- Studio Division -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">🎬 Assigned Studio Division</span>
          <select class="cv-ctrl-select" onchange="window.updateIdCardConfig('department', this.value)">
            <option value="4K UHD PRODUCTION & EDITORIAL" ${ic.department === '4K UHD PRODUCTION & EDITORIAL' ? 'selected' : ''}>4K UHD Production &amp; Editorial</option>
            <option value="MAIN STAGE & LOCATION ROSTER" ${ic.department === 'MAIN STAGE & LOCATION ROSTER' ? 'selected' : ''}>Main Stage &amp; Location Roster</option>
            <option value="INTERNATIONAL TALENT DIVISION" ${ic.department === 'INTERNATIONAL TALENT DIVISION' ? 'selected' : ''}>International Talent Division</option>
            <option value="EXCLUSIVE COVER & STILLS UNIT" ${ic.department === 'EXCLUSIVE COVER & STILLS UNIT' ? 'selected' : ''}>Exclusive Cover &amp; Stills Unit</option>
          </select>
        </div>

        <!-- Custom Serial / Badge ID -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">🔢 Credential Serial / Badge No.</span>
          <input type="text" class="cv-ctrl-select" style="cursor:text; font-family:var(--font-mono, monospace);" value="${safe(ic.badgeNumber)}" oninput="window.updateIdCardConfig('badgeNumber', this.value)">
        </div>

        <!-- Card Elements Toggles -->
        <div class="cv-ctrl-group">
          <span class="cv-ctrl-label">⚙️ Work Card Elements</span>
          <div class="cv-toggle-pills">
            ${renderIdCardTogglePill('showBack', '🔄 Back Side')}
            ${renderIdCardTogglePill('showLanyard', '📎 Lanyard Slot')}
            ${renderIdCardTogglePill('showHologram', '✨ Hologram Seal')}
            ${renderIdCardTogglePill('showBiometrics', '📐 Biometrics')}
            ${renderIdCardTogglePill('showKpis', '📊 Studio KPIs')}
            ${renderIdCardTogglePill('showBarcode', '📱 QR & Barcode')}
            ${renderIdCardTogglePill('showSignature', '✒️ Signature')}
          </div>
        </div>
      `;
    }

    return `
      <!-- Photo Slot Selection -->
      <div class="cv-ctrl-group">
        <span class="cv-ctrl-label">
          <span>🖼️ Comp Card Photos</span>
          <span style="font-size:9.5px; color:#38bdf8; text-transform:none;">Click to swap</span>
        </span>
        <div class="cv-photo-slots-grid">
          <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('headshot')" title="Click to swap Headshot / Portrait">
            <img src="${cvState.selectedPhotos.headshot}" alt="Headshot" class="cv-photo-slot-img">
            <div class="cv-photo-slot-meta">
              <span class="cv-photo-slot-tag">Headshot</span>
              <span class="cv-photo-slot-btn">Edit</span>
            </div>
          </div>

          <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot1')" title="Click to swap Look 1 (Debut)">
            <img src="${cvState.selectedPhotos.slot1}" alt="Look 1" class="cv-photo-slot-img">
            <div class="cv-photo-slot-meta">
              <span class="cv-photo-slot-tag">Debut Look</span>
              <span class="cv-photo-slot-btn">Edit</span>
            </div>
          </div>

          <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot2')" title="Click to swap Look 2 (Signature)">
            <img src="${cvState.selectedPhotos.slot2}" alt="Look 2" class="cv-photo-slot-img">
            <div class="cv-photo-slot-meta">
              <span class="cv-photo-slot-tag">Signature 4K</span>
              <span class="cv-photo-slot-btn">Edit</span>
            </div>
          </div>

          <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot3')" title="Click to swap Look 3 (Scenic)">
            <img src="${cvState.selectedPhotos.slot3}" alt="Look 3" class="cv-photo-slot-img">
            <div class="cv-photo-slot-meta">
              <span class="cv-photo-slot-tag">Scenic Feature</span>
              <span class="cv-photo-slot-btn">Edit</span>
            </div>
          </div>

          <div class="cv-photo-slot-card" onclick="window.openCvPhotoPicker('slot4')" title="Click to swap Look 4 (Latest)" style="grid-column: span 2;">
            <img src="${cvState.selectedPhotos.slot4}" alt="Look 4" class="cv-photo-slot-img" style="aspect-ratio: 21/9;">
            <div class="cv-photo-slot-meta">
              <span class="cv-photo-slot-tag">Look 4: Latest Appearance</span>
              <span class="cv-photo-slot-btn">Edit</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Section Toggles -->
      <div class="cv-ctrl-group">
        <span class="cv-ctrl-label">📋 Dossier Sections</span>
        <div class="cv-toggle-pills">
          ${renderSectionTogglePill('biometrics', '👤 Vitals')}
          ${renderSectionTogglePill('kpis', '📊 KPI Metrics')}
          ${renderSectionTogglePill('lookbook', '📸 Lookbook')}
          ${renderSectionTogglePill('tags', '🏷️ Specialties')}
          ${renderSectionTogglePill('filmography', '🎬 Filmography')}
          ${renderSectionTogglePill('costars', '👭 Co-Stars')}
          ${renderSectionTogglePill('locations', '📍 Locations')}
          ${renderSectionTogglePill('milestones', '🌟 Accolades')}
          ${renderSectionTogglePill('notes', '✍️ Casting Notes')}
        </div>
      </div>

      <!-- Filmography Scope Filter -->
      <div class="cv-ctrl-group">
        <span class="cv-ctrl-label">🎬 Filmography Scope</span>
        <select class="cv-ctrl-select" onchange="window.setCvFilmographyScope(this.value)">
          <option value="all" ${cvState.filmographyScope === 'all' ? 'selected' : ''}>All Vault Productions (${m.sets?.length || 0})</option>
          <option value="highlights" ${cvState.filmographyScope === 'highlights' ? 'selected' : ''}>Flagship &amp; Top Rated Only (Rating &ge; 4.8)</option>
          <option value="video" ${cvState.filmographyScope === 'video' ? 'selected' : ''}>4K Video Releases Only</option>
          <option value="photo" ${cvState.filmographyScope === 'photo' ? 'selected' : ''}>Photo Shoots Only</option>
        </select>
      </div>

      <!-- Editable Casting Notes -->
      <div class="cv-ctrl-group">
        <span class="cv-ctrl-label">✍️ Editorial / Casting Notes</span>
        <textarea class="cv-ctrl-textarea" placeholder="Add custom casting notes or review quote..." oninput="window.updateCvNotes(this.value)">${safe(cvState.customNotes)}</textarea>
      </div>
    `;
  }

  /**
   * Render complete CV / ID Studio Window (Header, Controls, Canvas)
   */
  function renderCvModal() {
    const win = document.getElementById('cvModalWindow');
    if (!win || !cvState.model) return;

    const m = cvState.model;
    const isIdCard = cvState.activeTemplate === 'id-card';
    const isCert = cvState.activeTemplate === 'certificate';
    const isMag = cvState.activeTemplate === 'magazine';

    const headerIcon = isMag ? '📰' : (isCert ? '🏆' : (isIdCard ? '🪪' : '📄'));
    const headerTitle = isMag
      ? 'Luxury Editorial Magazine Cover &amp; Feature Spread Studio'
      : (isCert
          ? 'Top 5 Featured Stars — Hall of Fame Certificate Studio'
          : (isIdCard ? 'Studio VIP ID Card &amp; Work Pass Generator' : 'Performer Talent CV &amp; Comp Card Studio'));

    win.innerHTML = `
      <!-- Header Bar -->
      <div class="cv-modal-header">
        <div class="cv-modal-title-group">
          <div class="cv-modal-icon-badge">${headerIcon}</div>
          <div>
            <h2 class="cv-modal-heading">${headerTitle}</h2>
            <div class="cv-modal-sub">Studio Credentials • ${safe(m.name)} • High-Resolution Print, PDF &amp; PNG Export</div>
          </div>
        </div>

        <!-- Template Switcher Pills -->
        <div class="cv-template-pills">
          <button type="button" class="cv-tpl-btn ${cvState.activeTemplate === 'comp-card' ? 'active' : ''}" onclick="window.setCvTemplate('comp-card')">
            🌟 Comp Card
          </button>
          <button type="button" class="cv-tpl-btn ${cvState.activeTemplate === 'dossier' ? 'active' : ''}" onclick="window.setCvTemplate('dossier')">
            🎬 Filmography
          </button>
          <button type="button" class="cv-tpl-btn ${cvState.activeTemplate === 'classic' ? 'active' : ''}" onclick="window.setCvTemplate('classic')">
            📄 Classic Print
          </button>
          <button type="button" class="cv-tpl-btn ${cvState.activeTemplate === 'id-card' ? 'active' : ''}" onclick="window.setCvTemplate('id-card')">
            🪪 ID / Work Card
          </button>
          <button type="button" class="cv-tpl-btn ${cvState.activeTemplate === 'certificate' ? 'active' : ''}" onclick="window.setCvTemplate('certificate')">
            🏆 Hall of Fame Certificate
          </button>
          <button type="button" class="cv-tpl-btn ${cvState.activeTemplate === 'magazine' ? 'active' : ''}" onclick="window.setCvTemplate('magazine')">
            📰 Magazine Cover
          </button>
        </div>

        <!-- Action Buttons -->
        <div class="cv-modal-actions">
          <button type="button" class="cv-action-btn cv-btn-print" onclick="window.printPerformerCv()" title="Print or Save as Single-Page PDF">
            🖨️ Print / PDF
          </button>
          ${isMag ? `
            <button type="button" class="cv-action-btn cv-btn-secondary" style="border-color:rgba(244,63,94,0.55); color:#fb7185;" onclick="window.downloadMagazinePng()" title="Download High-Resolution Magazine Cover PNG">
              🖼️ Save Cover PNG
            </button>
          ` : isCert ? `
            <button type="button" class="cv-action-btn cv-btn-secondary" style="border-color:rgba(245,158,11,0.5); color:#fbbf24;" onclick="window.downloadCertificatePng()" title="Download Framed High-Resolution Hall of Fame Certificate PNG">
              🖼️ Save Certificate PNG
            </button>
          ` : isIdCard ? `
            <button type="button" class="cv-action-btn cv-btn-secondary" style="border-color:rgba(0,229,255,0.4); color:#38bdf8;" onclick="window.downloadIdCardPng()" title="Download High-Res PNG Image of Studio ID Card">
              🖼️ Save ID PNG
            </button>
          ` : `
            <button type="button" class="cv-action-btn cv-btn-secondary" onclick="window.copyCvMarkdown()" title="Copy Markdown Resume to Clipboard">
              📋 Copy Markdown
            </button>
          `}
          <button type="button" class="cv-action-btn cv-btn-secondary" onclick="window.downloadCvJson()" title="Export JSON Talent Dossier">
            💾 JSON
          </button>
          <button type="button" class="cv-btn-close" onclick="window.closePerformerCvModal()" title="Close">&times;</button>
        </div>
      </div>

      <!-- Main Body -->
      <div class="cv-modal-body">
        <!-- Sidebar Controls -->
        <div class="cv-sidebar-controls" id="cvSidebarControls">
          ${renderSidebarControlsHtml()}
        </div>

        <!-- Live Interactive Preview Canvas Stage -->
        <div class="cv-preview-stage cv-template-${cvState.activeTemplate}" id="cvPreviewStage">
          ${renderActiveCanvasHtml()}
        </div>

        <!-- Optional Photo Picker Flyout (Hidden by default) -->
        <div id="cvPhotoPickerFlyout" class="cv-photo-picker-flyout" style="display:none;">
          <!-- Injected when opened -->
        </div>
      </div>
    `;
  }

  function renderSectionTogglePill(key, label) {
    const active = cvState.sections[key];
    return `
      <div class="cv-toggle-pill ${active ? 'active' : ''}" onclick="window.toggleCvSection('${key}')">
        <span>${active ? '☑' : '☐'}</span>
        <span>${label}</span>
      </div>
    `;
  }

  function renderIdCardTogglePill(key, label) {
    const active = Boolean(cvState.idCard[key]);
    return `
      <div class="cv-toggle-pill ${active ? 'active' : ''}" onclick="window.toggleIdCardOption('${key}')">
        <span>${active ? '☑' : '☐'}</span>
        <span>${label}</span>
      </div>
    `;
  }

  function renderCertificateTogglePill(key, label) {
    const active = Boolean(cvState.certificate[key]);
    return `
      <div class="cv-toggle-pill ${active ? 'active' : ''}" onclick="window.toggleCertificateOption('${key}')">
        <span>${active ? '☑' : '☐'}</span>
        <span>${label}</span>
      </div>
    `;
  }

  function renderMagazineTogglePill(key, label) {
    const active = Boolean(cvState.magazine[key]);
    return `
      <div class="cv-toggle-pill ${active ? 'active' : ''}" onclick="window.toggleMagazineOption('${key}')">
        <span>${active ? '☑' : '☐'}</span>
        <span>${label}</span>
      </div>
    `;
  }

  function renderActiveCanvasHtml() {
    if (cvState.activeTemplate === 'magazine') {
      return renderMagazineStageHtml();
    }
    if (cvState.activeTemplate === 'certificate') {
      return renderCertificateStageHtml();
    }
    if (cvState.activeTemplate === 'id-card') {
      return renderIdCardStageHtml();
    }
    return renderCvSheetHtml();
  }

  /**
   * Render the Luxury Editorial Magazine Cover & Optional 2-Page Feature Spread HTML
   */
  function renderMagazineStageHtml() {
    const m = cvState.model;
    const mag = cvState.magazine;
    const pub = getStudioPublicationProfile();
    const sets = [...(m.sets || m.scenes || m.recent_sets || m.photosets || [])];

    const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
    const totalVideoSec = sets.reduce((sum, s) => sum + (s.video_duration || 0), 0);
    const videoSetsCount = sets.filter(s => s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0)).length;
    const avgRating = Number(m.itc_rating) || Number(m.stats?.studioRating) || Number(m.stats?.avgRating) || 5.0;

    const modelsBySets = [...cvState.allModels].sort((a, b) => (b.set_count || 0) - (a.set_count || 0));
    const rankIdx = modelsBySets.findIndex(x => String(x.id) === String(m.id) || x.slug === m.slug);
    const modelRank = rankIdx !== -1 ? rankIdx + 1 : 1;

    const focalPos = mag.focalY === 'top' ? 'center 15%' : (mag.focalY === 'bottom' ? 'center 80%' : 'center 38%');
    const mastheadText = mag.masthead || pub.masthead;
    const straplineText = mag.strapline || pub.strapline;
    const issueText = mag.issueLine || `ISSUE NO. ${String(sets.length || 1).padStart(2, '0')} • COLLECTOR'S EDITION`;
    const priceText = mag.priceLine || pub.price;
    const barcodeSvg = generateBarcodeSvg(pub.upc || `MAG-${m.slug || '01'}`, 34);

    // Top 5 essential sets for Inside Editorial Spread
    const topSets = [...sets]
      .sort((a, b) => (Number(b.rating) || 5.0) - (Number(a.rating) || 5.0))
      .slice(0, 5);

    const bioText = (cvState.customNotes && cvState.customNotes.trim())
      ? cvState.customNotes.trim()
      : `${m.name} stands among the most celebrated and visually arresting performers in the ${mastheadText} archive. Across ${sets.length} landmark productions — encompassing ${videoSetsCount} Ultra-HD 4K cinema features and ${totalPhotos.toLocaleString()} master photographic stills — her work exemplifies timeless sensuality, poise, and cinematic chemistry.`;

    return `
      <div class="mag-stage-wrapper mag-layout-${safe(mag.layout)} mag-theme-${safe(mag.theme)}">
        <!-- PAGE 1: FRONT MAGAZINE COVER -->
        <div class="mag-cover-page">
          <!-- Full-Bleed Cover Artwork (Click to Swap) -->
          <div class="mag-cover-art-wrap" onclick="window.openCvPhotoPicker('headshot')" title="Click to change Magazine Cover Photo">
            <img src="${cvState.selectedPhotos.headshot}" alt="${safe(m.name)}" class="mag-cover-art-img" style="object-position: ${focalPos};">
            <div class="mag-cover-vignette-top"></div>
            <div class="mag-cover-vignette-bottom"></div>
            <div class="mag-cover-swap-hint">📷 Swap Cover Photo</div>
          </div>

          <!-- Top Issue & Price Dateline Strip -->
          <div class="mag-top-dateline">
            <span class="mag-dateline-issue">${safe(issueText)}</span>
            <span class="mag-dateline-price">${safe(priceText)}</span>
          </div>

          <!-- Iconic Magazine Masthead -->
          <div class="mag-masthead-block">
            <h1 class="mag-masthead-title">${safe(mastheadText)}</h1>
            <div class="mag-masthead-strapline">${safe(straplineText)}</div>
          </div>

          <!-- Middle Floating Zone: Left/Right Cover Teasers + Foil Seal + Inset Feature Box -->
          <div class="mag-middle-zone">
            <!-- Left Column Cover Teasers -->
            ${mag.showCoverStories ? `
              <div class="mag-teasers-left">
                ${mag.storyLeft1 ? `
                  <div class="mag-teaser-item">
                    <span class="mag-teaser-kicker">EXCLUSIVE FEATURE</span>
                    <div class="mag-teaser-headline">${safe(mag.storyLeft1)}</div>
                  </div>
                ` : ''}
                ${mag.storyLeft2 ? `
                  <div class="mag-teaser-item">
                    <span class="mag-teaser-kicker">PRODUCTION DIARY</span>
                    <div class="mag-teaser-headline">${safe(mag.storyLeft2)}</div>
                  </div>
                ` : ''}
              </div>
            ` : '<div></div>'}

            <!-- Right Column: Foil Collector Seal + Inset Secondary Photo -->
            <div class="mag-right-rail">
              ${mag.showSeal ? `
                <div class="mag-foil-seal">
                  <span class="mag-seal-top">★ OFFICIAL ARCHIVE ★</span>
                  <span class="mag-seal-main">${modelRank <= 5 ? `TOP #${modelRank}` : 'VIP'}</span>
                  <span class="mag-seal-sub">${modelRank <= 5 ? 'HALL OF FAME' : 'COVER STAR'}</span>
                </div>
              ` : ''}

              ${mag.showInsetPhoto ? `
                <div class="mag-inset-card" onclick="window.openCvPhotoPicker('slot2')" title="Click to swap Inset Feature Photo">
                  <img src="${cvState.selectedPhotos.slot2}" alt="Inside Feature" class="mag-inset-img">
                  <div class="mag-inset-caption">
                    <span>INSIDE PICTORIAL</span>
                    <strong>+${totalPhotos.toLocaleString()} 4K Stills</strong>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <!-- Bottom Cover Star Feature Headline & Retail Barcode Footer -->
          <div class="mag-bottom-zone">
            ${mag.showCoverStories && mag.storyRight1 ? `
              <div class="mag-vitals-banner">
                <span>✦ ${safe(mag.storyRight1)}</span>
              </div>
            ` : ''}

            <div class="mag-cover-star-block">
              <div class="mag-star-kicker">COLLECTOR'S COVER MONOGRAPH</div>
              <h2 class="mag-star-headline">${safe(mag.mainHeadline || m.name)}</h2>
              <p class="mag-star-subhead">${safe(mag.subHeadline)}</p>
            </div>

            ${mag.showStatsStrip ? `
              <div class="mag-kpi-strip">
                <div class="mag-kpi-cell">
                  <span class="mag-kpi-val">${sets.length}</span>
                  <span class="mag-kpi-lbl">RELEASES</span>
                </div>
                <div class="mag-kpi-cell">
                  <span class="mag-kpi-val">${videoSetsCount}</span>
                  <span class="mag-kpi-lbl">4K FILMS</span>
                </div>
                <div class="mag-kpi-cell">
                  <span class="mag-kpi-val">${totalPhotos.toLocaleString()}</span>
                  <span class="mag-kpi-lbl">STILLS</span>
                </div>
                <div class="mag-kpi-cell">
                  <span class="mag-kpi-val">★ ${avgRating.toFixed(2)}</span>
                  <span class="mag-kpi-lbl">RATING</span>
                </div>
              </div>
            ` : ''}

            <div class="mag-footer-bar">
              <div class="mag-footer-credits">
                <span>PHOTOGRAPHY &amp; 4K MASTERING BY <strong>${safe(mastheadText)}</strong> STUDIO ARCHIVE</span>
                <span>COUNTRY OF ORIGIN: <strong>${safe((m.country || 'INTERNATIONAL').toUpperCase())}</strong> • ARCHIVE REF #${String(m.id || 1).padStart(4, '0')}</span>
              </div>
              ${mag.showBarcode ? `
                <div class="mag-barcode-box">
                  ${barcodeSvg}
                  <span class="mag-barcode-text">${safe(pub.upc)}</span>
                </div>
              ` : ''}
            </div>
          </div>
        </div>

        <!-- PAGE 2: OPTIONAL INSIDE EDITORIAL FEATURE SPREAD ('spread' layout) -->
        ${mag.layout === 'spread' ? `
          <div class="mag-spread-page">
            <div class="mag-spread-header">
              <span>${safe(mastheadText)} • COLLECTOR'S DOSSIER</span>
              <span>FEATURE PROFILE // ${safe(m.name.toUpperCase())}</span>
            </div>

            <div class="mag-spread-hero-grid">
              <div class="mag-spread-photo-card" onclick="window.openCvPhotoPicker('slot1')" title="Click to swap Spread Photo 1">
                <img src="${cvState.selectedPhotos.slot1}" alt="Editorial 1">
                <span class="mag-spread-photo-cap">FIG. 01 — ARCHIVAL DEBUT SESSION</span>
              </div>
              <div class="mag-spread-photo-card" onclick="window.openCvPhotoPicker('slot4')" title="Click to swap Spread Photo 2">
                <img src="${cvState.selectedPhotos.slot4}" alt="Editorial 2">
                <span class="mag-spread-photo-cap">FIG. 02 — SIGNATURE 4K CINEMA STILL</span>
              </div>
            </div>

            <div class="mag-spread-article">
              <div class="mag-spread-kicker">THE DEFINITIVE RETROSPECTIVE</div>
              <h3 class="mag-spread-title">The Art &amp; Screen Presence of ${safe(m.name)}</h3>
              <p class="mag-spread-body"><span class="mag-dropcap">${safe(bioText.charAt(0))}</span>${safe(bioText.slice(1))}</p>
              <blockquote class="mag-spread-quote">
                &ldquo;An unmistakable screen magnetism — ${safe(m.name)} commands ${sets.length} vault productions and ${formatCvDuration(totalVideoSec) || 'hours'} of pristine Ultra-HD cinema.&rdquo;
              </blockquote>
            </div>

            <div class="mag-spread-bottom-grid">
              <div class="mag-spread-vitals-box">
                <div class="mag-spread-box-title">STUDIO VITAL BIOMETRICS</div>
                <div class="mag-spread-vital-row"><span>Country</span><strong>${safe(m.country || 'International')}</strong></div>
                <div class="mag-spread-vital-row"><span>Measurements</span><strong>${safe(m.measurements || 'Natural Fit')}</strong></div>
                <div class="mag-spread-vital-row"><span>Stature / Weight</span><strong>${m.height ? `${m.height} cm` : '—'} ${m.weight ? `/ ${m.weight} kg` : ''}</strong></div>
                <div class="mag-spread-vital-row"><span>Vault Rank</span><strong>#${modelRank} All-Time</strong></div>
              </div>

              <div class="mag-spread-essential-box">
                <div class="mag-spread-box-title">ESSENTIAL VAULT FILMOGRAPHY</div>
                ${topSets.map(s => `
                  <div class="mag-spread-film-row">
                    <span class="mag-spread-film-num">#${s.set_number || 1}</span>
                    <span class="mag-spread-film-name">${safe(s.title)}</span>
                    <span class="mag-spread-film-rate">★ ${Number(s.rating || 5.0).toFixed(1)}</span>
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="mag-spread-folio">
              <span>PAGE 02 • ARCHIVE MONOGRAPH</span>
              <span>VERIFIED 4K MASTER COLLECTION</span>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * Render the Top 5 Featured Stars Hall of Fame Award Certificate HTML
   */
  function renderCertificateStageHtml() {
    const m = cvState.model;
    const cert = cvState.certificate;
    const sets = [...(m.sets || m.scenes || m.recent_sets || m.photosets || [])];

    const chronoSorted = [...sets].sort((a, b) => {
      const dA = a.shoot_date || a.release_date || '';
      const dB = b.shoot_date || b.release_date || '';
      if (dA && dB && dA !== dB) return dA.localeCompare(dB);
      return (a.set_number || 0) - (b.set_number || 0);
    });

    const debutSet = chronoSorted.length > 0 ? chronoSorted[0] : null;
    const latestSet = chronoSorted.length > 0 ? chronoSorted[chronoSorted.length - 1] : null;
    const debutYear = (debutSet?.shoot_date || debutSet?.release_date || '2020').slice(0, 4);
    const latestYear = (latestSet?.shoot_date || latestSet?.release_date || new Date().getFullYear().toString()).slice(0, 4);

    const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
    const totalVideoSec = sets.reduce((sum, s) => sum + (s.video_duration || 0), 0);
    const videoSetsCount = sets.filter(s => s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0)).length;
    const avgRating = Number(m.itc_rating) || Number(m.stats?.studioRating) || Number(m.stats?.avgRating) || 5.0;

    const modelsBySets = [...cvState.allModels].sort((a, b) => (b.set_count || 0) - (a.set_count || 0));
    const rankIdx = modelsBySets.findIndex(x => String(x.id) === String(m.id) || x.slug === m.slug);
    const modelRank = rankIdx !== -1 ? rankIdx + 1 : 1;

    const rankCrownMap = {
      1: { icon: '👑', label: 'RANK #1 HEADLINER', tier: 'IMPERIAL GOLD CROWN' },
      2: { icon: '🥈', label: 'RANK #2 HEADLINER', tier: 'PLATINUM LAUREATE' },
      3: { icon: '🥉', label: 'RANK #3 HEADLINER', tier: 'BRONZE SOVEREIGN' },
      4: { icon: '🏆', label: 'RANK #4 HEADLINER', tier: 'TOP 5 HALL OF FAME' },
      5: { icon: '🏆', label: 'RANK #5 HEADLINER', tier: 'TOP 5 HALL OF FAME' }
    };
    const rk = rankCrownMap[modelRank] || { icon: '🌟', label: `RANK #${modelRank} STAR`, tier: 'HALL OF FAME HONORS' };

    const serial = cvState.idCard.badgeNumber || generateDefaultBadgeNumber(m, sets);
    const certRegistryNo = `HOF-${String(modelRank).padStart(2, '0')}-${serial}`;
    const qrSvg = generateQrSvg(`CERT|${m.slug || m.name}|RANK:${modelRank}|SETS:${sets.length}`);
    const flagHtml = m.country && typeof window.getCountryFlagImg === 'function' ? window.getCountryFlagImg(m.country, '16x12') : '🌍';

    return `
      <div class="cert-stage-wrapper cert-layout-${cert.layout} cert-theme-${cert.theme}" id="certificatePrintableStage">
        <div class="cert-frame-outer">
          <div class="cert-frame-inner">
            ${cert.showFiligree ? `
              <div class="cert-filigree tl"></div>
              <div class="cert-filigree tr"></div>
              <div class="cert-filigree bl"></div>
              <div class="cert-filigree br"></div>
            ` : ''}

            <!-- 1. Top Sovereign Crest & Header -->
            <div class="cert-header-block">
              <div class="cert-crest-pill">
                <span class="cert-crest-laurel">🌿</span>
                <span class="cert-crest-text">STUDIO ARCHIVE VAULT • HALL OF FAME REGISTRY</span>
                <span class="cert-crest-laurel">🌿</span>
              </div>
              <h1 class="cert-main-title">CERTIFICATE OF SUPREME EXCELLENCE</h1>
              <div class="cert-award-subtitle">${safe(cert.awardTitle || `${rk.icon} #${modelRank} MOST FEATURED STUDIO HEADLINER`)}</div>
            </div>

            <!-- 2. Hero Medallion & Honoree Presentation -->
            <div class="cert-honoree-section">
              <div class="cert-medallion-wrap" onclick="window.openCvPhotoPicker('headshot')" title="Click to swap Medallion Portrait">
                <div class="cert-medallion-ring">
                  <img src="${cvState.selectedPhotos.headshot}" alt="${safe(m.name)}" class="cert-medallion-img">
                </div>
                <div class="cert-medallion-ribbon">${rk.icon} ${rk.label}</div>
              </div>

              <div class="cert-honoree-details">
                <div class="cert-presented-to">THIS OFFICIAL STUDIO COMMENDATION IS PROUDLY PRESENTED TO</div>
                <h2 class="cert-recipient-name">${safe(m.name)}</h2>
                <div class="cert-recipient-meta">
                  <span>${flagHtml} ${safe(m.country || 'International')}</span>
                  <span>•</span>
                  <span>Active Tenure: <strong>${debutYear}–${latestYear}</strong></span>
                  <span>•</span>
                  <span>Tier: <strong>${rk.tier}</strong></span>
                </div>
                <p class="cert-citation-text">&ldquo;${safe(cert.citation)}&rdquo;</p>
              </div>
            </div>

            <!-- 3. 5-Pillar Career Achievement Metrics -->
            ${cert.showMetrics ? `
              <div class="cert-pillars-grid">
                <div class="cert-pillar-card highlight">
                  <span class="cert-pillar-val">#${modelRank}</span>
                  <span class="cert-pillar-lbl">ALL-TIME RANK</span>
                </div>
                <div class="cert-pillar-card">
                  <span class="cert-pillar-val">${sets.length}</span>
                  <span class="cert-pillar-lbl">CATALOG RELEASES</span>
                </div>
                <div class="cert-pillar-card">
                  <span class="cert-pillar-val">${videoSetsCount}</span>
                  <span class="cert-pillar-lbl">4K UHD FILMS (${formatCvDuration(totalVideoSec) || 'HD'})</span>
                </div>
                <div class="cert-pillar-card">
                  <span class="cert-pillar-val">${totalPhotos.toLocaleString()}</span>
                  <span class="cert-pillar-lbl">MASTER STILLS</span>
                </div>
                <div class="cert-pillar-card gold">
                  <span class="cert-pillar-val">★ ${avgRating.toFixed(2)}</span>
                  <span class="cert-pillar-lbl">STUDIO RATING</span>
                </div>
              </div>
            ` : ''}

            <!-- 4. Iconic Career Triptych (3 Featured Covers) -->
            ${cert.showTriptych ? `
              <div class="cert-triptych-row">
                <div class="cert-triptych-card" onclick="window.openCvPhotoPicker('slot1')" title="Click to swap Triptych Still #1">
                  <img src="${cvState.selectedPhotos.slot1}" alt="Debut Release">
                  <div class="cert-triptych-cap">
                    <span>DEBUT MILESTONE</span>
                    <strong>#${debutSet?.set_number || 1} ${safe(debutSet?.title || 'Debut Set')}</strong>
                  </div>
                </div>
                <div class="cert-triptych-card" onclick="window.openCvPhotoPicker('slot2')" title="Click to swap Triptych Still #2">
                  <img src="${cvState.selectedPhotos.slot2}" alt="Signature Release">
                  <div class="cert-triptych-cap">
                    <span>SIGNATURE 4K FEATURE</span>
                    <strong>★ ${avgRating.toFixed(1)} Acclaimed Master</strong>
                  </div>
                </div>
                <div class="cert-triptych-card" onclick="window.openCvPhotoPicker('slot4')" title="Click to swap Triptych Still #3">
                  <img src="${cvState.selectedPhotos.slot4}" alt="Latest Release">
                  <div class="cert-triptych-cap">
                    <span>LATEST HEADLINER</span>
                    <strong>#${latestSet?.set_number || sets.length} ${safe(latestSet?.title || 'Latest Release')}</strong>
                  </div>
                </div>
              </div>
            ` : ''}

            <!-- 5. Official Signatures, Embossed 24K Gold Foil Seal & QR Registry -->
            <div class="cert-footer-row">
              ${cert.showSignatures ? `
                <div class="cert-sig-block">
                  <div class="cert-sig-hand">V. Vance, Exec. Dir.</div>
                  <div class="cert-sig-line"></div>
                  <div class="cert-sig-title">EXECUTIVE ARCHIVE DIRECTOR</div>
                </div>
              ` : ''}

              ${cert.showSeal ? `
                <div class="cert-foil-seal-wrap" title="Embossed 24K Gold Hall of Fame Seal">
                  <div class="cert-seal-ribbons">
                    <span class="ribbon left"></span>
                    <span class="ribbon right"></span>
                  </div>
                  <div class="cert-foil-seal">
                    <div class="cert-foil-inner">
                      <span class="cert-foil-star">★ TOP ${modelRank <= 5 ? modelRank : 'STAR'} ★</span>
                      <strong class="cert-foil-main">HALL OF FAME</strong>
                      <span class="cert-foil-sub">VERIFIED VAULT</span>
                    </div>
                  </div>
                </div>
              ` : ''}

              ${cert.showSignatures ? `
                <div class="cert-sig-block">
                  <div class="cert-sig-hand">${safe(m.name)}</div>
                  <div class="cert-sig-line"></div>
                  <div class="cert-sig-title">INDUCTED HONOREE SIGNATURE</div>
                </div>

                <div class="cert-registry-box">
                  <div class="cert-qr-mini">${qrSvg}</div>
                  <div class="cert-reg-meta">
                    <span>REGISTRY NO: <strong>${safe(certRegistryNo)}</strong></span>
                    <span>ISSUED: <strong>${new Date().toISOString().slice(0, 10)}</strong></span>
                    <span>STATUS: <strong>PERMANENTLY ENSHRINED</strong></span>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render the Dual-Sided Studio VIP ID Card / Work Pass HTML
   */
  function renderIdCardStageHtml() {
    const m = cvState.model;
    const ic = cvState.idCard;
    const sets = [...(m.sets || m.scenes || m.recent_sets || m.photosets || [])];

    const chronoSorted = [...sets].sort((a, b) => {
      const dA = a.shoot_date || a.release_date || '';
      const dB = b.shoot_date || b.release_date || '';
      if (dA && dB && dA !== dB) return dA.localeCompare(dB);
      return (a.set_number || 0) - (b.set_number || 0);
    });

    const debutSet = chronoSorted.length > 0 ? chronoSorted[0] : null;
    const latestSet = chronoSorted.length > 0 ? chronoSorted[chronoSorted.length - 1] : null;
    const debutDate = debutSet ? (debutSet.shoot_date || debutSet.release_date) : null;
    const latestDate = latestSet ? (latestSet.shoot_date || latestSet.release_date) : null;
    const debutYear = debutDate ? debutDate.slice(0, 4) : '2020';
    const latestYear = latestDate ? latestDate.slice(0, 4) : new Date().getFullYear().toString();

    const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
    const totalVideoSec = sets.reduce((sum, s) => sum + (s.video_duration || 0), 0);
    const videoSetsCount = sets.filter(s => s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0)).length;
    const avgRating = Number(m.itc_rating) || Number(m.stats?.studioRating) || Number(m.stats?.avgRating) || 5.0;

    const modelsBySets = [...cvState.allModels].sort((a, b) => (b.set_count || 0) - (a.set_count || 0));
    const rankIdx = modelsBySets.findIndex(x => x.id === m.id || x.slug === m.slug);
    const modelRank = rankIdx !== -1 ? rankIdx + 1 : null;

    const currentOrPassingAge = calcCvAge(m.birthdate, m.deathdate || null);
    const heightStr = m.height ? `${m.height} cm (${Math.floor(m.height / 30.48)}'${Math.round((m.height % 30.48) / 2.54)}")` : '168 cm (5\'6")';
    const weightStr = m.weight ? `${m.weight} kg (${Math.round(m.weight * 2.20462)} lbs)` : '54 kg (119 lbs)';
    const measStr = m.measurements ? safe(m.measurements) : 'Natural Studio Fit';
    const countryStr = m.country ? safe(m.country) : 'International';
    const flagHtml = m.country && typeof window.getCountryFlagImg === 'function' ? window.getCountryFlagImg(m.country, '16x12') : '🌍';

    // Locations & Co-stars for reverse side
    const locations = Array.from(new Set(sets.map(s => s.shoot_location).filter(Boolean)));
    const coStarsSet = new Set();
    sets.forEach(s => {
      (s.models || []).forEach(other => {
        if (other && String(other.id) !== String(m.id) && other.slug !== m.slug) {
          coStarsSet.add(other.name);
        }
      });
    });

    const serial = ic.badgeNumber || generateDefaultBadgeNumber(m, sets);
    const qrSvg = generateQrSvg(`${m.slug || m.name}|${serial}|${sets.length}`);
    const barcodeSvg = generateBarcodeSvg(serial);

    return `
      <div class="idcard-stage-wrapper idcard-layout-${ic.layout} idcard-theme-${ic.theme}" id="idCardPrintableStage">
        <!-- FRONT OF WORK CARD / BADGE -->
        <div class="idcard-unit idcard-front">
          ${ic.showLanyard ? `
            <div class="idcard-lanyard-assembly">
              <div class="idcard-lanyard-clip"></div>
              <div class="idcard-lanyard-slot"></div>
            </div>
          ` : ''}

          <!-- Top Security Header -->
          <div class="idcard-top-bar">
            <div class="idcard-brand">
              <span class="idcard-brand-dot"></span>
              <div>
                <div class="idcard-brand-title">STUDIO<span class="idcard-brand-light">ARCHIVE</span></div>
                <div class="idcard-brand-sub">OFFICIAL TALENT WORK CREDENTIAL</div>
              </div>
            </div>
            <div class="idcard-clearance-pill">${safe(ic.clearance)}</div>
          </div>

          <!-- Main Body of Front Card -->
          <div class="idcard-front-body">
            <!-- Left / Top Portrait Frame -->
            <div class="idcard-portrait-col">
              <div class="idcard-portrait-frame" onclick="window.openCvPhotoPicker('headshot')" title="Click to swap or upload ID Portrait">
                <img src="${cvState.selectedPhotos.headshot}" alt="${safe(m.name)}" class="idcard-portrait-img">
                <span class="idcard-reticle tl"></span>
                <span class="idcard-reticle tr"></span>
                <span class="idcard-reticle bl"></span>
                <span class="idcard-reticle br"></span>
                <div class="idcard-portrait-status ${m.deathdate ? 'memoriam' : 'active'}">
                  <span class="idcard-status-dot"></span>
                  <span>${m.deathdate ? 'IN MEMORIAM' : 'VERIFIED ACTIVE'}</span>
                </div>
                <div class="idcard-portrait-edit-hint">📷 Swap Photo</div>
              </div>

              ${ic.showHologram ? `
                <div class="idcard-hologram-seal" title="Authentic Studio Vault Security Seal">
                  <div class="idcard-holo-ring">✦</div>
                  <div class="idcard-holo-text">
                    <span>AUTH SEAL</span>
                    <strong>4K UHD VAULT</strong>
                  </div>
                </div>
              ` : ''}
            </div>

            <!-- Right / Bottom Identity & Vitals Column -->
            <div class="idcard-identity-col">
              <div class="idcard-role-tag">${safe(ic.department)}</div>
              <h2 class="idcard-performer-name">${safe(m.name)}</h2>
              <div class="idcard-performer-meta">
                <span>${flagHtml} ${countryStr}</span>
                <span class="idcard-sep">•</span>
                <span>Tenure: <strong>${debutYear}–${latestYear}</strong></span>
                ${modelRank ? `<span class="idcard-sep">•</span><span class="idcard-rank-highlight">Rank #${modelRank}</span>` : ''}
              </div>

              <!-- Serial & Issue Row -->
              <div class="idcard-serial-strip">
                <div class="idcard-serial-cell">
                  <span class="idcard-serial-lbl">BADGE ID / SERIAL</span>
                  <span class="idcard-serial-val">${safe(serial)}</span>
                </div>
                <div class="idcard-serial-cell">
                  <span class="idcard-serial-lbl">CLEARANCE STATUS</span>
                  <span class="idcard-serial-val accent">${m.deathdate ? 'HONORARY ARCHIVE' : 'ALL-STAGE CLEARED'}</span>
                </div>
              </div>

              <!-- Biometrics Grid -->
              ${ic.showBiometrics ? `
                <div class="idcard-specs-grid">
                  <div class="idcard-spec-box">
                    <span class="idcard-spec-k">HEIGHT</span>
                    <span class="idcard-spec-v">${heightStr}</span>
                  </div>
                  <div class="idcard-spec-box">
                    <span class="idcard-spec-k">WEIGHT</span>
                    <span class="idcard-spec-v">${weightStr}</span>
                  </div>
                  <div class="idcard-spec-box">
                    <span class="idcard-spec-k">MEASUREMENTS</span>
                    <span class="idcard-spec-v">${measStr}</span>
                  </div>
                  <div class="idcard-spec-box">
                    <span class="idcard-spec-k">${m.birthdate ? 'AGE / DOB' : 'ETHNICITY'}</span>
                    <span class="idcard-spec-v">${m.birthdate ? `${currentOrPassingAge ? `${currentOrPassingAge} yrs • ` : ''}${safe(m.birthdate)}` : safe(m.ethnicity || 'Caucasian / European')}</span>
                  </div>
                </div>
              ` : ''}

              <!-- KPI Micro Strip -->
              ${ic.showKpis ? `
                <div class="idcard-kpi-row">
                  <div class="idcard-kpi-pill">
                    <span class="idcard-kpi-num">${sets.length}</span>
                    <span class="idcard-kpi-txt">SETS</span>
                  </div>
                  <div class="idcard-kpi-pill">
                    <span class="idcard-kpi-num">${videoSetsCount}</span>
                    <span class="idcard-kpi-txt">4K VIDEOS</span>
                  </div>
                  <div class="idcard-kpi-pill">
                    <span class="idcard-kpi-num">${totalPhotos.toLocaleString()}</span>
                    <span class="idcard-kpi-txt">STILLS</span>
                  </div>
                  <div class="idcard-kpi-pill">
                    <span class="idcard-kpi-num gold">★ ${avgRating.toFixed(2)}</span>
                    <span class="idcard-kpi-txt">RATING</span>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <!-- Bottom Verification Bar (QR + Barcode + Signature) -->
          ${(ic.showBarcode || ic.showSignature) ? `
            <div class="idcard-front-footer">
              ${ic.showBarcode ? `
                <div class="idcard-qr-box" title="Vault Profile Verification Matrix">
                  ${qrSvg}
                </div>
              ` : ''}
              <div class="idcard-barcode-col">
                ${ic.showSignature ? `
                  <div class="idcard-signature-row">
                    <span class="idcard-sig-label">HOLDER SIGNATURE:</span>
                    <span class="idcard-sig-script">${safe(m.name)}</span>
                  </div>
                ` : ''}
                ${ic.showBarcode ? `
                  <div class="idcard-barcode-wrap">
                    ${barcodeSvg}
                    <div class="idcard-barcode-num">${safe(serial)} // VAULT-VERIFIED</div>
                  </div>
                ` : ''}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- BACK OF WORK CARD / REVERSE SIDE -->
        ${ic.showBack ? `
          <div class="idcard-unit idcard-back">
            ${ic.showLanyard ? `
              <div class="idcard-lanyard-assembly">
                <div class="idcard-lanyard-slot"></div>
              </div>
            ` : ''}

            <!-- Magnetic Security Stripe -->
            <div class="idcard-mag-stripe">
              <span>ENCRYPTED STUDIO CREDENTIAL // ${safe(serial)} // ISO-7810 CR80</span>
            </div>

            <div class="idcard-back-body">
              <!-- Smart Chip + Access Zones Header -->
              <div class="idcard-chip-row">
                <div class="idcard-smart-chip" title="Biometric Smart Chip">
                  <div class="chip-line h"></div>
                  <div class="chip-line v"></div>
                  <div class="chip-core"></div>
                </div>
                <div class="idcard-chip-meta">
                  <div class="idcard-back-heading">AUTHORIZED STAGE &amp; FACILITY CLEARANCE</div>
                  <div class="idcard-back-sub">Biometric &amp; Cryptographic Vault Token • Non-Transferable</div>
                </div>
                <div class="idcard-back-thumb" onclick="window.openCvPhotoPicker('slot2')" title="Click to swap secondary card still">
                  <img src="${cvState.selectedPhotos.slot2}" alt="Secondary Still">
                </div>
              </div>

              <!-- Stage & Facility Zones Matrix -->
              <div class="idcard-zones-grid">
                <div class="idcard-zone-item cleared">
                  <span class="zone-check">✔</span>
                  <div>
                    <div class="zone-name">STAGE A–D • 4K PRODUCTION</div>
                    <div class="zone-desc">Full Main Stage &amp; Lighting Rig Access</div>
                  </div>
                </div>
                <div class="idcard-zone-item cleared">
                  <span class="zone-check">✔</span>
                  <div>
                    <div class="zone-name">INTERNATIONAL LOCATION SHOOTS</div>
                    <div class="zone-desc">Global Travel &amp; Villa Set Clearance</div>
                  </div>
                </div>
                <div class="idcard-zone-item cleared">
                  <span class="zone-check">✔</span>
                  <div>
                    <div class="zone-name">MASTERING &amp; STILLS ARCHIVE</div>
                    <div class="zone-desc">1400w Cover &amp; RAW Gallery Review</div>
                  </div>
                </div>
                <div class="idcard-zone-item cleared">
                  <span class="zone-check">✔</span>
                  <div>
                    <div class="zone-name">VIP TALENT LOUNGE &amp; PRESS</div>
                    <div class="zone-desc">Priority Wardrobe, Makeup &amp; Hospitality</div>
                  </div>
                </div>
              </div>

              <!-- Career Log & Filming Geography -->
              <div class="idcard-back-section">
                <div class="idcard-back-sec-title">📍 AUTHORIZED FILMING GEOGRAPHY &amp; UNITS</div>
                <div class="idcard-loc-chips">
                  ${(locations.length > 0 ? locations.slice(0, 6) : ['Prague Studio', 'Miami Villa', 'Barcelona', 'Los Angeles', 'European Tour']).map(loc => `
                    <span class="idcard-loc-chip">📍 ${safe(loc)}</span>
                  `).join('')}
                </div>
              </div>

              <!-- Production Milestones Summary -->
              <div class="idcard-back-milestones">
                <div class="idcard-ms-col">
                  <span class="idcard-ms-lbl">STUDIO DEBUT</span>
                  <span class="idcard-ms-val">#${debutSet?.set_number || 1} ${safe(debutSet?.title || 'Initial Release')} (${debutYear})</span>
                </div>
                <div class="idcard-ms-col">
                  <span class="idcard-ms-lbl">LATEST PRODUCTION</span>
                  <span class="idcard-ms-val">#${latestSet?.set_number || sets.length} ${safe(latestSet?.title || 'Latest Release')} (${latestYear})</span>
                </div>
                <div class="idcard-ms-col">
                  <span class="idcard-ms-lbl">ARCHIVE FOOTAGE</span>
                  <span class="idcard-ms-val">${formatCvDuration(totalVideoSec) || '4K Stills'} • ${coStarsSet.size} Co-Stars</span>
                </div>
              </div>

              <!-- Endorsement / Directives -->
              <div class="idcard-back-policy">
                <p>This official work credential certifies that <strong>${safe(m.name)}</strong> is an accredited performer in the Studio Archive Vault. Property of Studio Production Operations. If found, return to Archive Control Center.</p>
              </div>
            </div>

            <!-- Back Footer -->
            <div class="idcard-back-footer">
              <span>ISSUED: ${debutYear}-01-01</span>
              <span>VALIDITY: PERMANENT ARCHIVE</span>
              <span>HASH: ${safe(serial.slice(-7))}</span>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * Render the Luxury Paper Sheet HTML
   */
  function renderCvSheetHtml() {
    const m = cvState.model;
    const sets = [...(m.sets || [])];

    const chronoSorted = [...sets].sort((a, b) => {
      const dA = a.shoot_date || a.release_date || '';
      const dB = b.shoot_date || b.release_date || '';
      if (dA && dB && dA !== dB) return dA.localeCompare(dB);
      return (a.set_number || 0) - (b.set_number || 0);
    });

    const debutSet = chronoSorted.length > 0 ? chronoSorted[0] : null;
    const latestSet = chronoSorted.length > 0 ? chronoSorted[chronoSorted.length - 1] : null;

    const debutDate = debutSet ? (debutSet.shoot_date || debutSet.release_date) : null;
    const latestDate = latestSet ? (latestSet.shoot_date || latestSet.release_date) : null;

    const debutYear = debutDate ? debutDate.slice(0, 4) : '';
    const latestYear = latestDate ? latestDate.slice(0, 4) : '';

    let careerSpanText = 'Active Roster';
    if (debutYear && latestYear) {
      if (debutYear === latestYear) {
        careerSpanText = `${debutYear} • Debut Year`;
      } else {
        const span = parseInt(latestYear, 10) - parseInt(debutYear, 10);
        careerSpanText = `${debutYear}–${latestYear} (${span} Active ${span === 1 ? 'Year' : 'Years'})`;
      }
    }

    const debutAge = calcCvAge(m.birthdate, debutDate);
    const currentOrPassingAge = calcCvAge(m.birthdate, m.deathdate || null);

    const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
    const totalVideoSec = sets.reduce((sum, s) => sum + (s.video_duration || 0), 0);
    const studioRating = Number(m.itc_rating) || Number(m.stats?.studioRating) || 0;
    const avgRating = studioRating || Number(m.stats?.avgRating) || 5.0;

    const modelsBySets = [...cvState.allModels].sort((a, b) => (b.set_count || 0) - (a.set_count || 0));
    const rankIdx = modelsBySets.findIndex(x => x.id === m.id || x.slug === m.slug);
    const modelRank = rankIdx !== -1 ? rankIdx + 1 : null;

    let filteredSets = [...sets];
    if (cvState.filmographyScope === 'highlights') {
      filteredSets = filteredSets.filter(s => (Number(s.rating) || 5.0) >= 4.8);
    } else if (cvState.filmographyScope === 'video') {
      filteredSets = filteredSets.filter(s => s.type === 'video' || s.type === 'hybrid');
    } else if (cvState.filmographyScope === 'photo') {
      filteredSets = filteredSets.filter(s => s.type === 'photo');
    }

    const coStarsMap = new Map();
    sets.forEach(s => {
      (s.models || []).forEach(other => {
        if (other && String(other.id) !== String(m.id) && other.slug !== m.slug) {
          if (!coStarsMap.has(other.id)) {
            coStarsMap.set(other.id, {
              id: other.id,
              name: other.name,
              slug: other.slug,
              country: other.country,
              count: 0
            });
          }
          coStarsMap.get(other.id).count++;
        }
      });
    });
    const coStars = Array.from(coStarsMap.values()).sort((a, b) => b.count - a.count);

    const locations = Array.from(new Set(sets.map(s => s.shoot_location).filter(Boolean)));

    return `
      <div class="cv-sheet">
        <!-- Watermark Studio Seal -->
        <div class="cv-watermark-stamp">
          <span class="cv-stamp-dot"></span>
          <span class="cv-stamp-text">STUDIO ARCHIVE • VERIFIED TALENT DOSSIER</span>
        </div>

        <!-- 1. Identity & Header Block (Clean without duplicate small avatar) -->
        <div class="cv-id-header">
          <div style="display:flex; align-items:center;">
            <div style="flex:1; min-width:0;">
              <div class="cv-id-badge-row">
                ${modelRank === 1 ? '<span class="cv-badge cv-badge-rank">👑 #1 MOST FEATURED IN VAULT</span>' : ''}
                ${modelRank && modelRank > 1 && modelRank <= 5 ? `<span class="cv-badge cv-badge-rank">🏆 TOP ${modelRank} FEATURED TALENT</span>` : ''}
                <span class="cv-badge cv-badge-status">${m.deathdate ? '🕊️ IN MEMORIAM' : '🟢 ACTIVE RESIDENT'}</span>
                ${avgRating > 0 ? `<span class="cv-badge cv-badge-rating">★ ${avgRating.toFixed(2)} STUDIO RATING</span>` : ''}
                ${m.country ? `<span class="cv-badge cv-badge-country" style="background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.1); color:#fff;">${typeof window.getCountryFlagImg === 'function' ? window.getCountryFlagImg(m.country, '16x12') : '🌍'} ${safe(m.country)}</span>` : ''}
              </div>

              <h1 class="cv-performer-name">${safe(m.name)}</h1>

              <div class="cv-id-subtitle">
                ${m.aliases ? `<span>Also Known As: <strong>${safe(m.aliases)}</strong></span> <span class="cv-dot-sep">•</span>` : ''}
                <span>Career Span: <strong>${safe(careerSpanText)}</strong></span>
                <span class="cv-dot-sep">•</span>
                <span>Total Catalog: <strong>${sets.length} Productions</strong></span>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. Comp Card Hero Grid (Headshot + Vitals + KPIs) -->
        <div class="cv-comp-card-grid">
          <!-- Primary Headshot -->
          <div class="cv-headshot-container" onclick="window.openCvPhotoPicker('headshot')" title="Click to swap or upload Performer Profile Picture / Headshot" style="cursor:pointer;">
            <img src="${cvState.selectedPhotos.headshot}" alt="${safe(m.name)}" class="cv-headshot-img">
            <div class="cv-headshot-watermark">
              <span class="cv-headshot-watermark-text">TALENT COMP CARD</span>
              <span class="cv-headshot-score">⭐ ${avgRating.toFixed(1)}</span>
            </div>
          </div>

          <!-- Vitals & KPI Column -->
          <div class="cv-vitals-column">
            <!-- KPI Stats Tiles -->
            ${cvState.sections.kpis ? `
              <div class="cv-kpi-grid">
                <div class="cv-kpi-card">
                  <div class="cv-kpi-val accent">${sets.length}</div>
                  <div class="cv-kpi-lbl">Total Sets</div>
                </div>
                <div class="cv-kpi-card">
                  <div class="cv-kpi-val">${totalPhotos.toLocaleString()}</div>
                  <div class="cv-kpi-lbl">4K Photos</div>
                </div>
                <div class="cv-kpi-card">
                  <div class="cv-kpi-val">${formatCvDuration(totalVideoSec) || '0m'}</div>
                  <div class="cv-kpi-lbl">Screen Time</div>
                </div>
                <div class="cv-kpi-card">
                  <div class="cv-kpi-val" style="color:#fbbf24;">${avgRating.toFixed(2)}</div>
                  <div class="cv-kpi-lbl">Studio Score</div>
                </div>
              </div>
            ` : ''}

            <!-- Physical Biometrics Table -->
            ${cvState.sections.biometrics ? `
              <div class="cv-specs-table-wrap">
                <div class="cv-specs-title">
                  <span>📐 Physical Attributes &amp; Biometrics</span>
                </div>
                <div class="cv-specs-grid">
                  <div class="cv-spec-item">
                    <span class="cv-spec-key">Height</span>
                    <span class="cv-spec-val">${m.height ? `${m.height} cm (${Math.floor(m.height / 30.48)}'${Math.round((m.height % 30.48) / 2.54)}")` : 'Studio Standard'}</span>
                  </div>
                  <div class="cv-spec-item">
                    <span class="cv-spec-key">Weight</span>
                    <span class="cv-spec-val">${m.weight ? `${m.weight} kg (${Math.round(m.weight * 2.20462)} lbs)` : 'Proportional'}</span>
                  </div>
                  <div class="cv-spec-item">
                    <span class="cv-spec-key">Measurements</span>
                    <span class="cv-spec-val">${m.measurements ? safe(m.measurements) : 'Natural Curvature'}</span>
                  </div>
                  <div class="cv-spec-item">
                    <span class="cv-spec-key">Ethnicity</span>
                    <span class="cv-spec-val">${m.ethnicity ? safe(m.ethnicity) : 'Caucasian / Latin'}</span>
                  </div>
                  <div class="cv-spec-item">
                    <span class="cv-spec-key">Career Age</span>
                    <span class="cv-spec-val">
                      ${debutAge !== null ? `Debut: Age ${debutAge}` : ''}
                      ${currentOrPassingAge !== null && currentOrPassingAge !== debutAge ? ` &rarr; Age ${currentOrPassingAge}` : ''}
                      ${debutAge === null && currentOrPassingAge === null ? 'Documented in Vault' : ''}
                    </span>
                  </div>
                  <div class="cv-spec-item">
                    <span class="cv-spec-key">Nationality</span>
                    <span class="cv-spec-val">${m.country ? safe(m.country) : 'International'}</span>
                  </div>
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        <!-- 3. Editorial Lookbook Strip (Career Appearances) -->
        ${cvState.sections.lookbook ? `
          <div class="cv-section-block">
            <div class="cv-section-title">
              <span>📸 Editorial Lookbook &amp; Production Range</span>
            </div>
            <div class="cv-lookbook-grid">
              <div class="cv-look-card">
                <img src="${cvState.selectedPhotos.slot1}" alt="Debut Look" class="cv-look-img">
                <div class="cv-look-overlay">
                  <span class="cv-look-pill">Studio Debut</span>
                  <div class="cv-look-title">${safe(debutSet?.title || 'Debut Release')}</div>
                  <div class="cv-look-sub">Set #${debutSet?.set_number || 1} • ${safe(debutYear || 'Initial Release')}</div>
                </div>
              </div>

              <div class="cv-look-card">
                <img src="${cvState.selectedPhotos.slot2}" alt="Signature Look" class="cv-look-img">
                <div class="cv-look-overlay">
                  <span class="cv-look-pill" style="color:#00e5ff; border-color:rgba(0,229,255,0.5);">Signature 4K</span>
                  <div class="cv-look-title">${safe(sets[0]?.title || 'Flagship Production')}</div>
                  <div class="cv-look-sub">Rated ★ ${avgRating.toFixed(1)} • 4K UHD</div>
                </div>
              </div>

              <div class="cv-look-card">
                <img src="${cvState.selectedPhotos.slot3}" alt="Location Look" class="cv-look-img">
                <div class="cv-look-overlay">
                  <span class="cv-look-pill" style="color:#fbbf24; border-color:rgba(251,191,36,0.5);">Scenic Feature</span>
                  <div class="cv-look-title">${safe(locations[0] || 'On Location')}</div>
                  <div class="cv-look-sub">Signature Set Stills</div>
                </div>
              </div>

              <div class="cv-look-card">
                <img src="${cvState.selectedPhotos.slot4}" alt="Latest Look" class="cv-look-img">
                <div class="cv-look-overlay">
                  <span class="cv-look-pill" style="color:#34d399; border-color:rgba(52,211,153,0.5);">Latest Release</span>
                  <div class="cv-look-title">${safe(latestSet?.title || 'Current Drop')}</div>
                  <div class="cv-look-sub">Set #${latestSet?.set_number || sets.length} • ${safe(latestYear || 'Active')}</div>
                </div>
              </div>
            </div>
          </div>
        ` : ''}

        <!-- 4. Production Specialties & Genre Tags -->
        ${(cvState.sections.tags && m.tags && m.tags.length > 0) ? `
          <div class="cv-section-block">
            <div class="cv-section-title">
              <span>🎯 Production Specialties &amp; Stylings</span>
            </div>
            <div class="cv-skills-grid">
              ${m.tags.slice(0, 16).map(t => `
                <div class="cv-skill-chip">
                  <span>${safe(t.name)}</span>
                  <span class="cv-skill-count">${t.count || 1}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- 5. Editorial / Casting Notes -->
        ${(cvState.sections.notes && cvState.customNotes.trim()) ? `
          <div class="cv-notes-box">
            <p class="cv-notes-quote">&ldquo;${safe(cvState.customNotes.trim())}&rdquo;</p>
            <span class="cv-notes-author">&mdash; Studio Casting &amp; Archive Curators</span>
          </div>
        ` : ''}

        <!-- 6. Frequent Co-Stars & Chemistry -->
        ${(cvState.sections.costars && coStars.length > 0) ? `
          <div class="cv-section-block">
            <div class="cv-section-title">
              <span>👭 Notable Collaborations &amp; Co-Stars</span>
            </div>
            <div class="cv-pill-chips-wrap">
              ${coStars.slice(0, 8).map(cs => `
                <div class="cv-costar-chip">
                  <span>${cs.country && typeof window.getCountryFlagImg === 'function' ? window.getCountryFlagImg(cs.country, '16x12') : '👑'}</span>
                  <span><strong>${safe(cs.name)}</strong></span>
                  <span class="cv-costar-count">(${cs.count} shared ${cs.count === 1 ? 'production' : 'productions'})</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- 7. Filming Locations / Geography -->
        ${(cvState.sections.locations && locations.length > 0) ? `
          <div class="cv-section-block">
            <div class="cv-section-title">
              <span>📍 Filming Geography &amp; Scenic Locations</span>
            </div>
            <div class="cv-pill-chips-wrap">
              ${locations.slice(0, 10).map(loc => `
                <div class="cv-skill-chip" style="border-color:rgba(56,189,248,0.25);">
                  <span>📍</span>
                  <span>${safe(loc)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- 8. Chronological Filmography Work History -->
        ${cvState.sections.filmography ? `
          <div class="cv-section-block">
            <div class="cv-section-title">
              <span>🎬 Chronological Filmography &amp; Production History (${filteredSets.length})</span>
            </div>
            <table class="cv-filmography-table">
              <thead>
                <tr>
                  <th style="width:70px;">Cover</th>
                  <th style="width:75px;">#Set</th>
                  <th>Production Title</th>
                  <th style="width:110px;">Role / Cast</th>
                  <th style="width:120px;">Specs &amp; Format</th>
                  <th style="width:85px;">Release</th>
                  <th style="width:65px; text-align:right;">Rating</th>
                </tr>
              </thead>
              <tbody>
                ${filteredSets.map(s => {
                  const isDuo = s.models && s.models.length > 1;
                  const roleLabel = isDuo ? `Duo (${s.models.map(x => x.name).join(' &amp; ')})` : 'Solo Lead';
                  const specsStr = `${s.type === 'video' || s.type === 'hybrid' ? '🎥 4K UHD' : '📸 HD'} • ${formatCvDuration(s.video_duration) || `${s.photo_count || 0} pics`}`;
                  return `
                    <tr>
                      <td>
                        <img src="${s.cover_image || '/assets/demo/cover.webp'}" alt="${safe(s.title)}" class="cv-film-thumb">
                      </td>
                      <td>
                        <strong style="color:#00e5ff;">#${s.set_number || 1}</strong>
                      </td>
                      <td>
                        <div class="cv-film-title-wrap">
                          <span class="cv-film-title">${safe(s.title)}</span>
                          <span class="cv-film-meta-sub">${safe(s.shoot_location || s.studio || 'Studio Archive')}</span>
                        </div>
                      </td>
                      <td>
                        <span style="font-size:10.5px; color:${isDuo ? '#f43f5e' : '#38bdf8'}; font-weight:600;">${roleLabel}</span>
                      </td>
                      <td>
                        <span style="font-size:10.5px; color:var(--text-dim, #94a3b8);">${specsStr}</span>
                      </td>
                      <td>
                        <span style="font-size:10.5px; color:#cbd5e1;">${formatCvDate(s.release_date)}</span>
                      </td>
                      <td style="text-align:right;">
                        <strong style="color:#fbbf24;">★ ${Number(s.rating || 5.0).toFixed(1)}</strong>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}

        <!-- Sheet Footer -->
        <div class="cv-sheet-footer">
          <span>Official Studio Vault Archive Talent Dossier</span>
          <span>Verified Catalog Reference • ${new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
        </div>
      </div>
    `;
  }

  /**
   * Section Toggling Handler
   */
  window.toggleCvSection = function (secKey) {
    if (cvState.sections[secKey] !== undefined) {
      cvState.sections[secKey] = !cvState.sections[secKey];
      updateCvPreviewSheet();
      const sidebar = document.getElementById('cvSidebarControls');
      if (sidebar) sidebar.innerHTML = renderSidebarControlsHtml();
    }
  };

  /**
   * ID Card Option Toggling & Updating Handlers
   */
  window.toggleIdCardOption = function (optKey) {
    if (cvState.idCard[optKey] !== undefined) {
      cvState.idCard[optKey] = !cvState.idCard[optKey];
      updateCvPreviewSheet();
      const sidebar = document.getElementById('cvSidebarControls');
      if (sidebar) sidebar.innerHTML = renderSidebarControlsHtml();
    }
  };

  window.updateIdCardConfig = function (key, value) {
    if (cvState.idCard[key] !== undefined) {
      cvState.idCard[key] = value;
      updateCvPreviewSheet();
      if (key === 'layout' || key === 'theme') {
        const sidebar = document.getElementById('cvSidebarControls');
        if (sidebar) sidebar.innerHTML = renderSidebarControlsHtml();
      }
    }
  };

  /**
   * Certificate Option Toggling & Updating Handlers
   */
  window.toggleCertificateOption = function (optKey) {
    if (cvState.certificate[optKey] !== undefined) {
      cvState.certificate[optKey] = !cvState.certificate[optKey];
      updateCvPreviewSheet();
      const sidebar = document.getElementById('cvSidebarControls');
      if (sidebar) sidebar.innerHTML = renderSidebarControlsHtml();
    }
  };

  window.updateCertificateConfig = function (key, value) {
    if (cvState.certificate[key] !== undefined) {
      cvState.certificate[key] = value;
      updateCvPreviewSheet();
      if (key === 'layout' || key === 'theme') {
        const sidebar = document.getElementById('cvSidebarControls');
        if (sidebar) sidebar.innerHTML = renderSidebarControlsHtml();
      }
    }
  };

  /**
   * Magazine Option Toggling, Updating & Cover Photo Cycling Handlers
   */
  window.toggleMagazineOption = function (optKey) {
    if (cvState.magazine[optKey] !== undefined) {
      cvState.magazine[optKey] = !cvState.magazine[optKey];
      updateCvPreviewSheet();
      const sidebar = document.getElementById('cvSidebarControls');
      if (sidebar) sidebar.innerHTML = renderSidebarControlsHtml();
    }
  };

  window.updateMagazineConfig = function (key, value) {
    if (cvState.magazine[key] !== undefined) {
      cvState.magazine[key] = value;
      updateCvPreviewSheet();
      if (key === 'layout' || key === 'theme' || key === 'focalY') {
        const sidebar = document.getElementById('cvSidebarControls');
        if (sidebar) sidebar.innerHTML = renderSidebarControlsHtml();
      }
    }
  };

  window.cycleMagazineCoverPhoto = function () {
    if (!cvState.model) return;
    const sets = cvState.model.sets || cvState.model.scenes || cvState.model.recent_sets || cvState.model.photosets || [];
    const pool = [];
    if (cvState.model.avatar_url) pool.push(cvState.model.avatar_url);
    if (cvState.model.banner_url && !pool.includes(cvState.model.banner_url)) pool.push(cvState.model.banner_url);
    sets.forEach(s => {
      if (s.cover_image && !pool.includes(s.cover_image)) pool.push(s.cover_image);
    });
    if (pool.length <= 1) return;
    const currIdx = pool.indexOf(cvState.selectedPhotos.headshot);
    const nextIdx = (currIdx + 1) % pool.length;
    cvState.selectedPhotos.headshot = pool[nextIdx];
    renderCvModal();
    if (typeof window.showToast === 'function') {
      window.showToast(`Cover Artwork ${nextIdx + 1} of ${pool.length} 📰`);
    }
  };

  /**
   * Template Switcher
   */
  window.setCvTemplate = function (tpl) {
    cvState.activeTemplate = tpl;
    renderCvModal();
  };

  /**
   * Filmography Scope Filter
   */
  window.setCvFilmographyScope = function (scope) {
    cvState.filmographyScope = scope;
    updateCvPreviewSheet();
  };

  /**
   * Live Notes Editing
   */
  window.updateCvNotes = function (text) {
    cvState.customNotes = text;
    updateCvPreviewSheet();
  };

  /**
   * Re-render just the sheet / ID card canvas
   */
  function updateCvPreviewSheet() {
    const stage = document.getElementById('cvPreviewStage');
    if (stage) {
      stage.className = `cv-preview-stage cv-template-${cvState.activeTemplate}`;
      stage.innerHTML = renderActiveCanvasHtml();
    }
  }

  /**
   * Open Photo Picker Flyout for a given slot
   */
  window.openCvPhotoPicker = function (slotKey) {
    cvState.photoPickerTarget = slotKey;
    const flyout = document.getElementById('cvPhotoPickerFlyout');
    if (!flyout || !cvState.model) return;

    const sets = cvState.model.sets || cvState.model.scenes || cvState.model.recent_sets || cvState.model.photosets || [];
    const photos = [];

    if (cvState.model.avatar_url) {
      photos.push({
        url: cvState.model.avatar_url,
        title: 'Primary Avatar / Headshot'
      });
    }

    sets.forEach(s => {
      if (s.cover_image && !photos.some(p => p.url === s.cover_image)) {
        photos.push({
          url: s.cover_image,
          title: `#${s.set_number || 1} ${s.title}`
        });
      }
    });

    flyout.innerHTML = `
      <div class="cv-picker-header">
        <div class="cv-picker-title">Select or Upload ${slotKey === 'headshot' ? 'Profile Picture / ID Portrait' : `Photo for ${safe(slotKey.toUpperCase())}`} (${photos.length} Available)</div>
        <div style="display:flex; align-items:center; gap:10px;">
          <label class="cv-action-btn cv-btn-secondary" style="cursor:pointer; margin:0; display:inline-flex; align-items:center; gap:6px; font-size:11px; padding:6px 12px;" title="Upload custom photo or headshot from computer">
            <span>📷 Upload From PC</span>
            <input type="file" accept="image/*" style="display:none;" onchange="window.handleCvCustomPhotoUpload(this)">
          </label>
          <button type="button" class="cv-btn-close" onclick="window.closeCvPhotoPicker()">&times;</button>
        </div>
      </div>
      <div class="cv-picker-grid">
        ${photos.map(p => `
          <div class="cv-picker-item" onclick="window.selectCvPhoto('${encodeURIComponent(p.url)}')">
            <img src="${p.url}" alt="${safe(p.title)}" loading="lazy">
            <div class="cv-picker-caption">${safe(p.title)}</div>
          </div>
        `).join('')}
      </div>
    `;

    flyout.style.display = 'flex';
  };

  /**
   * Handle Custom Photo File Upload from User's Device
   */
  window.handleCvCustomPhotoUpload = function (input) {
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = function (e) {
      const dataUrl = e.target.result;
      if (cvState.photoPickerTarget) {
        cvState.selectedPhotos[cvState.photoPickerTarget] = dataUrl;
      }
      window.closeCvPhotoPicker();
      renderCvModal();
      if (typeof window.showToast === 'function') {
        window.showToast('Updated photo in Studio Generator 📷');
      }
    };
    reader.readAsDataURL(file);
  };

  /**
   * Close photo picker
   */
  window.closeCvPhotoPicker = function () {
    cvState.photoPickerTarget = null;
    const flyout = document.getElementById('cvPhotoPickerFlyout');
    if (flyout) flyout.style.display = 'none';
  };

  /**
   * Photo Selected
   */
  window.selectCvPhoto = function (encodedUrl) {
    const url = decodeURIComponent(encodedUrl);
    if (cvState.photoPickerTarget) {
      cvState.selectedPhotos[cvState.photoPickerTarget] = url;
    }
    window.closeCvPhotoPicker();
    renderCvModal();
  };

  /**
   * Print / PDF Export Handler
   */
  window.printPerformerCv = function () {
    window.print();
  };

  /**
   * Export High-Resolution PNG of the Studio ID / Work Card via HTML5 Canvas
   */
  window.downloadIdCardPng = async function () {
    if (!cvState.model) return;
    const m = cvState.model;
    const ic = cvState.idCard;
    const sets = [...(m.sets || m.scenes || m.recent_sets || m.photosets || [])];
    const serial = ic.badgeNumber || generateDefaultBadgeNumber(m, sets);

    if (typeof window.showToast === 'function') {
      window.showToast('Rendering high-resolution Studio ID Card PNG...');
    }

    try {
      const canvas = document.createElement('canvas');
      const W = 1200;
      const H = 760;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      const themeColors = {
        cyan: { primary: '#00e5ff', secondary: '#38bdf8', glow: 'rgba(0, 229, 255, 0.22)' },
        gold: { primary: '#fbbf24', secondary: '#f59e0b', glow: 'rgba(251, 191, 36, 0.22)' },
        ruby: { primary: '#f43f5e', secondary: '#fb7185', glow: 'rgba(244, 63, 94, 0.22)' },
        emerald: { primary: '#10b981', secondary: '#34d399', glow: 'rgba(16, 185, 129, 0.22)' }
      };
      const pal = themeColors[ic.theme] || themeColors.cyan;

      // Background
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, '#0a0f1c');
      bgGrad.addColorStop(0.5, '#0d1424');
      bgGrad.addColorStop(1, '#070b14');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle border & top accent bar
      ctx.fillStyle = pal.primary;
      ctx.fillRect(0, 0, W, 8);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(16, 20, W - 32, H - 36);

      // Header text
      ctx.fillStyle = pal.primary;
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('● STUDIO ARCHIVE // OFFICIAL VIP TALENT & WORK CREDENTIAL', 44, 62);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(ic.clearance, W - 44, 62);
      ctx.textAlign = 'left';

      // Load Portrait Image
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = cvState.selectedPhotos.headshot;
      });

      const px = 44, py = 92, pw = 360, ph = 480;
      ctx.fillStyle = '#050811';
      ctx.fillRect(px, py, pw, ph);
      if (img.complete && img.naturalWidth > 0) {
        const scale = Math.max(pw / img.naturalWidth, ph / img.naturalHeight);
        const sw = pw / scale;
        const sh = ph / scale;
        const sx = (img.naturalWidth - sw) / 2;
        const sy = (img.naturalHeight - sh) * 0.2;
        ctx.drawImage(img, sx, sy, sw, sh, px, py, pw, ph);
      }
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 3;
      ctx.strokeRect(px, py, pw, ph);

      // Right Column Details
      const rx = 440;
      ctx.fillStyle = pal.secondary;
      ctx.font = 'bold 16px monospace';
      ctx.fillText(ic.department, rx, 125);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 52px sans-serif';
      ctx.fillText(String(m.name || 'Performer').toUpperCase(), rx, 182);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '20px sans-serif';
      ctx.fillText(`Country: ${m.country || 'International'}   •   Badge ID: ${serial}`, rx, 222);

      // Biometrics & KPIs Boxes
      const avgRating = Number(m.itc_rating) || Number(m.stats?.studioRating) || 5.0;
      const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
      const videoSetsCount = sets.filter(s => s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0)).length;

      const specs = [
        ['HEIGHT', m.height ? `${m.height} cm` : 'Studio Standard'],
        ['WEIGHT', m.weight ? `${m.weight} kg` : 'Proportional'],
        ['MEASUREMENTS', m.measurements || 'Natural Fit'],
        ['NATIONALITY', m.country || 'International'],
        ['PRODUCTIONS', `${sets.length} Vault Sets`],
        ['4K UHD VIDEOS', `${videoSetsCount} Releases`],
        ['4K STILLS', `${totalPhotos.toLocaleString()} Photos`],
        ['STUDIO RATING', `★ ${avgRating.toFixed(2)} / 5.0`]
      ];

      specs.forEach((sp, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bx = rx + col * 355;
        const by = 258 + row * 74;
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(bx, by, 335, 60);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, 335, 60);

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(sp[0], bx + 14, by + 22);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 19px sans-serif';
        ctx.fillText(String(sp[1]), bx + 14, by + 47);
      });

      // Barcode Strip at bottom
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(44, 600, W - 88, 115);
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.strokeRect(44, 600, W - 88, 115);

      // Draw deterministic barcode bars on canvas
      let bx = 70;
      ctx.fillStyle = pal.primary;
      for (let i = 0; i < serial.length * 3; i++) {
        const code = serial.charCodeAt(i % serial.length);
        const bw = ((code + i) % 3) * 2 + 2;
        ctx.fillRect(bx, 622, bw, 52);
        bx += bw + (((code >> 1) + i) % 2) * 3 + 3;
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(`${serial}  •  ALL-STAGE & 4K VAULT CLEARANCE  •  ISSUED BY STUDIO ARCHIVE`, 70, 696);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 28px serif';
      ctx.textAlign = 'right';
      ctx.fillText(m.name, W - 74, 665);
      ctx.textAlign = 'left';

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${m.slug || 'performer'}-studio-id-card.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      if (typeof window.showToast === 'function') {
        window.showToast(`Downloaded ${m.name} Studio ID Card (PNG) 🪪`);
      }
    } catch (err) {
      console.error('[ID Card PNG] Export failed:', err);
      if (typeof window.showToast === 'function') {
        window.showToast('Failed to export PNG: ' + err.message);
      }
    }
  };

  /**
   * Copy CV Markdown to Clipboard
   */
  window.copyCvMarkdown = async function () {
    if (!cvState.model) return;
    const m = cvState.model;
    const sets = m.sets || [];

    const lines = [];
    lines.push(`# ${m.name} — Studio Talent Dossier & Resume`);
    if (m.aliases) lines.push(`**Aliases:** ${m.aliases}`);
    lines.push(`**Status:** ${m.deathdate ? 'In Memoriam' : 'Active Resident'} | **Country:** ${m.country || 'International'} | **Studio Rating:** ★ ${(Number(m.itc_rating) || 5.0).toFixed(2)} / 5.0`);
    lines.push('');

    lines.push('## Physical Attributes & Biometrics');
    if (m.height) lines.push(`- **Height:** ${m.height} cm (${Math.floor(m.height / 30.48)}'${Math.round((m.height % 30.48) / 2.54)}")`);
    if (m.weight) lines.push(`- **Weight:** ${m.weight} kg (${Math.round(m.weight * 2.20462)} lbs)`);
    if (m.measurements) lines.push(`- **Measurements:** ${m.measurements}`);
    if (m.ethnicity) lines.push(`- **Ethnicity:** ${m.ethnicity}`);
    if (m.birthdate) lines.push(`- **Birthdate:** ${m.birthdate}`);
    lines.push('');

    lines.push('## Career KPI Summary');
    lines.push(`- **Total Vault Productions:** ${sets.length} sets`);
    lines.push(`- **4K High-Definition Photos:** ${sets.reduce((sum, s) => sum + (s.photo_count || 0), 0)} photos`);
    lines.push(`- **Screen Runtime:** ${formatCvDuration(sets.reduce((sum, s) => sum + (s.video_duration || 0), 0))}`);
    lines.push('');

    lines.push('## Chronological Filmography');
    lines.push('| #Set | Title | Type | Specs | Location | Release Date | Rating |');
    lines.push('|---|---|---|---|---|---|---|');
    sets.forEach(s => {
      lines.push(`| #${s.set_number || 1} | ${s.title} | ${s.type} | ${formatCvDuration(s.video_duration) || `${s.photo_count || 0} pics`} | ${s.shoot_location || s.studio || 'Studio'} | ${s.release_date || ''} | ★ ${Number(s.rating || 5.0).toFixed(1)} |`);
    });
    lines.push('');

    if (cvState.customNotes.trim()) {
      lines.push('## Casting Notes');
      lines.push(`> "${cvState.customNotes.trim()}"`);
      lines.push('');
    }

    lines.push(`*Generated from Studio Archive Vault on ${new Date().toISOString().slice(0, 10)}*`);

    const markdownText = lines.join('\n');
    try {
      await navigator.clipboard.writeText(markdownText);
      if (typeof window.showToast === 'function') {
        window.showToast('Copied Performer CV Markdown to clipboard 📋');
      }
    } catch (e) {
      console.warn('Clipboard write failed:', e);
    }
  };

  /**
   * Download CV JSON File
   */
  window.downloadCvJson = function () {
    if (!cvState.model) return;
    const m = cvState.model;
    const exportData = {
      version: '1.1',
      generatedAt: new Date().toISOString(),
      performer: {
        id: m.id,
        name: m.name,
        slug: m.slug,
        aliases: m.aliases,
        country: m.country,
        birthdate: m.birthdate,
        deathdate: m.deathdate,
        biometrics: {
          heightCm: m.height,
          weightKg: m.weight,
          measurements: m.measurements,
          ethnicity: m.ethnicity
        },
        studioRating: Number(m.itc_rating) || null
      },
      idCardCredential: cvState.idCard,
      careerSummary: {
        totalProductions: m.sets?.length || 0,
        totalPhotos: (m.sets || []).reduce((sum, s) => sum + (s.photo_count || 0), 0),
        totalVideoDurationSeconds: (m.sets || []).reduce((sum, s) => sum + (s.video_duration || 0), 0)
      },
      curatedLookbook: cvState.selectedPhotos,
      castingNotes: cvState.customNotes,
      filmography: (m.sets || []).map(s => ({
        setNumber: s.set_number,
        title: s.title,
        slug: s.slug,
        type: s.type,
        resolution: s.resolution,
        releaseDate: s.release_date,
        durationSeconds: s.video_duration,
        photoCount: s.photo_count,
        rating: s.rating,
        location: s.shoot_location,
        studio: s.studio,
        coverImage: s.cover_image,
        coStars: (s.models || []).filter(x => x.id !== m.id).map(x => ({ name: x.name, country: x.country }))
      }))
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${m.slug || 'performer'}-talent-cv.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    if (typeof window.showToast === 'function') {
      window.showToast(`Exported ${m.name} Talent Dossier (JSON) 💾`);
    }
  };

  /**
   * Export Framed High-Resolution Hall of Fame Certificate PNG via HTML5 Canvas
   */
  window.downloadCertificatePng = async function () {
    if (!cvState.model) return;
    const m = cvState.model;
    const cert = cvState.certificate;
    const sets = [...(m.sets || m.scenes || m.recent_sets || m.photosets || [])];
    const modelsBySets = [...cvState.allModels].sort((a, b) => (b.set_count || 0) - (a.set_count || 0));
    const rankIdx = modelsBySets.findIndex(x => String(x.id) === String(m.id) || x.slug === m.slug);
    const modelRank = rankIdx !== -1 ? rankIdx + 1 : 1;

    if (typeof window.showToast === 'function') {
      window.showToast('Rendering high-resolution Hall of Fame Certificate PNG...');
    }

    try {
      const canvas = document.createElement('canvas');
      const W = 1600;
      const H = 1120;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      const isParchment = cert.theme === 'parchment';
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      if (isParchment) {
        bgGrad.addColorStop(0, '#fcf9f2');
        bgGrad.addColorStop(1, '#f3ead8');
      } else {
        bgGrad.addColorStop(0, '#070a12');
        bgGrad.addColorStop(0.5, '#0d1323');
        bgGrad.addColorStop(1, '#060911');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const accentColor = cert.theme === 'platinum' ? '#38bdf8' : (cert.theme === 'ruby' ? '#f43f5e' : '#f59e0b');
      const textMain = isParchment ? '#0f172a' : '#ffffff';
      const textSub = isParchment ? '#475569' : '#94a3b8';

      // Ornate Double Frame
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 6;
      ctx.strokeRect(36, 36, W - 72, H - 72);
      ctx.lineWidth = 2;
      ctx.strokeRect(52, 52, W - 104, H - 104);

      // Header
      ctx.textAlign = 'center';
      ctx.fillStyle = accentColor;
      ctx.font = 'bold 20px monospace';
      ctx.fillText('🌿  STUDIO ARCHIVE VAULT  •  OFFICIAL HALL OF FAME REGISTRY  🌿', W / 2, 118);

      ctx.fillStyle = textMain;
      ctx.font = 'bold 48px serif';
      ctx.fillText('CERTIFICATE OF SUPREME EXCELLENCE', W / 2, 182);

      ctx.fillStyle = accentColor;
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(cert.awardTitle || `#${modelRank} MOST FEATURED STUDIO HEADLINER`, W / 2, 226);

      // Load Medallion Portrait
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = cvState.selectedPhotos.headshot;
      });

      const cx = W / 2;
      const cy = 370;
      const r = 105;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      if (img.complete && img.naturalWidth > 0) {
        const scale = Math.max((r * 2) / img.naturalWidth, (r * 2) / img.naturalHeight);
        const sw = (r * 2) / scale;
        const sh = (r * 2) / scale;
        const sx = (img.naturalWidth - sw) / 2;
        const sy = (img.naturalHeight - sh) * 0.18;
        ctx.drawImage(img, sx, sy, sw, sh, cx - r, cy - r, r * 2, r * 2);
      }
      ctx.restore();

      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Recipient Name
      ctx.fillStyle = textSub;
      ctx.font = 'bold 16px monospace';
      ctx.fillText('PROUDLY PRESENTED TO', W / 2, 520);

      ctx.fillStyle = textMain;
      ctx.font = 'bold 64px serif';
      ctx.fillText(String(m.name || 'Performer').toUpperCase(), W / 2, 590);

      // Citation Wrapped Text
      ctx.fillStyle = textSub;
      ctx.font = 'italic 22px serif';
      const words = String(cert.citation || '').split(' ');
      let line = '';
      let y = 650;
      const maxWidth = 1180;
      for (let i = 0; i < words.length; i++) {
        const testLine = line + words[i] + ' ';
        if (ctx.measureText(testLine).width > maxWidth && i > 0) {
          ctx.fillText(line.trim(), W / 2, y);
          line = words[i] + ' ';
          y += 32;
        } else {
          line = testLine;
        }
      }
      if (line.trim()) {
        ctx.fillText(line.trim(), W / 2, y);
      }

      // 5 Pillars
      const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
      const videoSetsCount = sets.filter(s => s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0)).length;
      const avgRating = Number(m.itc_rating) || Number(m.stats?.studioRating) || 5.0;

      const pillars = [
        [`#${modelRank}`, 'ALL-TIME RANK'],
        [`${sets.length}`, 'CATALOG RELEASES'],
        [`${videoSetsCount}`, '4K UHD FILMS'],
        [`${totalPhotos.toLocaleString()}`, 'MASTER STILLS'],
        [`★ ${avgRating.toFixed(2)}`, 'STUDIO RATING']
      ];

      const pw = 230, ph = 96, gap = 24;
      const startX = (W - (pillars.length * pw + (pillars.length - 1) * gap)) / 2;
      const py = 775;

      pillars.forEach((p, idx) => {
        const bx = startX + idx * (pw + gap);
        ctx.fillStyle = isParchment ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(bx, py, pw, ph);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, py, pw, ph);

        ctx.fillStyle = accentColor;
        ctx.font = 'bold 32px sans-serif';
        ctx.fillText(p[0], bx + pw / 2, py + 48);

        ctx.fillStyle = textSub;
        ctx.font = 'bold 13px monospace';
        ctx.fillText(p[1], bx + pw / 2, py + 76);
      });

      // Signatures & Gold Seal at Bottom
      ctx.fillStyle = textMain;
      ctx.font = 'italic 30px serif';
      ctx.fillText('V. Vance, Exec. Dir.', 340, 975);
      ctx.fillText(m.name, W - 340, 975);

      ctx.strokeStyle = textSub;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(190, 990); ctx.lineTo(490, 990);
      ctx.moveTo(W - 490, 990); ctx.lineTo(W - 190, 990);
      ctx.stroke();

      ctx.fillStyle = textSub;
      ctx.font = 'bold 13px monospace';
      ctx.fillText('EXECUTIVE ARCHIVE DIRECTOR', 340, 1016);
      ctx.fillText('INDUCTED HONOREE SIGNATURE', W - 340, 1016);

      // Center Gold Foil Seal
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(W / 2, 975, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#070a12';
      ctx.font = 'bold 15px monospace';
      ctx.fillText(`★ TOP ${modelRank} ★`, W / 2, 968);
      ctx.font = 'bold 13px monospace';
      ctx.fillText('HALL OF FAME', W / 2, 990);

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${m.slug || 'performer'}-top${modelRank}-certificate.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      if (typeof window.showToast === 'function') {
        window.showToast(`Downloaded ${m.name} Hall of Fame Certificate (PNG) 🏆`);
      }
    } catch (err) {
      console.error('[Certificate PNG] Export failed:', err);
      if (typeof window.showToast === 'function') {
        window.showToast('Failed to export Certificate PNG: ' + err.message);
      }
    }
  };

  /**
   * Export High-Resolution Luxury Magazine Cover PNG via HTML5 Canvas
   */
  window.downloadMagazinePng = async function () {
    if (!cvState.model) return;
    const m = cvState.model;
    const mag = cvState.magazine;
    const pub = getStudioPublicationProfile();
    const sets = [...(m.sets || m.scenes || m.recent_sets || m.photosets || [])];
    const totalPhotos = sets.reduce((sum, s) => sum + (s.photo_count || 0), 0);
    const videoSetsCount = sets.filter(s => s.type === 'video' || s.type === 'hybrid' || (s.video_duration && s.video_duration > 0)).length;
    const avgRating = Number(m.itc_rating) || Number(m.stats?.studioRating) || 5.0;

    const modelsBySets = [...cvState.allModels].sort((a, b) => (b.set_count || 0) - (a.set_count || 0));
    const rankIdx = modelsBySets.findIndex(x => String(x.id) === String(m.id) || x.slug === m.slug);
    const modelRank = rankIdx !== -1 ? rankIdx + 1 : 1;

    if (typeof window.showToast === 'function') {
      window.showToast('Rendering high-resolution Magazine Cover PNG...');
    }

    try {
      const canvas = document.createElement('canvas');
      const W = 1200;
      const H = 1650;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      const themePalette = {
        gold: { accent: '#fbbf24', secondary: '#fde68a', badgeText: '#090d16' },
        ruby: { accent: '#f43f5e', secondary: '#fecdd3', badgeText: '#ffffff' },
        platinum: { accent: '#38bdf8', secondary: '#e0f2fe', badgeText: '#090d16' },
        noir: { accent: '#f8fafc', secondary: '#cbd5e1', badgeText: '#090d16' }
      };
      const pal = themePalette[mag.theme] || themePalette.gold;

      // Dark base
      ctx.fillStyle = '#070a12';
      ctx.fillRect(0, 0, W, H);

      // Load Main Cover Image
      const coverImg = new Image();
      coverImg.crossOrigin = 'anonymous';
      await new Promise((resolve) => {
        coverImg.onload = resolve;
        coverImg.onerror = resolve;
        coverImg.src = cvState.selectedPhotos.headshot;
      });

      const pad = mag.layout === 'collector' ? 36 : 0;
      const cw = W - pad * 2;
      const ch = H - pad * 2;

      if (coverImg.complete && coverImg.naturalWidth > 0) {
        const scale = Math.max(cw / coverImg.naturalWidth, ch / coverImg.naturalHeight);
        const sw = cw / scale;
        const sh = ch / scale;
        const sx = (coverImg.naturalWidth - sw) / 2;
        const focalRatio = mag.focalY === 'top' ? 0.12 : (mag.focalY === 'bottom' ? 0.75 : 0.35);
        const sy = Math.max(0, (coverImg.naturalHeight - sh) * focalRatio);
        ctx.drawImage(coverImg, sx, sy, sw, sh, pad, pad, cw, ch);
      }

      // Top & Bottom Editorial Vignettes
      const topGrad = ctx.createLinearGradient(0, 0, 0, 460);
      topGrad.addColorStop(0, 'rgba(5, 8, 16, 0.88)');
      topGrad.addColorStop(0.65, 'rgba(5, 8, 16, 0.35)');
      topGrad.addColorStop(1, 'rgba(5, 8, 16, 0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(pad, pad, cw, 460);

      const botGrad = ctx.createLinearGradient(0, H - 720, 0, H);
      botGrad.addColorStop(0, 'rgba(5, 8, 16, 0)');
      botGrad.addColorStop(0.38, 'rgba(5, 8, 16, 0.72)');
      botGrad.addColorStop(1, 'rgba(5, 8, 16, 0.96)');
      ctx.fillStyle = botGrad;
      ctx.fillRect(pad, H - 720, cw, 720);

      // Collector Frame Border
      if (mag.layout === 'collector') {
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 6;
        ctx.strokeRect(36, 36, W - 72, H - 72);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(50, 50, W - 100, H - 100);
      }

      // Top Issue Dateline
      const mastheadText = mag.masthead || pub.masthead;
      const straplineText = mag.strapline || pub.strapline;
      const issueText = mag.issueLine || `ISSUE NO. ${String(sets.length || 1).padStart(2, '0')} • COLLECTOR'S EDITION`;
      const priceText = mag.priceLine || pub.price;

      ctx.fillStyle = pal.secondary;
      ctx.font = 'bold 17px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(issueText, 64, 76);
      ctx.textAlign = 'right';
      ctx.fillText(priceText, W - 64, 76);

      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(64, 94);
      ctx.lineTo(W - 64, 94);
      ctx.stroke();

      // Iconic Masthead
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 24;
      const mastFontSize = mastheadText.length > 13 ? 108 : (mastheadText.length > 9 ? 128 : 148);
      ctx.font = `900 ${mastFontSize}px Georgia, "Times New Roman", serif`;
      ctx.fillText(mastheadText.toUpperCase(), W / 2, 232);
      ctx.shadowBlur = 0;

      ctx.fillStyle = pal.accent;
      ctx.font = 'bold 18px monospace';
      ctx.fillText(straplineText, W / 2, 274);

      // Foil Collector Seal (Top Right)
      if (mag.showSeal) {
        const sx = W - 165;
        const sy = 415;
        const sr = 84;
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fillStyle = pal.accent;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = pal.badgeText;
        ctx.textAlign = 'center';
        ctx.font = 'bold 13px monospace';
        ctx.fillText('★ OFFICIAL ★', sx, sy - 28);
        ctx.font = '900 32px sans-serif';
        ctx.fillText(modelRank <= 5 ? `TOP #${modelRank}` : 'VIP', sx, sy + 8);
        ctx.font = 'bold 13px monospace';
        ctx.fillText(modelRank <= 5 ? 'HALL OF FAME' : 'COVER STAR', sx, sy + 34);
        ctx.restore();
      }

      // Left Cover Teasers
      if (mag.showCoverStories) {
        ctx.textAlign = 'left';
        let ty = 420;
        [
          ['EXCLUSIVE FEATURE', mag.storyLeft1],
          ['PRODUCTION DIARY', mag.storyLeft2]
        ].forEach(([kicker, story]) => {
          if (!story) return;
          ctx.fillStyle = pal.accent;
          ctx.font = 'bold 15px monospace';
          ctx.fillText(`▌ ${kicker}`, 64, ty);
          ty += 28;
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 24px sans-serif';
          const words = String(story).split(' ');
          let line = '';
          for (let i = 0; i < words.length; i++) {
            const test = line + words[i] + ' ';
            if (ctx.measureText(test).width > 430 && i > 0) {
              ctx.fillText(line.trim(), 64, ty);
              line = words[i] + ' ';
              ty += 30;
            } else {
              line = test;
            }
          }
          if (line.trim()) {
            ctx.fillText(line.trim(), 64, ty);
            ty += 52;
          }
        });
      }

      // Inset Secondary Photo
      if (mag.showInsetPhoto && cvState.selectedPhotos.slot2) {
        const insetImg = new Image();
        insetImg.crossOrigin = 'anonymous';
        await new Promise((resolve) => {
          insetImg.onload = resolve;
          insetImg.onerror = resolve;
          insetImg.src = cvState.selectedPhotos.slot2;
        });
        if (insetImg.complete && insetImg.naturalWidth > 0) {
          const ix = W - 294, iy = 545, iw = 230, ih = 290;
          ctx.fillStyle = '#090d16';
          ctx.fillRect(ix - 6, iy - 6, iw + 12, ih + 52);
          const scale = Math.max(iw / insetImg.naturalWidth, ih / insetImg.naturalHeight);
          const sw = iw / scale, sh = ih / scale;
          const sx = (insetImg.naturalWidth - sw) / 2;
          const sy = (insetImg.naturalHeight - sh) * 0.25;
          ctx.drawImage(insetImg, sx, sy, sw, sh, ix, iy, iw, ih);
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 3;
          ctx.strokeRect(ix - 6, iy - 6, iw + 12, ih + 52);

          ctx.fillStyle = pal.accent;
          ctx.textAlign = 'center';
          ctx.font = 'bold 14px monospace';
          ctx.fillText(`+${totalPhotos.toLocaleString()} 4K STILLS INSIDE`, ix + iw / 2, iy + ih + 28);
        }
      }

      // Bottom Cover Star Feature Block
      ctx.textAlign = 'left';
      if (mag.showCoverStories && mag.storyRight1) {
        ctx.fillStyle = pal.accent;
        ctx.font = 'bold 18px monospace';
        ctx.fillText(`✦ ${mag.storyRight1}`, 64, 1140);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 86px Georgia, "Times New Roman", serif';
      ctx.fillText(String(mag.mainHeadline || m.name).toUpperCase(), 64, 1235);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '24px sans-serif';
      const subWords = String(mag.subHeadline || '').split(' ');
      let subLine = '';
      let subY = 1280;
      for (let i = 0; i < subWords.length; i++) {
        const test = subLine + subWords[i] + ' ';
        if (ctx.measureText(test).width > W - 128 && i > 0) {
          ctx.fillText(subLine.trim(), 64, subY);
          subLine = subWords[i] + ' ';
          subY += 32;
        } else {
          subLine = test;
        }
      }
      if (subLine.trim()) ctx.fillText(subLine.trim(), 64, subY);

      // KPI Strip
      if (mag.showStatsStrip) {
        const kpis = [
          [`${sets.length}`, 'RELEASES'],
          [`${videoSetsCount}`, '4K FILMS'],
          [`${totalPhotos.toLocaleString()}`, 'MASTER STILLS'],
          [`★ ${avgRating.toFixed(2)}`, 'STUDIO RATING']
        ];
        const kw = 250, kh = 92, kgap = 24;
        const ky = 1355;
        kpis.forEach((k, idx) => {
          const kx = 64 + idx * (kw + kgap);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
          ctx.fillRect(kx, ky, kw, kh);
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 2;
          ctx.strokeRect(kx, ky, kw, kh);

          ctx.fillStyle = pal.accent;
          ctx.font = 'bold 32px sans-serif';
          ctx.fillText(k[0], kx + 20, ky + 46);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = 'bold 13px monospace';
          ctx.fillText(k[1], kx + 20, ky + 74);
        });
      }

      // Footer & Retail UPC Barcode
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 15px monospace';
      ctx.fillText(`PHOTOGRAPHY & 4K MASTERING BY ${mastheadText} ARCHIVE`, 64, 1525);
      ctx.fillText(`ORIGIN: ${(m.country || 'INTERNATIONAL').toUpperCase()}  •  CATALOG REF #${String(m.id || 1).padStart(4, '0')}`, 64, 1554);

      if (mag.showBarcode) {
        const bx = W - 294, by = 1485, bw = 230, bh = 90;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#090d16';
        let barX = bx + 16;
        const codeStr = pub.upc || '9771558902041';
        for (let i = 0; i < 34; i++) {
          const w = ((codeStr.charCodeAt(i % codeStr.length) + i) % 3) + 2;
          ctx.fillRect(barX, by + 12, w, 48);
          barX += w + ((i % 2) + 2);
          if (barX > bx + bw - 18) break;
        }
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(pub.upc, bx + bw / 2, by + 78);
        ctx.textAlign = 'left';
      }

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${m.slug || 'performer'}-magazine-cover.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      if (typeof window.showToast === 'function') {
        window.showToast(`Downloaded ${m.name} Magazine Cover (PNG) 📰`);
      }
    } catch (err) {
      console.error('[Magazine PNG] Export failed:', err);
      if (typeof window.showToast === 'function') {
        window.showToast('Failed to export Magazine Cover PNG: ' + err.message);
      }
    }
  };

  // Expose global methods
  window.openPerformerCvModal = openPerformerCvModal;
  window.openPerformerIdCardModal = openPerformerIdCardModal;
  window.openPerformerCertificateModal = openPerformerCertificateModal;
  window.openPerformerMagazineModal = openPerformerMagazineModal;
  window.closePerformerCvModal = closePerformerCvModal;

})();
