/**
 * STUDIO ARCHIVE — Universal 18+ Adult Age-Verification Gate Modal
 * Dynamic Theme-Adaptive & Multi-Studio Architecture
 * 
 * Automatically synchronizes with host site branding, active themes, typography,
 * and compliance standards across all 9 studio vaults & StudioGateway.
 */

(function (window) {
  'use strict';

  const STORAGE_KEY = 'studio_age_verified';
  const COOKIE_NAME = 'studio_age_verified';
  const ENABLED_KEY = 'vault_age_gate_enabled';
  const DURATION_KEY = 'vault_age_gate_duration';
  const STRICT_DOB_KEY = 'vault_age_gate_strict_dob';
  const STATELESS_KEY = 'vault_age_gate_stateless';
  const EXIT_REDIRECT_URL = 'https://www.google.com';

  function escapeGateHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const DEFAULT_DURATION_DAYS = 30;
  const MIN_AGE = 18;
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  function getDaysInMonth(year, month) {
    const m = Number(month);
    if (!Number.isInteger(m) || m < 1 || m > 12) return 31;
    const y = Number.isInteger(Number(year)) && Number(year) > 0 ? Number(year) : 2000;
    return new Date(y, m, 0).getDate();
  }

  function validateDob(yearRaw, monthRaw, dayRaw, options = {}) {
    const minAge = Number(options.minAge) || MIN_AGE;
    const now = options.now instanceof Date ? options.now : new Date();

    if (!yearRaw || !monthRaw || !dayRaw) {
      return {
        valid: false,
        code: 'incomplete',
        message: 'Please select your full date of birth (month, day, and year).'
      };
    }

    const year = Number(yearRaw);
    const month = Number(monthRaw);
    const day = Number(dayRaw);
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth() + 1;
    const todayDay = now.getDate();

    if (
      !Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) ||
      year < todayYear - 120 ||
      month < 1 || month > 12 ||
      day < 1 || day > getDaysInMonth(year, month)
    ) {
      return {
        valid: false,
        code: 'invalid_date',
        message: 'Please enter a valid calendar date of birth.'
      };
    }

    if (
      year > todayYear ||
      (year === todayYear && month > todayMonth) ||
      (year === todayYear && month === todayMonth && day > todayDay)
    ) {
      return {
        valid: false,
        code: 'future_date',
        message: 'Date of birth cannot be in the future.'
      };
    }

    let age = todayYear - year;
    if (todayMonth < month || (todayMonth === month && todayDay < day)) {
      age -= 1;
    }

    if (age < minAge) {
      return {
        valid: false,
        code: 'underage',
        age,
        message: `Access denied: you must be at least ${minAge} years old to enter this archive.`
      };
    }

    return { valid: true, age, code: 'ok', message: '' };
  }

  // Multi-Studio Identity Profiles
  const STUDIO_PROFILES = {
    inthecrack: {
      id: 'inthecrack',
      name: 'InTheCrack',
      shortName: 'ARCHIVE',
      brandTitle: 'INTHECRACK ARCHIVE',
      badge: 'Restricted Studio Vault',
      subtitle: 'Uncensored Ultra-HD Figure & Macro Vault',
      statementStudio: 'InTheCrack studio archive',
      iconText: '18+'
    },
    twistys: {
      id: 'twistys',
      name: 'Twistys',
      shortName: 'TWISTYS',
      brandTitle: 'TWISTYS ARCHIVE',
      badge: 'Glamour Hall of Fame',
      subtitle: 'Pop Glamour & Awards Hall of Fame',
      statementStudio: 'Twistys glamour archive',
      iconText: '18+'
    },
    digitaldesire: {
      id: 'digitaldesire',
      name: 'DigitalDesire',
      shortName: 'ATELIER',
      brandTitle: 'DIGITALDESIRE ARCHIVE',
      badge: 'Couture Editorial Vault',
      subtitle: 'Haute Couture Glamour & Editorial Figure Archive',
      statementStudio: 'DigitalDesire couture vault',
      iconText: '18+'
    },
    givemepink: {
      id: 'givemepink',
      name: 'GiveMePink',
      shortName: 'VAULT',
      brandTitle: 'GIVEMEPINK SOLO VAULT',
      badge: 'High-Definition Macro Vault',
      subtitle: 'Solo Cinema & High-Definition Macro Vault',
      statementStudio: 'GiveMePink solo cinema archive',
      iconText: '18+'
    },
    metart: {
      id: 'metart',
      name: 'MetArt',
      shortName: 'ATELIER',
      brandTitle: 'METART & METARTX ATELIER',
      badge: 'Fine-Art Atelier Archive',
      subtitle: 'Fine-Art Figure Photography & 4K Cinema Vault',
      statementStudio: 'MetArt & MetArtX fine-art atelier',
      iconText: '18+'
    },
    girlsway: {
      id: 'girlsway',
      name: 'Girlsway',
      shortName: 'CINEMA',
      brandTitle: 'GIRLSWAY CINEMA VAULT',
      badge: 'Velvet Romance Cinema',
      subtitle: 'Twilight Mauve & Velvet Romance Archive',
      statementStudio: 'Girlsway romance cinema vault',
      iconText: '18+'
    },
    cinemavault: {
      id: 'cinemavault',
      name: 'CinemaVault',
      shortName: 'THEATRE',
      brandTitle: 'CINEMAVAULT THEATRICAL ARCHIVE',
      badge: 'Theatrical Cinema Archive',
      subtitle: 'Feature Films & Multi-Scene Theatrical Vault',
      statementStudio: 'CinemaVault theatrical collection',
      iconText: '18+'
    },
    welivetogether: {
      id: 'welivetogether',
      name: 'WeLiveTogether',
      shortName: 'VAULT',
      brandTitle: 'WE LIVE TOGETHER ARCHIVE',
      badge: 'Miami Reality Loft',
      subtitle: 'Miami Reality Loft & Dual-Cam Figure Vault',
      statementStudio: 'We Live Together archive',
      iconText: '18+'
    },
    penthouse: {
      id: 'penthouse',
      name: 'Penthouse',
      shortName: 'PENTHOUSE',
      brandTitle: 'PENTHOUSE GOLD ATELIER',
      badge: 'Luxury Atelier Vault',
      subtitle: 'Editorial Atelier & Luxury Archive',
      statementStudio: 'Penthouse Gold archive',
      iconText: '18+'
    },
    studiogateway: {
      id: 'studiogateway',
      name: 'StudioGateway',
      shortName: 'GATEWAY',
      brandTitle: 'STUDIO GATEWAY HUB',
      badge: 'Universal Studio Gateway',
      subtitle: 'Unified Multi-Studio Compliance & Gateway',
      statementStudio: 'Studio Gateway network',
      iconText: '18+'
    }
  };

  class AgeGateManager {
    constructor() {
      this.modalEl = null;
      this.dialogEl = null;
      this.confirmBtn = null;
      this.exitBtn = null;
      this.durationSelect = null;
      this.rememberCheckbox = null;
      this.dobRow = null;
      this.dobSelect = null;
      this.profile = this.detectStudioProfile();
      this.studioName = this.profile.name;
      this.themeObserver = null;
      this.inMemoryVerified = false;
      this.initialized = false;
    }

    isStatelessMode() {
      if (window.STATELESS_AGE_GATE === true) return true;
      const search = (typeof window !== 'undefined' && window.location && window.location.search) || '';
      if (search.includes('stateless_age_gate=1') || search.includes('stateless=1')) return true;
      try {
        return localStorage.getItem(STATELESS_KEY) === 'true';
      } catch (e) {
        return false;
      }
    }

    setStatelessMode(enabled) {
      try {
        if (enabled) {
          localStorage.setItem(STATELESS_KEY, 'true');
        } else {
          localStorage.removeItem(STATELESS_KEY);
        }
      } catch (e) {}
      if (enabled) {
        this.revoke(false);
      }
      this.syncSettingsUI();
    }

    detectStudioProfile() {
      const title = (document.title || '').toLowerCase();
      const bodyClasses = (document.body ? document.body.className : '').toLowerCase();
      const configStudio = (window.APP_CONFIG && window.APP_CONFIG.studio ? window.APP_CONFIG.studio : '').toLowerCase();
      const port = window.location.port;

      if (configStudio.includes('crack') || title.includes('crack') || title.includes('inthecrack') || port === '8080') {
        return STUDIO_PROFILES.inthecrack;
      }
      if (configStudio.includes('twistys') || title.includes('twistys') || port === '8081') {
        return STUDIO_PROFILES.twistys;
      }
      if (configStudio.includes('digital') || title.includes('digital') || title.includes('desire') || port === '8082') {
        return STUDIO_PROFILES.digitaldesire;
      }
      if (configStudio.includes('pink') || title.includes('pink') || title.includes('givemepink') || port === '8084') {
        return STUDIO_PROFILES.givemepink;
      }
      if (configStudio.includes('metart') || title.includes('metart') || port === '8083') {
        return STUDIO_PROFILES.metart;
      }
      if (configStudio.includes('girlsway') || title.includes('girlsway') || port === '8085') {
        return STUDIO_PROFILES.girlsway;
      }
      if (configStudio.includes('cinemavault') || title.includes('cinemavault') || title.includes('theatrical') || port === '8086') {
        return STUDIO_PROFILES.cinemavault;
      }
      if (configStudio.includes('together') || title.includes('together') || title.includes('welivetogether') || port === '8087') {
        return STUDIO_PROFILES.welivetogether;
      }
      if (configStudio.includes('penthouse') || title.includes('penthouse') || port === '8088') {
        return STUDIO_PROFILES.penthouse;
      }
      if (configStudio.includes('gateway') || title.includes('gateway') || port === '8089') {
        return STUDIO_PROFILES.studiogateway;
      }

      return {
        id: 'studio-vault',
        name: 'Studio Vault',
        shortName: 'ARCHIVE',
        brandTitle: 'RESTRICTED ADULT VAULT',
        badge: '18+ Restricted Vault',
        subtitle: 'Private Media & Cinema Archive',
        statementStudio: 'private studio vault',
        iconText: '18+'
      };
    }

    getCurrentThemeName() {
      if (!document.body) return '';
      const classes = document.body.className.split(/\s+/);
      const themeClass = classes.find(c => c.startsWith('theme-'));
      if (themeClass) {
        return themeClass.replace('theme-', '');
      }
      return '';
    }

    isEnabled() {
      const val = localStorage.getItem(ENABLED_KEY);
      return val !== 'false';
    }

    setEnabled(enabled) {
      localStorage.setItem(ENABLED_KEY, enabled ? 'true' : 'false');
      if (!enabled) {
        this.unlockDom();
        this.hideGate();
      } else {
        if (!this.isVerified()) {
          this.lockDom();
          this.showGate();
        }
      }
      this.syncSettingsUI();
    }

    getDefaultDuration() {
      return localStorage.getItem(DURATION_KEY) || String(DEFAULT_DURATION_DAYS);
    }

    setDefaultDuration(duration) {
      localStorage.setItem(DURATION_KEY, String(duration));
    }

    isStrictDobEnabled() {
      return localStorage.getItem(STRICT_DOB_KEY) !== 'false';
    }

    setStrictDobEnabled(enabled) {
      localStorage.setItem(STRICT_DOB_KEY, enabled ? 'true' : 'false');
      if (this.dobRow) {
        if (enabled) {
          this.dobRow.classList.add('active');
        } else {
          this.dobRow.classList.remove('active');
        }
      }
    }

    getCookie(name) {
      const match = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()[\]\\/+^])/g, '\\$1') + '=([^;]*)'));
      return match ? decodeURIComponent(match[1]) : null;
    }

    setCookie(name, value, days) {
      let expires = '';
      if (days && days !== 'session') {
        const d = new Date();
        const numDays = days === 'permanent' ? 36500 : Number(days);
        d.setTime(d.getTime() + (numDays * 24 * 60 * 60 * 1000));
        expires = '; expires=' + d.toUTCString();
      }
      document.cookie = `${name}=${encodeURIComponent(value)}${expires}; path=/; SameSite=Lax`;
    }

    deleteCookie(name) {
      const past = 'Thu, 01 Jan 1970 00:00:00 GMT';
      document.cookie = `${name}=; path=/; expires=${past}; SameSite=Lax`;
      document.cookie = `${name}=; path=/; expires=${past}`;
      document.cookie = `${name}=; expires=${past}`;
      if (typeof window !== 'undefined' && window.location && window.location.hostname) {
        document.cookie = `${name}=; path=/; domain=${window.location.hostname}; expires=${past}; SameSite=Lax`;
        document.cookie = `${name}=; path=/; domain=${window.location.hostname}; expires=${past}`;
      }
    }

    isVerified() {
      if (!this.isEnabled()) return true;
      if (this.isStatelessMode()) {
        return this.inMemoryVerified === true;
      }

      // 1. Check sessionStorage for session-only verifications
      try {
        const sessRaw = sessionStorage.getItem(STORAGE_KEY);
        if (sessRaw) {
          const sData = JSON.parse(sessRaw);
          if (sData && sData.verified === true) {
            return true;
          }
        }
      } catch (e) {}

      // 2. Check localStorage for persistent duration verification
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        try {
          const data = JSON.parse(raw);
          if (data && data.verified === true) {
            if (data.expiresAt && Number(data.expiresAt) > Date.now()) {
              return true;
            } else {
              // Expired or invalid legacy null-expiration record
              this.revoke();
              return false;
            }
          }
        } catch (e) {
          this.revoke();
        }
      }

      return false;
    }

    getRecord() {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    }

    getStatus() {
      const enabled = this.isEnabled();
      const verified = this.isVerified();
      const record = this.getRecord();
      let remainingDays = 0;
      let expiresAt = null;
      let durationDays = this.getDefaultDuration();

      if (record && record.expiresAt) {
        expiresAt = record.expiresAt;
        durationDays = record.durationDays;
        remainingDays = Math.max(0, Math.ceil((record.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)));
      }

      return {
        enabled,
        verified,
        verifiedAt: record ? record.verifiedAt : null,
        expiresAt,
        remainingDays,
        durationDays,
        studio: record ? record.studio : this.profile.name
      };
    }

    verify(durationArg, notify = true) {
      const duration = this.isStatelessMode()
        ? 'stateless'
        : (durationArg || (this.durationSelect ? this.durationSelect.value : this.getDefaultDuration()));
      const now = Date.now();
      let expiresAt = null;

      if (duration === 'stateless') {
        this.inMemoryVerified = true;
        this.unlockDom();
        this.hideGate();
        this.syncSettingsUI();
        if (notify && typeof window.showToast === 'function') {
          window.showToast('18+ Adulthood verified ✓ (Stateless: memory only, no cookies saved)');
        }
        window.dispatchEvent(new CustomEvent('ageGateVerified', { detail: { verified: true, durationDays: 'stateless', stateless: true } }));
        return;
      }

      if (duration === 'session') {
        expiresAt = null;
        const payload = {
          verified: true,
          verifiedAt: now,
          expiresAt: null,
          durationDays: 'session',
          studio: this.profile.name
        };
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
          localStorage.removeItem(STORAGE_KEY);
        } catch (e) {}
        this.setCookie(COOKIE_NAME, 'true', 'session');
      } else {
        const days = duration === 'permanent' ? 36500 : (Number(duration) || DEFAULT_DURATION_DAYS);
        expiresAt = now + (days * 24 * 60 * 60 * 1000);
        const payload = {
          verified: true,
          verifiedAt: now,
          expiresAt: expiresAt,
          durationDays: duration,
          studio: this.profile.name
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        } catch (e) {}
        this.setCookie(COOKIE_NAME, 'true', duration);
      }

      this.unlockDom();
      this.hideGate();
      this.syncSettingsUI();

      if (notify && typeof window.showToast === 'function') {
        const durText = duration === 'session' ? 'Current Session' : (duration === 'permanent' ? 'Permanent' : `${duration} Days`);
        window.showToast(`18+ Adulthood verified ✓ (Valid for ${durText})`);
      }

      window.dispatchEvent(new CustomEvent('ageGateVerified', { detail: { verified: true, durationDays: duration } }));
    }

    revoke(notify = false) {
      this.inMemoryVerified = false;
      try {
        localStorage.removeItem(STORAGE_KEY);
        sessionStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
      this.deleteCookie(COOKIE_NAME);
      this.syncSettingsUI();

      if (notify && typeof window.showToast === 'function') {
        window.showToast('Verification revoked. Age gate re-activated.');
      }

      window.dispatchEvent(new CustomEvent('ageGateRevoked'));
    }

    revokeAndTest() {
      this.revoke(false);
      this.lockDom();
      this.showGate(true);
      if (typeof window.showToast === 'function') {
        window.showToast('Age gate preview active with current site theme. Enter or Exit to test.');
      }
    }

    lockDom() {
      document.documentElement.classList.add('age-gate-locked');
    }

    unlockDom() {
      document.documentElement.classList.remove('age-gate-locked');
    }

    showGate(force = false) {
      if (!this.isEnabled() && !force) return;
      if (!this.modalEl) {
        this.renderModal();
      }
      this.lockDom();
      if (this.modalEl) {
        this.syncThemeAttributes();
        this.modalEl.classList.add('active');
        setTimeout(() => {
          if (this.confirmBtn) this.confirmBtn.focus();
        }, 50);
      }
    }

    hideGate() {
      if (this.modalEl) {
        this.modalEl.classList.remove('active');
      }
      this.unlockDom();
    }

    exit() {
      window.location.replace(EXIT_REDIRECT_URL);
    }

    syncThemeAttributes() {
      if (!this.modalEl) return;
      const theme = this.getCurrentThemeName();
      if (theme) {
        this.modalEl.setAttribute('data-theme', theme);
      } else {
        this.modalEl.removeAttribute('data-theme');
      }
    }

    setupThemeObserver() {
      if (this.themeObserver || !window.MutationObserver || !document.body) return;
      this.themeObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === 'attributes' && m.attributeName === 'class') {
            this.syncThemeAttributes();
          }
        }
      });
      this.themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    renderModal() {
      let modal = document.getElementById('ageGateModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'ageGateModal';
        modal.className = 'age-gate-modal';
        document.body.appendChild(modal);
      }

      this.profile = this.detectStudioProfile();
      modal.setAttribute('data-studio', this.profile.id);
      this.syncThemeAttributes();

      const defaultDur = this.getDefaultDuration();
      const currentYear = new Date().getFullYear();
      const monthOptions = MONTH_NAMES.map((name, idx) => `<option value="${idx + 1}">${name}</option>`).join('');
      let dayOptions = '';
      for (let d = 1; d <= 31; d++) {
        dayOptions += `<option value="${d}">${d}</option>`;
      }
      let yearOptions = '';
      for (let y = currentYear; y >= currentYear - 110; y--) {
        yearOptions += `<option value="${y}">${y}</option>`;
      }

      modal.innerHTML = `
        <div class="age-gate-dialog" role="dialog" aria-modal="true" aria-labelledby="ageGateTitle" aria-describedby="ageGateStatement">
          <!-- 18+ Icon Badge -->
          <div class="age-gate-badge-wrap">
            <div class="age-gate-icon-halo">
              <span class="age-gate-icon-text">${escapeGateHtml(this.profile.iconText)}</span>
            </div>
          </div>

          <div class="age-gate-tag-pill">
            <span class="age-gate-tag-dot"></span>
            <span>${escapeGateHtml(this.profile.badge)}</span>
          </div>

          <h1 id="ageGateTitle" class="age-gate-title">${escapeGateHtml(this.profile.brandTitle)}</h1>
          <div class="age-gate-subtitle">${escapeGateHtml(this.profile.subtitle)}</div>

          <div id="ageGateStatement" class="age-gate-statement">
            <p>
              This private studio vault contains <strong>sexually explicit adult content</strong>, 
              ultra-high-definition photography, and 4K cinema productions intended strictly for 
              <strong>consenting adults of legal majority</strong> (18 years of age or older, or the age of majority in your jurisdiction).
            </p>
            <p>
              By proceeding to the ${escapeGateHtml(this.profile.statementStudio)}, you affirm under penalty of perjury that you are at least 18 years of age, 
              that accessing adult material is lawful in your community, and that you willingly choose to view such content.
            </p>
          </div>

          <!-- Options, Date of Birth & Duration -->
          <div class="age-gate-options-box">
            <!-- Date of Birth Check (privacy-safe: validated locally, never stored) -->
            <div class="age-gate-dob-row ${this.isStrictDobEnabled() ? 'active' : ''}" id="ageGateDobRow">
              <div class="age-gate-dob-header">
                <label class="age-gate-dob-label" for="ageGateBirthMonthSelect">Date of Birth</label>
                <span class="age-gate-dob-privacy">Checked locally • Never stored</span>
              </div>
              <div class="age-gate-dob-grid">
                <select id="ageGateBirthMonthSelect" class="age-gate-dob-select" aria-label="Birth Month" autocomplete="bday-month">
                  <option value="">Month</option>
                  ${monthOptions}
                </select>
                <select id="ageGateBirthDaySelect" class="age-gate-dob-select" aria-label="Birth Day" autocomplete="bday-day">
                  <option value="">Day</option>
                  ${dayOptions}
                </select>
                <select id="ageGateBirthYearSelect" class="age-gate-dob-select" aria-label="Birth Year" autocomplete="bday-year">
                  <option value="">Year</option>
                  ${yearOptions}
                </select>
              </div>
              <div id="ageGateDobError" class="age-gate-dob-error" role="alert" aria-live="polite"></div>
            </div>

            <div class="age-gate-duration-row">
              <label class="age-gate-duration-label" for="ageGateRememberChk">
                <input type="checkbox" id="ageGateRememberChk" checked>
                <span>Remember my verification on this device</span>
              </label>
              <select id="ageGateDurationSelect" class="age-gate-duration-select" aria-label="Verification Duration">
                <option value="session">This Session Only</option>
                <option value="1">24 Hours</option>
                <option value="7">7 Days</option>
                <option value="30" ${defaultDur === '30' ? 'selected' : ''}>30 Days (Standard)</option>
                <option value="90" ${defaultDur === '90' ? 'selected' : ''}>90 Days</option>
                <option value="permanent" ${defaultDur === 'permanent' ? 'selected' : ''}>Permanent</option>
              </select>
            </div>
          </div>

          <!-- Action Buttons -->
          <div class="age-gate-actions">
            <button type="button" id="ageGateConfirmBtn" class="age-gate-btn-enter">
              <span>🔞</span>
              <span>I AM 18 OR OLDER — ENTER ${escapeGateHtml(this.profile.shortName)}</span>
            </button>
            <button type="button" id="ageGateExitBtn" class="age-gate-btn-exit">
              <span>✕</span>
              <span>EXIT / LEAVE ARCHIVE</span>
            </button>
          </div>

          <div class="age-gate-footer-note">
            18 U.S.C. 2257 Record-Keeping Compliance Notice • Private Client Storage
          </div>
        </div>
      `;

      this.modalEl = modal;
      this.dialogEl = modal.querySelector('.age-gate-dialog');
      this.confirmBtn = modal.querySelector('#ageGateConfirmBtn');
      this.exitBtn = modal.querySelector('#ageGateExitBtn');
      this.durationSelect = modal.querySelector('#ageGateDurationSelect');
      this.rememberCheckbox = modal.querySelector('#ageGateRememberChk');
      this.dobRow = modal.querySelector('#ageGateDobRow');
      this.dobMonthSelect = modal.querySelector('#ageGateBirthMonthSelect');
      this.dobDaySelect = modal.querySelector('#ageGateBirthDaySelect');
      this.dobSelect = modal.querySelector('#ageGateBirthYearSelect');
      this.dobErrorEl = modal.querySelector('#ageGateDobError');

      this.attachModalEvents();
      this.setupThemeObserver();
    }

    syncDobDayOptions() {
      if (!this.dobDaySelect) return;
      const month = this.dobMonthSelect ? Number(this.dobMonthSelect.value) : 0;
      const year = this.dobSelect ? Number(this.dobSelect.value) : 2000;
      const maxDay = month >= 1 && month <= 12 ? getDaysInMonth(year || 2000, month) : 31;
      const prevVal = this.dobDaySelect.value;

      let opts = '<option value="">Day</option>';
      for (let d = 1; d <= maxDay; d++) {
        const selected = prevVal && Number(prevVal) === d ? ' selected' : '';
        opts += `<option value="${d}"${selected}>${d}</option>`;
      }
      this.dobDaySelect.innerHTML = opts;
      if (prevVal && Number(prevVal) > maxDay) {
        this.dobDaySelect.value = '';
      }
    }

    setDobError(message) {
      if (this.dobErrorEl) {
        this.dobErrorEl.textContent = message || '';
        this.dobErrorEl.classList.toggle('visible', Boolean(message));
      }
      if (this.dobRow) {
        this.dobRow.classList.toggle('has-error', Boolean(message));
      }
    }

    validateCurrentDob() {
      if (!this.isStrictDobEnabled() || !this.dobRow) {
        return { valid: true, code: 'skipped', message: '' };
      }
      return validateDob(
        this.dobSelect ? this.dobSelect.value : '',
        this.dobMonthSelect ? this.dobMonthSelect.value : '',
        this.dobDaySelect ? this.dobDaySelect.value : '',
        { minAge: MIN_AGE }
      );
    }

    attachModalEvents() {
      if (this.dobMonthSelect) {
        this.dobMonthSelect.addEventListener('change', () => {
          this.syncDobDayOptions();
          this.setDobError('');
        });
      }
      if (this.dobDaySelect) {
        this.dobDaySelect.addEventListener('change', () => {
          this.setDobError('');
        });
      }
      if (this.dobSelect) {
        this.dobSelect.addEventListener('change', () => {
          this.syncDobDayOptions();
          this.setDobError('');
        });
      }

      if (this.confirmBtn) {
        this.confirmBtn.addEventListener('click', () => {
          const dobCheck = this.validateCurrentDob();
          if (!dobCheck.valid) {
            this.setDobError(dobCheck.message);
            if (dobCheck.code === 'incomplete') {
              const firstEmpty = !this.dobMonthSelect?.value
                ? this.dobMonthSelect
                : (!this.dobDaySelect?.value ? this.dobDaySelect : this.dobSelect);
              if (firstEmpty) firstEmpty.focus();
            }
            return;
          }
          this.setDobError('');
          let duration = this.durationSelect ? this.durationSelect.value : '30';
          if (this.rememberCheckbox && !this.rememberCheckbox.checked) {
            duration = 'session';
          }
          this.verify(duration, true);
        });
      }

      if (this.exitBtn) {
        this.exitBtn.addEventListener('click', () => {
          this.exit();
        });
      }

      if (this.rememberCheckbox) {
        this.rememberCheckbox.addEventListener('change', (e) => {
          if (this.durationSelect) {
            this.durationSelect.disabled = !e.target.checked;
            this.durationSelect.style.opacity = e.target.checked ? '1' : '0.4';
          }
        });
      }

      // Keyboard trap & escape listener
      document.addEventListener('keydown', (e) => {
        if (!this.modalEl || !this.modalEl.classList.contains('active')) return;

        if (e.key === 'Escape') {
          e.preventDefault();
          this.exit();
        } else if (e.key === 'Enter') {
          if (document.activeElement !== this.exitBtn) {
            e.preventDefault();
            if (this.confirmBtn) this.confirmBtn.click();
          }
        } else if (e.key === 'Tab') {
          const focusable = this.modalEl.querySelectorAll('button, select, input, [tabindex]:not([tabindex="-1"])');
          if (focusable.length === 0) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];

          if (e.shiftKey) {
            if (document.activeElement === first) {
              last.focus();
              e.preventDefault();
            }
          } else {
            if (document.activeElement === last) {
              first.focus();
              e.preventDefault();
            }
          }
        }
      });
    }

    syncSettingsUI() {
      const masterChk = document.getElementById('ageGateEnableToggle');
      const durSelect = document.getElementById('ageGateSettingsDurationSelect');
      const strictChk = document.getElementById('ageGateStrictDobToggle');
      const statusPill = document.getElementById('ageGateStatusPill');

      const status = this.getStatus();

      if (masterChk) masterChk.checked = status.enabled;
      if (durSelect) durSelect.value = String(status.durationDays || DEFAULT_DURATION_DAYS);
      if (strictChk) strictChk.checked = this.isStrictDobEnabled();

      if (statusPill) {
        if (!status.enabled) {
          statusPill.className = 'age-gate-status-pill disabled';
          statusPill.textContent = '○ Gate Disabled (Private LAN)';
        } else if (status.verified) {
          statusPill.className = 'age-gate-status-pill verified';
          if (status.durationDays === 'session') {
            statusPill.textContent = '✓ Verified (Session Active)';
          } else if (status.durationDays === 'permanent') {
            statusPill.textContent = '✓ Verified (Permanent)';
          } else {
            statusPill.textContent = `✓ Verified (${status.remainingDays} days remaining)`;
          }
        } else {
          statusPill.className = 'age-gate-status-pill locked';
          statusPill.textContent = '🔞 Unverified (Gate Active)';
        }
      }
    }

    init() {
      if (this.initialized) return;
      this.initialized = true;

      // URL query override: ?gate=1, ?agegate, or #agegate forces test mode
      const search = (typeof window !== 'undefined' && window.location && window.location.search) || '';
      const hash = (typeof window !== 'undefined' && window.location && window.location.hash) || '';
      if (search.includes('gate') || search.includes('agegate') || hash === '#agegate') {
        this.revoke(false);
        this.lockDom();
        this.renderModal();
        this.showGate(true);
        this.syncSettingsUI();
        return;
      }

      const verified = this.isVerified();
      if (!verified && this.isEnabled()) {
        this.lockDom();
        this.renderModal();
        this.showGate();
      } else {
        this.unlockDom();
        this.renderModal(); // Pre-render for instant test/preview if invoked
      }

      this.syncSettingsUI();
    }
  }

  // Create global instance
  const ageGate = new AgeGateManager();
  ageGate.validateDob = validateDob;
  ageGate.getDaysInMonth = getDaysInMonth;
  window.AgeGate = ageGate;

  // Global helper functions for Settings UI & console
  window.syncAgeGateSettingsUI = function () {
    ageGate.syncSettingsUI();
  };

  window.toggleAgeGateEnabled = function (enabled) {
    ageGate.setEnabled(enabled);
  };

  window.setAgeGateDefaultDuration = function (dur) {
    ageGate.setDefaultDuration(dur);
    ageGate.syncSettingsUI();
  };

  window.toggleAgeGateStrictDob = function (strict) {
    ageGate.setStrictDobEnabled(strict);
    ageGate.syncSettingsUI();
  };

  window.resetAgeGateSettingsToDefault = function () {
    ageGate.setEnabled(true);
    ageGate.setDefaultDuration('30');
    ageGate.setStrictDobEnabled(true);
    ageGate.setStatelessMode(false);
    ageGate.syncSettingsUI();
  };

  window.revokeAgeVerification = function () {
    ageGate.revokeAndTest();
  };

  window.toggleAgeGateStatelessMode = function (enabled) {
    ageGate.setStatelessMode(Boolean(enabled));
  };

  // Auto-initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => ageGate.init());
  } else {
    ageGate.init();
  }

})(window);
