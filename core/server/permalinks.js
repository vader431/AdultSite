/**
 * Shared Core — Universal Permalinks Engine Factory
 * Parameterized with each studio's configManager instance.
 */

const DEFAULT_BASES = {
  scenes: 'scenes',
  performers: 'performers',
  collections: 'collections',
  tags: 'tags',
  map: 'map',
  search: 'search',
  favorites: 'favorites'
};

const DEFAULT_PERMALINKS_CONFIG = {
  mode: 'history',
  preset: 'scene_number',
  structure: '/%scenes%/%set_number%-%slug%',
  performerStructure: '/%performers%/%slug%',
  trailingSlash: false,
  bases: { ...DEFAULT_BASES }
};

const PRESETS = {
  scene_number: {
    id: 'scene_number',
    name: 'Scene # & Name (Recommended)',
    structure: '/%scenes%/%set_number%-%slug%',
    performerStructure: '/%performers%/%slug%',
    description: 'e.g. /scenes/111-actor-1 and /performers/jane-doe'
  },
  clean_slug: {
    id: 'clean_slug',
    name: 'Clean Slug',
    structure: '/%scenes%/%slug%',
    performerStructure: '/%performers%/%slug%',
    description: 'e.g. /scenes/actor-1-lake and /performers/jane-doe'
  },
  hierarchical: {
    id: 'hierarchical',
    name: 'Type & Performer Hierarchy',
    structure: '/%type%/%performer%/%slug%',
    performerStructure: '/%performers%/%slug%',
    description: 'e.g. /video/jane-doe/lake-retreat and /performers/jane-doe'
  },
  numeric: {
    id: 'numeric',
    name: 'Numeric ID',
    structure: '/%scenes%/%id%',
    performerStructure: '/%performers%/%id%',
    description: 'e.g. /scenes/111 and /performers/45'
  },
  custom: {
    id: 'custom',
    name: 'Custom Structure',
    structure: '/%scenes%/%set_number%-%slug%',
    performerStructure: '/%performers%/%slug%',
    description: 'Freeform token pattern'
  }
};

const AVAILABLE_TOKENS = [
  { token: '%set_number%', desc: 'Release / Set Number (e.g. 111)' },
  { token: '%slug%', desc: 'Sanitized slug title (e.g. amber-sym-lake)' },
  { token: '%postname%', desc: 'Alias for %slug%' },
  { token: '%performer%', desc: 'Primary Performer slug (e.g. amber-sym)' },
  { token: '%model%', desc: 'Alias for %performer%' },
  { token: '%type%', desc: 'Media format (video / photo)' },
  { token: '%year%', desc: 'Release Year (e.g. 2026)' },
  { token: '%month%', desc: 'Release Month (e.g. 02)' },
  { token: '%day%', desc: 'Release Day (e.g. 14)' },
  { token: '%id%', desc: 'Database Primary ID (e.g. 42)' },
  { token: '%scenes%', desc: 'Custom release base word' },
  { token: '%performers%', desc: 'Custom performer base word' }
];

function sanitizeSegment(str) {
  if (!str) return '';
  return String(str)
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function createPermalinks(configManager) {
  function getPermalinkConfig() {
    const cfg = (configManager && typeof configManager.getConfig === 'function' ? configManager.getConfig().permalinks : null) || {};
    return {
      mode: cfg.mode || DEFAULT_PERMALINKS_CONFIG.mode,
      preset: cfg.preset || DEFAULT_PERMALINKS_CONFIG.preset,
      structure: cfg.structure || DEFAULT_PERMALINKS_CONFIG.structure,
      performerStructure: cfg.performerStructure || DEFAULT_PERMALINKS_CONFIG.performerStructure,
      trailingSlash: Boolean(cfg.trailingSlash),
      bases: {
        ...DEFAULT_BASES,
        ...(cfg.bases || {})
      }
    };
  }

  function formatSetUrl(set = {}, customConfig = null) {
    const config = customConfig || getPermalinkConfig();
    const bases = config.bases || DEFAULT_BASES;

    let pattern = config.structure || DEFAULT_PERMALINKS_CONFIG.structure;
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
      performerSlug = sanitizeSegment(typeof set.performers[0] === 'string' ? set.performers[0] : (set.performers[0].name || set.performers[0].slug));
    } else if (set.models && Array.isArray(set.models) && set.models.length > 0) {
      performerSlug = sanitizeSegment(typeof set.models[0] === 'string' ? set.models[0] : (set.models[0].name || set.models[0].slug));
    } else if (set.performer) {
      performerSlug = sanitizeSegment(set.performer);
    } else if (set.model) {
      performerSlug = sanitizeSegment(set.model);
    }

    const rawSlug = set.slug || sanitizeSegment(set.title) || 'release';
    const cleanSlug = sanitizeSegment(rawSlug);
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

    if (config.trailingSlash && !formatted.endsWith('/')) {
      formatted += '/';
    } else if (!config.trailingSlash && formatted.length > 1 && formatted.endsWith('/')) {
      formatted = formatted.slice(0, -1);
    }

    return config.mode === 'hash' ? ('#' + formatted) : formatted;
  }

  function formatModelUrl(model = {}, customConfig = null) {
    const config = customConfig || getPermalinkConfig();
    const bases = config.bases || DEFAULT_BASES;

    let pattern = config.performerStructure || DEFAULT_PERMALINKS_CONFIG.performerStructure;
    pattern = pattern.replace(/%performers%/g, bases.performers || 'performers');
    pattern = pattern.replace(/%scenes%/g, bases.scenes || 'scenes');

    const rawSlug = model.slug || sanitizeSegment(model.name) || 'performer';
    const cleanSlug = sanitizeSegment(rawSlug);
    const id = model.id ? String(model.id) : '1';

    let formatted = pattern
      .replace(/%slug%/g, cleanSlug)
      .replace(/%postname%/g, cleanSlug)
      .replace(/%performer%/g, cleanSlug)
      .replace(/%model%/g, cleanSlug)
      .replace(/%id%/g, id);

    formatted = formatted.replace(/\/+/g, '/');
    if (!formatted.startsWith('/')) formatted = '/' + formatted;

    if (config.trailingSlash && !formatted.endsWith('/')) {
      formatted += '/';
    } else if (!config.trailingSlash && formatted.length > 1 && formatted.endsWith('/')) {
      formatted = formatted.slice(0, -1);
    }

    return config.mode === 'hash' ? ('#' + formatted) : formatted;
  }

  function getSamplePreview(customConfig = null) {
    const config = customConfig || getPermalinkConfig();

    const sampleSet = {
      id: 111,
      set_number: 111,
      title: 'Amber Sym Lake Retreat',
      slug: 'amber-sym-lake-retreat',
      type: 'video',
      performers: ['Amber Sym'],
      release_date: '2026-02-14T10:00:00.000Z'
    };

    const samplePhotoSet = {
      id: 112,
      set_number: 112,
      title: 'Jane Doe Sunset Villa',
      slug: 'jane-doe-sunset-villa',
      type: 'photo',
      performers: ['Jane Doe'],
      release_date: '2026-02-10T12:00:00.000Z'
    };

    const sampleModel = {
      id: 42,
      name: 'Jane Doe',
      slug: 'jane-doe'
    };

    return {
      sampleVideoUrl: formatSetUrl(sampleSet, config),
      samplePhotoUrl: formatSetUrl(samplePhotoSet, config),
      samplePerformerUrl: formatModelUrl(sampleModel, config),
      sampleCatalogUrl: (config.mode === 'hash' ? '#' : '') + '/' + (config.bases?.scenes || 'scenes'),
      samplePhotosUrl: (config.mode === 'hash' ? '#' : '') + '/' + (config.bases?.scenes || 'scenes') + '?type=photo',
      sampleVideosUrl: (config.mode === 'hash' ? '#' : '') + '/' + (config.bases?.scenes || 'scenes') + '?type=video',
      samplePerformersUrl: (config.mode === 'hash' ? '#' : '') + '/' + (config.bases?.performers || 'performers'),
      config
    };
  }

  return {
    DEFAULT_BASES,
    DEFAULT_PERMALINKS_CONFIG,
    PRESETS,
    AVAILABLE_TOKENS,
    sanitizeSegment,
    getPermalinkConfig,
    formatSetUrl,
    formatModelUrl,
    getSamplePreview
  };
}

module.exports = {
  createPermalinks,
  DEFAULT_BASES,
  DEFAULT_PERMALINKS_CONFIG,
  PRESETS,
  AVAILABLE_TOKENS,
  sanitizeSegment
};
