/**
 * Studio Archive — Theme Engine (Fluent Dark/Light/System), Date/Clip Formatters & UI Preferences
 * Extracted from core/client/js/app.js for modular maintainability.
 */

window.setScrubberMode = function(mode) {
  state.scrubberMode = mode;
  localStorage.setItem('vault_scrubber_mode', mode);
  window.syncScrubberModeUI();
  const labelMap = {
    both: 'Both Photos & Videos',
    videos: 'Video Releases Only',
    photos: 'Photo Sets Only',
    disabled: 'Scrubber Disabled'
  };
  showToast(`Card hover scrubber set to: ${labelMap[mode] || mode}! ✓`);
  const main = document.getElementById('appMain');
  if (main && typeof handleRoute === 'function') {
    handleRoute();
  }
};

window.syncScrubberModeUI = function() {
  const current = state.scrubberMode || 'both';
  const modes = ['both', 'videos', 'photos', 'disabled'];
  modes.forEach(m => {
    const capitalized = m.charAt(0).toUpperCase() + m.slice(1);
    const el = document.getElementById(`scrubberOpt${capitalized}`);
    if (el) {
      el.classList.toggle('active', current === m);
    }
  });
};

window.setScrubberSteps = function(steps) {
  const num = parseInt(steps, 10);
  const validSteps = [4, 5, 10, 20];
  const newSteps = validSteps.includes(num) ? num : 10;
  state.scrubberSteps = newSteps;
  localStorage.setItem('vault_scrubber_steps', String(newSteps));
  window.syncScrubberStepsUI();
  const stepPct = Math.round(100 / newSteps);
  showToast(`Card hover scrubber step set to: ${stepPct}% (${newSteps} columns/frames)! ✓`);
  const main = document.getElementById('appMain');
  if (main && typeof handleRoute === 'function') {
    handleRoute();
  }
};

window.syncScrubberStepsUI = function() {
  const current = parseInt(state.scrubberSteps, 10) || 10;
  [4, 5, 10, 20].forEach(s => {
    const card = document.getElementById(`scrubberStepOpt${s}`);
    if (card) {
      card.classList.toggle('active', current === s);
    }
  });
};

window.resetUiPreferencesToDefault = function() {
  window.setGalleryTheme('theme-nexora');
  window.setGalleryDateFormat('MMM D, YYYY');
  window.setScrubberMode('both');
  window.setScrubberSteps(10);
  if (typeof window.resetSilhouetteSettingsToDefault === 'function') window.resetSilhouetteSettingsToDefault(true);
  if (typeof window.resetMilestonesSettingsToDefault === 'function') window.resetMilestonesSettingsToDefault(true);
  if (typeof window.resetAgeGateSettingsToDefault === 'function') window.resetAgeGateSettingsToDefault();
  if (typeof window.toggleZeroCropOverhaul === 'function') window.toggleZeroCropOverhaul(true);
  if (typeof window.setHeroBannerStyle === 'function') window.setHeroBannerStyle('showcase');
  if (typeof window.setVipBackdropStyle === 'function') window.setVipBackdropStyle('mosaic');
  if (typeof window.toggleStaggerAnimations === 'function') window.toggleStaggerAnimations(true);
  if (typeof window.toggleUpcomingEnabled === 'function') window.toggleUpcomingEnabled(true);
  if (typeof window.syncBannerPrefsUI === 'function') window.syncBannerPrefsUI();
  if (typeof window.syncStaggerAnimUI === 'function') window.syncStaggerAnimUI();
  if (typeof window.syncScrubberModeUI === 'function') window.syncScrubberModeUI();
  if (typeof window.syncScrubberStepsUI === 'function') window.syncScrubberStepsUI();
  if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
  if (typeof window.syncUpcomingPrefsUI === 'function') window.syncUpcomingPrefsUI();
  if (window.DynamicPortraits && typeof window.DynamicPortraits.resetConfig === 'function') window.DynamicPortraits.resetConfig();
  showToast('Display & motion preferences restored to defaults! ✓');
};

window.setGalleryDateFormat = function(newFormat) {
  state.dateFormat = newFormat;
  localStorage.setItem('vault_date_format', newFormat);
  showToast(`Date format set to ${newFormat}! ✓`);
  updateDateFormatPreview();

  // Re-render current page dynamically
  const main = document.getElementById('appMain');
  if (main) {
    const hash = window.location.hash || '#/';
    window.location.hash = '';
    window.location.hash = hash;
  }
};

function updateDateFormatPreview() {
  const sel = document.getElementById('dateFormatSelect');
  if (sel) sel.value = state.dateFormat;
  const prevRel = document.getElementById('previewReleaseDate');
  const prevBirth = document.getElementById('previewBirthdate');
  if (prevRel) prevRel.textContent = formatDate('2026-02-03');
  if (prevBirth) prevBirth.textContent = formatDate('1997-08-30');
  updateThemePickerState();
}

window.setClipLabelFormat = function(newFormat) {
  state.clipLabelFormat = newFormat;
  localStorage.setItem('vault_clip_label_format', newFormat);
  updateClipFormatPreview();
  const labelMap = {
    'scene_clip': 'Scene 1 Clip 1 (Hierarchical Scene & Clip)',
    'scene_part': 'Scene 1 • Part 1 (Hierarchical Scene & Part)',
    'clip_num': 'Clip 1, Clip 2 (Clean Clip Only)',
    'clip_pad': 'Clip #01, Clip #02 (Padded Clip Only)',
    'part_num': 'Part 1, Part 2 (Progressive Part Only)',
    'part_pad': 'Part #01, Part #02 (Padded Part Only)',
    'chapter_num': 'Chapter 1, Chapter 2 (Cinema Chapter Style)',
    'decimal': 'Scene 1.1, Scene 1.2 (Decimal Sub-Index)'
  };
  showToast(`✓ Video Clip format set to: ${labelMap[newFormat] || newFormat}`);

  // Dynamically re-render set detail or player if currently viewed
  if (window.location.hash.startsWith('#/sets/')) {
    const slug = window.location.hash.replace('#/sets/', '').split('?')[0];
    const setContent = document.getElementById('setContent');
    if (setContent && slug) {
      renderSetDetail(setContent, slug);
    }
  }
};

function updateClipFormatPreview() {
  const fmt = state.clipLabelFormat || localStorage.getItem('vault_clip_label_format') || 'scene_clip';
  const sel = document.getElementById('clipLabelFormatSelect');
  if (sel) sel.value = fmt;
  const b1 = document.getElementById('previewClipBadge1');
  const b2 = document.getElementById('previewClipBadge2');
  const b3 = document.getElementById('previewClipBadge3');
  if (b1) b1.textContent = formatClipLabel(1, 1, 3, fmt);
  if (b2) b2.textContent = formatClipLabel(1, 2, 3, fmt);
  if (b3) b3.textContent = formatClipLabel(1, 3, 3, fmt);
}
window.updateClipFormatPreview = updateClipFormatPreview;

// Multi-Theme Controller
const THEMES = [
  { key: 'theme-fluent-dark', name: 'Fluent Dark', icon: '🪟', desc: 'Windows 11 Mica/Acrylic dark slate & steel blue' },
  { key: 'theme-fluent-light', name: 'Fluent Light', icon: '🌤️', desc: 'Windows 11 Mica/Acrylic crisp light & cobalt' },
  { key: 'theme-fluent-system', name: 'Fluent System', icon: '💻', desc: 'Follows OS dark/light preference automatically' },
  { key: 'theme-nexora', name: 'Nexora Dark', icon: '🔮', desc: 'Midnight indigo & neon violet' },
  { key: 'theme-gold', name: 'Gold Luxury', icon: '👑', desc: 'Obsidian & champagne gold' },
  { key: 'theme-light', name: 'Minimal Studio Light', icon: '☀️', desc: 'Porcelain white & amber' },
  { key: 'theme-ruby', name: 'Ruby Velvet', icon: '🍷', desc: 'Burgundy & velvet rose' },
  { key: 'theme-cyber', name: 'Cyber Obsidian', icon: '⚡', desc: 'Pitch black & laser cyan' },
  { key: 'theme-emerald', name: 'Emerald Matrix', icon: '💎', desc: 'Variation 2 · Imperial jade & obsidian' },
  { key: 'theme-sapphire', name: 'Sapphire Abyss', icon: '🌊', desc: 'Variation 3 · Oceanic midnight & cobalt' }
];

let _fluentSystemMediaQuery = null;

function resolveFluentSystemIsDark() {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true;
  } catch (_) {
    return true;
  }
}

function initTheme() {
  if (!localStorage.getItem('vault_fluent_default_v1')) {
    localStorage.setItem('vault_theme', 'theme-fluent-dark');
    localStorage.setItem('vault_fluent_default_v1', '1');
  }
  const currentTheme = localStorage.getItem('vault_theme') || 'theme-fluent-dark';
  state.theme = currentTheme;
  applyThemeToBody(currentTheme);

  try {
    if (!_fluentSystemMediaQuery && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      _fluentSystemMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const onSchemeChange = () => {
        if (state.theme === 'theme-fluent-system') applyThemeToBody('theme-fluent-system');
      };
      if (typeof _fluentSystemMediaQuery.addEventListener === 'function') {
        _fluentSystemMediaQuery.addEventListener('change', onSchemeChange);
      } else if (typeof _fluentSystemMediaQuery.addListener === 'function') {
        _fluentSystemMediaQuery.addListener(onSchemeChange);
      }
    }
  } catch (_) {}
}

function applyThemeToBody(themeKey) {
  const safeTheme = THEMES.some(t => t.key === themeKey) ? themeKey : 'theme-fluent-dark';
  document.body.classList.remove(
    'theme-fluent-dark',
    'theme-fluent-light',
    'theme-fluent-system',
    'fluent-light-resolved',
    'theme-nexora',
    'theme-gold',
    'theme-light',
    'theme-ruby',
    'theme-cyber',
    'theme-emerald',
    'theme-sapphire',
    'dark-theme'
  );
  document.body.classList.add(safeTheme);

  const isLightMode = safeTheme === 'theme-light'
    || safeTheme === 'theme-fluent-light'
    || (safeTheme === 'theme-fluent-system' && !resolveFluentSystemIsDark());

  if (isLightMode) {
    if (safeTheme === 'theme-fluent-system') {
      document.body.classList.add('fluent-light-resolved');
    }
    document.documentElement.setAttribute('data-color-scheme', 'light');
  } else {
    document.body.classList.add('dark-theme');
    document.documentElement.setAttribute('data-color-scheme', 'dark');
  }

  // Update header button icon & label
  const themeObj = THEMES.find(t => t.key === safeTheme) || THEMES[0];
  const iconSpan = document.getElementById('themeToggleIcon');
  const textSpan = document.getElementById('themeToggleText');
  const sidebarThemeLbl = document.getElementById('settingsSidebarThemeLabel');
  if (iconSpan) iconSpan.textContent = themeObj.icon;
  if (textSpan) textSpan.textContent = safeTheme.startsWith('theme-fluent') ? 'Fluent' : themeObj.name.split(' ')[0];
  if (sidebarThemeLbl) sidebarThemeLbl.textContent = `${themeObj.icon} ${themeObj.name}`;

  updateThemePickerState();
}

window.setGalleryTheme = function(themeKey) {
  state.theme = themeKey;
  localStorage.setItem('vault_theme', themeKey);
  applyThemeToBody(themeKey);
  const themeObj = THEMES.find(t => t.key === themeKey) || THEMES[0];
  showToast(`Theme switched to ${themeObj.name}! ✓`);
};

window.cycleGalleryTheme = function() {
  const currentIdx = THEMES.findIndex(t => t.key === state.theme);
  const nextIdx = (currentIdx + 1) % THEMES.length;
  const nextTheme = THEMES[nextIdx].key;
  window.setGalleryTheme(nextTheme);
};

function updateThemePickerState() {
  const currentTheme = state.theme || 'theme-nexora';
  const cards = document.querySelectorAll('.theme-card-option');
  cards.forEach(card => card.classList.remove('active'));

  const optNexora = document.getElementById('themeOptNexora');
  const optGold = document.getElementById('themeOptGold');
  const optLight = document.getElementById('themeOptLight');
  const optRuby = document.getElementById('themeOptRuby');
  const optCyber = document.getElementById('themeOptCyber');
  const optEmerald = document.getElementById('themeOptEmerald');
  const optSapphire = document.getElementById('themeOptSapphire');

  if (currentTheme === 'theme-nexora' && optNexora) optNexora.classList.add('active');
  else if (currentTheme === 'theme-light' && optLight) optLight.classList.add('active');
  else if (currentTheme === 'theme-ruby' && optRuby) optRuby.classList.add('active');
  else if (currentTheme === 'theme-cyber' && optCyber) optCyber.classList.add('active');
  else if (currentTheme === 'theme-emerald' && optEmerald) optEmerald.classList.add('active');
  else if (currentTheme === 'theme-sapphire' && optSapphire) optSapphire.classList.add('active');
  else if (optGold) optGold.classList.add('active');
}

// Initial theme & motion application
try {
  initTheme();
  if (typeof window.syncStaggerAnimUI === 'function') window.syncStaggerAnimUI();
} catch (e) {}
