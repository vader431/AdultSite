/**
 * Country Master Dataset & Flag Utilities
 * Provides comprehensive country definitions, flags, and dropdown helpers.
 */

const COUNTRIES_LIST = [
  { code: 'INT', name: 'International', flag: '🌍', synonyms: ['Global', 'Worldwide', 'Unknown', 'Various'] },
  { code: 'US', name: 'United States', flag: '🇺🇸', synonyms: ['USA', 'America', 'U.S.', 'U.S.A.'] },
  { code: 'CZ', name: 'Czech Republic', flag: '🇨🇿', synonyms: ['Czechia'] },
  { code: 'FR', name: 'France', flag: '🇫🇷', synonyms: ['French'] },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', synonyms: ['UK', 'Great Britain', 'England', 'Britain', 'Scotland', 'Wales'] },
  { code: 'LV', name: 'Latvia', flag: '🇱🇻', synonyms: [] },
  { code: 'RU', name: 'Russia', flag: '🇷🇺', synonyms: ['Russian Federation'] },
  { code: 'UA', name: 'Ukraine', flag: '🇺🇦', synonyms: [] },
  { code: 'DE', name: 'Germany', flag: '🇩🇪', synonyms: ['Deutschland'] },
  { code: 'ES', name: 'Spain', flag: '🇪🇸', synonyms: ['España'] },
  { code: 'IT', name: 'Italy', flag: '🇮🇹', synonyms: ['Italia'] },
  { code: 'HU', name: 'Hungary', flag: '🇭🇺', synonyms: ['Magyarorszag'] },
  { code: 'PL', name: 'Poland', flag: '🇵🇱', synonyms: ['Polska'] },
  { code: 'RO', name: 'Romania', flag: '🇷🇴', synonyms: [] },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', synonyms: [] },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', synonyms: ['Aussie'] },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷', synonyms: ['Brasil'] },
  { code: 'CO', name: 'Colombia', flag: '🇨🇴', synonyms: [] },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽', synonyms: ['Mejico'] },
  { code: 'AR', name: 'Argentina', flag: '🇦🇷', synonyms: [] },
  { code: 'JP', name: 'Japan', flag: '🇯🇵', synonyms: ['Nippon'] },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷', synonyms: ['Korea'] },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱', synonyms: ['Holland'] },
  { code: 'BE', name: 'Belgium', flag: '🇧🇪', synonyms: [] },
  { code: 'SE', name: 'Sweden', flag: '🇸🇪', synonyms: ['Sverige'] },
  { code: 'NO', name: 'Norway', flag: '🇳🇴', synonyms: ['Norge'] },
  { code: 'DK', name: 'Denmark', flag: '🇩🇰', synonyms: ['Danmark'] },
  { code: 'FI', name: 'Finland', flag: '🇫🇮', synonyms: ['Suomi'] },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭', synonyms: ['Swiss'] },
  { code: 'AT', name: 'Austria', flag: '🇦🇹', synonyms: ['Österreich'] },
  { code: 'GR', name: 'Greece', flag: '🇬🇷', synonyms: ['Hellas'] },
  { code: 'PT', name: 'Portugal', flag: '🇵🇹', synonyms: [] },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪', synonyms: ['Eire'] },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿', synonyms: [] },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦', synonyms: [] },
  { code: 'IL', name: 'Israel', flag: '🇮🇱', synonyms: [] },
  { code: 'TR', name: 'Turkey', flag: '🇹🇷', synonyms: ['Türkiye'] },
  { code: 'TH', name: 'Thailand', flag: '🇹🇭', synonyms: [] },
  { code: 'PH', name: 'Philippines', flag: '🇵🇭', synonyms: [] },
  { code: 'VN', name: 'Viet Nam', flag: '🇻🇳', synonyms: ['Vietnam'] },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', synonyms: [] },
  { code: 'MY', name: 'Malaysia', flag: '🇲🇾', synonyms: [] },
  { code: 'ID', name: 'Indonesia', flag: '🇮🇩', synonyms: [] },
  { code: 'CG', name: 'Congo', flag: '🇨🇬', synonyms: ['Republic of the Congo', 'DR Congo', 'Democratic Republic of the Congo'] },
  { code: 'SV', name: 'El Salvador', flag: '🇸🇻', synonyms: ['Salvador'] },
  { code: 'HN', name: 'Honduras', flag: '🇭🇳', synonyms: [] },
  { code: 'KE', name: 'Kenya', flag: '🇰🇪', synonyms: [] },
  { code: 'CL', name: 'Chile', flag: '🇨🇱', synonyms: [] },
  { code: 'PE', name: 'Peru', flag: '🇵🇪', synonyms: [] },
  { code: 'VE', name: 'Venezuela', flag: '🇻🇪', synonyms: [] },
  { code: 'CU', name: 'Cuba', flag: '🇨🇺', synonyms: [] },
  { code: 'DO', name: 'Dominican Republic', flag: '🇩🇴', synonyms: [] },
  { code: 'PR', name: 'Puerto Rico', flag: '🇵🇷', synonyms: [] },
  { code: 'CR', name: 'Costa Rica', flag: '🇨🇷', synonyms: [] },
  { code: 'PA', name: 'Panama', flag: '🇵🇦', synonyms: [] },
  { code: 'BG', name: 'Bulgaria', flag: '🇧🇬', synonyms: [] },
  { code: 'HR', name: 'Croatia', flag: '🇭🇷', synonyms: ['Hrvatska'] },
  { code: 'RS', name: 'Serbia', flag: '🇷🇸', synonyms: ['Srbija'] },
  { code: 'SK', name: 'Slovakia', flag: '🇸🇰', synonyms: ['Slovensko'] },
  { code: 'SI', name: 'Slovenia', flag: '🇸🇮', synonyms: [] },
  { code: 'BY', name: 'Belarus', flag: '🇧🇾', synonyms: [] },
  { code: 'MD', name: 'Moldova', flag: '🇲🇩', synonyms: ['Moldavia'] },
  { code: 'LT', name: 'Lithuania', flag: '🇱🇹', synonyms: [] },
  { code: 'EE', name: 'Estonia', flag: '🇪🇪', synonyms: [] },
  { code: 'IS', name: 'Iceland', flag: '🇮🇸', synonyms: [] },
  { code: 'LU', name: 'Luxembourg', flag: '🇱🇺', synonyms: [] },
  { code: 'MC', name: 'Monaco', flag: '🇲🇨', synonyms: [] },
  { code: 'CY', name: 'Cyprus', flag: '🇨🇾', synonyms: [] },
  { code: 'MT', name: 'Malta', flag: '🇲🇹', synonyms: [] },
  { code: 'AL', name: 'Albania', flag: '🇦🇱', synonyms: [] },
  { code: 'BA', name: 'Bosnia and Herzegovina', flag: '🇧🇦', synonyms: ['Bosnia'] },
  { code: 'ME', name: 'Montenegro', flag: '🇲🇪', synonyms: [] },
  { code: 'MK', name: 'North Macedonia', flag: '🇲🇰', synonyms: ['Macedonia'] },
  { code: 'EG', name: 'Egypt', flag: '🇪🇬', synonyms: [] },
  { code: 'MA', name: 'Morocco', flag: '🇲🇦', synonyms: [] },
  { code: 'TN', name: 'Tunisia', flag: '🇹🇳', synonyms: [] },
  { code: 'DZ', name: 'Algeria', flag: '🇩🇿', synonyms: [] },
  { code: 'LB', name: 'Lebanon', flag: '🇱🇧', synonyms: [] },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', synonyms: ['UAE'] },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦', synonyms: [] },
  { code: 'IN', name: 'India', flag: '🇮🇳', synonyms: [] },
  { code: 'PK', name: 'Pakistan', flag: '🇵🇰', synonyms: [] },
  { code: 'BD', name: 'Bangladesh', flag: '🇧🇩', synonyms: [] },
  { code: 'LK', name: 'Sri Lanka', flag: '🇱🇰', synonyms: [] },
  { code: 'TW', name: 'Taiwan', flag: '🇹🇼', synonyms: [] },
  { code: 'HK', name: 'Hong Kong', flag: '🇭🇰', synonyms: [] },
  { code: 'CN', name: 'China', flag: '🇨🇳', synonyms: [] },
  { code: 'GE', name: 'Georgia', flag: '🇬🇪', synonyms: [] },
  { code: 'AM', name: 'Armenia', flag: '🇦🇲', synonyms: [] },
  { code: 'AZ', name: 'Azerbaijan', flag: '🇦🇿', synonyms: [] },
  { code: 'KZ', name: 'Kazakhstan', flag: '🇰🇿', synonyms: [] },
  { code: 'UZ', name: 'Uzbekistan', flag: '🇺🇿', synonyms: [] }
];

/**
 * Exact alphabetical country roster matching InTheCrack Collections #5 (Nationalities)
 */
const ITC_STUDIO_COUNTRIES = [
  'Albania', 'Argentina', 'Belarus', 'Belgium', 'Brazil', 'Canada', 'Colombia',
  'Congo', 'Costa Rica', 'Cuba', 'Czech Republic', 'El Salvador', 'France',
  'Honduras', 'Hungary', 'Indonesia', 'Italy', 'Japan', 'Kenya', 'Latvia',
  'Mexico', 'Moldova', 'Morocco', 'Philippines', 'Poland', 'Portugal',
  'Romania', 'Russian Federation', 'Serbia', 'Slovakia', 'Spain', 'Thailand',
  'Tunisia', 'Ukraine', 'United Kingdom', 'United States', 'Uzbekistan',
  'Venezuela', 'Viet Nam'
];

/**
 * Normalizes query string for country searching.
 */
function normalizeCountryName(str) {
  if (!str) return '';
  return str.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Finds country metadata by name, code, or synonym.
 */
function getCountryInfo(query) {
  if (!query) return null;
  const qNorm = normalizeCountryName(query);
  const qRaw = query.trim().toUpperCase();

  // Try exact ISO code match
  let found = COUNTRIES_LIST.find(c => c.code.toUpperCase() === qRaw);
  if (found) return found;

  // Try exact name match
  found = COUNTRIES_LIST.find(c => normalizeCountryName(c.name) === qNorm);
  if (found) return found;

  // Try synonyms
  found = COUNTRIES_LIST.find(c => 
    c.synonyms && c.synonyms.some(s => normalizeCountryName(s) === qNorm)
  );
  if (found) return found;

  // Try partial match
  found = COUNTRIES_LIST.find(c => 
    normalizeCountryName(c.name).includes(qNorm) || 
    (c.synonyms && c.synonyms.some(s => normalizeCountryName(s).includes(qNorm)))
  );
  return found || null;
}

/**
 * Returns flag emoji for country or fallback.
 */
function getCountryFlag(query) {
  const info = getCountryInfo(query);
  if (info) return info.flag;
  return '📍';
}

/**
 * Returns HTML flag element with high-definition image and emoji fallback.
 */
function getCountryFlagImg(query, size = '16x12') {
  const info = getCountryInfo(query);
  if (!info) {
    return `<span class="country-flag-icon"><span class="flag-emoji">📍</span></span>`;
  }
  if (info.code === 'INT') {
    return `<span class="country-flag-icon"><span class="flag-emoji">🌍</span></span>`;
  }
  const codeLower = info.code.toLowerCase();
  return `
    <span class="country-flag-icon" title="${info.name}">
      <img src="https://flagcdn.com/${size}/${codeLower}.png"
           srcset="https://flagcdn.com/${size === '16x12' ? '32x24' : '48x36'}/${codeLower}.png 2x"
           class="flag-img"
           alt="${info.flag}"
           loading="lazy"
           onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='inline-block';">
      <span class="flag-emoji" style="display:none;">${info.flag}</span>
    </span>
  `;
}

/**
 * Formats a country badge with flag image and country name.
 */
function formatCountryBadge(countryName, clickable = false) {
  const name = countryName || 'International';
  const flagHtml = getCountryFlagImg(name, '16x12');
  const cls = clickable ? 'country-badge clickable' : 'country-badge';
  return `<span class="${cls}">${flagHtml}<span class="country-badge-text">${name}</span></span>`;
}

/**
 * Renders the Signature InTheCrack Collections #5 Style Nationality Picker Bar.
 * Multi-column compact grid with flags, responsive text truncation, active cyan highlight, and reset controls.
 */
function createInTheCrackNationalityPickerHtml(options = {}) {
  const {
    activeCountry = 'all',
    countryCounts = {},
    onSelectFnName = 'selectNationality',
    onClearFnName = 'clearNationality',
    idPrefix = 'itc',
    title = 'SORT BY NATIONALITY:'
  } = options;

  const currentActive = (activeCountry || 'all').trim();
  const isAll = !currentActive || currentActive.toLowerCase() === 'all';

  const countries = ITC_STUDIO_COUNTRIES.map(name => {
    const info = getCountryInfo(name) || { name, flag: '📍', code: 'INT' };
    const count = countryCounts[name] || countryCounts[info.name] || 0;
    const isSelected = !isAll && (
      currentActive.toLowerCase() === name.toLowerCase() ||
      currentActive.toLowerCase() === info.name.toLowerCase() ||
      (info.synonyms && info.synonyms.some(s => s.toLowerCase() === currentActive.toLowerCase()))
    );
    return { name, info, count, isSelected };
  });

  return `
    <div class="itc-nationality-picker" id="${idPrefix}NationalityPicker">
      <div class="itc-picker-header">
        <div class="itc-picker-header-left">
          <span class="itc-picker-tag-icon">🌐</span>
          <span class="itc-picker-title">${title}</span>
          ${!isAll ? `
            <span class="itc-active-pill">
              ${getCountryFlagImg(currentActive, '16x12')}
              <span class="itc-active-name">${currentActive}</span>
              <button type="button" class="itc-active-clear-btn" onclick="${onClearFnName}()" title="Clear filter">&times;</button>
            </span>
          ` : `
            <span class="itc-status-subtle">Displaying all nationalities</span>
          `}
        </div>

        <div class="itc-picker-header-right">
          <div class="itc-quick-search">
            <span class="itc-search-icon">🔍</span>
            <input type="text" id="${idPrefix}CountryQuickSearch" placeholder="Find country..." oninput="window.filterItcPickerGrid('${idPrefix}', this.value)" autocomplete="off">
            <button type="button" class="itc-search-clear" id="${idPrefix}CountryQuickClear" onclick="window.clearItcPickerSearch('${idPrefix}')" style="display:none;">&times;</button>
          </div>

          <button type="button" class="itc-btn-all ${isAll ? 'active' : ''}" onclick="${onClearFnName}()" title="View all nationalities">
            <span class="country-flag-icon"><span class="flag-emoji">🌍</span></span>
            <span>ALL</span>
          </button>
        </div>
      </div>

      <div class="itc-nationality-grid" id="${idPrefix}NationalityGrid">
        ${countries.map(c => `
          <div class="itc-nationality-item ${c.isSelected ? 'active' : ''} ${c.count > 0 ? 'has-media' : 'empty-media'}"
               onclick="${onSelectFnName}('${c.name.replace(/'/g, "\\'")}')"
               title="${c.name}${c.count ? ` (${c.count} items in archive)` : ''}"
               data-country="${c.name.toLowerCase()}"
               data-code="${(c.info.code || '').toLowerCase()}">
            ${getCountryFlagImg(c.name, '16x12')}
            <span class="itc-nationality-name">${c.name}</span>
            ${c.count > 0 ? `<span class="itc-count-bubble" title="${c.count} in archive">${c.count}</span>` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

window.filterItcPickerGrid = function(prefix, query) {
  const q = (query || '').toLowerCase().trim();
  const grid = document.getElementById(`${prefix}NationalityGrid`);
  if (!grid) return;
  const items = grid.querySelectorAll('.itc-nationality-item');
  items.forEach(el => {
    const cName = el.getAttribute('data-country') || '';
    const cCode = el.getAttribute('data-code') || '';
    if (!q || cName.includes(q) || cCode.includes(q)) {
      el.style.display = 'flex';
    } else {
      el.style.display = 'none';
    }
  });
  const clearBtn = document.getElementById(`${prefix}CountryQuickClear`);
  if (clearBtn) clearBtn.style.display = q ? 'inline-block' : 'none';
};

window.clearItcPickerSearch = function(prefix) {
  const input = document.getElementById(`${prefix}CountryQuickSearch`);
  if (input) input.value = '';
  window.filterItcPickerGrid(prefix, '');
};

// Make accessible on window
window.COUNTRIES_LIST = COUNTRIES_LIST;
window.ITC_STUDIO_COUNTRIES = ITC_STUDIO_COUNTRIES;
window.getCountryInfo = getCountryInfo;
window.getCountryFlag = getCountryFlag;
window.getCountryFlagImg = getCountryFlagImg;
window.formatCountryBadge = formatCountryBadge;
window.createInTheCrackNationalityPickerHtml = createInTheCrackNationalityPickerHtml;

