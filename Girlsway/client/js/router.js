/**
 * StudioRouter — Universal HTML5 History & Dynamic Permalinks Router
 * Provides clean customizable URLs, token formatting, click interception, and legacy hash upgrading
 */

(function() {
  'use strict';

  const DEFAULT_CONFIG = {
    mode: 'history', // 'history' (clean URLs) | 'hash' (/#/...)
    preset: 'scene_number',
    structure: '/%scenes%/%set_number%-%slug%',
    performerStructure: '/%performers%/%slug%',
    trailingSlash: false,
    bases: {
      scenes: 'scenes',
      performers: 'performers',
      collections: 'collections',
      tags: 'tags',
      map: 'map',
      search: 'search',
      favorites: 'favorites'
    }
  };

  let currentConfig = { ...DEFAULT_CONFIG };

  function sanitizeSlug(str) {
    if (!str) return '';
    return String(str)
      .trim()
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  const StudioRouter = {
    config: currentConfig,

    async init() {
      try {
        if (window.API && typeof window.API.getPermalinksConfig === 'function') {
          const res = await window.API.getPermalinksConfig();
          if (res && res.config) {
            this.setConfig(res.config);
          }
        }
      } catch (err) {
        console.warn('[StudioRouter] Using default permalinks config:', err.message);
      }

      this.attachGlobalInterceptors();
      window.addEventListener('popstate', () => this.handleRouteTransition());
      window.addEventListener('hashchange', () => this.handleRouteTransition());

      // Initial route handle
      this.handleRouteTransition(true);
    },

    setConfig(newConfig) {
      currentConfig = {
        ...DEFAULT_CONFIG,
        ...(newConfig || {}),
        bases: {
          ...DEFAULT_CONFIG.bases,
          ...((newConfig && newConfig.bases) || {})
        }
      };
      this.config = currentConfig;
    },

    getBase(key) {
      return (this.config.bases && this.config.bases[key]) || DEFAULT_CONFIG.bases[key] || key;
    },

    /**
     * Generate canonical URL for a Release / Scene
     */
    getSetUrl(set = {}) {
      if (!set) return '/';
      const bases = this.config.bases || DEFAULT_CONFIG.bases;
      let pattern = this.config.structure || DEFAULT_CONFIG.structure;

      pattern = pattern.replace(/%scenes%/g, bases.scenes || 'scenes');
      pattern = pattern.replace(/%performers%/g, bases.performers || 'performers');

      let year = '2026';
      let month = '01';
      let day = '01';
      if (set.release_date) {
        const d = new Date(set.release_date);
        if (!isNaN(d.getTime())) {
          year = String(d.getUTCFullYear());
          month = String(d.getUTCMonth() + 1).padStart(2, '0');
          day = String(d.getUTCDate()).padStart(2, '0');
        }
      }

      let performerSlug = '';
      if (set.performers && Array.isArray(set.performers) && set.performers.length > 0) {
        performerSlug = sanitizeSlug(typeof set.performers[0] === 'string' ? set.performers[0] : (set.performers[0].name || set.performers[0].slug));
      } else if (set.models && Array.isArray(set.models) && set.models.length > 0) {
        performerSlug = sanitizeSlug(typeof set.models[0] === 'string' ? set.models[0] : (set.models[0].name || set.models[0].slug));
      } else if (set.model_slug) {
        performerSlug = sanitizeSlug(set.model_slug);
      } else if (set.performer) {
        performerSlug = sanitizeSlug(set.performer);
      }

      const rawSlug = set.slug || sanitizeSlug(set.title) || 'release';
      const cleanSlug = sanitizeSlug(rawSlug);
      const setNumber = (set.set_number !== undefined && set.set_number !== null) ? String(set.set_number) : (set.id ? String(set.id) : '1');
      const id = set.id ? String(set.id) : setNumber;
      const type = (set.type || 'video').toLowerCase();

      let formatted = pattern
        .replace(/%set_number%/g, setNumber)
        .replace(/%slug%/g, cleanSlug)
        .replace(/%postname%/g, cleanSlug)
        .replace(/%performer%/g, performerSlug || 'all')
        .replace(/%model%/g, performerSlug || 'all')
        .replace(/%type%/g, type)
        .replace(/%year%/g, year)
        .replace(/%month%/g, month)
        .replace(/%day%/g, day)
        .replace(/%id%/g, id);

      formatted = formatted.replace(/\/+/g, '/');
      if (!formatted.startsWith('/')) formatted = '/' + formatted;

      if (this.config.trailingSlash && !formatted.endsWith('/')) {
        formatted += '/';
      } else if (!this.config.trailingSlash && formatted.length > 1 && formatted.endsWith('/')) {
        formatted = formatted.slice(0, -1);
      }

      if (this.config.mode === 'hash') {
        return '#' + formatted;
      }
      return formatted;
    },

    /**
     * Generate canonical URL for a Performer / Model
     */
    getModelUrl(model = {}) {
      if (!model) return '/';
      const bases = this.config.bases || DEFAULT_CONFIG.bases;
      let pattern = this.config.performerStructure || DEFAULT_CONFIG.performerStructure;

      pattern = pattern.replace(/%performers%/g, bases.performers || 'performers');
      pattern = pattern.replace(/%scenes%/g, bases.scenes || 'scenes');

      const rawSlug = model.slug || sanitizeSlug(model.name) || 'performer';
      const cleanSlug = sanitizeSlug(rawSlug);
      const id = model.id ? String(model.id) : '1';

      let formatted = pattern
        .replace(/%slug%/g, cleanSlug)
        .replace(/%postname%/g, cleanSlug)
        .replace(/%performer%/g, cleanSlug)
        .replace(/%model%/g, cleanSlug)
        .replace(/%id%/g, id);

      formatted = formatted.replace(/\/+/g, '/');
      if (!formatted.startsWith('/')) formatted = '/' + formatted;

      if (this.config.trailingSlash && !formatted.endsWith('/')) {
        formatted += '/';
      } else if (!this.config.trailingSlash && formatted.length > 1 && formatted.endsWith('/')) {
        formatted = formatted.slice(0, -1);
      }

      if (this.config.mode === 'hash') {
        return '#' + formatted;
      }
      return formatted;
    },

    /**
     * Generate canonical URL for catalog listing
     */
    getCatalogUrl(params = {}) {
      const scenesBase = this.getBase('scenes');
      const prefix = this.config.mode === 'hash' ? '#/' + scenesBase : '/' + scenesBase;
      const q = new URLSearchParams();
      if (params.type && params.type !== 'all') q.set('type', params.type);
      if (params.search) q.set('search', params.search);
      if (params.tag) q.set('tag', params.tag);
      if (params.year && params.year !== 'all') q.set('year', params.year);
      if (params.sort && params.sort !== 'newest') q.set('sort', params.sort);
      if (params.country && params.country !== 'all') q.set('country', params.country);

      const qs = q.toString();
      return qs ? `${prefix}?${qs}` : prefix;
    },

    /**
     * Generate canonical URL for performers listing
     */
    getPerformersCatalogUrl() {
      const perfBase = this.getBase('performers');
      return this.config.mode === 'hash' ? '#/' + perfBase : '/' + perfBase;
    },

    /**
     * Parse current location (handling both hash and clean HTML5 path)
     */
    parseCurrentLocation() {
      let raw = '';
      if (window.location.hash && window.location.hash.length > 1) {
        raw = window.location.hash.slice(1);
      } else {
        raw = window.location.pathname;
        if (window.location.search) raw += window.location.search;
      }

      if (!raw || raw === '') raw = '/';
      if (!raw.startsWith('/')) raw = '/' + raw;

      const [routePath, queryString] = raw.split('?');
      const urlParams = new URLSearchParams(queryString || '');
      let cleanPath = routePath.replace(/\/+/g, '/').toLowerCase();
      if (cleanPath.length > 1 && cleanPath.endsWith('/')) {
        cleanPath = cleanPath.slice(0, -1);
      }

      return {
        raw,
        cleanPath,
        routePath,
        queryString,
        urlParams
      };
    },

    /**
     * Intercept clicks on links for smooth client-side SPA navigation
     */
    attachGlobalInterceptors() {
      document.addEventListener('click', (e) => {
        const anchor = e.target.closest('a');
        if (!anchor) return;

        // Skip modified clicks (Ctrl, Shift, Meta, middle-click)
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;

        // Skip targets that open in new window/tab
        if (anchor.target && anchor.target !== '_self') return;

        // Skip download attributes
        if (anchor.hasAttribute('download')) return;

        const rawHref = anchor.getAttribute('href');
        if (!rawHref) return;
        const href = rawHref.trim();
        if (!href || href === '#') return;

        // Skip javascript:, mailto:, tel:, data:, blob:, vbscript: and non-route fragment links
        if (/^(javascript|mailto|tel|data|blob|vbscript):/i.test(href)) return;
        if (href.startsWith('#') && !href.startsWith('#/')) return;

        // Skip non-internal routes
        if (/^(https?:)?\/\//i.test(href)) {
          try {
            const urlObj = new URL(anchor.href);
            if (urlObj.origin !== window.location.origin) return;
          } catch (_) {
            return;
          }
        }

        // Skip admin and API links
        if (href.startsWith('/admin') || href.startsWith('/api/') || href.startsWith('/media/') || href.startsWith('/cache/')) {
          return;
        }

        // It's an internal route! Intercept and pushState
        e.preventDefault();
        this.navigate(href);
      });
    },

    /**
     * Programmatic navigation
     */
    navigate(targetUrl, replace = false) {
      if (!targetUrl || typeof targetUrl !== 'string') return;

      let finalUrl = targetUrl.trim();
      if (!finalUrl || finalUrl === '#' || /^(javascript|mailto|tel|data|blob|vbscript):/i.test(finalUrl)) {
        return;
      }
      if (finalUrl.startsWith('#') && !finalUrl.startsWith('#/')) {
        return;
      }

      // In history mode, strip unnecessary hash prefixes if present
      if (this.config.mode === 'history' && finalUrl.startsWith('#/')) {
        finalUrl = finalUrl.slice(1);
      } else if (this.config.mode === 'hash' && !finalUrl.startsWith('#')) {
        finalUrl = '#' + (finalUrl.startsWith('/') ? finalUrl : '/' + finalUrl);
      }

      try {
        const resolved = new URL(finalUrl, window.location.href);
        if (resolved.origin !== window.location.origin) return;
      } catch (_) {
        return;
      }

      if (replace) {
        window.history.replaceState(null, '', finalUrl);
      } else {
        window.history.pushState(null, '', finalUrl);
      }

      this.handleRouteTransition();
    },

    /**
     * Upgrade address bar to canonical clean URL if user arrived via legacy link
     */
    upgradeToCanonical(canonicalUrl) {
      if (!canonicalUrl || typeof canonicalUrl !== 'string') return;
      const trimmed = canonicalUrl.trim();
      if (!trimmed || trimmed === '#' || /^(javascript|mailto|tel|data|blob|vbscript):/i.test(trimmed)) return;
      if (trimmed.startsWith('#') && !trimmed.startsWith('#/')) return;
      try {
        const resolved = new URL(trimmed, window.location.href);
        if (resolved.origin !== window.location.origin) return;
      } catch (_) {
        return;
      }
      if (this.config.mode === 'history' && window.location.hash) {
        window.history.replaceState(null, '', trimmed);
      } else if (this.config.mode === 'history' && window.location.pathname !== trimmed.split('?')[0]) {
        window.history.replaceState(null, '', trimmed);
      }
    },

    /**
     * Dispatches route execution to window.handleRoute
     */
    handleRouteTransition(isInitial = false) {
      if (typeof window.handleRoute === 'function') {
        window.handleRoute();
      }
    }
  };

  window.StudioRouter = StudioRouter;

  // Global helper shortcuts
  window.getSetUrl = (set) => StudioRouter.getSetUrl(set);
  window.getModelUrl = (model) => StudioRouter.getModelUrl(model);
  window.getCatalogUrl = (params) => StudioRouter.getCatalogUrl(params);
  window.getPerformersCatalogUrl = () => StudioRouter.getPerformersCatalogUrl();
  window.navigateTo = (url, replace) => StudioRouter.navigate(url, replace);

  // Initialize router as soon as DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => StudioRouter.init());
  } else {
    StudioRouter.init();
  }
})();

