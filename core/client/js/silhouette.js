/**
 * STUDIO ARCHIVE — Parametric Silhouette Spline Generator,
 * Bust Size & Cup Projection Visualizer,
 * and Duo Proportions Comparison ("Chemistry Matcher") Engine.
 */

(function () {
  'use strict';

  const CUP_VOLUME_MAP = {
    AA: 0.75,
    A: 0.9,
    B: 1.05,
    C: 1.24,
    D: 1.44,
    DD: 1.62,
    E: 1.65,
    F: 1.82,
    G: 1.95
  };

  const CUP_SPECS = {
    AA: { order: 0, cc: 150, projCm: 3.1, deltaIn: 0.5, label: 'AA-Cup', tier: 'Petite Contour' },
    A:  { order: 1, cc: 220, projCm: 3.9, deltaIn: 1.0, label: 'A-Cup',  tier: 'Slender Classic' },
    B:  { order: 2, cc: 320, projCm: 4.8, deltaIn: 2.0, label: 'B-Cup',  tier: 'Balanced Medium' },
    C:  { order: 3, cc: 430, projCm: 5.8, deltaIn: 3.0, label: 'C-Cup',  tier: 'Full Glamour' },
    D:  { order: 4, cc: 560, projCm: 6.9, deltaIn: 4.0, label: 'D-Cup',  tier: 'Voluptuous' },
    DD: { order: 5, cc: 700, projCm: 8.0, deltaIn: 5.0, label: 'DD-Cup', tier: 'High-Projection' },
    E:  { order: 5, cc: 720, projCm: 8.2, deltaIn: 5.2, label: 'E-Cup',  tier: 'High-Projection' },
    F:  { order: 6, cc: 860, projCm: 9.2, deltaIn: 6.0, label: 'F-Cup',  tier: 'Ultra-Curvy' },
    G:  { order: 7, cc: 1000, projCm: 10.1, deltaIn: 7.0, label: 'G-Cup', tier: 'Maximum Volume' }
  };

  const SILHOUETTE_COLOR_THEMES = {
    violet: {
      key: 'violet',
      label: 'Neon Violet (Top Girl)',
      primary: '#c084fc',
      secondary: '#a855f7',
      lateral: '#e879f9',
      apex: '#f3e8ff',
      fillTop: '#3b0764',
      fillMid: '#2e1065',
      fillBot: '#1e1b4b',
      bodyFill: '#2f084a',
      bodyFillGradStart: '#3d0b5e',
      bodyFillGradEnd: '#200433',
      neonCore: '#ffffff',
      neonGlow: '#c084fc',
      neonHalo: '#9333ea',
      cleavageStroke: '#ffffff',
      cleavageGlow: '#c084fc'
    },
    cyan: {
      key: 'cyan',
      label: 'Cyber Cyan',
      primary: '#00e5ff',
      secondary: '#38bdf8',
      lateral: '#c084fc',
      apex: '#e879f9',
      fillTop: '#00e5ff',
      fillMid: '#00b8d4',
      fillBot: '#3b82f6',
      bodyFill: '#0c2238',
      bodyFillGradStart: '#0e3a58',
      bodyFillGradEnd: '#081726',
      neonCore: '#ffffff',
      neonGlow: '#00e5ff',
      neonHalo: '#0284c7',
      cleavageStroke: '#ffffff',
      cleavageGlow: '#38bdf8'
    },
    gold: {
      key: 'gold',
      label: 'Champagne Gold',
      primary: '#fbbf24',
      secondary: '#f59e0b',
      lateral: '#fb7185',
      apex: '#fde047',
      fillTop: '#fbbf24',
      fillMid: '#d97706',
      fillBot: '#78350f',
      bodyFill: '#352108',
      bodyFillGradStart: '#4a300a',
      bodyFillGradEnd: '#241403',
      neonCore: '#ffffff',
      neonGlow: '#fbbf24',
      neonHalo: '#d97706',
      cleavageStroke: '#ffffff',
      cleavageGlow: '#fde047'
    },
    rose: {
      key: 'rose',
      label: 'Velvet Rose',
      primary: '#fb7185',
      secondary: '#f43f5e',
      lateral: '#38bdf8',
      apex: '#fda4af',
      fillTop: '#fb7185',
      fillMid: '#e11d48',
      fillBot: '#881337',
      bodyFill: '#380a1c',
      bodyFillGradStart: '#520d28',
      bodyFillGradEnd: '#260411',
      neonCore: '#ffffff',
      neonGlow: '#fb7185',
      neonHalo: '#e11d48',
      cleavageStroke: '#ffffff',
      cleavageGlow: '#fda4af'
    },
    emerald: {
      key: 'emerald',
      label: 'Emerald Matrix',
      primary: '#34d399',
      secondary: '#10b981',
      lateral: '#60a5fa',
      apex: '#6ee7b7',
      fillTop: '#34d399',
      fillMid: '#059669',
      fillBot: '#064e3b',
      bodyFill: '#06291e',
      bodyFillGradStart: '#083d2c',
      bodyFillGradEnd: '#041c14',
      neonCore: '#ffffff',
      neonGlow: '#34d399',
      neonHalo: '#059669',
      cleavageStroke: '#ffffff',
      cleavageGlow: '#6ee7b7'
    }
  };

  /**
   * Read all Parametric Silhouette & Bust Size Visualizer preferences from localStorage
   */
  function getSilhouetteSettings() {
    const enabled = localStorage.getItem('vault_silhouette_enabled') !== 'false';
    const showSpline = localStorage.getItem('vault_sil_show_spline') !== 'false';
    const showBustVisualizer = localStorage.getItem('vault_sil_show_bust') !== 'false';
    const showChemistry = localStorage.getItem('vault_sil_show_chemistry') !== 'false';
    const showCalipers = localStorage.getItem('vault_sil_show_calipers') === 'true';
    const unit = localStorage.getItem('vault_biometric_units') === 'imperial' ? 'imperial' : 'metric';
    const bustCurveMode = localStorage.getItem('vault_sil_bust_curve_mode') || 'auto'; // 'auto' | 'natural' | 'enhanced'
    const colorThemeKey = localStorage.getItem('vault_sil_color_theme') || 'violet';
    const colorTheme = SILHOUETTE_COLOR_THEMES[colorThemeKey] || SILHOUETTE_COLOR_THEMES.violet;
    const displayStyle = localStorage.getItem('vault_sil_display_style') || 'blueprint'; // 'blueprint'
    const isCollapsed = localStorage.getItem('vault_silhouette_collapsed') === 'true';
    const duoMode = localStorage.getItem('vault_duo_render_mode') === 'overlay' ? 'overlay' : 'side-by-side';

    return {
      enabled,
      showSpline,
      showBustVisualizer,
      showChemistry,
      showCalipers,
      unit,
      bustCurveMode,
      colorThemeKey: colorTheme.key,
      colorTheme,
      displayStyle,
      isCollapsed,
      duoMode
    };
  }

  /**
   * Deterministic hash [0, 1] from string for consistent fallback biometrics
   * when a synced model only has height/weight and no explicit B-W-H string.
   */
  function hashSeed(str) {
    const s = String(str || 'model');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 10000) / 10000;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function escapeAttr(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Format height in Metric or Imperial
   */
  function formatHeight(heightCm, unit = 'metric') {
    const cm = Math.round(Number(heightCm) || 168);
    if (unit === 'imperial') {
      const totalInches = cm / 2.54;
      const feet = Math.floor(totalInches / 12);
      const inches = Math.round(totalInches - feet * 12);
      if (inches === 12) return `${feet + 1}'0"`;
      return `${feet}'${inches}"`;
    }
    return `${cm} cm`;
  }

  /**
   * Format weight in Metric or Imperial
   */
  function formatWeight(weightKg, unit = 'metric') {
    const kg = Math.round(Number(weightKg) || 52);
    if (unit === 'imperial') {
      return `${Math.round(kg * 2.20462)} lbs`;
    }
    return `${kg} kg`;
  }

  /**
   * Format circumference (bust/waist/hips) in Metric or Imperial
   */
  function formatCircumference(cmVal, unit = 'metric') {
    const cm = Number(cmVal) || 0;
    if (unit === 'imperial') {
      return `${Math.round(cm / 2.54)}"`;
    }
    return `${Math.round(cm)} cm`;
  }

  /**
   * Parse raw measurements string (e.g. "34D-24-35", "32C-23-34", "88-61-90")
   * or derive proportional anatomical B-W-H from height, weight, and deterministic seed.
   * Supports optional interactive overrides (`options.overrideCup`, `options.bustCurveMode`).
   */
  function parseModelBiometrics(model = {}, options = {}) {
    const settings = getSilhouetteSettings();
    const curveMode = options.bustCurveMode || settings.bustCurveMode || 'auto';
    const overrideCup = options.overrideCup || (window._silhouetteSimulatedCupBySlug && model.slug ? window._silhouetteSimulatedCupBySlug[model.slug] : null);

    const seed = hashSeed(model.slug || model.id || model.name || 'performer');
    const seed2 = hashSeed((model.name || 'p') + '_curve');

    // 1. Height (cm) & Weight (kg)
    const hasExplicitHeight = Boolean(model.height && Number(model.height) >= 140 && Number(model.height) <= 200);
    const heightCm = hasExplicitHeight
      ? Math.round(Number(model.height))
      : Math.round(163 + seed * 14); // 163 - 177 cm fallback

    const hasExplicitWeight = Boolean(model.weight && Number(model.weight) >= 38 && Number(model.weight) <= 95);
    const weightKg = hasExplicitWeight
      ? Math.round(Number(model.weight))
      : Math.round(((heightCm / 100) ** 2) * (18.2 + seed2 * 2.4));

    // 2. Parse Bust-Waist-Hips string, bra metrics, or bust_size if available
    const rawMeas = String(model.measurements || model.bust_size || '').trim();
    let bustIn = null;
    let waistIn = null;
    let hipsIn = null;
    let cupLetter = null;
    let explicitBandIn = null;
    let isEstimatedBwh = false;

    // Helper: inspect all possible model properties for bra size (e.g. "34C", "32B", "34DD")
    const sources = [
      model.bust_size,
      model.measurements,
      model.cup_size ? `${model.band_size || ''}${model.cup_size}` : null,
      model.bio
    ];
    for (const src of sources) {
      if (!src || typeof src !== 'string') continue;
      const str = src.trim();
      const mBra = str.match(/\b([234]\d)\s*[-]?\s*([A-Za-z]{1,3})\b/);
      if (mBra) {
        const band = parseInt(mBra[1], 10);
        let cup = mBra[2].toUpperCase();
        if (cup === 'DDD') cup = 'E';
        if (CUP_VOLUME_MAP[cup]) {
          if (!explicitBandIn) explicitBandIn = band;
          if (!cupLetter) cupLetter = cup;
          break;
        }
      }
      const mCup = str.match(/\b([A-Ga-g]{1,2})\s*[-]?\s*cup\b/i) || str.match(/\bcup\s*[-]?\s*([A-Ga-g]{1,2})\b/i);
      if (mCup) {
        let cup = mCup[1].toUpperCase();
        if (cup === 'DDD') cup = 'E';
        if (CUP_VOLUME_MAP[cup] && !cupLetter) {
          cupLetter = cup;
          break;
        }
      }
    }

    const match3 = rawMeas.match(/(\d{2,3})\s*([A-Za-z]{1,3})?\s*[-–—/\s]\s*(\d{2,3})\s*[-–—/\s]\s*(\d{2,3})/);
    if (match3) {
      let n1 = parseFloat(match3[1]);
      const cupRaw = (match3[2] || '').toUpperCase();
      let n2 = parseFloat(match3[3]);
      let n3 = parseFloat(match3[4]);

      if (cupRaw && CUP_VOLUME_MAP[cupRaw]) {
        cupLetter = (cupRaw === 'DDD') ? 'E' : cupRaw;
      }

      // Detect whether numbers are in cm (> 52) or inches (<= 52)
      if (n1 > 52 || n2 > 45 || n3 > 52) {
        bustIn = n1 / 2.54;
        waistIn = n2 / 2.54;
        hipsIn = n3 / 2.54;
        if (!explicitBandIn) explicitBandIn = Math.round((waistIn + 6) / 2) * 2;
      } else {
        if (!explicitBandIn) explicitBandIn = Math.round(n1 / 2) * 2;
        bustIn = n1;
        waistIn = n2;
        hipsIn = n3;
        // In bra sizing like "34D", 34 is band size; actual bust circumference adds cup offset
        if (cupLetter) {
          const cupBonusIn = { AA: 0.5, A: 1.0, B: 2.0, C: 3.0, D: 4.0, DD: 5.0, E: 5.5, F: 6.5, G: 7.5 }[cupLetter] || 2.5;
          if (bustIn <= 38) {
            bustIn = bustIn + cupBonusIn * 0.55;
          }
        }
      }
    } else if (explicitBandIn && cupLetter) {
      // Model has explicit bra size like "34C" or "32B" but no 3-part waist/hips string
      const band = explicitBandIn;
      const cupBonusIn = { AA: 0.5, A: 1.0, B: 2.0, C: 3.0, D: 4.0, DD: 5.0, E: 5.5, F: 6.5, G: 7.5 }[cupLetter] || 2.5;
      bustIn = band + cupBonusIn * 0.55;
      waistIn = clamp(band - 8.5 + (seed - 0.5) * 1.0, 22.0, 27.0);
      hipsIn = clamp(waistIn / 0.68 + (seed2 - 0.5) * 1.0, 33.0, 39.0);
    } else {
      // Derive proportional B-W-H from height, weight (BMI), and deterministic seed
      isEstimatedBwh = true;
      const bmi = weightKg / ((heightCm / 100) ** 2);
      const bmiFactor = clamp((bmi - 18.8) * 0.45, -1.8, 3.2);
      const statureFactor = (heightCm - 168) * 0.09;

      waistIn = clamp(23.2 + bmiFactor * 0.85 + statureFactor * 0.45 + (seed - 0.5) * 1.4, 21.8, 28.0);
      const targetWhr = 0.68 + (seed2 - 0.5) * 0.04; // 0.66 - 0.70
      hipsIn = clamp(waistIn / targetWhr, 33.0, 39.0);

      const estimatedBand = clamp(Math.round((waistIn + 6.0) / 2) * 2, 30, 36);
      explicitBandIn = estimatedBand;

      if (!cupLetter) {
        // Natural distribution: A (15%), B (35%), C (32%), D (14%), DD (4%)
        if (seed < 0.15) cupLetter = 'A';
        else if (seed < 0.50) cupLetter = 'B';
        else if (seed < 0.82) cupLetter = 'C';
        else if (seed < 0.96) cupLetter = 'D';
        else cupLetter = 'DD';
      }

      const cupBonus = { AA: 0.5, A: 1.0, B: 2.0, C: 3.0, D: 4.0, DD: 5.0, E: 5.5, F: 6.5, G: 7.5 }[cupLetter] || 2.5;
      bustIn = estimatedBand + cupBonus * 0.55 + (seed2 - 0.5) * 0.5;
    }

    if (!cupLetter) {
      cupLetter = 'C';
    }

    const naturalCupLetter = cupLetter;
    const isSimulatedCup = Boolean(overrideCup && CUP_VOLUME_MAP[overrideCup] && overrideCup !== naturalCupLetter);
    if (overrideCup && CUP_VOLUME_MAP[overrideCup]) {
      const origDelta = (CUP_SPECS[naturalCupLetter]?.deltaIn || 2.5);
      const nextDelta = (CUP_SPECS[overrideCup]?.deltaIn || 2.5);
      bustIn = clamp(bustIn + (nextDelta - origDelta) * 0.65, 29, 43);
      cupLetter = overrideCup;
    }

    const bustCm = bustIn * 2.54;
    const waistCm = waistIn * 2.54;
    const hipsCm = hipsIn * 2.54;

    const bandIn = explicitBandIn
      ? clamp(explicitBandIn, 28, 38)
      : clamp(Math.round((waistIn + 6.5) / 2) * 2, 30, 38);
    const underbustCm = Math.round((waistCm * 1.13 + bustCm * 0.14));
    const cupSpec = CUP_SPECS[cupLetter] || CUP_SPECS.C;
    // Scale estimated cc volume with band size (32 band baseline)
    const bandVolumeFactor = 1 + (bandIn - 32) * 0.06;
    const cupVolumeCc = Math.round(cupSpec.cc * bandVolumeFactor);
    const bustProjectionCm = Number((cupSpec.projCm * (0.95 + (bandIn - 32) * 0.02)).toFixed(1));

    const formattedImperialBwh = (rawMeas && !isEstimatedBwh && !isSimulatedCup)
      ? rawMeas
      : `${bandIn}${cupLetter}-${Math.round(waistIn)}-${Math.round(hipsIn)}`;
    const formattedMetricBwh = `${Math.round(bustCm)}-${Math.round(waistCm)}-${Math.round(hipsCm)} cm`;

    // 3. Anthropometric Indices
    const whr = Number((waistCm / hipsCm).toFixed(3)); // Ideal ~0.67 - 0.72
    const bwr = Number((bustCm / waistCm).toFixed(3)); // Bust-to-Waist ratio ~1.35 - 1.52
    const bhr = Number((bustCm / hipsCm).toFixed(3));  // Bust-to-Hip symmetry ~0.94 - 1.03
    const bmi = Number((weightKg / ((heightCm / 100) ** 2)).toFixed(1));
    const ponderalIndex = Number((heightCm / Math.cbrt(weightKg)).toFixed(2)); // ~43 - 46

    const cupScale = CUP_VOLUME_MAP[cupLetter] || 1.15;
    let isEnhancedCurve = Boolean(cupScale >= 1.42 && bmi < 20.2);
    if (curveMode === 'enhanced') isEnhancedCurve = true;
    else if (curveMode === 'natural') isEnhancedCurve = false;

    return {
      id: model.id,
      name: model.name || 'Performer',
      slug: model.slug || '',
      country: model.country || '',
      avatar_url: model.avatar_url || '',
      heightCm,
      weightKg,
      bustCm,
      waistCm,
      hipsCm,
      underbustCm,
      bandIn,
      bustIn: Number(bustIn.toFixed(1)),
      waistIn: Number(waistIn.toFixed(1)),
      hipsIn: Number(hipsIn.toFixed(1)),
      cupLetter,
      naturalCupLetter,
      isSimulatedCup,
      cupScale,
      cupVolumeCc,
      bustProjectionCm,
      cupTierLabel: cupSpec.tier,
      isEnhancedCurve,
      isEstimatedBwh,
      hasExplicitHeight,
      hasExplicitWeight,
      formattedImperialBwh,
      formattedMetricBwh,
      whr,
      bwr,
      bhr,
      bmi,
      ponderalIndex
    };
  }

  /**
   * Compute dynamic Studio Vault Averages & Cup Distribution across all archive performers
   */
  function computeVaultAverages(allModels = []) {
    const validList = Array.isArray(allModels) && allModels.length > 0
      ? allModels.map(m => parseModelBiometrics(m, { overrideCup: null }))
      : [];

    const defaultDistribution = { A: 14, B: 28, C: 32, D: 18, DD: 8 };

    if (validList.length === 0) {
      return {
        count: 1,
        heightCm: 169,
        weightKg: 52,
        bustCm: 87,
        waistCm: 60,
        hipsCm: 89,
        whr: 0.678,
        bwr: 1.44,
        bhr: 0.975,
        bmi: 18.4,
        ponderalIndex: 44.8,
        avgCupLetter: 'C',
        avgCupVolumeCc: 420,
        cupDistributionPct: defaultDistribution
      };
    }

    const n = validList.length;
    const avg = (fn) => validList.reduce((sum, item) => sum + fn(item), 0) / n;

    // Tally cup distribution buckets: A (AA/A), B, C, D, DD+ (DD/E/F/G)
    const buckets = { A: 0, B: 0, C: 0, D: 0, DD: 0 };
    validList.forEach(item => {
      const c = item.cupLetter;
      if (c === 'AA' || c === 'A') buckets.A++;
      else if (c === 'B') buckets.B++;
      else if (c === 'C') buckets.C++;
      else if (c === 'D') buckets.D++;
      else buckets.DD++;
    });

    const cupDistributionPct = {
      A: Math.max(4, Math.round((buckets.A / n) * 100)),
      B: Math.max(8, Math.round((buckets.B / n) * 100)),
      C: Math.max(10, Math.round((buckets.C / n) * 100)),
      D: Math.max(6, Math.round((buckets.D / n) * 100)),
      DD: Math.max(4, Math.round((buckets.DD / n) * 100))
    };

    const avgCc = Math.round(avg(m => m.cupVolumeCc));
    let avgCupLetter = 'C';
    if (avgCc < 270) avgCupLetter = 'A';
    else if (avgCc < 375) avgCupLetter = 'B';
    else if (avgCc < 495) avgCupLetter = 'C';
    else if (avgCc < 630) avgCupLetter = 'D';
    else avgCupLetter = 'DD';

    return {
      count: n,
      heightCm: Math.round(avg(m => m.heightCm)),
      weightKg: Math.round(avg(m => m.weightKg)),
      bustCm: Math.round(avg(m => m.bustCm)),
      waistCm: Math.round(avg(m => m.waistCm)),
      hipsCm: Math.round(avg(m => m.hipsCm)),
      whr: Number(avg(m => m.whr).toFixed(3)),
      bwr: Number(avg(m => m.bwr).toFixed(2)),
      bhr: Number(avg(m => m.bhr).toFixed(2)),
      bmi: Number(avg(m => m.bmi).toFixed(1)),
      ponderalIndex: Number(avg(m => m.ponderalIndex).toFixed(2)),
      avgCupLetter,
      avgCupVolumeCc: avgCc,
      cupDistributionPct
    };
  }

  /**
   * Generate Parametric Frontal Body Spline Path (closed SVG path + interior contour lines)
   * Centered at `cx`, standing on floor `floorY`, scaled by stature & B-W-H proportions.
   */
  function buildFrontalSilhouetteGeometry(bio, cx, floorY, pxPerCm) {
    const totalH = bio.heightCm * pxPerCm;
    const topY = floorY - totalH;

    // Key Vertical Anatomical Landmarks (fractions of total height from crown)
    const headTopY = topY;
    const chinY = topY + totalH * 0.125;
    const neckBaseY = topY + totalH * 0.162;
    const shoulderY = topY + totalH * 0.188;
    const armpitY = topY + totalH * 0.238;
    const bustY = topY + totalH * 0.278;
    const underbustY = topY + totalH * 0.312;
    const waistY = topY + totalH * 0.376;
    const iliacY = topY + totalH * 0.435;
    const hipY = topY + totalH * 0.485;
    const crotchY = topY + totalH * 0.522;
    const midThighY = topY + totalH * 0.625;
    const kneeY = topY + totalH * 0.742;
    const calfY = topY + totalH * 0.835;
    const ankleY = topY + totalH * 0.945;

    // Horizontal Half-Widths derived from Bust, Waist, Hips circumferences
    const baseScale = pxPerCm * 0.188;
    const headRx = totalH * 0.039;
    const neckHalfW = totalH * 0.025;
    const bustHalfW = clamp(bio.bustCm * baseScale * 0.96, totalH * 0.072, totalH * 0.122);
    const waistHalfW = clamp(bio.waistCm * baseScale * 0.91, totalH * 0.050, totalH * 0.092);
    const hipHalfW = clamp(bio.hipsCm * baseScale * 1.02, totalH * 0.078, totalH * 0.128);
    const shoulderHalfW = Math.max(bustHalfW * 1.12, hipHalfW * 1.04);
    const underbustHalfW = waistHalfW + (bustHalfW - waistHalfW) * 0.42;
    const iliacHalfW = waistHalfW + (hipHalfW - waistHalfW) * 0.76;

    // Outer leg stance & inner leg gap
    const thighOuterW = hipHalfW * 0.93;
    const kneeOuterW = hipHalfW * 0.58;
    const calfOuterW = hipHalfW * 0.62;
    const ankleOuterW = hipHalfW * 0.38;
    const footOuterW = hipHalfW * 0.44;
    const innerGapHalf = clamp(hipHalfW * 0.11, 2.2, 6.5);

    const p = (n) => Number(n.toFixed(1));

    // Outer + Inner Leg Closed Silhouette Contour
    const bodyPath = [
      `M ${p(cx)} ${p(headTopY)}`,
      `C ${p(cx + headRx * 1.15)} ${p(headTopY)}, ${p(cx + headRx * 1.15)} ${p(chinY - totalH * 0.04)}, ${p(cx + neckHalfW * 1.15)} ${p(chinY)}`,
      `C ${p(cx + neckHalfW)} ${p(neckBaseY - totalH * 0.01)}, ${p(cx + neckHalfW * 1.35)} ${p(neckBaseY)}, ${p(cx + shoulderHalfW)} ${p(shoulderY)}`,
      `C ${p(cx + shoulderHalfW * 1.04)} ${p(armpitY - totalH * 0.015)}, ${p(cx + bustHalfW * 1.06)} ${p(armpitY)}, ${p(cx + bustHalfW)} ${p(bustY)}`,
      `C ${p(cx + bustHalfW * 0.98)} ${p(underbustY)}, ${p(cx + underbustHalfW)} ${p(waistY - totalH * 0.032)}, ${p(cx + waistHalfW)} ${p(waistY)}`,
      `C ${p(cx + waistHalfW)} ${p(waistY + totalH * 0.028)}, ${p(cx + iliacHalfW)} ${p(iliacY)}, ${p(cx + hipHalfW)} ${p(hipY)}`,
      `C ${p(cx + hipHalfW * 1.01)} ${p(midThighY - totalH * 0.04)}, ${p(cx + thighOuterW)} ${p(midThighY)}, ${p(cx + kneeOuterW)} ${p(kneeY)}`,
      `C ${p(cx + kneeOuterW * 0.96)} ${p(kneeY + totalH * 0.03)}, ${p(cx + calfOuterW)} ${p(calfY)}, ${p(cx + ankleOuterW)} ${p(ankleY)}`,
      `C ${p(cx + ankleOuterW)} ${p(floorY - totalH * 0.02)}, ${p(cx + footOuterW)} ${p(floorY)}, ${p(cx + innerGapHalf * 1.8)} ${p(floorY)}`,
      `C ${p(cx + innerGapHalf * 1.4)} ${p(ankleY)}, ${p(cx + innerGapHalf * 1.9)} ${p(calfY)}, ${p(cx + innerGapHalf * 1.5)} ${p(kneeY)}`,
      `C ${p(cx + innerGapHalf * 1.2)} ${p(midThighY)}, ${p(cx + innerGapHalf * 0.9)} ${p(crotchY + totalH * 0.03)}, ${p(cx)} ${p(crotchY)}`,
      `C ${p(cx - innerGapHalf * 0.9)} ${p(crotchY + totalH * 0.03)}, ${p(cx - innerGapHalf * 1.2)} ${p(midThighY)}, ${p(cx - innerGapHalf * 1.5)} ${p(kneeY)}`,
      `C ${p(cx - innerGapHalf * 1.9)} ${p(calfY)}, ${p(cx - innerGapHalf * 1.4)} ${p(ankleY)}, ${p(cx - innerGapHalf * 1.8)} ${p(floorY)}`,
      `C ${p(cx - footOuterW)} ${p(floorY)}, ${p(cx - ankleOuterW)} ${p(floorY - totalH * 0.02)}, ${p(cx - ankleOuterW)} ${p(ankleY)}`,
      `C ${p(cx - calfOuterW)} ${p(calfY)}, ${p(cx - kneeOuterW * 0.96)} ${p(kneeY + totalH * 0.03)}, ${p(cx - kneeOuterW)} ${p(kneeY)}`,
      `C ${p(cx - thighOuterW)} ${p(midThighY)}, ${p(cx - hipHalfW * 1.01)} ${p(midThighY - totalH * 0.04)}, ${p(cx - hipHalfW)} ${p(hipY)}`,
      `C ${p(cx - iliacHalfW)} ${p(iliacY)}, ${p(cx - waistHalfW)} ${p(waistY + totalH * 0.028)}, ${p(cx - waistHalfW)} ${p(waistY)}`,
      `C ${p(cx - underbustHalfW)} ${p(waistY - totalH * 0.032)}, ${p(cx - bustHalfW * 0.98)} ${p(underbustY)}, ${p(cx - bustHalfW)} ${p(bustY)}`,
      `C ${p(cx - bustHalfW * 1.06)} ${p(armpitY)}, ${p(cx - shoulderHalfW * 1.04)} ${p(armpitY - totalH * 0.015)}, ${p(cx - shoulderHalfW)} ${p(shoulderY)}`,
      `C ${p(cx - neckHalfW * 1.35)} ${p(neckBaseY)}, ${p(cx - neckHalfW)} ${p(neckBaseY - totalH * 0.01)}, ${p(cx - neckHalfW * 1.15)} ${p(chinY)}`,
      `C ${p(cx - headRx * 1.15)} ${p(chinY - totalH * 0.04)}, ${p(cx - headRx * 1.15)} ${p(headTopY)}, ${p(cx)} ${p(headTopY)}`,
      'Z'
    ].join(' ');

    // Subtle anatomical interior curves (Clavicle, Bust Underwire Contour)
    const cupDepth = totalH * 0.018 * bio.cupScale;
    const bustContourPath = [
      `M ${p(cx - bustHalfW * 0.82)} ${p(bustY + totalH * 0.004)}`,
      `C ${p(cx - bustHalfW * 0.55)} ${p(bustY + cupDepth)}, ${p(cx - bustHalfW * 0.14)} ${p(bustY + cupDepth * 0.85)}, ${p(cx - bustHalfW * 0.04)} ${p(bustY - totalH * 0.004)}`,
      `M ${p(cx + bustHalfW * 0.04)} ${p(bustY - totalH * 0.004)}`,
      `C ${p(cx + bustHalfW * 0.14)} ${p(bustY + cupDepth * 0.85)}, ${p(cx + bustHalfW * 0.55)} ${p(bustY + cupDepth)}, ${p(cx + bustHalfW * 0.82)} ${p(bustY + totalH * 0.004)}`
    ].join(' ');

    const claviclePath = [
      `M ${p(cx - shoulderHalfW * 0.68)} ${p(shoulderY + totalH * 0.004)}`,
      `Q ${p(cx - shoulderHalfW * 0.32)} ${p(shoulderY + totalH * 0.014)}, ${p(cx - neckHalfW * 0.45)} ${p(shoulderY + totalH * 0.008)}`,
      `M ${p(cx + neckHalfW * 0.45)} ${p(shoulderY + totalH * 0.008)}`,
      `Q ${p(cx + shoulderHalfW * 0.32)} ${p(shoulderY + totalH * 0.014)}, ${p(cx + shoulderHalfW * 0.68)} ${p(shoulderY + totalH * 0.004)}`
    ].join(' ');

    return {
      bodyPath,
      bustContourPath,
      claviclePath,
      landmarks: {
        cx,
        topY,
        floorY,
        totalH,
        shoulderY,
        bustY,
        waistY,
        hipY,
        kneeY,
        shoulderHalfW,
        bustHalfW,
        waistHalfW,
        hipHalfW
      }
    };
  }

  /**
   * Generate Parametric Lateral (Side Profile) Body Spline Path
   * Shows anterior bust curvature (natural teardrop vs enhanced spherical contour) & lumbar-gluteal arch.
   */
  function buildLateralSilhouetteGeometry(bio, cx, floorY, pxPerCm) {
    const totalH = bio.heightCm * pxPerCm;
    const topY = floorY - totalH;

    const headTopY = topY;
    const chinY = topY + totalH * 0.125;
    const neckY = topY + totalH * 0.165;
    const chestTopY = topY + totalH * 0.215;
    const bustPeakY = topY + totalH * 0.278;
    const underbustY = topY + totalH * 0.314;
    const waistY = topY + totalH * 0.376;
    const abdomenY = topY + totalH * 0.440;
    const glutePeakY = topY + totalH * 0.492;
    const gluteFoldY = topY + totalH * 0.542;
    const thighY = topY + totalH * 0.640;
    const kneeY = topY + totalH * 0.745;
    const calfY = topY + totalH * 0.835;
    const ankleY = topY + totalH * 0.950;

    const baseScale = pxPerCm * 0.16;
    const bustProj = clamp((bio.bustCm - 72) * baseScale * 0.75 + totalH * 0.042 * bio.cupScale, totalH * 0.052, totalH * 0.122);
    const waistAnt = clamp(bio.waistCm * baseScale * 0.39, totalH * 0.028, totalH * 0.055);
    const waistPost = clamp(bio.waistCm * baseScale * 0.34, totalH * 0.024, totalH * 0.048);
    const gluteProj = clamp(bio.hipsCm * baseScale * 0.64, totalH * 0.055, totalH * 0.102);

    // Upper-pole fullness differs between natural teardrop and enhanced curvature
    const upperSlopeFactor = bio.isEnhancedCurve ? 0.94 : 0.60;
    const p = (n) => Number(n.toFixed(1));

    const lateralPath = [
      `M ${p(cx)} ${p(headTopY)}`,
      `C ${p(cx + totalH * 0.042)} ${p(headTopY + totalH * 0.01)}, ${p(cx + totalH * 0.046)} ${p(chinY - totalH * 0.03)}, ${p(cx + totalH * 0.025)} ${p(chinY)}`,
      `C ${p(cx + totalH * 0.012)} ${p(neckY - totalH * 0.015)}, ${p(cx + totalH * 0.018)} ${p(neckY)}, ${p(cx + waistAnt * 0.95)} ${p(chestTopY)}`,
      `C ${p(cx + bustProj * upperSlopeFactor)} ${p(chestTopY + totalH * 0.025)}, ${p(cx + bustProj * 1.04)} ${p(bustPeakY - totalH * 0.015)}, ${p(cx + bustProj)} ${p(bustPeakY)}`,
      `C ${p(cx + bustProj * 0.96)} ${p(underbustY - totalH * 0.004)}, ${p(cx + waistAnt * 1.06)} ${p(underbustY)}, ${p(cx + waistAnt)} ${p(waistY)}`,
      `C ${p(cx + waistAnt * 1.05)} ${p(abdomenY)}, ${p(cx + waistAnt * 1.02)} ${p(glutePeakY)}, ${p(cx + waistAnt * 0.92)} ${p(thighY)}`,
      `C ${p(cx + waistAnt * 0.75)} ${p(kneeY)}, ${p(cx + waistAnt * 0.55)} ${p(calfY)}, ${p(cx + waistAnt * 0.48)} ${p(ankleY)}`,
      `C ${p(cx + waistAnt * 0.85)} ${p(floorY - totalH * 0.01)}, ${p(cx + waistAnt * 0.95)} ${p(floorY)}, ${p(cx + waistAnt * 0.35)} ${p(floorY)}`,
      `L ${p(cx - waistPost * 0.72)} ${p(floorY)}`,
      `C ${p(cx - waistPost * 0.72)} ${p(ankleY)}, ${p(cx - waistPost * 1.18)} ${p(calfY)}, ${p(cx - waistPost * 0.78)} ${p(kneeY)}`,
      `C ${p(cx - waistPost * 1.12)} ${p(thighY)}, ${p(cx - gluteProj * 0.75)} ${p(gluteFoldY)}, ${p(cx - gluteProj * 0.86)} ${p(gluteFoldY - totalH * 0.008)}`,
      `C ${p(cx - gluteProj * 1.04)} ${p(glutePeakY + totalH * 0.015)}, ${p(cx - gluteProj)} ${p(glutePeakY - totalH * 0.02)}, ${p(cx - waistPost)} ${p(waistY)}`,
      `C ${p(cx - waistPost * 0.92)} ${p(underbustY)}, ${p(cx - waistPost * 1.38)} ${p(bustPeakY)}, ${p(cx - waistPost * 1.15)} ${p(chestTopY)}`,
      `C ${p(cx - totalH * 0.018)} ${p(neckY)}, ${p(cx - totalH * 0.036)} ${p(chinY - totalH * 0.02)}, ${p(cx - totalH * 0.034)} ${p(headTopY + totalH * 0.04)}`,
      `C ${p(cx - totalH * 0.028)} ${p(headTopY + totalH * 0.01)}, ${p(cx - totalH * 0.012)} ${p(headTopY)}, ${p(cx)} ${p(headTopY)}`,
      'Z'
    ].join(' ');

    return {
      lateralPath,
      landmarks: {
        cx,
        topY,
        floorY,
        bustPeakY,
        waistY,
        glutePeakY,
        bustProj,
        gluteProj
      }
    };
  }



  /**
   * 1. Render Single Performer Parametric Silhouette SVG (Frontal + Lateral Profile + Laser Calipers)
   */
  function renderParametricSilhouetteSvg(bio, options = {}) {
    const settings = getSilhouetteSettings();
    const unit = options.unit || settings.unit || 'metric';
    const showCalipers = options.showCalipers !== undefined ? options.showCalipers : settings.showCalipers;
    const theme = options.colorTheme || settings.colorTheme || SILHOUETTE_COLOR_THEMES.cyan;

    const w = 360;
    const h = 420;
    const floorY = 392;
    const scaleTopCm = 190;
    const pxPerCm = (floorY - 32) / scaleTopCm;

    const frontalCx = 128;
    const lateralCx = 278;

    const frontal = buildFrontalSilhouetteGeometry(bio, frontalCx, floorY, pxPerCm);
    const lateral = buildLateralSilhouetteGeometry(bio, lateralCx, floorY, pxPerCm);
    const lm = frontal.landmarks;

    const heightLabel = formatHeight(bio.heightCm, unit);
    const bustLabel = formatCircumference(bio.bustCm, unit);
    const waistLabel = formatCircumference(bio.waistCm, unit);
    const hipsLabel = formatCircumference(bio.hipsCm, unit);

    // Ruler ticks from 150cm to 180cm + floor
    const rulerTicks = [0, 50, 100, 150, 160, 170, 180].map(cm => {
      const y = Number((floorY - cm * pxPerCm).toFixed(1));
      const lbl = unit === 'imperial' && cm > 0 ? formatHeight(cm, 'imperial') : `${cm}`;
      return `
        <line x1="18" y1="${y}" x2="${cm >= 150 ? 344 : 26}" y2="${y}" stroke="${cm >= 150 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255,255,255,0.14)'}" stroke-dasharray="${cm >= 150 ? '2,4' : 'none'}" stroke-width="1"/>
        <text x="14" y="${y + 3}" text-anchor="end" fill="rgba(148, 163, 184, 0.65)" font-size="8.5" font-family="var(--font-mono)">${lbl}</text>
      `;
    }).join('');

    const calipersHtml = showCalipers ? `
      <!-- Stature Crown Laser Line -->
      <line x1="22" y1="${lm.topY.toFixed(1)}" x2="${lateralCx + 24}" y2="${lm.topY.toFixed(1)}" stroke="rgba(52, 211, 153, 0.65)" stroke-width="1" stroke-dasharray="3,2"/>
      <rect x="24" y="${(lm.topY - 15).toFixed(1)}" width="68" height="14" rx="3" fill="rgba(6, 18, 28, 0.92)" stroke="rgba(52, 211, 153, 0.55)" stroke-width="0.8"/>
      <text x="58" y="${(lm.topY - 5).toFixed(1)}" text-anchor="middle" fill="#34d399" font-size="8.5" font-weight="700" font-family="var(--font-mono)">↕ ${heightLabel}</text>

      <!-- Bust Caliper Line -->
      <line x1="${(frontalCx - lm.bustHalfW - 8).toFixed(1)}" y1="${lm.bustY.toFixed(1)}" x2="${(frontalCx + lm.bustHalfW + 8).toFixed(1)}" y2="${lm.bustY.toFixed(1)}" stroke="${theme.primary}" stroke-width="1.2"/>
      <circle cx="${(frontalCx - lm.bustHalfW).toFixed(1)}" cy="${lm.bustY.toFixed(1)}" r="2.4" fill="${theme.primary}"/>
      <circle cx="${(frontalCx + lm.bustHalfW).toFixed(1)}" cy="${lm.bustY.toFixed(1)}" r="2.4" fill="${theme.primary}"/>
      <text x="${(frontalCx + lm.bustHalfW + 12).toFixed(1)}" y="${(lm.bustY + 3).toFixed(1)}" fill="${theme.primary}" font-size="9" font-weight="700" font-family="var(--font-mono)">B: ${bustLabel} (${bio.cupLetter})</text>

      <!-- Natural Waist & WHR Caliper Line -->
      <line x1="${(frontalCx - lm.waistHalfW - 10).toFixed(1)}" y1="${lm.waistY.toFixed(1)}" x2="${(frontalCx + lm.waistHalfW + 10).toFixed(1)}" y2="${lm.waistY.toFixed(1)}" stroke="#fbbf24" stroke-width="1.35"/>
      <circle cx="${(frontalCx - lm.waistHalfW).toFixed(1)}" cy="${lm.waistY.toFixed(1)}" r="2.6" fill="#fbbf24"/>
      <circle cx="${(frontalCx + lm.waistHalfW).toFixed(1)}" cy="${lm.waistY.toFixed(1)}" r="2.6" fill="#fbbf24"/>
      <text x="${(frontalCx + lm.waistHalfW + 13).toFixed(1)}" y="${(lm.waistY + 3).toFixed(1)}" fill="#fbbf24" font-size="9" font-weight="700" font-family="var(--font-mono)">W: ${waistLabel} (WHR ${bio.whr.toFixed(2)})</text>

      <!-- Hip Flare Caliper Line -->
      <line x1="${(frontalCx - lm.hipHalfW - 8).toFixed(1)}" y1="${lm.hipY.toFixed(1)}" x2="${(frontalCx + lm.hipHalfW + 8).toFixed(1)}" y2="${lm.hipY.toFixed(1)}" stroke="#f472b6" stroke-width="1.2"/>
      <circle cx="${(frontalCx - lm.hipHalfW).toFixed(1)}" cy="${lm.hipY.toFixed(1)}" r="2.4" fill="#f472b6"/>
      <circle cx="${(frontalCx + lm.hipHalfW).toFixed(1)}" cy="${lm.hipY.toFixed(1)}" r="2.4" fill="#f472b6"/>
      <text x="${(frontalCx + lm.hipHalfW + 12).toFixed(1)}" y="${(lm.hipY + 3).toFixed(1)}" fill="#f472b6" font-size="9" font-weight="700" font-family="var(--font-mono)">H: ${hipsLabel}</text>
    ` : '';

    return `
      <svg viewBox="0 0 ${w} ${h}" class="silhouette-svg-canvas" role="img" aria-label="Parametric body silhouette for ${escapeAttr(bio.name)}">
        <defs>
          <linearGradient id="silBodyFill_${escapeAttr(bio.slug || 'm')}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${theme.fillTop}" stop-opacity="0.26"/>
            <stop offset="48%" stop-color="${theme.fillMid}" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="${theme.fillBot}" stop-opacity="0.08"/>
          </linearGradient>
          <linearGradient id="silLateralFill_${escapeAttr(bio.slug || 'm')}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${theme.secondary}" stop-opacity="0.18"/>
            <stop offset="100%" stop-color="${theme.lateral}" stop-opacity="0.10"/>
          </linearGradient>
          <filter id="silCyanGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.2" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        <!-- Obsidian Blueprint Grid & Vertical Axes -->
        <rect x="18" y="14" width="328" height="378" rx="8" fill="rgba(6, 10, 19, 0.65)" stroke="rgba(255, 255, 255, 0.1)" stroke-width="1"/>
        <line x1="${frontalCx}" y1="18" x2="${frontalCx}" y2="${floorY}" stroke="rgba(255, 255, 255, 0.1)" stroke-dasharray="3,3" stroke-width="1"/>
        <line x1="${lateralCx}" y1="18" x2="${lateralCx}" y2="${floorY}" stroke="rgba(192, 132, 252, 0.14)" stroke-dasharray="3,3" stroke-width="1"/>
        <line x1="18" y1="${floorY}" x2="346" y2="${floorY}" stroke="${theme.primary}" stroke-opacity="0.45" stroke-width="1.5"/>

        ${rulerTicks}

        <!-- Column Headers inside SVG -->
        <text x="${frontalCx}" y="28" text-anchor="middle" fill="${theme.primary}" font-size="9" font-weight="700" letter-spacing="1.2" font-family="var(--font-mono)">FRONTAL CONTOUR</text>
        <text x="${lateralCx}" y="28" text-anchor="middle" fill="${theme.lateral}" font-size="9" font-weight="700" letter-spacing="1.2" font-family="var(--font-mono)">LATERAL (${bio.cupLetter}-CUP)</text>

        <!-- Frontal Parametric Spline -->
        <g class="silhouette-frontal-group">
          <path d="${frontal.bodyPath}" fill="url(#silBodyFill_${escapeAttr(bio.slug || 'm')})" stroke="${theme.primary}" stroke-width="1.75" filter="url(#silCyanGlow)"/>
          <path d="${frontal.claviclePath}" fill="none" stroke="${theme.primary}" stroke-opacity="0.45" stroke-width="1" stroke-linecap="round"/>
          <path d="${frontal.bustContourPath}" fill="none" stroke="${theme.primary}" stroke-opacity="0.65" stroke-width="1.2" stroke-linecap="round"/>
        </g>

        <!-- Lateral Profile Parametric Spline -->
        <g class="silhouette-lateral-group">
          <path d="${lateral.lateralPath}" fill="url(#silLateralFill_${escapeAttr(bio.slug || 'm')})" stroke="${theme.lateral}" stroke-width="1.5"/>
          <circle cx="${(lateralCx + lateral.landmarks.bustProj).toFixed(1)}" cy="${lateral.landmarks.bustPeakY.toFixed(1)}" r="2.6" fill="${theme.apex}"/>
          <circle cx="${(lateralCx - lateral.landmarks.gluteProj).toFixed(1)}" cy="${lateral.landmarks.glutePeakY.toFixed(1)}" r="2.4" fill="${theme.lateral}"/>
        </g>

        ${calipersHtml}

        <!-- Baseline Caption -->
        <text x="${frontalCx}" y="${floorY + 16}" text-anchor="middle" fill="rgba(226, 232, 240, 0.85)" font-size="9.5" font-weight="600" font-family="var(--font-mono)">${unit === 'imperial' ? escapeAttr(bio.formattedImperialBwh) : escapeAttr(bio.formattedMetricBwh)}</text>
        <text x="${lateralCx}" y="${floorY + 16}" text-anchor="middle" fill="${theme.lateral}" font-size="9" font-family="var(--font-mono)">${bio.isEnhancedCurve ? 'Enhanced Full Pole' : 'Natural Teardrop'}</text>
      </svg>
    `;
  }

  /**
   * 2. Render Bust Size & Cup Projection Visualizer SVG
   * Left half: Multi-Cup Lateral Projection Overlay (A, B, C, D, DD, F) with active cup highlighted + apex caliper.
   * Right half: Anatomical Cup Volume & Studio Vault Distribution Bars.
   */
  function renderBustSizeVisualizerSvg(bio, vaultAvg = {}, options = {}) {
    const settings = getSilhouetteSettings();
    const unit = options.unit || settings.unit || 'metric';
    const theme = options.colorTheme || settings.colorTheme || SILHOUETTE_COLOR_THEMES.cyan;

    const w = 360;
    const h = 320;

    // Left Zone: Lateral Torso & Multi-Cup Projection Curves (x: 16..182)
    const wallX = 52;
    const clavicleY = 58;
    const chestStartY = 86;
    const apexY = 152;
    const underbustY = 204;
    const waistY = 258;

    const refCups = ['A', 'B', 'C', 'D', 'DD', 'F'];
    const activeCupKey = (bio.cupLetter === 'E') ? 'DD' : (bio.cupLetter === 'AA' ? 'A' : (bio.cupLetter === 'G' ? 'F' : bio.cupLetter));
    const vaultCupKey = vaultAvg.avgCupLetter || 'C';

    const p = (n) => Number(n.toFixed(1));

    // Build lateral cup curve for any cup letter
    const buildCupCurvePath = (cupKey, isEnhanced) => {
      const scale = CUP_VOLUME_MAP[cupKey] || 1.15;
      // Projection in SVG pixels from ribcage wallX (ranges from ~28px for A to ~84px for F)
      const projPx = 18 + (scale - 0.72) * 56;
      const upperPoleFactor = isEnhanced ? 0.96 : 0.62;
      const upperControlY = isEnhanced ? chestStartY + 12 : chestStartY + 26;
      const lowerSagOffset = isEnhanced ? 2 : Math.max(0, (scale - 1.1) * 9);

      const path = [
        `M ${p(wallX)} ${p(clavicleY)}`,
        `L ${p(wallX + 4)} ${p(chestStartY)}`,
        `C ${p(wallX + projPx * upperPoleFactor)} ${p(upperControlY)}, ${p(wallX + projPx * 1.05)} ${p(apexY - 18)}, ${p(wallX + projPx)} ${p(apexY + lowerSagOffset * 0.4)}`,
        `C ${p(wallX + projPx * 0.96)} ${p(underbustY - 4 + lowerSagOffset)}, ${p(wallX + 14)} ${p(underbustY + 2)}, ${p(wallX + 6)} ${p(underbustY)}`,
        `L ${p(wallX - 2)} ${p(waistY)}`
      ].join(' ');

      return {
        path,
        closedPath: `${path} L ${p(wallX - 18)} ${p(waistY)} L ${p(wallX - 18)} ${p(clavicleY)} Z`,
        apexX: wallX + projPx,
        apexY: apexY + lowerSagOffset * 0.4
      };
    };

    let activeCupGeom = null;

    const cupCurvesSvg = refCups.map(cKey => {
      const isCurrent = cKey === activeCupKey;
      const isVaultAvg = cKey === vaultCupKey && !isCurrent;
      const geom = buildCupCurvePath(cKey, isCurrent ? bio.isEnhancedCurve : false);
      if (isCurrent) activeCupGeom = geom;

      const strokeColor = isCurrent
        ? theme.primary
        : (isVaultAvg ? '#fbbf24' : 'rgba(148, 163, 184, 0.25)');
      const strokeWidth = isCurrent ? '2.2' : (isVaultAvg ? '1.3' : '1');
      const dash = isCurrent ? 'none' : (isVaultAvg ? '3,3' : '2,3');

      return `
        ${isCurrent ? `<path d="${geom.closedPath}" fill="url(#bustCupGlowFill_${escapeAttr(bio.slug || 'm')})"/>` : ''}
        <path d="${geom.path}" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-dasharray="${dash}" stroke-linecap="round"/>
        <text x="${p(geom.apexX + (isCurrent ? 7 : 4))}" y="${p(geom.apexY + 3)}" fill="${isCurrent ? theme.primary : (isVaultAvg ? '#fbbf24' : 'rgba(148, 163, 184, 0.55)')}" font-size="${isCurrent ? '9.5' : '7.5'}" font-weight="${isCurrent ? '800' : '600'}" font-family="var(--font-mono)">${cKey}</text>
      `;
    }).join('');

    if (!activeCupGeom) {
      activeCupGeom = buildCupCurvePath('C', bio.isEnhancedCurve);
    }

    const projLabel = unit === 'imperial'
      ? `+${(bio.bustProjectionCm / 2.54).toFixed(1)}" Apex`
      : `+${bio.bustProjectionCm} cm Apex`;

    // Right Zone: Cup Volume Scale & Vault Distribution Bars (x: 194..346)
    const distPct = vaultAvg.cupDistributionPct || { A: 14, B: 28, C: 32, D: 18, DD: 8 };
    const volumeRows = [
      { key: 'A',  lbl: 'A-Cup',  cc: 220, pct: distPct.A || 14 },
      { key: 'B',  lbl: 'B-Cup',  cc: 320, pct: distPct.B || 28 },
      { key: 'C',  lbl: 'C-Cup',  cc: 430, pct: distPct.C || 32 },
      { key: 'D',  lbl: 'D-Cup',  cc: 560, pct: distPct.D || 18 },
      { key: 'DD', lbl: 'DD/E+',  cc: 720, pct: distPct.DD || 8 }
    ];

    const activeRowKey = (activeCupKey === 'F' || activeCupKey === 'G') ? 'DD' : activeCupKey;

    const barsSvg = volumeRows.map((row, idx) => {
      const y = 70 + idx * 38;
      const isRowActive = row.key === activeRowKey;
      const maxBarW = 104;
      const barW = Math.round(clamp((row.cc / 780) * maxBarW, 18, maxBarW));
      const fill = isRowActive ? theme.primary : 'rgba(148, 163, 184, 0.25)';

      return `
        <g transform="translate(196, ${y})">
          <text x="0" y="10" fill="${isRowActive ? '#ffffff' : 'rgba(148, 163, 184, 0.85)'}" font-size="8.5" font-weight="${isRowActive ? '800' : '600'}" font-family="var(--font-mono)">${row.lbl}</text>
          <text x="142" y="10" text-anchor="end" fill="${isRowActive ? theme.primary : 'rgba(148, 163, 184, 0.7)'}" font-size="8" font-weight="700" font-family="var(--font-mono)">~${isRowActive ? bio.cupVolumeCc : row.cc}cc • ${row.pct}%</text>
          <rect x="0" y="15" width="142" height="8" rx="4" fill="rgba(15, 23, 42, 0.85)" stroke="rgba(255,255,255,0.07)" stroke-width="0.8"/>
          <rect x="0" y="15" width="${barW}" height="8" rx="4" fill="${fill}"/>
          ${isRowActive ? `<circle cx="${barW}" cy="19" r="4" fill="${theme.primary}" stroke="#060a13" stroke-width="1.2"/>` : ''}
        </g>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${w} ${h}" class="bust-visualizer-svg" role="img" aria-label="Bust Size and Cup Projection Visualizer for ${escapeAttr(bio.name)}">
        <defs>
          <linearGradient id="bustCupGlowFill_${escapeAttr(bio.slug || 'm')}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${theme.primary}" stop-opacity="0.04"/>
            <stop offset="100%" stop-color="${theme.primary}" stop-opacity="0.32"/>
          </linearGradient>
        </defs>

        <!-- Background Frame -->
        <rect x="12" y="10" width="336" height="300" rx="8" fill="rgba(6, 10, 19, 0.65)" stroke="rgba(255, 255, 255, 0.1)" stroke-width="1"/>
        <line x1="184" y1="18" x2="184" y2="302" stroke="rgba(255, 255, 255, 0.08)" stroke-dasharray="3,3" stroke-width="1"/>

        <!-- Section Headers -->
        <text x="98" y="27" text-anchor="middle" fill="${theme.primary}" font-size="8.5" font-weight="700" letter-spacing="1" font-family="var(--font-mono)">CUP PROJECTION (A → F)</text>
        <text x="266" y="27" text-anchor="middle" fill="#fbbf24" font-size="8.5" font-weight="700" letter-spacing="1" font-family="var(--font-mono)">VOLUME &amp; VAULT SHARE</text>

        <!-- Ribcage Wall Axis & Landmarks -->
        <line x1="${wallX}" y1="${clavicleY - 8}" x2="${wallX}" y2="${waistY + 10}" stroke="rgba(255, 255, 255, 0.22)" stroke-dasharray="2,2" stroke-width="1"/>
        <text x="${wallX - 6}" y="${chestStartY + 3}" text-anchor="end" fill="rgba(148, 163, 184, 0.6)" font-size="7.5" font-family="var(--font-mono)">Upper</text>
        <text x="${wallX - 6}" y="${apexY + 3}" text-anchor="end" fill="rgba(148, 163, 184, 0.75)" font-size="7.5" font-family="var(--font-mono)">Apex</text>
        <text x="${wallX - 6}" y="${underbustY + 3}" text-anchor="end" fill="rgba(148, 163, 184, 0.6)" font-size="7.5" font-family="var(--font-mono)">Band</text>

        <!-- Multi-Cup Lateral Curves -->
        ${cupCurvesSvg}

        <!-- Active Apex Laser Caliper -->
        <line x1="${wallX}" y1="${p(activeCupGeom.apexY)}" x2="${p(activeCupGeom.apexX)}" y2="${p(activeCupGeom.apexY)}" stroke="${theme.primary}" stroke-width="1.3" stroke-dasharray="2,2"/>
        <circle cx="${wallX}" cy="${p(activeCupGeom.apexY)}" r="2.5" fill="#fff"/>
        <circle cx="${p(activeCupGeom.apexX)}" cy="${p(activeCupGeom.apexY)}" r="3.5" fill="${theme.primary}" stroke="#060a13" stroke-width="1.2"/>

        <!-- Active Projection Badge -->
        <rect x="24" y="272" width="148" height="24" rx="5" fill="rgba(15, 23, 42, 0.9)" stroke="${theme.primary}" stroke-opacity="0.45" stroke-width="0.9"/>
        <text x="98" y="287" text-anchor="middle" fill="${theme.primary}" font-size="8.5" font-weight="700" font-family="var(--font-mono)">
          ${bio.bandIn}${bio.cupLetter} • ${escapeAttr(projLabel)}
        </text>

        <!-- Right Side: Cup Volume & Distribution Bars -->
        <text x="196" y="48" fill="rgba(226, 232, 240, 0.9)" font-size="8.5" font-weight="700" font-family="var(--font-mono)">
          Est. ${bio.cupVolumeCc} cc / side (${escapeAttr(bio.cupTierLabel)})
        </text>
        ${barsSvg}

        <!-- Legend Footer on Right -->
        <rect x="196" y="272" width="142" height="24" rx="5" fill="rgba(15, 23, 42, 0.9)" stroke="rgba(251, 191, 36, 0.35)" stroke-width="0.9"/>
        <text x="267" y="287" text-anchor="middle" fill="#fbbf24" font-size="8" font-weight="700" font-family="var(--font-mono)">
          Vault Avg: ${vaultCupKey}-Cup (~${vaultAvg.avgCupVolumeCc || 420}cc)
        </text>
      </svg>
    `;
  }

  // ============================================================================
  // ANATOMICAL ZONE VISUALIZERS: BODY MOD MAP, THIGH CONTOUR & INTIMATE SCHEMATIC
  // ============================================================================

  const THIGH_TIERS = {
    gap:      { key: 'gap',      label: 'Athletic Gap',     innerGapPx: 14, outerScale: 0.88, desc: 'Defined inner thigh space & lean taper' },
    slim:     { key: 'slim',     label: 'Slim Contour',     innerGapPx: 8,  outerScale: 0.94, desc: 'Sleek upper taper with subtle clearance' },
    balanced: { key: 'balanced', label: 'Balanced Classic', innerGapPx: 3,  outerScale: 1.02, desc: 'Natural sculpted hip-to-thigh curve' },
    lush:     { key: 'lush',     label: 'Lush / Curvy',     innerGapPx: 0,  outerScale: 1.12, desc: 'Full athletic/voluptuous upper-thigh sweep' }
  };

  const BODY_MOD_ZONES = [
    { id: 'face',       label: 'Face / Tongue',  side: 'front', x: 96,  y: 44,  keywords: ['tongue', 'lip', 'nose', 'septum', 'eyebrow', 'monroe', 'medusa', 'cheek'] },
    { id: 'collarbone', label: 'Collarbone',     side: 'front', x: 76,  y: 88,  keywords: ['collarbone', 'clavicle', 'neck', 'throat', 'chest'] },
    { id: 'nipple',     label: 'Bust / Nipple',  side: 'front', x: 80,  y: 122, keywords: ['nipple', 'breast', 'boob', 'underboob', 'sternum'] },
    { id: 'ribcage',    label: 'Ribcage / Side', side: 'front', x: 118, y: 144, keywords: ['rib', 'ribcage', 'side', 'torso', 'stomach'] },
    { id: 'navel',      label: 'Navel',          side: 'front', x: 96,  y: 168, keywords: ['navel', 'belly', 'bellybutton', 'umbilicus'] },
    { id: 'wrist',      label: 'Wrist / Arm',    side: 'front', x: 52,  y: 178, keywords: ['wrist', 'forearm', 'sleeve', 'bicep', 'arm', 'hand', 'finger'] },
    { id: 'hip',        label: 'Hip / Pelvis',   side: 'front', x: 116, y: 194, keywords: ['hip', 'pelvis', 'pubic', 'vch', 'christina', 'bikini', 'groin'] },
    { id: 'thigh',      label: 'Thigh',          side: 'front', x: 76,  y: 244, keywords: ['thigh', 'quad', 'leg', 'garter'] },
    { id: 'ankle',      label: 'Ankle / Foot',   side: 'front', x: 78,  y: 344, keywords: ['ankle', 'foot', 'toe', 'calf'] },
    { id: 'nape',       label: 'Nape / Shoulder',side: 'back',  x: 264, y: 74,  keywords: ['nape', 'upper back', 'shoulder', 'scapula', 'trapezius'] },
    { id: 'lowerback',  label: 'Lower Back',     side: 'back',  x: 264, y: 174, keywords: ['lower back', 'spine', 'lumbar', 'tramp'] },
    { id: 'glute',      label: 'Glute',          side: 'back',  x: 246, y: 208, keywords: ['glute', 'butt', 'buttock', 'cheek'] }
  ];

  function ensureAnatomicalExtraStyles() {
    if (document.getElementById('silhouetteAnatomicalExtraStyles')) return;
    const st = document.createElement('style');
    st.id = 'silhouetteAnatomicalExtraStyles';
    st.textContent = `
      .silhouette-anatomical-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 16px;
        margin-top: 16px;
      }
      @media (max-width: 1180px) {
        .silhouette-anatomical-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @media (max-width: 780px) {
        .silhouette-anatomical-grid {
          grid-template-columns: 1fr;
        }
      }
      .sil-zone-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin-bottom: 10px;
      }
      .sil-zone-chip {
        font-size: 10.5px;
        padding: 3px 7px;
        border-radius: 999px;
        border: 1px solid rgba(148, 163, 184, 0.25);
        background: rgba(15, 23, 42, 0.65);
        color: rgba(203, 213, 225, 0.85);
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .sil-zone-chip:hover {
        border-color: rgba(0, 229, 255, 0.5);
        color: #fff;
      }
      .sil-zone-chip.active-tattoo {
        border-color: rgba(0, 229, 255, 0.7);
        background: rgba(0, 229, 255, 0.16);
        color: #67e8f9;
        font-weight: 600;
      }
      .sil-zone-chip.active-piercing {
        border-color: rgba(244, 114, 182, 0.75);
        background: rgba(244, 114, 182, 0.18);
        color: #f9a8d4;
        font-weight: 600;
      }
      .sil-photo-stage {
        position: relative;
        width: 100%;
        min-height: 280px;
        border-radius: 10px;
        overflow: hidden;
        background: #05070d;
        border: 1px solid rgba(255,255,255,0.08);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .sil-photo-stage img, .sil-photo-stage canvas {
        width: 100%;
        height: 310px;
        object-fit: cover;
        display: block;
      }
      .sil-photo-overlay-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }
      .sil-photo-pin-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        margin-top: 6px;
        font-size: 10.5px;
        color: rgba(148,163,184,0.85);
      }
      .sil-photo-pin-btn {
        font-size: 10.5px;
        padding: 2px 7px;
        border-radius: 6px;
        border: 1px solid rgba(0,229,255,0.35);
        background: rgba(0,229,255,0.1);
        color: #67e8f9;
        cursor: pointer;
      }
    `;
    document.head.appendChild(st);
  }

  // Real-Photo Zone Cache & Sobel Edge-Trace Engine
  window._silhouetteZonesBySlug = window._silhouetteZonesBySlug || {};
  window._silhouetteIntimateSlotBySlug = window._silhouetteIntimateSlotBySlug || {};

  function getCachedZonesForModel(model) {
    const slug = model?.slug || 'default';
    if (!window._silhouetteZonesBySlug[slug]) {
      window._silhouetteZonesBySlug[slug] = {
        _loading: true,
        fullBodyFront: (model?.avatar_url || model?.banner_url) ? { imageUrl: model.avatar_url || model.banner_url, source: 'avatar' } : null
      };
      fetch(`/api/silhouette/zones/${encodeURIComponent(slug)}`)
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data && data.zones) {
            window._silhouetteZonesBySlug[slug] = data.zones;
            if (getSilhouetteSettings().displayStyle !== 'blueprint') {
              refreshActiveSilhouetteSections();
            }
          }
        })
        .catch(() => {});
    }
    return window._silhouetteZonesBySlug[slug] || {};
  }

  window.runSobelEdgeTraceOnCanvas = function (imgEl, canvasId, primaryColor = '#00e5ff') {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !imgEl || !imgEl.naturalWidth) return;
    const w = 340;
    const h = 310;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, w, h);
    try {
      ctx.drawImage(imgEl, 0, 0, w, h);
      const src = ctx.getImageData(0, 0, w, h);
      const out = ctx.createImageData(w, h);
      const d = src.data;
      const o = out.data;

      // Parse hex color
      const hex = primaryColor.replace('#', '');
      const rCol = parseInt(hex.substring(0, 2), 16) || 0;
      const gCol = parseInt(hex.substring(2, 4), 16) || 229;
      const bCol = parseInt(hex.substring(4, 6), 16) || 255;

      const gray = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const p = i * 4;
        gray[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
      }

      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          const gx =
            -gray[idx - w - 1] + gray[idx - w + 1] +
            -2 * gray[idx - 1] + 2 * gray[idx + 1] +
            -gray[idx + w - 1] + gray[idx + w + 1];
          const gy =
            -gray[idx - w - 1] - 2 * gray[idx - w] - gray[idx - w + 1] +
             gray[idx + w - 1] + 2 * gray[idx + w] + gray[idx + w + 1];
          const mag = Math.min(255, Math.sqrt(gx * gx + gy * gy));
          const p = idx * 4;
          const edge = mag > 38 ? Math.min(255, (mag - 38) * 1.8) : 0;
          o[p]     = Math.round(7 + (rCol * edge) / 255);
          o[p + 1] = Math.round(10 + (gCol * edge) / 255);
          o[p + 2] = Math.round(18 + (bCol * edge) / 255);
          o[p + 3] = 255;
        }
      }
      ctx.putImageData(out, 0, 0);
      imgEl.style.display = 'none';
      canvas.style.display = 'block';
    } catch (_) {
      // Cross-origin fallback: CSS high-contrast neon blueprint filter
      imgEl.style.filter = 'grayscale(100%) contrast(220%) brightness(0.75) drop-shadow(0 0 6px ' + primaryColor + ')';
    }
  };

  function renderZonePhotoStageHtml(model, zoneKey, zoneLabel, overlaySvgInner, fallbackVectorSvg, options = {}) {
    const settings = getSilhouetteSettings();
    const style = settings.displayStyle || 'blueprint';
    if (style === 'blueprint') return fallbackVectorSvg;

    const zones = getCachedZonesForModel(model);
    const entry = zones[zoneKey] || null;
    const imgUrl = entry?.imageUrl || '';
    const slug = model?.slug || 'default';
    const theme = options.colorTheme || settings.colorTheme || SILHOUETTE_COLOR_THEMES.cyan;

    if (!imgUrl) {
      return `
        ${fallbackVectorSvg}
        <div class="sil-photo-pin-bar">
          <span>No ${escapeAttr(zoneLabel)} photo pinned yet (showing vector)</span>
          <button type="button" class="sil-photo-pin-btn" onclick="openSilhouetteSetupWizard('${escapeAttr(slug)}', 2, '${escapeAttr(zoneKey)}')">+ Pin Photo</button>
        </div>
      `;
    }

    const uid = `silPhoto_${escapeAttr(slug)}_${escapeAttr(zoneKey)}`;
    const isEdge = style === 'edge';

    return `
      <div class="sil-photo-stage">
        <img id="${uid}_img" src="${escapeAttr(imgUrl)}" alt="${escapeAttr(zoneLabel)}" crossorigin="anonymous"
          onload="${isEdge ? `window.runSobelEdgeTraceOnCanvas(this, '${uid}_canvas', '${escapeAttr(theme.primary)}')` : ''}"
          style="${isEdge ? '' : 'filter:contrast(1.06) brightness(0.88);'}"/>
        <canvas id="${uid}_canvas" style="display:none;"></canvas>
        <svg viewBox="0 0 340 310" class="sil-photo-overlay-svg">
          ${overlaySvgInner || ''}
        </svg>
      </div>
      <div class="sil-photo-pin-bar">
        <span>📷 ${escapeAttr(zoneLabel)} (${escapeAttr(entry?.source || 'photo')})</span>
        <button type="button" class="sil-photo-pin-btn" onclick="openSilhouetteSetupWizard('${escapeAttr(slug)}', 2, '${escapeAttr(zoneKey)}')">Change Photo</button>
      </div>
    `;
  }

  function resolveThighMetrics(bio, model) {
    const slug = model?.slug || bio.slug || 'default';
    const override = window._silhouetteSimulatedThighBySlug?.[slug] || null;
    const estCircumCm = Math.round(clamp(bio.hipsCm * 0.56 + (bio.weightKg - 53) * 0.14, 43, 68));

    let autoKey = 'balanced';
    if (estCircumCm <= 49) autoKey = 'gap';
    else if (estCircumCm <= 53) autoKey = 'slim';
    else if (estCircumCm >= 58) autoKey = 'lush';

    const activeKey = override && THIGH_TIERS[override] ? override : autoKey;
    const tier = THIGH_TIERS[activeKey];
    const hipToThighRatio = Number((bio.hipsCm / Math.max(1, estCircumCm)).toFixed(2));

    return {
      activeKey,
      autoKey,
      isSimulated: Boolean(override && override !== autoKey),
      tier,
      estCircumCm,
      hipToThighRatio
    };
  }

  /**
   * 5. Render Zoomed Thigh Contour & Inner-Gap Visualizer SVG
   */
  function renderThighContourVisualizerSvg(bio, model, options = {}) {
    const settings = getSilhouetteSettings();
    const theme = options.colorTheme || settings.colorTheme || SILHOUETTE_COLOR_THEMES.cyan;
    const tm = resolveThighMetrics(bio, model);
    const w = 340;
    const h = 290;
    const cx = 170;

    // Outer hip-to-thigh curve scaled by active tier
    const hipW = clamp(46 + (bio.hipsCm - 85) * 1.1, 40, 74) * tm.tier.outerScale;
    const thighW = clamp(hipW * 0.88, 36, 68);
    const kneeW = clamp(thighW * 0.58, 22, 38);
    const gap = tm.tier.innerGapPx;

    const leftPath = `
      M ${(cx - hipW * 0.72).toFixed(1)} 36
      C ${(cx - hipW * 1.05).toFixed(1)} 78, ${(cx - thighW * 1.08).toFixed(1)} 148, ${(cx - kneeW * 1.18).toFixed(1)} 256
      L ${(cx - gap - 14).toFixed(1)} 256
      C ${(cx - gap - 8).toFixed(1)} 178, ${(cx - gap * 0.75 - 4).toFixed(1)} 132, ${cx} 118
    `;
    const rightPath = `
      M ${(cx + hipW * 0.72).toFixed(1)} 36
      C ${(cx + hipW * 1.05).toFixed(1)} 78, ${(cx + thighW * 1.08).toFixed(1)} 148, ${(cx + kneeW * 1.18).toFixed(1)} 256
      L ${(cx + gap + 14).toFixed(1)} 256
      C ${(cx + gap + 8).toFixed(1)} 178, ${(cx + gap * 0.75 + 4).toFixed(1)} 132, ${cx} 118
    `;

    // Reference ghost curves for comparison
    const ghostPaths = Object.values(THIGH_TIERS).map(t => {
      if (t.key === tm.activeKey) return '';
      const gHip = clamp(46 + (bio.hipsCm - 85) * 1.1, 40, 74) * t.outerScale;
      const gThigh = gHip * 0.88;
      const gKnee = gThigh * 0.58;
      return `
        <path d="M ${(cx - gHip * 0.72).toFixed(1)} 36 C ${(cx - gHip * 1.05).toFixed(1)} 78, ${(cx - gThigh * 1.08).toFixed(1)} 148, ${(cx - gKnee * 1.18).toFixed(1)} 256" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="1" stroke-dasharray="3,4"/>
        <path d="M ${(cx + gHip * 0.72).toFixed(1)} 36 C ${(cx + gHip * 1.05).toFixed(1)} 78, ${(cx + gThigh * 1.08).toFixed(1)} 148, ${(cx + gKnee * 1.18).toFixed(1)} 256" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="1" stroke-dasharray="3,4"/>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${w} ${h}" class="silhouette-svg-canvas" role="img" aria-label="Thigh contour and gap visualizer">
        <defs>
          <linearGradient id="thighGlow_${escapeAttr(bio.slug || 'm')}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${theme.primary}" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="${theme.secondary}" stop-opacity="0.06"/>
          </linearGradient>
        </defs>
        <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="10" fill="rgba(7, 10, 18, 0.72)" stroke="rgba(255,255,255,0.07)"/>
        <line x1="${cx}" y1="22" x2="${cx}" y2="266" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3,4"/>
        <text x="${cx}" y="26" text-anchor="middle" fill="${theme.primary}" font-size="9" font-weight="700" letter-spacing="1.2" font-family="var(--font-mono)">PELVIS-TO-MID-THIGH CONTOUR</text>

        ${ghostPaths}
        <path d="${leftPath}" fill="url(#thighGlow_${escapeAttr(bio.slug || 'm')})" stroke="${theme.primary}" stroke-width="1.8"/>
        <path d="${rightPath}" fill="url(#thighGlow_${escapeAttr(bio.slug || 'm')})" stroke="${theme.primary}" stroke-width="1.8"/>

        <!-- Hip & Thigh Calipers -->
        <line x1="${(cx - hipW).toFixed(1)}" y1="86" x2="${(cx + hipW).toFixed(1)}" y2="86" stroke="rgba(244,63,94,0.45)" stroke-dasharray="2,3"/>
        <text x="${cx}" y="81" text-anchor="middle" fill="#fda4af" font-size="8.5" font-family="var(--font-mono)">Hip Sweep: ${formatCircumference(bio.hipsCm, options.unit || settings.unit)}</text>

        ${gap > 0 ? `
          <line x1="${(cx - gap).toFixed(1)}" y1="168" x2="${(cx + gap).toFixed(1)}" y2="168" stroke="#34d399" stroke-width="1.4"/>
          <text x="${cx}" y="182" text-anchor="middle" fill="#34d399" font-size="8.5" font-weight="700" font-family="var(--font-mono)">Gap: ${gap}px (${tm.tier.label})</text>
        ` : `
          <text x="${cx}" y="182" text-anchor="middle" fill="#fbbf24" font-size="8.5" font-weight="700" font-family="var(--font-mono)">${tm.tier.label}</text>
        `}

        <text x="${cx}" y="274" text-anchor="middle" fill="rgba(203,213,225,0.85)" font-size="8.5" font-family="var(--font-mono)">${escapeAttr(tm.tier.desc)}</text>
      </svg>
    `;
  }

  function resolveBodyModPins(model) {
    const slug = model?.slug || 'default';
    const textBlob = [
      model?.tattoos || '',
      model?.piercings || '',
      model?.bio || '',
      ...(Array.isArray(model?.tags) ? model.tags.map(t => typeof t === 'string' ? t : (t.name || '')) : [])
    ].join(' ').toLowerCase();

    let savedPins = {};
    try {
      savedPins = JSON.parse(localStorage.getItem(`vault_bodymod_pins_${slug}`) || '{}') || {};
    } catch (_) { savedPins = {}; }

    const active = [];
    for (const z of BODY_MOD_ZONES) {
      let kind = savedPins[z.id] || null;
      if (!kind && textBlob) {
        const matched = z.keywords.some(kw => textBlob.includes(kw));
        if (matched) {
          kind = (textBlob.includes('pierc') && (z.id === 'navel' || z.id === 'nipple' || z.id === 'face' || z.id === 'hip'))
            ? 'piercing'
            : 'tattoo';
        }
      }
      if (kind) active.push({ ...z, kind });
    }
    return { active, savedPins };
  }

  /**
   * 6. Render Tattoo & Piercing Anatomical Zone Map SVG (Front + Back Silhouette)
   */
  function renderBodyModMapSvg(bio, model, options = {}) {
    const settings = getSilhouetteSettings();
    const theme = options.colorTheme || settings.colorTheme || SILHOUETTE_COLOR_THEMES.cyan;
    const { active } = resolveBodyModPins(model);
    const w = 360;
    const h = 380;
    const floorY = 356;
    const pxPerCm = (floorY - 30) / 185;

    const frontGeom = buildFrontalSilhouetteGeometry(bio, 96, floorY, pxPerCm);
    const backGeom = buildFrontalSilhouetteGeometry(bio, 264, floorY, pxPerCm);

    const pinsSvg = active.map(pin => {
      const isPiercing = pin.kind === 'piercing';
      const fill = isPiercing ? '#f472b6' : '#00e5ff';
      const ring = isPiercing ? 'rgba(244,114,182,0.38)' : 'rgba(0,229,255,0.35)';
      const labelX = pin.side === 'front' ? (pin.x >= 96 ? pin.x + 28 : pin.x - 28) : (pin.x >= 264 ? pin.x + 28 : pin.x - 28);
      const anchor = labelX > pin.x ? 'start' : 'end';
      return `
        <g>
          <circle cx="${pin.x}" cy="${pin.y}" r="8" fill="${ring}"/>
          <circle cx="${pin.x}" cy="${pin.y}" r="3.6" fill="${fill}" stroke="#07090e" stroke-width="1.2"/>
          <line x1="${pin.x}" y1="${pin.y}" x2="${labelX}" y2="${pin.y - 6}" stroke="${fill}" stroke-width="0.9" stroke-opacity="0.7"/>
          <text x="${labelX + (anchor === 'start' ? 3 : -3)}" y="${pin.y - 3}" text-anchor="${anchor}" fill="${fill}" font-size="8" font-weight="700" font-family="var(--font-mono)">${escapeAttr(pin.label)}</text>
        </g>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${w} ${h}" class="silhouette-svg-canvas" role="img" aria-label="Tattoo and piercing anatomical zone map">
        <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="10" fill="rgba(7, 10, 18, 0.72)" stroke="rgba(255,255,255,0.07)"/>
        <text x="96" y="25" text-anchor="middle" fill="${theme.primary}" font-size="9" font-weight="700" letter-spacing="1.1" font-family="var(--font-mono)">FRONT ZONES</text>
        <text x="264" y="25" text-anchor="middle" fill="${theme.lateral}" font-size="9" font-weight="700" letter-spacing="1.1" font-family="var(--font-mono)">BACK ZONES</text>

        <path d="${frontGeom.bodyPath}" fill="rgba(148,163,184,0.08)" stroke="rgba(148,163,184,0.45)" stroke-width="1.3"/>
        <path d="${backGeom.bodyPath}" fill="rgba(148,163,184,0.08)" stroke="rgba(148,163,184,0.45)" stroke-width="1.3"/>
        ${pinsSvg}

        <text x="180" y="${h - 14}" text-anchor="middle" fill="rgba(203,213,225,0.75)" font-size="8" font-family="var(--font-mono)">
          ${active.length > 0 ? `${active.filter(a => a.kind === 'tattoo').length} Tattoos (Cyan) • ${active.filter(a => a.kind === 'piercing').length} Piercings (Rose)` : 'Click zone chips above to pin Tattoos or Piercings'}
        </text>
      </svg>
    `;
  }

  function resolveIntimateProfile(model) {
    const slug = model?.slug || 'default';
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(`vault_intimate_profile_${slug}`) || 'null');
    } catch (_) { saved = null; }

    const blob = [
      model?.bio || '',
      ...(Array.isArray(model?.tags) ? model.tags.map(t => typeof t === 'string' ? t : (t.name || '')) : [])
    ].join(' ').toLowerCase();

    let grooming = saved?.grooming || 'smooth';
    if (!saved?.grooming) {
      if (blob.includes('bush') || blob.includes('hairy') || blob.includes('natural')) grooming = 'natural';
      else if (blob.includes('landing strip') || blob.includes('strip')) grooming = 'strip';
      else if (blob.includes('trimmed') || blob.includes('triangle')) grooming = 'triangle';
    }

    let contour = saved?.contour || 'balanced';
    if (!saved?.contour) {
      if (blob.includes('innie') || blob.includes('petite') || blob.includes('tight')) contour = 'minimalist';
      else if (blob.includes('outie') || blob.includes('puffy') || blob.includes('prominent')) contour = 'prominent';
    }

    return { grooming, contour };
  }

  /**
   * 7. Render Intimate Contour & Grooming Schematic SVG (Editorial Blueprint)
   */
  function renderIntimateContourSvg(bio, model, options = {}) {
    const settings = getSilhouetteSettings();
    const theme = options.colorTheme || settings.colorTheme || SILHOUETTE_COLOR_THEMES.cyan;
    const prof = resolveIntimateProfile(model);
    const w = 340;
    const h = 290;
    const cx = 170;

    // Contour line width/openness based on symmetry profile
    const outerSpread = prof.contour === 'minimalist' ? 14 : (prof.contour === 'prominent' ? 26 : 19);
    const innerSpread = prof.contour === 'minimalist' ? 3 : (prof.contour === 'prominent' ? 10 : 6);

    // Grooming pattern overlay
    let groomingSvg = '';
    if (prof.grooming === 'strip') {
      groomingSvg = `<rect x="${cx - 6}" y="76" width="12" height="44" rx="4" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="1" stroke-dasharray="2,2"/>`;
    } else if (prof.grooming === 'triangle') {
      groomingSvg = `<polygon points="${cx - 28},72 ${cx + 28},72 ${cx},124" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1" stroke-dasharray="2,2"/>`;
    } else if (prof.grooming === 'natural') {
      groomingSvg = `<path d="M ${cx - 42} 66 Q ${cx} 54 ${cx + 42} 66 Q ${cx + 32} 118 ${cx} 134 Q ${cx - 32} 118 ${cx - 42} 66 Z" fill="rgba(251,191,36,0.16)" stroke="#fbbf24" stroke-width="1" stroke-dasharray="3,2"/>`;
    }

    const groomingLabels = { smooth: 'Smooth / Bare', strip: 'Landing Strip', triangle: 'Trimmed Triangle', natural: 'Natural Full' };
    const contourLabels = { minimalist: 'Minimalist / Tucked', balanced: 'Balanced Classic', prominent: 'Full / Prominent' };

    return `
      <svg viewBox="0 0 ${w} ${h}" class="silhouette-svg-canvas" role="img" aria-label="Intimate contour and grooming schematic">
        <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="10" fill="rgba(7, 10, 18, 0.72)" stroke="rgba(255,255,255,0.07)"/>
        <text x="${cx}" y="26" text-anchor="middle" fill="${theme.primary}" font-size="9" font-weight="700" letter-spacing="1.2" font-family="var(--font-mono)">ANATOMICAL CONTOUR &amp; STYLING BLUEPRINT</text>

        <!-- Pelvic Frame Silhouette -->
        <path d="M 88 50 Q ${cx} 68 252 50 M 82 54 C 76 116 92 178 122 246 M 258 54 C 264 116 248 178 218 246" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="1.3"/>
        <path d="M ${cx - 56} 114 Q ${cx} 142 ${cx + 56} 114" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="1" stroke-dasharray="2,3"/>

        ${groomingSvg}

        <!-- Stylized Vector Contour -->
        <path d="M ${cx} 128 C ${cx - outerSpread} 144, ${cx - outerSpread} 198, ${cx} 222 C ${cx + outerSpread} 198, ${cx + outerSpread} 144, ${cx} 128 Z" fill="rgba(244,114,182,0.12)" stroke="#f472b6" stroke-width="1.8"/>
        <path d="M ${cx} 138 C ${cx - innerSpread} 156, ${cx - innerSpread} 192, ${cx} 212 C ${cx + innerSpread} 192, ${cx + innerSpread} 156, ${cx} 138 Z" fill="rgba(0,229,255,0.12)" stroke="${theme.primary}" stroke-width="1.4"/>
        <circle cx="${cx}" cy="136" r="3" fill="#fbbf24"/>

        <text x="${cx}" y="252" text-anchor="middle" fill="#f9a8d4" font-size="8.5" font-weight="700" font-family="var(--font-mono)">
          Contour: ${contourLabels[prof.contour]} • Styling: ${groomingLabels[prof.grooming]}
        </text>
        <text x="${cx}" y="268" text-anchor="middle" fill="rgba(148,163,184,0.75)" font-size="8" font-family="var(--font-mono)">
          Saved per performer locally • Use pills above to customize
        </text>
      </svg>
    `;
  }



  /**
   * 4. Render Duo Proportions Comparison ("Chemistry Matcher") SVG
   * Supports 'side-by-side' calibrated baseline comparison OR 'overlay' concentric alignment.
   */
  function renderChemistryMatcherSvg(bioA, bioB, options = {}) {
    const settings = getSilhouetteSettings();
    const unit = options.unit || settings.unit || 'metric';
    const mode = options.mode || settings.duoMode || 'side-by-side';
    const theme = settings.colorTheme || SILHOUETTE_COLOR_THEMES.cyan;
    const w = 360;
    const h = 420;
    const floorY = 386;
    const scaleTopCm = 190;
    const pxPerCm = (floorY - 34) / scaleTopCm;

    const cxA = mode === 'overlay' ? 182 : 118;
    const cxB = mode === 'overlay' ? 182 : 246;

    const geomA = buildFrontalSilhouetteGeometry(bioA, cxA, floorY, pxPerCm);
    const geomB = buildFrontalSilhouetteGeometry(bioB, cxB, floorY, pxPerCm);

    const deltaCm = bioA.heightCm - bioB.heightCm;
    const absDeltaCm = Math.abs(deltaCm);
    const deltaLabel = absDeltaCm === 0
      ? 'Identical Stature (Δ 0 cm)'
      : (unit === 'imperial'
        ? `Δ ${deltaCm > 0 ? '+' : ''}${(deltaCm / 2.54).toFixed(1)}" (${deltaCm > 0 ? '+' : ''}${deltaCm} cm)`
        : `Δ ${deltaCm > 0 ? '+' : ''}${deltaCm} cm (${(absDeltaCm / 2.54).toFixed(1)}")`);

    const higherTopY = Math.min(geomA.landmarks.topY, geomB.landmarks.topY);

    const rulerTicks = [0, 50, 100, 150, 160, 170, 180].map(cm => {
      const y = Number((floorY - cm * pxPerCm).toFixed(1));
      const lbl = unit === 'imperial' && cm > 0 ? formatHeight(cm, 'imperial') : `${cm}`;
      return `
        <line x1="18" y1="${y}" x2="${cm >= 150 ? 344 : 26}" y2="${y}" stroke="${cm >= 150 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255,255,255,0.14)'}" stroke-dasharray="${cm >= 150 ? '2,4' : 'none'}" stroke-width="1"/>
        <text x="14" y="${y + 3}" text-anchor="end" fill="rgba(148, 163, 184, 0.65)" font-size="8.5" font-family="var(--font-mono)">${lbl}</text>
      `;
    }).join('');

    const shortNameA = (bioA.name || 'Model A').split(' ')[0];
    const shortNameB = (bioB.name || 'Model B').split(' ')[0];

    return `
      <svg viewBox="0 0 ${w} ${h}" class="chemistry-matcher-svg" role="img" aria-label="Duo Proportions Chemistry Matcher: ${escapeAttr(bioA.name)} and ${escapeAttr(bioB.name)}">
        <defs>
          <linearGradient id="duoFillA" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${theme.primary}" stop-opacity="0.26"/>
            <stop offset="100%" stop-color="${theme.fillBot}" stop-opacity="0.08"/>
          </linearGradient>
          <linearGradient id="duoFillB" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.24"/>
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.08"/>
          </linearGradient>
        </defs>

        <!-- Calibrated Stage Frame -->
        <rect x="18" y="14" width="328" height="372" rx="8" fill="rgba(6, 10, 19, 0.65)" stroke="rgba(244, 63, 94, 0.16)" stroke-width="1"/>
        <line x1="18" y1="${floorY}" x2="346" y2="${floorY}" stroke="rgba(255, 255, 255, 0.35)" stroke-width="1.5"/>

        ${rulerTicks}

        <!-- Crown Height Delta Laser Bridge -->
        <line x1="${cxA}" y1="${geomA.landmarks.topY.toFixed(1)}" x2="${cxB}" y2="${geomA.landmarks.topY.toFixed(1)}" stroke="${theme.primary}" stroke-opacity="0.55" stroke-dasharray="3,2" stroke-width="1"/>
        <line x1="${cxB}" y1="${geomB.landmarks.topY.toFixed(1)}" x2="${cxA}" y2="${geomB.landmarks.topY.toFixed(1)}" stroke="rgba(244, 63, 94, 0.55)" stroke-dasharray="3,2" stroke-width="1"/>
        ${absDeltaCm > 0 ? `
          <rect x="112" y="${(higherTopY - 19).toFixed(1)}" width="140" height="15" rx="4" fill="rgba(15, 23, 42, 0.92)" stroke="rgba(251, 191, 36, 0.55)" stroke-width="0.9"/>
          <text x="182" y="${(higherTopY - 8.5).toFixed(1)}" text-anchor="middle" fill="#fbbf24" font-size="8.5" font-weight="700" font-family="var(--font-mono)">${escapeAttr(deltaLabel)}</text>
        ` : `
          <rect x="116" y="${(higherTopY - 19).toFixed(1)}" width="132" height="15" rx="4" fill="rgba(15, 23, 42, 0.92)" stroke="rgba(52, 211, 153, 0.55)" stroke-width="0.9"/>
          <text x="182" y="${(higherTopY - 8.5).toFixed(1)}" text-anchor="middle" fill="#34d399" font-size="8.5" font-weight="700" font-family="var(--font-mono)">✓ Identical Stature (${formatHeight(bioA.heightCm, unit)})</text>
        `}

        <!-- Waist Comparison Horizon Lines -->
        <line x1="${(cxA - geomA.landmarks.waistHalfW - 5).toFixed(1)}" y1="${geomA.landmarks.waistY.toFixed(1)}" x2="${(cxA + geomA.landmarks.waistHalfW + 5).toFixed(1)}" y2="${geomA.landmarks.waistY.toFixed(1)}" stroke="${theme.primary}" stroke-width="1.2"/>
        <line x1="${(cxB - geomB.landmarks.waistHalfW - 5).toFixed(1)}" y1="${geomB.landmarks.waistY.toFixed(1)}" x2="${(cxB + geomB.landmarks.waistHalfW + 5).toFixed(1)}" y2="${geomB.landmarks.waistY.toFixed(1)}" stroke="#f43f5e" stroke-width="1.2"/>

        <!-- Performer A Silhouette -->
        <g class="duo-silhouette-a">
          <path d="${geomA.bodyPath}" fill="url(#duoFillA)" stroke="${theme.primary}" stroke-width="1.75"/>
          <path d="${geomA.bustContourPath}" fill="none" stroke="${theme.primary}" stroke-opacity="0.5" stroke-width="1"/>
        </g>

        <!-- Performer B Silhouette (Rose/Gold) -->
        <g class="duo-silhouette-b">
          <path d="${geomB.bodyPath}" fill="url(#duoFillB)" stroke="#f43f5e" stroke-width="1.75" stroke-dasharray="${mode === 'overlay' ? '5,2' : 'none'}"/>
          <path d="${geomB.bustContourPath}" fill="none" stroke="rgba(244, 63, 94, 0.5)" stroke-width="1"/>
        </g>

        <!-- Performer Labels at Floor -->
        ${mode === 'side-by-side' ? `
          <text x="${cxA}" y="${floorY + 15}" text-anchor="middle" fill="${theme.primary}" font-size="9.5" font-weight="700" font-family="var(--font-mono)">${escapeAttr(shortNameA)} (${formatHeight(bioA.heightCm, unit)})</text>
          <text x="${cxA}" y="${floorY + 27}" text-anchor="middle" fill="rgba(148, 163, 184, 0.85)" font-size="8.5" font-family="var(--font-mono)">WHR ${bioA.whr.toFixed(2)} • ${bioA.cupLetter}-Cup</text>

          <text x="${cxB}" y="${floorY + 15}" text-anchor="middle" fill="#fb7185" font-size="9.5" font-weight="700" font-family="var(--font-mono)">${escapeAttr(shortNameB)} (${formatHeight(bioB.heightCm, unit)})</text>
          <text x="${cxB}" y="${floorY + 27}" text-anchor="middle" fill="rgba(148, 163, 184, 0.85)" font-size="8.5" font-family="var(--font-mono)">WHR ${bioB.whr.toFixed(2)} • ${bioB.cupLetter}-Cup</text>
        ` : `
          <text x="182" y="${floorY + 16}" text-anchor="middle" fill="#e2e8f0" font-size="9.5" font-weight="700" font-family="var(--font-mono)">
            <tspan fill="${theme.primary}">■ ${escapeAttr(shortNameA)} (${formatHeight(bioA.heightCm, unit)})</tspan>
            <tspan fill="#94a3b8"> vs </tspan>
            <tspan fill="#fb7185">■ ${escapeAttr(shortNameB)} (${formatHeight(bioB.heightCm, unit)})</tspan>
          </text>
          <text x="182" y="${floorY + 28}" text-anchor="middle" fill="rgba(148, 163, 184, 0.85)" font-size="8.5" font-family="var(--font-mono)">Concentric Axis Contour Overlay</text>
        `}
      </svg>
    `;
  }

  /**
   * Compute Duo Chemistry & Physical Contrast metrics between two performers
   */
  function computeDuoChemistryMetrics(bioA, bioB, sharedSetsCount = 0) {
    const heightDeltaCm = Math.abs(bioA.heightCm - bioB.heightCm);
    const whrDelta = Math.abs(bioA.whr - bioB.whr);
    const bustDeltaCm = Math.abs(bioA.bustCm - bioB.bustCm);

    const whrHarmony = clamp(100 - whrDelta * 320, 68, 99);
    const statureBalance = heightDeltaCm <= 8
      ? clamp(98 - heightDeltaCm * 1.5, 84, 99)
      : clamp(88 + Math.min(10, (heightDeltaCm - 8) * 0.8), 82, 98);
    const coStarBonus = Math.min(6, sharedSetsCount * 2);
    const chemistryScore = Math.round(clamp(whrHarmony * 0.48 + statureBalance * 0.46 + coStarBonus, 74, 99));

    let pairingArchetype = 'Harmonic Twin Proportions';
    if (heightDeltaCm >= 9) {
      pairingArchetype = 'Statuesque & Petite Contrast';
    } else if (bustDeltaCm >= 7) {
      pairingArchetype = 'Complementary Curve Contrast';
    } else if (whrDelta <= 0.02 && heightDeltaCm <= 4) {
      pairingArchetype = 'Mirror Hourglass Symmetry';
    } else {
      pairingArchetype = 'Balanced Studio Duo';
    }

    return {
      heightDeltaCm,
      whrDelta: Number(whrDelta.toFixed(3)),
      bustDeltaCm: Math.round(bustDeltaCm),
      chemistryScore,
      pairingArchetype
    };
  }

  /**
   * Build the complete HTML for the VIP Performer Profile Biometric Silhouette & Anthropometrics Section
   */
  function renderModelSilhouetteStudioHtml(model, allModels = [], coStars = []) {
    if (!model) return '';

    // Always store context so enabling/customizing from Settings live-renders immediately
    window._silhouetteStudioCtx = {
      model,
      allModels,
      coStars
    };

    const settings = getSilhouetteSettings();
    if (!settings.enabled) {
      return `<section id="modelSilhouetteStudioSection" style="display:none;" aria-hidden="true"></section>`;
    }

    const {
      unit,
      isCollapsed,
      duoMode,
      showSpline,
      showBustVisualizer,
      showChemistry,
      showCalipers,
      bustCurveMode,
      colorTheme,
      displayStyle
    } = settings;

    const bio = parseModelBiometrics(model);
    const vaultAvg = computeVaultAverages(allModels.length > 0 ? allModels : [model]);
    ensureAnatomicalExtraStyles();
    const thighMetrics = resolveThighMetrics(bio, model);
    const bodyModState = resolveBodyModPins(model);
    const intimateProf = resolveIntimateProfile(model);

    // Determine active partner for Chemistry Matcher
    const candidatePartners = (allModels || []).filter(m => String(m.id) !== String(model.id) && m.slug !== model.slug);
    const coStarCountMap = new Map((coStars || []).map(cs => [String(cs.id), cs.count || 1]));

    candidatePartners.sort((a, b) => {
      const aCo = coStarCountMap.get(String(a.id)) || 0;
      const bCo = coStarCountMap.get(String(b.id)) || 0;
      if (bCo !== aCo) return bCo - aCo;
      return (b.set_count || 0) - (a.set_count || 0);
    });

    const savedPartnerSlug = window._activeChemistryPartnerByModel?.[model.slug] || '';
    let activePartnerModel = candidatePartners.find(m => m.slug === savedPartnerSlug || String(m.id) === String(savedPartnerSlug))
      || candidatePartners[0]
      || null;

    const partnerBio = activePartnerModel ? parseModelBiometrics(activePartnerModel, { overrideCup: null }) : null;
    const sharedSetsWithPartner = activePartnerModel ? (coStarCountMap.get(String(activePartnerModel.id)) || 0) : 0;
    const duoMetrics = partnerBio ? computeDuoChemistryMetrics(bio, partnerBio, sharedSetsWithPartner) : null;

    const whrInClassicBand = bio.whr >= 0.665 && bio.whr <= 0.725;

    // Count enabled panels for responsive grid layout
    const activePanelsCount = [showSpline, showBustVisualizer, showChemistry].filter(Boolean).length;
    const gridColsClass = activePanelsCount === 1
      ? 'cols-1'
      : (activePanelsCount === 2 ? 'cols-2' : 'cols-3');

    return `
      <section class="silhouette-studio-section theme-sil-${escapeAttr(colorTheme.key)}" id="modelSilhouetteStudioSection">
        <div class="silhouette-studio-header">
          <div class="silhouette-studio-title-group">
            <span class="silhouette-studio-kicker">BIOMETRIC ANTHROPOMETRICS, BUST VISUALIZER &amp; SPLINE ENGINE</span>
            <h2 class="silhouette-studio-title">
              <span>📐 Parametric Silhouette &amp; Proportions Studio</span>
              <span class="silhouette-whr-badge ${whrInClassicBand ? 'accent' : ''}" title="Waist-to-Hip Ratio">
                WHR ${bio.whr.toFixed(2)}
              </span>
              <span class="silhouette-whr-badge" title="Estimated Bra Band &amp; Cup Volume">
                👙 ${bio.bandIn}${bio.cupLetter} (~${bio.cupVolumeCc}cc)
              </span>
            </h2>
          </div>

          <div class="silhouette-studio-controls">
            <!-- 3-Mode Real-Photo / Vector Display Switcher -->
            <div class="silhouette-unit-switcher" role="group" aria-label="Silhouette Display Mode">
              <button type="button" class="sil-unit-btn ${displayStyle === 'blueprint' ? 'active' : ''}" onclick="setSilhouetteDisplayStyle('blueprint')" title="Parametric Vector Blueprint">
                📐 Vector
              </button>
              <button type="button" class="sil-unit-btn ${displayStyle === 'photo' ? 'active' : ''}" onclick="setSilhouetteDisplayStyle('photo')" title="Real Zone Photos + Caliper Overlay">
                🖼️ Photo + Calipers
              </button>
              <button type="button" class="sil-unit-btn ${displayStyle === 'edge' ? 'active' : ''}" onclick="setSilhouetteDisplayStyle('edge')" title="Live Sobel Edge-Trace Blueprint">
                ✨ Edge Blueprint
              </button>
            </div>

            <button type="button" class="sil-collapse-btn" onclick="openSilhouetteSetupWizard('${escapeAttr(model.slug)}')" title="Launch interactive 4-step Silhouette &amp; Anatomical Zone Setup Wizard" style="border-color:rgba(0,229,255,0.45); color:#67e8f9;">
              🧙 Setup Wizard
            </button>

            <button type="button" class="sil-collapse-btn" onclick="autoClassifySilhouettePhotos('${escapeAttr(model.slug)}')" title="Auto-detect and assign anatomical zone photos from performer gallery">
              🔍 Auto-Classify
            </button>

            <!-- Metric / Imperial Unit Switcher -->
            <div class="silhouette-unit-switcher" role="group" aria-label="Measurement Units">
              <button type="button" class="sil-unit-btn ${unit === 'metric' ? 'active' : ''}" onclick="setSilhouetteBiometricUnit('metric')">
                Metric (cm / kg)
              </button>
              <button type="button" class="sil-unit-btn ${unit === 'imperial' ? 'active' : ''}" onclick="setSilhouetteBiometricUnit('imperial')">
                Imperial (in / lbs)
              </button>
            </div>

            <button type="button" class="sil-collapse-btn" onclick="openSilhouetteSettingsModal()" title="Customize Parametric Silhouette &amp; Bust Visualizer in Settings">
              ⚙️ Customize
            </button>

            <button type="button" class="sil-collapse-btn" onclick="toggleSilhouetteStudioCollapse()" title="${isCollapsed ? 'Expand Biometric Silhouette Studio' : 'Collapse Biometric Silhouette Studio'}">
              <span>${isCollapsed ? '▼ Expand Studio' : '▲ Minimize'}</span>
            </button>
          </div>
        </div>

        <div class="silhouette-studio-body" id="silhouetteStudioBody" style="${isCollapsed ? 'display:none;' : ''}">
          ${activePanelsCount === 0 ? `
            <div class="silhouette-empty-modules-notice">
              <span>All sub-modules are currently hidden in Settings.</span>
              <button type="button" class="btn-secondary" style="padding:5px 12px; font-size:12px;" onclick="openSilhouetteSettingsModal()">⚙️ Enable Visualizer Modules</button>
            </div>
          ` : `
            <div class="silhouette-studio-grid ${gridColsClass}">
              ${showSpline ? `
                <!-- PANEL 1: Parametric Body Contour Spline Visualizer -->
                <div class="silhouette-panel body-shape-card-panel">
                  <div class="body-shape-banner-row">
                    <div class="body-shape-banner-header">
                      <h3 class="body-shape-banner-title">Parametric Body Silhouette</h3>
                    </div>

                    <div class="body-shape-banner-actions">
                      <button type="button" class="body-shape-mini-btn ${showCalipers ? 'active' : ''}" onclick="toggleSilhouetteCalipers()" title="Toggle measurement caliper lines">
                        📏 Calipers
                      </button>
                    </div>
                  </div>

                  <div class="silhouette-canvas-wrap body-shape-stage-wrap">
                    ${renderZonePhotoStageHtml(
                      model,
                      'fullBodyFront',
                      'Full-Body Standing',
                      showCalipers ? `
                        <line x1="35" y1="88" x2="305" y2="88" stroke="${colorTheme.primary}" stroke-width="1.2" stroke-dasharray="4 3"/>
                        <text x="40" y="83" fill="${colorTheme.primary}" font-size="10" font-weight="700">BUST ${formatCircumference(bio.bustCm, unit)} (${bio.cupLetter})</text>
                        <line x1="45" y1="145" x2="295" y2="145" stroke="#fbbf24" stroke-width="1.2" stroke-dasharray="4 3"/>
                        <text x="50" y="140" fill="#fbbf24" font-size="10" font-weight="700">WAIST ${formatCircumference(bio.waistCm, unit)}</text>
                        <line x1="35" y1="198" x2="305" y2="198" stroke="#fb7185" stroke-width="1.2" stroke-dasharray="4 3"/>
                        <text x="40" y="193" fill="#fb7185" font-size="10" font-weight="700">HIPS ${formatCircumference(bio.hipsCm, unit)} • WHR ${bio.whr.toFixed(2)}</text>
                      ` : '',
                      renderParametricSilhouetteSvg(bio, { unit, colorTheme, showCalipers }),
                      { colorTheme }
                    )}
                  </div>

                  <div class="silhouette-caliper-strip">
                    <div class="sil-caliper-item">
                      <span class="sil-caliper-lbl">Bust / Cup</span>
                      <strong class="sil-caliper-val cyan">${formatCircumference(bio.bustCm, unit)} (${bio.cupLetter})</strong>
                    </div>
                    <div class="sil-caliper-item">
                      <span class="sil-caliper-lbl">Natural Waist</span>
                      <strong class="sil-caliper-val gold">${formatCircumference(bio.waistCm, unit)}</strong>
                    </div>
                    <div class="sil-caliper-item">
                      <span class="sil-caliper-lbl">Hip Flare</span>
                      <strong class="sil-caliper-val rose">${formatCircumference(bio.hipsCm, unit)}</strong>
                    </div>
                    <div class="sil-caliper-item">
                      <span class="sil-caliper-lbl">WHR / Height</span>
                      <strong class="sil-caliper-val">${bio.whr.toFixed(2)} • ${formatHeight(bio.heightCm, unit)}</strong>
                    </div>
                  </div>
                </div>
              ` : ''}

              ${showBustVisualizer ? `
                <!-- PANEL 2: Bust Size & Cup Projection Visualizer -->
                <div class="silhouette-panel">
                  <div class="silhouette-panel-head">
                    <div>
                      <h3 class="silhouette-panel-title">Bust Size &amp; Cup Visualizer</h3>
                      <p class="silhouette-panel-sub">Lateral Cup Spectrum (A–F) &amp; Volume Index</p>
                    </div>
                    ${bio.isSimulatedCup ? `
                      <button type="button" class="bust-sim-reset-btn" onclick="setSimulatedCupForModel('${escapeAttr(model.slug)}', null)" title="Restore actual ${bio.naturalCupLetter}-Cup biometrics">
                        ↺ Reset to ${bio.naturalCupLetter}-Cup
                      </button>
                    ` : `
                      <span class="silhouette-source-tag" style="color:#fbbf24; border-color:rgba(251,191,36,0.35); background:rgba(251,191,36,0.1);">
                        ${bio.bandIn}${bio.cupLetter} • ${escapeAttr(bio.cupTierLabel)}
                      </span>
                    `}
                  </div>

                  <!-- Interactive Cup & Profile Simulator Bar -->
                  <div class="bust-simulator-toolbar">
                    <div class="bust-cup-pills-group" role="group" aria-label="Interactive Cup Projection Preview">
                      <span class="bust-sim-label">Cup:</span>
                      ${['A', 'B', 'C', 'D', 'DD', 'F'].map(c => {
                        const isAct = bio.cupLetter === c || (c === 'DD' && bio.cupLetter === 'E') || (c === 'A' && bio.cupLetter === 'AA') || (c === 'F' && bio.cupLetter === 'G');
                        const isNat = bio.naturalCupLetter === c || (c === 'DD' && bio.naturalCupLetter === 'E');
                        return `
                          <button type="button" class="bust-cup-pill ${isAct ? 'active' : ''} ${isNat ? 'natural-cup' : ''}" onclick="setSimulatedCupForModel('${escapeAttr(model.slug)}', '${c}')" title="Preview ${c}-Cup projection on spline &amp; chart${isNat ? ' (Performer Actual)' : ''}">
                            ${c}${isNat ? '★' : ''}
                          </button>
                        `;
                      }).join('')}
                    </div>

                    <div class="bust-curve-mode-pills" role="group" aria-label="Bust Slope Profile">
                      <button type="button" class="bust-slope-pill ${bustCurveMode === 'auto' ? 'active' : ''}" onclick="updateSilhouetteSettingFromUI('bustCurveMode', 'auto')" title="Auto-detect slope from Cup &amp; BMI">Auto</button>
                      <button type="button" class="bust-slope-pill ${bustCurveMode === 'natural' ? 'active' : ''}" onclick="updateSilhouetteSettingFromUI('bustCurveMode', 'natural')" title="Natural Teardrop Slope">Teardrop</button>
                      <button type="button" class="bust-slope-pill ${bustCurveMode === 'enhanced' ? 'active' : ''}" onclick="updateSilhouetteSettingFromUI('bustCurveMode', 'enhanced')" title="Enhanced Full Upper-Pole Projection">Enhanced</button>
                    </div>
                  </div>

                  <div class="silhouette-canvas-wrap">
                    ${renderZonePhotoStageHtml(
                      model,
                      'bust',
                      'Bust & Cleavage Profile',
                      `
                        <line x1="30" y1="165" x2="310" y2="165" stroke="${colorTheme.primary}" stroke-width="1.2" stroke-dasharray="4 3"/>
                        <text x="36" y="158" fill="${colorTheme.primary}" font-size="10" font-weight="700">${bio.bandIn}${bio.cupLetter} • ~${bio.cupVolumeCc}cc • +${bio.bustProjectionCm}cm Apex</text>
                      `,
                      renderBustSizeVisualizerSvg(bio, vaultAvg, { unit, colorTheme }),
                      { colorTheme }
                    )}
                  </div>

                  <div class="silhouette-caliper-strip">
                    <div class="sil-caliper-item">
                      <span class="sil-caliper-lbl">Band / Underbust</span>
                      <strong class="sil-caliper-val">${bio.bandIn}" (${bio.underbustCm} cm)</strong>
                    </div>
                    <div class="sil-caliper-item">
                      <span class="sil-caliper-lbl">Active Cup</span>
                      <strong class="sil-caliper-val cyan">${bio.cupLetter}-Cup ${bio.isSimulatedCup ? '(Sim)' : ''}</strong>
                    </div>
                    <div class="sil-caliper-item">
                      <span class="sil-caliper-lbl">Volume / Side</span>
                      <strong class="sil-caliper-val gold">~${bio.cupVolumeCc} cc</strong>
                    </div>
                    <div class="sil-caliper-item">
                      <span class="sil-caliper-lbl">Apex Projection</span>
                      <strong class="sil-caliper-val rose">+${unit === 'imperial' ? (bio.bustProjectionCm / 2.54).toFixed(1) + '"' : bio.bustProjectionCm + ' cm'}</strong>
                    </div>
                  </div>
                </div>
              ` : ''}

              ${showChemistry ? `
                <!-- PANEL 4: Duo Proportions Comparison ("Chemistry Matcher") -->
                <div class="silhouette-panel">
                  <div class="silhouette-panel-head">
                    <div>
                      <h3 class="silhouette-panel-title">Duo Chemistry Matcher</h3>
                      <p class="silhouette-panel-sub">Side-by-Side &amp; Overlay Co-Star Proportions</p>
                    </div>

                    ${partnerBio ? `
                      <div class="duo-mode-toggle-group" role="group" aria-label="Duo Comparison Mode">
                        <button type="button" class="duo-mode-btn ${duoMode === 'side-by-side' ? 'active' : ''}" onclick="setSilhouetteDuoMode('side-by-side')" title="Calibrated side-by-side baseline comparison">
                          Side-by-Side
                        </button>
                        <button type="button" class="duo-mode-btn ${duoMode === 'overlay' ? 'active' : ''}" onclick="setSilhouetteDuoMode('overlay')" title="Concentric contour overlay">
                          Overlay
                        </button>
                      </div>
                    ` : ''}
                  </div>

                  ${partnerBio ? `
                    <div class="chemistry-partner-bar">
                      <label for="chemistryPartnerSelect" class="chemistry-partner-label">Compare with:</label>
                      <select id="chemistryPartnerSelect" class="chemistry-partner-select" onchange="selectChemistryMatcherPartner('${escapeAttr(model.slug)}', this.value)">
                        ${candidatePartners.map(p => {
                          const shared = coStarCountMap.get(String(p.id)) || 0;
                          const pBio = parseModelBiometrics(p, { overrideCup: null });
                          const isSel = activePartnerModel && (p.slug === activePartnerModel.slug || String(p.id) === String(activePartnerModel.id));
                          return `
                            <option value="${escapeAttr(p.slug)}" ${isSel ? 'selected' : ''}>
                              ${shared > 0 ? `★ Co-Star: ${escapeAttr(p.name)} (${shared} shared ${shared === 1 ? 'set' : 'sets'})` : `${escapeAttr(p.name)} — ${formatHeight(pBio.heightCm, unit)} (${pBio.cupLetter}-Cup)`}
                            </option>
                          `;
                        }).join('')}
                      </select>
                      <a href="#/models/${escapeAttr(activePartnerModel.slug)}" class="chemistry-open-partner-btn" title="Open ${escapeAttr(activePartnerModel.name)} VIP Profile">
                        ↗
                      </a>
                    </div>

                    <div class="silhouette-canvas-wrap">
                      ${renderChemistryMatcherSvg(bio, partnerBio, { unit, mode: duoMode })}
                    </div>

                    <div class="chemistry-summary-strip">
                      <div class="chem-stat-box">
                        <span class="chem-stat-lbl">Proportion Harmony</span>
                        <strong class="chem-stat-val cyan">${duoMetrics.chemistryScore}% Match</strong>
                      </div>
                      <div class="chem-stat-box">
                        <span class="chem-stat-lbl">Pairing Archetype</span>
                        <strong class="chem-stat-val">${escapeAttr(duoMetrics.pairingArchetype)}</strong>
                      </div>
                      <div class="chem-stat-box">
                        <span class="chem-stat-lbl">Shared Releases</span>
                        <strong class="chem-stat-val ${sharedSetsWithPartner > 0 ? 'rose' : ''}">
                          ${sharedSetsWithPartner > 0 ? `👯 ${sharedSetsWithPartner} Duo ${sharedSetsWithPartner === 1 ? 'Release' : 'Releases'}` : 'Solo / Cross-Vault'}
                        </strong>
                      </div>
                    </div>
                  ` : `
                    <div class="loader-container" style="min-height:280px;">
                      <p>Add more performers to the vault to unlock Duo Proportions Comparison.</p>
                    </div>
                  `}
                </div>
              ` : ''}
            </div>

            <!-- Anatomical Zone Visualizers Row: Body Mod Map, Thigh Contour & Intimate Schematic -->
            <div class="silhouette-anatomical-grid">
              <!-- PANEL A: Tattoo & Piercing Anatomical Zone Map -->
              <div class="silhouette-panel">
                <div class="silhouette-panel-head">
                  <div>
                    <h3 class="silhouette-panel-title">Tattoo &amp; Piercing Map</h3>
                    <p class="silhouette-panel-sub">Click zone chips to cycle: Tattoo → Piercing → Off</p>
                  </div>
                  <span class="silhouette-source-tag">${bodyModState.active.length} Pinned</span>
                </div>
                <div class="sil-zone-chips">
                  ${BODY_MOD_ZONES.map(z => {
                    const match = bodyModState.active.find(a => a.id === z.id);
                    const cls = match ? (match.kind === 'piercing' ? 'active-piercing' : 'active-tattoo') : '';
                    const icon = match ? (match.kind === 'piercing' ? '💎 ' : '🖋️ ') : '';
                    return `<button type="button" class="sil-zone-chip ${cls}" onclick="toggleBodyModPin('${escapeAttr(model.slug)}', '${z.id}')">${icon}${escapeAttr(z.label)}</button>`;
                  }).join('')}
                </div>
                <div class="silhouette-canvas-wrap">
                  ${renderZonePhotoStageHtml(
                    model,
                    'fullBodyFront',
                    'Full-Body Mod Map',
                    bodyModState.active.map(z => {
                      const col = z.kind === 'piercing' ? '#fbbf24' : '#fb7185';
                      return `<circle cx="${z.x + 70}" cy="${z.y + 15}" r="5" fill="${col}" stroke="#fff" stroke-width="1.2"/><text x="${z.x + 78}" y="${z.y + 18}" fill="#fff" font-size="9" font-weight="700">${escapeAttr(z.label)}</text>`;
                    }).join(''),
                    renderBodyModMapSvg(bio, model, { colorTheme }),
                    { colorTheme }
                  )}
                </div>
              </div>

              <!-- PANEL B: Thigh Contour & Inner-Gap Visualizer -->
              <div class="silhouette-panel">
                <div class="silhouette-panel-head">
                  <div>
                    <h3 class="silhouette-panel-title">Thigh Contour &amp; Gap</h3>
                    <p class="silhouette-panel-sub">Pelvis-to-Mid-Thigh Sweep &amp; Taper Spectrum</p>
                  </div>
                  ${thighMetrics.isSimulated ? `
                    <button type="button" class="bust-sim-reset-btn" onclick="setSimulatedThighForModel('${escapeAttr(model.slug)}', null)">↺ Reset</button>
                  ` : `
                    <span class="silhouette-source-tag">${escapeAttr(thighMetrics.tier.label)}</span>
                  `}
                </div>
                <div class="bust-simulator-toolbar">
                  <div class="bust-cup-pills-group" role="group" aria-label="Thigh Contour Tier">
                    ${Object.values(THIGH_TIERS).map(t => {
                      const isAct = thighMetrics.activeKey === t.key;
                      const isAuto = thighMetrics.autoKey === t.key;
                      return `<button type="button" class="bust-cup-pill ${isAct ? 'active' : ''}" onclick="setSimulatedThighForModel('${escapeAttr(model.slug)}', '${t.key}')">${escapeAttr(t.label.split(' ')[0])}${isAuto ? '★' : ''}</button>`;
                    }).join('')}
                  </div>
                </div>
                <div class="silhouette-canvas-wrap">
                  ${renderZonePhotoStageHtml(
                    model,
                    'thighs',
                    'Hips & Thigh Gap',
                    `
                      <line x1="40" y1="155" x2="300" y2="155" stroke="${colorTheme.primary}" stroke-width="1.2" stroke-dasharray="4 3"/>
                      <text x="45" y="148" fill="${colorTheme.primary}" font-size="10" font-weight="700">EST. THIGH ${formatCircumference(thighMetrics.estCircumCm, unit)} • ${escapeAttr(thighMetrics.tier.label)}</text>
                    `,
                    renderThighContourVisualizerSvg(bio, model, { unit, colorTheme }),
                    { colorTheme }
                  )}
                </div>
                <div class="silhouette-caliper-strip">
                  <div class="sil-caliper-item">
                    <span class="sil-caliper-lbl">Est. Thigh</span>
                    <strong class="sil-caliper-val cyan">${formatCircumference(thighMetrics.estCircumCm, unit)}</strong>
                  </div>
                  <div class="sil-caliper-item">
                    <span class="sil-caliper-lbl">Hip / Thigh</span>
                    <strong class="sil-caliper-val gold">${thighMetrics.hipToThighRatio.toFixed(2)}x</strong>
                  </div>
                  <div class="sil-caliper-item">
                    <span class="sil-caliper-lbl">Active Tier</span>
                    <strong class="sil-caliper-val rose">${escapeAttr(thighMetrics.tier.label)}</strong>
                  </div>
                </div>
              </div>

              <!-- PANEL C: Intimate Contour & Grooming Schematic -->
              <div class="silhouette-panel">
                <div class="silhouette-panel-head">
                  <div>
                    <h3 class="silhouette-panel-title">Intimate Contour &amp; Styling</h3>
                    <p class="silhouette-panel-sub">Vector Anatomy &amp; Close-Up Comparison</p>
                  </div>
                  <div class="bust-cup-pills-group" role="group" aria-label="Intimate Close-Up Slot">
                    ${(() => {
                      const activeSlot = (window._silhouetteIntimateSlotBySlug && window._silhouetteIntimateSlotBySlug[model.slug]) || 'intimateResting';
                      return `
                        <button type="button" class="bust-cup-pill ${activeSlot === 'intimateResting' ? 'active' : ''}" onclick="setIntimateSlotForModel('${escapeAttr(model.slug)}', 'intimateResting')" title="Typical / Resting Close-Up">Resting</button>
                        <button type="button" class="bust-cup-pill ${activeSlot === 'intimateSpread' ? 'active' : ''}" onclick="setIntimateSlotForModel('${escapeAttr(model.slug)}', 'intimateSpread')" title="Spread Close-Up">Spread</button>
                      `;
                    })()}
                  </div>
                </div>
                <div class="bust-simulator-toolbar" style="flex-direction:column; align-items:flex-start; gap:6px;">
                  <div class="bust-cup-pills-group" role="group" aria-label="Grooming Style">
                    <span class="bust-sim-label">Style:</span>
                    ${[
                      { k: 'smooth', l: 'Smooth' },
                      { k: 'strip', l: 'Strip' },
                      { k: 'triangle', l: 'Triangle' },
                      { k: 'natural', l: 'Natural' }
                    ].map(g => `<button type="button" class="bust-cup-pill ${intimateProf.grooming === g.k ? 'active' : ''}" onclick="setIntimateProfileForModel('${escapeAttr(model.slug)}', 'grooming', '${g.k}')">${g.l}</button>`).join('')}
                  </div>
                  <div class="bust-cup-pills-group" role="group" aria-label="Contour Symmetry">
                    <span class="bust-sim-label">Contour:</span>
                    ${[
                      { k: 'minimalist', l: 'Minimalist' },
                      { k: 'balanced', l: 'Balanced' },
                      { k: 'prominent', l: 'Prominent' }
                    ].map(c => `<button type="button" class="bust-cup-pill ${intimateProf.contour === c.k ? 'active' : ''}" onclick="setIntimateProfileForModel('${escapeAttr(model.slug)}', 'contour', '${c.k}')">${c.l}</button>`).join('')}
                  </div>
                </div>
                <div class="silhouette-canvas-wrap">
                  ${(() => {
                    const activeSlot = (window._silhouetteIntimateSlotBySlug && window._silhouetteIntimateSlotBySlug[model.slug]) || 'intimateResting';
                    const slotLabel = activeSlot === 'intimateSpread' ? 'Intimate Close-Up (Spread)' : 'Intimate Close-Up (Resting)';
                    return renderZonePhotoStageHtml(
                      model,
                      activeSlot,
                      slotLabel,
                      `<text x="16" y="294" fill="${colorTheme.primary}" font-size="10" font-weight="700">${escapeAttr(slotLabel.toUpperCase())} • ${escapeAttr(intimateProf.grooming.toUpperCase())} / ${escapeAttr(intimateProf.contour.toUpperCase())}</text>`,
                      renderIntimateContourSvg(bio, model, { colorTheme }),
                      { colorTheme }
                    );
                  })()}
                </div>
              </div>
            </div>
          `}
        </div>
      </section>
    `;
  }

  /**
   * Build Duo Proportions Comparison Widget for Multi-Performer / Lesbian Set Detail Views
   */
  function renderSetDuoChemistryWidgetHtml(set) {
    if (!set || !Array.isArray(set.models) || set.models.length < 2) return '';

    window._activeSetDuoCtx = set;

    const settings = getSilhouetteSettings();
    if (!settings.enabled || !settings.showChemistry) {
      return `<section id="setDuoChemistrySection" style="display:none;" aria-hidden="true"></section>`;
    }

    const { unit, duoMode } = settings;
    const isExpanded = localStorage.getItem('vault_set_duo_expanded') !== 'false';

    const modelA = set.models[0];
    const modelB = set.models[1];
    const bioA = parseModelBiometrics(modelA, { overrideCup: null });
    const bioB = parseModelBiometrics(modelB, { overrideCup: null });
    const vaultAvg = computeVaultAverages(set.models);
    const duoMetrics = computeDuoChemistryMetrics(bioA, bioB, 1);

    return `
      <section class="set-duo-chemistry-section" id="setDuoChemistrySection">
        <div class="silhouette-studio-header compact">
          <div class="silhouette-studio-title-group">
            <span class="silhouette-studio-kicker">COLLECTION #7 DUO BIOMETRIC OVERLAY</span>
            <h3 class="silhouette-studio-title" style="font-size:16px;">
              <span>👭 Duo Proportions Comparison — ${escapeAttr(modelA.name)} &amp; ${escapeAttr(modelB.name)}</span>
              <span class="silhouette-whr-badge accent">${duoMetrics.chemistryScore}% Harmony • ${escapeAttr(duoMetrics.pairingArchetype)}</span>
            </h3>
          </div>

          <div class="silhouette-studio-controls">
            <div class="duo-mode-toggle-group">
              <button type="button" class="duo-mode-btn ${duoMode === 'side-by-side' ? 'active' : ''}" onclick="setSilhouetteDuoMode('side-by-side', true)">Side-by-Side</button>
              <button type="button" class="duo-mode-btn ${duoMode === 'overlay' ? 'active' : ''}" onclick="setSilhouetteDuoMode('overlay', true)">Contour Overlay</button>
            </div>
            <div class="silhouette-unit-switcher">
              <button type="button" class="sil-unit-btn ${unit === 'metric' ? 'active' : ''}" onclick="setSilhouetteBiometricUnit('metric', true)">cm/kg</button>
              <button type="button" class="sil-unit-btn ${unit === 'imperial' ? 'active' : ''}" onclick="setSilhouetteBiometricUnit('imperial', true)">in/lbs</button>
            </div>
            <button type="button" class="sil-collapse-btn" onclick="openSilhouetteSettingsModal()" title="Customize Silhouette Settings">
              ⚙️
            </button>
            <button type="button" class="sil-collapse-btn" onclick="toggleSetDuoChemistryCollapse()">
              ${isExpanded ? '▲ Hide' : '▼ Show Silhouettes'}
            </button>
          </div>
        </div>

        <div class="set-duo-chemistry-body" style="${isExpanded ? '' : 'display:none;'}">
          <div class="set-duo-chemistry-grid">
            <div class="silhouette-panel">
              <div class="silhouette-canvas-wrap">
                ${renderChemistryMatcherSvg(bioA, bioB, { unit, mode: duoMode })}
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  // Interactive Global Handlers for Unit Toggle, Partner Selection, Simulated Cup, and Settings Sync
  function refreshActiveSilhouetteSections() {
    const profileContainer = document.getElementById('modelSilhouetteStudioSection');
    if (profileContainer && window._silhouetteStudioCtx) {
      const { model, allModels, coStars } = window._silhouetteStudioCtx;
      profileContainer.outerHTML = renderModelSilhouetteStudioHtml(model, allModels, coStars);
    }

    const setContainer = document.getElementById('setDuoChemistrySection');
    if (setContainer && window._activeSetDuoCtx) {
      setContainer.outerHTML = renderSetDuoChemistryWidgetHtml(window._activeSetDuoCtx);
    }
  }

  window.setSimulatedCupForModel = function (modelSlug, cupLetter) {
    if (!window._silhouetteSimulatedCupBySlug) {
      window._silhouetteSimulatedCupBySlug = {};
    }
    if (!cupLetter) {
      delete window._silhouetteSimulatedCupBySlug[modelSlug];
    } else {
      window._silhouetteSimulatedCupBySlug[modelSlug] = cupLetter;
    }
    refreshActiveSilhouetteSections();
  };

  window.setSilhouetteDisplayStyle = function (style) {
    const valid = ['blueprint', 'photo', 'edge', 'neon-mannequin'];
    localStorage.setItem('vault_sil_display_style', valid.includes(style) ? style : 'blueprint');
    if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
    refreshActiveSilhouetteSections();
  };

  window.setIntimateSlotForModel = function (modelSlug, slot) {
    if (!window._silhouetteIntimateSlotBySlug) window._silhouetteIntimateSlotBySlug = {};
    window._silhouetteIntimateSlotBySlug[modelSlug || 'default'] = slot === 'intimateSpread' ? 'intimateSpread' : 'intimateResting';
    refreshActiveSilhouetteSections();
  };

  window.pinPhotoToSilhouetteZone = async function (slug, zone, imageUrl) {
    if (!slug || !zone) return;
    try {
      const resp = await fetch(`/api/silhouette/zones/${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zone, imageUrl: imageUrl || null, source: 'manual-pin' })
      });
      const data = await resp.json();
      if (data && (data.ok || data.success)) {
        if (!window._silhouetteZonesBySlug) window._silhouetteZonesBySlug = {};
        window._silhouetteZonesBySlug[slug] = data.zones || {};
        refreshActiveSilhouetteSections();
        if (typeof window.showToast === 'function') {
          window.showToast(imageUrl ? `✓ Pinned photo to ${zone} zone` : `Cleared ${zone} zone photo`);
        }
      }
    } catch (e) {
      if (typeof window.showToast === 'function') {
        window.showToast(`⚠️ Failed to pin zone photo: ${e.message}`);
      }
    }
  };

  window.promptPinSilhouetteZonePhoto = async function (slug, zone, label) {
    const existing = window._silhouetteZonesBySlug?.[slug]?.[zone]?.imageUrl || '';
    const input = window.prompt(`Enter photo URL or media path for ${label} (${zone}) — leave empty to clear:`, existing);
    if (input === null) return;
    await window.pinPhotoToSilhouetteZone(slug, zone, input.trim());
    if (input.trim() && localStorage.getItem('vault_sil_display_style') === 'blueprint') {
      window.setSilhouetteDisplayStyle('photo');
    }
  };

  window.autoClassifySilhouettePhotos = async function (slug) {
    const targetSlug = slug || window._silhouetteStudioCtx?.model?.slug;
    if (!targetSlug) return;
    try {
      if (typeof window.showToast === 'function') {
        window.showToast('🔍 Scanning performer gallery for anatomical zone photos...');
      }
      const resp = await fetch(`/api/silhouette/auto-classify/${encodeURIComponent(targetSlug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await resp.json();
      if (data && (data.ok || data.success)) {
        if (!window._silhouetteZonesBySlug) window._silhouetteZonesBySlug = {};
        window._silhouetteZonesBySlug[targetSlug] = data.zones || {};
        if (localStorage.getItem('vault_sil_display_style') === 'blueprint') {
          localStorage.setItem('vault_sil_display_style', 'photo');
        }
        refreshActiveSilhouetteSections();
        if (typeof window.showToast === 'function') {
          window.showToast(`✓ Auto-classified ${data.candidateCount || 0} candidate photos across 6 anatomical zones!`);
        }
        if (typeof window.sendStudioNotification === 'function') {
          window.sendStudioNotification('Silhouette 6-Zone Sync', `Auto-classified ${data.candidateCount || 0} photos for ${targetSlug}.`);
        }
      }
    } catch (e) {
      if (typeof window.showToast === 'function') {
        window.showToast(`⚠️ Auto-classify failed: ${e.message}`);
      }
    }
  };

  window.toggleSilhouetteCalipers = function () {
    const current = localStorage.getItem('vault_sil_show_calipers') === 'true';
    localStorage.setItem('vault_sil_show_calipers', !current ? 'true' : 'false');
    if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
    refreshActiveSilhouetteSections();
  };

  window.setSilhouetteBiometricUnit = function (unit) {
    localStorage.setItem('vault_biometric_units', unit === 'imperial' ? 'imperial' : 'metric');
    if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
    refreshActiveSilhouetteSections();
  };

  window.setSilhouetteDuoMode = function (mode) {
    localStorage.setItem('vault_duo_render_mode', mode === 'overlay' ? 'overlay' : 'side-by-side');
    if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
    refreshActiveSilhouetteSections();
  };

  window.selectChemistryMatcherPartner = function (modelSlug, partnerSlug) {
    if (!window._activeChemistryPartnerByModel) {
      window._activeChemistryPartnerByModel = {};
    }
    window._activeChemistryPartnerByModel[modelSlug] = partnerSlug;
    refreshActiveSilhouetteSections();
  };

  window.toggleSilhouetteStudioCollapse = function () {
    const current = localStorage.getItem('vault_silhouette_collapsed') === 'true';
    localStorage.setItem('vault_silhouette_collapsed', !current ? 'true' : 'false');
    if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
    refreshActiveSilhouetteSections();
  };

  window.toggleSetDuoChemistryCollapse = function () {
    const current = localStorage.getItem('vault_set_duo_expanded') !== 'false';
    localStorage.setItem('vault_set_duo_expanded', current ? 'false' : 'true');
    refreshActiveSilhouetteSections();
  };

  /**
   * Synchronize Settings Modal UI inputs with current localStorage values
   */
  window.syncSilhouetteSettingsUI = function () {
    const s = getSilhouetteSettings();

    const masterChk = document.getElementById('silhouetteMasterEnableCheckbox');
    if (masterChk) masterChk.checked = s.enabled;

    const controlsWrap = document.getElementById('silhouetteSubSettingsWrap');
    if (controlsWrap) {
      controlsWrap.style.opacity = s.enabled ? '1' : '0.45';
      controlsWrap.style.pointerEvents = s.enabled ? 'auto' : 'none';
    }

    const chkSpline = document.getElementById('silShowSplineCheckbox');
    if (chkSpline) chkSpline.checked = s.showSpline;

    const chkBust = document.getElementById('silShowBustVisualizerCheckbox');
    if (chkBust) chkBust.checked = s.showBustVisualizer;

    const chkChem = document.getElementById('silShowChemistryCheckbox');
    if (chkChem) chkChem.checked = s.showChemistry;

    const chkCalipers = document.getElementById('silShowCalipersCheckbox');
    if (chkCalipers) chkCalipers.checked = s.showCalipers;

    const unitSel = document.getElementById('silDefaultUnitSelect');
    if (unitSel) unitSel.value = s.unit;

    const curveSel = document.getElementById('silBustCurveModeSelect');
    if (curveSel) curveSel.value = s.bustCurveMode;

    const styleSel = document.getElementById('silDisplayStyleSelect');
    if (styleSel) styleSel.value = s.displayStyle;

    const themeSel = document.getElementById('silColorThemeSelect');
    if (themeSel) themeSel.value = s.colorThemeKey;

    const duoSel = document.getElementById('silDuoRenderModeSelect');
    if (duoSel) duoSel.value = s.duoMode;

    const stateSel = document.getElementById('silDefaultPanelStateSelect');
    if (stateSel) stateSel.value = s.isCollapsed ? 'collapsed' : 'expanded';

    const statusBadge = document.getElementById('silhouetteSettingsStatusPill');
    if (statusBadge) {
      const activeModules = [
        s.showSpline && 'Body Shape',
        s.showBustVisualizer && 'Bust Visualizer',
        s.showChemistry && 'Chemistry Matcher'
      ].filter(Boolean);

      if (!s.enabled) {
        statusBadge.textContent = '⏸ Disabled Globally';
        statusBadge.style.color = 'var(--text-muted)';
      } else {
        statusBadge.textContent = `✓ Active (${activeModules.length}/3 Modules • ${s.colorTheme.label} • ${s.unit === 'imperial' ? 'Imperial' : 'Metric'})`;
        statusBadge.style.color = s.colorTheme.primary;
      }
    }
  };

  /**
   * Update individual Silhouette or Bust Visualizer setting from the Settings Modal UI
   */
  window.updateSilhouetteSettingFromUI = function (key, value) {
    const keyMap = {
      enabled: 'vault_silhouette_enabled',
      showSpline: 'vault_sil_show_spline',
      showBustVisualizer: 'vault_sil_show_bust',
      showChemistry: 'vault_sil_show_chemistry',
      showCalipers: 'vault_sil_show_calipers',
      unit: 'vault_biometric_units',
      bustCurveMode: 'vault_sil_bust_curve_mode',
      displayStyle: 'vault_sil_display_style',
      colorTheme: 'vault_sil_color_theme',
      duoMode: 'vault_duo_render_mode',
      panelState: 'vault_silhouette_collapsed'
    };

    const storageKey = keyMap[key];
    if (!storageKey) return;

    if (key === 'panelState') {
      localStorage.setItem(storageKey, value === 'collapsed' ? 'true' : 'false');
    } else {
      localStorage.setItem(storageKey, String(value));
    }

    window.syncSilhouetteSettingsUI();
    refreshActiveSilhouetteSections();

    if (typeof window.showToast === 'function') {
      if (key === 'enabled') {
        window.showToast(value ? '✓ Body Shape & Bust Visualizer enabled!' : 'Body Shape Studio disabled.');
      } else {
        window.showToast('✓ Body Shape & Bust Visualizer preferences updated!');
      }
    }
  };

  /**
   * Reset all Parametric Silhouette & Bust Visualizer settings to factory defaults
   */
  window.resetSilhouetteSettingsToDefault = function (silent = false) {
    localStorage.setItem('vault_silhouette_enabled', 'true');
    localStorage.setItem('vault_sil_show_spline', 'true');
    localStorage.setItem('vault_sil_show_bust', 'true');
    localStorage.setItem('vault_sil_show_chemistry', 'true');
    localStorage.setItem('vault_sil_show_calipers', 'false');
    localStorage.setItem('vault_biometric_units', 'metric');
    localStorage.setItem('vault_sil_bust_curve_mode', 'auto');
    localStorage.setItem('vault_sil_display_style', 'blueprint');
    localStorage.setItem('vault_sil_color_theme', 'cyan');
    localStorage.setItem('vault_duo_render_mode', 'side-by-side');
    localStorage.setItem('vault_silhouette_collapsed', 'false');
    window._silhouetteSimulatedCupBySlug = {};

    window.syncSilhouetteSettingsUI();
    refreshActiveSilhouetteSections();

    if (!silent && typeof window.showToast === 'function') {
      window.showToast('✓ Parametric Silhouette & Bust Visualizer restored to default settings!');
    }
  };

  /**
   * Open the Settings & Admin Portal directly to the Parametric Silhouette & Bust Visualizer card
   */
  window.openSilhouetteSettingsModal = async function () {
    if (typeof window.openSettingsModal === 'function') {
      await window.openSettingsModal('prefs');
    } else {
      window.open('/admin?tab=prefs', '_blank');
    }
  };

  window.setSimulatedThighForModel = function (modelSlug, tierKey) {
    if (!window._silhouetteSimulatedThighBySlug) window._silhouetteSimulatedThighBySlug = {};
    if (!tierKey) delete window._silhouetteSimulatedThighBySlug[modelSlug];
    else window._silhouetteSimulatedThighBySlug[modelSlug] = tierKey;
    refreshActiveSilhouetteSections();
  };

  window.toggleBodyModPin = function (modelSlug, zoneId) {
    const key = `vault_bodymod_pins_${modelSlug || 'default'}`;
    let pins = {};
    try { pins = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (_) { pins = {}; }
    const cur = pins[zoneId] || null;
    if (!cur) pins[zoneId] = 'tattoo';
    else if (cur === 'tattoo') pins[zoneId] = 'piercing';
    else delete pins[zoneId];
    try { localStorage.setItem(key, JSON.stringify(pins)); } catch (_) {}
    refreshActiveSilhouetteSections();
  };

  window.setIntimateProfileForModel = function (modelSlug, field, val) {
    const key = `vault_intimate_profile_${modelSlug || 'default'}`;
    let prof = {};
    try { prof = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (_) { prof = {}; }
    prof[field] = val;
    try { localStorage.setItem(key, JSON.stringify(prof)); } catch (_) {}
    refreshActiveSilhouetteSections();
  };

  // =========================================================================
  // 4-STEP INTERACTIVE SILHOUETTE & ANATOMICAL ZONE SETUP WIZARD
  // =========================================================================
  const WIZARD_ZONES_META = [
    { key: 'fullBodyFront', label: 'Full Body (Front)', desc: 'Standing frontal portrait for full spline & body mod map' },
    { key: 'fullBodyBack',  label: 'Full Body (Back)',  desc: 'Posterior standing or glute profile photo' },
    { key: 'bust',          label: 'Bust & Cleavage',   desc: 'Upper-body or cleavage close-up for cup projection' },
    { key: 'thighs',        label: 'Thighs & Hips',     desc: 'Pelvis-to-mid-thigh sweep & inner-gap reference' },
    { key: 'intimateResting', label: 'Intimate (Resting)', desc: 'Typical / resting close-up schematic reference' },
    { key: 'intimateSpread',  label: 'Intimate (Spread)',  desc: 'Spread close-up comparison slot' }
  ];

  window.openSilhouetteSetupWizard = async function (slug, startStep = 1, initialZone = 'fullBodyFront') {
    const model = window._silhouetteStudioCtx?.model || { slug: slug || 'default', name: slug || 'Performer' };
    const targetSlug = slug || model.slug || 'default';

    window._silWizardState = {
      slug: targetSlug,
      modelName: model.name || targetSlug,
      step: Number(startStep) || 1,
      activeZone: initialZone || 'fullBodyFront',
      candidates: []
    };

    let overlay = document.getElementById('silSetupWizardOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'silSetupWizardOverlay';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:999995;background:rgba(4,7,14,0.86);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:18px;';
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) window.closeSilhouetteSetupWizard();
      });
      document.body.appendChild(overlay);
    }
    overlay.style.display = 'flex';
    window.renderSilhouetteSetupWizardModal();

    // Fetch zones + candidate gallery photos in parallel
    try {
      const [zResp, cResp] = await Promise.all([
        fetch(`/api/silhouette/zones/${encodeURIComponent(targetSlug)}`).then(r => r.json()).catch(() => null),
        fetch(`/api/silhouette/candidates/${encodeURIComponent(targetSlug)}`).then(r => r.json()).catch(() => null)
      ]);
      if (zResp && zResp.zones) {
        if (!window._silhouetteZonesBySlug) window._silhouetteZonesBySlug = {};
        window._silhouetteZonesBySlug[targetSlug] = zResp.zones;
      }
      if (cResp && Array.isArray(cResp.candidates)) {
        window._silWizardState.candidates = cResp.candidates;
      }
      window.renderSilhouetteSetupWizardModal();
    } catch (_) {}
  };

  window.closeSilhouetteSetupWizard = function () {
    const overlay = document.getElementById('silSetupWizardOverlay');
    if (overlay) overlay.style.display = 'none';
    refreshActiveSilhouetteSections();
  };

  window.setSilWizardStep = function (step) {
    if (!window._silWizardState) return;
    window._silWizardState.step = Math.max(1, Math.min(4, Number(step) || 1));
    window.renderSilhouetteSetupWizardModal();
  };

  window.setSilWizardActiveZone = function (zoneKey) {
    if (!window._silWizardState) return;
    window._silWizardState.activeZone = zoneKey;
    window.renderSilhouetteSetupWizardModal();
  };

  window.assignSilWizardCandidatePhoto = async function (imageUrl) {
    const st = window._silWizardState;
    if (!st) return;
    await window.pinPhotoToSilhouetteZone(st.slug, st.activeZone, imageUrl);
    // Advance to next unassigned zone if available
    const zones = window._silhouetteZonesBySlug?.[st.slug] || {};
    const nextEmpty = WIZARD_ZONES_META.find(z => !zones[z.key]?.imageUrl);
    if (nextEmpty) {
      st.activeZone = nextEmpty.key;
    }
    window.renderSilhouetteSetupWizardModal();
  };

  window.runSilWizardAutoClassify = async function () {
    const st = window._silWizardState;
    if (!st) return;
    await window.autoClassifySilhouettePhotos(st.slug);
    window.renderSilhouetteSetupWizardModal();
  };

  window.renderSilhouetteSetupWizardModal = function () {
    const overlay = document.getElementById('silSetupWizardOverlay');
    const st = window._silWizardState;
    if (!overlay || !st) return;

    const settings = getSilhouetteSettings();
    const model = window._silhouetteStudioCtx?.model || { slug: st.slug, name: st.modelName };
    const bio = parseModelBiometrics(model);
    const thighMetrics = resolveThighMetrics(bio, model);
    const intimateProf = resolveIntimateProfile(model);
    const bodyModState = resolveBodyModPins(model);
    const zones = window._silhouetteZonesBySlug?.[st.slug] || {};

    const steps = [
      { n: 1, title: '1. Engine & Theme' },
      { n: 2, title: '2. 6-Zone Photos' },
      { n: 3, title: '3. Anatomy & Styling' },
      { n: 4, title: '4. Tattoos & Piercings' }
    ];

    let bodyHtml = '';
    if (st.step === 1) {
      bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:16px;">
          <div>
            <div style="font-size:12px;font-weight:700;color:#94a3b8;text-transform:uppercase;margin-bottom:8px;">Display Rendering Mode</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
              ${[
                { k: 'blueprint', icon: '📐', title: 'Vector Blueprint', desc: 'Pure parametric SVG spline schematics & calipers' },
                { k: 'photo', icon: '🖼️', title: 'Photo + Calipers', desc: 'Real anatomical zone photography with SVG measurement overlays' },
                { k: 'edge', icon: '✨', title: 'Sobel Edge Blueprint', desc: 'Live HTML5 Canvas Sobel edge-traced neon blueprint from real photos' }
              ].map(m => {
                const act = settings.displayStyle === m.k;
                return `
                  <button type="button" onclick="setSilhouetteDisplayStyle('${m.k}');renderSilhouetteSetupWizardModal();"
                    style="text-align:left;padding:12px;border-radius:10px;cursor:pointer;background:${act ? 'rgba(0,229,255,0.14)' : 'rgba(15,23,42,0.75)'};border:1px solid ${act ? '#00e5ff' : 'rgba(148,163,184,0.22)'};color:#f8fafc;">
                    <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${m.icon} ${m.title}</div>
                    <div style="font-size:11.5px;color:#94a3b8;line-height:1.35;">${m.desc}</div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
            <div>
              <div style="font-size:12px;font-weight:700;color:#94a3b8;text-transform:uppercase;margin-bottom:8px;">Neon Color Theme</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${Object.values(SILHOUETTE_COLOR_THEMES).map(t => {
                  const act = settings.colorThemeKey === t.key;
                  return `
                    <button type="button" onclick="updateSilhouetteSettingFromUI('colorTheme','${t.key}');renderSilhouetteSetupWizardModal();"
                      style="padding:7px 11px;border-radius:8px;cursor:pointer;font-size:12px;font-weight:600;background:${act ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.7)'};border:1px solid ${act ? t.primary : 'rgba(148,163,184,0.25)'};color:${t.primary};">
                      ● ${escapeAttr(t.label)}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div>
              <div style="font-size:12px;font-weight:700;color:#94a3b8;text-transform:uppercase;margin-bottom:8px;">Units &amp; Caliper Overlay</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="sil-photo-pin-btn" style="padding:7px 12px;font-size:12px;${settings.unit === 'metric' ? 'background:rgba(0,229,255,0.25);border-color:#00e5ff;' : ''}" onclick="setSilhouetteBiometricUnit('metric');renderSilhouetteSetupWizardModal();">Metric (cm / kg)</button>
                <button type="button" class="sil-photo-pin-btn" style="padding:7px 12px;font-size:12px;${settings.unit === 'imperial' ? 'background:rgba(0,229,255,0.25);border-color:#00e5ff;' : ''}" onclick="setSilhouetteBiometricUnit('imperial');renderSilhouetteSetupWizardModal();">Imperial (in / lbs)</button>
                <button type="button" class="sil-photo-pin-btn" style="padding:7px 12px;font-size:12px;${settings.showCalipers ? 'background:rgba(251,191,36,0.25);border-color:#fbbf24;color:#fde68a;' : ''}" onclick="toggleSilhouetteCalipers();renderSilhouetteSetupWizardModal();">📏 Calipers: ${settings.showCalipers ? 'ON' : 'OFF'}</button>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (st.step === 2) {
      const curZoneMeta = WIZARD_ZONES_META.find(z => z.key === st.activeZone) || WIZARD_ZONES_META[0];
      const curZoneEntry = zones[curZoneMeta.key] || null;
      bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
            <div style="font-size:12.5px;color:#cbd5e1;">
              Select an anatomical slot below, then click any gallery photo (or click <strong>🔍 Auto-Classify All 6 Zones</strong>).
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="sil-photo-pin-btn" style="padding:6px 12px;font-size:12px;" onclick="runSilWizardAutoClassify()">🔍 Auto-Classify All 6 Zones</button>
              <button type="button" class="sil-photo-pin-btn" style="padding:6px 12px;font-size:12px;" onclick="promptPinSilhouetteZonePhoto('${escapeAttr(st.slug)}','${escapeAttr(curZoneMeta.key)}','${escapeAttr(curZoneMeta.label)}').then(()=>renderSilhouetteSetupWizardModal())">🔗 Custom URL</button>
              ${curZoneEntry?.imageUrl ? `<button type="button" class="sil-photo-pin-btn" style="padding:6px 12px;font-size:12px;color:#fda4af;border-color:rgba(251,113,133,0.4);" onclick="assignSilWizardCandidatePhoto(null)">🗑️ Clear Slot</button>` : ''}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;">
            ${WIZARD_ZONES_META.map(z => {
              const entry = zones[z.key];
              const isSel = st.activeZone === z.key;
              return `
                <button type="button" onclick="setSilWizardActiveZone('${z.key}')"
                  style="display:flex;flex-direction:column;align-items:center;padding:8px;border-radius:10px;cursor:pointer;background:${isSel ? 'rgba(0,229,255,0.16)' : 'rgba(15,23,42,0.75)'};border:2px solid ${isSel ? '#00e5ff' : (entry?.imageUrl ? 'rgba(52,211,153,0.45)' : 'rgba(148,163,184,0.2)')};color:#f8fafc;text-align:center;">
                  <div style="width:100%;height:74px;border-radius:6px;background:#05070d;overflow:hidden;display:flex;align-items:center;justify-content:center;margin-bottom:6px;border:1px solid rgba(148,163,184,0.15);">
                    ${entry?.imageUrl
                      ? `<img src="${escapeAttr(entry.imageUrl)}" style="width:100%;height:100%;object-fit:cover;"/>`
                      : `<span style="font-size:10px;color:#64748b;">Unassigned</span>`}
                  </div>
                  <div style="font-size:11px;font-weight:700;line-height:1.2;">${escapeAttr(z.label)}</div>
                  <div style="font-size:9.5px;color:${entry?.imageUrl ? '#34d399' : '#94a3b8'};margin-top:2px;">${entry?.imageUrl ? '✓ Pinned' : 'Click to assign'}</div>
                </button>
              `;
            }).join('')}
          </div>

          <div style="background:rgba(15,23,42,0.65);border:1px solid rgba(148,163,184,0.18);border-radius:10px;padding:10px;">
            <div style="font-size:11.5px;font-weight:700;color:#67e8f9;margin-bottom:8px;">
              Assigning to: ${escapeAttr(curZoneMeta.label)} — <span style="font-weight:400;color:#94a3b8;">${escapeAttr(curZoneMeta.desc)}</span>
            </div>
            ${st.candidates.length === 0 ? `
              <div style="padding:18px;text-align:center;color:#94a3b8;font-size:12px;">
                No gallery photos found in database for this performer. Use <strong>🔗 Custom URL</strong> or pin from any photo lightbox.
              </div>
            ` : `
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px;max-height:210px;overflow-y:auto;padding-right:4px;">
                ${st.candidates.map(c => {
                  const isCur = curZoneEntry?.imageUrl === c.url;
                  return `
                    <button type="button" onclick="assignSilWizardCandidatePhoto('${escapeAttr(c.url)}')" title="${escapeAttr(c.label)}"
                      style="padding:3px;border-radius:8px;cursor:pointer;background:${isCur ? 'rgba(0,229,255,0.25)' : 'rgba(5,7,13,0.8)'};border:2px solid ${isCur ? '#00e5ff' : 'rgba(148,163,184,0.2)'};overflow:hidden;">
                      <img src="${escapeAttr(c.url)}" style="width:100%;height:78px;object-fit:cover;border-radius:5px;display:block;"/>
                      <div style="font-size:9.5px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px;">${escapeAttr(c.label)}</div>
                    </button>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </div>
      `;
    } else if (st.step === 3) {
      bodyHtml = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <div style="background:rgba(15,23,42,0.65);border:1px solid rgba(148,163,184,0.18);border-radius:10px;padding:12px;">
            <div style="font-size:12px;font-weight:700;color:#67e8f9;margin-bottom:8px;">👙 Bust Cup &amp; Slope Profile</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
              <button type="button" class="bust-cup-pill ${!bio.isSimulatedCup ? 'active' : ''}" onclick="setSimulatedCupForModel('${escapeAttr(st.slug)}',null);renderSilhouetteSetupWizardModal();">Actual (${bio.naturalCupLetter}★)</button>
              ${['A', 'B', 'C', 'D', 'DD', 'F'].map(c => `
                <button type="button" class="bust-cup-pill ${bio.cupLetter === c && bio.isSimulatedCup ? 'active' : ''}" onclick="setSimulatedCupForModel('${escapeAttr(st.slug)}','${c}');renderSilhouetteSetupWizardModal();">${c}-Cup</button>
              `).join('')}
            </div>
            <div style="display:flex;gap:6px;">
              ${[
                { k: 'auto', l: 'Auto Slope' },
                { k: 'natural', l: 'Teardrop' },
                { k: 'enhanced', l: 'Enhanced Upper-Pole' }
              ].map(m => `
                <button type="button" class="bust-slope-pill ${settings.bustCurveMode === m.k ? 'active' : ''}" onclick="updateSilhouetteSettingFromUI('bustCurveMode','${m.k}');renderSilhouetteSetupWizardModal();">${m.l}</button>
              `).join('')}
            </div>
          </div>

          <div style="background:rgba(15,23,42,0.65);border:1px solid rgba(148,163,184,0.18);border-radius:10px;padding:12px;">
            <div style="font-size:12px;font-weight:700;color:#67e8f9;margin-bottom:8px;">🦵 Thigh Contour &amp; Inner-Gap Tier</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              <button type="button" class="bust-cup-pill ${!thighMetrics.isSimulated ? 'active' : ''}" onclick="setSimulatedThighForModel('${escapeAttr(st.slug)}',null);renderSilhouetteSetupWizardModal();">Auto (${escapeAttr(THIGH_TIERS[thighMetrics.autoKey].label.split(' ')[0])}★)</button>
              ${Object.values(THIGH_TIERS).map(t => `
                <button type="button" class="bust-cup-pill ${thighMetrics.activeKey === t.key && thighMetrics.isSimulated ? 'active' : ''}" onclick="setSimulatedThighForModel('${escapeAttr(st.slug)}','${t.key}');renderSilhouetteSetupWizardModal();">${escapeAttr(t.label)}</button>
              `).join('')}
            </div>
          </div>

          <div style="grid-column:1 / -1;background:rgba(15,23,42,0.65);border:1px solid rgba(148,163,184,0.18);border-radius:10px;padding:12px;">
            <div style="font-size:12px;font-weight:700;color:#67e8f9;margin-bottom:8px;">🌸 Intimate Contour &amp; Grooming Classification</div>
            <div style="display:flex;flex-wrap:wrap;gap:14px;">
              <div>
                <span style="font-size:11px;color:#94a3b8;margin-right:6px;">Grooming Style:</span>
                ${[
                  { k: 'smooth', l: 'Smooth' },
                  { k: 'strip', l: 'Landing Strip' },
                  { k: 'triangle', l: 'Triangle' },
                  { k: 'natural', l: 'Natural' }
                ].map(g => `
                  <button type="button" class="bust-cup-pill ${intimateProf.grooming === g.k ? 'active' : ''}" onclick="setIntimateProfileForModel('${escapeAttr(st.slug)}','grooming','${g.k}');renderSilhouetteSetupWizardModal();">${g.l}</button>
                `).join('')}
              </div>
              <div>
                <span style="font-size:11px;color:#94a3b8;margin-right:6px;">Labia / Contour Symmetry:</span>
                ${[
                  { k: 'minimalist', l: 'Minimalist' },
                  { k: 'balanced', l: 'Balanced' },
                  { k: 'prominent', l: 'Prominent' }
                ].map(c => `
                  <button type="button" class="bust-cup-pill ${intimateProf.contour === c.k ? 'active' : ''}" onclick="setIntimateProfileForModel('${escapeAttr(st.slug)}','contour','${c.k}');renderSilhouetteSetupWizardModal();">${c.l}</button>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (st.step === 4) {
      bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div style="font-size:12.5px;color:#cbd5e1;">
            Click any anatomical region below to cycle through <strong>🖋️ Tattoo</strong> → <strong>💎 Piercing</strong> → <strong>Off</strong> for <strong>${escapeAttr(st.modelName)}</strong> (${bodyModState.active.length} active pins).
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
            ${BODY_MOD_ZONES.map(z => {
              const match = bodyModState.active.find(a => a.id === z.id);
              const isPiercing = match && match.kind === 'piercing';
              const isTattoo = match && match.kind === 'tattoo';
              return `
                <button type="button" onclick="toggleBodyModPin('${escapeAttr(st.slug)}','${z.id}');renderSilhouetteSetupWizardModal();"
                  style="padding:10px 12px;border-radius:10px;cursor:pointer;text-align:left;display:flex;align-items:center;justify-content:space-between;background:${isPiercing ? 'rgba(251,191,36,0.16)' : (isTattoo ? 'rgba(251,113,133,0.16)' : 'rgba(15,23,42,0.75)')};border:1px solid ${isPiercing ? '#fbbf24' : (isTattoo ? '#fb7185' : 'rgba(148,163,184,0.22)')};color:#f8fafc;">
                  <span style="font-size:12px;font-weight:600;">${escapeAttr(z.label)}</span>
                  <span style="font-size:11px;font-weight:700;color:${isPiercing ? '#fde047' : (isTattoo ? '#fda4af' : '#64748b')};">
                    ${isPiercing ? '💎 Piercing' : (isTattoo ? '🖋️ Tattoo' : 'Off')}
                  </span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    overlay.innerHTML = `
      <div style="width:100%;max-width:780px;background:linear-gradient(165deg,#0b1120 0%,#070b14 100%);border:1px solid rgba(0,229,255,0.35);border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,0.75);overflow:hidden;color:#f8fafc;font-family:inherit;">
        <div style="padding:16px 20px;border-bottom:1px solid rgba(148,163,184,0.16);display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-size:10.5px;font-weight:700;letter-spacing:0.12em;color:#00e5ff;text-transform:uppercase;">BIOMETRIC SILHOUETTE &amp; ANATOMICAL ZONE WIZARD</div>
            <h3 style="margin:3px 0 0;font-size:18px;font-weight:800;">🧙 Silhouette Setup Wizard — ${escapeAttr(st.modelName)}</h3>
          </div>
          <button type="button" onclick="closeSilhouetteSetupWizard()" style="background:transparent;border:1px solid rgba(148,163,184,0.3);color:#cbd5e1;border-radius:8px;padding:5px 10px;cursor:pointer;font-size:13px;">✕</button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid rgba(148,163,184,0.15);background:rgba(15,23,42,0.5);">
          ${steps.map(s => `
            <button type="button" onclick="setSilWizardStep(${s.n})"
              style="padding:10px 8px;border:none;border-bottom:2px solid ${st.step === s.n ? '#00e5ff' : 'transparent'};background:${st.step === s.n ? 'rgba(0,229,255,0.1)' : 'transparent'};color:${st.step === s.n ? '#67e8f9' : '#94a3b8'};font-size:12px;font-weight:700;cursor:pointer;">
              ${s.title}
            </button>
          `).join('')}
        </div>

        <div style="padding:18px 20px;min-height:290px;">
          ${bodyHtml}
        </div>

        <div style="padding:13px 20px;border-top:1px solid rgba(148,163,184,0.16);background:rgba(15,23,42,0.65);display:flex;align-items:center;justify-content:space-between;">
          <button type="button" class="sil-photo-pin-btn" style="padding:7px 14px;font-size:12px;${st.step <= 1 ? 'visibility:hidden;' : ''}" onclick="setSilWizardStep(${st.step - 1})">← Previous</button>
          <div style="font-size:11.5px;color:#94a3b8;">Step ${st.step} of 4</div>
          ${st.step < 4
            ? `<button type="button" class="sil-photo-pin-btn" style="padding:7px 16px;font-size:12px;background:rgba(0,229,255,0.22);border-color:#00e5ff;color:#fff;" onclick="setSilWizardStep(${st.step + 1})">Next Step →</button>`
            : `<button type="button" class="sil-photo-pin-btn" style="padding:7px 18px;font-size:12px;background:rgba(52,211,153,0.25);border-color:#34d399;color:#ecfdf5;" onclick="closeSilhouetteSetupWizard()">✓ Finish &amp; Apply</button>`
          }
        </div>
      </div>
    `;
  };

  window.SilhouetteEngine = {
    getSilhouetteSettings,
    parseModelBiometrics,
    computeVaultAverages,
    renderParametricSilhouetteSvg,
    renderBustSizeVisualizerSvg,
    renderThighContourVisualizerSvg,
    renderBodyModMapSvg,
    renderIntimateContourSvg,
    renderChemistryMatcherSvg,
    renderModelSilhouetteStudioHtml,
    renderSetDuoChemistryWidgetHtml,
    syncSilhouetteSettingsUI: window.syncSilhouetteSettingsUI,
    openSilhouetteSetupWizard: window.openSilhouetteSetupWizard
  };
})();
