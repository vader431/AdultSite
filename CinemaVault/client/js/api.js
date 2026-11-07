/**
 * CinemaVault API Client
 */
const API = {
  async getStats() {
    const res = await fetch('/api/stats');
    return res.json();
  },

  async getMovies(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/movies?${query}`);
    return res.json();
  },

  async getMovieBySlug(slug) {
    const res = await fetch(`/api/movies/${slug}`);
    if (!res.ok) return null;
    return res.json();
  },

  async getGapAudit(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/gap/audit?${query}`);
    return res.json();
  },

  async getGapMovie(slug) {
    const res = await fetch(`/api/gap/movie/${slug}`);
    if (!res.ok) return null;
    return res.json();
  },

  async importGapMovie(slug) {
    const res = await fetch(`/api/gap/import/${slug}`, {
      method: 'POST'
    });
    return res.json();
  },

  async searchProviders(q = '') {
    const res = await fetch(`/api/providers/search?q=${encodeURIComponent(q)}`);
    return res.json();
  },

  async getCast(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`/api/cast?${query}`);
    return res.json();
  },

  async getCastBySlug(slug) {
    const res = await fetch(`/api/cast/${slug}`);
    if (!res.ok) return null;
    return res.json();
  },

  async getDirectors() {
    const res = await fetch('/api/directors');
    return res.json();
  },

  async getStudios() {
    const res = await fetch('/api/studios');
    return res.json();
  },

  async getGenres() {
    const res = await fetch('/api/genres');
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

  async resetConfig() {
    const res = await fetch('/api/config/reset', {
      method: 'POST'
    });
    return res.json();
  },

  async getScanStatus() {
    const res = await fetch('/api/scan/status');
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
