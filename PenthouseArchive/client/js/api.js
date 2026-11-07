/**
 * PenthouseArchive API Client
 */
const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    return res.json();
  },

  async getPhotosets(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/photosets?${query}`);
    return res.json();
  },

  async getPhotosetBySlug(slug) {
    const res = await fetch(`/api/photosets/${slug}`);
    if (!res.ok) return null;
    return res.json();
  },

  async getPets(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/pets?${query}`);
    return res.json();
  },

  async getPetBySlug(slug) {
    const res = await fetch(`/api/pets/${slug}`);
    if (!res.ok) return null;
    return res.json();
  },

  async updatePet(slug, payload = {}) {
    const res = await fetch(`/api/pets/${slug}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async getCalendar() {
    const res = await fetch('/api/calendar');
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

  async verifyPath(pathStr) {
    const res = await fetch('/api/config/verify-path', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: pathStr })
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

  async getScanStatus() {
    const res = await fetch('/api/scan/status');
    return res.json();
  },

  async recreateDatabase() {
    const res = await fetch('/api/database/recreate', {
      method: 'POST'
    });
    return res.json();
  },

  async syncMetadata(options = {}) {
    const res = await fetch('/api/metadata/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    return res.json();
  },

  async testStashDB(payload = {}) {
    const res = await fetch('/api/metadata/test-stashdb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async runBenchmark(payload = {}) {
    const res = await fetch('/api/ai/benchmark', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async enrollFaces(payload = {}) {
    const res = await fetch('/api/ai/enroll-faces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async testPenthouseWP() {
    const res = await fetch('/api/providers/penthouse/test', {
      method: 'POST'
    });
    return res.json();
  },

  async syncPenthouseWP(options = {}) {
    const res = await fetch('/api/providers/penthouse/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    return res.json();
  },

  async getPenthouseWPStatus() {
    const res = await fetch('/api/providers/penthouse/status');
    return res.json();
  }
};
