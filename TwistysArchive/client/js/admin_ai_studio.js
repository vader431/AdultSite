/**
 * StudioSites AI Vision Studio & Interactive Editorial Assistant
 * Universal Admin Module for Ollama Local LLMs, Multimodal Vision, and Studio Aesthetic Personas.
 */

(function () {
  'use strict';

  let state = {
    online: false,
    ollamaUrl: 'http://localhost:11434',
    currentModel: 'llama3.2-vision:11b',
    personaId: '',
    personas: {},
    activePersona: null,
    modelTiers: {},
    installedModels: [],
    sampleReleases: [],
    selectedRelease: null,
    isProcessing: false,
    lastResult: null
  };

  /**
   * Escape HTML utility
   */
  function esc(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Main entry point when switching to tab 'ai'
   */
  window.loadAiStudio = async function () {
    const container = document.getElementById('aiStudioContainer');
    if (!container) return;

    container.innerHTML = `
      <div style="padding:40px; text-align:center; color:var(--admin-text-muted);">
        <div style="font-size:24px; margin-bottom:12px;">⚡</div>
        <div>Probing Local LLM Engine & Discovering Models...</div>
      </div>
    `;

    try {
      const [modelsRes, sampleRes] = await Promise.all([
        fetch('/api/ai/models').then(r => r.json()).catch(err => ({ success: false, error: err.message })),
        fetch('/api/ai/releases-sample?limit=50').then(r => r.json()).catch(() => ({ releases: [] }))
      ]);

      if (modelsRes.success) {
        state.online = Boolean(modelsRes.online);
        state.ollamaUrl = modelsRes.url || 'http://localhost:11434';
        state.currentModel = modelsRes.currentModel || 'llama3.2-vision:11b';
        state.modelTiers = modelsRes.modelTiers || {};
        state.personas = modelsRes.allPersonas || {};
        state.activePersona = modelsRes.personaPreset || null;
        state.personaId = state.activePersona?.id || Object.keys(state.personas)[0] || '';
        state.installedModels = modelsRes.models || [];
      } else {
        state.online = false;
        state.personas = modelsRes.allPersonas || {};
        state.activePersona = modelsRes.personaPreset || null;
      }

      state.sampleReleases = sampleRes.releases || [];
      if (state.sampleReleases.length > 0 && !state.selectedRelease) {
        state.selectedRelease = state.sampleReleases[0];
      }

      renderAiStudio();
    } catch (err) {
      console.error('[AI Studio] Init failed:', err);
      container.innerHTML = `
        <div style="padding:30px; text-align:center; color:var(--admin-accent-ruby);">
          Failed to initialize AI Vision Studio: ${esc(err.message)}
        </div>
      `;
    }
  };

  /**
   * Render the full AI Studio 2-column layout
   */
  function renderAiStudio() {
    const container = document.getElementById('aiStudioContainer');
    if (!container) return;

    container.innerHTML = `
      <div class="ai-studio-grid">
        <!-- LEFT COLUMN: Engine & Model Controls -->
        <div class="ai-studio-col-left">
          <!-- Connection & Status Card -->
          <div class="admin-card">
            <div class="admin-card-header">
              <h2 class="admin-card-title">Local Engine &amp; Hardware Telemetry</h2>
              <span class="admin-badge ${state.online ? 'badge-healthy' : 'badge-warning'}" id="aiStatusBadge">
                ${state.online ? '● Online (:11434)' : '○ Offline (Fallback Synthesizer)'}
              </span>
            </div>
            <div style="padding:16px 0;">
              <label class="admin-form-label">Ollama Host URL</label>
              <div style="display:flex; gap:8px; margin-bottom:14px;">
                <input type="text" id="aiOllamaUrlInput" class="admin-input" value="${esc(state.ollamaUrl)}" placeholder="http://localhost:11434" style="flex:1;">
                <button type="button" class="admin-btn-action" onclick="window.testAiConnection()">🔄 Probe</button>
              </div>

              <label class="admin-form-label">Active Inference Model</label>
              <select id="aiModelSelect" class="admin-select" style="width:100%; margin-bottom:14px;" onchange="window.onAiModelChange(this.value)">
                ${renderModelOptions()}
              </select>

              <label class="admin-form-label">Studio Aesthetic Persona</label>
              <select id="aiPersonaSelect" class="admin-select" style="width:100%; margin-bottom:10px;" onchange="window.onPersonaChange(this.value)">
                ${renderPersonaOptions()}
              </select>

              <!-- Persona Tone Hint -->
              <div id="aiPersonaDetails" class="ai-persona-hint-box">
                ${renderPersonaDetails()}
              </div>

              <div style="margin-top:16px; display:flex; justify-content:space-between; align-items:center;">
                <button type="button" class="admin-btn-action admin-btn-accent" onclick="window.saveAiStudioConfig()">
                  💾 Save Engine Settings
                </button>
                <button type="button" class="admin-btn-action" style="font-size:11.5px;" onclick="window.triggerDeterministicFallback()">
                  ⚡ Test Offline Synthesizer
                </button>
              </div>
            </div>
          </div>

          <!-- Hardware Acceleration & Provider Card -->
          <div class="admin-card" style="margin-top:20px;">
            <div class="admin-card-header">
              <h2 class="admin-card-title">Computer Vision &amp; DirectML Providers</h2>
              <span class="admin-badge badge-info">Hardware Acceleration</span>
            </div>
            <div style="padding:16px 0;">
              <label class="admin-form-label">Vision Provider Mode</label>
              <select id="aiVisionProvider" class="admin-select" style="width:100%; margin-bottom:12px;">
                <option value="DirectML" selected>DirectML (DirectX 12 / Universal GPU)</option>
                <option value="CUDA">NVIDIA CUDA / TensorRT</option>
                <option value="CPU">CPU Fallback</option>
              </select>
              <div style="font-size:11.5px; color:var(--admin-text-muted); line-height:1.5;">
                DirectML accelerates WD-14 Danbooru tagging and ONNX face embedding across both AMD and NVIDIA GPUs.
              </div>
            </div>
          </div>
        </div>

        <!-- RIGHT COLUMN: Interactive Scene Inspector & Editorial Studio -->
        <div class="ai-studio-col-right">
          <!-- Scene Selector & Preview Card -->
          <div class="admin-card">
            <div class="admin-card-header">
              <h2 class="admin-card-title">Scene Keyframe &amp; Vision Inspector</h2>
              <span class="admin-badge badge-healthy" id="aiSelectedReleaseId">
                ${state.selectedRelease ? `#${state.selectedRelease.set_number || state.selectedRelease.id}` : 'No Scene'}
              </span>
            </div>
            <div style="padding:16px 0;">
              <label class="admin-form-label">Select Release from Vault</label>
              <select id="aiReleaseSelect" class="admin-select" style="width:100%; margin-bottom:16px;" onchange="window.onReleaseSelect(this.value)">
                ${state.sampleReleases.map(r => `
                  <option value="${esc(r.id)}" ${state.selectedRelease && state.selectedRelease.id === r.id ? 'selected' : ''}>
                    ${r.set_number ? `#${r.set_number} - ` : ''}${esc(r.title)} (${esc(r.performerName || r.model_name || 'Featured')})
                  </option>
                `).join('')}
              </select>

              <!-- Media Preview Area -->
              <div class="ai-preview-container">
                <div class="ai-preview-thumb-wrap">
                  <img id="aiPreviewImg" src="${getReleaseCoverUrl(state.selectedRelease)}" alt="Cover" class="ai-preview-thumb" onerror="this.src='/images/placeholder.svg'">
                  <div class="ai-preview-meta-overlay">
                    <span id="aiPreviewRes">${state.selectedRelease?.resolution || '4K UHD'}</span>
                    <span id="aiPreviewDuration">${state.selectedRelease?.video_duration ? formatDur(state.selectedRelease.video_duration) : 'Photoset'}</span>
                  </div>
                </div>
                <div class="ai-preview-info">
                  <h3 id="aiPreviewTitle" class="ai-preview-title">${esc(state.selectedRelease?.title || 'No Release Selected')}</h3>
                  <div id="aiPreviewPerformer" class="ai-preview-sub">Performer: <strong>${esc(state.selectedRelease?.performerName || state.selectedRelease?.model_name || 'N/A')}</strong></div>
                  <p id="aiPreviewCurrentDesc" class="ai-preview-existing-desc">
                    ${esc(state.selectedRelease?.description || state.selectedRelease?.synopsis || 'No existing synopsis recorded in catalog.')}
                  </p>
                </div>
              </div>

              <!-- Action Buttons Bar -->
              <div class="ai-actions-bar">
                <button type="button" class="admin-btn-action admin-btn-accent" id="btnInspectVision" onclick="window.runVisionInspection()">
                  👁️ Inspect Keyframe with Vision
                </button>
                <button type="button" class="admin-btn-action" id="btnGenerateEditorial" onclick="window.runGenerateEditorial()">
                  ✍️ Draft Editorial Synopsis
                </button>
              </div>
            </div>
          </div>

          <!-- Editorial Output & Persistence Card -->
          <div class="admin-card" style="margin-top:20px;">
            <div class="admin-card-header">
              <h2 class="admin-card-title">Generated Editorial &amp; Aesthetic Tags</h2>
              <div id="aiTelemetryBadge" class="ai-telemetry-badge" style="display:none;"></div>
            </div>
            <div style="padding:16px 0;">
              <!-- Tags Strip -->
              <div style="margin-bottom:12px;">
                <label class="admin-form-label" style="display:flex; justify-content:space-between;">
                  <span>Detected Aesthetic Tags</span>
                  <span id="aiAestheticScoreBadge" style="color:var(--admin-accent-gold); font-weight:bold;"></span>
                </label>
                <div id="aiTagsContainer" class="ai-tags-chip-bar">
                  <span style="color:var(--admin-text-muted); font-size:12px;">Click "Inspect Keyframe" or "Draft Synopsis" to generate tags...</span>
                </div>
              </div>

              <!-- Editable Textarea -->
              <label class="admin-form-label">Editorial Synopsis</label>
              <textarea id="aiSynopsisText" class="admin-input ai-synopsis-textarea" rows="6" placeholder="Generated editorial synopsis will appear here. You can freely edit this text before saving..."></textarea>

              <!-- Save CTA Bar -->
              <div style="margin-top:14px; display:flex; justify-content:space-between; align-items:center;">
                <div id="aiSaveNotice" style="font-size:12.5px; color:var(--admin-text-muted);">
                  Ready to inspect.
                </div>
                <button type="button" class="admin-btn-action admin-btn-accent" id="btnSaveToDb" onclick="window.saveEditorialToDb()" disabled>
                  💾 Apply to Release Metadata &amp; SQLite
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderModelOptions() {
    let html = '';
    const tiers = state.modelTiers;

    if (tiers.tier3 && tiers.tier3.length > 0) {
      html += `<optgroup label="Tier 3: Multimodal Vision (Recommended)">`;
      tiers.tier3.forEach(m => {
        const isSel = (m.id === state.currentModel) ? 'selected' : '';
        html += `<option value="${esc(m.id)}" ${isSel}>${esc(m.name)} • ${esc(m.vram)}</option>`;
      });
      html += `</optgroup>`;
    }

    if (tiers.tier1 && tiers.tier1.length > 0) {
      html += `<optgroup label="Tier 1: Ultra-Fast Editorial">`;
      tiers.tier1.forEach(m => {
        const isSel = (m.id === state.currentModel) ? 'selected' : '';
        html += `<option value="${esc(m.id)}" ${isSel}>${esc(m.name)} • ${esc(m.vram)}</option>`;
      });
      html += `</optgroup>`;
    }

    if (tiers.tier2 && tiers.tier2.length > 0) {
      html += `<optgroup label="Tier 2: Flagship Editorial Prose">`;
      tiers.tier2.forEach(m => {
        const isSel = (m.id === state.currentModel) ? 'selected' : '';
        html += `<option value="${esc(m.id)}" ${isSel}>${esc(m.name)} • ${esc(m.vram)}</option>`;
      });
      html += `</optgroup>`;
    }

    if (state.installedModels && state.installedModels.length > 0) {
      html += `<optgroup label="Installed Local Models">`;
      state.installedModels.forEach(m => {
        const mId = typeof m === 'string' ? m : (m.name || m.id);
        const isSel = (mId === state.currentModel) ? 'selected' : '';
        html += `<option value="${esc(mId)}" ${isSel}>${esc(mId)} (Detected)</option>`;
      });
      html += `</optgroup>`;
    }

    return html;
  }

  function renderPersonaOptions() {
    const pKeys = Object.keys(state.personas);
    return pKeys.map(k => {
      const p = state.personas[k];
      const isSel = (k === state.personaId || p.id === state.personaId) ? 'selected' : '';
      return `<option value="${esc(k)}" ${isSel}>${esc(p.name)} (${esc(p.tone || 'Aesthetic')})</option>`;
    }).join('');
  }

  function renderPersonaDetails() {
    const p = state.activePersona || state.personas[state.personaId];
    if (!p) return '<span style="color:var(--admin-text-muted);">Standard Studio Persona</span>';

    return `
      <div style="font-size:12px; font-weight:600; color:var(--admin-accent-gold); margin-bottom:4px;">
        ${esc(p.name)} Persona Preset
      </div>
      <div style="font-size:11.5px; color:var(--admin-text-main); line-height:1.4; margin-bottom:6px;">
        ${esc(p.description || p.systemPrompt || '')}
      </div>
      <div style="font-size:11px; color:var(--admin-text-muted);">
        Tone: <em>${esc(p.tone || 'Editorial')}</em> • Style: <em>${esc(p.style || 'High-Register')}</em>
      </div>
    `;
  }

  function getReleaseCoverUrl(r) {
    if (!r) return '/images/placeholder.svg';
    return r.cover_image || r.cover_url || r.poster || r.thumb || '/images/placeholder.svg';
  }

  function formatDur(sec) {
    if (!sec) return '';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  // =========================================================================
  // ACTIONS & HANDLERS
  // =========================================================================

  window.onAiModelChange = function (val) {
    state.currentModel = val;
  };

  window.onPersonaChange = function (val) {
    state.personaId = val;
    state.activePersona = state.personas[val] || null;
    const details = document.getElementById('aiPersonaDetails');
    if (details) details.innerHTML = renderPersonaDetails();
  };

  window.onReleaseSelect = function (id) {
    const r = state.sampleReleases.find(item => String(item.id) === String(id));
    if (!r) return;
    state.selectedRelease = r;

    const relBadge = document.getElementById('aiSelectedReleaseId');
    if (relBadge) relBadge.textContent = `#${r.set_number || r.id}`;

    const previewImg = document.getElementById('aiPreviewImg');
    if (previewImg) previewImg.src = getReleaseCoverUrl(r);

    const titleEl = document.getElementById('aiPreviewTitle');
    if (titleEl) titleEl.textContent = r.title || 'Untitled';

    const perfEl = document.getElementById('aiPreviewPerformer');
    if (perfEl) perfEl.innerHTML = `Performer: <strong>${esc(r.performerName || r.model_name || 'Featured')}</strong>`;

    const descEl = document.getElementById('aiPreviewCurrentDesc');
    if (descEl) descEl.textContent = r.description || r.synopsis || 'No existing synopsis recorded.';

    const durEl = document.getElementById('aiPreviewDuration');
    if (durEl) durEl.textContent = r.video_duration ? formatDur(r.video_duration) : 'Photoset';
  };

  window.testAiConnection = async function () {
    const input = document.getElementById('aiOllamaUrlInput');
    const targetUrl = (input && input.value) ? input.value.trim() : state.ollamaUrl;

    const badge = document.getElementById('aiStatusBadge');
    if (badge) {
      badge.textContent = 'Probing...';
      badge.className = 'admin-badge badge-info';
    }

    try {
      const res = await fetch(`/api/ai/models?url=${encodeURIComponent(targetUrl)}`).then(r => r.json());
      state.online = Boolean(res.online);
      state.ollamaUrl = res.url || targetUrl;
      state.installedModels = res.models || [];
      if (res.modelTiers) state.modelTiers = res.modelTiers;

      if (badge) {
        badge.textContent = state.online ? '● Online (:11434)' : '○ Offline (Fallback Active)';
        badge.className = `admin-badge ${state.online ? 'badge-healthy' : 'badge-warning'}`;
      }

      const select = document.getElementById('aiModelSelect');
      if (select) select.innerHTML = renderModelOptions();

      showAiToast(state.online ? `Connected to Ollama (${state.installedModels.length} models detected)` : 'Ollama offline. Deterministic fallback synthesizer ready.');
    } catch (err) {
      if (badge) {
        badge.textContent = '○ Offline (Fallback Active)';
        badge.className = 'admin-badge badge-warning';
      }
      showAiToast('Connection error: ' + err.message);
    }
  };

  window.saveAiStudioConfig = async function () {
    try {
      const urlInput = document.getElementById('aiOllamaUrlInput');
      const modelSelect = document.getElementById('aiModelSelect');
      const personaSelect = document.getElementById('aiPersonaSelect');

      const body = {
        ollamaUrl: urlInput ? urlInput.value.trim() : state.ollamaUrl,
        ollamaModel: modelSelect ? modelSelect.value : state.currentModel,
        personaId: personaSelect ? personaSelect.value : state.personaId
      };

      const res = await fetch('/api/ai/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).then(r => r.json());

      if (res.success) {
        showAiToast('AI Studio settings saved successfully!');
      } else {
        throw new Error(res.error || 'Failed to save');
      }
    } catch (err) {
      showAiToast('Save failed: ' + err.message);
    }
  };

  window.runVisionInspection = async function () {
    if (!state.selectedRelease || state.isProcessing) return;

    setProcessing(true, 'Running Multimodal Vision Keyframe Inspection...');
    const t0 = performance.now();

    try {
      const res = await fetch('/api/ai/vision-inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          releaseId: state.selectedRelease.id,
          model: state.currentModel,
          personaId: state.personaId,
          ollamaUrl: state.ollamaUrl
        })
      }).then(r => r.json());

      const t1 = performance.now();
      const elapsed = Math.round(t1 - t0);

      if (!res.success) throw new Error(res.error || 'Inspection failed');

      applyInspectionResults(res, elapsed);
    } catch (err) {
      showAiToast('Vision Inspection failed: ' + err.message);
      document.getElementById('aiSaveNotice').textContent = 'Error: ' + err.message;
    } finally {
      setProcessing(false);
    }
  };

  window.runGenerateEditorial = async function () {
    if (!state.selectedRelease || state.isProcessing) return;

    setProcessing(true, 'Drafting Editorial Synopsis with Studio Persona...');
    const t0 = performance.now();

    try {
      const res = await fetch('/api/ai/generate-editorial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          releaseId: state.selectedRelease.id,
          model: state.currentModel,
          personaId: state.personaId,
          ollamaUrl: state.ollamaUrl,
          saveToDb: false
        })
      }).then(r => r.json());

      const t1 = performance.now();
      const elapsed = Math.round(t1 - t0);

      if (!res.success) throw new Error(res.error || 'Generation failed');

      const synopsisBox = document.getElementById('aiSynopsisText');
      if (synopsisBox) synopsisBox.value = res.description || '';

      const telemetry = document.getElementById('aiTelemetryBadge');
      if (telemetry) {
        telemetry.style.display = 'inline-block';
        telemetry.innerHTML = `⚡ ${elapsed}ms • Model: <strong>${esc(state.currentModel)}</strong> • Persona: <strong>${esc(state.personaId)}</strong>`;
      }

      const saveBtn = document.getElementById('btnSaveToDb');
      if (saveBtn) saveBtn.disabled = false;

      document.getElementById('aiSaveNotice').textContent = 'Synopsis drafted. Ready to save to catalog.';
      showAiToast('Editorial synopsis generated!');
    } catch (err) {
      showAiToast('Editorial generation failed: ' + err.message);
    } finally {
      setProcessing(false);
    }
  };

  window.triggerDeterministicFallback = async function () {
    if (!state.selectedRelease || state.isProcessing) return;

    setProcessing(true, 'Synthesizing with Offline Studio Persona Synthesizer...');
    const t0 = performance.now();

    try {
      const res = await fetch('/api/ai/generate-editorial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          releaseId: state.selectedRelease.id,
          model: 'offline-synthesizer',
          personaId: state.personaId,
          saveToDb: false
        })
      }).then(r => r.json());

      const elapsed = Math.round(performance.now() - t0);
      const synopsisBox = document.getElementById('aiSynopsisText');
      if (synopsisBox) synopsisBox.value = res.description || '';

      const telemetry = document.getElementById('aiTelemetryBadge');
      if (telemetry) {
        telemetry.style.display = 'inline-block';
        telemetry.innerHTML = `⚡ ${elapsed}ms • Deterministic Fallback Synthesizer`;
      }

      const saveBtn = document.getElementById('btnSaveToDb');
      if (saveBtn) saveBtn.disabled = false;

      document.getElementById('aiSaveNotice').textContent = 'Deterministic fallback generated instantly.';
      showAiToast('Offline synopsis synthesized!');
    } catch (err) {
      showAiToast('Fallback failed: ' + err.message);
    } finally {
      setProcessing(false);
    }
  };

  window.saveEditorialToDb = async function () {
    if (!state.selectedRelease) return;

    const synopsisBox = document.getElementById('aiSynopsisText');
    const text = synopsisBox ? synopsisBox.value.trim() : '';
    if (!text) {
      showAiToast('Cannot save an empty synopsis.');
      return;
    }

    const saveBtn = document.getElementById('btnSaveToDb');
    if (saveBtn) saveBtn.disabled = true;

    try {
      const res = await fetch('/api/ai/save-editorial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          releaseId: state.selectedRelease.id,
          description: text
        })
      }).then(r => r.json());

      if (res.success) {
        state.selectedRelease.description = text;
        const currentDesc = document.getElementById('aiPreviewCurrentDesc');
        if (currentDesc) currentDesc.textContent = text;

        document.getElementById('aiSaveNotice').innerHTML = `
          <span style="color:var(--admin-accent-emerald); font-weight:600;">✓ Saved to SQLite catalog and metadata.json!</span>
        `;
        showAiToast('✓ Successfully saved to SQLite catalog!');
      } else {
        throw new Error(res.error || 'Save failed');
      }
    } catch (err) {
      showAiToast('Failed to save: ' + err.message);
      if (saveBtn) saveBtn.disabled = false;
    }
  };

  function applyInspectionResults(data, elapsed) {
    const va = data.visionAnalysis || {};
    const synopsisBox = document.getElementById('aiSynopsisText');
    if (synopsisBox) synopsisBox.value = va.editorialSynopsis || data.description || '';

    // Tags
    const tagsContainer = document.getElementById('aiTagsContainer');
    if (tagsContainer) {
      const tags = va.suggestedTags || [];
      if (tags.length > 0) {
        tagsContainer.innerHTML = tags.map(t => `<span class="ai-tag-chip">${esc(t)}</span>`).join('');
      } else {
        tagsContainer.innerHTML = `<span style="color:var(--admin-text-muted); font-size:12px;">No specific tags extracted.</span>`;
      }
    }

    // Aesthetic Score
    const scoreBadge = document.getElementById('aiAestheticScoreBadge');
    if (scoreBadge && va.aestheticScore) {
      scoreBadge.textContent = `Aesthetic Score: ${va.aestheticScore} / 10.0`;
    }

    // Telemetry
    const telemetry = document.getElementById('aiTelemetryBadge');
    if (telemetry) {
      telemetry.style.display = 'inline-block';
      const fallbackTag = va.fallback ? ' (Offline Fallback)' : '';
      telemetry.innerHTML = `⚡ ${elapsed}ms • Model: <strong>${esc(data.model || state.currentModel)}${fallbackTag}</strong>`;
    }

    const saveBtn = document.getElementById('btnSaveToDb');
    if (saveBtn) saveBtn.disabled = false;

    document.getElementById('aiSaveNotice').textContent = 'Keyframe inspection complete. Review and apply to database.';
    showAiToast('Keyframe inspection completed!');
  }

  function setProcessing(isProc, msg = '') {
    state.isProcessing = isProc;
    const btnInspect = document.getElementById('btnInspectVision');
    const btnDraft = document.getElementById('btnGenerateEditorial');
    const notice = document.getElementById('aiSaveNotice');

    if (btnInspect) btnInspect.disabled = isProc;
    if (btnDraft) btnDraft.disabled = isProc;
    if (notice && msg) notice.textContent = msg;
  }

  function showAiToast(msg) {
    if (typeof window.showAdminToast === 'function') {
      window.showAdminToast(msg);
    } else {
      console.log('[AI Studio Toast]', msg);
    }
  }

  // Inject CSS Styles for AI Studio
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    .ai-studio-grid {
      display: grid;
      grid-template-columns: 380px 1fr;
      gap: 20px;
      align-items: start;
    }
    @media (max-width: 1024px) {
      .ai-studio-grid {
        grid-template-columns: 1fr;
      }
    }
    .ai-persona-hint-box {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--admin-border-subtle, #333);
      border-radius: 6px;
      padding: 10px 12px;
      margin-top: 4px;
    }
    .ai-preview-container {
      display: flex;
      gap: 16px;
      background: rgba(0, 0, 0, 0.25);
      border: 1px solid var(--admin-border-subtle, #333);
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 16px;
      align-items: center;
    }
    .ai-preview-thumb-wrap {
      position: relative;
      width: 180px;
      height: 110px;
      flex-shrink: 0;
      border-radius: 6px;
      overflow: hidden;
      background: #000;
    }
    .ai-preview-thumb {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .ai-preview-meta-overlay {
      position: absolute;
      bottom: 4px;
      right: 4px;
      display: flex;
      gap: 4px;
    }
    .ai-preview-meta-overlay span {
      background: rgba(0, 0, 0, 0.75);
      color: #fff;
      font-size: 10px;
      padding: 2px 5px;
      border-radius: 3px;
      font-weight: 600;
    }
    .ai-preview-info {
      flex: 1;
      min-width: 0;
    }
    .ai-preview-title {
      margin: 0 0 4px 0;
      font-size: 15px;
      font-weight: 600;
      color: var(--admin-text-main, #fff);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ai-preview-sub {
      font-size: 12px;
      color: var(--admin-text-muted, #aaa);
      margin-bottom: 6px;
    }
    .ai-preview-existing-desc {
      font-size: 11.5px;
      color: var(--admin-text-muted, #888);
      line-height: 1.4;
      margin: 0;
      max-height: 48px;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
    }
    .ai-actions-bar {
      display: flex;
      gap: 10px;
    }
    .ai-tags-chip-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      min-height: 28px;
      align-items: center;
    }
    .ai-tag-chip {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: var(--admin-accent-cyan, #00e5ff);
      font-size: 11.5px;
      padding: 3px 8px;
      border-radius: 12px;
      font-weight: 500;
    }
    .ai-synopsis-textarea {
      width: 100%;
      box-sizing: border-box;
      line-height: 1.5;
      font-family: inherit;
      resize: vertical;
    }
    .ai-telemetry-badge {
      font-size: 11px;
      color: var(--admin-text-muted, #aaa);
      background: rgba(255, 255, 255, 0.05);
      padding: 3px 8px;
      border-radius: 4px;
      border: 1px solid rgba(255, 255, 255, 0.08);
    }
  `;
  document.head.appendChild(styleEl);
})();
