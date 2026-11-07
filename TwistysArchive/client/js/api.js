/**
 * TwistysArchive API Client Interface
 */
async function handleResponse(res) {
  if (!res.ok) {
    let errMsg = `HTTP Error ${res.status}`;
    try {
      const errData = await res.json();
      if (errData && (errData.error || errData.message)) {
        errMsg = errData.error || errData.message;
      }
    } catch (_) {}
    throw new Error(errMsg);
  }
  return res.json();
}

const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    return handleResponse(res);
  },

  async getConfig() {
    const res = await fetch('/api/config');
    return handleResponse(res);
  },

  async saveConfig(cfg) {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfg)
    });
    return handleResponse(res);
  },

  async triggerScan() {
    const res = await fetch('/api/scan', { method: 'POST' });
    return handleResponse(res);
  },

  async triggerScanPath(targetPath) {
    const res = await fetch('/api/scan-path', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetPath })
    });
    return handleResponse(res);
  },

  async getModels({ search, sortBy, bustType, hairColor, status } = {}) {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (sortBy) params.append('sortBy', sortBy);
    if (bustType && bustType !== 'all') params.append('bustType', bustType);
    if (hairColor && hairColor !== 'all') params.append('hairColor', hairColor);
    if (status && status !== 'all') params.append('status', status);
    const res = await fetch(`/api/models?${params.toString()}`);
    return handleResponse(res);
  },

  async getModelBySlug(slug) {
    const res = await fetch(`/api/models/${encodeURIComponent(slug)}`);
    return handleResponse(res);
  },

  async getSets({ subBrand, type, search, sortBy, limit, offset, availability } = {}) {
    const params = new URLSearchParams();
    if (subBrand && subBrand !== 'all') params.append('subBrand', subBrand);
    if (type && type !== 'all') params.append('type', type);
    if (availability && availability !== 'all') params.append('availability', availability);
    if (search) params.append('search', search);
    if (sortBy) params.append('sortBy', sortBy);
    if (limit) params.append('limit', limit);
    if (offset) params.append('offset', offset);
    const res = await fetch(`/api/sets?${params.toString()}`);
    return handleResponse(res);
  },

  async getSetBySlug(slug) {
    const res = await fetch(`/api/sets/${encodeURIComponent(slug)}`);
    return handleResponse(res);
  },

  async getAwardsMatrix() {
    const res = await fetch('/api/awards/matrix');
    return handleResponse(res);
  },

  async getHallOfFame() {
    const res = await fetch('/api/awards/hall-of-fame');
    return handleResponse(res);
  },

  async recreateDatabase() {
    const res = await fetch('/api/database/recreate', { method: 'POST' });
    return handleResponse(res);
  },

  async testStashDB(apiKey, endpoint) {
    const res = await fetch('/api/stashdb/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, endpoint })
    });
    return handleResponse(res);
  },

  // Gap Analysis & Official Twistys Provider APIs
  async getMissingSets({ subBrand, type, search, sortBy, limit, offset, totyOnly, totmOnly, modelSlug } = {}) {
    const params = new URLSearchParams();
    if (subBrand && subBrand !== 'all') params.append('subBrand', subBrand);
    if (type && type !== 'all') params.append('type', type);
    if (search) params.append('search', search);
    if (sortBy) params.append('sortBy', sortBy);
    if (limit) params.append('limit', limit);
    if (offset) params.append('offset', offset);
    if (totyOnly) params.append('totyOnly', '1');
    if (totmOnly) params.append('totmOnly', '1');
    if (modelSlug) params.append('modelSlug', modelSlug);
    const res = await fetch(`/api/catalog/missing?${params.toString()}`);
    return handleResponse(res);
  },

  async getUnifiedSets({ subBrand, type, search, sortBy, limit, offset, availability, modelSlug, totyOnly, totmOnly } = {}) {
    const params = new URLSearchParams();
    if (subBrand && subBrand !== 'all') params.append('subBrand', subBrand);
    if (type && type !== 'all') params.append('type', type);
    if (availability && availability !== 'all') params.append('availability', availability);
    if (search) params.append('search', search);
    if (sortBy) params.append('sortBy', sortBy);
    if (limit) params.append('limit', limit);
    if (offset) params.append('offset', offset);
    if (modelSlug) params.append('modelSlug', modelSlug);
    if (totyOnly) params.append('totyOnly', '1');
    if (totmOnly) params.append('totmOnly', '1');
    const res = await fetch(`/api/catalog/unified?${params.toString()}`);
    return handleResponse(res);
  },

  async getGapStatus() {
    const res = await fetch('/api/gap/status');
    return handleResponse(res);
  },

  async getPerformerCompletion(modelSlug) {
    const res = await fetch(`/api/models/${encodeURIComponent(modelSlug)}/completion`);
    return handleResponse(res);
  },

  async getAwardWinnerGaps() {
    const res = await fetch('/api/awards/gap-audit');
    return handleResponse(res);
  },

  async syncOfficialMetadata() {
    const res = await fetch('/api/metadata/sync-twistys', { method: 'POST' });
    return handleResponse(res);
  }
};
