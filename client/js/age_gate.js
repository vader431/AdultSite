/**
 * STUDIO ARCHIVE — Universal 18+ Adult Age-Verification Gate Modal
 * High-impact luxury dark glassmorphism overlay with persistent TTL expiration storage.
 * 
 * Compliant with multi-studio standards across all 9 studio vaults & StudioGateway.
 */

(function (window) {
  'use strict';

  const STORAGE_KEY = 'studio_age_verified';
  const COOKIE_NAME = 'studio_age_verified';
  const ENABLED_KEY = 'vault_age_gate_enabled';
  const DURATION_KEY = 'vault_age_gate_duration';
  const STRICT_DOB_KEY = 'vault_age_gate_strict_dob';
  const EXIT_REDIRECT_URL = 'https://www.google.com';

  const DEFAULT_DURATION_DAYS = 30;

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
      this.studioName = this.detectStudioName();
      this.initialized = false;
    }

    detectStudioName() {
      if (window.APP_CONFIG && window.APP_CONFIG.studio) {
        return window.APP_CONFIG.studio;
      }
      const title = document.title || '';
      if (title.includes('CRACK') || title.includes('InTheCrack')) return 'InTheCrack';
      if (title.includes('Twistys')) return 'Twistys';
      if (title.includes('Digital Desire') || title.includes('DigitalDesire')) return 'DigitalDesire';
      if (title.includes('MetArt')) return 'MetArt';
      if (title.includes('Pink') || title.includes('GiveMePink')) return 'GiveMePink';
      if (title.includes('Girlsway')) return 'Girlsway';
      if (title.includes('CinemaVault')) return 'CinemaVault';
      if (title.includes('Together') || title.includes('WeLiveTogether')) return 'WeLiveTogether';
      if (title.includes('Penthouse')) return 'Penthouse';
      return 'Studio Vault';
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
      return localStorage.getItem(STRICT_DOB_KEY) === 'true';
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
      document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
    }

    isVerified() {
      if (!this.isEnabled()) return true;

      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        try {
          const data = JSON.parse(raw);
          if (data && data.verified === true) {
            if (!data.expiresAt) {
              // Session verification
              return true;
            }
            const now = Date.now();
            if (Number(data.expiresAt) > now) {
              return true;
            } else {
              // Expired record
              this.revoke();
              return false;
            }
          }
        } catch (e) {
          this.revoke();
        }
      }

      // Check cookie fallback if localStorage was cleared
      const cookieVal = this.getCookie(COOKIE_NAME);
      if (cookieVal === 'true') {
        // Rehydrate localStorage record
        const defaultDur = this.getDefaultDuration();
        this.verify(defaultDur, false);
        return true;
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
        studio: record ? record.studio : this.studioName
      };
    }

    verify(durationArg, notify = true) {
      const duration = durationArg || (this.durationSelect ? this.durationSelect.value : this.getDefaultDuration());
      const now = Date.now();
      let expiresAt = null;

      if (duration === 'session') {
        expiresAt = null;
      } else if (duration === 'permanent') {
        expiresAt = now + (100 * 365 * 24 * 60 * 60 * 1000); // 100 years
      } else {
        const days = Number(duration) || DEFAULT_DURATION_DAYS;
        expiresAt = now + (days * 24 * 60 * 60 * 1000);
      }

      const payload = {
        verified: true,
        verifiedAt: now,
        expiresAt: expiresAt,
        durationDays: duration,
        studio: this.studioName
      };

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (e) {
        console.warn('[AgeGate] localStorage write failed:', e);
      }

      this.setCookie(COOKIE_NAME, 'true', duration);

      this.unlockDom();
      this.hideGate();
      this.syncSettingsUI();

      if (notify && typeof window.showToast === 'function') {
        const durText = duration === 'session' ? 'Current Session' : (duration === 'permanent' ? 'Permanent' : `${duration} Days`);
        window.showToast(`18+ Adulthood verified ✓ (Valid for ${durText})`);
      }

      window.dispatchEvent(new CustomEvent('ageGateVerified', { detail: payload }));
    }

    revoke(notify = false) {
      try {
        localStorage.removeItem(STORAGE_KEY);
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
        window.showToast('Age gate preview active. Enter or Exit to test.');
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
        this.modalEl.classList.add('active');
        // Trap focus on confirm button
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

    renderModal() {
      let modal = document.getElementById('ageGateModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'ageGateModal';
        modal.className = 'age-gate-modal';
        document.body.appendChild(modal);
      }

      const defaultDur = this.getDefaultDuration();
      const currentYear = new Date().getFullYear();
      let yearOptions = '';
      for (let y = currentYear - 18; y >= currentYear - 90; y--) {
        yearOptions += `<option value="${y}">${y}</option>`;
      }

      modal.innerHTML = `
        <div class="age-gate-dialog" role="dialog" aria-modal="true" aria-labelledby="ageGateTitle" aria-describedby="ageGateStatement">
          <!-- 18+ Icon Badge -->
          <div class="age-gate-badge-wrap">
            <div class="age-gate-icon-halo">
              <span class="age-gate-icon-text">18+</span>
            </div>
          </div>

          <div class="age-gate-tag-pill">
            <span class="age-gate-tag-dot"></span>
            <span>Restricted Studio Vault</span>
          </div>

          <h1 id="ageGateTitle" class="age-gate-title">${this.studioName.toUpperCase()} ARCHIVE</h1>
          <div class="age-gate-subtitle">Age Verification &amp; Compliance Gate</div>

          <div id="ageGateStatement" class="age-gate-statement">
            <p>
              This private studio vault contains <strong>sexually explicit adult content</strong>, 
              ultra-high-definition photography, and 4K cinema productions intended strictly for 
              <strong>consenting adults of legal majority</strong> (18 years of age or older, or the age of majority in your jurisdiction).
            </p>
            <p>
              By proceeding, you affirm under penalty of perjury that you are at least 18 years of age, 
              that accessing adult material is lawful in your community, and that you willingly choose to view such content.
            </p>
          </div>

          <!-- Options & Duration -->
          <div class="age-gate-options-box">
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

            <!-- Optional Birth Year Check -->
            <div class="age-gate-dob-row ${this.isStrictDobEnabled() ? 'active' : ''}" id="ageGateDobRow">
              <span>Select Your Birth Year:</span>
              <select id="ageGateBirthYearSelect" class="age-gate-dob-select" aria-label="Birth Year">
                ${yearOptions}
              </select>
            </div>
          </div>

          <!-- Action Buttons -->
          <div class="age-gate-actions">
            <button type="button" id="ageGateConfirmBtn" class="age-gate-btn-enter">
              <span>🔞</span>
              <span>I AM 18 OR OLDER — ENTER ARCHIVE</span>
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
      this.dobSelect = modal.querySelector('#ageGateBirthYearSelect');

      this.attachModalEvents();
    }

    attachModalEvents() {
      if (this.confirmBtn) {
        this.confirmBtn.addEventListener('click', () => {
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
          // If focus is not on exit button, trigger enter
          if (document.activeElement !== this.exitBtn) {
            e.preventDefault();
            if (this.confirmBtn) this.confirmBtn.click();
          }
        } else if (e.key === 'Tab') {
          // Trap focus within dialog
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

      // Check verification state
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
    ageGate.setStrictDobEnabled(false);
    ageGate.syncSettingsUI();
  };

  window.revokeAgeVerification = function () {
    ageGate.revokeAndTest();
  };

  // Auto-initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => ageGate.init());
  } else {
    ageGate.init();
  }

})(window);
