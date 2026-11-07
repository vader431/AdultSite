/**
 * Girlsway API Client
 */
const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    return res.json();
  },

  async getSets(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/sets?${query}`);
    return res.json();
  },

  async getSetBySlug(slug) {
    const res = await fetch(`/api/sets/${slug}`);
    if (!res.ok) return null;
    return res.json();
  },

  async getModels(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/models?${query}`);
    return res.json();
  },

  async getModelBySlug(slug) {
    const res = await fetch(`/api/models/${slug}`);
    if (!res.ok) return null;
    return res.json();
  },

  async getPairings(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/pairings?${query}`);
    return res.json();
  },

  async getSeries() {
    const res = await fetch('/api/series');
    return res.json();
  },

  async getConfig() {
    const res = await fetch('/api/config');
    return res.json();
  },

  async saveConfig(config) {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });
    return res.json();
  },

  async triggerScan(options = {}) {
    const res = await fetch('/api/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    return res.json();
  },

  async recreateDatabase() {
    const res = await fetch('/api/database/recreate', {
      method: 'POST'
    });
    return res.json();
  }
};
