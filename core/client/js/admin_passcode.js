/**
 * Shared Core — Admin Passcode Prompt & Transparent Header Forwarding
 *
 * When ADMIN_PASSCODE is disabled on the vault, this module stays invisible and passes all requests normally.
 * When ADMIN_PASSCODE is active:
 *   1. Injects `X-Admin-Passcode` on same-origin `/api/*` requests once unlocked in sessionStorage.
 *   2. Automatically intercepts `401 ADMIN_PASSCODE_REQUIRED` responses, prompts the admin with a
 *      focused unlock modal, verifies against `POST /api/admin/auth/verify`, and retries cleanly.
 *   3. Syncs `#adminLockStatusBtn` in Studio CMS (/admin) and syncs `window._apiAdminPasscode`.
 */
(function initAdminPasscodeModule() {
  if (typeof window === 'undefined' || window.AdminPasscode) return;

  const STORAGE_KEY = 'vault_admin_passcode_v1';
  let _promptPromise = null;
  let _cachedStatus = null;

  function getPasscode() {
    try {
      return sessionStorage.getItem(STORAGE_KEY) || '';
    } catch (_) {
      return window._apiAdminPasscode || '';
    }
  }

  function setPasscode(code) {
    const clean = String(code || '').trim();
    try {
      if (clean) sessionStorage.setItem(STORAGE_KEY, clean);
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    window._apiAdminPasscode = clean || undefined;
  }

  function clearPasscode() {
    setPasscode('');
  }

  const rawFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;

  async function fetchStatus() {
    if (!rawFetch) return { passcodeRequired: false, unlocked: true };
    try {
      const headers = {};
      const code = getPasscode();
      if (code) headers['X-Admin-Passcode'] = code;
      const res = await rawFetch('/api/admin/auth/status', { headers, cache: 'no-store' });
      if (!res.ok) return { passcodeRequired: false, unlocked: true };
      const data = await res.json();
      _cachedStatus = {
        passcodeRequired: Boolean(data && data.passcodeRequired),
        unlocked: Boolean(!data || !data.passcodeRequired || data.unlocked)
      };
      return _cachedStatus;
    } catch (_) {
      return { passcodeRequired: false, unlocked: true };
    }
  }

  async function verifyPasscode(candidate) {
    if (!rawFetch) return false;
    const clean = String(candidate || '').trim();
    if (!clean) return false;
    const res = await rawFetch('/api/admin/auth/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Passcode': clean
      },
      body: JSON.stringify({ passcode: clean })
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => ({}));
    return Boolean(data && data.success);
  }

  function ensureModalDom() {
    let overlay = document.getElementById('adminPasscodeModal');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'adminPasscodeModal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'adminPasscodeTitle');
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:100020', 'display:none',
      'align-items:center', 'justify-content:center', 'padding:20px',
      'background:rgba(9,13,20,0.78)', 'backdrop-filter:blur(8px)'
    ].join(';');

    overlay.innerHTML = `
      <div style="width:100%;max-width:420px;background:#141b24;color:#e6edf3;border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:24px;box-shadow:0 24px 64px rgba(0,0,0,0.65);font-family:system-ui,-apple-system,sans-serif;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
          <h2 id="adminPasscodeTitle" style="margin:0;font-size:17px;font-weight:700;color:#ffffff;display:flex;align-items:center;gap:8px;">
            <span aria-hidden="true">🔐</span> Admin Passcode Required
          </h2>
          <button type="button" id="adminPasscodeCloseBtn" aria-label="Close" style="background:transparent;border:none;color:#8b949e;font-size:22px;line-height:1;cursor:pointer;padding:2px 6px;">&times;</button>
        </div>
        <p id="adminPasscodeDesc" style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#9da7b3;">
          This studio vault has <code>ADMIN_PASSCODE</code> protection enabled for configuration changes, media scans, and database exports.
        </p>
        <form id="adminPasscodeForm" autocomplete="off">
          <label for="adminPasscodeInput" style="display:block;font-size:11.5px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:#9da7b3;margin-bottom:6px;">
            Admin Passcode
          </label>
          <input
            type="password"
            id="adminPasscodeInput"
            placeholder="Enter ADMIN_PASSCODE..."
            autocomplete="current-password"
            style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#0c1118;color:#ffffff;font-size:14px;outline:none;"
          />
          <div id="adminPasscodeError" role="alert" style="min-height:18px;margin-top:8px;font-size:12px;color:#f87171;"></div>
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px;">
            <button type="button" id="adminPasscodeCancelBtn" style="padding:8px 14px;border-radius:8px;border:1px solid rgba(255,255,255,0.15);background:transparent;color:#c9d1d9;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
            <button type="submit" id="adminPasscodeSubmitBtn" style="padding:8px 16px;border-radius:8px;border:none;background:#3b82f6;color:#ffffff;font-size:13px;font-weight:700;cursor:pointer;">Unlock Admin Session</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(overlay);
    return overlay;
  }

  function promptUnlock({ reason = '' } = {}) {
    if (typeof document === 'undefined' || !document.body) return Promise.resolve(null);
    if (_promptPromise) return _promptPromise;

    _promptPromise = new Promise((resolve) => {
      const overlay = ensureModalDom();
      const form = document.getElementById('adminPasscodeForm');
      const input = document.getElementById('adminPasscodeInput');
      const errEl = document.getElementById('adminPasscodeError');
      const descEl = document.getElementById('adminPasscodeDesc');
      const closeBtn = document.getElementById('adminPasscodeCloseBtn');
      const cancelBtn = document.getElementById('adminPasscodeCancelBtn');
      const submitBtn = document.getElementById('adminPasscodeSubmitBtn');

      if (descEl) {
        descEl.textContent = reason || 'This studio vault protects configuration changes, metadata sync, uploads, and database actions with ADMIN_PASSCODE.';
      }
      if (errEl) errEl.textContent = '';
      if (input) input.value = '';
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Unlock Admin Session';
      }

      const cleanup = (result) => {
        overlay.style.display = 'none';
        document.removeEventListener('keydown', onKeydown);
        form.onsubmit = null;
        closeBtn.onclick = null;
        cancelBtn.onclick = null;
        overlay.onclick = null;
        _promptPromise = null;
        resolve(result);
      };

      const onKeydown = (ev) => {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          cleanup(null);
        }
      };

      document.addEventListener('keydown', onKeydown);
      closeBtn.onclick = () => cleanup(null);
      cancelBtn.onclick = () => cleanup(null);
      overlay.onclick = (ev) => {
        if (ev.target === overlay) cleanup(null);
      };

      form.onsubmit = async (ev) => {
        ev.preventDefault();
        const candidate = (input ? input.value : '').trim();
        if (!candidate) {
          if (errEl) errEl.textContent = 'Please enter the admin passcode.';
          return;
        }
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Verifying...';
        }
        if (errEl) errEl.textContent = '';

        try {
          const ok = await verifyPasscode(candidate);
          if (ok) {
            setPasscode(candidate);
            syncStatusBadge({ passcodeRequired: true, unlocked: true });
            cleanup(candidate);
            return;
          }
          if (errEl) errEl.textContent = 'Incorrect passcode. Please try again.';
        } catch (err) {
          if (errEl) errEl.textContent = err && err.message ? err.message : 'Verification failed.';
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Unlock Admin Session';
          }
        }
      };

      overlay.style.display = 'flex';
      setTimeout(() => {
        try { if (input) input.focus(); } catch (_) {}
      }, 30);
    });

    return _promptPromise;
  }

  function syncStatusBadge(statusOverride = null) {
    const btn = document.getElementById('adminLockStatusBtn');
    if (!btn) return;
    const status = statusOverride || _cachedStatus;
    if (!status || !status.passcodeRequired) {
      btn.style.display = 'none';
      return;
    }
    btn.style.display = 'inline-flex';
    const isUnlocked = Boolean(status.unlocked && getPasscode());
    if (isUnlocked) {
      btn.innerHTML = '<span>🔓</span> Admin Unlocked';
      btn.title = 'Click to lock this browser admin session';
      btn.style.borderColor = 'rgba(16,185,129,0.45)';
      btn.style.color = '#34d399';
    } else {
      btn.innerHTML = '<span>🔒</span> Locked (Unlock)';
      btn.title = 'Enter ADMIN_PASSCODE to enable writes and downloads';
      btn.style.borderColor = 'rgba(245,158,11,0.5)';
      btn.style.color = '#fbbf24';
    }
  }

  async function initAdminPortal() {
    const st = await fetchStatus();
    syncStatusBadge(st);
    const btn = document.getElementById('adminLockStatusBtn');
    if (btn && !btn._adminPasscodeBound) {
      btn._adminPasscodeBound = true;
      btn.addEventListener('click', async () => {
        if (getPasscode()) {
          clearPasscode();
          _cachedStatus = { passcodeRequired: true, unlocked: false };
          syncStatusBadge(_cachedStatus);
        } else {
          const code = await promptUnlock();
          if (code) {
            _cachedStatus = { passcodeRequired: true, unlocked: true };
            syncStatusBadge(_cachedStatus);
          }
        }
      });
    }
    if (st.passcodeRequired && !st.unlocked) {
      const unlockedCode = await promptUnlock({
        reason: 'Enter ADMIN_PASSCODE to unlock Studio CMS write controls and backups.'
      });
      if (unlockedCode) {
        _cachedStatus = { passcodeRequired: true, unlocked: true };
        syncStatusBadge(_cachedStatus);
      }
    }
  }

  function isSameOriginApiRequest(input) {
    try {
      const rawUrl = typeof input === 'string'
        ? input
        : (input && typeof input.url === 'string' ? input.url : '');
      if (!rawUrl) return false;
      const parsed = new URL(rawUrl, window.location.origin);
      return parsed.origin === window.location.origin && parsed.pathname.startsWith('/api/');
    } catch (_) {
      return false;
    }
  }

  function getApiPathname(input) {
    try {
      const rawUrl = typeof input === 'string'
        ? input
        : (input && typeof input.url === 'string' ? input.url : '');
      return new URL(rawUrl, window.location.origin).pathname;
    } catch (_) {
      return '';
    }
  }

  function buildHeadersWithPasscode(input, init, code) {
    const baseHeaders = new Headers(
      (init && init.headers)
        ? init.headers
        : (input && typeof input === 'object' && input.headers ? input.headers : undefined)
    );
    if (code && !baseHeaders.has('X-Admin-Passcode')) {
      baseHeaders.set('X-Admin-Passcode', code);
    }
    return baseHeaders;
  }

  // Transparent fetch wrapper for same-origin /api/* calls
  if (rawFetch && !window.__adminPasscodeFetchPatched) {
    window.__adminPasscodeFetchPatched = true;
    const saved = getPasscode();
    if (saved) window._apiAdminPasscode = saved;

    window.fetch = async function patchedAdminFetch(input, init) {
      if (!isSameOriginApiRequest(input)) {
        return rawFetch(input, init);
      }

      const apiPath = getApiPathname(input);
      // Auth handshake calls handle headers explicitly without triggering recursive prompt loops
      if (apiPath === '/api/admin/auth/status' || apiPath === '/api/admin/auth/verify') {
        return rawFetch(input, init);
      }

      const existingCode = getPasscode();
      const firstInit = existingCode
        ? { ...(init || {}), headers: buildHeadersWithPasscode(input, init, existingCode) }
        : init;

      const res = await rawFetch(input, firstInit);
      if (res.status !== 401) return res;

      // Skip prompting for API-key explorer probes when user hasn't opened passcode flow
      if (apiPath.startsWith('/api/v1/')) return res;

      let errJson = null;
      try {
        const clone = res.clone();
        if ((clone.headers.get('content-type') || '').includes('application/json')) {
          errJson = await clone.json();
        }
      } catch (_) {}

      const needsPasscode = Boolean(
        errJson && (errJson.code === 'ADMIN_PASSCODE_REQUIRED' || String(errJson.error || '').includes('X-Admin-Passcode'))
      );
      if (!needsPasscode) return res;

      // Stored code may have gone stale after server restart with a new passcode
      if (existingCode) clearPasscode();

      const enteredCode = await promptUnlock({
        reason: 'Admin passcode required to complete this vault action.'
      });
      if (!enteredCode) return res;

      const retryInit = {
        ...(init || {}),
        headers: buildHeadersWithPasscode(input, init, enteredCode)
      };
      return rawFetch(input, retryInit);
    };
  }

  window.AdminPasscode = {
    getPasscode,
    setPasscode,
    clearPasscode,
    fetchStatus,
    verifyPasscode,
    promptUnlock,
    syncStatusBadge,
    initAdminPortal
  };
})();
