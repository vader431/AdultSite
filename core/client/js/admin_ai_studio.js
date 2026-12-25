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
    lastResult: null,
    templates: {},
    customTemplates: {},
    activeTemplateId: 'standard_editorial',
    customFocus: '',
    showPromptEditor: false,
    taggingRules: {
      categories: ['anatomy', 'intimate', 'wardrobe', 'pose', 'lighting', 'setting', 'silhouette_zones'],
      formatStyle: 'snake',
      maxTags: 10,
      pinnedTags: [],
      excludedWords: [],
      includeSilhouetteZoneTags: true
    },
    curatedTags: []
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
      const [modelsRes, sampleRes, tplRes] = await Promise.all([
        fetch('/api/ai/models').then(r => r.json()).catch(err => ({ success: false, error: err.message })),
        fetch('/api/ai/releases-sample?limit=50').then(r => r.json()).catch(() => ({ releases: [] })),
        fetch('/api/ai/templates').then(r => r.json()).catch(() => ({ success: false }))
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

      if (tplRes && tplRes.success) {
        state.templates = tplRes.templates || {};
        state.customTemplates = tplRes.customTemplates || {};
        state.activeTemplateId = tplRes.activeTemplateId || 'standard_editorial';
        state.customFocus = tplRes.customFocus || '';
        if (tplRes.taggingRules) {
          state.taggingRules = { ...state.taggingRules, ...tplRes.taggingRules };
        }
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

          <!-- Editorial Template & Tagging Ruleset Studio Card -->
          <div class="admin-card" style="margin-top:20px;">
            <div class="admin-card-header">
              <h2 class="admin-card-title">📋 Editorial Template &amp; Tagging Ruleset</h2>
              <span class="admin-badge badge-info">What &amp; How to Describe</span>
            </div>
            <div style="padding:16px 0;">
              <label class="admin-form-label" style="display:flex; justify-content:space-between; align-items:center;">
                <span>Editorial Narrative Template</span>
                <button type="button" class="admin-btn-action" style="padding:2px 8px; font-size:11px;" onclick="window.toggleAiPromptEditor()">
                  ${state.showPromptEditor ? '▲ Hide Prompt' : '✏️ Edit Prompt / Variables'}
                </button>
              </label>
              <select id="aiTemplateSelect" class="admin-select" style="width:100%; margin-bottom:8px;" onchange="window.onAiTemplateChange(this.value)">
                ${renderTemplateOptions()}
              </select>
              <div id="aiTemplateDescBox" class="ai-persona-hint-box" style="margin-bottom:12px; font-size:11.5px; color:var(--admin-text-muted);">
                ${esc(getActiveTemplateObj().shortDesc || '')}
              </div>

              <!-- Collapsible Prompt Editor with {{variable}} Token Pills -->
              <div id="aiPromptEditorWrap" style="display:${state.showPromptEditor ? 'block' : 'none'}; margin-bottom:14px; background:rgba(0,0,0,0.28); border:1px solid var(--admin-border-subtle,#333); border-radius:8px; padding:10px;">
                <div style="font-size:11px; color:var(--admin-text-muted); margin-bottom:6px;">
                  Click any token to insert into the template prompt:
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px;">
                  ${['{{performer}}', '{{title}}', '{{studio}}', '{{biometrics}}', '{{intimate_profile}}', '{{body_mods}}', '{{attire}}', '{{setting}}', '{{lighting}}', '{{pose}}', '{{custom_focus}}'].map(tok => `
                    <button type="button" class="ai-var-token-btn" onclick="window.insertAiPromptToken('${tok}')">${tok}</button>
                  `).join('')}
                </div>
                <textarea id="aiPromptTemplateTextarea" class="admin-input" rows="5" style="width:100%; box-sizing:border-box; font-size:11.5px; font-family:monospace; margin-bottom:8px;">${esc(getActiveTemplateObj().promptTemplate || '')}</textarea>
                <div style="display:flex; gap:6px; justify-content:space-between;">
                  <button type="button" class="admin-btn-action" style="font-size:11px; padding:4px 10px;" onclick="window.saveCustomAiTemplatePrompt()">
                    + Save as Custom Template
                  </button>
                  ${state.customTemplates && state.customTemplates[state.activeTemplateId] ? `
                    <button type="button" class="admin-btn-action" style="font-size:11px; padding:4px 10px; color:#fb7185;" onclick="window.deleteCustomAiTemplate('${esc(state.activeTemplateId)}')">
                      🗑️ Delete Custom
                    </button>
                  ` : ''}
                </div>
              </div>

              <label class="admin-form-label">Custom Focus / Directive Override</label>
              <input type="text" id="aiCustomFocusInput" class="admin-input" value="${esc(state.customFocus)}" placeholder="e.g. Highlight resting vs. spread close-up framing &amp; sheer stockings" style="width:100%; box-sizing:border-box; margin-bottom:14px;">

              <label class="admin-form-label">Tag Categories to Extract ("What to Tag")</label>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:12px; font-size:11.5px;">
                ${[
                  { k: 'anatomy', l: '📐 Anatomy & Proportions' },
                  { k: 'intimate', l: '🌸 Intimate & Grooming' },
                  { k: 'wardrobe', l: '👙 Wardrobe & Lingerie' },
                  { k: 'pose', l: '📷 Pose & Camera Angle' },
                  { k: 'lighting', l: '💡 Lighting & Contrast' },
                  { k: 'setting', l: '🏛️ Setting & Architecture' },
                  { k: 'silhouette_zones', l: '🎯 6-Zone Silhouette Tags' }
                ].map(cat => {
                  const checked = (state.taggingRules.categories || []).includes(cat.k);
                  return `
                    <label style="display:flex; align-items:center; gap:6px; cursor:pointer; background:rgba(255,255,255,0.03); padding:5px 8px; border-radius:6px; border:1px solid rgba(255,255,255,0.08);">
                      <input type="checkbox" class="ai-tag-cat-chk" value="${cat.k}" ${checked ? 'checked' : ''} onchange="window.onTagRuleUiChange()">
                      <span>${cat.l}</span>
                    </label>
                  `;
                }).join('')}
              </div>

              <div style="display:grid; grid-template-columns:1fr 90px; gap:8px; margin-bottom:10px;">
                <div>
                  <label class="admin-form-label">Tag Casing &amp; Format</label>
                  <select id="aiTagFormatSelect" class="admin-select" style="width:100%;" onchange="window.onTagRuleUiChange()">
                    <option value="snake" ${state.taggingRules.formatStyle === 'snake' ? 'selected' : ''}>snake_case (WD-14 / Silhouette Zones)</option>
                    <option value="kebab" ${state.taggingRules.formatStyle === 'kebab' ? 'selected' : ''}>kebab-case (URL / Slug Style)</option>
                    <option value="title" ${state.taggingRules.formatStyle === 'title' ? 'selected' : ''}>Title Case (Editorial Pills)</option>
                  </select>
                </div>
                <div>
                  <label class="admin-form-label">Max Tags</label>
                  <input type="number" id="aiMaxTagsInput" class="admin-input" min="3" max="24" value="${Number(state.taggingRules.maxTags) || 10}" style="width:100%; box-sizing:border-box;" onchange="window.onTagRuleUiChange()">
                </div>
              </div>

              <label class="admin-form-label">Pinned / Mandatory Tags (comma-separated)</label>
              <input type="text" id="aiPinnedTagsInput" class="admin-input" value="${esc(Array.isArray(state.taggingRules.pinnedTags) ? state.taggingRules.pinnedTags.join(', ') : (state.taggingRules.pinnedTags || ''))}" placeholder="e.g. 4k_uhd, exclusive" style="width:100%; box-sizing:border-box; margin-bottom:10px;" onchange="window.onTagRuleUiChange()">

              <label class="admin-form-label">Excluded / Banned Words (comma-separated)</label>
              <input type="text" id="aiExcludedWordsInput" class="admin-input" value="${esc(Array.isArray(state.taggingRules.excludedWords) ? state.taggingRules.excludedWords.join(', ') : (state.taggingRules.excludedWords || ''))}" placeholder="e.g. generic, placeholder, untitled" style="width:100%; box-sizing:border-box; margin-bottom:12px;" onchange="window.onTagRuleUiChange()">

              <button type="button" class="admin-btn-action admin-btn-accent" style="width:100%;" onclick="window.saveAiTemplateAndTagRules()">
                💾 Save Template &amp; Tagging Ruleset
              </button>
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
                  <span>Detected &amp; Curated Aesthetic Tags</span>
                  <span id="aiAestheticScoreBadge" style="color:var(--admin-accent-gold); font-weight:bold;"></span>
                </label>
                <div id="aiTagsContainer" class="ai-tags-chip-bar">
                  <span style="color:var(--admin-text-muted); font-size:12px;">Click "Inspect Keyframe" or "Draft Synopsis" to generate tags...</span>
                </div>
                <div style="display:flex; gap:6px; margin-top:8px;">
                  <input type="text" id="aiAddCustomTagInput" class="admin-input" placeholder="+ Add custom tag (press Enter)..." style="flex:1; font-size:12px; padding:5px 10px;" onkeydown="if(event.key==='Enter'){event.preventDefault();window.addCuratedAiTag();}">
                  <button type="button" class="admin-btn-action" style="font-size:11.5px; padding:5px 12px;" onclick="window.addCuratedAiTag()">+ Add Tag</button>
                </div>
              </div>

              <!-- Editable Textarea -->
              <label class="admin-form-label">Editorial Synopsis</label>
              <textarea id="aiSynopsisText" class="admin-input ai-synopsis-textarea" rows="6" placeholder="Generated editorial synopsis will appear here. You can freely edit this text before saving..."></textarea>

              <!-- Save CTA Bar -->
              <div style="margin-top:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div id="aiSaveNotice" style="font-size:12.5px; color:var(--admin-text-muted);">
                  Ready to inspect.
                </div>
                <div style="display:flex; gap:8px;">
                  <button type="button" class="admin-btn-action" onclick="window.syncPerformerZonesFromAiStudio()" title="Run 6-Zone Silhouette Auto-Classifier using performer's tagged gallery">
                    📐 Sync 6-Zone Silhouette
                  </button>
                  <button type="button" class="admin-btn-action admin-btn-accent" id="btnSaveToDb" onclick="window.saveEditorialToDb()" disabled>
                    💾 Apply Synopsis &amp; Tags to SQLite
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Batch AI Vision & 6-Zone Queue Card -->
          <div class="admin-card" style="margin-top:20px;">
            <div class="admin-card-header">
              <h2 class="admin-card-title">⚡ Batch AI Vision &amp; 6-Zone Queue</h2>
              <span class="admin-badge badge-info" id="aiBatchStatusPill">Idle</span>
            </div>
            <div style="padding:16px 0;">
              <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:12px;">
                <select id="aiBatchScopeSelect" class="admin-select" style="min-width:210px;">
                  <option value="missing">Releases Missing Synopsis (${state.sampleReleases.filter(r => !(r.description || r.synopsis || '').trim()).length})</option>
                  <option value="all">All Loaded Releases (${state.sampleReleases.length})</option>
                  <option value="performer">Selected Performer Only</option>
                </select>
                <label style="display:flex; align-items:center; gap:5px; font-size:12px; cursor:pointer;">
                  <input type="checkbox" id="aiBatchSyncZonesChk" checked>
                  <span>Sync 6-Zone Silhouette</span>
                </label>
                <div style="margin-left:auto; display:flex; gap:8px;">
                  <button type="button" class="admin-btn-action admin-btn-accent" id="btnStartBatchAi" onclick="window.runBatchAiQueue()">▶ Run Batch Queue</button>
                  <button type="button" class="admin-btn-action" id="btnStopBatchAi" onclick="window.stopBatchAiQueue()" disabled style="color:#fb7185;">⏹ Stop</button>
                </div>
              </div>
              <div style="height:8px; background:rgba(255,255,255,0.08); border-radius:999px; overflow:hidden; margin-bottom:10px;">
                <div id="aiBatchProgressBar" style="width:0%; height:100%; background:linear-gradient(90deg,#00e5ff,#c084fc); transition:width 0.25s ease;"></div>
              </div>
              <div id="aiBatchLogBox" style="max-height:140px; overflow-y:auto; font-size:11.5px; color:var(--admin-text-muted); background:rgba(0,0,0,0.22); border:1px solid rgba(255,255,255,0.08); border-radius:6px; padding:8px 10px; line-height:1.5;">
                Ready to batch-process releases using the active Editorial Template &amp; Tagging Ruleset.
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

  function getActiveTemplateObj() {
    return (state.templates && state.templates[state.activeTemplateId]) || {
      id: 'standard_editorial',
      name: '🎬 Standard Studio Editorial Synopsis',
      shortDesc: 'Balanced 2–3 sentence studio review covering wardrobe, setting, lighting, and camera presence',
      promptTemplate: 'Write a sophisticated 2 to 3 sentence studio editorial synopsis for "{{title}}" starring {{performer}} for {{studio}}.'
    };
  }

  function renderTemplateOptions() {
    const tKeys = Object.keys(state.templates || {});
    if (tKeys.length === 0) {
      return `<option value="standard_editorial" selected>🎬 Standard Studio Editorial Synopsis</option>`;
    }
    return tKeys.map(k => {
      const t = state.templates[k];
      const isSel = k === state.activeTemplateId ? 'selected' : '';
      return `<option value="${esc(k)}" ${isSel}>${esc(t.name)}${t.isCustom ? ' ★' : ''}</option>`;
    }).join('');
  }

  function collectTaggingRulesFromUi() {
    const catEls = document.querySelectorAll('.ai-tag-cat-chk');
    const categories = [];
    catEls.forEach(el => { if (el.checked) categories.push(el.value); });
    const formatStyle = document.getElementById('aiTagFormatSelect')?.value || state.taggingRules.formatStyle || 'snake';
    const maxTags = parseInt(document.getElementById('aiMaxTagsInput')?.value || '10', 10) || 10;
    const pinnedRaw = document.getElementById('aiPinnedTagsInput')?.value || '';
    const excludedRaw = document.getElementById('aiExcludedWordsInput')?.value || '';
    const pinnedTags = pinnedRaw.split(',').map(s => s.trim()).filter(Boolean);
    const excludedWords = excludedRaw.split(',').map(s => s.trim()).filter(Boolean);
    const includeSilhouetteZoneTags = categories.includes('silhouette_zones');

    state.taggingRules = {
      categories,
      formatStyle,
      maxTags,
      pinnedTags,
      excludedWords,
      includeSilhouetteZoneTags
    };
    const focusInput = document.getElementById('aiCustomFocusInput');
    if (focusInput) state.customFocus = focusInput.value.trim();
    return state.taggingRules;
  }

  function renderCuratedTagsStrip() {
    const tagsContainer = document.getElementById('aiTagsContainer');
    if (!tagsContainer) return;
    if (!Array.isArray(state.curatedTags) || state.curatedTags.length === 0) {
      tagsContainer.innerHTML = `<span style="color:var(--admin-text-muted); font-size:12px;">No tags selected. Click "Inspect Keyframe", "Draft Synopsis", or add a custom tag below.</span>`;
      return;
    }
    tagsContainer.innerHTML = state.curatedTags.map((t, idx) => `
      <span class="ai-tag-chip" style="display:inline-flex; align-items:center; gap:5px;">
        <span>${esc(t)}</span>
        <button type="button" onclick="window.removeCuratedAiTag(${idx})" style="background:none;border:none;color:#94a3b8;cursor:pointer;padding:0;font-size:11px;" title="Remove tag">✕</button>
      </span>
    `).join('');
  }

  window.removeCuratedAiTag = function (idx) {
    if (!Array.isArray(state.curatedTags)) return;
    state.curatedTags.splice(idx, 1);
    renderCuratedTagsStrip();
    const saveBtn = document.getElementById('btnSaveToDb');
    if (saveBtn) saveBtn.disabled = false;
  };

  window.addCuratedAiTag = function () {
    const input = document.getElementById('aiAddCustomTagInput');
    if (!input || !input.value.trim()) return;
    if (!Array.isArray(state.curatedTags)) state.curatedTags = [];
    const val = input.value.trim();
    if (!state.curatedTags.includes(val)) {
      state.curatedTags.push(val);
    }
    input.value = '';
    renderCuratedTagsStrip();
    const saveBtn = document.getElementById('btnSaveToDb');
    if (saveBtn) saveBtn.disabled = false;
  };

  window.onAiTemplateChange = function (tplId) {
    state.activeTemplateId = tplId;
    const t = getActiveTemplateObj();
    const descBox = document.getElementById('aiTemplateDescBox');
    if (descBox) descBox.textContent = t.shortDesc || '';
    const promptArea = document.getElementById('aiPromptTemplateTextarea');
    if (promptArea) promptArea.value = t.promptTemplate || '';
  };

  window.toggleAiPromptEditor = function () {
    state.showPromptEditor = !state.showPromptEditor;
    renderAiStudio();
  };

  window.insertAiPromptToken = function (tok) {
    const ta = document.getElementById('aiPromptTemplateTextarea');
    if (!ta) return;
    const start = ta.selectionStart || ta.value.length;
    const end = ta.selectionEnd || ta.value.length;
    ta.value = ta.value.substring(0, start) + tok + ta.value.substring(end);
    ta.focus();
  };

  window.onTagRuleUiChange = function () {
    collectTaggingRulesFromUi();
  };

  window.saveCustomAiTemplatePrompt = async function () {
    const name = window.prompt('Enter a name for your custom Editorial Template:', 'Custom Anatomical & Styling Template');
    if (!name || !name.trim()) return;
    const id = 'custom_' + name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const promptTemplate = document.getElementById('aiPromptTemplateTextarea')?.value || getActiveTemplateObj().promptTemplate;
    collectTaggingRulesFromUi();
    try {
      const res = await fetch('/api/ai/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activeTemplateId: id,
          customFocus: state.customFocus,
          taggingRules: state.taggingRules,
          template: {
            id,
            name: '★ ' + name.trim(),
            shortDesc: 'User-defined custom prompt template',
            promptTemplate
          }
        })
      }).then(r => r.json());
      if (res && res.success) {
        state.templates = res.templates || state.templates;
        state.customTemplates = res.customTemplates || state.customTemplates;
        state.activeTemplateId = id;
        renderAiStudio();
        showAiToast('✓ Saved custom editorial template!');
      }
    } catch (err) {
      showAiToast('Failed to save template: ' + err.message);
    }
  };

  window.deleteCustomAiTemplate = async function (id) {
    if (!id) return;
    try {
      const res = await fetch(`/api/ai/templates/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(r => r.json());
      if (res && res.success) {
        state.templates = res.templates || {};
        state.customTemplates = res.customTemplates || {};
        state.activeTemplateId = res.activeTemplateId || 'standard_editorial';
        renderAiStudio();
        showAiToast('Deleted custom template.');
      }
    } catch (err) {
      showAiToast('Delete failed: ' + err.message);
    }
  };

  window.saveAiTemplateAndTagRules = async function () {
    collectTaggingRulesFromUi();
    try {
      const res = await fetch('/api/ai/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activeTemplateId: state.activeTemplateId,
          customFocus: state.customFocus,
          taggingRules: state.taggingRules
        })
      }).then(r => r.json());
      if (res && res.success) {
        showAiToast('✓ Editorial Template & Tagging Ruleset saved!');
      }
    } catch (err) {
      showAiToast('Failed to save ruleset: ' + err.message);
    }
  };

  window.syncPerformerZonesFromAiStudio = async function () {
    const perfName = state.selectedRelease?.performer || state.selectedRelease?.performerName || state.selectedRelease?.model_name || '';
    const slug = perfName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'default';
    try {
      const res = await fetch(`/api/silhouette/auto-classify/${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      }).then(r => r.json());
      if (res && (res.ok || res.success)) {
        showAiToast(`✓ Synced 6 Silhouette Anatomical Zones for ${perfName || slug}!`);
      }
    } catch (err) {
      showAiToast('Zone sync failed: ' + err.message);
    }
  };

  let batchStopRequested = false;
  window.stopBatchAiQueue = function () {
    batchStopRequested = true;
    const pill = document.getElementById('aiBatchStatusPill');
    if (pill) pill.textContent = 'Stopping...';
  };

  window.runBatchAiQueue = async function () {
    if (state.isProcessing) return;
    const scope = document.getElementById('aiBatchScopeSelect')?.value || 'missing';
    const syncZones = Boolean(document.getElementById('aiBatchSyncZonesChk')?.checked);
    let queue = [...(state.sampleReleases || [])];
    if (scope === 'missing') {
      queue = queue.filter(r => !(r.description || r.synopsis || '').trim());
    } else if (scope === 'performer' && state.selectedRelease) {
      const pName = (state.selectedRelease.performer || state.selectedRelease.performerName || state.selectedRelease.model_name || '').toLowerCase();
      if (pName) {
        queue = queue.filter(r => (r.performer || r.performerName || r.model_name || '').toLowerCase() === pName);
      }
    }

    const logBox = document.getElementById('aiBatchLogBox');
    const progBar = document.getElementById('aiBatchProgressBar');
    const pill = document.getElementById('aiBatchStatusPill');
    const btnStart = document.getElementById('btnStartBatchAi');
    const btnStop = document.getElementById('btnStopBatchAi');

    if (queue.length === 0) {
      if (logBox) logBox.innerHTML = `<span style="color:#fbbf24;">No matching releases found for scope "${esc(scope)}".</span>`;
      return;
    }

    batchStopRequested = false;
    state.isProcessing = true;
    if (btnStart) btnStart.disabled = true;
    if (btnStop) btnStop.disabled = false;
    if (logBox) logBox.innerHTML = '';
    collectTaggingRulesFromUi();
    const customPromptTemplate = document.getElementById('aiPromptTemplateTextarea')?.value || '';
    const syncedPerformers = new Set();

    for (let i = 0; i < queue.length; i++) {
      if (batchStopRequested) {
        if (logBox) logBox.innerHTML += `<div style="color:#fbbf24;">⏹ Batch stopped at ${i}/${queue.length}.</div>`;
        break;
      }
      const rel = queue[i];
      if (pill) pill.textContent = `Processing ${i + 1}/${queue.length}`;
      if (progBar) progBar.style.width = `${Math.round(((i + 1) / queue.length) * 100)}%`;

      try {
        const t0 = performance.now();
        const res = await fetch('/api/ai/vision-inspect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            releaseId: rel.id,
            model: state.currentModel,
            personaId: state.personaId,
            templateId: state.activeTemplateId,
            customPromptTemplate,
            customFocus: state.customFocus,
            taggingRules: state.taggingRules,
            ollamaUrl: state.ollamaUrl,
            saveToDb: true
          })
        }).then(r => r.json());
        const elapsed = Math.round(performance.now() - t0);
        if (res && res.success) {
          rel.description = res.visionAnalysis?.editorialSynopsis || rel.description;
          const tagCount = (res.visionAnalysis?.suggestedTags || []).length;
          if (logBox) {
            logBox.innerHTML += `<div style="color:#34d399;">✓ #${esc(rel.id)} ${esc(rel.title)} (${tagCount} tags, ${elapsed}ms)</div>`;
            logBox.scrollTop = logBox.scrollHeight;
          }
          if (syncZones) {
            const pName = rel.performer || rel.performerName || rel.model_name || '';
            const slug = pName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            if (slug && !syncedPerformers.has(slug)) {
              syncedPerformers.add(slug);
              await fetch(`/api/silhouette/auto-classify/${encodeURIComponent(slug)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: '{}'
              }).catch(() => {});
            }
          }
        } else {
          if (logBox) logBox.innerHTML += `<div style="color:#fb7185;">⚠️ #${esc(rel.id)} ${esc(rel.title)}: ${esc(res?.error || 'Failed')}</div>`;
        }
      } catch (err) {
        if (logBox) logBox.innerHTML += `<div style="color:#fb7185;">⚠️ #${esc(rel.id)} ${esc(err.message)}</div>`;
      }
    }

    state.isProcessing = false;
    if (btnStart) btnStart.disabled = false;
    if (btnStop) btnStop.disabled = true;
    if (pill) pill.textContent = batchStopRequested ? 'Stopped' : `Done (${queue.length})`;
    showAiToast(`✓ Batch AI Queue finished (${queue.length} releases)!`);
    if (typeof window.sendStudioNotification === 'function') {
      window.sendStudioNotification('Batch AI Vision Complete', `Processed ${queue.length} releases with active template & tagging ruleset.`);
    }
  };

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
    const totalSec = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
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
      collectTaggingRulesFromUi();
      const customPromptTemplate = document.getElementById('aiPromptTemplateTextarea')?.value || '';
      const res = await fetch('/api/ai/vision-inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          releaseId: state.selectedRelease.id,
          model: state.currentModel,
          personaId: state.personaId,
          templateId: state.activeTemplateId,
          customPromptTemplate,
          customFocus: state.customFocus,
          taggingRules: state.taggingRules,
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
      collectTaggingRulesFromUi();
      const customPromptTemplate = document.getElementById('aiPromptTemplateTextarea')?.value || '';
      const res = await fetch('/api/ai/generate-editorial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          releaseId: state.selectedRelease.id,
          model: state.currentModel,
          personaId: state.personaId,
          templateId: state.activeTemplateId,
          customPromptTemplate,
          customFocus: state.customFocus,
          taggingRules: state.taggingRules,
          ollamaUrl: state.ollamaUrl,
          saveToDb: false
        })
      }).then(r => r.json());

      const t1 = performance.now();
      const elapsed = Math.round(t1 - t0);

      if (!res.success) throw new Error(res.error || 'Generation failed');

      const synopsisBox = document.getElementById('aiSynopsisText');
      if (synopsisBox) synopsisBox.value = res.description || '';

      if (Array.isArray(res.suggestedTags)) {
        state.curatedTags = [...res.suggestedTags];
        renderCuratedTagsStrip();
      }

      const telemetry = document.getElementById('aiTelemetryBadge');
      if (telemetry) {
        telemetry.style.display = 'inline-block';
        telemetry.innerHTML = `⚡ ${elapsed}ms • Model: <strong>${esc(state.currentModel)}</strong> • Template: <strong>${esc(state.activeTemplateId)}</strong>`;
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
      collectTaggingRulesFromUi();
      const res = await fetch('/api/ai/generate-editorial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          releaseId: state.selectedRelease.id,
          model: 'offline-synthesizer',
          personaId: state.personaId,
          templateId: state.activeTemplateId,
          customFocus: state.customFocus,
          taggingRules: state.taggingRules,
          saveToDb: false
        })
      }).then(r => r.json());

      const elapsed = Math.round(performance.now() - t0);
      const synopsisBox = document.getElementById('aiSynopsisText');
      if (synopsisBox) synopsisBox.value = res.description || '';
      if (Array.isArray(res.suggestedTags)) {
        state.curatedTags = [...res.suggestedTags];
        renderCuratedTagsStrip();
      }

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
          description: text,
          tags: state.curatedTags
        })
      }).then(r => r.json());

      if (res.success) {
        state.selectedRelease.description = text;
        const currentDesc = document.getElementById('aiPreviewCurrentDesc');
        if (currentDesc) currentDesc.textContent = text;

        document.getElementById('aiSaveNotice').innerHTML = `
          <span style="color:var(--admin-accent-emerald); font-weight:600;">✓ Saved synopsis &amp; ${state.curatedTags.length} tags to SQLite catalog!</span>
        `;
        showAiToast(`✓ Saved synopsis & ${state.curatedTags.length} tags to SQLite!`);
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
    state.curatedTags = Array.isArray(va.suggestedTags) ? [...va.suggestedTags] : [];
    renderCuratedTagsStrip();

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
      return;
    }
    const toast = document.getElementById('adminToast');
    if (toast) {
      toast.textContent = String(msg || '');
      toast.style.display = 'block';
      setTimeout(() => { toast.style.display = 'none'; }, 3500);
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
    .ai-var-token-btn {
      background: rgba(0, 229, 255, 0.12);
      border: 1px solid rgba(0, 229, 255, 0.35);
      color: #67e8f9;
      font-size: 10.5px;
      font-family: monospace;
      padding: 2px 6px;
      border-radius: 4px;
      cursor: pointer;
    }
    .ai-var-token-btn:hover {
      background: rgba(0, 229, 255, 0.24);
    }
  `;
  document.head.appendChild(styleEl);
})();
