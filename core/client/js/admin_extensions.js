/**
 * Shared Core — Admin Console Extensions (All 9 Studio Vaults)
 * Provides:
 *  - Unified non-blocking Toast (window.showAdminToast) & async Confirm Dialog (window.adminConfirm)
 *  - Responsive mobile sidebar drawer controller
 *  - Cache & Assets manager (disk usage buckets, safe purge, bounded pre-warm runner)
 *  - Display / Navigation / Map / Refreshed Dynamic Photo Picker server-backed config
 *  - Archive Assistant & Local Qwen3-TTS Voice defaults + Ollama/TTS live probe + DLQ panel
 *  - Security Posture readout & Audit Log viewer with JSON/CSV export
 */
(function() {
  let prewarmPollTimer = null;
  let toastTimer = null;
  let lastAuditCategory = 'all';

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getAuthHeaders(extra) {
    const headers = { ...(extra || {}) };
    try {
      if (typeof window.getAdminPasscodeHeaders === 'function') {
        Object.assign(headers, window.getAdminPasscodeHeaders());
      } else {
        const saved = sessionStorage.getItem('studio_admin_passcode') || localStorage.getItem('studio_admin_passcode');
        if (saved) headers['X-Admin-Passcode'] = saved;
      }
    } catch (_) {}
    return headers;
  }

  // --------------------------------------------------------------------------
  // 1. Unified Toast & Async In-App Confirmation Dialog
  // --------------------------------------------------------------------------
  window.showAdminToast = function(message, type = 'info') {
    let el = document.getElementById('adminToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'adminToast';
      el.className = 'admin-toast';
      document.body.appendChild(el);
    }
    el.className = 'admin-toast';
    if (type === 'success' || type === 'error' || type === 'warning') {
      el.classList.add(`toast-${type}`);
    }
    el.textContent = String(message || '');
    el.style.display = 'block';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (el) el.style.display = 'none';
    }, 3600);
  };

  window.adminConfirm = function(options) {
    const opts = typeof options === 'string'
      ? { title: 'Confirm Action', message: options }
      : (options || {});
    const title = opts.title || 'Confirm Action';
    const message = opts.message || 'Are you sure you want to proceed?';
    const confirmLabel = opts.confirmLabel || 'Confirm';
    const cancelLabel = opts.cancelLabel || 'Cancel';
    const danger = Boolean(opts.danger);

    return new Promise((resolve) => {
      const existing = document.getElementById('adminConfirmOverlay');
      if (existing) existing.remove();

      const overlay = document.createElement('div');
      overlay.id = 'adminConfirmOverlay';
      overlay.className = 'admin-confirm-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'adminConfirmTitle');

      overlay.innerHTML = `
        <div class="admin-confirm-dialog">
          <div class="admin-confirm-header">
            <h3 class="admin-confirm-title" id="adminConfirmTitle">${esc(title)}</h3>
          </div>
          <div class="admin-confirm-body">${esc(message)}</div>
          <div class="admin-confirm-footer">
            <button type="button" class="admin-btn-action" id="adminConfirmCancelBtn">${esc(cancelLabel)}</button>
            <button type="button" class="admin-btn-action ${danger ? 'admin-btn-danger' : 'admin-btn-accent'}" id="adminConfirmOkBtn">${esc(confirmLabel)}</button>
          </div>
        </div>
      `;

      const prevFocus = document.activeElement;
      function cleanup(result) {
        document.removeEventListener('keydown', onKeyDown);
        overlay.remove();
        if (prevFocus && typeof prevFocus.focus === 'function') {
          try { prevFocus.focus(); } catch (_) {}
        }
        resolve(result);
      }

      function onKeyDown(e) {
        if (e.key === 'Escape') cleanup(false);
        else if (e.key === 'Enter' && document.activeElement === overlay.querySelector('#adminConfirmOkBtn')) {
          cleanup(true);
        }
      }

      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) cleanup(false);
      });
      overlay.querySelector('#adminConfirmCancelBtn').addEventListener('click', () => cleanup(false));
      overlay.querySelector('#adminConfirmOkBtn').addEventListener('click', () => cleanup(true));
      document.addEventListener('keydown', onKeyDown);
      document.body.appendChild(overlay);
      overlay.querySelector('#adminConfirmCancelBtn').focus();
    });
  };

  // --------------------------------------------------------------------------
  // 2. Responsive Mobile Sidebar Drawer
  // --------------------------------------------------------------------------
  window.toggleAdminSidebar = function(forceOpen) {
    const sidebar = document.querySelector('.admin-sidebar');
    const backdrop = document.getElementById('adminSidebarBackdrop');
    if (!sidebar) return;
    const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', nextOpen);
    if (backdrop) backdrop.classList.toggle('open', nextOpen);
  };

  // --------------------------------------------------------------------------
  // 3. Display, Navigation, Map & Refreshed Dynamic Photo Picker Config
  // --------------------------------------------------------------------------
  window.loadAdminDisplayExtensions = async function() {
    try {
      const res = await fetch('/api/admin/display-config', { headers: getAuthHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      const cfg = data.config || {};
      const caps = data.capabilities || {};

      const setChecked = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
      const setVal = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = String(v); };

      setChecked('adminPrefChapterThumbs', cfg.chapterThumbsEnabled !== false);
      setChecked('adminPrefChapterTitles', cfg.chapterTitlesEnabled !== false);
      setChecked('adminPrefMonochromeCatalog', cfg.monochromeCatalogMode !== false);
      setVal('adminPrefDefaultNavMode', cfg.defaultNavMode || 'auto');
      setChecked('adminPrefShowNavModeToggle', cfg.showNavModeToggle !== false);

      const mapCard = document.getElementById('adminMapDefaultsCard');
      if (mapCard) {
        mapCard.style.display = caps.hasMap ? '' : 'none';
      }
      setVal('adminPrefDefaultMapTheme', cfg.defaultMapTheme || 'midnight');
      setVal('adminPrefDefaultMapPin', cfg.defaultMapPin || '');

      setChecked('adminPrefDynPortraitsEnabled', cfg.dynPickerEnabled !== false);
      setChecked('adminPrefDynPickerShowSetNumber', cfg.dynPickerShowSetNumber !== false);
      setChecked('adminPrefDynPickerMonochrome', cfg.dynPickerMonochrome !== false);
    } catch (_) {}
  };

  window.saveAdminDisplayExtensions = async function(silent = false) {
    const getChecked = (id, dflt) => { const el = document.getElementById(id); return el ? el.checked : dflt; };
    const getVal = (id, dflt) => { const el = document.getElementById(id); return el ? el.value : dflt; };

    const payload = {
      chapterThumbsEnabled: getChecked('adminPrefChapterThumbs', true),
      chapterTitlesEnabled: getChecked('adminPrefChapterTitles', true),
      monochromeCatalogMode: getChecked('adminPrefMonochromeCatalog', true),
      defaultNavMode: getVal('adminPrefDefaultNavMode', 'auto'),
      showNavModeToggle: getChecked('adminPrefShowNavModeToggle', true),
      defaultMapTheme: getVal('adminPrefDefaultMapTheme', 'midnight'),
      defaultMapPin: getVal('adminPrefDefaultMapPin', ''),
      dynPickerEnabled: getChecked('adminPrefDynPortraitsEnabled', true),
      dynPickerShowSetNumber: getChecked('adminPrefDynPickerShowSetNumber', true),
      dynPickerMonochrome: getChecked('adminPrefDynPickerMonochrome', true)
    };

    try {
      const res = await fetch('/api/admin/display-config', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Save failed');

      // Mirror lightweight preferences to localStorage for instant client reads
      try {
        localStorage.setItem('vault_display_config_v1', JSON.stringify(data.config));
        localStorage.setItem('cptjack_map_theme_v1', data.config.defaultMapTheme || 'midnight');
      } catch (_) {}

      if (!silent) window.showAdminToast('Catalog, navigation & picker settings saved.', 'success');
      return true;
    } catch (err) {
      if (!silent) window.showAdminToast('Failed to save display settings: ' + err.message, 'error');
      return false;
    }
  };

  // --------------------------------------------------------------------------
  // 4. Cache & Assets Manager
  // --------------------------------------------------------------------------
  function renderPrewarmState(pw) {
    const statusEl = document.getElementById('adminPrewarmStatusText');
    const fillEl = document.getElementById('adminPrewarmProgressFill');
    const detailEl = document.getElementById('adminPrewarmDetailText');
    const startBtn = document.getElementById('adminPrewarmStartBtn');
    const cancelBtn = document.getElementById('adminPrewarmCancelBtn');
    if (!statusEl || !fillEl) return;

    const st = pw || { status: 'idle', total: 0, processed: 0, fetched: 0, skipped: 0, failed: 0 };
    const pct = st.total > 0 ? Math.min(100, Math.round((st.processed / st.total) * 100)) : 0;
    fillEl.style.width = `${pct}%`;

    const isRunning = st.status === 'running';
    if (startBtn) startBtn.disabled = isRunning;
    if (cancelBtn) cancelBtn.style.display = isRunning ? 'inline-flex' : 'none';

    statusEl.textContent = isRunning
      ? `Running (${pct}%) — ${st.currentItem || 'Working...'}`
      : `Status: ${st.status.toUpperCase()}${st.total ? ` (${st.processed}/${st.total})` : ''}`;

    if (detailEl) {
      detailEl.textContent = st.total
        ? `Fetched: ${st.fetched} • Skipped (cached): ${st.skipped} • Failed: ${st.failed}`
        : 'Select targets and batch size to pre-warm cached catalog artwork sequentially.';
    }

    if (isRunning && !prewarmPollTimer) {
      prewarmPollTimer = setInterval(pollPrewarmStatus, 1500);
    } else if (!isRunning && prewarmPollTimer) {
      clearInterval(prewarmPollTimer);
      prewarmPollTimer = null;
    }
  }

  async function pollPrewarmStatus() {
    try {
      const res = await fetch('/api/admin/cache/prewarm/status', { headers: getAuthHeaders() });
      if (!res.ok) return;
      const pw = await res.json();
      renderPrewarmState(pw);
      if (pw.status !== 'running') {
        window.loadAdminCacheStats(true);
      }
    } catch (_) {}
  }

  window.loadAdminCacheStats = async function(skipToast = false) {
    const grid = document.getElementById('adminCacheBucketsGrid');
    const summaryEl = document.getElementById('adminCacheTotalSummary');
    const prewarmCard = document.getElementById('adminCachePrewarmCard');
    if (!grid) return;

    try {
      const res = await fetch('/api/admin/cache/stats', { headers: getAuthHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      if (summaryEl) {
        summaryEl.textContent = `${data.formattedTotal || '0 B'} across ${data.totalFiles || 0} cached files`;
      }

      const buckets = Array.isArray(data.buckets) ? data.buckets : [];
      const hasPrewarmable = buckets.some((b) => b.prewarmable);
      if (prewarmCard) prewarmCard.style.display = hasPrewarmable ? '' : 'none';

      if (!buckets.length) {
        grid.innerHTML = '<div style="color:var(--admin-text-muted); font-size:13px;">No cache buckets configured for this vault.</div>';
      } else {
        grid.innerHTML = buckets.map((b) => `
          <div class="admin-cache-card">
            <div class="admin-cache-card-top">
              <div class="admin-cache-card-title">${esc(b.label)}</div>
              <span class="admin-badge ${b.category === 'image' ? 'badge-info' : 'badge-healthy'}">${esc(b.category)}</span>
            </div>
            <div class="admin-cache-card-meta">${esc(b.formattedSize)} &bull; ${Number(b.fileCount || 0).toLocaleString()} files</div>
            <div class="admin-cache-card-actions">
              <span style="font-size:11px; color:var(--admin-text-dim);">${b.exists ? 'Active directory' : 'Empty'}</span>
              <button type="button" class="admin-btn-action admin-btn-sm admin-btn-danger" data-purge-bucket="${esc(b.id)}" data-purge-label="${esc(b.label)}">Purge</button>
            </div>
          </div>
        `).join('');

        grid.querySelectorAll('[data-purge-bucket]').forEach((btn) => {
          btn.addEventListener('click', () => {
            window.purgeAdminCacheBucket(btn.dataset.purgeBucket, btn.dataset.purgeLabel);
          });
        });
      }

      renderPrewarmState(data.prewarm);
    } catch (err) {
      grid.innerHTML = `<div style="color:#f87171; font-size:13px;">Failed to load cache stats: ${esc(err.message)}</div>`;
      if (!skipToast) window.showAdminToast('Could not load cache statistics.', 'error');
    }
  };

  window.purgeAdminCacheBucket = async function(bucketId, label) {
    const isAll = bucketId === 'all-images';
    const ok = await window.adminConfirm({
      title: isAll ? 'Purge All Image Caches?' : `Purge ${label || bucketId}?`,
      message: isAll
        ? 'This removes cached covers, clip thumbnails, sample stills, contact sheets, and teasers. Original media files and database rows are untouched.'
        : `This deletes all cached files inside "${label || bucketId}". Items will re-fetch automatically when viewed.`,
      confirmLabel: isAll ? 'Purge All Images' : 'Purge Bucket',
      danger: true
    });
    if (!ok) return;

    try {
      const res = await fetch('/api/admin/cache/purge', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ bucketId })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Purge failed');
      window.showAdminToast(`Removed ${data.removedFiles || 0} cached files.`, 'success');
      window.loadAdminCacheStats(true);
    } catch (err) {
      window.showAdminToast('Purge failed: ' + err.message, 'error');
    }
  };

  window.startAdminPrewarm = async function() {
    const targets = [];
    if (document.getElementById('adminPrewarmCovers')?.checked) targets.push('covers');
    if (document.getElementById('adminPrewarmClips')?.checked) targets.push('clip_thumbs');
    if (!targets.length) {
      window.showAdminToast('Select at least one asset type to pre-warm.', 'warning');
      return;
    }
    const limit = Number.parseInt(document.getElementById('adminPrewarmLimit')?.value || '25', 10) || 25;
    try {
      const res = await fetch('/api/admin/cache/prewarm/start', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ targets, limit })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to start pre-warm');
      renderPrewarmState(data.state);
      window.showAdminToast('Pre-warm job started.', 'success');
    } catch (err) {
      window.showAdminToast('Pre-warm failed: ' + err.message, 'error');
    }
  };

  window.cancelAdminPrewarm = async function() {
    try {
      await fetch('/api/admin/cache/prewarm/cancel', {
        method: 'POST',
        headers: getAuthHeaders()
      });
      window.showAdminToast('Pre-warm cancellation requested.', 'warning');
    } catch (_) {}
  };

  // --------------------------------------------------------------------------
  // 5. Archive Assistant, Local Qwen3-TTS Voice & AI Dead-Letter Queue
  // --------------------------------------------------------------------------
  window.loadAdminAssistantSettings = async function() {
    try {
      const [cfgRes, statusRes] = await Promise.all([
        fetch('/api/admin/assistant-defaults', { headers: getAuthHeaders() }),
        fetch('/api/chat/status', { cache: 'no-store' }).catch(() => null)
      ]);
      const cfgData = cfgRes.ok ? await cfgRes.json() : {};
      const statusData = statusRes && statusRes.ok ? await statusRes.json() : {};
      const defs = cfgData.defaults || {};

      const geminiBadge = document.getElementById('adminAssistantGeminiBadge');
      if (geminiBadge) {
        const configured = Boolean(cfgData.geminiKeyConfigured || statusData.geminiAvailable);
        geminiBadge.className = `admin-badge ${configured ? 'badge-healthy' : 'badge-warning'}`;
        geminiBadge.textContent = configured ? 'GEMINI CONFIGURED (SERVER)' : 'OFFLINE / NO GEMINI KEY';
      }

      const setVal = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = String(v); };
      const setChecked = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };

      setVal('adminAsstPersona', defs.persona || 'curator');
      setChecked('adminAsstGrounding', defs.groundingEnabled !== false);
      setChecked('adminAsstStreaming', defs.streamingEnabled !== false);
      setChecked('adminAsstSafety', defs.safetyFilterLevel !== false);
      setVal('adminAsstOllamaUrl', defs.ollamaEndpoint || 'http://127.0.0.1:11434');
      setVal('adminAsstOllamaModel', defs.ollamaModel || 'gemma3:4b');

      setChecked('adminTtsEnabled', Boolean(defs.ttsEnabled));
      setVal('adminTtsEndpoint', defs.ttsEndpoint || 'http://127.0.0.1:8880');
      setVal('adminTtsModel', defs.ttsModel || 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice');
      setVal('adminTtsVoice', defs.ttsVoice || 'Vivian');
      setVal('adminTtsLanguage', defs.ttsLanguage || 'English');
      setVal('adminTtsSpeed', defs.ttsSpeed != null ? defs.ttsSpeed : 1.0);
      const speedLbl = document.getElementById('adminTtsSpeedLabel');
      if (speedLbl) speedLbl.textContent = `${Number(defs.ttsSpeed || 1.0).toFixed(2)}x`;

      const voiceSel = document.getElementById('adminTtsVoice');
      if (voiceSel && Array.isArray(statusData.ttsVoices) && statusData.ttsVoices.length) {
        const cur = defs.ttsVoice || voiceSel.value;
        voiceSel.innerHTML = statusData.ttsVoices.map((v) => {
          const id = typeof v === 'string' ? v : (v.id || v.name || '');
          const lbl = typeof v === 'string' ? v : (v.label || v.name || v.id || '');
          return `<option value="${esc(id)}">${esc(lbl)}</option>`;
        }).join('');
        if (cur) voiceSel.value = cur;
      }

      window.loadAdminAiDlq();
    } catch (_) {}
  };

  window.saveAdminAssistantSettings = async function() {
    const payload = {
      persona: document.getElementById('adminAsstPersona')?.value || 'curator',
      groundingEnabled: Boolean(document.getElementById('adminAsstGrounding')?.checked),
      streamingEnabled: Boolean(document.getElementById('adminAsstStreaming')?.checked),
      safetyFilterLevel: Boolean(document.getElementById('adminAsstSafety')?.checked),
      ollamaEndpoint: document.getElementById('adminAsstOllamaUrl')?.value || 'http://127.0.0.1:11434',
      ollamaModel: document.getElementById('adminAsstOllamaModel')?.value || 'gemma3:4b',
      ttsEnabled: Boolean(document.getElementById('adminTtsEnabled')?.checked),
      ttsEndpoint: document.getElementById('adminTtsEndpoint')?.value || 'http://127.0.0.1:8880',
      ttsModel: document.getElementById('adminTtsModel')?.value || 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice',
      ttsVoice: document.getElementById('adminTtsVoice')?.value || 'Vivian',
      ttsLanguage: document.getElementById('adminTtsLanguage')?.value || 'English',
      ttsSpeed: Number(document.getElementById('adminTtsSpeed')?.value || 1.0)
    };
    try {
      const res = await fetch('/api/admin/assistant-defaults', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Save failed');
      window.showAdminToast('Archive Assistant & voice defaults saved.', 'success');
    } catch (err) {
      window.showAdminToast('Failed to save assistant defaults: ' + err.message, 'error');
    }
  };

  window.probeAdminOllama = async function() {
    const out = document.getElementById('adminAsstOllamaStatus');
    const url = document.getElementById('adminAsstOllamaUrl')?.value || 'http://127.0.0.1:11434';
    if (out) out.textContent = 'Probing local Ollama endpoint...';
    try {
      const res = await fetch(`/api/chat/ollama/models?url=${encodeURIComponent(url)}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.online) {
        const list = Array.isArray(data.models) ? data.models : [];
        if (out) out.textContent = `Online — ${list.length} model(s) detected${list.length ? `: ${list.slice(0, 6).join(', ')}` : ''}`;
        if (list.length) {
          const modelInput = document.getElementById('adminAsstOllamaModel');
          if (modelInput && !list.includes(modelInput.value)) modelInput.value = list[0];
        }
        window.showAdminToast('Ollama connection verified.', 'success');
      } else {
        if (out) out.textContent = data.error || 'Offline — start Ollama locally to use on-device models.';
      }
    } catch (err) {
      if (out) out.textContent = 'Probe error: ' + err.message;
    }
  };

  window.probeAdminTts = async function() {
    const out = document.getElementById('adminTtsStatusText');
    const url = document.getElementById('adminTtsEndpoint')?.value || 'http://127.0.0.1:8880';
    if (out) out.textContent = 'Checking local TTS server...';
    try {
      const res = await fetch(`/api/chat/tts/status?url=${encodeURIComponent(url)}`, { cache: 'no-store' });
      const data = await res.json();
      if (out) {
        out.textContent = data.online
          ? `Online — ${Array.isArray(data.models) ? data.models.length : 0} model(s) ready`
          : (data.error || 'Offline — Qwen3-TTS server not reachable on localhost.');
      }
    } catch (err) {
      if (out) out.textContent = 'Status error: ' + err.message;
    }
  };

  window.testAdminTtsVoice = async function() {
    const payload = {
      text: 'Archive Assistant voice synthesis check is ready.',
      modules: {
        ttsEndpoint: document.getElementById('adminTtsEndpoint')?.value || 'http://127.0.0.1:8880',
        ttsModel: document.getElementById('adminTtsModel')?.value || 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice',
        ttsVoice: document.getElementById('adminTtsVoice')?.value || 'Vivian',
        ttsLanguage: document.getElementById('adminTtsLanguage')?.value || 'English',
        ttsSpeed: Number(document.getElementById('adminTtsSpeed')?.value || 1.0)
      }
    };
    try {
      const res = await fetch('/api/chat/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
      window.showAdminToast('Playing voice test sample.', 'success');
    } catch (err) {
      window.showAdminToast('TTS test failed: ' + err.message, 'warning');
    }
  };

  window.loadAdminAiDlq = async function() {
    const body = document.getElementById('adminAiDlqBody');
    const badge = document.getElementById('adminAiDlqCountBadge');
    if (!body) return;
    try {
      const res = await fetch('/api/admin/ai/dlq', { headers: getAuthHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      const entries = Array.isArray(data.entries) ? data.entries : [];
      if (badge) {
        badge.textContent = `${data.count || 0} Failures`;
        badge.className = `admin-badge ${(data.count || 0) > 0 ? 'badge-warning' : 'badge-healthy'}`;
      }
      if (!entries.length) {
        body.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:18px; color:var(--admin-text-muted);">No dead-letter queue entries.</td></tr>';
        return;
      }
      body.innerHTML = entries.map((e) => `
        <tr>
          <td style="white-space:nowrap; font-family:var(--font-mono); font-size:11px;">${esc(e.timestamp ? new Date(e.timestamp).toLocaleString() : '—')}</td>
          <td>${esc(e.task || 'ai_job')}</td>
          <td>${esc(e.setId != null ? `#${e.setId}` : '—')}</td>
          <td style="color:#fca5a5; word-break:break-word;">${esc(e.error || '')}</td>
        </tr>
      `).join('');
    } catch (err) {
      body.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:18px; color:#f87171;">Failed to read DLQ: ${esc(err.message)}</td></tr>`;
    }
  };

  window.clearAdminAiDlq = async function() {
    const ok = await window.adminConfirm({
      title: 'Clear AI Dead-Letter Queue?',
      message: 'This clears all recorded failed AI background job entries from ai_dlq.jsonl.',
      confirmLabel: 'Clear Queue',
      danger: true
    });
    if (!ok) return;
    try {
      const res = await fetch('/api/admin/ai/dlq/clear', {
        method: 'POST',
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Clear failed');
      window.showAdminToast('AI DLQ cleared.', 'success');
      window.loadAdminAiDlq();
    } catch (err) {
      window.showAdminToast('Failed to clear DLQ: ' + err.message, 'error');
    }
  };

  // --------------------------------------------------------------------------
  // 6. Security Posture & Admin Audit Log
  // --------------------------------------------------------------------------
  window.loadAdminSecurityPosture = async function() {
    const grid = document.getElementById('adminSecurityPostureGrid');
    if (!grid) return;
    try {
      const res = await fetch('/api/admin/security/posture', { headers: getAuthHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      const items = [
        { label: 'Admin Passcode', value: data.passcodeConfigured ? (data.sessionUnlocked ? 'Enabled & Unlocked' : 'Enabled (Locked)') : 'Not Set (Local Mode)', cls: data.passcodeConfigured ? 'online' : 'warn' },
        { label: 'Gemini API Key', value: data.geminiKeyConfigured ? 'Configured (Server-Only)' : 'Not Configured', cls: data.geminiKeyConfigured ? 'online' : 'warn' },
        { label: 'Security Headers', value: data.xPoweredByDisabled ? 'Hardened (CSP + No X-Powered-By)' : 'Default', cls: 'online' },
        { label: 'Audit Entries', value: `${Number(data.auditLogCount || 0).toLocaleString()} events`, cls: 'online' },
        { label: 'AI DLQ Items', value: `${Number(data.dlqCount || 0).toLocaleString()} failures`, cls: data.dlqCount > 0 ? 'warn' : 'online' },
        { label: 'Age Gate Mode', value: data.statelessAgeGateSupported ? '18+ DoB + Stateless Ready' : 'Standard', cls: 'online' }
      ];

      grid.innerHTML = items.map((it) => `
        <div class="admin-posture-item">
          <div class="admin-posture-label">${esc(it.label)}</div>
          <div class="admin-posture-value"><span class="admin-status-dot ${it.cls}">${esc(it.value)}</span></div>
        </div>
      `).join('');
    } catch (err) {
      grid.innerHTML = `<div style="color:#f87171; font-size:13px;">Failed to load security posture: ${esc(err.message)}</div>`;
    }
  };

  window.loadAdminAuditLog = async function(category) {
    if (typeof category === 'string') lastAuditCategory = category;
    const body = document.getElementById('adminAuditLogBody');
    if (!body) return;
    try {
      const q = lastAuditCategory && lastAuditCategory !== 'all' ? `?category=${encodeURIComponent(lastAuditCategory)}&limit=100` : '?limit=100';
      const res = await fetch(`/api/admin/audit${q}`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      const entries = Array.isArray(data.entries) ? data.entries : [];
      if (!entries.length) {
        body.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:18px; color:var(--admin-text-muted);">No audit log entries recorded yet.</td></tr>';
        return;
      }
      body.innerHTML = entries.map((e) => {
        const badgeCls = e.status === 'error' ? 'badge-danger' : (e.status === 'warning' ? 'badge-warning' : 'badge-healthy');
        return `
          <tr>
            <td style="white-space:nowrap; font-family:var(--font-mono); font-size:11px;">${esc(e.timestamp ? new Date(e.timestamp).toLocaleString() : '—')}</td>
            <td><span class="admin-badge badge-info">${esc(e.category || 'admin')}</span></td>
            <td style="font-family:var(--font-mono); font-size:11px;">${esc(e.action || '')}</td>
            <td><span class="admin-badge ${badgeCls}">${esc(e.status || 'ok')}</span></td>
            <td style="word-break:break-word;">${esc(e.summary || '')}</td>
          </tr>
        `;
      }).join('');
    } catch (err) {
      body.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:18px; color:#f87171;">Failed to load audit log: ${esc(err.message)}</td></tr>`;
    }
  };

  window.exportAdminAuditLog = function(format) {
    const fmt = format === 'csv' ? 'csv' : 'json';
    const cat = lastAuditCategory && lastAuditCategory !== 'all' ? `&category=${encodeURIComponent(lastAuditCategory)}` : '';
    const url = `/api/admin/audit/export?format=${fmt}${cat}`;
    const headers = getAuthHeaders();
    fetch(url, { headers })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `vault-audit-log.${fmt}`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 500);
        window.showAdminToast(`Exported audit log (${fmt.toUpperCase()}).`, 'success');
      })
      .catch((err) => window.showAdminToast('Export failed: ' + err.message, 'error'));
  };

  // --------------------------------------------------------------------------
  // 7. Docs & Live Assistant Slash Command Reference
  // --------------------------------------------------------------------------
  let docsCommandsCache = [];
  let activeDocsCategory = 'All';

  function renderDocsCommands() {
    const body = document.getElementById('adminDocsCommandsBody');
    const countEl = document.getElementById('adminDocsCommandCount');
    const query = (document.getElementById('adminDocsSearchInput')?.value || '').trim().toLowerCase();
    if (!body) return;

    const filtered = docsCommandsCache.filter((c) => {
      if (activeDocsCategory !== 'All' && (c.category || 'General') !== activeDocsCategory) return false;
      if (!query) return true;
      const hay = `${c.name} ${(c.aliases || []).join(' ')} ${c.syntax || ''} ${c.description || ''} ${c.category || ''}`.toLowerCase();
      return hay.includes(query);
    });

    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} of ${docsCommandsCache.length} live slash commands (synced from /api/chat/status).`;
    }

    if (!filtered.length) {
      body.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:18px; color:var(--admin-text-muted);">No commands match your filter.</td></tr>';
      return;
    }

    body.innerHTML = filtered.map((c) => {
      const aliases = Array.isArray(c.aliases) && c.aliases.length ? ` <span style="color:var(--admin-text-dim); font-size:10.5px;">(${esc(c.aliases.join(', '))})</span>` : '';
      const ex = c.example || `/${c.name}`;
      return `
        <tr>
          <td style="white-space:nowrap;"><code>${esc(c.syntax || '/' + c.name)}</code>${aliases}</td>
          <td><span class="admin-badge badge-info">${esc(c.category || 'General')}</span></td>
          <td style="color:var(--admin-text-muted);">${esc(c.description || '')}</td>
          <td style="white-space:nowrap;"><code>${esc(ex)}</code></td>
          <td style="text-align:right;">
            <button type="button" class="admin-btn-action admin-btn-sm" data-copy-cmd="${esc(ex)}">Copy</button>
          </td>
        </tr>
      `;
    }).join('');

    body.querySelectorAll('[data-copy-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.dataset.copyCmd || '';
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(text)
            .then(() => window.showAdminToast(`Copied "${text}"`, 'success'))
            .catch(() => window.showAdminToast(`Command: ${text}`, 'info'));
        } else {
          window.showAdminToast(`Command: ${text}`, 'info');
        }
      });
    });
  }

  function renderDocsCategories() {
    const wrap = document.getElementById('adminDocsCategoryChips');
    if (!wrap) return;
    const cats = ['All'];
    for (const c of docsCommandsCache) {
      const cat = c.category || 'General';
      if (!cats.includes(cat)) cats.push(cat);
    }
    wrap.innerHTML = cats.map((cat) => (
      `<button type="button" class="admin-chip${cat === activeDocsCategory ? ' active' : ''}" data-docs-cat="${esc(cat)}">${esc(cat)}</button>`
    )).join('');
    wrap.querySelectorAll('[data-docs-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeDocsCategory = btn.dataset.docsCat || 'All';
        renderDocsCategories();
        renderDocsCommands();
      });
    });
  }

  window.filterAdminDocsCommands = function() {
    renderDocsCommands();
  };

  window.loadAdminDocs = async function(forceRefresh = false) {
    const body = document.getElementById('adminDocsCommandsBody');
    if (!body) return;
    if (!forceRefresh && docsCommandsCache.length) {
      renderDocsCategories();
      renderDocsCommands();
      return;
    }
    try {
      const res = await fetch('/api/chat/status', { cache: 'no-store' });
      const data = await res.json();
      docsCommandsCache = Array.isArray(data.commands) ? data.commands : [];
      renderDocsCategories();
      renderDocsCommands();
    } catch (err) {
      body.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:18px; color:#f87171;">Failed to load live commands: ${esc(err.message)}</td></tr>`;
    }
  };

  // --------------------------------------------------------------------------
  // 8. Wire Extension Tab Loading & Save Hooks
  // --------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    const speedInput = document.getElementById('adminTtsSpeed');
    if (speedInput) {
      speedInput.addEventListener('input', () => {
        const lbl = document.getElementById('adminTtsSpeedLabel');
        if (lbl) lbl.textContent = `${Number(speedInput.value || 1).toFixed(2)}x`;
      });
    }

    const origSwitch = window.switchAdminTab;
    if (typeof origSwitch === 'function') {
      window.switchAdminTab = function(tabName) {
        origSwitch(tabName);
        window.toggleAdminSidebar(false);
        if (tabName === 'cache') window.loadAdminCacheStats(true);
        else if (tabName === 'prefs') window.loadAdminDisplayExtensions();
        else if (tabName === 'ai') window.loadAdminAssistantSettings();
        else if (tabName === 'docs') window.loadAdminDocs(false);
        else if (tabName === 'vaultHealth') {
          window.loadAdminSecurityPosture();
          window.loadAdminAuditLog();
        }
      };
    }

    // Wrap saveDisplayPreferences so saving prefs also persists server-backed display/nav/map/picker config
    const origSavePrefs = window.saveDisplayPreferences;
    if (typeof origSavePrefs === 'function') {
      window.saveDisplayPreferences = async function(...args) {
        const res = await origSavePrefs.apply(this, args);
        await window.saveAdminDisplayExtensions(true);
        return res;
      };
    }

    // Check active tab on initial load
    const activeBtn = document.querySelector('.admin-nav-btn.active');
    const activeTab = activeBtn?.dataset?.tab;
    if (activeTab === 'cache') window.loadAdminCacheStats(true);
    else if (activeTab === 'prefs') window.loadAdminDisplayExtensions();
    else if (activeTab === 'ai') window.loadAdminAssistantSettings();
    else if (activeTab === 'docs') window.loadAdminDocs(false);
    else if (activeTab === 'vaultHealth') {
      window.loadAdminSecurityPosture();
      window.loadAdminAuditLog();
    }
  });
})();
