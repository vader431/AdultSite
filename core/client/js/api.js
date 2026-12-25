/**
 * Studio Archive Client API Interface
 */
async function fetchJsonWithRetry(url, { retries = 2, retryDelayMs = 300, errorMessage = '' } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url);
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < retries) {
        await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
        continue;
      }
      if (!res.ok) {
        let serverMsg = '';
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          try {
            const errBody = await res.json();
            if (errBody && errBody.error) serverMsg = errBody.error;
          } catch (_) {}
        }
        throw new Error(serverMsg || errorMessage || `Request failed (${res.status})`);
      }
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(errorMessage || `Expected JSON response from ${url}`);
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      const isNetworkErr = err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(String(err && err.message));
      if (isNetworkErr && attempt < retries) {
        await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr;
}

const API = {
  async getStats() {
    return fetchJsonWithRetry('/api/stats', { errorMessage: 'Failed to load vault stats' });
  },

  async getUpcoming({ force, limit, vaultOnly } = {}) {
    const params = new URLSearchParams();
    if (force) params.set('force', '1');
    if (limit !== undefined && limit !== null) params.set('limit', String(limit));
    if (vaultOnly !== undefined && vaultOnly !== null) params.set('vaultOnly', vaultOnly ? '1' : '0');
    const qs = params.toString();
    try {
      const res = await fetch(`/api/upcoming${qs ? '?' + qs : ''}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        console.warn('API.getUpcoming: Expected JSON but received ' + contentType);
        return { releases: [], config: {} };
      }
      return await res.json();
    } catch (err) {
      console.warn('API.getUpcoming failed:', err);
      return { releases: [], config: {} };
    }
  },

  async refreshUpcoming() {
    const res = await fetch('/api/upcoming/refresh', { method: 'POST' });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok) {
      let errMsg = `Failed to refresh upcoming releases (${res.status})`;
      if (contentType.includes('application/json')) {
        try {
          const errData = await res.json();
          if (errData && errData.error) errMsg = errData.error;
        } catch (_) {}
      }
      throw new Error(errMsg);
    }
    if (!contentType.includes('application/json')) {
      console.warn('API.refreshUpcoming: Server returned non-JSON response (' + contentType + ')');
      return { success: false, releases: [], config: {} };
    }
    return await res.json();
  },

  async updateUpcomingConfig(updates) {
    const res = await fetch('/api/config/upcoming', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    if (!res.ok) throw new Error('Failed to update upcoming releases configuration');
    return res.json();
  },

  async checkUpcomingReleaseScan(setNumber, title = '') {
    const res = await fetch(`/api/upcoming/check-release/${encodeURIComponent(setNumber)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to check upcoming release in local media directories');
    }
    return res.json();
  },

  async getModels({ search, sortBy, country } = {}) {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (sortBy) params.append('sortBy', sortBy);
    if (country && country !== 'all') params.append('country', country);
    const qs = params.toString();
    return fetchJsonWithRetry(`/api/models${qs ? '?' + qs : ''}`, { errorMessage: 'Failed to load performers' });
  },

  async getCountries() {
    return fetchJsonWithRetry('/api/countries', { errorMessage: 'Failed to load countries' });
  },

  async getModel(slug) {
    return fetchJsonWithRetry(`/api/models/${encodeURIComponent(slug)}`, { errorMessage: 'Model not found' });
  },

  async getModelBySlug(slug) {
    return this.getModel(slug);
  },

  async updateModel(id, data) {
    const res = await fetch(`/api/models/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      let errMsg = 'Failed to update performer profile';
      try {
        const errJson = await res.json();
        if (errJson && errJson.error) errMsg = errJson.error;
      } catch (e) {}
      throw new Error(errMsg);
    }
    return res.json();
  },

  async uploadModelImage(modelId, type, image, filename) {
    const res = await fetch(`/api/models/${encodeURIComponent(modelId)}/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, image, filename })
    });
    if (!res.ok) {
      let errMsg = 'Failed to upload image';
      try {
        const errJson = await res.json();
        if (errJson && errJson.error) errMsg = errJson.error;
      } catch (e) {}
      throw new Error(errMsg);
    }
    return res.json();
  },

  async getYears(optionsOrType) {
    let qs = '';
    if (typeof optionsOrType === 'string') {
      qs = `?type=${encodeURIComponent(optionsOrType)}`;
    } else if (optionsOrType && typeof optionsOrType === 'object') {
      const p = new URLSearchParams();
      if (optionsOrType.type) p.set('type', optionsOrType.type);
      if (optionsOrType.tag) p.set('tag', optionsOrType.tag);
      if (optionsOrType.lesbian) p.set('lesbian', 'true');
      if (optionsOrType.scope) p.set('scope', optionsOrType.scope);
      const str = p.toString();
      if (str) qs = `?${str}`;
    }
    return fetchJsonWithRetry(`/api/years${qs}`, { errorMessage: 'Failed to fetch release years' });
  },

  async getFacets(options = {}) {
    const params = new URLSearchParams();
    Object.entries(options).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') {
        params.append(k, String(v));
      }
    });
    const qs = params.toString();
    return fetchJsonWithRetry(`/api/facets${qs ? '?' + qs : ''}`, { errorMessage: 'Failed to fetch facets' });
  },

  async getSets({
    type,
    modelId,
    tag,
    tags,
    tagMode,
    search,
    year,
    minYear,
    maxYear,
    sortBy,
    limit,
    offset,
    includeTotal,
    country,
    studio,
    minRating,
    maxRating,
    minAge,
    maxAge,
    cast,
    regionId,
    resolution
  } = {}) {
    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (modelId) params.append('modelId', modelId);
    if (tag) params.append('tag', tag);
    if (tags) params.append('tags', Array.isArray(tags) ? tags.join(',') : tags);
    if (tagMode) params.append('tagMode', tagMode);
    if (search) params.append('search', search);
    if (country && country !== 'all') params.append('country', country);
    if (studio && studio !== 'all') params.append('studio', studio);
    if (year && year !== 'all') params.append('year', year);
    if (minYear !== undefined && minYear !== null && minYear !== '') params.append('minYear', String(minYear));
    if (maxYear !== undefined && maxYear !== null && maxYear !== '') params.append('maxYear', String(maxYear));
    if (minRating !== undefined && minRating !== null && minRating !== '') params.append('minRating', String(minRating));
    if (maxRating !== undefined && maxRating !== null && maxRating !== '') params.append('maxRating', String(maxRating));
    if (minAge !== undefined && minAge !== null && minAge !== '') params.append('minAge', String(minAge));
    if (maxAge !== undefined && maxAge !== null && maxAge !== '') params.append('maxAge', String(maxAge));
    if (cast && cast !== 'all') params.append('cast', cast);
    if (regionId && regionId !== 'all') params.append('regionId', String(regionId));
    if (resolution && resolution !== 'all') params.append('resolution', resolution);
    if (sortBy) params.append('sortBy', sortBy);
    if (limit !== undefined) params.append('limit', limit);
    if (offset !== undefined) params.append('offset', offset);
    if (includeTotal) params.append('includeTotal', '1');

    return fetchJsonWithRetry(`/api/sets?${params.toString()}`, { errorMessage: 'Failed to load releases' });
  },

  async getSet(slug) {
    return fetchJsonWithRetry(`/api/sets/${encodeURIComponent(slug)}`, { errorMessage: 'Set not found' });
  },

  async updateSet(id, data) {
    const res = await fetch(`/api/sets/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to update release');
    return res.json();
  },

  async updateSetMetadata(id, data) {
    const res = await fetch(`/api/sets/${encodeURIComponent(id)}/metadata`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to persist set metadata to metadata.json');
    }
    return res.json();
  },

  async rateSet(id, rating) {
    const res = await fetch(`/api/sets/${encodeURIComponent(id)}/rating`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to save rating');
    }
    return res.json();
  },

  async rescanSet(id) {
    const res = await fetch(`/api/sets/${encodeURIComponent(id)}/rescan`, {
      method: 'POST'
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to re-scan set folder');
    }
    return res.json();
  },

  async getTags() {
    return fetchJsonWithRetry('/api/tags', { errorMessage: 'Failed to load tags' });
  },

  async addSetTag(setId, name, category = 'general') {
    const res = await fetch(`/api/sets/${encodeURIComponent(setId)}/tags`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, category })
    });
    if (!res.ok) throw new Error('Failed to add tag');
    return res.json();
  },

  async deleteSetTag(setId, tagId) {
    const res = await fetch(`/api/sets/${encodeURIComponent(setId)}/tags/${encodeURIComponent(tagId)}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  async tagSet(setId, options = {}) {
    const res = await fetch(`/api/sets/${encodeURIComponent(setId)}/tag`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    if (!res.ok) throw new Error('Failed to queue set for tagging');
    return res.json();
  },

  async tagBatch() {
    const res = await fetch('/api/tagger/batch', { method: 'POST' });
    return res.json();
  },

  async getTaggerStatus() {
    const res = await fetch('/api/tagger/status');
    return res.json();
  },

  async regenerateDescription(setId) {
    const res = await fetch(`/api/sets/${encodeURIComponent(setId)}/describe`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to generate description');
    return res.json();
  },

  async getAiConfig() {
    const res = await fetch('/api/config/ai');
    return res.json();
  },

  async getOllamaModels(ollamaUrl = '') {
    const qs = ollamaUrl ? `?url=${encodeURIComponent(ollamaUrl)}` : '';
    const res = await fetch(`/api/config/ai/ollama-models${qs}`);
    return res.json();
  },

  async updateAiConfig(updates) {
    const res = await fetch('/api/config/ai', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    return res.json();
  },

  async benchmarkAiHardware() {
    const res = await fetch('/api/config/ai/benchmark', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    return res.json();
  },

  async recreateCleanDatabase(options = {}) {
    const res = await fetch('/api/database/recreate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to recreate clean database');
    }
    return res.json();
  },

  async scanLibrary() {
    const res = await fetch('/api/scan', { method: 'POST' });
    return res.json();
  },

  async removeDemoData() {
    const res = await fetch('/api/demo/remove', { method: 'POST' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to remove demo data');
    }
    return res.json();
  },

  async getConfig() {
    const res = await fetch('/api/config');
    return res.json();
  },

  async getStorageHealth() {
    const res = await fetch('/api/system/storage');
    if (!res.ok) throw new Error('Failed to fetch storage health telemetry');
    return res.json();
  },

  async scrapeCatalogSizes(limit = 30) {
    const res = await fetch('/api/catalog/scrape-sizes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit })
    });
    if (!res.ok) throw new Error('Failed to scrape catalog sizes');
    return res.json();
  },

  async addMediaPath(name, customPath, watch = true) {
    const res = await fetch('/api/config/paths', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, path: customPath, watch })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to add media path');
    }
    return res.json();
  },

  async deleteMediaPath(id) {
    const res = await fetch(`/api/config/paths/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  async updateMediaPath(id, updates) {
    const res = await fetch(`/api/config/paths/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    return res.json();
  },

  async getPermalinksConfig() {
    return fetchJsonWithRetry('/api/config/permalinks', { errorMessage: 'Failed to fetch permalinks configuration' });
  },

  async updatePermalinksConfig(data) {
    const res = await fetch('/api/config/permalinks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update permalinks configuration');
    }
    return res.json();
  },

  async previewPermalinks(data) {
    const res = await fetch('/api/config/permalinks/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to generate permalinks preview');
    return res.json();
  },

  async getFaceAiStatus() {
    const res = await fetch('/api/ai/face/status');
    return res.json();
  },

  async enrollPerformer(modelId) {
    const res = await fetch(`/api/ai/face/enroll/${encodeURIComponent(modelId)}`, { method: 'POST' });
    return res.json();
  },

  async enrollAllPerformers(force = false) {
    const res = await fetch('/api/ai/face/enroll-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force })
    });
    return res.json();
  },

  async identifySetPerformers(setId, samples = 8) {
    const res = await fetch(`/api/sets/${encodeURIComponent(setId)}/identify-performers?samples=${samples}`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to scan set performers');
    return res.json();
  },

  async addSetPerformer(setId, modelId, isPrimary = 0) {
    const res = await fetch(`/api/sets/${encodeURIComponent(setId)}/add-performer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modelId, isPrimary })
    });
    if (!res.ok) throw new Error('Failed to add performer to set');
    return res.json();
  },

  async removeSetPerformer(setId, modelId) {
    const res = await fetch(`/api/sets/${encodeURIComponent(setId)}/performers/${encodeURIComponent(modelId)}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Failed to remove performer from set');
    return res.json();
  },

  async getMetadataStatus() {
    const res = await fetch('/api/metadata/status');
    if (!res.ok) throw new Error('Failed to fetch metadata status');
    return res.json();
  },

  async syncReleaseDates(options = {}) {
    const res = await fetch('/api/metadata/sync-dates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to sync release dates');
    }
    return res.json();
  },

  async syncOfficialCovers(options = {}) {
    const res = await fetch('/api/metadata/sync-covers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to sync official covers');
    }
    return res.json();
  },

  async syncSetCover(setId, options = {}) {
    const res = await fetch(`/api/sets/${encodeURIComponent(setId)}/sync-cover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to sync set cover');
    }
    return res.json();
  },

  async refreshMetadataCatalog() {
    const res = await fetch('/api/metadata/refresh-catalog', { method: 'POST' });
    if (!res.ok) throw new Error('Failed to refresh official metadata catalog');
    return res.json();
  },

  async getStudios() {
    const res = await fetch('/api/studios');
    return res.json();
  },

  async testStashDbConnection() {
    const res = await fetch('/api/stashdb/test');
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

  async updateMetadataConfig(updates) {
    const res = await fetch('/api/config/metadata', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    if (!res.ok) throw new Error('Failed to update metadata configuration');
    return res.json();
  },

  async runAutoSyncNow() {
    const res = await fetch('/api/metadata/autosync/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!res.ok) throw new Error('Failed to trigger auto-sync');
    return res.json();
  },

  async getMissingSets({ type, model, search, tag, lesbian, year, sortBy, limit, offset } = {}) {
    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (model) params.append('model', model);
    if (search) params.append('search', search);
    if (tag) params.append('tag', tag);
    if (lesbian) params.append('lesbian', '1');
    if (year && year !== 'all') params.append('year', year);
    if (sortBy) params.append('sortBy', sortBy);
    if (limit !== undefined) params.append('limit', limit);
    if (offset !== undefined) params.append('offset', offset);
    const qs = params.toString();
    return fetchJsonWithRetry(`/api/catalog/missing${qs ? '?' + qs : ''}`, { errorMessage: 'Failed to fetch missing sets' });
  },

  async getUnifiedSets({ type, modelId, model, search, tag, lesbian, year, country, studio, sortBy, limit, offset } = {}) {
    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (modelId) params.append('modelId', modelId);
    if (model) params.append('model', model);
    if (search) params.append('search', search);
    if (tag) params.append('tag', tag);
    if (lesbian) params.append('lesbian', '1');
    if (year && year !== 'all') params.append('year', year);
    if (country && country !== 'all') params.append('country', country);
    if (studio && studio !== 'all') params.append('studio', studio);
    if (sortBy) params.append('sortBy', sortBy);
    if (limit !== undefined) params.append('limit', limit);
    if (offset !== undefined) params.append('offset', offset);
    const qs = params.toString();
    return fetchJsonWithRetry(`/api/catalog/unified${qs ? '?' + qs : ''}`, { errorMessage: 'Failed to fetch unified sets' });
  },

  async syncPerformerBios(options = {}) {
    const res = await fetch('/api/metadata/sync-performers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to sync performer physical stats');
    }
    return res.json();
  },

  async syncModelItc(id) {
    const res = await fetch(`/api/models/${encodeURIComponent(id)}/sync-itc`, { method: 'POST' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to sync performer stats');
    }
    return res.json();
  },

  async syncEditorialSynopses(options = {}) {
    const res = await fetch('/api/metadata/sync-synopses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to sync editorial synopses');
    }
    return res.json();
  },

  async syncSetScenes(id) {
    const res = await fetch(`/api/sets/${encodeURIComponent(id)}/sync-scenes`, { method: 'POST' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to sync set scenes');
    }
    return res.json();
  },

  async getRegions() {
    return fetchJsonWithRetry('/api/regions', { errorMessage: 'Failed to fetch filming regions' });
  },
  async getMapLocations() {
    return fetchJsonWithRetry('/api/map/locations', { errorMessage: 'Failed to fetch map locations' });
  },


  async getItcSamples(setNumber) {
    return fetchJsonWithRetry(`/api/itc/samples/${encodeURIComponent(setNumber)}`, { errorMessage: 'Failed to fetch sample stills' });
  },

  async getItcChapters(setNumber) {
    return fetchJsonWithRetry(`/api/itc/chapters/${encodeURIComponent(setNumber)}`, { errorMessage: 'Failed to fetch scene chapters' });
  },

  async upgradeCovers(options = {}) {
    const res = await fetch('/api/itc/upgrade-covers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to upgrade covers');
    }
    return res.json();
  }
,

  async getDatabaseSnapshots() {
    const res = await fetch('/api/database/snapshots');
    if (!res.ok) throw new Error('Failed to fetch snapshots');
    return res.json();
  },

  async createDatabaseSnapshot(name = '') {
    const res = await fetch('/api/database/snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to create database snapshot');
    }
    return res.json();
  },

  async restoreDatabaseSnapshot(filename) {
    const res = await fetch('/api/database/snapshot/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to restore snapshot');
    }
    return res.json();
  },

  async deleteDatabaseSnapshot(filename) {
    const res = await fetch(`/api/database/snapshot/${encodeURIComponent(filename)}`, {
      method: 'DELETE'
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to delete snapshot');
    }
    return res.json();
  },

  async uploadAndRestoreDatabase(file) {
    const res = await fetch('/api/database/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: file
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to restore uploaded database');
    }
    return res.json();
  },

  // --- Cryptographic Vault Licensing & Activation Gate ---
  async getLicenseStatus() {
    const isDesktop = Boolean(
      window.__TAURI__ ||
      window.electronAPI ||
      new URLSearchParams(window.location.search).get('client') === 'desktop' ||
      localStorage.getItem('vault_client_mode') === 'desktop'
    );
    const url = isDesktop ? '/api/license/status?client=desktop' : '/api/license/status';
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch license status');
    return res.json();
  },

  async activateLicense(key, recipient = '') {
    const res = await fetch('/api/license/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, recipient })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.reason || data.error || 'Activation failed');
    }
    return data;
  },

  async deactivateLicense() {
    const res = await fetch('/api/license/deactivate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!res.ok) throw new Error('Failed to deactivate license');
    return res.json();
  },

  async getVaultHealth() {
    const res = await fetch('/api/stats/vault-health');
    if (!res.ok) throw new Error('Failed to fetch vault health report');
    return res.json();
  },

  async scrapeSetMetadata(setNum) {
    const res = await fetch(`/api/itc/scrape/${encodeURIComponent(setNum)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `Failed to scrape metadata for Set #${setNum}`);
    }
    return res.json();
  }

};

window.API = API;
