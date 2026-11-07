/**
 * DigitalDesire - Client API Wrapper
 * Connects to the DigitalDesire backend REST endpoints
 */

const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    if (!res.ok) throw new Error('Failed to fetch library stats');
    return res.json();
  },

  async getSets(params = {}) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', params.page);
    if (params.limit) query.set('limit', params.limit);
    if (params.search) query.set('search', params.search);
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.type && params.type !== 'all') query.set('type', params.type);
    if (params.year && params.year !== 'all') query.set('year', params.year);
    if (params.modelId) query.set('modelId', params.modelId);
    if (params.country && params.country !== 'all') query.set('country', params.country);
    if (params.era && params.era !== 'all') query.set('era', params.era);
    if (params.format && params.format !== 'all') query.set('format', params.format);
    if (params.coverStar) query.set('coverStar', '1');
    if (params.tag) query.set('tag', params.tag);

    const res = await fetch('/api/sets?' + query.toString());
    if (!res.ok) throw new Error('Failed to fetch photo sets');
    const data = await res.json();
    if (Array.isArray(data)) {
      return { items: data, sets: data, total: data.length };
    }
    const items = data.sets || data.items || [];
    return { items, sets: items, total: data.total || items.length };
  },

  async getSet(slugOrId) {
    const res = await fetch('/api/sets/' + encodeURIComponent(slugOrId));
    if (!res.ok) throw new Error('Set not found');
    return res.json();
  },

  async updateSet(id, data) {
    const res = await fetch('/api/sets/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to update set');
    return res.json();
  },

  async rescanSet(id) {
    const res = await fetch('/api/sets/' + encodeURIComponent(id) + '/rescan', { method: 'POST' });
    if (!res.ok) throw new Error('Failed to re-scan set');
    return res.json();
  },

  async getModels(params = {}) {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.country && params.country !== 'all') query.set('country', params.country);

    const res = await fetch('/api/models?' + query.toString());
    if (!res.ok) throw new Error('Failed to fetch models');
    return res.json();
  },

  async getModel(slugOrId) {
    const res = await fetch('/api/models/' + encodeURIComponent(slugOrId));
    if (!res.ok) throw new Error('Model profile not found');
    return res.json();
  },

  async updateModel(id, data) {
    const res = await fetch('/api/models/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to update model');
    return res.json();
  },

  async uploadModelAsset(id, type, base64Data) {
    const res = await fetch('/api/models/' + encodeURIComponent(id) + '/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, image: base64Data })
    });
    if (!res.ok) throw new Error('Failed to upload image');
    return res.json();
  },

  async getYears() {
    const res = await fetch('/api/years');
    if (!res.ok) return [];
    return res.json();
  },

  async getCountries() {
    const res = await fetch('/api/countries');
    if (!res.ok) return [];
    return res.json();
  },

  async getTags() {
    const res = await fetch('/api/tags');
    if (!res.ok) return [];
    return res.json();
  },

  async addSetTag(setId, name, category = 'general') {
    const res = await fetch('/api/sets/' + encodeURIComponent(setId) + '/tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, category })
    });
    if (!res.ok) throw new Error('Failed to add tag');
    return res.json();
  },

  async deleteSetTag(setId, tagId) {
    const res = await fetch('/api/sets/' + encodeURIComponent(setId) + '/tags/' + encodeURIComponent(tagId), {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Failed to delete tag');
    return res.json();
  },

  async scanMedia() {
    const res = await fetch('/api/scan', { method: 'POST' });
    if (!res.ok) throw new Error('Failed to trigger scan');
    return res.json();
  },

  async getConfig() {
    const res = await fetch('/api/config');
    if (!res.ok) throw new Error('Failed to get configuration');
    return res.json();
  },

  async addMediaPath(name, customPath, watch = true) {
    const res = await fetch('/api/config/paths', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, path: customPath, watch })
    });
    if (!res.ok) throw new Error('Failed to add storage path');
    return res.json();
  },

  async removeMediaPath(id) {
    const res = await fetch('/api/config/paths/' + encodeURIComponent(id), {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Failed to remove path');
    return res.json();
  },

  async updateMediaPath(id, data) {
    const res = await fetch('/api/config/paths/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to update path');
    return res.json();
  },

  async getFaceStatus() {
    const res = await fetch('/api/ai/face/status');
    if (!res.ok) return { enabled: false };
    return res.json();
  },

  async enrollAllFaces() {
    const res = await fetch('/api/ai/face/enroll-all', { method: 'POST' });
    if (!res.ok) throw new Error('Failed to enroll faces');
    return res.json();
  },

  async identifyPerformers(setId) {
    const res = await fetch('/api/sets/' + encodeURIComponent(setId) + '/identify-performers', { method: 'POST' });
    if (!res.ok) throw new Error('Failed to scan performers');
    return res.json();
  },

  async addSetPerformer(setId, modelId) {
    const res = await fetch('/api/sets/' + encodeURIComponent(setId) + '/add-performer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modelId })
    });
    if (!res.ok) throw new Error('Failed to link co-star');
    return res.json();
  },

  async recreateCleanDatabase(options = {}) {
    return fetch('/api/database/recreate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    }).then(r => {
      if (!r.ok) throw new Error('Failed to recreate database');
      return r.json();
    });
  },

  async removeSetPerformer(setId, modelId) {
    const res = await fetch('/api/sets/' + encodeURIComponent(setId) + '/performers/' + encodeURIComponent(modelId), {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Failed to unlink co-star');
    return res.json();
  },

  async updateSettings(partial) {
    const res = await fetch('/api/config', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial)
    });
    if (!res.ok) throw new Error('Failed to save settings');
    return res.json();
  },

  async getScanStatus() {
    const res = await fetch('/api/scan/status');
    if (!res.ok) throw new Error('Failed to fetch scan status');
    return res.json();
  },

  async pregenerateThumbnails() {
    const res = await fetch('/api/thumbnails/pregenerate', { method: 'POST' });
    if (!res.ok) throw new Error('Failed to pre-generate thumbnails');
    return res.json();
  },

  async syncTourCatalog() {
    const res = await fetch('/api/metadata/sync-tour', { method: 'POST' });
    if (!res.ok) throw new Error('Failed to sync DigitalDesire tour catalog');
    return res.json();
  },

  async enrichPerformers() {
    const res = await fetch('/api/metadata/enrich-performers', { method: 'POST' });
    if (!res.ok) throw new Error('Failed to enrich performers');
    return res.json();
  },

  async testStashDbConnection(payload = {}) {
    const res = await fetch('/api/metadata/stashdb/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('Connection test failed');
    return res.json();
  },

  async getMissingSets(params = {}) {
    const query = new URLSearchParams();
    if (params.limit) query.set('limit', params.limit);
    if (params.offset) query.set('offset', params.offset);
    if (params.search) query.set('search', params.search);
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.type && params.type !== 'all') query.set('type', params.type);
    if (params.format && params.format !== 'all') query.set('format', params.format);
    if (params.era && params.era !== 'all') query.set('era', params.era);
    if (params.coverStar) query.set('coverStar', '1');
    if (params.modelSlug) query.set('modelSlug', params.modelSlug);

    const res = await fetch('/api/catalog/missing?' + query.toString());
    if (!res.ok) return { total: 0, items: [] };
    return res.json();
  },

  async getUnifiedSets(params = {}) {
    const query = new URLSearchParams();
    if (params.limit) query.set('limit', params.limit);
    if (params.offset) query.set('offset', params.offset);
    if (params.search) query.set('search', params.search);
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.type && params.type !== 'all') query.set('type', params.type);
    if (params.year && params.year !== 'all') query.set('year', params.year);
    if (params.country && params.country !== 'all') query.set('country', params.country);
    if (params.era && params.era !== 'all') query.set('era', params.era);
    if (params.format && params.format !== 'all') query.set('format', params.format);
    if (params.coverStar) query.set('coverStar', '1');
    if (params.availability) query.set('availability', params.availability);
    if (params.modelSlug) query.set('modelSlug', params.modelSlug);

    const res = await fetch('/api/catalog/unified?' + query.toString());
    if (!res.ok) return { total: 0, items: [] };
    return res.json();
  },

  async getStorageHealth(force = false) {
    const qs = force ? '?force=1' : '';
    const res = await fetch('/api/system/storage' + qs);
    if (!res.ok) throw new Error('Failed to retrieve storage telemetry');
    return res.json();
  },

  async setCatalogQualityMode(mode) {
    const res = await fetch('/api/config/quality-mode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode })
    });
    if (!res.ok) throw new Error('Failed to update quality mode');
    return res.json();
  },

  async getMetadataStatus() {
    const res = await fetch('/api/metadata/status');
    if (!res.ok) return { autoSync: {} };
    return res.json();
  },

  async runAutoSyncNow() {
    const res = await fetch('/api/metadata/autosync/run', { method: 'POST' });
    if (!res.ok) throw new Error('Failed to trigger background auto-sync');
    return res.json();
  },

  async updateMetadataConfig(updates = {}) {
    const res = await fetch('/api/config/metadata', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    if (!res.ok) throw new Error('Failed to update metadata configuration');
    return res.json();
  },

  async getFacets() {
    const res = await fetch('/api/facets');
    if (!res.ok) return null;
    return res.json();
  },

  async saveStashDbConfig(apiKey, endpoint) {
    const res = await fetch('/api/config/stashdb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, endpoint })
    });
    if (!res.ok) throw new Error('Failed to save StashDB configuration');
    return res.json();
  },

  async getStashDbConfig() {
    const res = await fetch('/api/config/stashdb');
    if (!res.ok) return { hasKey: false, maskedKey: '' };
    return res.json();
  },

  async getGapStatus() {
    const res = await fetch('/api/gap/status');
    if (!res.ok) return { vaultSets: 0, missingSets: 0, officialCatalogTotal: 0 };
    return res.json();
  },

  async getPerformerCompletion(slug) {
    const res = await fetch('/api/models/' + encodeURIComponent(slug) + '/completion');
    if (!res.ok) return null;
    return res.json();
  },

  async getGapAnalysis() {
    const res = await fetch('/api/metadata/gaps');
    if (!res.ok) return { missingSets: [], totalOfficial: 0, collectedCount: 0, missingCount: 0 };
    return res.json();
  },

  async runHardwareBenchmark(provider = 'auto') {
    const res = await fetch('/api/ai/benchmark', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider })
    });
    if (!res.ok) throw new Error('Hardware benchmark failed');
    return res.json();
  },

  async getAiQueueStatus() {
    const res = await fetch('/api/ai/queue/status');
    if (!res.ok) return { queueLength: 0, completedCount: 0 };
    return res.json();
  },

  async tagAllUntagged() {
    const res = await fetch('/api/ai/tag-all', { method: 'POST' });
    if (!res.ok) throw new Error('Failed to enqueue untagged sets');
    return res.json();
  }
};

window.API = API;
