/**
 * WeLiveTogether API Client
 */
const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    return res.json();
  },

  async getScenes(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/scenes?${query}`);
    return res.json();
  },

  async getSceneBySlug(slug) {
    const res = await fetch(`/api/scenes/${slug}`);
    if (!res.ok) return null;
    return res.json();
  },

  async getPhotos(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/photos?${query}`);
    return res.json();
  },

  async getRoommates(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/roommates?${query}`);
    return res.json();
  },

  async getRoommateBySlug(slug) {
    const res = await fetch(`/api/roommates/${slug}`);
    if (!res.ok) return null;
    return res.json();
  },

  async getPairings() {
    const res = await fetch('/api/pairings');
    return res.json();
  },

  async getRooms() {
    const res = await fetch('/api/rooms');
    return res.json();
  },

  async getEras() {
    const res = await fetch('/api/eras');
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

  async getUnifiedScenes(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/catalog/unified?${query}`);
    return res.json();
  },

  async getMissingScenes(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/catalog/missing?${query}`);
    return res.json();
  },

  async getGapStatus() {
    const res = await fetch('/api/gap/status');
    return res.json();
  },

  async getRoommateCompletion(slug) {
    const res = await fetch(`/api/roommates/${encodeURIComponent(slug)}/completion`);
    return res.json();
  },

  async syncOfficialMetadata() {
    const res = await fetch('/api/metadata/sync-welivetogether', {
      method: 'POST'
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
