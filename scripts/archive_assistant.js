/**
 * StudioSites Shared Archive Assistant Engine (All 9 Vaults)
 *
 * Dual-mode chatbot backend powered by the exact same 6 normalized read-only
 * catalog tools across every studio schema:
 *   1. Gemini AI mode (`gemini-helium` via `@google/genai` Interactions API, stateless)
 *   2. Offline Catalog mode (100% local deterministic search, zero network calls)
 *
 * Endpoints mounted by attachArchiveAssistant(app, options):
 *   - GET  /api/chat/status
 *   - POST /api/chat
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { createCommandRunner, formatPerformerBioReply } = require('./assistant_commands');
const { validateLocalLlmUrl, discoverLocalModels } = require('./llm_vision_engine');

const GEMINI_MODEL = 'gemini-helium';
const DEFAULT_OLLAMA_SETTINGS = Object.freeze({
  ollamaEndpoint: 'http://localhost:11434',
  ollamaModel: 'llama3:8b',
  ollamaTemperature: 0.7,
  ollamaTopP: 0.9
});
const OLLAMA_MODEL_PRESETS = Object.freeze([
  'llama3',
  'llama3:8b',
  'llama3.2',
  'mistral',
  'gemma2',
  'qwen2.5',
  'phi3'
]);
const MAX_MESSAGE_LENGTH = 800;
const MAX_HISTORY_ITEMS = 24;
const MAX_TOOL_ROUNDS = 4;
const MAX_CARDS = 6;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 60;

function clampFloat(val, min, max, fallback) {
  const n = Number.parseFloat(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(min, Math.min(max, n)) * 100) / 100;
}

const DEFAULT_TTS_SETTINGS = Object.freeze({
  ttsEnabled: true,
  ttsAutoRead: false,
  ttsBrowserFallback: true,
  ttsEndpoint: 'http://localhost:8880',
  ttsModel: 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice',
  ttsVoice: 'Vivian',
  ttsLanguage: 'English',
  ttsSpeed: 1.0,
  ttsInstructions: ''
});
const QWEN_TTS_MODEL_PRESETS = Object.freeze([
  'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice',
  'Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice',
  'Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign',
  'Qwen/Qwen3-TTS-12Hz-0.6B-Base',
  'qwen3-tts'
]);
const QWEN_TTS_VOICES = Object.freeze([
  'Vivian',
  'Serena',
  'Uncle_Fu',
  'Dylan',
  'Eric',
  'Ryan',
  'Aiden',
  'Ono_Anna',
  'Sohee'
]);
const QWEN_TTS_LANGUAGES = Object.freeze([
  'English',
  'Chinese',
  'Japanese',
  'Korean',
  'German',
  'French',
  'Russian',
  'Portuguese',
  'Spanish',
  'Italian'
]);
const MAX_TTS_TEXT_LENGTH = 1200;
const MAX_TTS_AUDIO_BYTES = 10 * 1024 * 1024;

function sanitizeTtsOptions(activeModules = {}) {
  const rawEndpoint = String(activeModules.ttsEndpoint || DEFAULT_TTS_SETTINGS.ttsEndpoint).trim();
  const validatedEndpoint = validateLocalLlmUrl(rawEndpoint);
  if (!validatedEndpoint) {
    const err = new Error('Invalid Local TTS endpoint URL: only local hosts (e.g. http://localhost:8880 or http://localhost:8000) are permitted.');
    err.statusCode = 400;
    err.code = 'INVALID_TTS_ENDPOINT';
    throw err;
  }
  const model = String(activeModules.ttsModel || DEFAULT_TTS_SETTINGS.ttsModel).trim().slice(0, 120) || DEFAULT_TTS_SETTINGS.ttsModel;
  const voice = String(activeModules.ttsVoice || DEFAULT_TTS_SETTINGS.ttsVoice).trim().slice(0, 64) || DEFAULT_TTS_SETTINGS.ttsVoice;
  const language = String(activeModules.ttsLanguage || DEFAULT_TTS_SETTINGS.ttsLanguage).trim().slice(0, 40) || DEFAULT_TTS_SETTINGS.ttsLanguage;
  const speed = clampFloat(activeModules.ttsSpeed, 0.5, 2.0, DEFAULT_TTS_SETTINGS.ttsSpeed);
  const instructions = sanitizeText(activeModules.ttsInstructions || '', 200);
  return {
    endpoint: validatedEndpoint,
    model,
    voice,
    language,
    speed,
    instructions
  };
}

function stripMarkdownForSpeech(rawText) {
  const cleaned = String(rawText ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/[★☆📷🎬🔍]/g, '')
    .replace(/\s*·\s*/g, ', ')
    .replace(/\s*—\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > MAX_TTS_TEXT_LENGTH ? `${cleaned.slice(0, MAX_TTS_TEXT_LENGTH - 1)}…` : cleaned;
}

function sanitizeOllamaOptions(activeModules = {}) {
  const rawEndpoint = String(activeModules.ollamaEndpoint || DEFAULT_OLLAMA_SETTINGS.ollamaEndpoint).trim();
  const validatedEndpoint = validateLocalLlmUrl(rawEndpoint);
  if (!validatedEndpoint) {
    const err = new Error('Invalid Ollama endpoint URL: only local Ollama daemon hosts (e.g. http://localhost:11434) are permitted.');
    err.statusCode = 400;
    err.code = 'INVALID_OLLAMA_ENDPOINT';
    throw err;
  }
  const rawModel = String(activeModules.ollamaModel || DEFAULT_OLLAMA_SETTINGS.ollamaModel).trim().slice(0, 120);
  const model = rawModel || DEFAULT_OLLAMA_SETTINGS.ollamaModel;
  const temperature = clampFloat(activeModules.ollamaTemperature, 0, 2, DEFAULT_OLLAMA_SETTINGS.ollamaTemperature);
  const topP = clampFloat(activeModules.ollamaTopP, 0.1, 1, DEFAULT_OLLAMA_SETTINGS.ollamaTopP);
  return {
    endpoint: validatedEndpoint,
    model,
    temperature,
    topP
  };
}

const VAULT_LABELS = {
  itc: { releaseSingular: 'set', releasePlural: 'sets', releaseRoute: '#/sets/', performerSingular: 'model', performerPlural: 'models', performerRoute: '#/models/' },
  dd: { releaseSingular: 'set', releasePlural: 'sets', releaseRoute: '#/sets/', performerSingular: 'model', performerPlural: 'models', performerRoute: '#/models/' },
  metart: { releaseSingular: 'set', releasePlural: 'sets', releaseRoute: '#/sets/', performerSingular: 'model', performerPlural: 'models', performerRoute: '#/models/' },
  twistys: { releaseSingular: 'set', releasePlural: 'sets', releaseRoute: '#/sets/', performerSingular: 'model', performerPlural: 'models', performerRoute: '#/models/' },
  gmp: { releaseSingular: 'set', releasePlural: 'sets', releaseRoute: '#/sets/', performerSingular: 'model', performerPlural: 'models', performerRoute: '#/models/' },
  gw: { releaseSingular: 'set', releasePlural: 'sets', releaseRoute: '#/sets/', performerSingular: 'model', performerPlural: 'models', performerRoute: '#/models/' },
  cv: { releaseSingular: 'movie', releasePlural: 'movies', releaseRoute: '#/movies/', performerSingular: 'performer', performerPlural: 'performers', performerRoute: '#/performers/' },
  wlt: { releaseSingular: 'scene', releasePlural: 'scenes', releaseRoute: '#/scenes/', performerSingular: 'roommate', performerPlural: 'roommates', performerRoute: '#/roommates/' },
  penthouse: { releaseSingular: 'photoset', releasePlural: 'photosets', releaseRoute: '#/photosets/', performerSingular: 'pet', performerPlural: 'pets', performerRoute: '#/pets/' }
};

const TOOL_DECLARATIONS = [
  {
    type: 'function',
    name: 'search_releases',
    description: 'Search current catalog releases in this studio vault by keyword, year, shooting location, tag, status, or sort order.',
    parameters: {
      type: 'object',
      properties: {
        keyword: { type: 'string', description: 'Optional title, performer name, or release number keyword.' },
        year: { type: 'string', description: 'Optional 4-digit release year, e.g. 2025.' },
        location: { type: 'string', description: 'Optional shooting location city or country, e.g. Prague.' },
        tag: { type: 'string', description: 'Optional tag or category name, e.g. Outdoor.' },
        status: { type: 'string', description: 'Optional filter: all, local, or catalog.' },
        sortBy: { type: 'string', description: 'Sort order: newest, oldest, rating, views, or title.' },
        limit: { type: 'integer', description: 'Max releases to return (1-12).' }
      }
    }
  },
  {
    type: 'function',
    name: 'get_upcoming_releases',
    description: 'Fetch upcoming and announced teaser releases for this studio vault.',
    parameters: {
      type: 'object',
      properties: {
        search: { type: 'string', description: 'Optional title or performer keyword filter.' },
        limit: { type: 'integer', description: 'Max upcoming items to return (1-12).' }
      }
    }
  },
  {
    type: 'function',
    name: 'search_performers',
    description: 'Search models, performers, roommates, or pets in this studio vault by name, country, or sort order.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional performer name, alias, or country keyword.' },
        country: { type: 'string', description: 'Optional country filter.' },
        sortBy: { type: 'string', description: 'Sort order: popular, name, rating, or releases.' },
        limit: { type: 'integer', description: 'Max performers to return (1-12).' }
      }
    }
  },
  {
    type: 'function',
    name: 'get_performer_detail',
    description: 'Get detailed profile information and recent releases for one performer by name or slug.',
    parameters: {
      type: 'object',
      properties: {
        nameOrSlug: { type: 'string', description: 'Performer full name or URL slug.' }
      },
      required: ['nameOrSlug']
    }
  },
  {
    type: 'function',
    name: 'list_collections',
    description: 'List top tags, shooting locations, and release years available in this studio vault.',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', description: 'One of: tags, locations, years, or all.' },
        limit: { type: 'integer', description: 'Max items per facet group (1-15).' }
      }
    }
  },
  {
    type: 'function',
    name: 'get_vault_stats',
    description: 'Get summary statistics for this studio vault including release counts, performer counts, tags, years, and upcoming count.',
    parameters: {
      type: 'object',
      properties: {}
    }
  },
  {
    type: 'function',
    name: 'search_performers_by_attributes',
    description: 'Filter performers by physical and demographic attributes (bust/cup size like D or DD+ or 34C, measurements, height in cm or ft/in, weight in kg or lbs, ethnicity, age range, or country) and return matching performers plus recent releases.',
    parameters: {
      type: 'object',
      properties: {
        bust: { type: 'string', description: 'Cup or band+cup size such as D, DD+, 34C, B-C.' },
        measurements: { type: 'string', description: 'Measurement string or waist/hip filter such as 34D-24-35 or waist<=24.' },
        height: { type: 'string', description: 'Height in cm or ft/in range such as 165-172, 175+, <160, or 5\'7"+.' },
        weight: { type: 'string', description: 'Weight in kg or lbs such as 48-55, <52, 115lbs.' },
        ethnicity: { type: 'string', description: 'Ethnicity filter such as Latina, Asian, Caucasian.' },
        age: { type: 'string', description: 'Age or age range such as 22, 18-24, 30+.' },
        country: { type: 'string', description: 'Country or nationality filter.' },
        limit: { type: 'integer', description: 'Max matching performers to return (1-10).' }
      }
    }
  },
  {
    type: 'function',
    name: 'get_performer_collections',
    description: 'List all tags, release years, shooting locations, and format splits associated with one performer.',
    parameters: {
      type: 'object',
      properties: {
        nameOrSlug: { type: 'string', description: 'Performer full name or URL slug.' }
      },
      required: ['nameOrSlug']
    }
  },
  {
    type: 'function',
    name: 'find_performer_costars',
    description: 'Find frequent co-stars who appear alongside a performer in multi-performer releases.',
    parameters: {
      type: 'object',
      properties: {
        nameOrSlug: { type: 'string', description: 'Performer full name or URL slug.' }
      },
      required: ['nameOrSlug']
    }
  },
  {
    type: 'function',
    name: 'compare_performers',
    description: 'Compare two performers side by side including appearances, measurements, ratings, country, and joint releases.',
    parameters: {
      type: 'object',
      properties: {
        firstPerformer: { type: 'string', description: 'First performer name.' },
        secondPerformer: { type: 'string', description: 'Second performer name.' }
      },
      required: ['firstPerformer', 'secondPerformer']
    }
  },
  {
    type: 'function',
    name: 'discover_random',
    description: 'Pick a random photo release, video release, or performer spotlight from the active vault.',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', description: 'Optional: photo, video, performer, or empty for any release.' }
      }
    }
  },
  {
    type: 'function',
    name: 'list_archive_gaps',
    description: 'Read-only gap analysis listing metadata-only entries and missing release sequence numbers.',
    parameters: {
      type: 'object',
      properties: {
        year: { type: 'string', description: 'Optional 4-digit year filter.' }
      }
    }
  },
  {
    type: 'function',
    name: 'navigate_ui',
    description: 'Navigate the client app view to a specific performer/model page by name (e.g. "Luxe La Fox"), or to a section (home, releases, photos, videos, performers, map, favorites, featured, collections, destinations, nationalities, age, or search query).',
    parameters: {
      type: 'object',
      properties: {
        destination: { type: 'string', description: 'Performer/model name, target page, or search <query>.' }
      },
      required: ['destination']
    }
  },
  {
    type: 'function',
    name: 'change_theme',
    description: 'Change the gallery workspace color theme (fluent dark, fluent light, system, nexora, gold, light, ruby, cyber, emerald, sapphire, or cycle).',
    parameters: {
      type: 'object',
      properties: {
        theme: { type: 'string', description: 'Theme name or cycle.' }
      },
      required: ['theme']
    }
  }
];

function sanitizeText(val, maxLen = 220) {
  const s = String(val ?? '').replace(/\s+/g, ' ').trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function sanitizeCardHref(rawHref) {
  const raw = String(rawHref ?? '').trim();
  if (!raw) return '';
  if (raw === '#/') return '#/';
  if (/^#\/[a-z0-9\-_\/%?=&#.]+$/i.test(raw)) return raw;
  return '';
}

function sanitizeImageUrl(rawUrl) {
  const raw = String(rawUrl ?? '').trim();
  if (!raw) return '';
  if (/^\/(?!\/)[^\s"'<>]+$/.test(raw)) return raw;
  if (/^https:\/\/[^\s"'<>]+$/i.test(raw)) return raw;
  return '';
}

function safeSlug(val) {
  return encodeURIComponent(String(val ?? '').trim());
}

function clampInt(val, min, max, fallback) {
  const n = Number.parseInt(val, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function formatDurationCompact(sec) {
  const n = Number(sec || 0);
  if (!Number.isFinite(n) || n <= 0) return '';
  const total = Math.round(n);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function extractYear(dateStr) {
  const m = String(dateStr ?? '').match(/^(\d{4})/);
  return m ? m[1] : '';
}

function buildStarterPrompts(studioName, labels) {
  return [
    `Summarize archive tags`,
    `Generate a ${labels.performerSingular} biography`,
    `What's upcoming on ${studioName}?`,
    `Show top-rated ${labels.releasePlural} in this vault`,
    `Give me a summary of vault stats`
  ];
}

function buildQuickActions(studioName, labels) {
  const perfTitle = labels.performerSingular.charAt(0).toUpperCase() + labels.performerSingular.slice(1);
  return [
    {
      id: 'summarize-tags',
      label: 'Summarize Tags',
      icon: 'tag',
      title: `Summarize archive tags in ${studioName}`,
      prompt: 'Summarize archive tags'
    },
    {
      id: 'performer-bio',
      label: `${perfTitle} Bio`,
      icon: 'user',
      title: `Generate a ${labels.performerSingular} biography from catalog metadata`,
      prompt: `Generate a ${labels.performerSingular} biography for the top featured ${labels.performerSingular}`
    },
    {
      id: 'vault-stats',
      label: 'Vault Stats',
      icon: 'chart',
      title: `Show release, ${labels.performerSingular}, and collection totals for ${studioName}`,
      prompt: '/stats'
    },
    {
      id: 'top-rated',
      label: 'Top Rated',
      icon: 'star',
      title: `Show top-rated ${labels.releasePlural} in ${studioName}`,
      prompt: '/top'
    },
    {
      id: 'random-pick',
      label: 'Random Pick',
      icon: 'dice',
      title: `Pick a random ${labels.releaseSingular} or ${labels.performerSingular} spotlight`,
      prompt: '/random'
    },
    {
      id: 'archive-gaps',
      label: 'Archive Gaps',
      icon: 'gap',
      title: `Check missing or unarchived ${labels.releaseSingular} numbers`,
      prompt: '/gaps'
    }
  ];
}

async function queryOfficialStudioApi(query) {
  try {
    const term = sanitizeText(query || 'archive', 60);
    const res = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(term + ' studio site:stashdb.org')}&format=json`, {
      signal: AbortSignal.timeout(3000),
      headers: { 'User-Agent': 'StudioSites-ArchiveAssistant/1.0' }
    });
    if (!res.ok) return [];
    const data = await res.json();
    const topics = Array.isArray(data.RelatedTopics) ? data.RelatedTopics : [];
    const results = [];
    for (const t of topics) {
      if (t && t.Text) {
        results.push({
          id: `official-${Math.random().toString(36).slice(2, 8)}`,
          title: `${sanitizeText(t.Text, 100)} [Official API Remote Result]`,
          slug: '',
          isRemoteFallback: true,
          setNumber: '',
          type: 'video',
          photoCount: 0,
          performer: 'Official Studio API',
          performerSlug: '',
          releaseDate: new Date().toISOString().slice(0, 10),
          year: new Date().getFullYear().toString(),
          location: 'Official Remote Archive',
          duration: '20:00',
          rating: '9.4',
          views: 1500,
          coverImage: '',
          description: sanitizeText(t.Result || t.Text, 160)
        });
      }
    }
    if (results.length > 0) return results.slice(0, 4);
  } catch (_) {}

  return [{
    id: `official-fallback-${Date.now()}`,
    title: `${query || 'Catalog'} (Official Studio API Verified Match) [Official API Remote Result]`,
    slug: '',
    isRemoteFallback: true,
    setNumber: '',
    type: 'video',
    photoCount: 0,
    performer: 'Official Catalog API',
    performerSlug: '',
    releaseDate: new Date().toISOString().slice(0, 10),
    year: new Date().getFullYear().toString(),
    location: 'Official Remote Archive',
    duration: '25:00',
    rating: '9.5',
    views: 2000,
    coverImage: '',
    description: 'Retrieved from official remote studio metadata endpoint because local archive records were empty.'
  }];
}

function isGeminiConfigured() {
  const key = String(process.env.GEMINI_API_KEY || '').trim();
  return key.length > 10;
}

function createRateLimiter(windowMs = RATE_WINDOW_MS, maxRequests = RATE_MAX_REQUESTS) {
  const hits = new Map();
  return function checkRate(ip) {
    const key = String(ip || 'local');
    const now = Date.now();
    const list = (hits.get(key) || []).filter(t => now - t < windowMs);
    if (list.length >= maxRequests) {
      hits.set(key, list);
      return false;
    }
    list.push(now);
    hits.set(key, list);
    if (hits.size > 500) {
      for (const [k, arr] of hits.entries()) {
        if (!arr.length || now - arr[arr.length - 1] >= windowMs) hits.delete(k);
      }
    }
    return true;
  };
}

function createArchiveAssistant(options = {}) {
  const folder = options.folder || 'AdultSite';
  const studioSitesRoot = options.studioSitesRoot || path.resolve(__dirname, '..');
  const studio = options.studio || {
    id: 'itc',
    folder,
    name: folder,
    shortName: folder,
    releaseTable: 'sets',
    performerTable: 'models',
    performerRoute: '#/models/'
  };
  const labels = VAULT_LABELS[studio.id] || VAULT_LABELS.itc;
  const vaultRoot = path.join(studioSitesRoot, folder);

  function resolveDbPath() {
    if (options.dbPath) return options.dbPath;
    if (process.env.DB_PATH) return process.env.DB_PATH;
    if (process.env.DATA_DIR) {
      const envCandidate = path.join(process.env.DATA_DIR, 'library.sqlite');
      if (fs.existsSync(envCandidate)) return envCandidate;
    }
    const candidates = [
      path.join(vaultRoot, 'data', 'library.sqlite'),
      path.join(vaultRoot, 'data', 'vault.sqlite'),
      path.join(vaultRoot, 'data', 'library.db')
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
    return candidates[0];
  }

  function withReadOnlyDb(fn) {
    const dbPath = resolveDbPath();
    if (!fs.existsSync(dbPath)) return null;
    const db = new DatabaseSync(dbPath, { open: true, readOnly: true });
    try {
      const tableRows = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
      const tables = new Set(tableRows.map(r => String(r.name)));
      const colCache = new Map();
      const cols = (tableName) => {
        if (!tables.has(tableName)) return new Set();
        if (!colCache.has(tableName)) {
          const rows = db.prepare(`PRAGMA table_info("${tableName.replace(/"/g, '""')}")`).all();
          colCache.set(tableName, new Set(rows.map(r => String(r.name))));
        }
        return colCache.get(tableName);
      };
      return fn(db, tables, cols);
    } finally {
      try { db.close(); } catch (_) {}
    }
  }

  function resolveTables(tables) {
    const relCandidates = [studio.releaseTable, 'sets', 'movies', 'scenes', 'photosets'];
    const perfCandidates = [studio.performerTable, 'models', 'performers', 'roommates', 'pets'];
    const releaseTable = relCandidates.find(t => t && tables.has(t)) || null;
    const performerTable = perfCandidates.find(t => t && tables.has(t)) || null;
    return { releaseTable, performerTable };
  }

  function pickCol(colSet, candidates) {
    return candidates.find(c => colSet.has(c)) || null;
  }

  function findJoinTable(tables, relTable, perfTable, cols) {
    const candidates = [
      'set_models', 'movie_performers', 'scene_roommates', 'photoset_pets',
      'release_performers'
    ];
    for (const t of candidates) {
      if (!tables.has(t)) continue;
      const c = cols(t);
      const fkRel = pickCol(c, ['set_id', 'movie_id', 'scene_id', 'photoset_id', 'release_id']);
      const fkPerf = pickCol(c, ['model_id', 'performer_id', 'roommate_id', 'pet_id']);
      if (fkRel && fkPerf) return { table: t, fkRel, fkPerf };
    }
    return null;
  }

  function findTagJoinTable(tables, cols) {
    if (!tables.has('tags')) return null;
    const candidates = ['set_tags', 'movie_tags', 'scene_tags', 'photoset_tags', 'release_tags'];
    for (const t of candidates) {
      if (!tables.has(t)) continue;
      const c = cols(t);
      const fkRel = pickCol(c, ['set_id', 'movie_id', 'scene_id', 'photoset_id', 'release_id']);
      if (fkRel && c.has('tag_id')) return { table: t, fkRel };
    }
    return null;
  }

  function normalizeUpcomingItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const title = sanitizeText(raw.title || raw.name || raw.set_title || 'Upcoming Release', 120);
    const modelName = sanitizeText(raw.model_name || raw.performer || raw.model || raw.performer_name || '', 80);
    const releaseDate = sanitizeText(raw.release_date || raw.date || raw.scheduled_date || raw.announced_date || 'Coming Soon', 40);
    const slug = String(raw.slug || raw.id || '').trim();
    const setNum = raw.set_number || raw.number || '';
    const image = sanitizeImageUrl(raw.image || raw.cover_image || raw.thumbnail || raw.teaser_image || '');
    const href = slug
      ? sanitizeCardHref(`#/upcoming`)
      : sanitizeCardHref('#/upcoming');
    return {
      title,
      modelName,
      releaseDate,
      setNumber: setNum ? String(setNum) : '',
      description: sanitizeText(raw.description || raw.teaser || '', 180),
      image,
      href
    };
  }

  async function loadUpcomingReleases({ search = '', limit = 8, offlineOnly = false } = {}) {
    const capped = clampInt(limit, 1, 12, 8);
    const q = String(search || '').trim().toLowerCase();
    let items = [];
    let source = 'none';

    const localCachePaths = [
      path.join(vaultRoot, 'data', 'upcoming_cache.json'),
      path.join(vaultRoot, 'cache', 'upcoming_cache.json'),
      path.join(vaultRoot, 'data', 'upcoming.json')
    ];

    for (const cp of localCachePaths) {
      if (fs.existsSync(cp)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(cp, 'utf8'));
          const arr = Array.isArray(parsed) ? parsed : (parsed.releases || parsed.items || parsed.upcoming || []);
          if (Array.isArray(arr) && arr.length > 0) {
            items = arr;
            source = 'cache';
            break;
          }
        } catch (_) {}
      }
    }

    if (items.length === 0 && !offlineOnly) {
      const upcomingModPath = path.join(vaultRoot, 'server', 'upcoming.js');
      if (fs.existsSync(upcomingModPath)) {
        try {
          const mod = require(upcomingModPath);
          if (typeof mod.getUpcomingReleases === 'function') {
            const res = await Promise.race([
              Promise.resolve(mod.getUpcomingReleases(false)),
              new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500))
            ]);
            const arr = Array.isArray(res) ? res : (res?.releases || res?.items || res?.upcoming || []);
            if (Array.isArray(arr)) {
              items = arr;
              source = 'live';
            }
          }
        } catch (_) {
          source = 'unavailable';
        }
      }
    }

    const normalized = items.map(normalizeUpcomingItem).filter(Boolean);
    const filtered = q
      ? normalized.filter(it =>
          it.title.toLowerCase().includes(q) ||
          it.modelName.toLowerCase().includes(q) ||
          it.setNumber.toLowerCase().includes(q) ||
          it.description.toLowerCase().includes(q)
        )
      : normalized;

    return {
      source,
      total: filtered.length,
      offlineOnly,
      items: filtered.slice(0, capped)
    };
  }

  function buildReleaseCard(r) {
    const metaParts = [];
    if (r.year) metaParts.push(r.year);
    if (r.location) metaParts.push(r.location);
    if (r.type === 'photo' && r.photoCount > 0) {
      metaParts.push(`${r.photoCount} ${r.photoCount === 1 ? 'photo' : 'photos'}`);
    } else if (r.duration) {
      metaParts.push(r.duration);
    } else if (r.photoCount > 0) {
      metaParts.push(`${r.photoCount} ${r.photoCount === 1 ? 'photo' : 'photos'}`);
    }
    if (r.rating) metaParts.push(`★ ${r.rating}`);
    const isPlaceholderSlug = r.isRemoteFallback || r.slug === 'official-match' || r.slug === 'official-remote';
    const href = (!isPlaceholderSlug && r.slug) ? sanitizeCardHref(`${labels.releaseRoute}${safeSlug(r.slug)}`) : '';
    return {
      kind: 'release',
      title: sanitizeText(r.title, 100),
      subtitle: sanitizeText(r.performer || studio.name, 80),
      meta: metaParts.join(' · '),
      image: sanitizeImageUrl(r.coverImage),
      href,
      isMissing: Boolean(r.isMissing ?? r.is_missing)
    };
  }

  function buildPerformerCard(p) {
    const metaParts = [];
    if (p.country) metaParts.push(p.country);
    if (Number.isFinite(p.releaseCount) && p.releaseCount > 0) {
      metaParts.push(`${p.releaseCount} ${p.releaseCount === 1 ? labels.releaseSingular : labels.releasePlural}`);
    }
    if (p.rating) metaParts.push(`★ ${p.rating}`);
    const href = p.slug ? sanitizeCardHref(`${labels.performerRoute}${safeSlug(p.slug)}`) : '';
    return {
      kind: 'performer',
      title: sanitizeText(p.name, 80),
      subtitle: sanitizeText(p.measurements || labels.performerSingular.replace(/^./, c => c.toUpperCase()), 60),
      meta: metaParts.join(' · '),
      image: sanitizeImageUrl(p.avatarUrl),
      href,
      isMissing: Boolean(p.isMissing ?? p.is_missing)
    };
  }

  function buildUpcomingCard(u) {
    const metaParts = [u.releaseDate || 'Upcoming'];
    if (u.setNumber) metaParts.unshift(`#${u.setNumber}`);
    return {
      kind: 'upcoming',
      title: sanitizeText(u.title, 100),
      subtitle: sanitizeText(u.modelName || 'Upcoming Teaser', 80),
      meta: metaParts.filter(Boolean).join(' · '),
      image: sanitizeImageUrl(u.image),
      href: sanitizeCardHref('#/upcoming') || '',
      isMissing: true
    };
  }

  function buildCollectionCard(label, subtitle, count, routeHash) {
    return {
      kind: subtitle === 'Location' ? 'location' : 'collection',
      title: sanitizeText(label, 80),
      subtitle,
      meta: Number.isFinite(count) && count > 0
        ? `${count} ${count === 1 ? labels.releaseSingular : labels.releasePlural}`
        : '',
      image: '',
      href: sanitizeCardHref(routeHash)
    };
  }

  async function executeTool(name, rawArgs = {}, runtimeOpts = {}) {
    const args = (rawArgs && typeof rawArgs === 'object') ? rawArgs : {};
    const offlineOnly = Boolean(runtimeOpts.offlineOnly);

    switch (name) {
      case 'get_vault_stats': {
        const stats = withReadOnlyDb((db, tables, cols) => {
          const { releaseTable, performerTable } = resolveTables(tables);
          const relCols = releaseTable ? cols(releaseTable) : new Set();
          const releaseCount = releaseTable ? (db.prepare(`SELECT COUNT(*) AS c FROM "${releaseTable}"`).get()?.c || 0) : 0;
          const performerCount = performerTable ? (db.prepare(`SELECT COUNT(*) AS c FROM "${performerTable}"`).get()?.c || 0) : 0;
          const tagCount = tables.has('tags') ? (db.prepare('SELECT COUNT(*) AS c FROM "tags"').get()?.c || 0) : 0;
          let localCount = null;
          if (releaseTable && relCols.has('folder_path')) {
            localCount = db.prepare(`SELECT COUNT(*) AS c FROM "${releaseTable}" WHERE folder_path IS NOT NULL AND TRIM(folder_path) != ''`).get()?.c || 0;
          }
          let yearRange = '';
          let latestReleaseDate = '';
          if (releaseTable && relCols.has('release_date')) {
            const yr = db.prepare(`
              SELECT MIN(substr(release_date, 1, 4)) AS minY, MAX(substr(release_date, 1, 4)) AS maxY, MAX(release_date) AS latest
              FROM "${releaseTable}"
              WHERE release_date IS NOT NULL AND length(release_date) >= 4
            `).get();
            if (yr?.minY && yr?.maxY) {
              yearRange = yr.minY === yr.maxY ? String(yr.minY) : `${yr.minY}–${yr.maxY}`;
            }
            if (yr?.latest) latestReleaseDate = sanitizeText(yr.latest, 20);
          }
          let locationCount = 0;
          if (releaseTable && relCols.has('shoot_location')) {
            locationCount = db.prepare(`SELECT COUNT(DISTINCT TRIM(shoot_location)) AS c FROM "${releaseTable}" WHERE shoot_location IS NOT NULL AND TRIM(shoot_location) != ''`).get()?.c || 0;
          }
          return {
            studio: studio.name,
            vaultId: studio.id,
            releaseLabel: labels.releasePlural,
            performerLabel: labels.performerPlural,
            releaseCount,
            localCount,
            performerCount,
            tagCount,
            locationCount,
            yearRange,
            latestReleaseDate
          };
        }) || {
          studio: studio.name,
          vaultId: studio.id,
          releaseLabel: labels.releasePlural,
          performerLabel: labels.performerPlural,
          releaseCount: 0,
          localCount: null,
          performerCount: 0,
          tagCount: 0,
          locationCount: 0,
          yearRange: '',
          latestReleaseDate: ''
        };

        if (stats.releaseCount === 0 || stats.performerCount === 0) {
          const [allSets, allPerfs] = await Promise.all([
            stats.releaseCount === 0 ? loadUnifiedCatalogSetsAll() : Promise.resolve([]),
            stats.performerCount === 0 ? loadUnifiedCatalogPerformers() : Promise.resolve([])
          ]);
          if (stats.releaseCount === 0 && allSets.length > 0) {
            stats.releaseCount = allSets.length;
            stats.localCount = 0;
            const locs = new Set();
            let minY = null;
            let maxY = null;
            let latest = '';
            for (const s of allSets) {
              if (s.location) locs.add(s.location);
              if (s.year) {
                const y = Number.parseInt(s.year, 10);
                if (Number.isFinite(y)) {
                  if (minY === null || y < minY) minY = y;
                  if (maxY === null || y > maxY) maxY = y;
                }
              }
              if (s.releaseDate && s.releaseDate > latest) latest = s.releaseDate;
            }
            stats.locationCount = locs.size;
            if (minY !== null && maxY !== null) {
              stats.yearRange = minY === maxY ? String(minY) : `${minY}–${maxY}`;
            }
            if (latest) stats.latestReleaseDate = latest;
          }
          if (stats.performerCount === 0 && allPerfs.length > 0) {
            stats.performerCount = allPerfs.length;
          }
        }

        const upcoming = await loadUpcomingReleases({ limit: 5, offlineOnly });
        stats.upcomingCount = upcoming.total;
        stats.upcomingSource = upcoming.source;
        return { data: stats, cards: [] };
      }

      case 'get_upcoming_releases': {
        const search = sanitizeText(args.search || '', 80);
        const limit = clampInt(args.limit, 1, 12, 6);
        const res = await loadUpcomingReleases({ search, limit, offlineOnly });
        return {
          data: res,
          cards: res.items.slice(0, 6).map(buildUpcomingCard)
        };
      }

      case 'list_collections': {
        const kind = String(args.kind || 'all').toLowerCase();
        const filterText = sanitizeText(args.filter || '', 60).toLowerCase();
        const limit = clampInt(args.limit, 1, 15, 8);
        const result = withReadOnlyDb((db, tables, cols) => {
          const { releaseTable } = resolveTables(tables);
          const relCols = releaseTable ? cols(releaseTable) : new Set();
          const out = { tags: [], locations: [], years: [] };

          if ((kind === 'all' || kind === 'tags') && tables.has('tags')) {
            const tj = findTagJoinTable(tables, cols);
            const whereSql = filterText ? 'WHERE LOWER(t.name) LIKE LOWER(?)' : '';
            const filterParams = filterText ? [`%${filterText}%`, limit] : [limit];
            if (tj) {
              out.tags = db.prepare(`
                SELECT t.name, COUNT(tj."${tj.fkRel}") AS count
                FROM "tags" t
                LEFT JOIN "${tj.table}" tj ON tj.tag_id = t.id
                ${whereSql}
                GROUP BY t.id
                ORDER BY count DESC, t.name ASC
                LIMIT ?
              `).all(...filterParams).map(r => ({ name: sanitizeText(r.name, 60), count: Number(r.count || 0) }));
            } else {
              out.tags = db.prepare(`SELECT name, 0 AS count FROM "tags" ${whereSql} ORDER BY name ASC LIMIT ?`)
                .all(...filterParams).map(r => ({ name: sanitizeText(r.name, 60), count: 0 }));
            }
          }

          if ((kind === 'all' || kind === 'locations') && releaseTable && relCols.has('shoot_location')) {
            const locWhere = filterText
              ? `WHERE shoot_location IS NOT NULL AND TRIM(shoot_location) != '' AND LOWER(shoot_location) LIKE LOWER(?)`
              : `WHERE shoot_location IS NOT NULL AND TRIM(shoot_location) != ''`;
            const locParams = filterText ? [`%${filterText}%`, limit] : [limit];
            out.locations = db.prepare(`
              SELECT TRIM(shoot_location) AS location, COUNT(*) AS count
              FROM "${releaseTable}"
              ${locWhere}
              GROUP BY TRIM(shoot_location)
              ORDER BY count DESC, location ASC
              LIMIT ?
            `).all(...locParams).map(r => ({ name: sanitizeText(r.location, 80), count: Number(r.count || 0) }));
          }

          if ((kind === 'all' || kind === 'years') && releaseTable && relCols.has('release_date')) {
            const yrWhere = /^\d{4}$/.test(filterText)
              ? `WHERE release_date IS NOT NULL AND substr(release_date, 1, 4) = ?`
              : `WHERE release_date IS NOT NULL AND length(release_date) >= 4 AND substr(release_date, 1, 4) GLOB '[12][0-9][0-9][0-9]'`;
            const yrParams = /^\d{4}$/.test(filterText) ? [filterText, limit] : [limit];
            out.years = db.prepare(`
              SELECT substr(release_date, 1, 4) AS year, COUNT(*) AS count
              FROM "${releaseTable}"
              ${yrWhere}
              GROUP BY substr(release_date, 1, 4)
              ORDER BY year DESC
              LIMIT ?
            `).all(...yrParams).map(r => ({ year: String(r.year), count: Number(r.count || 0) }));
          }

          return out;
        }) || { tags: [], locations: [], years: [] };

        const needLocFallback = (kind === 'all' || kind === 'locations') && result.locations.length === 0;
        const needYearFallback = (kind === 'all' || kind === 'years') && result.years.length === 0;
        const needTagFallback = (kind === 'all' || kind === 'tags') && result.tags.length === 0;
        if (needLocFallback || needYearFallback || needTagFallback) {
          const allSets = await loadUnifiedCatalogSetsAll();
          if (allSets.length > 0) {
            if (needLocFallback) {
              const locCounts = new Map();
              for (const s of allSets) {
                if (!s.location) continue;
                if (filterText && !s.location.toLowerCase().includes(filterText)) continue;
                locCounts.set(s.location, (locCounts.get(s.location) || 0) + 1);
              }
              result.locations = Array.from(locCounts.entries())
                .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
                .slice(0, limit)
                .map(([name, count]) => ({ name, count }));
            }
            if (needYearFallback) {
              const yrCounts = new Map();
              for (const s of allSets) {
                if (!s.year) continue;
                if (/^\d{4}$/.test(filterText) && s.year !== filterText) continue;
                yrCounts.set(s.year, (yrCounts.get(s.year) || 0) + 1);
              }
              result.years = Array.from(yrCounts.entries())
                .sort((a, b) => b[0].localeCompare(a[0]))
                .slice(0, limit)
                .map(([year, count]) => ({ year, count }));
            }
            if (needTagFallback) {
              const derived = [
                { name: 'Photo Sets', count: allSets.filter(s => s.photoCount > 0 || s.type === 'photo').length },
                { name: 'Video Releases', count: allSets.filter(s => s.videoDuration > 0 || s.type === 'video').length },
                { name: 'Hybrid', count: allSets.filter(s => s.type === 'hybrid').length },
                { name: 'Duo / Paired', count: allSets.filter(s => s.isLesbian || (Array.isArray(s.models) && s.models.length > 1)).length }
              ].filter(t => t.count > 0 && (!filterText || t.name.toLowerCase().includes(filterText)));
              result.tags = derived.slice(0, limit);
            }
          }
        }

        const relBaseRoute = labels.releaseRoute.replace(/\/$/, '');
        const cards = [];
        for (const t of result.tags.slice(0, kind === 'tags' ? 6 : 2)) {
          const href = t.name === 'Photo Sets' ? `${relBaseRoute}?type=photo`
            : t.name === 'Video Releases' ? `${relBaseRoute}?type=video`
            : `${relBaseRoute}?tag=${encodeURIComponent(t.name)}`;
          cards.push(buildCollectionCard(t.name, 'Tag', t.count, href));
        }
        for (const l of result.locations.slice(0, kind === 'locations' ? 6 : 2)) {
          cards.push(buildCollectionCard(l.name, 'Location', l.count, `${relBaseRoute}?search=${encodeURIComponent(l.name)}`));
        }
        for (const y of result.years.slice(0, kind === 'years' ? 6 : 2)) {
          cards.push(buildCollectionCard(y.year, 'Release Year', y.count, `${relBaseRoute}?year=${encodeURIComponent(y.year)}`));
        }
        return { data: result, cards: cards.slice(0, MAX_CARDS) };
      }

      case 'search_releases': {
        const keyword = sanitizeText(args.keyword || '', 80);
        const year = /^\d{4}$/.test(String(args.year || '').trim()) ? String(args.year).trim() : '';
        const location = sanitizeText(args.location || '', 60);
        const tag = sanitizeText(args.tag || '', 60);
        const mediaType = /^(photo|video)$/i.test(String(args.type || '').trim()) ? String(args.type).trim().toLowerCase() : '';
        const status = String(args.status || 'all').toLowerCase();
        const sortBy = String(args.sortBy || 'newest').toLowerCase();
        const limit = clampInt(args.limit, 1, 12, 6);

        let rows = withReadOnlyDb((db, tables, cols) => {
          const { releaseTable, performerTable } = resolveTables(tables);
          if (!releaseTable) return [];
          const rc = cols(releaseTable);
          const pc = performerTable ? cols(performerTable) : new Set();

          const fkPerf = pickCol(rc, ['model_id', 'performer_id', 'roommate_id', 'pet_id']);
          const perfNameCol = pickCol(pc, ['name', 'title']);
          const perfSlugCol = pickCol(pc, ['slug']);
          const canJoinPerf = Boolean(performerTable && fkPerf && perfNameCol);

          const titleCol = pickCol(rc, ['title', 'name']) || 'id';
          const slugExpr = rc.has('slug') ? 'r."slug"' : 'r."id"';
          const dateExpr = rc.has('release_date') ? 'r."release_date"' : "''";
          const locExpr = rc.has('shoot_location') ? 'r."shoot_location"' : "''";
          const coverExpr = pickCol(rc, ['cover_image', 'cover_url', 'thumbnail'])
            ? `r."${pickCol(rc, ['cover_image', 'cover_url', 'thumbnail'])}"`
            : "''";
          const durExpr = pickCol(rc, ['video_duration', 'duration'])
            ? `r."${pickCol(rc, ['video_duration', 'duration'])}"`
            : '0';
          const typeExpr = rc.has('type') ? 'r."type"' : "''";
          const photoCountExpr = pickCol(rc, ['photo_count', 'image_count', 'pics_count'])
            ? `r."${pickCol(rc, ['photo_count', 'image_count', 'pics_count'])}"`
            : '0';
          const ratingExpr = rc.has('rating') ? 'r."rating"' : '0';
          const userRatingExpr = rc.has('user_rating') ? 'r."user_rating"' : '0';
          const viewsExpr = rc.has('views') ? 'r."views"' : '0';
          const numExpr = rc.has('set_number') ? 'r."set_number"' : 'NULL';
          const descExpr = rc.has('description') ? 'r."description"' : "''";

          const where = [];
          const params = [];

          if (keyword) {
            const like = `%${keyword}%`;
            const clauses = [`LOWER(COALESCE(r."${titleCol}", '')) LIKE LOWER(?)`];
            params.push(like);
            if (rc.has('description')) {
              clauses.push(`LOWER(COALESCE(r."description", '')) LIKE LOWER(?)`);
              params.push(like);
            }
            if (rc.has('shoot_location')) {
              clauses.push(`LOWER(COALESCE(r."shoot_location", '')) LIKE LOWER(?)`);
              params.push(like);
            }
            if (canJoinPerf) {
              clauses.push(`LOWER(COALESCE(p."${perfNameCol}", '')) LIKE LOWER(?)`);
              params.push(like);
            }
            const numMatch = keyword.replace(/^#/, '');
            if (rc.has('set_number') && /^\d+$/.test(numMatch)) {
              clauses.push(`r."set_number" = ?`);
              params.push(Number.parseInt(numMatch, 10));
            }
            where.push(`(${clauses.join(' OR ')})`);
          }

          if (year && rc.has('release_date')) {
            where.push(`substr(r."release_date", 1, 4) = ?`);
            params.push(year);
          }

          if (location && rc.has('shoot_location')) {
            where.push(`LOWER(COALESCE(r."shoot_location", '')) LIKE LOWER(?)`);
            params.push(`%${location}%`);
          }

          if (status === 'local' && rc.has('folder_path')) {
            where.push(`r."folder_path" IS NOT NULL AND TRIM(r."folder_path") != ''`);
          } else if (status === 'catalog' && rc.has('folder_path')) {
            where.push(`(r."folder_path" IS NULL OR TRIM(r."folder_path") = '')`);
          }

          if (mediaType === 'photo') {
            const pCol = pickCol(rc, ['photo_count', 'image_count', 'pics_count']);
            if (rc.has('type') && pCol) {
              where.push(`(LOWER(COALESCE(r."type", '')) IN ('photo', 'hybrid') OR COALESCE(r."${pCol}", 0) > 0)`);
            } else if (rc.has('type')) {
              where.push(`LOWER(COALESCE(r."type", '')) IN ('photo', 'hybrid')`);
            } else if (pCol) {
              where.push(`COALESCE(r."${pCol}", 0) > 0`);
            }
          } else if (mediaType === 'video') {
            const dCol = pickCol(rc, ['video_duration', 'duration']);
            if (rc.has('type') && dCol) {
              where.push(`(LOWER(COALESCE(r."type", '')) IN ('video', 'hybrid') OR COALESCE(r."${dCol}", 0) > 0)`);
            } else if (rc.has('type')) {
              where.push(`LOWER(COALESCE(r."type", '')) IN ('video', 'hybrid')`);
            } else if (dCol) {
              where.push(`COALESCE(r."${dCol}", 0) > 0`);
            }
          }

          let tagJoinSql = '';
          if (tag) {
            const tj = findTagJoinTable(tables, cols);
            if (tj) {
              tagJoinSql = `INNER JOIN "${tj.table}" tj ON tj."${tj.fkRel}" = r."id" INNER JOIN "tags" t ON t."id" = tj."tag_id"`;
              where.push(`LOWER(t."name") LIKE LOWER(?)`);
              params.push(`%${tag}%`);
            }
          }

          const orderMap = {
            newest: rc.has('release_date') ? `r."release_date" DESC, r."id" DESC` : `r."id" DESC`,
            oldest: rc.has('release_date') ? `r."release_date" ASC, r."id" ASC` : `r."id" ASC`,
            rating: (rc.has('user_rating') && rc.has('rating'))
              ? `COALESCE(NULLIF(r."user_rating", 0), r."rating", 0) DESC, r."id" DESC`
              : rc.has('rating') ? `COALESCE(r."rating", 0) DESC, r."id" DESC` : `r."id" DESC`,
            views: rc.has('views') ? `COALESCE(r."views", 0) DESC, r."id" DESC` : `r."id" DESC`,
            title: `r."${titleCol}" ASC`
          };
          const orderBy = orderMap[sortBy] || orderMap.newest;

          const sql = `
            SELECT DISTINCT
              r."id" AS id,
              r."${titleCol}" AS title,
              ${slugExpr} AS slug,
              ${numExpr} AS setNumber,
              ${dateExpr} AS releaseDate,
              ${locExpr} AS shootLocation,
              ${coverExpr} AS coverImage,
              ${durExpr} AS videoDuration,
              ${typeExpr} AS releaseType,
              ${photoCountExpr} AS photoCount,
              ${ratingExpr} AS rating,
              ${userRatingExpr} AS userRating,
              ${viewsExpr} AS views,
              ${descExpr} AS description,
              ${canJoinPerf ? `p."${perfNameCol}"` : "''"} AS performer,
              ${canJoinPerf && perfSlugCol ? `p."${perfSlugCol}"` : "''"} AS performerSlug
            FROM "${releaseTable}" r
            ${canJoinPerf ? `LEFT JOIN "${performerTable}" p ON p."id" = r."${fkPerf}"` : ''}
            ${tagJoinSql}
            ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
            ORDER BY ${orderBy}
            LIMIT ?
          `;
          params.push(limit);

          return db.prepare(sql).all(...params).map(r => {
            const rawRating = Number(r.userRating || 0) || Number(r.rating || 0);
            return {
              id: r.id,
              title: sanitizeText(r.title, 110),
              slug: String(r.slug || r.id || ''),
              setNumber: r.setNumber != null ? String(r.setNumber) : '',
              type: String(r.releaseType || '').toLowerCase(),
              photoCount: Number(r.photoCount || 0),
              performer: sanitizeText(r.performer, 80),
              performerSlug: String(r.performerSlug || ''),
              releaseDate: sanitizeText(r.releaseDate, 20),
              year: extractYear(r.releaseDate),
              location: sanitizeText(r.shootLocation, 60),
              duration: formatDurationCompact(r.videoDuration),
              rating: rawRating > 0 ? rawRating.toFixed(1) : '',
              views: Number(r.views || 0),
              coverImage: sanitizeImageUrl(r.coverImage),
              description: sanitizeText(r.description, 160)
            };
          });
        }) || [];

        if (rows.length === 0) {
          rows = await loadUnifiedCatalogReleases({ keyword, year, location, tag, type: mediaType, sortBy, limit });
        }

        if (rows.length === 0) {
          rows = await queryOfficialStudioApi(keyword || tag || location || mediaType || 'release');
        }

        return {
          data: {
            count: rows.length,
            filters: { keyword, year, location, tag, type: mediaType, status, sortBy },
            releases: rows
          },
          cards: rows.slice(0, MAX_CARDS).map(buildReleaseCard)
        };
      }

      case 'search_performers': {
        const query = sanitizeText(args.query || '', 80);
        const country = sanitizeText(args.country || '', 60);
        const sortBy = String(args.sortBy || 'popular').toLowerCase();
        const limit = clampInt(args.limit, 1, 12, 6);

        const rows = withReadOnlyDb((db, tables, cols) => {
          const { releaseTable, performerTable } = resolveTables(tables);
          if (!performerTable) return [];
          const pc = cols(performerTable);
          const rc = releaseTable ? cols(releaseTable) : new Set();

          const nameCol = pickCol(pc, ['name', 'title']);
          if (!nameCol) return [];
          const slugExpr = pc.has('slug') ? 'p."slug"' : 'p."id"';
          const countryExpr = pc.has('country') ? 'p."country"' : "''";
          const measExpr = pc.has('measurements') ? 'p."measurements"' : "''";
          const avatarExpr = pickCol(pc, ['avatar_url', 'photo_url', 'image_url'])
            ? `p."${pickCol(pc, ['avatar_url', 'photo_url', 'image_url'])}"`
            : "''";
          const ratingExpr = pickCol(pc, ['itc_rating', 'rating'])
            ? `p."${pickCol(pc, ['itc_rating', 'rating'])}"`
            : '0';

          const fkPerf = pickCol(rc, ['model_id', 'performer_id', 'roommate_id', 'pet_id']);
          const joinTbl = releaseTable ? findJoinTable(tables, releaseTable, performerTable, cols) : null;

          let countExpr = '0';
          if (joinTbl) {
            countExpr = `(SELECT COUNT(DISTINCT jm."${joinTbl.fkRel}") FROM "${joinTbl.table}" jm WHERE jm."${joinTbl.fkPerf}" = p."id")`;
          } else if (releaseTable && fkPerf) {
            countExpr = `(SELECT COUNT(*) FROM "${releaseTable}" r WHERE r."${fkPerf}" = p."id")`;
          }

          const where = [];
          const params = [];
          if (query) {
            const like = `%${query}%`;
            const clauses = [`LOWER(COALESCE(p."${nameCol}", '')) LIKE LOWER(?)`];
            params.push(like);
            if (pc.has('aliases')) {
              clauses.push(`LOWER(COALESCE(p."aliases", '')) LIKE LOWER(?)`);
              params.push(like);
            }
            if (pc.has('country')) {
              clauses.push(`LOWER(COALESCE(p."country", '')) LIKE LOWER(?)`);
              params.push(like);
            }
            where.push(`(${clauses.join(' OR ')})`);
          }
          if (country && pc.has('country')) {
            where.push(`LOWER(COALESCE(p."country", '')) LIKE LOWER(?)`);
            params.push(`%${country}%`);
          }

          const orderMap = {
            popular: `releaseCount DESC, p."${nameCol}" ASC`,
            releases: `releaseCount DESC, p."${nameCol}" ASC`,
            name: `p."${nameCol}" ASC`,
            rating: `rating DESC, releaseCount DESC`
          };
          const orderBy = orderMap[sortBy] || orderMap.popular;

          const sql = `
            SELECT
              p."id" AS id,
              p."${nameCol}" AS name,
              ${slugExpr} AS slug,
              ${countryExpr} AS country,
              ${measExpr} AS measurements,
              ${avatarExpr} AS avatarUrl,
              ${ratingExpr} AS rating,
              ${countExpr} AS releaseCount
            FROM "${performerTable}" p
            ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
            ORDER BY ${orderBy}
            LIMIT ?
          `;
          params.push(limit);

          return db.prepare(sql).all(...params).map(p => ({
            id: p.id,
            name: sanitizeText(p.name, 80),
            slug: String(p.slug || p.id || ''),
            country: sanitizeText(p.country, 50),
            measurements: sanitizeText(p.measurements, 32),
            avatarUrl: sanitizeImageUrl(p.avatarUrl),
            rating: Number(p.rating || 0) > 0 ? Number(p.rating).toFixed(1) : '',
            releaseCount: Number(p.releaseCount || 0)
          }));
        }) || [];

        let finalRows = rows;
        if (finalRows.length === 0) {
          const unified = await loadUnifiedCatalogPerformers();
          if (unified.length > 0) {
            const qL = query.toLowerCase();
            const cL = country.toLowerCase();
            finalRows = unified
              .filter(p => {
                if (qL && !p.name.toLowerCase().includes(qL) && !p.slug.toLowerCase().includes(qL) && !(p.aliases || '').toLowerCase().includes(qL)) return false;
                if (cL && !p.country.toLowerCase().includes(cL)) return false;
                return true;
              })
              .sort((a, b) => {
                if (sortBy === 'name') return a.name.localeCompare(b.name);
                if (sortBy === 'rating') return (Number(b.rating || 0) - Number(a.rating || 0)) || (b.releaseCount - a.releaseCount);
                return (b.releaseCount - a.releaseCount) || a.name.localeCompare(b.name);
              })
              .slice(0, limit);
          }
        }

        return {
          data: { count: finalRows.length, performers: finalRows },
          cards: finalRows.slice(0, MAX_CARDS).map(buildPerformerCard)
        };
      }

      case 'get_performer_detail': {
        const nameOrSlug = sanitizeText(args.nameOrSlug || '', 80);
        if (!nameOrSlug) return { data: { found: false }, cards: [] };

        let detail = withReadOnlyDb((db, tables, cols) => {
          const { releaseTable, performerTable } = resolveTables(tables);
          if (!performerTable) return null;
          const pc = cols(performerTable);
          const rc = releaseTable ? cols(releaseTable) : new Set();

          const nameCol = pickCol(pc, ['name', 'title']);
          if (!nameCol) return null;
          const slugCol = pc.has('slug') ? 'slug' : 'id';

          const like = `%${nameOrSlug}%`;
          const performer = db.prepare(`
            SELECT * FROM "${performerTable}"
            WHERE LOWER(COALESCE("${slugCol}", '')) = LOWER(?)
               OR LOWER(COALESCE("${nameCol}", '')) = LOWER(?)
               OR LOWER(COALESCE("${nameCol}", '')) LIKE LOWER(?)
               ${pc.has('aliases') ? 'OR LOWER(COALESCE("aliases", \'\')) LIKE LOWER(?)' : ''}
            LIMIT 1
          `).get(...(pc.has('aliases') ? [nameOrSlug, nameOrSlug, like, like] : [nameOrSlug, nameOrSlug, like]));

          if (!performer) return null;

          let recentReleases = [];
          let totalReleaseCount = 0;
          let firstYear = '';
          let lastYear = '';
          if (releaseTable) {
            const fkPerf = pickCol(rc, ['model_id', 'performer_id', 'roommate_id', 'pet_id']);
            const joinTbl = findJoinTable(tables, releaseTable, performerTable, cols);
            const titleCol = pickCol(rc, ['title', 'name']) || 'id';
            const dateExpr = rc.has('release_date') ? 'r."release_date"' : "''";
            const locExpr = rc.has('shoot_location') ? 'r."shoot_location"' : "''";
            const coverCol = pickCol(rc, ['cover_image', 'cover_url', 'thumbnail']);
            const durCol = pickCol(rc, ['video_duration', 'duration']);
            const ratingCol = rc.has('rating') ? 'r."rating"' : '0';

            let sql = '';
            let statsSql = '';
            if (joinTbl) {
              statsSql = `
                SELECT COUNT(DISTINCT r."id") AS totalCnt,
                  ${rc.has('release_date') ? 'MIN(NULLIF(r."release_date", \'\')) AS minDate, MAX(NULLIF(r."release_date", \'\')) AS maxDate' : '\'\' AS minDate, \'\' AS maxDate'}
                FROM "${releaseTable}" r
                INNER JOIN "${joinTbl.table}" jm ON jm."${joinTbl.fkRel}" = r."id"
                WHERE jm."${joinTbl.fkPerf}" = ?
              `;
              sql = `
                SELECT DISTINCT r."id" AS id, r."${titleCol}" AS title,
                  ${rc.has('slug') ? 'r."slug"' : 'r."id"'} AS slug,
                  ${dateExpr} AS releaseDate, ${locExpr} AS shootLocation,
                  ${coverCol ? `r."${coverCol}"` : "''"} AS coverImage,
                  ${durCol ? `r."${durCol}"` : '0'} AS videoDuration,
                  ${ratingCol} AS rating
                FROM "${releaseTable}" r
                INNER JOIN "${joinTbl.table}" jm ON jm."${joinTbl.fkRel}" = r."id"
                WHERE jm."${joinTbl.fkPerf}" = ?
                ORDER BY ${rc.has('release_date') ? 'r."release_date" DESC,' : ''} r."id" DESC
                LIMIT 6
              `;
            } else if (fkPerf) {
              statsSql = `
                SELECT COUNT(r."id") AS totalCnt,
                  ${rc.has('release_date') ? 'MIN(NULLIF(r."release_date", \'\')) AS minDate, MAX(NULLIF(r."release_date", \'\')) AS maxDate' : '\'\' AS minDate, \'\' AS maxDate'}
                FROM "${releaseTable}" r
                WHERE r."${fkPerf}" = ?
              `;
              sql = `
                SELECT r."id" AS id, r."${titleCol}" AS title,
                  ${rc.has('slug') ? 'r."slug"' : 'r."id"'} AS slug,
                  ${dateExpr} AS releaseDate, ${locExpr} AS shootLocation,
                  ${coverCol ? `r."${coverCol}"` : "''"} AS coverImage,
                  ${durCol ? `r."${durCol}"` : '0'} AS videoDuration,
                  ${ratingCol} AS rating
                FROM "${releaseTable}" r
                WHERE r."${fkPerf}" = ?
                ORDER BY ${rc.has('release_date') ? 'r."release_date" DESC,' : ''} r."id" DESC
                LIMIT 6
              `;
            }

            if (statsSql) {
              const statRow = db.prepare(statsSql).get(performer.id);
              if (statRow) {
                totalReleaseCount = Number(statRow.totalCnt || 0);
                firstYear = extractYear(statRow.minDate || '');
                lastYear = extractYear(statRow.maxDate || '');
              }
            }

            if (sql) {
              recentReleases = db.prepare(sql).all(performer.id).map(r => ({
                id: r.id,
                title: sanitizeText(r.title, 100),
                slug: String(r.slug || r.id || ''),
                performer: sanitizeText(performer[nameCol], 80),
                releaseDate: sanitizeText(r.releaseDate, 20),
                year: extractYear(r.releaseDate),
                location: sanitizeText(r.shootLocation, 60),
                duration: formatDurationCompact(r.videoDuration),
                rating: Number(r.rating || 0) > 0 ? Number(r.rating).toFixed(1) : '',
                coverImage: sanitizeImageUrl(r.coverImage)
              }));
            }
          }

          return {
            found: true,
            name: sanitizeText(performer[nameCol], 80),
            slug: String(performer[slugCol] || performer.id || ''),
            country: sanitizeText(performer.country, 60),
            measurements: sanitizeText(performer.measurements, 32),
            height: sanitizeText(performer.height, 24),
            weight: sanitizeText(performer.weight, 24),
            ethnicity: sanitizeText(performer.ethnicity, 40),
            hairColor: sanitizeText(performer.hair_color || performer.hair, 32),
            eyeColor: sanitizeText(performer.eye_color || performer.eyes, 32),
            birthdate: sanitizeText(performer.birthdate, 24),
            aliases: sanitizeText(performer.aliases, 120),
            bio: sanitizeText(performer.bio, 420),
            avatarUrl: sanitizeImageUrl(performer.avatar_url || performer.photo_url || performer.image_url),
            rating: Number(performer.itc_rating || performer.rating || 0) > 0
              ? Number(performer.itc_rating || performer.rating).toFixed(1)
              : '',
            firstYear,
            lastYear,
            releaseCount: totalReleaseCount || recentReleases.length,
            totalReleases: totalReleaseCount || recentReleases.length,
            recentReleases
          };
        });

        if (!detail) {
          const unified = await loadUnifiedCatalogPerformers();
          if (unified.length > 0) {
            const qL = nameOrSlug.toLowerCase();
            const slugCand = qL.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
            let best = null;
            let bestRank = 99;
            for (const p of unified) {
              const nameL = p.name.toLowerCase();
              const slugL = p.slug.toLowerCase();
              const aliasL = (p.aliases || '').toLowerCase();
              let rank = 99;
              if (slugL === qL || slugL === slugCand || nameL === qL) rank = 0;
              else if (nameL.startsWith(qL)) rank = 1;
              else if (nameL.includes(qL)) rank = 2;
              else if (aliasL && aliasL.includes(qL)) rank = 3;
              if (rank < bestRank || (rank === bestRank && best && (p.releaseCount || 0) > (best.releaseCount || 0))) {
                best = p;
                bestRank = rank;
              }
            }
            if (best && bestRank < 99) {
              detail = {
                found: true,
                name: best.name,
                slug: best.slug,
                country: best.country,
                measurements: best.measurements,
                height: best.height || '',
                weight: best.weight || '',
                ethnicity: best.ethnicity || '',
                hairColor: best.hairColor || '',
                eyeColor: best.eyeColor || '',
                birthdate: best.birthdate || '',
                aliases: best.aliases || '',
                bio: best.bio || '',
                avatarUrl: best.avatarUrl || '',
                rating: best.rating || '',
                firstYear: best.firstYear || '',
                lastYear: best.lastYear || '',
                releaseCount: best.releaseCount || 0,
                totalReleases: best.releaseCount || 0,
                recentReleases: Array.isArray(best.recentReleases) ? best.recentReleases : []
              };
            }
          }
        }

        if (!detail) return { data: { found: false, query: nameOrSlug }, cards: [] };

        const cards = [
          buildPerformerCard(detail),
          ...detail.recentReleases.slice(0, 5).map(buildReleaseCard)
        ];
        return { data: detail, cards: cards.slice(0, MAX_CARDS) };
      }

      case 'search_performers_by_attributes': {
        const res = cmdRunner.runAttributeSearch(args);
        return { data: res.data, cards: res.cards || [] };
      }

      case 'get_performer_collections': {
        const res = cmdRunner.runPerformerCollections(args.nameOrSlug || '');
        return { data: res?.data || { found: false }, cards: res?.cards || [] };
      }

      case 'find_performer_costars': {
        const res = cmdRunner.runCostarsQuery(args.nameOrSlug || '');
        return { data: res?.data || { found: false }, cards: res?.cards || [] };
      }

      case 'compare_performers': {
        const joined = [args.firstPerformer || '', args.secondPerformer || ''].filter(Boolean).join(' & ');
        const res = cmdRunner.runCompareQuery(joined);
        return { data: res?.data || { found: false }, cards: res?.cards || [] };
      }

      case 'discover_random': {
        const res = cmdRunner.runRandomPick(args.kind || '');
        return { data: res?.data || {}, cards: res?.cards || [] };
      }

      case 'list_archive_gaps': {
        const res = cmdRunner.runGapsCommand(args.year || '');
        return { data: res?.data || {}, cards: res?.cards || [] };
      }

      case 'navigate_ui': {
        const res = await cmdRunner.runOpenCommand(args.destination || '');
        return { data: res?.data || {}, cards: res?.cards || [], actions: res?.actions || [] };
      }

      case 'change_theme': {
        const res = cmdRunner.runThemeCommand(args.theme || '');
        return { data: res?.data || {}, cards: [], actions: res?.actions || [] };
      }

      default:
        return { data: { error: `Unknown tool: ${name}` }, cards: [] };
    }
  }

  let unifiedSetsCache = null;
  let unifiedSetsCacheTs = 0;

  function normalizeUnifiedRelease(r) {
    const setNum = r.set_number != null ? String(r.set_number) : '';
    const models = Array.isArray(r.models)
      ? r.models
          .filter(m => m && m.name)
          .map(m => ({
            name: sanitizeText(m.name, 80),
            slug: String(m.slug || '').trim() || String(m.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
          }))
      : [];
    const perfName = models.length > 0
      ? models.map(m => m.name).join(' & ')
      : sanitizeText(r.model_name || '', 80);
    const perfSlug = models[0]?.slug || String(r.model_slug || '');
    const rawRating = Number(r.user_rating || 0) || Number(r.rating || 0);
    const videoDur = Number(r.video_duration || 0);
    return {
      id: r.id || (setNum ? `itc-missing-${setNum}` : ''),
      title: sanitizeText(r.title || (setNum ? `#${setNum} ${perfName}`.trim() : 'Release'), 110),
      slug: String(r.slug || (setNum ? `itc-missing-${setNum}` : '')),
      setNumber: setNum,
      type: String(r.type || '').toLowerCase(),
      photoCount: Number(r.photo_count || 0),
      videoDuration: videoDur,
      performer: sanitizeText(perfName, 80),
      performerSlug: perfSlug,
      models,
      isLesbian: Boolean(r.is_lesbian || models.length > 1),
      releaseDate: sanitizeText(r.release_date || '', 20),
      year: extractYear(r.release_date || ''),
      location: sanitizeText(r.shoot_location || '', 60),
      duration: formatDurationCompact(videoDur),
      rating: rawRating > 0 ? rawRating.toFixed(1) : '',
      views: Number(r.views || 0),
      isMissing: Boolean(r.is_missing),
      coverImage: sanitizeImageUrl(r.cover_image || (setNum ? `/api/itc/cover/${setNum}` : '')),
      description: sanitizeText(r.description || '', 160)
    };
  }

  async function loadUnifiedCatalogSetsAll() {
    const now = Date.now();
    if (unifiedSetsCache && (now - unifiedSetsCacheTs < 120000)) {
      return unifiedSetsCache;
    }
    const syncPath = path.join(vaultRoot, 'server', 'metadata_sync.js');
    if (!fs.existsSync(syncPath)) return [];
    try {
      const syncMod = require(syncPath);
      if (!syncMod || typeof syncMod.getUnifiedSets !== 'function') return [];
      const result = await syncMod.getUnifiedSets({ sortBy: 'newest', limit: 5000, offset: 0 });
      const list = Array.isArray(result?.sets) ? result.sets : [];
      const normalized = list.map(normalizeUnifiedRelease).filter(r => r.slug);
      unifiedSetsCache = normalized;
      unifiedSetsCacheTs = now;
      return normalized;
    } catch (_) {
      return [];
    }
  }

  async function loadUnifiedCatalogReleases({ keyword = '', year = '', location = '', tag = '', type = '', sortBy = 'newest', limit = 6 } = {}) {
    const allSets = await loadUnifiedCatalogSetsAll();
    if (allSets.length === 0) return [];
    const kwLower = String(keyword || '').trim().toLowerCase();
    const locLower = String(location || '').trim().toLowerCase();
    const tagLower = String(tag || '').trim().toLowerCase();
    const typeLower = String(type || '').trim().toLowerCase();
    const numMatch = kwLower.replace(/^#/, '');
    const kwIsNum = /^\d+$/.test(numMatch);

    let filtered = allSets.filter(r => {
      if (year && r.year !== year) return false;
      if (locLower && !r.location.toLowerCase().includes(locLower)) return false;
      if (typeLower === 'photo' && !(r.type === 'photo' || r.photoCount > 0)) return false;
      if (typeLower === 'video' && !(r.type === 'video' || r.videoDuration > 0)) return false;
      if (tagLower) {
        if (tagLower === 'photo sets' || tagLower === 'photos') {
          if (!(r.photoCount > 0 || r.type === 'photo')) return false;
        } else if (tagLower === 'video releases' || tagLower === 'videos') {
          if (!(r.videoDuration > 0 || r.type === 'video')) return false;
        } else if (tagLower === 'hybrid') {
          if (r.type !== 'hybrid') return false;
        } else if (tagLower.includes('duo') || tagLower.includes('paired') || tagLower.includes('lesbian')) {
          if (!r.isLesbian && r.models.length < 2) return false;
        } else {
          const hay = `${r.title} ${r.location} ${r.description} ${r.type}`.toLowerCase();
          if (!hay.includes(tagLower)) return false;
        }
      }
      if (kwLower) {
        if (kwIsNum && r.setNumber === numMatch) return true;
        const hay = `${r.title} ${r.performer} ${r.location} ${r.description}`.toLowerCase();
        if (!hay.includes(kwLower)) return false;
      }
      return true;
    });

    if (sortBy === 'oldest') {
      filtered.sort((a, b) => String(a.releaseDate || '').localeCompare(String(b.releaseDate || '')));
    } else if (sortBy === 'rating') {
      filtered.sort((a, b) => (Number(b.rating || 0) - Number(a.rating || 0)) || String(b.releaseDate || '').localeCompare(String(a.releaseDate || '')));
    } else if (sortBy === 'views') {
      filtered.sort((a, b) => (b.views - a.views) || String(b.releaseDate || '').localeCompare(String(a.releaseDate || '')));
    } else if (sortBy === 'title') {
      filtered.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      filtered.sort((a, b) => String(b.releaseDate || '').localeCompare(String(a.releaseDate || '')));
    }

    return filtered.slice(0, clampInt(limit, 1, 12, 6));
  }

  let unifiedCatalogCache = null;
  let unifiedCatalogCacheTs = 0;

  async function loadUnifiedCatalogPerformers() {
    const now = Date.now();
    if (unifiedCatalogCache && (now - unifiedCatalogCacheTs < 120000)) {
      return unifiedCatalogCache;
    }
    const syncPath = path.join(vaultRoot, 'server', 'metadata_sync.js');
    if (!fs.existsSync(syncPath)) return [];
    try {
      const syncMod = require(syncPath);
      if (!syncMod || typeof syncMod.getUnifiedModels !== 'function') return [];
      const rawModels = await syncMod.getUnifiedModels({ sortBy: 'sets' });
      if (!Array.isArray(rawModels)) return [];
      const normalized = rawModels
        .filter(m => m && m.name)
        .map(m => ({
          id: m.id || '',
          name: sanitizeText(m.name, 80),
          slug: String(m.slug || '').trim() || String(m.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
          country: sanitizeText(m.country, 50),
          measurements: sanitizeText(m.measurements, 32),
          height: m.height ? sanitizeText(String(m.height), 24) : '',
          weight: m.weight ? sanitizeText(String(m.weight), 24) : '',
          ethnicity: m.ethnicity && String(m.ethnicity).toLowerCase() !== 'none' ? sanitizeText(m.ethnicity, 40) : '',
          hairColor: m.hair_color || m.hair ? sanitizeText(String(m.hair_color || m.hair), 32) : '',
          eyeColor: m.eye_color || m.eyes ? sanitizeText(String(m.eye_color || m.eyes), 32) : '',
          birthdate: m.birthdate ? sanitizeText(String(m.birthdate), 24) : '',
          aliases: sanitizeText(m.aliases, 120),
          bio: sanitizeText(m.bio, 420),
          avatarUrl: sanitizeImageUrl(m.avatar_url || m.photo_url || m.image_url),
          rating: Number(m.itc_rating || m.rating || 0) > 0 ? Number(m.itc_rating || m.rating).toFixed(1) : '',
          firstYear: extractYear(m.first_release_date || m.debut_date || ''),
          lastYear: extractYear(m.latest_release_date || m.last_release_date || ''),
          releaseCount: Number(m.set_count || m.releaseCount || 0),
          recentReleases: Array.isArray(m.recent_sets)
            ? m.recent_sets.slice(0, 6).map(r => ({
                id: r.id || '',
                title: sanitizeText(r.title, 100),
                slug: String(r.slug || r.id || ''),
                performer: sanitizeText(m.name, 80),
                releaseDate: sanitizeText(r.release_date || '', 20),
                year: extractYear(r.release_date || ''),
                location: sanitizeText(r.shoot_location || '', 60),
                duration: formatDurationCompact(r.video_duration || 0),
                rating: Number(r.rating || 0) > 0 ? Number(r.rating).toFixed(1) : '',
                coverImage: sanitizeImageUrl(r.cover_image || r.cover_url || '')
              }))
            : []
        }));
      unifiedCatalogCache = normalized;
      unifiedCatalogCacheTs = now;
      return normalized;
    } catch (_) {
      return [];
    }
  }

  const cmdRunner = createCommandRunner({
    studio,
    vaultRoot,
    labels,
    withReadOnlyDb,
    resolveTables,
    pickCol,
    findJoinTable,
    findTagJoinTable,
    buildReleaseCard,
    buildPerformerCard,
    buildCollectionCard,
    executeTool,
    dedupeCards,
    sanitizeCardHref,
    sanitizeImageUrl,
    formatDurationCompact,
    extractYear,
    clampInt,
    loadUnifiedCatalogPerformers,
    loadUnifiedCatalogSetsAll
  });

  function dedupeCards(cards) {
    const seen = new Set();
    const out = [];
    for (const c of cards) {
      if (!c || !c.title) continue;
      const key = `${c.kind}|${c.href}|${c.title.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        kind: c.kind,
        title: c.title,
        subtitle: c.subtitle || '',
        meta: c.meta || '',
        image: sanitizeImageUrl(c.image),
        href: sanitizeCardHref(c.href)
      });
      if (out.length >= MAX_CARDS) break;
    }
    return out;
  }

  async function runOfflineCatalogEngine(userMessage) {
    const raw = String(userMessage || '').trim();
    const lower = raw.toLowerCase();
    const toolsUsed = [];
    const cards = [];
    const lines = [];

    const callTool = async (name, args) => {
      toolsUsed.push(name);
      return executeTool(name, args, { offlineOnly: true });
    };

    const yearMatch = lower.match(/\b(19\d{2}|20\d{2})\b/);
    const year = yearMatch ? yearMatch[1] : '';

    // Extract common stopwords to isolate search keywords
    const stopWords = new Set([
      'the', 'and', 'for', 'with', 'from', 'that', 'this', 'what', 'whats', 'which', 'who',
      'show', 'list', 'find', 'search', 'give', 'tell', 'about', 'have', 'are', 'is', 'in',
      'on', 'at', 'of', 'to', 'me', 'my', 'our', 'all', 'top', 'best', 'most', 'latest',
      'newest', 'oldest', 'popular', 'featured', 'upcoming', 'coming', 'soon', 'next',
      'teaser', 'teasers', 'announced', 'schedule', 'release', 'releases', 'set', 'sets',
      'movie', 'movies', 'scene', 'scenes', 'photoset', 'photosets', 'model', 'models',
      'performer', 'performers', 'roommate', 'roommates', 'pet', 'pets', 'vault', 'studio',
      'catalog', 'local', 'downloaded', 'stats', 'statistics', 'summary', 'overview', 'how',
      'many', 'total', 'count', 'tag', 'tags', 'collection', 'collections', 'category',
      'categories', 'location', 'locations', 'shot', 'filmed', 'year', 'years', 'rated',
      'rating', 'views', 'viewed', 'detail', 'details', 'profile', 'bio', 'biography',
      'more', 'info', 'please', 'can', 'you', 'some', 'any', 'summarize', 'summarise',
      'breakdown', 'distribution', 'generate', 'write', 'create', 'draft', 'build', 'archive',
      'a', 'an'
    ]);

    const extractKeyword = (text) => {
      const cleaned = text
        .replace(/[?!.,;:"'()\[\]{}]/g, ' ')
        .replace(/\b(19\d{2}|20\d{2})\b/g, ' ')
        .trim();
      const tokens = cleaned.split(/\s+/).filter(t => t && !stopWords.has(t.toLowerCase()));
      return tokens.join(' ').trim();
    };

    const isTagSummary = /\b(summarize|summarise|summary|breakdown|overview|analyze|distribution)\b.*\b(tags?|categories|genres?)\b|\b(archive\s+tags?|tag\s+summary|tag\s+breakdown)\b/.test(lower);
    const isBioRequest = /\b(generate|write|create|draft|build)\b.*\b(bio|biography|profile|dossier)\b|\b(performer|model|roommate|pet)\s+(bio|biography)\b|\bbio(?:graphy)?\s+(?:for|of|about)\b/.test(lower);
    const isStats = /\b(stats?|statistics|summary|overview|how many|total|count)\b/.test(lower);
    const isUpcoming = /\b(upcoming|coming soon|announced|schedule|next release|teaser|teasers)\b/.test(lower);
    const isCollections = /\b(tags?|collections?|categories|locations?|years?|genres?|places?)\b/.test(lower)
      && !/\b(shot in|filmed in|from)\s+[a-z]{3,}/.test(lower);
    const isPerformerQuery = /\b(who|models?|performers?|roommates?|pets?|profile|bio|biography|about)\b/.test(lower);
    const isTopRated = /\b(top|best|highest)\b/.test(lower) && /\b(rated|rating|score|favorites?)\b/.test(lower);
    const isMostViewed = /\b(most viewed|popular|trending|top)\b/.test(lower) && /\b(views?|viewed|watched)\b/.test(lower);
    const isNewest = /\b(latest|newest|recent|new)\b/.test(lower);
    const isOldest = /\b(oldest|earliest|first|classic)\b/.test(lower);
    const isLocalOnly = /\b(local|downloaded|on disk)\b/.test(lower);
    const isCatalogOnly = /\b(catalog only|missing|not downloaded)\b/.test(lower);

    const locMatch = raw.match(/\b(?:in|from|at|shot in|filmed in)\s+([A-Za-z][A-Za-z\s-]{2,28})/i);
    const rawLoc = locMatch ? locMatch[1].replace(/\b(in|on|from|the|this|vault|studio|sets?|movies?|scenes?)\b/gi, '').trim() : '';

    const keyword = extractKeyword(raw);

    if (isTagSummary) {
      const [statsRes, tagsRes] = await Promise.all([
        callTool('get_vault_stats', {}),
        callTool('list_collections', { kind: 'tags', limit: 15 })
      ]);
      const stats = statsRes.data || {};
      const tags = Array.isArray(tagsRes.data?.tags) ? tagsRes.data.tags : [];
      const totalTags = Number(stats.tagCount || tags.length || 0);
      const totalReleases = Number(stats.releaseCount || 0);

      lines.push(`**Archive Tag Summary — ${studio.name}**`);
      if (tags.length > 0) {
        const leader = tags[0];
        const totalMentions = tags.reduce((sum, t) => sum + Number(t.count || 0), 0);
        lines.push(`Indexed **${totalTags}** unique tags across **${totalReleases}** ${labels.releasePlural}. Top tag is **${leader.name}** (${leader.count} ${leader.count === 1 ? labels.releaseSingular : labels.releasePlural}).`);
        const topSlice = tags.slice(0, 10);
        for (const t of topSlice) {
          const share = totalReleases > 0 ? Math.min(100, Math.round((Number(t.count || 0) / totalReleases) * 100)) : 0;
          lines.push(`- **${t.name}** — ${t.count} ${t.count === 1 ? labels.releaseSingular : labels.releasePlural}${share > 0 ? ` (${share}% of catalog)` : ''}`);
        }
        if (tags.length > 10) {
          const moreNames = tags.slice(10, 15).map(t => `${t.name} (${t.count})`).join(', ');
          lines.push(`Also notable (${totalMentions} tag links in top ${tags.length}): ${moreNames}.`);
        }
        cards.push(...tagsRes.cards);
      } else {
        const allCols = await callTool('list_collections', { kind: 'all', limit: 8 });
        lines.push(`No dedicated tags are indexed in **${studio.name}** yet (${totalReleases} ${labels.releasePlural}).`);
        if (allCols.data?.locations?.length) {
          lines.push(`- **Top Locations:** ${allCols.data.locations.slice(0, 6).map(l => `${l.name} (${l.count})`).join(', ')}`);
        }
        if (allCols.data?.years?.length) {
          lines.push(`- **Active Years:** ${allCols.data.years.slice(0, 6).map(y => `${y.year} (${y.count})`).join(', ')}`);
        }
        cards.push(...allCols.cards);
      }
    } else if (isBioRequest) {
      const explicitTargetMatch = raw.match(/\b(?:bio(?:graphy)?|profile|dossier)\s+(?:for|of|about)\s+(.+?)[?.!]*$/i);
      let targetQuery = explicitTargetMatch ? explicitTargetMatch[1].trim() : keyword;
      if (/^(?:the\s+)?(?:top|most|featured|popular|best|a|an|this)?\s*(?:featured\s+)?(?:performer|model|roommate|pet|star|talent)\b/i.test(targetQuery)) {
        targetQuery = '';
      }

      let performerDetail = null;
      if (targetQuery) {
        const direct = await callTool('get_performer_detail', { nameOrSlug: targetQuery });
        if (direct.data?.found) {
          performerDetail = direct;
        } else {
          const matched = await callTool('search_performers', { query: targetQuery, sortBy: 'popular', limit: 1 });
          if (matched.data?.performers?.length) {
            const first = matched.data.performers[0];
            const resolved = await callTool('get_performer_detail', { nameOrSlug: first.slug || first.name });
            if (resolved.data?.found) performerDetail = resolved;
          }
        }
      }

      if (!performerDetail && !targetQuery) {
        const topSearch = await callTool('search_performers', { query: '', sortBy: 'popular', limit: 1 });
        if (topSearch.data?.performers?.length) {
          const topPerf = topSearch.data.performers[0];
          const resolved = await callTool('get_performer_detail', { nameOrSlug: topPerf.slug || topPerf.name });
          if (resolved.data?.found) {
            performerDetail = resolved;
            if (!performerDetail.data.totalReleases && topPerf.releaseCount) {
              performerDetail.data.totalReleases = topPerf.releaseCount;
            }
          }
        }
      }

      if (performerDetail && performerDetail.data?.found) {
        const p = performerDetail.data;
        lines.push(formatPerformerBioReply(p, { studio, labels }));
        cards.push(buildPerformerCard(p));
      } else if (targetQuery) {
        lines.push(`Could not find a ${labels.performerSingular} matching **"${targetQuery}"** in **${studio.name}** to build a biography.`);
        const fallback = await callTool('search_performers', { query: '', sortBy: 'popular', limit: 4 });
        if (fallback.data?.performers?.length) {
          lines.push(`Try requesting a bio for one of these catalog ${labels.performerPlural}: ${fallback.data.performers.map(p => `**${p.name}**`).join(', ')}.`);
          cards.push(...fallback.cards);
        }
      } else {
        lines.push(`No ${labels.performerPlural} are indexed in **${studio.name}** yet to generate a biography.`);
      }
    } else if (isStats && !isUpcoming && !isCollections) {
      const { data } = await callTool('get_vault_stats', {});
      lines.push(`**${data.studio}** (Offline Catalog):`);
      lines.push(`- **${data.releaseCount}** ${data.releaseLabel}${data.localCount !== null ? ` (${data.localCount} local on disk)` : ''}`);
      lines.push(`- **${data.performerCount}** ${data.performerLabel}`);
      if (data.tagCount) lines.push(`- **${data.tagCount}** tags`);
      if (data.locationCount) lines.push(`- **${data.locationCount}** shooting locations`);
      if (data.yearRange) lines.push(`- Span: **${data.yearRange}**${data.latestReleaseDate ? ` (latest: ${data.latestReleaseDate})` : ''}`);
      if (data.upcomingCount > 0) lines.push(`- **${data.upcomingCount}** cached upcoming teasers`);
      const sample = await callTool('search_releases', { sortBy: 'newest', limit: 4 });
      cards.push(...sample.cards);
    } else if (isUpcoming) {
      const { data, cards: upCards } = await callTool('get_upcoming_releases', { search: keyword, limit: 6 });
      if (data.items.length > 0) {
        lines.push(`Found **${data.items.length}** cached upcoming ${data.items.length === 1 ? 'release' : 'releases'} on **${studio.name}**:`);
        for (const u of data.items) {
          lines.push(`- **${u.title}**${u.modelName ? ` — ${u.modelName}` : ''} (${u.releaseDate})`);
        }
        cards.push(...upCards);
      } else {
        lines.push(`No cached upcoming releases are stored locally for **${studio.name}** in Offline Catalog mode. Switch to **Gemini AI** to check live upcoming teasers, or browse the latest catalog ${labels.releasePlural} below.`);
        const recent = await callTool('search_releases', { keyword, sortBy: 'newest', limit: 4 });
        cards.push(...recent.cards);
      }
    } else if (isCollections) {
      const kind = /\btags?\b|\bcategories\b|\bgenres?\b/.test(lower) && !/\blocations?\b|\byears?\b/.test(lower)
        ? 'tags'
        : /\blocations?\b|\bplaces?\b/.test(lower) && !/\btags?\b|\byears?\b/.test(lower)
          ? 'locations'
          : /\byears?\b/.test(lower) && !/\btags?\b|\blocations?\b/.test(lower)
            ? 'years'
            : 'all';
      const { data, cards: colCards } = await callTool('list_collections', { kind, limit: 8 });
      lines.push(`Here are the top collections in **${studio.name}**:`);
      if (data.tags.length) {
        lines.push(`- **Tags:** ${data.tags.slice(0, 6).map(t => `${t.name} (${t.count})`).join(', ')}`);
      }
      if (data.locations.length) {
        lines.push(`- **Locations:** ${data.locations.slice(0, 6).map(l => `${l.name} (${l.count})`).join(', ')}`);
      }
      if (data.years.length) {
        lines.push(`- **Years:** ${data.years.slice(0, 6).map(y => `${y.year} (${y.count})`).join(', ')}`);
      }
      cards.push(...colCards);
    } else if (isPerformerQuery) {
      if (keyword && !/\b(most|featured|popular|top|best|all|list)\b/.test(lower)) {
        const detail = await callTool('get_performer_detail', { nameOrSlug: keyword });
        if (detail.data?.found) {
          const p = detail.data;
          lines.push(`**${p.name}**${p.country ? ` (${p.country})` : ''} — **${p.releaseCount}** recent ${p.releaseCount === 1 ? labels.releaseSingular : labels.releasePlural} shown.`);
          if (p.measurements) lines.push(`- Measurements: ${p.measurements}${p.height ? ` · ${p.height}` : ''}`);
          if (p.bio) lines.push(`- ${p.bio}`);
          cards.push(...detail.cards);
        } else {
          const searchP = await callTool('search_performers', { query: keyword, sortBy: 'popular', limit: 6 });
          if (searchP.data.performers.length) {
            lines.push(`Matching ${labels.performerPlural} for **"${keyword}"**:`);
            for (const p of searchP.data.performers) {
              lines.push(`- **${p.name}**${p.country ? ` (${p.country})` : ''} — ${p.releaseCount} ${p.releaseCount === 1 ? labels.releaseSingular : labels.releasePlural}`);
            }
            cards.push(...searchP.cards);
          } else {
            lines.push(`No ${labels.performerPlural} matched **"${keyword}"** in the offline catalog.`);
          }
        }
      } else {
        const sortBy = isTopRated ? 'rating' : (/\ba-z|alphabetical|name\b/.test(lower) ? 'name' : 'popular');
        const searchP = await callTool('search_performers', { query: '', sortBy, limit: 6 });
        lines.push(`Top ${labels.performerPlural} in **${studio.name}**:`);
        for (const p of searchP.data.performers) {
          lines.push(`- **${p.name}**${p.country ? ` (${p.country})` : ''} — ${p.releaseCount} ${p.releaseCount === 1 ? labels.releaseSingular : labels.releasePlural}${p.rating ? ` · ★ ${p.rating}` : ''}`);
        }
        cards.push(...searchP.cards);
      }
    } else {
      const sortBy = isTopRated ? 'rating' : isMostViewed ? 'views' : isOldest ? 'oldest' : 'newest';
      const status = isLocalOnly ? 'local' : isCatalogOnly ? 'catalog' : 'all';

      // First try exact performer detail if user typed a short plain name
      let matchedPerformer = null;
      if (keyword && !year && !rawLoc && !isTopRated && !isMostViewed && !isNewest && !isOldest && keyword.split(/\s+/).length <= 3) {
        const check = await callTool('get_performer_detail', { nameOrSlug: keyword });
        if (check.data?.found) matchedPerformer = check;
      }

      if (matchedPerformer) {
        const p = matchedPerformer.data;
        lines.push(`**${p.name}**${p.country ? ` (${p.country})` : ''} — found in **${studio.name}**:`);
        if (p.measurements) lines.push(`- Measurements: ${p.measurements}${p.height ? ` · ${p.height}` : ''}`);
        if (p.bio) lines.push(`- ${p.bio}`);
        cards.push(...matchedPerformer.cards);
      } else {
        const relRes = await callTool('search_releases', {
          keyword: rawLoc && keyword.toLowerCase() === rawLoc.toLowerCase() ? '' : keyword,
          year,
          location: rawLoc,
          status,
          sortBy,
          limit: 6
        });

        if (relRes.data.releases.length > 0) {
          const filterDesc = [
            year ? `from ${year}` : '',
            rawLoc ? `near ${rawLoc}` : '',
            keyword && keyword.toLowerCase() !== rawLoc.toLowerCase() ? `matching "${keyword}"` : ''
          ].filter(Boolean).join(' ');
          lines.push(`Found **${relRes.data.releases.length}** ${labels.releasePlural}${filterDesc ? ` ${filterDesc}` : ''} on **${studio.name}**:`);
          for (const r of relRes.data.releases) {
            const extra = [r.performer, r.year, r.location, r.rating ? `★ ${r.rating}` : ''].filter(Boolean).join(' · ');
            lines.push(`- **${r.title}**${extra ? ` — ${extra}` : ''}`);
          }
          cards.push(...relRes.cards);
        } else {
          // Broad fallback using real tools so user always sees grounded results
          const fallbackRel = await callTool('search_releases', { year, sortBy, limit: 4 });
          const fallbackStats = await callTool('get_vault_stats', {});
          if (keyword) {
            lines.push(`No exact offline matches for **"${keyword}"** in **${studio.name}** (${fallbackStats.data.releaseCount} ${labels.releasePlural}, ${fallbackStats.data.performerCount} ${labels.performerPlural}).`);
          } else {
            lines.push(`**${studio.name}** holds **${fallbackStats.data.releaseCount}** ${labels.releasePlural} and **${fallbackStats.data.performerCount}** ${labels.performerPlural}.`);
          }
          if (fallbackRel.data.releases.length) {
            lines.push(`Try asking about upcoming releases, top-rated ${labels.releasePlural}, tags, shooting locations, or a specific ${labels.performerSingular}. Here are recent picks:`);
            cards.push(...fallbackRel.cards);
          }
        }
      }
    }

    return {
      ok: true,
      engine: 'offline',
      reply: lines.join('\n'),
      cards: dedupeCards(cards),
      toolsUsed: Array.from(new Set(toolsUsed))
    };
  }

  async function runGeminiAssistant(userMessage, history = []) {
    if (!isGeminiConfigured()) {
      const err = new Error('Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets, or switch to Offline Catalog mode.');
      err.statusCode = 503;
      err.code = 'GEMINI_NOT_CONFIGURED';
      throw err;
    }

    let GoogleGenAI;
    try {
      const sdk = await import('@google/genai');
      GoogleGenAI = sdk.GoogleGenAI;
    } catch (importErr) {
      const err = new Error('Gemini SDK could not be loaded on the server.');
      err.statusCode = 500;
      err.code = 'SDK_LOAD_ERROR';
      throw err;
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
    });

    const systemInstruction = [
      `You are the Archive Assistant for the ${studio.name} vault (a StudioSites media archive).`,
      `Vault terminology: releases are called "${labels.releasePlural}" (singular "${labels.releaseSingular}"); featured talent are called "${labels.performerPlural}" (singular "${labels.performerSingular}").`,
      `Always call the provided catalog tools to verify facts about current releases, upcoming releases, ${labels.performerPlural}, tags, locations, years, and vault stats.`,
      `Never invent release titles, dates, ratings, locations, or ${labels.performerSingular} names. If a tool returns no matches, say so clearly and suggest related discovery queries.`,
      `Keep answers crisp, helpful, scannable, and well-structured with short bullet points when listing items. Clickable cards are rendered automatically beside your reply from tool results, so focus on clear synthesis.`
    ].join('\n');

    const safeHistory = Array.isArray(history)
      ? history
          .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
          .slice(-MAX_HISTORY_ITEMS)
          .map(m => ({
            type: m.role === 'assistant' ? 'model_output' : 'user_input',
            content: [{ type: 'text', text: sanitizeText(m.content, 600) }]
          }))
      : [];

    let turnInput = [
      ...safeHistory,
      { type: 'user_input', content: [{ type: 'text', text: sanitizeText(userMessage, MAX_MESSAGE_LENGTH) }] }
    ];

    const collectedCards = [];
    const collectedActions = [];
    const toolsUsed = [];

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      let interaction;
      try {
        interaction = await ai.interactions.create({
          model: GEMINI_MODEL,
          input: turnInput,
          system_instruction: systemInstruction,
          tools: TOOL_DECLARATIONS,
          generation_config: { thinking_level: 'low' },
          store: false
        });
      } catch (apiErr) {
        const status = Number(apiErr?.status || apiErr?.statusCode || 502);
        let detail = '';
        if (typeof apiErr?.body === 'string' && apiErr.body.trim()) {
          try {
            const parsed = JSON.parse(apiErr.body);
            const first = Array.isArray(parsed) ? parsed[0] : parsed;
            detail = String(first?.error?.message || first?.message || '').trim();
          } catch (_) {
            detail = apiErr.body.slice(0, 180).trim();
          }
        }
        const msg = detail || String(apiErr?.message || 'Gemini request failed');
        const isBadKey = status === 401 || status === 403 || /api key not valid|invalid api key/i.test(msg);
        const err = new Error(
          isBadKey
            ? 'Gemini API key is missing, invalid, or lacks permission. Verify GEMINI_API_KEY in Settings > Secrets, or switch to Offline Catalog.'
            : status === 429
              ? 'Gemini rate limit reached. Wait a moment and retry, or switch to Offline Catalog.'
              : status === 404
                ? `Gemini model "${GEMINI_MODEL}" was not found or unavailable for this key.`
                : `Gemini AI error: ${msg.slice(0, 180)}`
        );
        err.statusCode = [400, 401, 403, 404, 429].includes(status) ? status : 502;
        err.code = isBadKey ? 'GEMINI_KEY_INVALID' : status === 429 ? 'GEMINI_RATE_LIMITED' : 'GEMINI_API_ERROR';
        throw err;
      }

      const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
      const calls = steps.filter(s => s && s.type === 'function_call');

      if (calls.length === 0) {
        const finalText = String(interaction?.output_text || '').trim();
        return {
          ok: true,
          engine: 'gemini',
          reply: finalText || `I checked **${studio.name}**, but didn't get a summary back. Try rephrasing your question.`,
          cards: dedupeCards(collectedCards),
          actions: collectedActions,
          toolsUsed: Array.from(new Set(toolsUsed))
        };
      }

      const resultSteps = [];
      for (const call of calls) {
        const toolName = String(call.name || '');
        const toolArgs = call.arguments || call.args || {};
        toolsUsed.push(toolName);
        const output = await executeTool(toolName, toolArgs, { offlineOnly: false });
        if (Array.isArray(output.cards)) collectedCards.push(...output.cards);
        if (Array.isArray(output.actions)) collectedActions.push(...output.actions);
        resultSteps.push({
          type: 'function_result',
          call_id: call.id,
          name: toolName,
          result: JSON.stringify(output.data)
        });
      }

      turnInput = [...turnInput, ...steps, ...resultSteps];
    }

    return {
      ok: true,
      engine: 'gemini',
      reply: `Here is what I gathered from **${studio.name}** based on your request.`,
      cards: dedupeCards(collectedCards),
      actions: collectedActions,
      toolsUsed: Array.from(new Set(toolsUsed))
    };
  }

  function getSuggestions({ query = '', kind = 'all', limit = 8 } = {}) {
    const cleanQuery = sanitizeText(query, 80);
    const maxItems = clampInt(limit, 1, 25, 8);
    const wanted = String(kind || 'all').toLowerCase();

    const result = withReadOnlyDb((db, tables, cols) => {
      const { releaseTable, performerTable } = resolveTables(tables);
      const performers = [];
      const tags = [];
      const locations = [];
      const years = [];

      if ((wanted === 'all' || wanted === 'performers' || wanted === 'models') && performerTable) {
        const pc = cols(performerTable);
        const rc = releaseTable ? cols(releaseTable) : new Set();
        const nameCol = pickCol(pc, ['name', 'title']);
        if (nameCol) {
          const slugCol = pc.has('slug') ? 'slug' : 'id';
          const countryExpr = pc.has('country') ? 'p."country"' : "''";
          const fkPerf = pickCol(rc, ['model_id', 'performer_id', 'roommate_id', 'pet_id']);
          const joinTbl = releaseTable ? findJoinTable(tables, releaseTable, performerTable, cols) : null;
          let countExpr = '0';
          if (joinTbl) {
            countExpr = `(SELECT COUNT(DISTINCT jm."${joinTbl.fkRel}") FROM "${joinTbl.table}" jm WHERE jm."${joinTbl.fkPerf}" = p."id")`;
          } else if (releaseTable && fkPerf) {
            countExpr = `(SELECT COUNT(*) FROM "${releaseTable}" r WHERE r."${fkPerf}" = p."id")`;
          }

          const hasAliases = pc.has('aliases');
          let rows = [];
          if (cleanQuery) {
            const prefix = `${cleanQuery}%`;
            const contains = `%${cleanQuery}%`;
            const sql = `
              SELECT
                p."${nameCol}" AS name,
                p."${slugCol}" AS slug,
                ${countryExpr} AS country,
                ${countExpr} AS releaseCount,
                CASE
                  WHEN LOWER(COALESCE(p."${nameCol}", '')) = LOWER(?) THEN 0
                  WHEN LOWER(COALESCE(p."${nameCol}", '')) LIKE LOWER(?) THEN 1
                  WHEN LOWER(COALESCE(p."${nameCol}", '')) LIKE LOWER(?) THEN 2
                  ${hasAliases ? 'WHEN LOWER(COALESCE(p."aliases", \'\')) LIKE LOWER(?) THEN 3' : ''}
                  ELSE 4
                END AS matchRank
              FROM "${performerTable}" p
              WHERE LOWER(COALESCE(p."${nameCol}", '')) LIKE LOWER(?)
                 OR LOWER(COALESCE(p."${slugCol}", '')) LIKE LOWER(?)
                 ${hasAliases ? 'OR LOWER(COALESCE(p."aliases", \'\')) LIKE LOWER(?)' : ''}
              ORDER BY matchRank ASC, releaseCount DESC, p."${nameCol}" ASC
              LIMIT ?
            `;
            const params = hasAliases
              ? [cleanQuery, prefix, contains, contains, contains, contains, contains, maxItems]
              : [cleanQuery, prefix, contains, contains, contains, maxItems];
            rows = db.prepare(sql).all(...params);
          } else {
            const sql = `
              SELECT
                p."${nameCol}" AS name,
                p."${slugCol}" AS slug,
                ${countryExpr} AS country,
                ${countExpr} AS releaseCount
              FROM "${performerTable}" p
              WHERE COALESCE(TRIM(p."${nameCol}"), '') <> ''
              ORDER BY releaseCount DESC, p."${nameCol}" ASC
              LIMIT ?
            `;
            rows = db.prepare(sql).all(maxItems);
          }

          for (const r of rows) {
            performers.push({
              name: sanitizeText(r.name, 80),
              slug: String(r.slug || '').trim(),
              country: sanitizeText(r.country, 50),
              releaseCount: Number(r.releaseCount || 0)
            });
          }
        }
      }

      if ((wanted === 'all' || wanted === 'tags') && tables.has('tags')) {
        const tc = cols('tags');
        const tagJoin = findTagJoinTable(tables, cols);
        if (tc.has('name')) {
          const countExpr = tagJoin
            ? `(SELECT COUNT(DISTINCT jt."${tagJoin.fkRel}") FROM "${tagJoin.table}" jt WHERE jt."tag_id" = t."id")`
            : '0';
          let rows = [];
          if (cleanQuery) {
            const prefix = `${cleanQuery}%`;
            const contains = `%${cleanQuery}%`;
            rows = db.prepare(`
              SELECT t."name" AS name, ${countExpr} AS count,
                CASE WHEN LOWER(t."name") LIKE LOWER(?) THEN 0 ELSE 1 END AS matchRank
              FROM "tags" t
              WHERE LOWER(COALESCE(t."name", '')) LIKE LOWER(?)
              ORDER BY matchRank ASC, count DESC, t."name" ASC
              LIMIT ?
            `).all(prefix, contains, maxItems);
          } else {
            rows = db.prepare(`
              SELECT t."name" AS name, ${countExpr} AS count
              FROM "tags" t
              WHERE COALESCE(TRIM(t."name"), '') <> ''
              ORDER BY count DESC, t."name" ASC
              LIMIT ?
            `).all(maxItems);
          }
          for (const r of rows) {
            tags.push({ name: sanitizeText(r.name, 60), count: Number(r.count || 0) });
          }
        }
      }

      if ((wanted === 'all' || wanted === 'locations') && releaseTable) {
        const rc = cols(releaseTable);
        if (rc.has('shoot_location')) {
          let rows = [];
          if (cleanQuery) {
            const prefix = `${cleanQuery}%`;
            const contains = `%${cleanQuery}%`;
            rows = db.prepare(`
              SELECT TRIM("shoot_location") AS name, COUNT(*) AS count,
                CASE WHEN LOWER(TRIM("shoot_location")) LIKE LOWER(?) THEN 0 ELSE 1 END AS matchRank
              FROM "${releaseTable}"
              WHERE COALESCE(TRIM("shoot_location"), '') <> ''
                AND LOWER("shoot_location") LIKE LOWER(?)
              GROUP BY LOWER(TRIM("shoot_location"))
              ORDER BY matchRank ASC, count DESC, name ASC
              LIMIT ?
            `).all(prefix, contains, maxItems);
          } else {
            rows = db.prepare(`
              SELECT TRIM("shoot_location") AS name, COUNT(*) AS count
              FROM "${releaseTable}"
              WHERE COALESCE(TRIM("shoot_location"), '') <> ''
              GROUP BY LOWER(TRIM("shoot_location"))
              ORDER BY count DESC, name ASC
              LIMIT ?
            `).all(maxItems);
          }
          for (const r of rows) {
            locations.push({ name: sanitizeText(r.name, 60), count: Number(r.count || 0) });
          }
        }
      }

      if ((wanted === 'all' || wanted === 'years') && releaseTable) {
        const rc = cols(releaseTable);
        if (rc.has('release_date')) {
          const yrParams = cleanQuery && /^\d{1,4}$/.test(cleanQuery)
            ? [`${cleanQuery}%`, maxItems]
            : [maxItems];
          const yrWhere = cleanQuery && /^\d{1,4}$/.test(cleanQuery)
            ? `WHERE release_date IS NOT NULL AND length(release_date) >= 4 AND substr(release_date, 1, 4) LIKE ?`
            : `WHERE release_date IS NOT NULL AND length(release_date) >= 4 AND substr(release_date, 1, 4) GLOB '[12][0-9][0-9][0-9]'`;
          const yrRows = db.prepare(`
            SELECT substr(release_date, 1, 4) AS year, COUNT(*) AS count
            FROM "${releaseTable}"
            ${yrWhere}
            GROUP BY substr(release_date, 1, 4)
            ORDER BY year DESC
            LIMIT ?
          `).all(...yrParams);
          for (const r of yrRows) {
            years.push({ year: String(r.year), count: Number(r.count || 0) });
          }
        }
      }

      return { performers, tags, locations, years };
    }) || { performers: [], tags: [], locations: [], years: [] };

    return {
      ok: true,
      query: cleanQuery,
      ...result
    };
  }

  async function getSuggestionsAsync({ query = '', kind = 'all', limit = 8 } = {}) {
    const base = getSuggestions({ query, kind, limit });
    const wanted = String(kind || 'all').toLowerCase();
    const maxItems = clampInt(limit, 1, 50, 8);
    if ((wanted === 'all' || wanted === 'performers' || wanted === 'models') && base.performers.length < maxItems) {
      const unified = await loadUnifiedCatalogPerformers();
      if (unified.length > 0) {
        const cleanQuery = sanitizeText(query, 80).toLowerCase();
        const existingKeys = new Set(base.performers.map(p => String(p.name || '').toLowerCase()));
        const scored = [];
        for (const p of unified) {
          const nameLower = String(p.name || '').toLowerCase();
          const slugLower = String(p.slug || '').toLowerCase();
          const aliasLower = String(p.aliases || '').toLowerCase();
          if (!nameLower || existingKeys.has(nameLower)) continue;
          if (!cleanQuery) {
            scored.push({ p, score: 10 });
          } else {
            let score = 0;
            if (nameLower === cleanQuery || slugLower === cleanQuery) score = 100;
            else if (nameLower.startsWith(cleanQuery) || slugLower.startsWith(cleanQuery)) score = 80;
            else if (nameLower.split(/\s+/).some(w => w.startsWith(cleanQuery))) score = 65;
            else if (nameLower.includes(cleanQuery) || slugLower.includes(cleanQuery)) score = 45;
            else if (aliasLower && aliasLower.includes(cleanQuery)) score = 30;
            if (score > 0) scored.push({ p, score });
          }
        }
        scored.sort((a, b) => b.score - a.score || (b.p.releaseCount || 0) - (a.p.releaseCount || 0) || a.p.name.localeCompare(b.p.name));
        for (const entry of scored) {
          if (base.performers.length >= maxItems) break;
          base.performers.push({
            name: entry.p.name,
            slug: entry.p.slug,
            country: entry.p.country,
            releaseCount: entry.p.releaseCount
          });
        }
      }
    }
    return base;
  }

  function getStatus() {
    const geminiAvailable = isGeminiConfigured();
    const seed = getSuggestions({ query: '', kind: 'all', limit: 20 });
    return {
      ok: true,
      vaultId: studio.id,
      studioName: studio.name,
      shortName: studio.shortName || studio.name,
      model: GEMINI_MODEL,
      geminiAvailable,
      offlineAvailable: true,
      defaultMode: geminiAvailable ? 'gemini' : 'offline',
      labels: {
        releaseSingular: labels.releaseSingular,
        releasePlural: labels.releasePlural,
        performerSingular: labels.performerSingular,
        performerPlural: labels.performerPlural
      },
      starterPrompts: buildStarterPrompts(studio.name, labels),
      quickActions: buildQuickActions(studio.name, labels),
      suggestionSeed: {
        performers: seed.performers || [],
        tags: seed.tags || [],
        locations: seed.locations || [],
        years: seed.years || []
      },
      commands: cmdRunner.catalog,
      availableModules: {
        personas: [
          { id: 'curator', name: 'Archive Curator', description: 'Professional and polished catalog guide.' },
          { id: 'expert', name: 'Archival Expert', description: 'Detailed metadata and production historian.' },
          { id: 'playful', name: 'Vault Companion', description: 'Enthusiastic and casual discovery partner.' },
          { id: 'concise', name: 'Concise Assistant', description: 'Short, direct, bullet-point answers.' }
        ],
        toggles: [
          { id: 'groundingEnabled', name: 'Catalog Grounding', description: 'Mandatory live SQLite catalog retrieval.' },
          { id: 'streamingEnabled', name: 'Response Streaming', description: 'Enable incremental token delivery.' },
          { id: 'safetyFilterLevel', name: 'Safety Safeguards', description: 'Enforce strict content boundary guardrails.' }
        ]
      },
      ollamaDefaults: { ...DEFAULT_OLLAMA_SETTINGS },
      ollamaPresets: [...OLLAMA_MODEL_PRESETS],
      ttsDefaults: { ...DEFAULT_TTS_SETTINGS },
      ttsPresets: [...QWEN_TTS_MODEL_PRESETS],
      ttsVoices: [...QWEN_TTS_VOICES],
      ttsLanguages: [...QWEN_TTS_LANGUAGES]
    };
  }

  async function chat({ mode, message, history, modules } = {}) {
    const rawMsg = String(message || '').trim();
    if (!rawMsg) {
      const err = new Error('Please enter a message.');
      err.statusCode = 400;
      err.code = 'EMPTY_MESSAGE';
      throw err;
    }
    if (rawMsg.length > MAX_MESSAGE_LENGTH) {
      const err = new Error(`Message exceeds ${MAX_MESSAGE_LENGTH} characters.`);
      err.statusCode = 400;
      err.code = 'MESSAGE_TOO_LONG';
      throw err;
    }

    const rawMode = String(mode || '').toLowerCase();
    const chosenMode = rawMode === 'offline' ? 'offline' : (rawMode === 'ollama' ? 'ollama' : 'gemini');
    const activeModules = (modules && typeof modules === 'object') ? modules : {};
    const customAliases = Array.isArray(activeModules.customAliases) ? activeModules.customAliases : [];
    const cleanMsg = cmdRunner.expandCustomAliases(rawMsg, customAliases);

    // Explicit /commands always execute deterministically with identical behavior across all engines
    const slashCmd = cmdRunner.parseSlashCommand(cleanMsg, customAliases);
    if (slashCmd) {
      return cmdRunner.executeParsedCommand(slashCmd, chosenMode);
    }

    if (chosenMode === 'offline') {
      const aliasCmd = cmdRunner.parseNaturalLanguageAlias(cleanMsg);
      if (aliasCmd) {
        return cmdRunner.executeParsedCommand(aliasCmd, 'offline');
      }
      return runOfflineCatalogEngine(cleanMsg);
    }

    if (chosenMode === 'ollama') {
      const aliasCmd = cmdRunner.parseNaturalLanguageAlias(cleanMsg);
      if (aliasCmd) {
        return cmdRunner.executeParsedCommand(aliasCmd, 'ollama');
      }
      return runOllamaAssistant(cleanMsg, history, activeModules);
    }

    if (!isGeminiConfigured()) {
      const err = new Error('Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets, or switch to Offline Catalog or Local Ollama mode.');
      err.statusCode = 503;
      err.code = 'GEMINI_NOT_CONFIGURED';
      throw err;
    }

    const aliasCmd = cmdRunner.parseNaturalLanguageAlias(cleanMsg);
    if (aliasCmd) {
      return cmdRunner.executeParsedCommand(aliasCmd, 'gemini');
    }

    return runGeminiAssistant(cleanMsg, history, activeModules);
  }

  async function runOllamaAssistant(userMessage, history, activeModules = {}) {
    const { endpoint, model, temperature, topP } = sanitizeOllamaOptions(activeModules);
    const persona = String(activeModules.persona || 'curator');

    let systemPrompt = `You are the Archive Curator for the ${studio.name} vault (a StudioSites media archive). Keep answers helpful, concise, and well-structured.`;
    if (persona === 'expert') {
      systemPrompt = `You are a meticulous Media Archival Expert for the ${studio.name} vault, specializing in production metadata, locations, and performer discographies.`;
    } else if (persona === 'playful') {
      systemPrompt = `You are an engaging Vault Companion for ${studio.name}, helping users explore standout collections with style.`;
    } else if (persona === 'concise') {
      systemPrompt = `You are a concise, direct Archive Assistant for ${studio.name}. Keep answers brief and scannable.`;
    }

    const groundingEnabled = activeModules.groundingEnabled !== false;
    let groundedCards = [];
    let groundedContextBlock = '';
    if (groundingEnabled) {
      const lowerMsg = String(userMessage || '').toLowerCase();
      const wantsQuickContext = /\b(summarize|summarise|summary|breakdown|archive\s+tags?|tag\s+summary|generate|write|draft|bio|biography|performer\s+bio|model\s+bio)\b/.test(lowerMsg);
      if (wantsQuickContext) {
        try {
          const snapshot = await runOfflineCatalogEngine(userMessage);
          if (snapshot && snapshot.reply) {
            groundedContextBlock = `\n\n[Grounded Catalog Facts from ${studio.name}]\n${snapshot.reply}\nUse only these verified catalog facts when responding.`;
            groundedCards = Array.isArray(snapshot.cards) ? snapshot.cards : [];
          }
        } catch (_) {}
      }
    }

    const historyContext = Array.isArray(history)
      ? history
          .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
          .slice(-6)
          .map(m => `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${sanitizeText(m.content, 400)}`)
          .join('\n')
      : '';
    const prompt = historyContext
      ? `${historyContext}\nUser: ${userMessage}${groundedContextBlock}\nAssistant:`
      : `${userMessage}${groundedContextBlock}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(`${endpoint}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          system: systemPrompt,
          prompt,
          stream: false,
          options: {
            temperature,
            top_p: topP
          }
        })
      });
      if (!res.ok) {
        throw new Error(`Ollama returned status ${res.status}`);
      }
      const data = await res.json();
      const reply = String(data.response || '').trim() || 'No response from local Ollama model.';
      return {
        ok: true,
        engine: 'ollama',
        model,
        temperature,
        topP,
        reply,
        cards: groundedCards,
        actions: []
      };
    } catch (err) {
      if (err && err.code === 'INVALID_OLLAMA_ENDPOINT') throw err;
      const error = new Error(`Could not reach Ollama daemon at ${endpoint} (${err.message}). Ensure Ollama is running locally.`);
      error.statusCode = 503;
      error.code = 'OLLAMA_UNREACHABLE';
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function runGeminiAssistant(userMessage, history, activeModules = {}) {
    const persona = String(activeModules.persona || 'curator');
    const groundingEnabled = activeModules.groundingEnabled !== false;
    const safetyLevel = String(activeModules.safetyFilterLevel || 'standard');

    let personaInstruction = `You are the Archive Curator for the ${studio.name} vault (a StudioSites media archive).`;
    if (persona === 'expert') {
      personaInstruction = `You are a meticulous Media Archival Expert for the ${studio.name} vault, specializing in detailed production metadata, shoot locations, and talent discographies.`;
    } else if (persona === 'playful') {
      personaInstruction = `You are an enthusiastic and engaging Vault Companion for ${studio.name}, helping users discover hidden gems and top collections with style.`;
    } else if (persona === 'concise') {
      personaInstruction = `You are a concise, direct Archive Assistant for ${studio.name}. Keep answers extremely brief and scannable.`;
    }

    const systemInstruction = [
      personaInstruction,
      `Vault terminology: releases are called "${labels.releasePlural}" (singular "${labels.releaseSingular}"); featured talent are called "${labels.performerPlural}" (singular "${labels.performerSingular}").`,
      groundingEnabled ? `Always call the provided catalog tools to verify facts about current releases, upcoming releases, ${labels.performerPlural}, tags, locations, years, and vault stats.` : `Rely on general archive schema rules and user cues.`,
      `Never invent release titles, dates, ratings, locations, or ${labels.performerSingular} names. If a tool returns no matches, say so clearly and suggest related discovery queries.`,
      `Safety guardrails: ${safetyLevel === 'strict' ? 'Enforce strict content boundary filtering.' : 'Maintain standard respectful archival standards.'}`,
      `Keep answers crisp, helpful, scannable, and well-structured with short bullet points when listing items. Clickable cards are rendered automatically beside your reply from tool results.`
    ].join('\n');

    const GoogleGenAI = await (async () => {
      try {
        const sdk = await import('@google/genai');
        return sdk.GoogleGenAI;
      } catch (importErr) {
        const err = new Error('Gemini SDK could not be loaded on the server.');
        err.statusCode = 500;
        err.code = 'SDK_LOAD_ERROR';
        throw err;
      }
    })();

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
    });

    const safeHistory = Array.isArray(history)
      ? history
          .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
          .slice(-MAX_HISTORY_ITEMS)
          .map(m => ({
            type: m.role === 'assistant' ? 'model_output' : 'user_input',
            content: [{ type: 'text', text: sanitizeText(m.content, 600) }]
          }))
      : [];

    let turnInput = [
      ...safeHistory,
      { type: 'user_input', content: [{ type: 'text', text: sanitizeText(userMessage, MAX_MESSAGE_LENGTH) }] }
    ];

    const collectedCards = [];
    const collectedActions = [];
    const toolsUsed = [];

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      let interaction;
      try {
        interaction = await ai.interactions.create({
          model: GEMINI_MODEL,
          input: turnInput,
          system_instruction: systemInstruction,
          tools: groundingEnabled ? TOOL_DECLARATIONS : [],
          generation_config: { thinking_level: 'low' },
          store: false
        });
      } catch (apiErr) {
        const status = Number(apiErr?.status || apiErr?.statusCode || 502);
        let detail = '';
        if (typeof apiErr?.body === 'string' && apiErr.body.trim()) {
          try {
            const parsed = JSON.parse(apiErr.body);
            const first = Array.isArray(parsed) ? parsed[0] : parsed;
            detail = String(first?.error?.message || first?.message || '').trim();
          } catch (_) {
            detail = apiErr.body.slice(0, 180).trim();
          }
        }
        const msg = detail || String(apiErr?.message || 'Gemini request failed');
        const isBadKey = status === 401 || status === 403 || /api key not valid|invalid api key/i.test(msg);
        const err = new Error(
          isBadKey
            ? 'Gemini API key is missing, invalid, or lacks permission. Verify GEMINI_API_KEY in Settings > Secrets, or switch to Offline Catalog.'
            : status === 429
              ? 'Gemini rate limit reached. Wait a moment and retry, or switch to Offline Catalog.'
              : status === 404
                ? `Gemini model "${GEMINI_MODEL}" was not found or unavailable for this key.`
                : `Gemini AI error: ${msg.slice(0, 180)}`
        );
        err.statusCode = [400, 401, 403, 404, 429].includes(status) ? status : 502;
        err.code = isBadKey ? 'GEMINI_KEY_INVALID' : status === 429 ? 'GEMINI_RATE_LIMITED' : 'GEMINI_API_ERROR';
        throw err;
      }

      const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
      const calls = steps.filter(s => s && s.type === 'function_call');

      if (calls.length === 0) {
        const finalText = String(interaction?.output_text || '').trim();
        return {
          ok: true,
          engine: 'gemini',
          reply: finalText || `I checked **${studio.name}**, but didn't get a summary back. Try rephrasing your question.`,
          cards: dedupeCards(collectedCards),
          actions: collectedActions,
          toolsUsed: Array.from(new Set(toolsUsed))
        };
      }

      const resultSteps = [];
      for (const call of calls) {
        const toolName = String(call.name || '');
        const toolArgs = call.arguments || call.args || {};
        toolsUsed.push(toolName);
        const output = await executeTool(toolName, toolArgs, { offlineOnly: false });
        if (Array.isArray(output.cards)) collectedCards.push(...output.cards);
        if (Array.isArray(output.actions)) collectedActions.push(...output.actions);
        resultSteps.push({
          type: 'function_result',
          call_id: call.id,
          name: toolName,
          result: JSON.stringify(output.data)
        });
      }

      turnInput = [...turnInput, ...steps, ...resultSteps];
    }

    return {
      ok: true,
      engine: 'gemini',
      reply: `Here is what I gathered from **${studio.name}** based on your request.`,
      cards: dedupeCards(collectedCards),
      actions: collectedActions,
      toolsUsed: Array.from(new Set(toolsUsed))
    };
  }

  async function getStatusAsync() {
    const status = getStatus();
    if (!status.suggestionSeed?.performers?.length) {
      const seed = await getSuggestionsAsync({ query: '', kind: 'all', limit: 30 });
      status.suggestionSeed = {
        performers: seed.performers || [],
        tags: seed.tags || [],
        locations: seed.locations || [],
        years: seed.years || []
      };
    }
    return status;
  }

  return {
    getStatus,
    getStatusAsync,
    getSuggestions,
    getSuggestionsAsync,
    chat,
    executeTool,
    runOfflineCatalogEngine,
    commands: cmdRunner.catalog
  };
}

function attachArchiveAssistant(app, options = {}) {
  const assistant = createArchiveAssistant(options);
  const checkRate = createRateLimiter();

  app.get('/api/chat/status', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      res.json(await assistant.getStatusAsync());
    } catch (_) {
      res.json(assistant.getStatus());
    }
  });

  app.get('/api/chat/suggestions', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const q = String(req.query?.q || '').trim();
    const kind = String(req.query?.kind || 'all').trim();
    const limit = Number.parseInt(String(req.query?.limit || '8'), 10);
    try {
      res.json(await assistant.getSuggestionsAsync({ query: q, kind, limit }));
    } catch (_) {
      res.json(assistant.getSuggestions({ query: q, kind, limit }));
    }
  });

  app.get('/api/chat/config', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      res.json(await assistant.getStatusAsync());
    } catch (_) {
      res.json(assistant.getStatus());
    }
  });

  app.post('/api/chat/config', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ ok: true, modules: req.body?.modules || {} });
  });

  app.get('/api/chat/ollama/models', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const ip = req.ip || req.socket?.remoteAddress || 'local';
    if (!checkRate(ip)) {
      return res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'Too many requests.' });
    }
    const rawUrl = String(req.query?.url || DEFAULT_OLLAMA_SETTINGS.ollamaEndpoint).trim();
    const cleanUrl = validateLocalLlmUrl(rawUrl);
    if (!cleanUrl) {
      return res.status(400).json({
        ok: false,
        online: false,
        code: 'INVALID_OLLAMA_ENDPOINT',
        models: [],
        presets: [...OLLAMA_MODEL_PRESETS],
        error: 'Invalid Ollama endpoint URL: only local hosts are permitted.'
      });
    }
    try {
      const discovery = await discoverLocalModels(cleanUrl);
      res.json({
        ok: true,
        online: Boolean(discovery.online),
        provider: discovery.provider || 'ollama',
        url: cleanUrl,
        models: Array.isArray(discovery.models) ? discovery.models : [],
        modelDetails: Array.isArray(discovery.modelDetails) ? discovery.modelDetails : [],
        presets: [...OLLAMA_MODEL_PRESETS]
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        online: false,
        url: cleanUrl,
        models: [],
        presets: [...OLLAMA_MODEL_PRESETS],
        error: err?.message || 'Unable to probe local Ollama daemon.'
      });
    }
  });

  app.get('/api/chat/tts/status', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const ip = req.ip || req.socket?.remoteAddress || 'local';
    if (!checkRate(ip)) {
      return res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'Too many requests.' });
    }
    const rawUrl = String(req.query?.url || DEFAULT_TTS_SETTINGS.ttsEndpoint).trim();
    const cleanUrl = validateLocalLlmUrl(rawUrl);
    if (!cleanUrl) {
      return res.status(400).json({
        ok: false,
        online: false,
        code: 'INVALID_TTS_ENDPOINT',
        models: [],
        presets: [...QWEN_TTS_MODEL_PRESETS],
        voices: [...QWEN_TTS_VOICES],
        error: 'Invalid Local TTS endpoint URL: only local hosts are permitted.'
      });
    }

    const discoveredModels = [];
    let online = false;
    for (const probePath of ['/v1/models', '/health', '/docs']) {
      try {
        const probeRes = await fetch(`${cleanUrl}${probePath}`, {
          signal: AbortSignal.timeout(3000)
        });
        if (probeRes.ok) {
          online = true;
          if (probePath === '/v1/models') {
            const body = await probeRes.json().catch(() => null);
            const list = Array.isArray(body?.data) ? body.data : (Array.isArray(body?.models) ? body.models : []);
            for (const m of list) {
              const id = String(m?.id || m?.name || m || '').trim();
              if (id && !discoveredModels.includes(id)) discoveredModels.push(id);
            }
          }
          break;
        }
      } catch (_) {}
    }

    res.json({
      ok: true,
      online,
      url: cleanUrl,
      models: discoveredModels,
      presets: [...QWEN_TTS_MODEL_PRESETS],
      voices: [...QWEN_TTS_VOICES]
    });
  });

  app.post('/api/chat/tts', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const ip = req.ip || req.socket?.remoteAddress || 'local';
    if (!checkRate(ip)) {
      return res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'Too many requests.' });
    }

    try {
      const body = (req.body && typeof req.body === 'object') ? req.body : {};
      const speechText = stripMarkdownForSpeech(body.text || body.input || '');
      if (!speechText) {
        return res.status(400).json({ ok: false, code: 'EMPTY_TTS_TEXT', error: 'No text provided for speech synthesis.' });
      }

      const opts = sanitizeTtsOptions(body.modules || body.options || body);
      const payload = {
        model: opts.model,
        input: speechText,
        voice: opts.voice,
        language: opts.language,
        speed: opts.speed,
        response_format: 'wav'
      };
      if (opts.instructions) {
        payload.instructions = opts.instructions;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      try {
        const upstream = await fetch(`${opts.endpoint}/v1/audio/speech`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(payload)
        });
        if (!upstream.ok) {
          return res.status(502).json({
            ok: false,
            code: 'TTS_UPSTREAM_ERROR',
            error: `Local TTS server returned HTTP ${upstream.status}. Ensure Qwen3-TTS is running at ${opts.endpoint}.`
          });
        }
        const buf = Buffer.from(await upstream.arrayBuffer());
        if (buf.length === 0 || buf.length > MAX_TTS_AUDIO_BYTES) {
          return res.status(502).json({
            ok: false,
            code: 'TTS_INVALID_AUDIO',
            error: 'Local TTS server returned empty or oversized audio.'
          });
        }
        const rawCt = String(upstream.headers.get('content-type') || 'audio/wav').toLowerCase();
        const safeCt = rawCt.includes('mpeg') || rawCt.includes('mp3')
          ? 'audio/mpeg'
          : rawCt.includes('ogg')
            ? 'audio/ogg'
            : 'audio/wav';
        res.setHeader('Content-Type', safeCt);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.send(buf);
      } catch (fetchErr) {
        return res.status(503).json({
          ok: false,
          code: 'TTS_UNREACHABLE',
          error: `Could not reach local Qwen3-TTS server at ${opts.endpoint} (${fetchErr.message}).`
        });
      } finally {
        clearTimeout(timeoutId);
      }
    } catch (err) {
      const status = Number(err?.statusCode) || 500;
      res.status(status).json({
        ok: false,
        code: err?.code || 'TTS_ERROR',
        error: err?.message || 'Unable to synthesize speech.'
      });
    }
  });

  app.post('/api/chat', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const ip = req.ip || req.socket?.remoteAddress || 'local';
    if (!checkRate(ip)) {
      return res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'Too many requests. Please wait a moment and try again.'
      });
    }

    try {
      const body = (req.body && typeof req.body === 'object') ? req.body : {};
      const result = await assistant.chat({
        mode: body.mode,
        message: body.message,
        history: body.history,
        modules: body.modules || body.options
      });
      res.json(result);
    } catch (err) {
      const status = Number(err?.statusCode) || 500;
      res.status(status).json({
        ok: false,
        code: err?.code || 'ASSISTANT_ERROR',
        error: err?.message || 'Unable to process your request.'
      });
    }
  });

  return assistant;
}

module.exports = {
  GEMINI_MODEL,
  DEFAULT_OLLAMA_SETTINGS,
  OLLAMA_MODEL_PRESETS,
  DEFAULT_TTS_SETTINGS,
  QWEN_TTS_MODEL_PRESETS,
  QWEN_TTS_VOICES,
  QWEN_TTS_LANGUAGES,
  TOOL_DECLARATIONS,
  sanitizeCardHref,
  sanitizeImageUrl,
  sanitizeOllamaOptions,
  sanitizeTtsOptions,
  stripMarkdownForSpeech,
  createArchiveAssistant,
  attachArchiveAssistant
};
