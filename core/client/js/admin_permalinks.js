/**
 * Admin Permalinks & Custom URL Structure Manager
 * Provides WordPress-style URL presets, token tag inserters, and live preview
 */

(function() {
  'use strict';

  let currentConfig = null;
  let presets = null;
  let tokens = null;

  window.loadPermalinksAdmin = async function() {
    try {
      const res = await fetch('/api/config/permalinks');
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to load permalinks config');

      currentConfig = data.config;
      presets = data.presets;
      tokens = data.tokens;

      renderPermalinksUI(data);
    } catch (err) {
      console.error('[AdminPermalinks] Error loading:', err);
    }
  };

  function renderPermalinksUI(data) {
    const cfg = data.config;
    const preview = data.preview;

    // Mode
    const modeSelect = document.getElementById('adminPermalinkMode');
    if (modeSelect) modeSelect.value = cfg.mode || 'history';

    // Preset Radio
    const radios = document.querySelectorAll('input[name="permalinkPreset"]');
    radios.forEach(r => {
      r.checked = (r.value === cfg.preset);
    });

    // Inputs
    const customInput = document.getElementById('adminPermalinkStructure');
    if (customInput) customInput.value = cfg.structure || '/%scenes%/%set_number%-%slug%';

    const performerInput = document.getElementById('adminPermalinkPerformerStructure');
    if (performerInput) performerInput.value = cfg.performerStructure || '/%performers%/%slug%';

    const scenesBaseInput = document.getElementById('adminPermalinkBaseScenes');
    if (scenesBaseInput) scenesBaseInput.value = (cfg.bases && cfg.bases.scenes) || 'scenes';

    const perfBaseInput = document.getElementById('adminPermalinkBasePerformers');
    if (perfBaseInput) perfBaseInput.value = (cfg.bases && cfg.bases.performers) || 'performers';

    const slashCb = document.getElementById('adminPermalinkTrailingSlash');
    if (slashCb) slashCb.checked = Boolean(cfg.trailingSlash);

    updateLivePreview(preview);
  }

  window.onPermalinkPresetChange = function(presetId) {
    if (!presets || !presets[presetId]) return;
    const p = presets[presetId];

    const customInput = document.getElementById('adminPermalinkStructure');
    const performerInput = document.getElementById('adminPermalinkPerformerStructure');

    if (customInput && p.structure) customInput.value = p.structure;
    if (performerInput && p.performerStructure) performerInput.value = p.performerStructure;

    window.triggerPermalinkPreviewUpdate();
  };

  window.insertPermalinkToken = function(tokenStr) {
    const customInput = document.getElementById('adminPermalinkStructure');
    if (!customInput) return;

    const start = customInput.selectionStart || customInput.value.length;
    const end = customInput.selectionEnd || customInput.value.length;
    const val = customInput.value;

    customInput.value = val.substring(0, start) + tokenStr + val.substring(end);
    customInput.focus();
    customInput.setSelectionRange(start + tokenStr.length, start + tokenStr.length);

    // Switch radio to custom
    const customRadio = document.querySelector('input[name="permalinkPreset"][value="custom"]');
    if (customRadio) customRadio.checked = true;

    window.triggerPermalinkPreviewUpdate();
  };

  let previewDebounceTimer = null;
  window.triggerPermalinkPreviewUpdate = function() {
    clearTimeout(previewDebounceTimer);
    previewDebounceTimer = setTimeout(async () => {
      const mode = document.getElementById('adminPermalinkMode')?.value || 'history';
      const structure = document.getElementById('adminPermalinkStructure')?.value || '/%scenes%/%set_number%-%slug%';
      const performerStructure = document.getElementById('adminPermalinkPerformerStructure')?.value || '/%performers%/%slug%';
      const scenesBase = document.getElementById('adminPermalinkBaseScenes')?.value || 'scenes';
      const performersBase = document.getElementById('adminPermalinkBasePerformers')?.value || 'performers';
      const trailingSlash = Boolean(document.getElementById('adminPermalinkTrailingSlash')?.checked);

      const payload = {
        mode,
        structure,
        performerStructure,
        trailingSlash,
        bases: {
          scenes: scenesBase,
          performers: performersBase
        }
      };

      try {
        const res = await fetch('/api/config/permalinks/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.success && data.preview) {
          updateLivePreview(data.preview);
        }
      } catch (err) {
        console.warn('[AdminPermalinks] Preview error:', err);
      }
    }, 150);
  };

  function updateLivePreview(preview = {}) {
    const scenePreviewEl = document.getElementById('previewSceneUrl');
    const photoPreviewEl = document.getElementById('previewPhotoUrl');
    const perfPreviewEl = document.getElementById('previewPerformerUrl');
    const catalogPreviewEl = document.getElementById('previewCatalogUrl');

    if (scenePreviewEl) scenePreviewEl.textContent = preview.sampleVideoUrl || '/scenes/111-amber-sym-lake-retreat';
    if (photoPreviewEl) photoPreviewEl.textContent = preview.samplePhotoUrl || '/scenes/112-jane-doe-sunset-villa';
    if (perfPreviewEl) perfPreviewEl.textContent = preview.samplePerformerUrl || '/performers/jane-doe';
    if (catalogPreviewEl) catalogPreviewEl.textContent = preview.sampleVideosUrl || '/scenes?type=video';
  }

  window.savePermalinkSettings = async function() {
    const saveBtn = document.getElementById('btnSavePermalinks');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
    }

    const mode = document.getElementById('adminPermalinkMode')?.value || 'history';
    const activeRadio = document.querySelector('input[name="permalinkPreset"]:checked');
    const preset = activeRadio ? activeRadio.value : 'custom';
    const structure = document.getElementById('adminPermalinkStructure')?.value || '/%scenes%/%set_number%-%slug%';
    const performerStructure = document.getElementById('adminPermalinkPerformerStructure')?.value || '/%performers%/%slug%';
    const scenesBase = document.getElementById('adminPermalinkBaseScenes')?.value || 'scenes';
    const performersBase = document.getElementById('adminPermalinkBasePerformers')?.value || 'performers';
    const trailingSlash = Boolean(document.getElementById('adminPermalinkTrailingSlash')?.checked);

    const payload = {
      mode,
      preset,
      structure,
      performerStructure,
      trailingSlash,
      bases: {
        scenes: scenesBase,
        performers: performersBase
      }
    };

    try {
      const res = await fetch('/api/config/permalinks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to save');

      currentConfig = data.config;
      updateLivePreview(data.preview);

      // Notify router if loaded
      if (window.StudioRouter && typeof window.StudioRouter.setConfig === 'function') {
        window.StudioRouter.setConfig(data.config);
      }

      if (typeof window.showAdminToast === 'function') {
        window.showAdminToast('✓ Permalink structure successfully saved!', 'success');
      }
    } catch (err) {
      if (typeof window.showAdminToast === 'function') {
        window.showAdminToast('Error saving permalink settings: ' + err.message, 'error');
      }
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = '💾 Save Permalink Settings';
      }
    }
  };
})();

