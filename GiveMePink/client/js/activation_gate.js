/**
 * InTheCrack Cryptographic Vault Activation & Licensing Gate
 * Supports Dual-Mode Activation:
 *   1. Developer Master Passphrase: DEV-TEST-2026 (instant bypass)
 *   2. Offline Cryptographic Product Keys: ITC-VIP-XXXX-YYYY-ZZZZ-WWWW (Ed25519 / HMAC offline verification)
 */
(function() {
  'use strict';

  let currentLicense = null;

  // CSS Styles for Activation Gate Modal
  const styles = `
    .activation-modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(6, 8, 13, 0.96);
      backdrop-filter: blur(32px);
      -webkit-backdrop-filter: blur(32px);
      z-index: 100000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      animation: actFadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes actFadeIn {
      from { opacity: 0; transform: scale(0.98); }
      to { opacity: 1; transform: scale(1); }
    }

    .activation-modal-card {
      background: linear-gradient(135deg, rgba(18, 22, 33, 0.98), rgba(11, 14, 22, 0.99));
      border: 1px solid rgba(212, 175, 55, 0.35);
      border-radius: 20px;
      box-shadow: 0 16px 64px rgba(0, 0, 0, 0.8), 0 0 32px rgba(212, 175, 55, 0.15);
      max-width: 580px;
      width: 100%;
      padding: 2.25rem;
      color: #f0f3f8;
      position: relative;
      font-family: var(--font-main, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
    }

    .activation-header {
      text-align: center;
      margin-bottom: 1.75rem;
    }

    .activation-padlock {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: rgba(212, 175, 55, 0.12);
      border: 1px solid rgba(212, 175, 55, 0.4);
      font-size: 2rem;
      margin-bottom: 1rem;
      box-shadow: 0 0 24px rgba(212, 175, 55, 0.25);
    }

    .activation-title {
      font-family: var(--font-title, 'Cinzel', serif);
      font-size: 1.75rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #fff;
      margin-bottom: 0.35rem;
    }

    .activation-title .gold {
      color: #d4af37;
      text-shadow: 0 0 20px rgba(212, 175, 55, 0.4);
    }

    .activation-subtitle {
      font-size: 0.875rem;
      color: #8e9bb0;
      line-height: 1.5;
    }

    .activation-modes-banner {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
      margin-bottom: 1.5rem;
    }

    .act-mode-chip {
      background: rgba(10, 13, 20, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.06);
      padding: 0.65rem 0.85rem;
      border-radius: 10px;
      font-size: 0.75rem;
    }

    .act-mode-chip strong {
      display: block;
      color: #f5d77f;
      margin-bottom: 0.15rem;
    }

    .act-mode-chip span {
      color: #7b889e;
      font-size: 0.7rem;
    }

    .activation-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .act-field-group {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .act-label {
      font-size: 0.8rem;
      font-weight: 600;
      color: #d0d7e5;
      display: flex;
      justify-content: space-between;
    }

    .act-label-hint {
      font-weight: 400;
      font-size: 0.7rem;
      color: #68758d;
    }

    .act-input {
      background: rgba(8, 10, 15, 0.9);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #fff;
      font-size: 1rem;
      padding: 0.85rem 1rem;
      border-radius: 10px;
      outline: none;
      transition: all 0.2s ease;
      width: 100%;
      box-sizing: border-box;
    }

    .act-input:focus {
      border-color: #d4af37;
      box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.25);
      background: rgba(12, 16, 24, 0.98);
    }

    .act-input.mono {
      font-family: 'JetBrains Mono', Consolas, Monaco, monospace;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }

    .act-quick-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: -0.25rem;
      font-size: 0.75rem;
    }

    .act-quick-link {
      background: none;
      border: none;
      color: #d4af37;
      cursor: pointer;
      font-size: 0.75rem;
      padding: 0;
      text-decoration: underline;
      transition: color 0.2s;
    }

    .act-quick-link:hover {
      color: #f5d77f;
    }

    .act-submit-btn {
      background: linear-gradient(135deg, #e5a93b, #b38222);
      border: none;
      color: #080a0f;
      font-size: 1rem;
      font-weight: 700;
      padding: 0.9rem 1.5rem;
      border-radius: 10px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: all 0.2s ease;
      box-shadow: 0 4px 18px rgba(212, 175, 55, 0.35);
      margin-top: 0.5rem;
    }

    .act-submit-btn:hover {
      background: linear-gradient(135deg, #f7bf57, #c9932d);
      box-shadow: 0 6px 24px rgba(212, 175, 55, 0.5);
      transform: translateY(-1px);
    }

    .act-feedback-alert {
      padding: 0.75rem 1rem;
      border-radius: 8px;
      font-size: 0.825rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-top: 0.5rem;
    }

    .act-feedback-error {
      background: rgba(239, 68, 68, 0.15);
      border: 1px solid rgba(239, 68, 68, 0.4);
      color: #fca5a5;
    }

    .act-feedback-success {
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.4);
      color: #6ee7b7;
    }

    .activation-footer-tools {
      margin-top: 1.5rem;
      padding-top: 1rem;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.75rem;
      color: #7b889e;
    }

    .act-keygen-link {
      color: #38bdf8;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
    }

    .act-keygen-link:hover {
      text-decoration: underline;
    }

    .act-close-btn {
      position: absolute;
      top: 1rem;
      right: 1rem;
      background: transparent;
      border: none;
      color: #7b889e;
      font-size: 1.25rem;
      cursor: pointer;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }

    .act-close-btn:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #fff;
    }
  `;

  function injectStyles() {
    if (document.getElementById('activationGateStyles')) return;
    const styleEl = document.createElement('style');
    styleEl.id = 'activationGateStyles';
    styleEl.textContent = styles;
    document.head.appendChild(styleEl);
  }

  function isDesktopClient() {
    const p = new URLSearchParams(window.location.search);
    if (p.get('client') === 'desktop' || p.get('app') === 'desktop') {
      try { localStorage.setItem('vault_client_mode', 'desktop'); } catch (_) {}
      return true;
    }
    return Boolean(
      window.__TAURI__ ||
      window.__TAURI_METADATA__ ||
      window.electronAPI ||
      window.electron ||
      (window.process && window.process.versions && window.process.versions.electron) ||
      localStorage.getItem('vault_client_mode') === 'desktop'
    );
  }

  function createModalHtml(canClose = false, customMsg = null) {
    const vName = (currentLicense && currentLicense.vaultName) || document.title.replace(/[•|—].*$/, '').trim() || 'Studio Vault';
    const vCode = (currentLicense && currentLicense.vaultCode) || 'VIP';
    const subtitleText = customMsg || `${vName} requires a verified product license key or master developer passphrase to unlock media streaming and archive features.`;
    return `
      <div class="activation-modal-backdrop" id="activationModalBackdrop">
        <div class="activation-modal-card">
          ${canClose ? '<button class="act-close-btn" id="actCloseBtn" title="Return to Showcase">&times;</button>' : ''}
          <div class="activation-header">
            <div class="activation-padlock">🔒</div>
            <h2 class="activation-title">Vault <span class="gold">Activation</span></h2>
            <p class="activation-subtitle">${subtitleText}</p>
          </div>

          <div class="activation-modes-banner">
            <div class="act-mode-chip">
              <strong>🛠️ Dev Test Mode</strong>
              <span>Passphrase: <code>DEV-TEST-2026</code></span>
            </div>
            <div class="act-mode-chip">
              <strong>🌟 Cryptographic Serial</strong>
              <span>Format: <code>${vCode}-VIP-... or ALL-VIP-...</code></span>
            </div>
          </div>

          <form id="actForm" class="activation-form">
            <div class="act-field-group">
              <label for="actKeyInput" class="act-label">
                Product Key or Master Passphrase
                <span class="act-label-hint">100% Offline Cryptographic Verification</span>
              </label>
              <input type="text" id="actKeyInput" class="act-input mono" placeholder="e.g. ${vCode}-VIP-XXXX-YYYY-ZZZZ-WWWW or DEV-TEST-2026" required autocomplete="off" spellcheck="false">
            </div>

            <div class="act-quick-bar">
              <button type="button" class="act-quick-link" id="actUseDevBtn">🛠️ Fill Dev Passphrase (DEV-TEST-2026)</button>
              <span style="color:#5c687e;">Zero Internet Needed</span>
            </div>

            <div class="act-field-group">
              <label for="actRecipientInput" class="act-label">
                Licensee Name / Station Label (Optional)
              </label>
              <input type="text" id="actRecipientInput" class="act-input" placeholder="e.g. Private Collector Station">
            </div>

            <div id="actFeedback" style="display:none;"></div>

            <button type="submit" class="act-submit-btn" id="actSubmitBtn">
              <span>⚡ Unlock ${vName}</span>
            </button>
          </form>

          <div class="activation-footer-tools">
            <span>Client Vault Security v1.0</span>
            <a href="http://localhost:3099" target="_blank" class="act-keygen-link">
              <span>🔑 Open Studio Licensing Center (:3099)</span>
            </a>
          </div>
        </div>
      </div>
    `;
  }

  let retryCount = 0;
  async function checkStatus() {
    try {
      if (!window.API || typeof window.API.getLicenseStatus !== 'function') {
        if (retryCount < 25) {
          retryCount++;
          setTimeout(checkStatus, 50);
          return;
        }
        console.warn('[ActivationGate] API.getLicenseStatus not available after retries');
        updateUiBadges({ activated: false });
        return;
      }

      const status = await window.API.getLicenseStatus();
      currentLicense = status;
      updateUiBadges(status);

      // Showcase Mode: Allow browsing home/catalog without trapping user on load!
      closeModal();
    } catch (err) {
      console.warn('[ActivationGate] Failed to check status:', err);
      updateUiBadges({ activated: false });
      closeModal();
    }
  }

  function openModal(canClose = true, customMsg = null) {
    injectStyles();
    let backdrop = document.getElementById('activationModalBackdrop');
    if (!backdrop) {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = createModalHtml(canClose, customMsg);
      document.body.appendChild(wrapper.firstElementChild);
      backdrop = document.getElementById('activationModalBackdrop');
      bindModalEvents(backdrop);
    } else {
      backdrop.style.display = 'flex';
      const closeBtn = document.getElementById('actCloseBtn');
      if (closeBtn) closeBtn.style.display = canClose ? 'flex' : 'none';
      if (customMsg) {
        const sub = backdrop.querySelector('.activation-subtitle');
        if (sub) sub.textContent = customMsg;
      }
    }

    backdrop.dataset.canClose = canClose ? 'true' : 'false';
    document.body.style.overflow = 'hidden';
    const input = document.getElementById('actKeyInput');
    if (input) setTimeout(() => input.focus(), 100);
  }

  function closeModal() {
    const backdrop = document.getElementById('activationModalBackdrop');
    if (backdrop) {
      backdrop.style.display = 'none';
    }
    document.body.style.overflow = '';

    // If dismissed while attempting to view a gated release or model in Showcase mode, return to home
    const hash = window.location.hash || '';
    const path = window.location.pathname || '';
    const isGatedRoute = hash.startsWith('#/sets/') || hash.startsWith('#/models/') ||
      path.startsWith('/scenes/') || path.startsWith('/performers/');
    if (isGatedRoute && (!currentLicense || !currentLicense.activated)) {
      if (window.navigateTo) window.navigateTo('/');
      else window.location.hash = '#/';
    }
  }

  function bindModalEvents(backdrop) {
    const form = document.getElementById('actForm');
    const keyInput = document.getElementById('actKeyInput');
    const recipientInput = document.getElementById('actRecipientInput');
    const devBtn = document.getElementById('actUseDevBtn');
    const closeBtn = document.getElementById('actCloseBtn');
    const feedback = document.getElementById('actFeedback');

    if (devBtn) {
      devBtn.addEventListener('click', () => {
        keyInput.value = 'DEV-TEST-2026';
        keyInput.focus();
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        closeModal();
      });
    }

    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const key = keyInput.value.trim();
        const recipient = recipientInput.value.trim();
        if (!key) return;

        feedback.style.display = 'block';
        feedback.className = 'act-feedback-alert';
        feedback.innerHTML = '<span>⏳ Validating cryptographic signature...</span>';

        try {
          const res = await window.API.activateLicense(key, recipient);
          if (res && res.success) {
            feedback.className = 'act-feedback-alert act-feedback-success';
            feedback.innerHTML = `<span>✅ <strong>Vault Activated!</strong> Tier: ${res.license.tierName || res.license.tier}. Welcome!</span>`;
            currentLicense = res.license;
            updateUiBadges(res.license);

            setTimeout(() => {
              closeModal();
              if (window.showToast) {
                window.showToast(`Vault successfully unlocked: ${res.license.badge || res.license.tier}`);
              }
            }, 1000);
          } else {
            throw new Error(res.reason || 'Verification failed');
          }
        } catch (err) {
          feedback.className = 'act-feedback-alert act-feedback-error';
          feedback.innerHTML = `<span>❌ <strong>Activation Error:</strong> ${err.message}</span>`;
        }
      });
    }
  }

  function updateUiBadges(status) {
    // 1. Update Settings Modal Card
    const badgeEl = document.getElementById('settingsLicenseBadge');
    const keyEl = document.getElementById('settingsLicenseKeyText');
    const recipEl = document.getElementById('settingsLicenseRecipientText');
    const modeEl = document.getElementById('settingsLicenseModePill');

    if (badgeEl) {
      if (status.activated) {
        badgeEl.textContent = status.badge || (status.isDevBypass ? '🛠️ DEV MASTER' : '🌟 VIP LIFETIME');
        badgeEl.style.background = 'rgba(16, 185, 129, 0.18)';
        badgeEl.style.color = '#34d399';
        badgeEl.style.borderColor = 'rgba(16, 185, 129, 0.4)';
      } else {
        badgeEl.textContent = '🔒 UNLICENSED';
        badgeEl.style.background = 'rgba(239, 68, 68, 0.18)';
        badgeEl.style.color = '#f87171';
        badgeEl.style.borderColor = 'rgba(239, 68, 68, 0.4)';
      }
    }

    if (keyEl) {
      keyEl.textContent = status.activated ? status.key : 'None (Locked)';
    }

    if (recipEl) {
      recipEl.textContent = status.activated ? (status.recipient || 'Licensed Station') : 'Unregistered';
    }

    if (modeEl) {
      modeEl.textContent = status.activated
        ? `Mode: ${status.mode} • Verified Offline`
        : 'Offline Asymmetric Signature Verification';
    }

    // 2. Add subtle license status badge in header
    let headerPill = document.getElementById('headerLicensePill');
    const headerActions = document.querySelector('.header-actions') || document.querySelector('.nav-actions');
    if (headerActions && !headerPill) {
      headerPill = document.createElement('div');
      headerPill.id = 'headerLicensePill';
      headerPill.style.cursor = 'pointer';
      headerPill.style.fontSize = '11px';
      headerPill.style.fontWeight = '600';
      headerPill.style.padding = '4px 10px';
      headerPill.style.borderRadius = '999px';
      headerPill.onclick = () => openModal(true);
      headerActions.prepend(headerPill);
    }

    if (headerPill) {
      if (status.activated) {
        headerPill.className = 'badge-type';
        headerPill.style.border = '1px solid rgba(212, 175, 55, 0.4)';
        headerPill.style.background = 'rgba(212, 175, 55, 0.12)';
        headerPill.style.color = '#f5d77f';
        headerPill.textContent = status.badge || '🌟 VIP';
        headerPill.title = 'Vault License Active — Click to manage';
      } else {
        headerPill.className = 'badge-type showcase-pill';
        headerPill.style.border = '1px solid rgba(245, 158, 11, 0.5)';
        headerPill.style.background = 'rgba(245, 158, 11, 0.15)';
        headerPill.style.color = '#fbbf24';
        headerPill.innerHTML = '⚡ Showcase Mode • <span style="text-decoration:underline;">Unlock VIP</span>';
        headerPill.title = 'Click to activate VIP license for full 4K streaming';
      }
    }
  }

  async function deactivate() {
    if (!confirm('Are you sure you want to deactivate this vault installation? Access will be locked until a new key or master passphrase is entered.')) {
      return;
    }

    try {
      await window.API.deactivateLicense();
      currentLicense = { activated: false };
      updateUiBadges(currentLicense);
      openModal(false);
      if (window.showToast) {
        window.showToast('Vault deactivated.');
      }
    } catch (err) {
      alert('Deactivation error: ' + err.message);
    }
  }

  window.ActivationGate = {
    init: checkStatus,
    openModal: (canClose = true, customMsg = null) => openModal(canClose, customMsg),
    closeModal,
    deactivate,
    getStatus: () => currentLicense,
    isActivated: () => Boolean(currentLicense && currentLicense.activated),
    isDesktop: isDesktopClient
  };

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkStatus);
  } else {
    checkStatus();
  }
})();

