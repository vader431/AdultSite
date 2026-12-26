/**
 * StudioSites Universal Archive Assistant Drawer (All 9 Vaults)
 * - Floating slide-over drawer with Ctrl+J / Cmd+J shortcut (Esc to close)
 * - Segmented engine toggle: Gemini AI (server-side) | Offline Catalog (100% local)
 * - Keyboard-navigable `/` Slash Command Autocomplete Palette + UI Action Dispatcher
 * - Safe HTML-escaped markdown rendering and allowlisted internal card links
 * - Per-vault localStorage persistence for conversation history and engine mode
 */
(function () {
  'use strict';
  if (window.__archiveAssistantLoaded) return;
  window.__archiveAssistantLoaded = true;

  const MAX_STORED_MESSAGES = 40;
  const MAX_CUSTOM_CHIPS = 20;
  const CSS_HREF = '/css/assistant_drawer.css?v=1.5';

  const ALLOWED_THEMES = new Set([
    'theme-fluent-dark',
    'theme-fluent-light',
    'theme-fluent-system',
    'theme-nexora',
    'theme-gold',
    'theme-light',
    'theme-ruby',
    'theme-cyber',
    'theme-emerald',
    'theme-sapphire'
  ]);

  const FALLBACK_COMMANDS = [
    { name: 'bust', aliases: ['cup', 'bra'], syntax: '/bust <cup|range|preset>', example: '/bust D+', category: 'Attributes', requiresArg: true, description: 'Search performers by cup size and preview recent releases.' },
    { name: 'measurements', aliases: ['body'], syntax: '/measurements <pattern>', example: '/measurements 34D waist<=24', category: 'Attributes', requiresArg: true, description: 'Filter performers by bust-waist-hip measurements.' },
    { name: 'height', aliases: ['tall', 'petite'], syntax: '/height <cm|ft\'in"|range>', example: '/height 5\'6"-5\'9"', category: 'Attributes', requiresArg: true, description: 'Filter performers by height in cm, ft\'in", or preset.' },
    { name: 'weight', aliases: ['lbs', 'kg'], syntax: '/weight <kg|lbs|range>', example: '/weight 50-58kg', category: 'Attributes', requiresArg: true, description: 'Filter performers by weight in kg or lbs.' },
    { name: 'ethnicity', aliases: ['ethnic'], syntax: '/ethnicity <value>', example: '/ethnicity Latina', category: 'Attributes', requiresArg: true, description: 'Find performers by ethnicity with release previews.' },
    { name: 'age', aliases: ['yearsold'], syntax: '/age <age|min-max|N+>', example: '/age 22-28', category: 'Attributes', requiresArg: true, description: 'Filter performers by age or age range.' },
    { name: 'country', aliases: ['from', 'nationality'], syntax: '/country <name>', example: '/country Czechia', category: 'Attributes', requiresArg: true, description: 'Find performers from a country or nationality.' },
    { name: 'traits', aliases: ['filter', 'specs'], syntax: '/traits <key:value ...>', example: '/traits bust:D+ height:165+', category: 'Attributes', requiresArg: true, description: 'Combine multiple performer attribute filters.' },
    { name: 'whois', aliases: ['who', 'who is', 'performer', 'bio', 'model'], syntax: '/whois <name>', example: '/who is Luxe La Fox', category: 'Discovery', requiresArg: true, description: 'Show performer dossier, specs, aliases, and releases.' },
    { name: 'collections', aliases: ['collection'], syntax: '/collections [of <name>|tags|locations|years]', example: '/collections of Elena Vance', category: 'Discovery', requiresArg: false, description: 'Show collections featuring a performer or top vault collections.' },
    { name: 'releases', aliases: ['filmography', 'sets', 'scenes'], syntax: '/releases <performer or filter>', example: '/releases Elena Vance', category: 'Discovery', requiresArg: true, description: 'List releases matching a performer or query.' },
    { name: 'costars', aliases: ['with', 'paired'], syntax: '/costars <performer>', example: '/costars Elena Vance', category: 'Discovery', requiresArg: true, description: 'Find co-stars and shared releases.' },
    { name: 'compare', aliases: ['vs'], syntax: '/compare <A> & <B>', example: '/compare Aria & Elena', category: 'Discovery', requiresArg: true, description: 'Compare two performers side by side.' },
    { name: 'search', aliases: ['find'], syntax: '/search <query> [--year YYYY] [--type photo|video]', example: '/search Prague --year 2025', category: 'Discovery', requiresArg: true, description: 'Search releases with optional year and media filters.' },
    { name: 'random', aliases: ['surprise'], syntax: '/random [photo|video|performer]', example: '/random photo', category: 'Discovery', requiresArg: false, description: 'Pick a random release or performer spotlight.' },
    { name: 'top', aliases: ['best'], syntax: '/top [releases|performers]', example: '/top performers', category: 'Discovery', requiresArg: false, description: 'Show top-rated releases or performers.' },
    { name: 'upcoming', aliases: ['soon'], syntax: '/upcoming [filter]', example: '/upcoming', category: 'Discovery', requiresArg: false, description: 'Check upcoming scheduled releases.' },
    { name: 'tags', aliases: ['tag'], syntax: '/tags [filter]', example: '/tags', category: 'Discovery', requiresArg: false, description: 'List top tags across this vault.' },
    { name: 'locations', aliases: ['places'], syntax: '/locations [region]', example: '/locations', category: 'Discovery', requiresArg: false, description: 'List active filming locations.' },
    { name: 'years', aliases: ['year'], syntax: '/years [YYYY]', example: '/years', category: 'Discovery', requiresArg: false, description: 'Show release counts by year.' },
    { name: 'stats', aliases: ['status', 'overview'], syntax: '/stats', example: '/stats', category: 'Discovery', requiresArg: false, description: 'Show vault release, performer, and collection counts.' },
    { name: 'gaps', aliases: ['missing'], syntax: '/gaps [year]', example: '/gaps', category: 'Discovery', requiresArg: false, description: 'Check missing or unarchived release numbers.' },
    { name: 'open', aliases: ['go', 'nav', 'view'], syntax: '/open <destination|model name|map pin <location>>', example: '/open map pin New Zealand', category: 'Navigation', requiresArg: true, description: 'Open a specific model page, view (home, photos, videos, map, favorites), or World Map pin (e.g. /open map pin New Zealand).' },
    { name: 'theme', aliases: ['color'], syntax: '/theme [name|dark|light|system|cycle|list]', example: '/theme fluent dark', category: 'Navigation', requiresArg: false, description: 'Switch gallery and assistant theme.' },
    { name: 'mode', aliases: ['engine'], syntax: '/mode [gemini|offline|ollama|toggle]', example: '/mode offline', category: 'Navigation', requiresArg: false, description: 'Switch between Gemini AI, Offline Catalog, and Local Ollama.' },
    { name: 'speak', aliases: ['read', 'tts'], syntax: '/speak [text]', example: '/speak', category: 'Voice', requiresArg: false, description: 'Read the latest reply or custom text aloud via Local Qwen3-TTS.' },
    { name: 'mute', aliases: ['stop', 'shush'], syntax: '/mute', example: '/mute', category: 'Voice', requiresArg: false, description: 'Stop active voice playback immediately.' },
    { name: 'voice', aliases: ['speaker'], syntax: '/voice <speaker>', example: '/voice Vivian', category: 'Voice', requiresArg: true, description: 'Switch the active Qwen3-TTS speaker voice.' },
    { name: 'clear', aliases: ['reset'], syntax: '/clear', example: '/clear', category: 'Navigation', requiresArg: false, description: 'Clear conversation history for this vault.' },
    { name: 'help', aliases: ['commands', '?'], syntax: '/help [command]', example: '/help bust', category: 'Navigation', requiresArg: false, description: 'Show available slash commands and phrase examples.' },
    { name: 'sync', aliases: ['rescan', 'scan'], syntax: '/sync [status|start|stop|rescan]', example: '/sync status', category: 'Admin & Sync', requiresArg: false, description: 'Check or trigger metadata sync and library scan.' },
    { name: 'cache', aliases: ['purge'], syntax: '/cache [status|purge <bucket>]', example: '/cache status', category: 'Admin & Sync', requiresArg: false, description: 'Inspect cache disk usage or purge a cache bucket.' },
    { name: 'prewarm', aliases: ['warmup'], syntax: '/prewarm [status|start|stop]', example: '/prewarm status', category: 'Admin & Sync', requiresArg: false, description: 'Check or control background thumbnail pre-warming.' },
    { name: 'posture', aliases: ['security', 'sec'], syntax: '/posture', example: '/posture', category: 'Admin & Sync', requiresArg: false, description: 'Inspect security posture, passcode lock, and audit status.' },
    { name: 'audit', aliases: ['auditlog', 'logs'], syntax: '/audit [category] [limit]', example: '/audit', category: 'Admin & Sync', requiresArg: false, description: 'View recent admin audit log entries.' },
    { name: 'dlq', aliases: ['failures'], syntax: '/dlq [status|retry|clear]', example: '/dlq status', category: 'Admin & Sync', requiresArg: false, description: 'Inspect, retry, or clear failed AI jobs in the DLQ.' },
    { name: 'admin', aliases: ['dashboard', 'cms'], syntax: '/admin [tab]', example: '/admin', category: 'Admin & Sync', requiresArg: false, description: 'Open the Admin CMS console.' },
    { name: 'scene', aliases: ['chapter'], syntax: '/scene <title|number>', example: '/scene 1', category: 'Scenes & Clips', requiresArg: true, description: 'Inspect a specific scene or chapter breakdown.' },
    { name: 'clips', aliases: ['chapters'], syntax: '/clips <release>', example: '/clips 2096', category: 'Scenes & Clips', requiresArg: true, description: 'List clips and chapters for a release.' },
    { name: 'findclip', aliases: ['clipsearch'], syntax: '/findclip <query>', example: '/findclip beach', category: 'Scenes & Clips', requiresArg: true, description: 'Search clips by title, scene, or tag.' },
    { name: 'runtime', aliases: ['duration'], syntax: '/runtime <query>', example: '/runtime 2096', category: 'Scenes & Clips', requiresArg: true, description: 'Check video runtime and chapter lengths.' },
    { name: 'play', aliases: ['jump'], syntax: '/play <scene.clip|number>', example: '/play 1.2', category: 'Scenes & Clips', requiresArg: true, description: 'Jump to a chapter or clip in the active player.' },
    { name: 'seek', aliases: ['timestamp'], syntax: '/seek <MM:SS>', example: '/seek 05:30', category: 'Scenes & Clips', requiresArg: true, description: 'Seek the active video player to a timestamp.' },
    { name: 'nextclip', aliases: ['nc'], syntax: '/nextclip', example: '/nextclip', category: 'Scenes & Clips', requiresArg: false, description: 'Step to the next clip in the active release.' },
    { name: 'prevclip', aliases: ['pc'], syntax: '/prevclip', example: '/prevclip', category: 'Scenes & Clips', requiresArg: false, description: 'Step to the previous clip in the active release.' },
    { name: 'next', aliases: ['nextset'], syntax: '/next', example: '/next', category: 'Scenes & Clips', requiresArg: false, description: 'Navigate to the next release.' },
    { name: 'prev', aliases: ['prevset'], syntax: '/prev', example: '/prev', category: 'Scenes & Clips', requiresArg: false, description: 'Navigate to the previous release.' },
    { name: 'navmode', aliases: ['navigation'], syntax: '/navmode <auto|browse|performer>', example: '/navmode performer', category: 'Scenes & Clips', requiresArg: true, description: 'Switch release navigation mode.' }
  ];

  const DEFAULT_OLLAMA_CONFIG = {
    ollamaEndpoint: 'http://localhost:11434',
    ollamaModel: 'llama3:8b',
    ollamaTemperature: 0.7,
    ollamaTopP: 0.9
  };

  const DEFAULT_OLLAMA_PRESETS = [
    'llama3',
    'llama3:8b',
    'llama3.2',
    'mistral',
    'gemma2',
    'qwen2.5',
    'phi3'
  ];

  const DEFAULT_TTS_CONFIG = {
    ttsEnabled: true,
    ttsAutoRead: false,
    ttsBrowserFallback: true,
    ttsEndpoint: 'http://localhost:8880',
    ttsModel: 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice',
    ttsVoice: 'Vivian',
    ttsLanguage: 'Auto',
    ttsSpeed: 1.0,
    ttsInstructions: ''
  };

  const DEFAULT_TTS_PRESETS = [
    'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice',
    'Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice',
    'Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign',
    'Qwen/Qwen3-TTS-12Hz-0.6B-Base',
    'qwen3-tts'
  ];

  const DEFAULT_TTS_VOICES = [
    'Vivian',
    'Serena',
    'Uncle_Fu',
    'Dylan',
    'Eric',
    'Ryan',
    'Aiden',
    'Ono_Anna',
    'Sohee'
  ];

  const DEFAULT_TTS_LANGUAGES = [
    'Auto',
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
  ];

  const DEFAULT_QUICK_ACTIONS = [
    {
      id: 'summarize-tags',
      label: 'Summarize Tags',
      title: 'Summarize archive tags and top catalog categories',
      prompt: 'Summarize archive tags',
      icon: 'tag'
    },
    {
      id: 'performer-bio',
      label: 'Performer Bio',
      title: 'Generate a biography for the current or top featured performer',
      prompt: 'Generate a performer biography for the top featured performer',
      icon: 'user'
    },
    {
      id: 'vault-stats',
      label: 'Vault Stats',
      title: 'Show release, performer, and collection totals for this vault',
      prompt: '/stats',
      icon: 'chart'
    },
    {
      id: 'top-rated',
      label: 'Top Rated',
      title: 'Show top-rated releases in this vault',
      prompt: '/top',
      icon: 'star'
    },
    {
      id: 'random-pick',
      label: 'Random Pick',
      title: 'Pick a random release spotlight',
      prompt: '/random',
      icon: 'dice'
    },
    {
      id: 'archive-gaps',
      label: 'Archive Gaps',
      title: 'Check missing or unarchived release numbers',
      prompt: '/gaps',
      icon: 'gap'
    }
  ];

  const THEME_SUGGESTIONS = [
    { value: 'fluent dark', label: 'Fluent Dark', desc: 'Windows 11 dark Mica/Acrylic workspace' },
    { value: 'fluent light', label: 'Fluent Light', desc: 'Windows 11 crisp daylight workspace' },
    { value: 'fluent system', label: 'Fluent System', desc: 'Follow OS light/dark appearance' },
    { value: 'nexora', label: 'Nexora Dark', desc: 'Classic studio dark palette' },
    { value: 'gold', label: 'Gold Accent', desc: 'Warm studio gold accent palette' },
    { value: 'ruby', label: 'Ruby Accent', desc: 'Deep crimson accent palette' },
    { value: 'cyber', label: 'Cyber Neon', desc: 'High-contrast cyan accent palette' },
    { value: 'emerald', label: 'Emerald', desc: 'Rich emerald accent palette' },
    { value: 'sapphire', label: 'Sapphire', desc: 'Deep sapphire accent palette' },
    { value: 'cycle', label: 'Cycle Theme', desc: 'Advance to the next theme' }
  ];

  const MODE_SUGGESTIONS = [
    { value: 'offline', label: 'Offline Catalog', desc: '100% local SQLite catalog search & commands' },
    { value: 'gemini', label: 'Gemini AI', desc: 'Server-side Gemini AI with catalog tools' },
    { value: 'ollama', label: 'Local Ollama', desc: 'Local Ollama daemon LLM' },
    { value: 'toggle', label: 'Toggle Mode', desc: 'Switch active assistant engine' }
  ];

  const OPEN_DESTINATION_SUGGESTIONS = [
    { value: 'home', label: 'Home', desc: 'Return to studio vault home' },
    { value: 'map', label: 'World Map', desc: 'Explore filming locations on the World Map' },
    { value: 'map pin ', label: 'Map Pin…', desc: 'Open World Map focused on a specific pin (e.g. New Zealand)', keepOpen: true },
    { value: 'models', label: 'Models Directory', desc: 'Browse all models in this vault' },
    { value: 'photos', label: 'Photo Sets', desc: 'Browse photo galleries with image counts' },
    { value: 'videos', label: 'Videos', desc: 'Browse video releases with exact runtimes' },
    { value: 'favorites', label: 'Favorites', desc: 'Open your saved favorites' },
    { value: 'featured', label: 'Featured', desc: 'View featured and top-rated releases' },
    { value: 'collections', label: 'Collections', desc: 'Explore tags, years, and collections' },
    { value: 'age', label: 'Age Explorer', desc: 'Browse performer age timeline' },
    { value: 'search ', label: 'Search…', desc: 'Search releases and performers by keyword', keepOpen: true }
  ];

  const OPEN_MAP_PIN_SUGGESTIONS = [
    'New Zealand', 'Italy', 'Czech Republic', 'Greece', 'Croatia', 'France',
    'Spain', 'Hungary', 'Faroe Islands', 'Caribbean', 'Jamaica', 'Colombia',
    'Costa Rica', 'Puerto Vallarta, Mexico', 'Mayan Riviera, Mexico',
    'Miami, Florida', 'Los Angeles', 'Palm Springs, California', 'Las Vegas',
    'Calgary, Canada', 'Vancouver, Canada', 'Montreal, Canada',
    'French Polynesia', 'Palau'
  ];

  const state = {
    isOpen: false,
    isSending: false,
    vaultId: 'default',
    studioName: document.title || 'Studio Vault',
    labels: {
      releaseSingular: 'set',
      releasePlural: 'sets',
      performerSingular: 'model',
      performerPlural: 'models'
    },
    geminiAvailable: true,
    mode: 'gemini',
    commands: FALLBACK_COMMANDS,
    slashOpen: false,
    slashMatches: [],
    slashIndex: 0,
    slashMode: 'commands',
    slashNavigated: false,
    suggestionSeed: {
      performers: [],
      tags: [],
      locations: [],
      years: []
    },
    liveSuggestions: {
      query: '',
      performers: [],
      tags: [],
      locations: []
    },
    suggestionDebounceTimer: null,
    suggestionFetchSeq: 0,
    modulesPanelOpen: false,
    settingsTab: 'general',
    ollamaPresets: DEFAULT_OLLAMA_PRESETS.slice(),
    ollamaDiscoveredModels: [],
    ollamaProbeStatus: '',
    ollamaProbeState: 'idle',
    ttsPresets: DEFAULT_TTS_PRESETS.slice(),
    ttsVoices: DEFAULT_TTS_VOICES.slice(),
    ttsLanguages: DEFAULT_TTS_LANGUAGES.slice(),
    ttsDiscoveredModels: [],
    ttsProbeStatus: '',
    ttsProbeState: 'idle',
    speakingMsgIndex: -1,
    ttsBusy: false,
    aliasStatus: '',
    aliasStatusState: 'idle',
    chipStatus: '',
    chipStatusState: 'idle',
    activeQuickChips: [],
    quickActionsExpanded: false,
    discoverExpanded: {},
    modules: {
      persona: 'curator',
      groundingEnabled: true,
      streamingEnabled: false,
      safetyFilterLevel: 'standard',
      ollamaEndpoint: DEFAULT_OLLAMA_CONFIG.ollamaEndpoint,
      ollamaModel: DEFAULT_OLLAMA_CONFIG.ollamaModel,
      ollamaTemperature: DEFAULT_OLLAMA_CONFIG.ollamaTemperature,
      ollamaTopP: DEFAULT_OLLAMA_CONFIG.ollamaTopP,
      ttsEnabled: DEFAULT_TTS_CONFIG.ttsEnabled,
      ttsAutoRead: DEFAULT_TTS_CONFIG.ttsAutoRead,
      ttsBrowserFallback: DEFAULT_TTS_CONFIG.ttsBrowserFallback,
      ttsEndpoint: DEFAULT_TTS_CONFIG.ttsEndpoint,
      ttsModel: DEFAULT_TTS_CONFIG.ttsModel,
      ttsVoice: DEFAULT_TTS_CONFIG.ttsVoice,
      ttsLanguage: DEFAULT_TTS_CONFIG.ttsLanguage,
      ttsSpeed: DEFAULT_TTS_CONFIG.ttsSpeed,
      ttsInstructions: DEFAULT_TTS_CONFIG.ttsInstructions,
      customAliases: [],
      customChips: [],
      disabledQuickActionIds: []
    },
    starterPrompts: [
      'Summarize archive tags',
      'Generate a performer biography',
      '/who is Luxe La Fox',
      '/open Luxe La Fox',
      '/stats'
    ],
    quickActions: DEFAULT_QUICK_ACTIONS.map(item => ({ ...item })),
    messages: [],
    lastFailedPrompt: ''
  };

  let activeTtsAudio = null;
  let activeTtsObjectUrl = '';
  let chipHighlightTimer = null;

  function sanitizeClientAliases(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      let alias = String(item.alias || '').trim().replace(/\s+/g, ' ');
      const target = String(item.target || '').trim().replace(/\s+/g, ' ');
      if (!alias || !target) continue;
      if (!alias.startsWith('/')) alias = `/${alias}`;
      if (alias.length > 48 || target.length > 160) continue;
      const key = alias.toLowerCase();
      if (key === '/' || seen.has(key)) continue;
      seen.add(key);
      out.push({ alias, target });
      if (out.length >= 40) break;
    }
    return out;
  }

  function stripSpeechMarkdown(text) {
    return String(text || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^[#>\-*•]+\s*/gm, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1200);
  }

  function sanitizeCustomChips(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      if (!item || typeof item !== 'object') continue;
      const label = String(item.label || '')
        .replace(/[\u0000-\u001f\u007f]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 28);
      const prompt = String(item.prompt || '')
        .replace(/[\u0000-\u001f\u007f]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 240);
      if (!label || !prompt) continue;
      const key = label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const scope = item.scope === 'performer' ? 'performer' : 'always';
      const rawId = String(item.id || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 40);
      const slug = key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'chip';
      out.push({
        id: rawId || `custom-${slug}-${out.length + 1}`,
        label,
        prompt,
        scope
      });
      if (out.length >= MAX_CUSTOM_CHIPS) break;
    }
    return out;
  }

  function sanitizeDisabledPresetIds(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (const raw of rawList) {
      const id = String(raw || '').trim().slice(0, 48);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
      if (out.length >= 24) break;
    }
    return out;
  }

  function capitalizeLabel(word) {
    const clean = String(word || '').trim();
    if (!clean) return '';
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  }

  function humanizeRouteSlug(rawSlug) {
    let decoded = String(rawSlug || '');
    try {
      decoded = decodeURIComponent(decoded);
    } catch (_) {}
    const cleaned = decoded
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned || /^\d+$/.test(cleaned)) return '';
    return cleaned.replace(/\b([a-z])/g, (_, ch) => ch.toUpperCase());
  }

  function detectActiveRouteContext() {
    const rawRoute = (window.location.hash && window.location.hash.length > 1)
      ? window.location.hash.slice(1)
      : ((window.location.pathname || '/') + (window.location.search || ''));
    const normalized = String(rawRoute || '/').trim();
    const qIdx = normalized.indexOf('?');
    const pathPart = (qIdx >= 0 ? normalized.slice(0, qIdx) : normalized).replace(/\/+$/, '') || '/';
    const queryPart = qIdx >= 0 ? normalized.slice(qIdx + 1) : '';

    const performerMatch = pathPart.match(/^\/?(?:models|performers|roommates|pets)\/([^/?#]+)/i);
    if (performerMatch && performerMatch[1]) {
      const performerName = humanizeRouteSlug(performerMatch[1]);
      if (performerName) return { kind: 'performer', performerName };
    }

    const releaseMatch = pathPart.match(/^\/?(?:sets|movies|scenes|photosets)\/([^/?#]+)/i);
    if (releaseMatch && releaseMatch[1]) {
      const releaseTitle = humanizeRouteSlug(releaseMatch[1]);
      if (releaseTitle) return { kind: 'release', releaseTitle };
    }

    if (/^\/?photosets$/i.test(pathPart)) {
      return { kind: 'photos' };
    }

    if (/^\/?sets$/i.test(pathPart)) {
      if (/(?:^|&)type=photo(?:&|$)/i.test(queryPart)) return { kind: 'photos' };
      if (/(?:^|&)type=video(?:&|$)/i.test(queryPart)) return { kind: 'videos' };
    }

    if (/^\/?map(?:\/|$)/i.test(pathPart)) {
      return { kind: 'map' };
    }

    if (/^\/?(?:models|performers|roommates|pets)$/i.test(pathPart)) {
      return { kind: 'models' };
    }

    return { kind: 'home' };
  }

  function detectCurrentPerformerFromRoute() {
    const ctx = detectActiveRouteContext();
    return ctx.kind === 'performer' ? ctx.performerName : '';
  }

  function getPresetQuickActions() {
    return Array.isArray(state.quickActions) && state.quickActions.length
      ? state.quickActions
      : DEFAULT_QUICK_ACTIONS;
  }

  function getChipIconSvg(iconName) {
    const attrs = 'viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    switch (iconName) {
      case 'tag':
        return `<svg ${attrs}><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>`;
      case 'user':
        return `<svg ${attrs}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`;
      case 'users':
        return `<svg ${attrs}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`;
      case 'chart':
        return `<svg ${attrs}><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>`;
      case 'star':
        return `<svg ${attrs}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
      case 'dice':
        return `<svg ${attrs}><rect x="3" y="3" width="18" height="18" rx="3"></rect><circle cx="8.5" cy="8.5" r="1"></circle><circle cx="15.5" cy="8.5" r="1"></circle><circle cx="12" cy="12" r="1"></circle><circle cx="8.5" cy="15.5" r="1"></circle><circle cx="15.5" cy="15.5" r="1"></circle></svg>`;
      case 'gap':
        return `<svg ${attrs}><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
      case 'film':
      case 'video':
        return `<svg ${attrs}><rect x="2" y="4" width="20" height="16" rx="2"></rect><polygon points="10 9 15 12 10 15 10 9"></polygon></svg>`;
      case 'photo':
        return `<svg ${attrs}><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>`;
      case 'folder':
        return `<svg ${attrs}><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>`;
      case 'map':
        return `<svg ${attrs}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`;
      case 'shield':
        return `<svg ${attrs}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`;
      case 'sync':
        return `<svg ${attrs}><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>`;
      case 'database':
        return `<svg ${attrs}><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>`;
      case 'sliders':
        return `<svg ${attrs}><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line></svg>`;
      case 'skip-next':
        return `<svg ${attrs}><polygon points="5 4 15 12 5 20 5 4"></polygon><line x1="19" y1="5" x2="19" y2="19"></line></svg>`;
      case 'skip-prev':
        return `<svg ${attrs}><polygon points="19 20 9 12 19 4 19 20"></polygon><line x1="5" y1="19" x2="5" y2="5"></line></svg>`;
      default:
        return `<svg ${attrs}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`;
    }
  }

  const QUICK_CHIP_CATEGORY_ORDER = ['custom', 'context', 'insights', 'discover', 'admin'];
  const QUICK_CHIP_CATEGORY_LABELS = {
    custom: 'Custom',
    context: 'This Page',
    insights: 'Insights',
    discover: 'Discover',
    admin: 'Admin & Sync'
  };
  const INSIGHT_PRESET_IDS = new Set(['summarize-tags', 'vault-stats', 'archive-gaps']);

  const ADMIN_QUICK_COMMAND_CHIPS = [
    { id: 'cmd-audit', cmdPrefix: '/audit', label: 'Audit', prompt: '/audit', title: 'View recent admin audit log entries', icon: 'shield', execMode: 'run' },
    { id: 'cmd-posture', cmdPrefix: '/posture', label: 'Posture', prompt: '/posture', title: 'Inspect security posture and passcode lock status', icon: 'shield', execMode: 'run' },
    { id: 'cmd-cache', cmdPrefix: '/cache', label: 'Cache', prompt: '/cache status', title: 'Inspect cache disk usage by bucket', icon: 'database', execMode: 'run' },
    { id: 'cmd-sync', cmdPrefix: '/sync', label: 'Sync', prompt: '/sync status', title: 'Check metadata sync and scan status', icon: 'sync', execMode: 'run' },
    { id: 'cmd-prewarm', cmdPrefix: '/prewarm', label: 'Prewarm', prompt: '/prewarm status', title: 'Check thumbnail pre-warm progress', icon: 'sync', execMode: 'run' },
    { id: 'cmd-dlq', cmdPrefix: '/dlq', label: 'AI DLQ', prompt: '/dlq status', title: 'Inspect AI Dead-Letter Queue failures', icon: 'database', execMode: 'run' },
    { id: 'cmd-admin', cmdPrefix: '/admin', label: 'Admin', prompt: '/admin', title: 'Open Admin CMS console', icon: 'sliders', execMode: 'run' }
  ];

  function resolveChipCategory(source, id) {
    if (source === 'custom') return 'custom';
    if (source === 'context') return 'context';
    if (source === 'command') return 'admin';
    if (INSIGHT_PRESET_IDS.has(String(id || ''))) return 'insights';
    return 'discover';
  }

  function groupQuickChipsByCategory(chips) {
    const buckets = new Map();
    for (let i = 0; i < chips.length; i += 1) {
      const chip = chips[i];
      if (!chip) continue;
      const catId = chip.category || resolveChipCategory(chip.source, chip.id);
      if (!buckets.has(catId)) {
        buckets.set(catId, {
          id: catId,
          label: chip.categoryLabel || QUICK_CHIP_CATEGORY_LABELS[catId] || 'Actions',
          items: []
        });
      }
      buckets.get(catId).items.push({ chip, idx: i });
    }
    const ordered = [];
    for (const key of QUICK_CHIP_CATEGORY_ORDER) {
      if (buckets.has(key)) ordered.push(buckets.get(key));
    }
    for (const [key, group] of buckets.entries()) {
      if (!QUICK_CHIP_CATEGORY_ORDER.includes(key)) ordered.push(group);
    }
    return ordered;
  }

  function resolveActiveQuickChips() {
    const ctx = detectActiveRouteContext();
    const disabled = new Set(sanitizeDisabledPresetIds(state.modules.disabledQuickActionIds));
    const presets = getPresetQuickActions();
    const releasePlural = state.labels?.releasePlural || 'sets';
    const performerSingular = state.labels?.performerSingular || 'model';
    const performerPlural = state.labels?.performerPlural || 'models';
    const releasePluralCap = capitalizeLabel(releasePlural);
    const performerSingCap = capitalizeLabel(performerSingular);
    const performerPluralCap = capitalizeLabel(performerPlural);

    const out = [];
    const seenIds = new Set();
    const seenPrompts = new Set();

    const pushChip = (chip) => {
      if (!chip || !chip.id || !chip.label || !chip.prompt) return;
      const promptKey = String(chip.prompt).trim().toLowerCase();
      if (seenIds.has(chip.id) || seenPrompts.has(promptKey)) return;
      seenIds.add(chip.id);
      seenPrompts.add(promptKey);
      const category = chip.category || resolveChipCategory(chip.source, chip.id);
      const categoryLabel = chip.categoryLabel || QUICK_CHIP_CATEGORY_LABELS[category] || 'Actions';
      out.push({ ...chip, category, categoryLabel });
    };

    // 1. User-created custom chips (matching active route scope)
    const customChips = sanitizeCustomChips(state.modules.customChips);
    for (const c of customChips) {
      if (c.scope === 'performer' && ctx.kind !== 'performer') continue;
      const activeName = ctx.kind === 'performer' ? ctx.performerName : '';
      const resolvedLabel = activeName ? c.label.replace(/\{performer\}/gi, activeName) : c.label;
      const resolvedPrompt = activeName ? c.prompt.replace(/\{performer\}/gi, activeName) : c.prompt;
      pushChip({
        id: c.id,
        label: resolvedLabel.slice(0, 36),
        title: `Custom chip: ${resolvedPrompt}`,
        prompt: resolvedPrompt,
        icon: 'spark',
        source: 'custom'
      });
    }

    // 2. Context-aware chips for the active page
    if (ctx.kind === 'performer' && ctx.performerName) {
      const name = ctx.performerName;
      if (!disabled.has('performer-bio')) {
        pushChip({
          id: 'performer-bio',
          label: `Bio: ${name}`,
          title: `Generate a performer biography for ${name}`,
          prompt: `Generate a performer biography for ${name}`,
          icon: 'user',
          source: 'context'
        });
      }
      pushChip({
        id: 'ctx-performer-releases',
        label: `${releasePluralCap}: ${name}`,
        title: `List ${releasePlural} featuring ${name}`,
        prompt: `/releases ${name}`,
        icon: 'film',
        source: 'context'
      });
      pushChip({
        id: 'ctx-performer-costars',
        label: `Co-Stars: ${name}`,
        title: `Find co-stars paired with ${name}`,
        prompt: `/costars ${name}`,
        icon: 'users',
        source: 'context'
      });
      pushChip({
        id: 'ctx-performer-collections',
        label: `Collections: ${name}`,
        title: `Show collections featuring ${name}`,
        prompt: `/collections of ${name}`,
        icon: 'folder',
        source: 'context'
      });
    } else if (ctx.kind === 'release' && ctx.releaseTitle) {
      pushChip({
        id: 'ctx-release-similar',
        label: `Similar ${releasePluralCap}`,
        title: `Search ${releasePlural} related to ${ctx.releaseTitle}`,
        prompt: `/search ${ctx.releaseTitle}`,
        icon: 'film',
        source: 'context'
      });
      pushChip({
        id: 'ctx-release-prevclip',
        cmdPrefix: '/prevclip',
        label: 'Prev Clip',
        title: 'Step to the previous clip in this release',
        prompt: '/prevclip',
        icon: 'skip-prev',
        source: 'context'
      });
      pushChip({
        id: 'ctx-release-nextclip',
        cmdPrefix: '/nextclip',
        label: 'Next Clip',
        title: 'Step to the next clip in this release',
        prompt: '/nextclip',
        icon: 'skip-next',
        source: 'context'
      });
    } else if (ctx.kind === 'photos') {
      pushChip({
        id: 'ctx-random-photo',
        label: 'Random Photo',
        title: 'Pick a random photo set',
        prompt: '/random photo',
        icon: 'photo',
        source: 'context'
      });
    } else if (ctx.kind === 'videos') {
      pushChip({
        id: 'ctx-random-video',
        label: 'Random Video',
        title: 'Pick a random video release',
        prompt: '/random video',
        icon: 'video',
        source: 'context'
      });
      pushChip({
        id: 'ctx-top-releases',
        label: `Top ${releasePluralCap}`,
        title: `Show top-rated ${releasePlural}`,
        prompt: '/top releases',
        icon: 'star',
        source: 'context'
      });
    } else if (ctx.kind === 'map') {
      pushChip({
        id: 'ctx-top-locations',
        label: 'Top Locations',
        title: 'List active filming locations across this vault',
        prompt: '/locations',
        icon: 'map',
        source: 'context'
      });
    } else if (ctx.kind === 'models') {
      pushChip({
        id: 'ctx-top-performers',
        label: `Top ${performerPluralCap}`,
        title: `Show top-rated ${performerPlural}`,
        prompt: '/top performers',
        icon: 'star',
        source: 'context'
      });
      pushChip({
        id: 'ctx-random-performer',
        label: `Random ${performerSingCap}`,
        title: `Spotlight a random ${performerSingular}`,
        prompt: '/random performer',
        icon: 'dice',
        source: 'context'
      });
    }

    // 3. Enabled built-in catalog presets
    for (const preset of presets) {
      if (!preset || !preset.id || disabled.has(preset.id)) continue;
      pushChip({
        id: preset.id,
        label: preset.label,
        title: preset.title || preset.label,
        prompt: preset.prompt,
        icon: preset.icon || 'tag',
        source: 'preset'
      });
    }

    // 4. Admin & Sync slash command chips for one-click access
    for (const cmdChip of ADMIN_QUICK_COMMAND_CHIPS) {
      if (disabled.has(cmdChip.id)) continue;
      pushChip({
        id: cmdChip.id,
        cmdPrefix: cmdChip.cmdPrefix,
        label: cmdChip.label,
        title: cmdChip.title,
        prompt: cmdChip.prompt,
        icon: cmdChip.icon,
        execMode: cmdChip.execMode,
        source: 'command',
        category: 'admin',
        categoryLabel: 'Admin & Sync'
      });
    }

    return out;
  }

  function resolveQuickActionPrompt(actionId) {
    const active = Array.isArray(state.activeQuickChips)
      ? state.activeQuickChips.find(c => c && c.id === actionId)
      : null;
    if (active && active.prompt) return active.prompt;
    const list = getPresetQuickActions();
    const item = list.find(a => a && a.id === actionId);
    if (actionId === 'performer-bio') {
      const routePerformer = detectCurrentPerformerFromRoute();
      if (routePerformer) {
        return `Generate a performer biography for ${routePerformer}`;
      }
      return item?.prompt || DEFAULT_QUICK_ACTIONS[1].prompt;
    }
    return item?.prompt || DEFAULT_QUICK_ACTIONS[0].prompt;
  }

  function clampSettingFloat(val, min, max, fallback) {
    const n = Number.parseFloat(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.round(Math.max(min, Math.min(max, n)) * 100) / 100;
  }

  function describeTemperature(temp) {
    if (temp <= 0.35) return 'Precise';
    if (temp <= 0.9) return 'Balanced';
    if (temp <= 1.4) return 'Creative';
    return 'Exploratory';
  }

  let els = null;

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeHashHref(raw) {
    const s = String(raw ?? '').trim();
    if (!/^#\/[a-z0-9\-_\/%?=&#.]+$/i.test(s) && s !== '#/') return '';
    if (/^#\/(?:admin|api|media|cache|stream)(?:[/?#]|$)/i.test(s)) return '';
    return s;
  }

  function safeImageSrc(raw) {
    const s = String(raw ?? '').trim();
    if (/^\/(?!\/)[^\s"'<>]+$/.test(s)) return s;
    if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s;
    return '';
  }

  function formatInlineMarkdown(escapedLine) {
    return escapedLine
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function renderSafeMarkdown(text) {
    const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
    const html = [];
    let inList = false;

    const closeList = () => {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
    };

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        closeList();
        continue;
      }
      const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
      if (bulletMatch) {
        if (!inList) {
          html.push('<ul>');
          inList = true;
        }
        html.push(`<li>${formatInlineMarkdown(escapeHtml(bulletMatch[1]))}</li>`);
      } else {
        closeList();
        html.push(`<p>${formatInlineMarkdown(escapeHtml(trimmed))}</p>`);
      }
    }
    closeList();
    return html.join('');
  }

  function historyKey() {
    return `cptjack_chat_${state.vaultId}_v1`;
  }

  function modeKey() {
    return `cptjack_chat_mode_${state.vaultId}_v1`;
  }

  function modulesKey() {
    return `cptjack_chat_modules_${state.vaultId}_v1`;
  }

  function loadPersistedState() {
    try {
      const savedMode = localStorage.getItem(modeKey());
      if (savedMode === 'offline' || savedMode === 'gemini' || savedMode === 'ollama') {
        state.mode = savedMode;
      } else {
        state.mode = state.geminiAvailable ? 'gemini' : 'offline';
      }
    } catch (_) {
      state.mode = state.geminiAvailable ? 'gemini' : 'offline';
    }

    try {
      const savedModules = localStorage.getItem(modulesKey());
      if (savedModules) {
        const parsed = JSON.parse(savedModules);
        if (parsed && typeof parsed === 'object') {
          state.modules = {
            persona: String(parsed.persona || 'curator'),
            groundingEnabled: parsed.groundingEnabled !== false,
            streamingEnabled: Boolean(parsed.streamingEnabled),
            safetyFilterLevel: String(parsed.safetyFilterLevel || 'standard'),
            ollamaEndpoint: String(parsed.ollamaEndpoint || DEFAULT_OLLAMA_CONFIG.ollamaEndpoint).trim() || DEFAULT_OLLAMA_CONFIG.ollamaEndpoint,
            ollamaModel: String(parsed.ollamaModel || DEFAULT_OLLAMA_CONFIG.ollamaModel).trim() || DEFAULT_OLLAMA_CONFIG.ollamaModel,
            ollamaTemperature: clampSettingFloat(parsed.ollamaTemperature, 0, 2, DEFAULT_OLLAMA_CONFIG.ollamaTemperature),
            ollamaTopP: clampSettingFloat(parsed.ollamaTopP, 0.1, 1, DEFAULT_OLLAMA_CONFIG.ollamaTopP),
            ttsEnabled: parsed.ttsEnabled !== false,
            ttsAutoRead: Boolean(parsed.ttsAutoRead),
            ttsBrowserFallback: parsed.ttsBrowserFallback !== false,
            ttsEndpoint: String(parsed.ttsEndpoint || DEFAULT_TTS_CONFIG.ttsEndpoint).trim() || DEFAULT_TTS_CONFIG.ttsEndpoint,
            ttsModel: String(parsed.ttsModel || DEFAULT_TTS_CONFIG.ttsModel).trim() || DEFAULT_TTS_CONFIG.ttsModel,
            ttsVoice: String(parsed.ttsVoice || DEFAULT_TTS_CONFIG.ttsVoice).trim() || DEFAULT_TTS_CONFIG.ttsVoice,
            ttsLanguage: String(parsed.ttsLanguage || DEFAULT_TTS_CONFIG.ttsLanguage).trim() || DEFAULT_TTS_CONFIG.ttsLanguage,
            ttsSpeed: clampSettingFloat(parsed.ttsSpeed, 0.5, 2.0, DEFAULT_TTS_CONFIG.ttsSpeed),
            ttsInstructions: String(parsed.ttsInstructions || '').trim().slice(0, 240),
            customAliases: sanitizeClientAliases(parsed.customAliases),
            customChips: sanitizeCustomChips(parsed.customChips),
            disabledQuickActionIds: sanitizeDisabledPresetIds(parsed.disabledQuickActionIds)
          };
        }
      }
    } catch (_) {}

    try {
      const raw = localStorage.getItem(historyKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          state.messages = parsed
            .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
            .map(m => ({
              ...m,
              roulette: (m.roulette && typeof m.roulette === 'object' && m.roulette.roundPlan) ? m.roulette : null
            }))
            .slice(-MAX_STORED_MESSAGES);
        }
      }
    } catch (_) {
      state.messages = [];
    }
  }

  function saveHistory() {
    try {
      const trimmed = state.messages.slice(-MAX_STORED_MESSAGES);
      localStorage.setItem(historyKey(), JSON.stringify(trimmed));
    } catch (_) {}
  }

  function saveModules() {
    try {
      localStorage.setItem(modulesKey(), JSON.stringify(state.modules));
    } catch (_) {}
  }

  function saveMode() {
    try {
      localStorage.setItem(modeKey(), state.mode);
    } catch (_) {}
  }

  function injectStylesheet() {
    if (document.getElementById('vaAssistantStylesheet')) return;
    const link = document.createElement('link');
    link.id = 'vaAssistantStylesheet';
    link.rel = 'stylesheet';
    link.href = CSS_HREF;
    document.head.appendChild(link);
  }

  function isEditableTarget(target) {
    if (!target || typeof target !== 'object') return false;
    const tag = String(target.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(target.isContentEditable);
  }

  function applySafeTheme(themeKey) {
    if (themeKey === 'cycle') {
      if (typeof window.cycleGalleryTheme === 'function') {
        window.cycleGalleryTheme();
      }
      return;
    }
    if (!ALLOWED_THEMES.has(themeKey)) return;

    if (typeof window.setGalleryTheme === 'function') {
      window.setGalleryTheme(themeKey);
      return;
    }

    try {
      localStorage.setItem('vault_theme', themeKey);
    } catch (_) {}
    document.body.classList.remove(...ALLOWED_THEMES, 'fluent-light-resolved', 'dark-theme');
    document.body.classList.add(themeKey);
    const isLight = themeKey === 'theme-light' || themeKey === 'theme-fluent-light';
    if (!isLight) document.body.classList.add('dark-theme');
    document.documentElement.setAttribute('data-color-scheme', isLight ? 'light' : 'dark');
  }

  function dispatchActions(actions) {
    if (!Array.isArray(actions) || actions.length === 0) return;

    for (const action of actions) {
      if (!action || typeof action !== 'object') continue;
      if (action.type === 'navigate') {
        const target = safeHashHref(action.target);
        if (!target) continue;
        if (window.StudioRouter && typeof window.StudioRouter.navigate === 'function') {
          window.StudioRouter.navigate(target);
        } else {
          window.location.hash = target;
        }
        syncQuickActionUi();
        if (window.innerWidth <= 640 && state.isOpen) {
          close();
        }
      } else if (action.type === 'set_theme') {
        applySafeTheme(action.cycle ? 'cycle' : String(action.theme || ''));
      } else if (action.type === 'set_mode') {
        const rawMode = String(action.mode || '').toLowerCase();
        if (action.toggle || rawMode === 'toggle') {
          setMode(state.mode === 'gemini' ? 'offline' : 'gemini');
        } else if (rawMode === 'offline' || rawMode === 'gemini' || rawMode === 'ollama') {
          setMode(rawMode);
        }
      } else if (action.type === 'clear_history') {
        clearHistory();
      } else if (action.type === 'tts_speak') {
        const explicitText = String(action.text || '').trim();
        if (explicitText) {
          speakText(explicitText, -1);
        } else {
          // Speak the latest non-error assistant reply prior to the /speak receipt
          let targetIdx = -1;
          for (let i = state.messages.length - 1; i >= 0; i--) {
            const m = state.messages[i];
            if (m && m.role === 'assistant' && !m.isError && m.commandUsed !== '/speak') {
              targetIdx = i;
              break;
            }
          }
          if (targetIdx >= 0) {
            speakText(state.messages[targetIdx].content, targetIdx);
          }
        }
      } else if (action.type === 'tts_stop') {
        stopSpeaking();
      } else if (action.type === 'tts_voice') {
        const nextVoice = String(action.voice || '').trim();
        if (nextVoice) {
          state.modules.ttsVoice = nextVoice;
          saveModules();
          syncModulesUi();
        }
      } else if (action.type === 'set_nav_mode') {
        const nm = String(action.mode || '').toLowerCase();
        if (nm === 'auto' || nm === 'browse' || nm === 'performer') {
          try { localStorage.setItem('vault_nav_mode_v1', nm); } catch (_) {}
          const btn = document.querySelector(`.cl-nav-mode-btn[data-nav-mode="${nm}"]`);
          if (btn) btn.click();
        }
      } else if (action.type === 'open_admin') {
        const tab = String(action.tab || 'dashboard').replace(/[^a-z]/gi, '');
        window.location.href = `/admin#${encodeURIComponent(tab || 'dashboard')}`;
      } else if (action.type === 'seek_video') {
        const parts = String(action.timestamp || '').split(':').map(Number);
        if (parts.every((n) => Number.isFinite(n) && n >= 0)) {
          const secs = parts.length === 3
            ? parts[0] * 3600 + parts[1] * 60 + parts[2]
            : parts[0] * 60 + parts[1];
          const vid = document.querySelector('video');
          if (vid) {
            try { vid.currentTime = secs; } catch (_) {}
          }
        }
      } else if (action.type === 'play_chapter') {
        const rawTarget = String(action.target || '').trim().toLowerCase();
        const rows = Array.from(document.querySelectorAll('.cl-chapter-row, .mp-chapter-item, [data-clip-index]'));
        if (rows.length) {
          const scMatch = rawTarget.match(/^(\d+)[.\s:-]+(\d+)$/);
          let matched = null;
          if (scMatch) {
            matched = rows.find((el) => {
              const txt = (el.textContent || '').toLowerCase();
              return txt.includes(`scene ${scMatch[1]}`) && txt.includes(`clip ${scMatch[2]}`);
            });
          } else if (/^\d+$/.test(rawTarget)) {
            const idx = Number.parseInt(rawTarget, 10) - 1;
            matched = rows[idx] || null;
          } else {
            matched = rows.find((el) => (el.textContent || '').toLowerCase().includes(rawTarget)) || null;
          }
          if (matched) matched.click();
        }
      } else if (action.type === 'step_clip') {
        const dir = action.dir < 0 ? -1 : 1;
        const rows = Array.from(document.querySelectorAll('.cl-chapter-row, .mp-chapter-item, [data-clip-index]'));
        if (rows.length) {
          const curIdx = rows.findIndex((el) => el.classList.contains('active') || el.getAttribute('aria-current') === 'true');
          const nextIdx = curIdx === -1 ? 0 : Math.min(rows.length - 1, Math.max(0, curIdx + dir));
          if (rows[nextIdx]) rows[nextIdx].click();
        }
      } else if (action.type === 'step_release') {
        const dir = action.dir < 0 ? 'prev' : 'next';
        const link = document.querySelector(`.cl-nav-btn[data-nav-dir="${dir}"], .cl-nav-btn.${dir}, a.cl-nav-btn:${dir === 'prev' ? 'first-child' : 'last-child'}`);
        if (link) link.click();
      } else if (action.type === 'admin_api') {
        runAssistantAdminApiAction(action);
      }
    }
  }

  function formatAdminApiResult(action, data) {
    const ep = String(action.endpoint || '');
    if (ep.startsWith('/api/admin/cache/stats')) {
      const buckets = Array.isArray(data.buckets) ? data.buckets : [];
      return [
        `**Cache Usage:** ${data.formattedTotal || '0 B'} across **${data.totalFiles || 0}** files`,
        ...buckets.map((b) => `- **${b.label}** (\`${b.id}\`): ${b.formattedSize} (${b.fileCount} files)`)
      ].join('\n');
    }
    if (ep.startsWith('/api/admin/security/posture')) {
      return [
        '**Security Posture Flags:**',
        `- Admin Passcode: **${data.passcodeConfigured ? (data.sessionUnlocked ? 'Enabled (Unlocked)' : 'Enabled (Locked)') : 'Not Set'}**`,
        `- Gemini Key: **${data.geminiKeyConfigured ? 'Configured (Server-Only)' : 'Not Configured'}**`,
        `- Security Headers: **${data.xPoweredByDisabled ? 'Hardened' : 'Standard'}**`,
        `- Audit Entries: **${data.auditLogCount || 0}** · AI DLQ: **${data.dlqCount || 0}**`
      ].join('\n');
    }
    if (ep.startsWith('/api/admin/audit')) {
      const entries = Array.isArray(data.entries) ? data.entries : [];
      if (!entries.length) return 'No audit log entries recorded yet.';
      return [
        `**Recent Audit Log (${entries.length}):**`,
        ...entries.slice(0, 15).map((e) => `- [${e.category}/${e.status}] \`${e.action}\` — ${e.summary}`)
      ].join('\n');
    }
    if (ep === '/api/admin/ai/dlq') {
      const entries = Array.isArray(data.entries) ? data.entries : [];
      if (!entries.length) return 'AI Dead-Letter Queue is empty.';
      return [
        `**AI DLQ (${data.count || entries.length} failures):**`,
        ...entries.slice(0, 10).map((e) => `- \`${e.task}\`${e.setId ? ` (#${e.setId})` : ''} — ${e.error}`)
      ].join('\n');
    }
    if (ep.startsWith('/api/admin/cache/prewarm/status')) {
      return `**Pre-Warm:** \`${String(data.status || 'idle').toUpperCase()}\` — ${data.processed || 0}/${data.total || 0} (fetched ${data.fetched || 0}, skipped ${data.skipped || 0}, failed ${data.failed || 0})`;
    }
    if (ep.startsWith('/api/metadata/status')) {
      return `**Metadata Status:** ${data.status || (data.running ? 'Running' : 'Idle')}${data.totalSets ? ` · ${data.totalSets} sets` : ''}${data.lastSync ? ` · Last sync: ${data.lastSync}` : ''}`;
    }
    if (ep.startsWith('/api/admin/cache/purge')) {
      return `Purged **${data.removedFiles || 0}** cached files from \`${data.bucketId}\`.`;
    }
    if (data && data.message) return `**${action.title}:** ${data.message}`;
    if (data && data.summary) return `**${action.title}:** ${data.summary}`;
    return `**${action.title}** completed successfully.`;
  }

  function appendAssistantNotice(text, isError = false) {
    state.messages.push({
      role: 'assistant',
      content: String(text || ''),
      cards: [],
      actions: [],
      isError: Boolean(isError),
      ts: Date.now()
    });
    saveHistory();
    renderMessages();
  }

  function showDrawerConfirm(title, message, danger) {
    if (typeof window.adminConfirm === 'function') {
      return window.adminConfirm({ title, message, confirmLabel: 'Confirm', danger });
    }
    return new Promise((resolve) => {
      const existing = document.getElementById('asstConfirmModal');
      if (existing) existing.remove();
      const wrap = document.createElement('div');
      wrap.id = 'asstConfirmModal';
      wrap.setAttribute('style', 'position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,0.72);display:flex;align-items:center;justify-content:center;padding:16px;');
      const card = document.createElement('div');
      card.setAttribute('style', 'width:100%;max-width:420px;background:#121520;border:1px solid rgba(255,255,255,0.12);border-radius:12px;overflow:hidden;color:#f8fafc;font-family:inherit;box-shadow:0 24px 64px rgba(0,0,0,0.85);');
      const hdr = document.createElement('div');
      hdr.setAttribute('style', 'padding:16px 20px;border-bottom:1px solid rgba(255,255,255,0.08);font-weight:700;font-size:15px;');
      hdr.textContent = title || 'Confirm Action';
      const body = document.createElement('div');
      body.setAttribute('style', 'padding:16px 20px;font-size:13.5px;color:#cbd5e1;line-height:1.5;');
      body.textContent = message || 'Proceed?';
      const ftr = document.createElement('div');
      ftr.setAttribute('style', 'padding:12px 20px;background:rgba(0,0,0,0.25);display:flex;justify-content:flex-end;gap:10px;');
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.setAttribute('style', 'padding:7px 14px;border-radius:6px;border:1px solid rgba(255,255,255,0.16);background:#1e2438;color:#f8fafc;cursor:pointer;font-size:12.5px;font-weight:600;');
      const okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.textContent = 'Confirm';
      okBtn.setAttribute('style', `padding:7px 14px;border-radius:6px;border:1px solid ${danger ? '#ef4444' : '#f59e0b'};background:${danger ? 'rgba(239,68,68,0.2)' : '#f59e0b'};color:${danger ? '#fecaca' : '#000'};cursor:pointer;font-size:12.5px;font-weight:700;`);
      function done(val) { wrap.remove(); resolve(val); }
      cancelBtn.addEventListener('click', () => done(false));
      okBtn.addEventListener('click', () => done(true));
      wrap.addEventListener('click', (e) => { if (e.target === wrap) done(false); });
      ftr.appendChild(cancelBtn);
      ftr.appendChild(okBtn);
      card.appendChild(hdr);
      card.appendChild(body);
      card.appendChild(ftr);
      wrap.appendChild(card);
      document.body.appendChild(wrap);
      cancelBtn.focus();
    });
  }

  async function runAssistantAdminApiAction(action) {
    const endpoint = String(action.endpoint || '');
    if (!endpoint.startsWith('/api/')) return;
    if (action.confirmMessage) {
      const ok = await showDrawerConfirm(action.title || 'Confirm Admin Task', action.confirmMessage, Boolean(action.danger));
      if (!ok) {
        appendAssistantNotice(`Cancelled **${action.title || 'action'}**.`);
        return;
      }
    }
    const headers = {};
    try {
      const savedPass = sessionStorage.getItem('studio_admin_passcode') || localStorage.getItem('studio_admin_passcode');
      if (savedPass) headers['X-Admin-Passcode'] = savedPass;
    } catch (_) {}
    const method = action.method === 'POST' ? 'POST' : 'GET';
    const opts = { method, headers };
    if (method === 'POST' && action.body) {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(action.body);
    }
    try {
      const res = await fetch(endpoint, opts);
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 || res.status === 403) {
        appendAssistantNotice(`**${action.title}** requires an unlocked Admin Passcode. Open **\`/admin\`**, unlock your session, and try again.`, true);
        return;
      }
      if (!res.ok || data.success === false) {
        appendAssistantNotice(`**${action.title}** failed: ${data.error || `HTTP ${res.status}`}`, true);
        return;
      }
      appendAssistantNotice(formatAdminApiResult(action, data), false);
    } catch (err) {
      appendAssistantNotice(`**${action.title}** error: ${err.message}`, true);
    }
  }

  function matchCommands(queryText) {
    const raw = String(queryText || '').trimStart();
    const m = raw.match(/^\/([a-z0-9_ -]*|\?)$/i);
    if (!m) return [];

    const needle = m[1].trim().toLowerCase();
    const list = Array.isArray(state.commands) && state.commands.length ? state.commands : FALLBACK_COMMANDS;
    const customAliases = sanitizeClientAliases(state.modules.customAliases);

    const scored = [];
    for (const entry of customAliases) {
      const aliasNoSlash = entry.alias.slice(1).toLowerCase();
      const targetLower = entry.target.toLowerCase();
      let score = 0;
      if (!needle) score = 95;
      else if (aliasNoSlash === needle) score = 110;
      else if (aliasNoSlash.startsWith(needle)) score = 90;
      else if (aliasNoSlash.includes(needle) || targetLower.includes(needle)) score = 55;
      if (score > 0) {
        const targetIsSlash = entry.target.startsWith('/');
        scored.push({
          score,
          sortName: aliasNoSlash,
          cmd: {
            name: entry.alias.slice(1),
            syntax: targetIsSlash ? `${entry.alias} ...` : entry.alias,
            example: entry.alias,
            category: 'Alias',
            requiresArg: targetIsSlash && !entry.target.includes(' '),
            description: `Custom alias → ${entry.target}`,
            isCustomAlias: true,
            aliasTarget: entry.target
          }
        });
      }
    }

    for (const cmd of list) {
      const name = String(cmd.name || '').toLowerCase();
      const aliases = Array.isArray(cmd.aliases) ? cmd.aliases.map(a => String(a).toLowerCase()) : [];
      const desc = String(cmd.description || '').toLowerCase();
      let score = 0;

      if (!needle) score = 60;
      else if (name === needle || aliases.includes(needle)) score = 100;
      else if (name.startsWith(needle)) score = 80;
      else if (aliases.some(a => a.startsWith(needle))) score = 75;
      else if (name.includes(needle)) score = 50;
      else if (aliases.some(a => a.includes(needle)) || desc.includes(needle)) score = 30;

      if (score > 0) scored.push({ cmd, score, sortName: name });
    }

    scored.sort((a, b) => b.score - a.score || a.sortName.localeCompare(b.sortName));
    return scored.map(s => s.cmd);
  }

  function mergeNamedPool(primaryList, secondaryList) {
    const out = [];
    const seen = new Set();
    for (const src of [primaryList, secondaryList]) {
      if (!Array.isArray(src)) continue;
      for (const item of src) {
        if (!item || !item.name) continue;
        const key = String(item.name).trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(item);
      }
    }
    return out;
  }

  function filterPerformers(needle, limit = 6) {
    const q = String(needle || '').trim().toLowerCase();
    const pool = mergeNamedPool(state.liveSuggestions.performers, state.suggestionSeed.performers);
    if (!q) return pool.slice(0, limit);
    const scored = [];
    for (const p of pool) {
      const name = String(p.name || '').toLowerCase();
      const slug = String(p.slug || '').toLowerCase();
      let score = 0;
      if (name === q || slug === q) score = 100;
      else if (name.startsWith(q) || slug.startsWith(q)) score = 80;
      else if (name.split(/\s+/).some(w => w.startsWith(q))) score = 65;
      else if (name.includes(q) || slug.includes(q)) score = 45;
      if (score > 0) scored.push({ p, score });
    }
    scored.sort((a, b) => b.score - a.score || (b.p.releaseCount || 0) - (a.p.releaseCount || 0) || a.p.name.localeCompare(b.p.name));
    return scored.slice(0, limit).map(s => s.p);
  }

  function filterSimplePool(primaryList, secondaryList, needle, limit = 6) {
    const q = String(needle || '').trim().toLowerCase();
    const pool = mergeNamedPool(primaryList, secondaryList);
    if (!q) return pool.slice(0, limit);
    const scored = [];
    for (const item of pool) {
      const name = String(item.name || '').toLowerCase();
      let score = 0;
      if (name === q) score = 100;
      else if (name.startsWith(q)) score = 80;
      else if (name.includes(q)) score = 50;
      if (score > 0) scored.push({ item, score });
    }
    scored.sort((a, b) => b.score - a.score || (b.item.count || 0) - (a.item.count || 0) || a.item.name.localeCompare(b.item.name));
    return scored.slice(0, limit).map(s => s.item);
  }

  function scheduleLiveSuggestionFetch(query, kind = 'all') {
    const q = String(query || '').trim();
    if (!q || q.length < 1) return;
    const cacheKey = `${kind}:${q.toLowerCase()}`;
    if (state.liveSuggestions.query === cacheKey) return;

    if (state.suggestionDebounceTimer && typeof clearTimeout === 'function') {
      clearTimeout(state.suggestionDebounceTimer);
      state.suggestionDebounceTimer = null;
    }

    const seq = ++state.suggestionFetchSeq;
    const runFetch = async () => {
      try {
        const res = await fetch(
          `/api/chat/suggestions?q=${encodeURIComponent(q)}&kind=${encodeURIComponent(kind)}&limit=8`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (seq !== state.suggestionFetchSeq || !data || !data.ok) return;
        state.liveSuggestions = {
          query: cacheKey,
          performers: Array.isArray(data.performers) ? data.performers : [],
          tags: Array.isArray(data.tags) ? data.tags : [],
          locations: Array.isArray(data.locations) ? data.locations : []
        };
        updateSlashAutocomplete(true);
      } catch (_) {}
    };

    state.suggestionDebounceTimer = setTimeout(runFetch, 90);
  }

  function parseActiveSlashLead(rawVal) {
    const trimmedStart = String(rawVal || '').trimStart();
    if (!trimmedStart.startsWith('/')) return null;
    const lower = trimmedStart.toLowerCase();

    // 1. Check custom user aliases first (longest prefix wins)
    const customAliases = sanitizeClientAliases(state.modules.customAliases)
      .sort((a, b) => b.alias.length - a.alias.length);
    for (const entry of customAliases) {
      const al = entry.alias.toLowerCase();
      if (lower.startsWith(`${al} `) || lower.startsWith(`${al}\t`)) {
        const rest = trimmedStart.slice(entry.alias.length).replace(/^\s+/, '');
        const targetMatch = entry.target.match(/^\/([a-z0-9_-]+)(?:\s+(.*))?$/i);
        if (targetMatch) {
          const targetRest = targetMatch[2] ? `${targetMatch[2]} ${rest}`.trim() : rest;
          return {
            displayPrefix: entry.alias,
            cmdToken: targetMatch[1].toLowerCase(),
            argRaw: targetRest
          };
        }
      }
    }

    // 2. Check multi-word built-in aliases (e.g. "/who is ")
    const list = Array.isArray(state.commands) && state.commands.length ? state.commands : FALLBACK_COMMANDS;
    const multiAliases = [];
    for (const cmd of list) {
      if (!Array.isArray(cmd.aliases)) continue;
      for (const a of cmd.aliases) {
        if (String(a).includes(' ')) {
          multiAliases.push({ alias: String(a).trim(), cmdName: String(cmd.name || '').toLowerCase() });
        }
      }
    }
    multiAliases.sort((a, b) => b.alias.length - a.alias.length);
    for (const ma of multiAliases) {
      const prefix = `/${ma.alias.toLowerCase()}`;
      if (lower === prefix) return null;
      if (lower.startsWith(`${prefix} `) || lower.startsWith(`${prefix}\t`)) {
        return {
          displayPrefix: trimmedStart.slice(0, prefix.length),
          cmdToken: ma.cmdName,
          argRaw: trimmedStart.slice(prefix.length).replace(/^\s+/, '')
        };
      }
    }

    // 3. Standard single-token slash command (skip if user is mid-typing a multi-word alias)
    if (multiAliases.some(ma => `/${ma.alias.toLowerCase()}`.startsWith(lower))) {
      return null;
    }
    const m = trimmedStart.match(/^\/([a-z0-9_-]+)\s+(.*)$/i);
    if (!m) return null;
    return {
      displayPrefix: `/${m[1]}`,
      cmdToken: m[1].toLowerCase(),
      argRaw: m[2]
    };
  }

  function buildArgumentSuggestions(rawVal, skipFetch) {
    const parsedLead = parseActiveSlashLead(rawVal);
    if (!parsedLead) return [];

    const displayPrefix = parsedLead.displayPrefix;
    const cmdToken = parsedLead.cmdToken;
    const argRaw = parsedLead.argRaw;
    const argTrim = argRaw.trim();
    const argLower = argTrim.toLowerCase();
    const perfSing = state.labels?.performerSingular || 'model';
    const perfTitle = perfSing.charAt(0).toUpperCase() + perfSing.slice(1);
    const relPlural = state.labels?.releasePlural || 'sets';

    // 1. /open <destination | model name | map pin <location>>
    if (cmdToken === 'open' || cmdToken === 'go' || cmdToken === 'nav' || cmdToken === 'view') {
      const mapPinTyping = argTrim.match(/^(?:world\s+)?map(?:\s+(?:pin|location|city|country|at|to))?\s*(.*)$/i);
      if (mapPinTyping && /^world\s+map\s|^map\s/i.test(argRaw)) {
        const pinNeedle = String(mapPinTyping[1] || '').trim().toLowerCase();
        const matches = OPEN_MAP_PIN_SUGGESTIONS.filter(name => !pinNeedle || name.toLowerCase().includes(pinNeedle));
        return matches.slice(0, 7).map(name => ({
          id: `vaSlashOpt-open-map-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          kind: 'argument',
          primary: `${displayPrefix} map pin ${name}`,
          secondary: 'Pin',
          category: 'World Map',
          description: `Open World Map focused on ${name}`,
          insertText: `${displayPrefix} map pin ${name}`,
          executeOnEnter: true
        }));
      }

      const explicitPrefixMatch = argTrim.match(/^(model|models|performer|performers|roommate|roommates|pet|pets)\s+(.*)$/i);
      const perfNeedle = explicitPrefixMatch ? explicitPrefixMatch[2].trim() : argTrim;
      const prefixStr = explicitPrefixMatch ? `${explicitPrefixMatch[1]} ` : '';
      if (!skipFetch && perfNeedle.length >= 1) {
        scheduleLiveSuggestionFetch(perfNeedle, 'performers');
      }

      const items = [];
      const perfMatches = filterPerformers(perfNeedle, 5);
      for (const p of perfMatches) {
        const meta = [p.country, p.releaseCount > 0 ? `${p.releaseCount} ${relPlural}` : ''].filter(Boolean).join(' · ');
        items.push({
          id: `vaSlashOpt-open-perf-${p.slug || p.name}`,
          kind: 'argument',
          primary: `${displayPrefix} ${prefixStr}${p.name}`,
          secondary: '',
          category: `${perfTitle} Page`,
          description: meta ? `Open ${p.name}'s ${perfSing} page · ${meta}` : `Open ${p.name}'s ${perfSing} page`,
          insertText: `${displayPrefix} ${prefixStr}${p.name}`,
          executeOnEnter: true
        });
      }

      if (!explicitPrefixMatch) {
        for (const dest of OPEN_DESTINATION_SUGGESTIONS) {
          const valLower = dest.value.trim().toLowerCase();
          const labelLower = dest.label.toLowerCase();
          if (!argLower || valLower.startsWith(argLower) || labelLower.startsWith(argLower) || labelLower.includes(argLower)) {
            items.push({
              id: `vaSlashOpt-open-dest-${valLower}`,
              kind: 'argument',
              primary: `${displayPrefix} ${dest.value.trim()}`,
              secondary: dest.label,
              category: 'View',
              description: dest.desc,
              insertText: `${displayPrefix} ${dest.value}`,
              executeOnEnter: !dest.keepOpen
            });
          }
        }
      }
      return items.slice(0, 7);
    }

    // 2. Performer-targeting commands (including /who and /who is)
    if (['whois', 'who', 'performer', 'bio', 'model', 'releases', 'filmography', 'appearances', 'sets', 'scenes', 'costars', 'workedwith', 'with', 'paired'].includes(cmdToken)) {
      if (!skipFetch && argTrim.length >= 1) scheduleLiveSuggestionFetch(argTrim, 'performers');
      return filterPerformers(argTrim, 6).map(p => ({
        id: `vaSlashOpt-perf-${p.slug || p.name}`,
        kind: 'argument',
        primary: `${displayPrefix} ${p.name}`,
        secondary: p.country || '',
        category: perfTitle,
        description: p.releaseCount > 0 ? `${p.releaseCount} ${relPlural} in ${state.studioName}` : `Catalog ${perfSing}`,
        insertText: `${displayPrefix} ${p.name}`,
        executeOnEnter: true
      }));
    }

    // 3. /collections of <Performer> | tags | locations | years
    if (cmdToken === 'collections' || cmdToken === 'collection') {
      const ofMatch = argTrim.match(/^of\s+(.*)$/i);
      if (ofMatch) {
        const needle = ofMatch[1].trim();
        if (!skipFetch && needle.length >= 1) scheduleLiveSuggestionFetch(needle, 'performers');
        return filterPerformers(needle, 6).map(p => ({
          id: `vaSlashOpt-col-${p.slug || p.name}`,
          kind: 'argument',
          primary: `/${cmdToken} of ${p.name}`,
          secondary: p.country || '',
          category: 'Collections',
          description: `Collections featuring ${p.name}`,
          insertText: `/${cmdToken} of ${p.name}`,
          executeOnEnter: true
        }));
      }
      const opts = [
        { val: 'tags', desc: 'Top tags in this vault' },
        { val: 'locations', desc: 'Top shooting locations' },
        { val: 'years', desc: 'Release distribution by year' },
        { val: 'of ', desc: `Collections featuring a specific ${perfSing}`, keepOpen: true }
      ];
      return opts
        .filter(o => !argLower || o.val.startsWith(argLower))
        .map(o => ({
          id: `vaSlashOpt-col-${o.val.trim()}`,
          kind: 'argument',
          primary: `/${cmdToken} ${o.val.trim()}`,
          secondary: '',
          category: 'Collections',
          description: o.desc,
          insertText: `/${cmdToken} ${o.val}`,
          executeOnEnter: !o.keepOpen
        }));
    }

    // 4. /compare <A> & <B>
    if (cmdToken === 'compare' || cmdToken === 'vs') {
      const sepMatch = argRaw.match(/^(.+?\s+(?:&|and|vs\.?)\s+)(.*)$/i);
      const prefix = sepMatch ? sepMatch[1] : '';
      const needle = sepMatch ? sepMatch[2].trim() : argTrim;
      if (!skipFetch && needle.length >= 1) scheduleLiveSuggestionFetch(needle, 'performers');
      return filterPerformers(needle, 6).map(p => ({
        id: `vaSlashOpt-cmp-${p.slug || p.name}`,
        kind: 'argument',
        primary: `/${cmdToken} ${prefix}${p.name}`,
        secondary: p.country || '',
        category: 'Compare',
        description: sepMatch ? `Compare with ${p.name}` : `Start comparison with ${p.name}`,
        insertText: sepMatch ? `/${cmdToken} ${prefix}${p.name}` : `/${cmdToken} ${p.name} & `,
        executeOnEnter: Boolean(sepMatch)
      }));
    }

    // 5. /theme <name>
    if (cmdToken === 'theme' || cmdToken === 'color') {
      return THEME_SUGGESTIONS
        .filter(t => !argLower || t.value.includes(argLower) || t.label.toLowerCase().includes(argLower))
        .slice(0, 7)
        .map(t => ({
          id: `vaSlashOpt-theme-${t.value.replace(/\s+/g, '-')}`,
          kind: 'argument',
          primary: `/${cmdToken} ${t.value}`,
          secondary: t.label,
          category: 'Theme',
          description: t.desc,
          insertText: `/${cmdToken} ${t.value}`,
          executeOnEnter: true
        }));
    }

    // 6. /mode <engine>
    if (cmdToken === 'mode' || cmdToken === 'engine') {
      return MODE_SUGGESTIONS
        .filter(o => !argLower || o.value.startsWith(argLower) || o.label.toLowerCase().includes(argLower))
        .map(o => ({
          id: `vaSlashOpt-mode-${o.value}`,
          kind: 'argument',
          primary: `/${cmdToken} ${o.value}`,
          secondary: o.label,
          category: 'Engine',
          description: o.desc,
          insertText: `/${cmdToken} ${o.value}`,
          executeOnEnter: true
        }));
    }

    // 7. /tags <filter>
    if (cmdToken === 'tags' || cmdToken === 'tag') {
      if (!skipFetch && argTrim.length >= 1) scheduleLiveSuggestionFetch(argTrim, 'tags');
      return filterSimplePool(state.liveSuggestions.tags, state.suggestionSeed.tags, argTrim, 6).map(t => ({
        id: `vaSlashOpt-tag-${t.name}`,
        kind: 'argument',
        primary: `/${cmdToken} ${t.name}`,
        secondary: t.count > 0 ? `${t.count} ${relPlural}` : '',
        category: 'Tag',
        description: `Browse tag "${t.name}"`,
        insertText: `/${cmdToken} ${t.name}`,
        executeOnEnter: true
      }));
    }

    // 8. /locations <region>
    if (cmdToken === 'locations' || cmdToken === 'places') {
      if (!skipFetch && argTrim.length >= 1) scheduleLiveSuggestionFetch(argTrim, 'locations');
      return filterSimplePool(state.liveSuggestions.locations, state.suggestionSeed.locations, argTrim, 6).map(loc => ({
        id: `vaSlashOpt-loc-${loc.name}`,
        kind: 'argument',
        primary: `${displayPrefix} ${loc.name}`,
        secondary: loc.count > 0 ? `${loc.count} ${relPlural}` : '',
        category: 'Location',
        description: `Browse releases filmed in ${loc.name}`,
        insertText: `${displayPrefix} ${loc.name}`,
        executeOnEnter: true
      }));
    }

    // 9. /voice <speaker>
    if (cmdToken === 'voice' || cmdToken === 'speaker') {
      const voices = Array.isArray(state.ttsVoices) && state.ttsVoices.length ? state.ttsVoices : DEFAULT_TTS_VOICES;
      return voices
        .filter(v => !argLower || v.toLowerCase().includes(argLower))
        .slice(0, 7)
        .map(v => ({
          id: `vaSlashOpt-voice-${v}`,
          kind: 'argument',
          primary: `${displayPrefix} ${v}`,
          secondary: v === state.modules.ttsVoice ? 'Active' : '',
          category: 'Voice',
          description: `Switch Qwen3-TTS speaker to ${v}`,
          insertText: `${displayPrefix} ${v}`,
          executeOnEnter: true
        }));
    }

    return [];
  }

  function buildWriteSuggestions(rawVal, skipFetch) {
    const trimmed = String(rawVal || '').trim();
    if (trimmed.length < 2 || trimmed.startsWith('/')) return [];
    const lower = trimmed.toLowerCase();
    const perfSing = state.labels?.performerSingular || 'model';
    const perfTitle = perfSing.charAt(0).toUpperCase() + perfSing.slice(1);
    const relPlural = state.labels?.releasePlural || 'sets';
    const items = [];
    const seen = new Set();

    const pushUnique = (item) => {
      const key = String(item.insertText || '').toLowerCase();
      if (!key || key === lower || seen.has(key)) return;
      seen.add(key);
      items.push(item);
    };

    // Context-aware natural phrase performer completion: "open Lux", "who is Lux", "bio for Lux", "Generate a performer biography for Lux"
    const phraseMatch = trimmed.match(/^(open|go\s+to|navigate\s+to|who\s+is|tell\s+me\s+about|bio(?:graphy)?\s+(?:for|of)|generate\s+a\s+(?:performer|model|roommate|pet)\s+biography\s+for|co-?stars\s+(?:of|for)|collections\s+(?:of|for))\s+(.+)$/i);
    if (phraseMatch) {
      const lead = phraseMatch[1];
      const needle = phraseMatch[2].trim();
      if (!skipFetch && needle.length >= 1) scheduleLiveSuggestionFetch(needle, 'performers');
      const perfMatches = filterPerformers(needle, 5);
      const isOpenLead = /^(?:open|go\s+to|navigate\s+to)$/i.test(lead);
      for (const p of perfMatches) {
        const fullText = `${lead} ${p.name}`;
        pushUnique({
          id: `vaWriteOpt-perf-${p.slug || p.name}`,
          kind: 'write',
          primary: fullText,
          secondary: p.country || '',
          category: isOpenLead ? `${perfTitle} Page` : perfTitle,
          description: isOpenLead
            ? `Open ${p.name}'s ${perfSing} page`
            : `${p.name}${p.releaseCount > 0 ? ` · ${p.releaseCount} ${relPlural}` : ''}`,
          insertText: fullText,
          executeOnEnter: false
        });
      }
    }

    // Curated natural-language prompt templates
    const promptTemplates = [
      ...state.starterPrompts,
      'Summarize archive tags',
      `Generate a ${perfSing} biography for the top featured ${perfSing}`,
      `Show top-rated ${relPlural} in this vault`,
      `What's upcoming on ${state.studioName}?`,
      'Give me a summary of vault stats',
      'List popular tags and shooting locations',
      `Who are the most featured ${state.labels?.performerPlural || 'models'}?`
    ];

    for (const tpl of promptTemplates) {
      const t = String(tpl || '').trim();
      if (!t || t.startsWith('/')) continue;
      const tl = t.toLowerCase();
      if (tl.startsWith(lower) || (lower.length >= 3 && tl.includes(lower))) {
        pushUnique({
          id: `vaWriteOpt-tpl-${tl.replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`,
          kind: 'write',
          primary: t,
          secondary: '',
          category: 'Suggestion',
          description: 'Press Tab to autocomplete prompt',
          insertText: t,
          executeOnEnter: false
        });
      }
    }

    // Direct performer name typed without /open (e.g., typing "Luxe" suggests opening her page or generating her bio)
    if (!phraseMatch && trimmed.length >= 2) {
      if (!skipFetch) scheduleLiveSuggestionFetch(trimmed, 'performers');
      const directPerfs = filterPerformers(trimmed, 3);
      for (const p of directPerfs) {
        pushUnique({
          id: `vaWriteOpt-open-${p.slug || p.name}`,
          kind: 'write',
          primary: `/open ${p.name}`,
          secondary: p.country || '',
          category: `${perfTitle} Page`,
          description: `Open ${p.name}'s ${perfSing} page${p.releaseCount > 0 ? ` · ${p.releaseCount} ${relPlural}` : ''}`,
          insertText: `/open ${p.name}`,
          executeOnEnter: false
        });
        pushUnique({
          id: `vaWriteOpt-bio-${p.slug || p.name}`,
          kind: 'write',
          primary: `Generate a ${perfSing} biography for ${p.name}`,
          secondary: '',
          category: 'Biography',
          description: `Draft grounded catalog biography for ${p.name}`,
          insertText: `Generate a ${perfSing} biography for ${p.name}`,
          executeOnEnter: false
        });
      }
    }

    return items.slice(0, 6);
  }

  function updateInlineTabHint() {
    if (!els || !els.inlineTabHint || !els.input) return;
    if (!state.slashOpen || state.slashMatches.length === 0) {
      els.inlineTabHint.hidden = true;
      els.inlineTabHint.innerHTML = '';
      return;
    }

    const active = state.slashMatches[state.slashIndex];
    const insertText = String(active?.insertText || '').trim();
    const typed = String(els.input.value || '');
    if (!insertText || insertText.toLowerCase() === typed.trim().toLowerCase()) {
      els.inlineTabHint.hidden = true;
      els.inlineTabHint.innerHTML = '';
      return;
    }

    const typedLower = typed.trimStart().toLowerCase();
    const hasPrefixMatch = typedLower && insertText.toLowerCase().startsWith(typedLower);
    const previewHtml = hasPrefixMatch
      ? `<span class="va-tab-hint-typed">${escapeHtml(insertText.slice(0, typedLower.length))}</span><span class="va-tab-hint-rest">${escapeHtml(insertText.slice(typedLower.length))}</span>`
      : `<span class="va-tab-hint-rest">${escapeHtml(insertText)}</span>`;

    els.inlineTabHint.innerHTML = `
      <span class="va-tab-hint-key">Tab</span>
      <span class="va-tab-hint-text">${previewHtml}</span>
    `;
    els.inlineTabHint.hidden = false;
  }

  function renderSlashMenu() {
    if (!els || !els.slashMenu || !els.input) return;

    if (!state.slashOpen || state.slashMatches.length === 0) {
      els.slashMenu.hidden = true;
      els.slashMenu.innerHTML = '';
      els.input.setAttribute('aria-expanded', 'false');
      els.input.removeAttribute('aria-activedescendant');
      updateInlineTabHint();
      return;
    }

    if (state.slashIndex < 0) state.slashIndex = state.slashMatches.length - 1;
    if (state.slashIndex >= state.slashMatches.length) state.slashIndex = 0;

    const headerTitle = state.slashMode === 'commands'
      ? 'Commands'
      : state.slashMode === 'arguments'
        ? 'Suggestions'
        : 'Write Suggestions';
    const headerHint = state.slashMode === 'write'
      ? '↑↓ Navigate · Tab Autocomplete · Esc Close'
      : '↑↓ Navigate · Tab Fill · Enter Run · Esc Close';

    const rowsHtml = state.slashMatches.map((item, idx) => {
      const isActive = idx === state.slashIndex;
      const optionId = item.id || `vaSlashOpt-${idx}`;
      return `
        <button
          type="button"
          id="${escapeHtml(optionId)}"
          role="option"
          aria-selected="${isActive ? 'true' : 'false'}"
          class="va-slash-row${isActive ? ' is-active' : ''}"
          data-va-slash-idx="${idx}"
        >
          <span class="va-slash-head">
            <span class="va-slash-main">
              <span class="${item.kind === 'write' ? 'va-slash-write' : 'va-slash-cmd'}">${escapeHtml(item.primary || '')}</span>
              ${item.secondary ? `<span class="va-slash-args">${escapeHtml(item.secondary)}</span>` : ''}
            </span>
            <span class="va-slash-cat">${escapeHtml(item.category || 'Suggestion')}</span>
          </span>
          ${item.description ? `<span class="va-slash-desc">${escapeHtml(item.description)}</span>` : ''}
          ${isActive && item.example ? `<span class="va-slash-ex">e.g. ${escapeHtml(item.example)}</span>` : ''}
        </button>
      `;
    }).join('');

    els.slashMenu.innerHTML = `
      <div class="va-slash-header">
        <span>${escapeHtml(headerTitle)}</span>
        <span class="va-slash-hint">${escapeHtml(headerHint)}</span>
      </div>
      <div class="va-slash-list">${rowsHtml}</div>
    `;
    els.slashMenu.hidden = false;
    els.input.setAttribute('aria-expanded', 'true');
    const activeItem = state.slashMatches[state.slashIndex];
    if (activeItem) {
      els.input.setAttribute('aria-activedescendant', activeItem.id || `vaSlashOpt-${state.slashIndex}`);
      const activeEl = els.slashMenu.querySelector('.va-slash-row.is-active');
      if (activeEl && typeof activeEl.scrollIntoView === 'function') {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
    updateInlineTabHint();
  }

  function updateSlashAutocomplete(skipFetch = false) {
    if (!els || !els.input) return;
    const val = els.input.value;
    state.slashNavigated = false;

    const activeLead = parseActiveSlashLead(val);
    if (activeLead) {
      const argMatches = buildArgumentSuggestions(val, skipFetch);
      state.slashMode = 'arguments';
      state.slashMatches = argMatches;
      state.slashOpen = argMatches.length > 0;
      state.slashIndex = 0;
    } else if (/^\s*\/[^\n]*$/.test(val)) {
      const matches = matchCommands(val).map(cmd => {
        const argHint = String(cmd.syntax || `/${cmd.name}`)
          .replace(new RegExp(`^/${cmd.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*`, 'i'), '')
          .trim();
        return {
          id: `vaSlashOpt-${String(cmd.name).replace(/\s+/g, '-')}`,
          kind: 'command',
          cmd,
          primary: `/${cmd.name}`,
          secondary: argHint,
          category: cmd.category || 'Command',
          description: cmd.description || '',
          example: cmd.example || '',
          insertText: cmd.requiresArg ? `/${cmd.name} ` : `/${cmd.name}`,
          executeOnEnter: !cmd.requiresArg
        };
      });
      state.slashMode = 'commands';
      state.slashMatches = matches;
      state.slashOpen = matches.length > 0;
      state.slashIndex = 0;
    } else if (val.trim().length >= 2) {
      const writeMatches = buildWriteSuggestions(val, skipFetch);
      state.slashMode = 'write';
      state.slashMatches = writeMatches;
      state.slashOpen = writeMatches.length > 0;
      state.slashIndex = 0;
    } else {
      state.slashMode = 'commands';
      state.slashOpen = false;
      state.slashMatches = [];
      state.slashIndex = 0;
    }
    renderSlashMenu();
  }

  function dismissSlashMenu() {
    state.slashOpen = false;
    state.slashMatches = [];
    state.slashIndex = 0;
    state.slashNavigated = false;
    renderSlashMenu();
  }

  function applySlashSelection(item, executeIfReady) {
    if (!item || !els || !els.input) return;

    dismissSlashMenu();

    const nextText = String(item.insertText || '').length > 0
      ? String(item.insertText)
      : (item.cmd ? (item.cmd.requiresArg ? `/${item.cmd.name} ` : `/${item.cmd.name}`) : '');

    if (executeIfReady && item.executeOnEnter && nextText.trim()) {
      sendMessage(nextText.trim());
      return;
    }

    els.input.value = nextText;
    els.input.style.height = 'auto';
    els.input.style.height = `${Math.min(112, els.input.scrollHeight)}px`;
    els.input.focus();
    if (typeof els.input.setSelectionRange === 'function') {
      els.input.setSelectionRange(nextText.length, nextText.length);
    }
  }

  function mountUi() {
    if (document.getElementById('vaDrawer')) return;

    const launcher = document.createElement('button');
    launcher.id = 'vaLauncher';
    launcher.type = 'button';
    launcher.className = 'va-launcher';
    launcher.setAttribute('aria-label', 'Open Archive Assistant');
    launcher.setAttribute('aria-controls', 'vaDrawer');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.innerHTML = `
      <span class="va-launcher-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
      </span>
      <span class="va-launcher-label">Assistant</span>
      <span class="va-launcher-kbd">⌘J</span>
    `;

    const backdrop = document.createElement('div');
    backdrop.id = 'vaBackdrop';
    backdrop.className = 'va-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');

    const drawer = document.createElement('aside');
    drawer.id = 'vaDrawer';
    drawer.className = 'va-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', 'Archive Assistant');
    drawer.innerHTML = `
      <div class="va-header">
        <div class="va-header-row">
          <div class="va-title-wrap">
            <h2 class="va-title">Archive Assistant</h2>
            <p class="va-subtitle" id="vaStudioSubtitle"></p>
          </div>
          <div class="va-header-actions">
            <button type="button" class="va-icon-btn" id="vaCmdBtn" title="Browse slash commands">/ Cmds</button>
            <button type="button" class="va-icon-btn" id="vaSettingsBtn" title="Toggle chat bot modules & options">⚙️ Options</button>
            <button type="button" class="va-icon-btn" id="vaClearBtn" title="Clear conversation">Clear</button>
            <button type="button" class="va-icon-btn" id="vaCloseBtn" aria-label="Close Archive Assistant" title="Close (Esc)">✕</button>
          </div>
        </div>
        <div class="va-mode-switch" role="group" aria-label="Assistant engine">
          <button type="button" class="va-mode-btn" id="vaModeGemini" data-engine="gemini" aria-pressed="true">Gemini AI</button>
          <button type="button" class="va-mode-btn" id="vaModeOffline" data-engine="offline" aria-pressed="false">Offline Catalog</button>
          <button type="button" class="va-mode-btn" id="vaModeOllama" data-engine="ollama" aria-pressed="false">Ollama Local</button>
        </div>
        <div class="va-mode-note" id="vaModeNote"></div>
        <div id="vaModulesPanel" class="va-modules-panel" hidden>
          <div class="va-modules-head">
            <span>Assistant Settings</span>
            <button type="button" class="va-icon-btn" id="vaModulesCloseBtn" aria-label="Close options">✕</button>
          </div>
          <div class="va-settings-tabs" role="tablist" aria-label="Assistant settings sections">
            <button type="button" role="tab" id="vaSettingsTabGeneral" class="va-settings-tab is-active" data-settings-tab="general" aria-selected="true" aria-controls="vaSettingsGeneralPane">General</button>
            <button type="button" role="tab" id="vaSettingsTabOllama" class="va-settings-tab" data-settings-tab="ollama" aria-selected="false" aria-controls="vaOllamaSettingsPanel">Ollama</button>
            <button type="button" role="tab" id="vaSettingsTabTts" class="va-settings-tab" data-settings-tab="tts" aria-selected="false" aria-controls="vaTtsSettingsPanel">Local TTS</button>
            <button type="button" role="tab" id="vaSettingsTabAliases" class="va-settings-tab" data-settings-tab="aliases" aria-selected="false" aria-controls="vaAliasesSettingsPanel">Aliases</button>
            <button type="button" role="tab" id="vaSettingsTabChips" class="va-settings-tab" data-settings-tab="chips" aria-selected="false" aria-controls="vaChipsSettingsPanel">Chips</button>
          </div>
          <div id="vaSettingsGeneralPane" class="va-modules-body" role="tabpanel" aria-labelledby="vaSettingsTabGeneral">
            <label class="va-module-row">
              <span class="va-module-label">Assistant Persona</span>
              <select id="vaPersonaSelect" class="va-select">
                <option value="curator"${state.modules.persona === 'curator' ? ' selected' : ''}>Archive Curator</option>
                <option value="expert"${state.modules.persona === 'expert' ? ' selected' : ''}>Archival Expert</option>
                <option value="playful"${state.modules.persona === 'playful' ? ' selected' : ''}>Vault Companion</option>
                <option value="concise"${state.modules.persona === 'concise' ? ' selected' : ''}>Concise Assistant</option>
              </select>
            </label>
            <label class="va-module-row">
              <span class="va-module-label">Catalog Grounding</span>
              <input type="checkbox" id="vaGroundingToggle"${state.modules.groundingEnabled ? ' checked' : ''}>
            </label>
            <label class="va-module-row">
              <span class="va-module-label">Response Streaming</span>
              <input type="checkbox" id="vaStreamingToggle"${state.modules.streamingEnabled ? ' checked' : ''}>
            </label>
            <label class="va-module-row">
              <span class="va-module-label">Safety Safeguards</span>
              <select id="vaSafetySelect" class="va-select">
                <option value="standard"${state.modules.safetyFilterLevel === 'standard' ? ' selected' : ''}>Standard</option>
                <option value="strict"${state.modules.safetyFilterLevel === 'strict' ? ' selected' : ''}>Strict Safeguards</option>
                <option value="relaxed"${state.modules.safetyFilterLevel === 'relaxed' ? ' selected' : ''}>Relaxed</option>
              </select>
            </label>
          </div>
          <div id="vaOllamaSettingsPanel" class="va-ollama-panel" role="tabpanel" aria-labelledby="vaSettingsTabOllama" hidden>
            <div class="va-ollama-field">
              <label class="va-module-label" for="vaOllamaEndpointInput">Ollama Daemon Endpoint</label>
              <div class="va-ollama-endpoint-row">
                <input
                  type="url"
                  id="vaOllamaEndpointInput"
                  class="va-text-input"
                  placeholder="http://localhost:11434"
                  spellcheck="false"
                  value="${escapeHtml(state.modules.ollamaEndpoint || DEFAULT_OLLAMA_CONFIG.ollamaEndpoint)}"
                >
                <button type="button" id="vaOllamaTestBtn" class="va-ollama-btn" title="Probe local Ollama daemon and load installed models">Test</button>
              </div>
              <div id="vaOllamaStatusText" class="va-ollama-status" aria-live="polite">Localhost daemon · Click Test to load installed models</div>
            </div>

            <div class="va-ollama-field">
              <label class="va-module-label" for="vaOllamaModelSelect">Model Selection</label>
              <select id="vaOllamaModelSelect" class="va-select va-select--full" aria-label="Select Ollama model"></select>
              <input
                type="text"
                id="vaOllamaModelInput"
                class="va-text-input"
                placeholder="Custom model tag (e.g. llama3, mistral, qwen2.5)"
                spellcheck="false"
                aria-label="Custom Ollama model tag"
                value="${escapeHtml(state.modules.ollamaModel || DEFAULT_OLLAMA_CONFIG.ollamaModel)}"
              >
            </div>

            <div class="va-ollama-field">
              <div class="va-slider-head">
                <label class="va-module-label" for="vaOllamaTemperatureSlider">Temperature</label>
                <span id="vaOllamaTemperatureValue" class="va-slider-val">${state.modules.ollamaTemperature.toFixed(2)} · ${describeTemperature(state.modules.ollamaTemperature)}</span>
              </div>
              <input
                type="range"
                id="vaOllamaTemperatureSlider"
                class="va-range"
                min="0"
                max="2"
                step="0.05"
                value="${state.modules.ollamaTemperature}"
              >
              <div class="va-slider-scale" aria-hidden="true">
                <span>0.0 Precise</span>
                <span>0.7 Balanced</span>
                <span>2.0 Creative</span>
              </div>
            </div>

            <div class="va-ollama-field">
              <div class="va-slider-head">
                <label class="va-module-label" for="vaOllamaTopPSlider">Top-P Sampling</label>
                <span id="vaOllamaTopPValue" class="va-slider-val">${state.modules.ollamaTopP.toFixed(2)}</span>
              </div>
              <input
                type="range"
                id="vaOllamaTopPSlider"
                class="va-range"
                min="0.1"
                max="1"
                step="0.05"
                value="${state.modules.ollamaTopP}"
              >
              <div class="va-slider-scale" aria-hidden="true">
                <span>0.10 Focused</span>
                <span>0.55</span>
                <span>1.00 Full</span>
              </div>
            </div>

            <div class="va-ollama-foot">
              <span id="vaOllamaSummaryText" class="va-ollama-summary"></span>
              <button type="button" id="vaOllamaResetBtn" class="va-ollama-btn">Reset Defaults</button>
            </div>
          </div>
          <div id="vaTtsSettingsPanel" class="va-ollama-panel" role="tabpanel" aria-labelledby="vaSettingsTabTts" hidden>
            <div class="va-ollama-field">
              <label class="va-module-label" for="vaTtsEndpointInput">Local Qwen3-TTS Endpoint</label>
              <div class="va-ollama-endpoint-row">
                <input
                  type="url"
                  id="vaTtsEndpointInput"
                  class="va-text-input"
                  placeholder="http://localhost:8880"
                  spellcheck="false"
                  value="${escapeHtml(state.modules.ttsEndpoint || DEFAULT_TTS_CONFIG.ttsEndpoint)}"
                >
                <button type="button" id="vaTtsTestBtn" class="va-ollama-btn" title="Probe local Qwen3-TTS server">Test</button>
              </div>
              <div id="vaTtsStatusText" class="va-ollama-status" aria-live="polite">Local OpenAI-compatible /v1/audio/speech (vLLM-Omni / FastAPI)</div>
            </div>

            <div class="va-ollama-field">
              <label class="va-module-label" for="vaTtsModelSelect">Qwen3-TTS Model</label>
              <select id="vaTtsModelSelect" class="va-select va-select--full" aria-label="Select Local Qwen3-TTS model"></select>
              <input
                type="text"
                id="vaTtsModelInput"
                class="va-text-input"
                placeholder="Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice"
                spellcheck="false"
                aria-label="Custom Qwen3-TTS model tag"
                value="${escapeHtml(state.modules.ttsModel || DEFAULT_TTS_CONFIG.ttsModel)}"
              >
            </div>

            <div class="va-tts-grid">
              <div class="va-ollama-field">
                <label class="va-module-label" for="vaTtsVoiceSelect">Speaker / Voice</label>
                <select id="vaTtsVoiceSelect" class="va-select va-select--full" aria-label="Select Qwen3-TTS speaker"></select>
              </div>
              <div class="va-ollama-field">
                <label class="va-module-label" for="vaTtsLanguageSelect">Language</label>
                <select id="vaTtsLanguageSelect" class="va-select va-select--full" aria-label="Select TTS language"></select>
              </div>
            </div>

            <div class="va-ollama-field">
              <label class="va-module-label" for="vaTtsVoiceInput">Custom Speaker Name (Optional)</label>
              <input
                type="text"
                id="vaTtsVoiceInput"
                class="va-text-input"
                placeholder="Vivian, Serena, Ryan, or custom voice"
                spellcheck="false"
                value="${escapeHtml(state.modules.ttsVoice || DEFAULT_TTS_CONFIG.ttsVoice)}"
              >
            </div>

            <div class="va-ollama-field">
              <div class="va-slider-head">
                <label class="va-module-label" for="vaTtsSpeedSlider">Speech Speed</label>
                <span id="vaTtsSpeedValue" class="va-slider-val">${clampSettingFloat(state.modules.ttsSpeed, 0.5, 2.0, DEFAULT_TTS_CONFIG.ttsSpeed).toFixed(2)}x</span>
              </div>
              <input
                type="range"
                id="vaTtsSpeedSlider"
                class="va-range"
                min="0.5"
                max="2"
                step="0.05"
                value="${clampSettingFloat(state.modules.ttsSpeed, 0.5, 2.0, DEFAULT_TTS_CONFIG.ttsSpeed)}"
              >
              <div class="va-slider-scale" aria-hidden="true">
                <span>0.5x Slow</span>
                <span>1.0x Normal</span>
                <span>2.0x Fast</span>
              </div>
            </div>

            <div class="va-ollama-field">
              <label class="va-module-label" for="vaTtsInstructionsInput">Style / Tone Instructions</label>
              <input
                type="text"
                id="vaTtsInstructionsInput"
                class="va-text-input"
                placeholder="e.g. Warm, calm studio narrator"
                value="${escapeHtml(state.modules.ttsInstructions || '')}"
              >
            </div>

            <label class="va-module-row">
              <span class="va-module-label">Auto-Read Assistant Replies</span>
              <input type="checkbox" id="vaTtsAutoReadToggle"${state.modules.ttsAutoRead ? ' checked' : ''}>
            </label>
            <label class="va-module-row">
              <span class="va-module-label">Browser Voice Fallback (If Local TTS Offline)</span>
              <input type="checkbox" id="vaTtsBrowserFallbackToggle"${state.modules.ttsBrowserFallback ? ' checked' : ''}>
            </label>

            <div class="va-ollama-foot">
              <button type="button" id="vaTtsSpeakTestBtn" class="va-ollama-btn">Test Voice</button>
              <button type="button" id="vaTtsResetBtn" class="va-ollama-btn">Reset Defaults</button>
            </div>
          </div>
          <div id="vaAliasesSettingsPanel" class="va-ollama-panel" role="tabpanel" aria-labelledby="vaSettingsTabAliases" hidden>
            <div class="va-ollama-field">
              <label class="va-module-label" for="vaAliasFromInput">Add Custom Command Alias</label>
              <div class="va-alias-form">
                <input
                  type="text"
                  id="vaAliasFromInput"
                  class="va-text-input"
                  placeholder="Shortcut (e.g. /m, /who is, /bio)"
                  spellcheck="false"
                  aria-label="Alias shortcut"
                >
                <input
                  type="text"
                  id="vaAliasToInput"
                  class="va-text-input"
                  placeholder="Expands to (e.g. /open, /whois, Summarize archive tags)"
                  spellcheck="false"
                  aria-label="Alias target command or prompt"
                >
                <button type="button" id="vaAliasAddBtn" class="va-ollama-btn">Add Alias</button>
              </div>
              <div id="vaAliasStatusText" class="va-ollama-status" aria-live="polite">Custom shortcuts expand automatically and appear in / autocomplete.</div>
            </div>

            <div class="va-ollama-field">
              <div class="va-slider-head">
                <span class="va-module-label">Your Custom Aliases</span>
                <button type="button" id="vaAliasesResetBtn" class="va-link-btn">Clear All</button>
              </div>
              <div id="vaAliasesList" class="va-alias-list"></div>
            </div>

            <div class="va-ollama-field">
              <span class="va-module-label">Built-In Aliases</span>
              <div id="vaBuiltinAliasesList" class="va-alias-builtin-list"></div>
            </div>
          </div>
          <div id="vaChipsSettingsPanel" class="va-ollama-panel" role="tabpanel" aria-labelledby="vaSettingsTabChips" hidden>
            <div class="va-ollama-field">
              <label class="va-module-label" for="vaChipLabelInput">Add Custom Quick Chip</label>
              <div class="va-chip-form">
                <input
                  type="text"
                  id="vaChipLabelInput"
                  class="va-text-input"
                  maxlength="28"
                  placeholder="Label (e.g. Czech 2025, Bio Notes)"
                  spellcheck="false"
                  aria-label="Custom chip label"
                >
                <input
                  type="text"
                  id="vaChipPromptInput"
                  class="va-text-input"
                  maxlength="240"
                  placeholder="Prompt or /command (use {performer} on model pages)"
                  spellcheck="false"
                  aria-label="Custom chip prompt or command"
                >
                <div class="va-chip-form-row">
                  <select id="vaChipScopeSelect" class="va-select va-select--full" aria-label="Custom chip visibility scope">
                    <option value="always">All pages</option>
                    <option value="performer">Performer pages only</option>
                  </select>
                  <button type="button" id="vaChipAddBtn" class="va-ollama-btn">Add Chip</button>
                </div>
              </div>
              <div id="vaChipStatusText" class="va-ollama-status" aria-live="polite">Click any chip to send immediately · Shift-click to edit before sending.</div>
            </div>

            <div class="va-ollama-field">
              <div class="va-slider-head">
                <span class="va-module-label">Your Custom Chips</span>
                <button type="button" id="vaChipsResetBtn" class="va-link-btn">Reset Defaults</button>
              </div>
              <div id="vaChipsCustomList" class="va-alias-list"></div>
            </div>

            <div class="va-ollama-field">
              <span class="va-module-label">Built-In Presets</span>
              <div id="vaChipsPresetsList" class="va-chip-presets-list"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="va-messages" id="vaMessages" role="log" aria-live="polite"></div>

      <div class="va-composer-wrap">
        <div
          id="vaSlashMenu"
          class="va-slash-menu"
          role="listbox"
          aria-label="Assistant slash commands"
          hidden
        ></div>
        <div id="vaQuickActions" class="va-quick-actions" role="toolbar" aria-label="Quick assistant prompts">
          <button
            type="button"
            id="vaQuickTagSummaryBtn"
            class="va-quick-chip"
            data-va-quick-action="summarize-tags"
            title="Summarize archive tags and top catalog categories · Shift-click to edit"
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
              <line x1="7" y1="7" x2="7.01" y2="7"></line>
            </svg>
            <span class="va-quick-chip-label">Summarize Tags</span>
          </button>
          <button
            type="button"
            id="vaQuickPerformerBioBtn"
            class="va-quick-chip"
            data-va-quick-action="performer-bio"
            title="Generate a biography for the current or top featured performer"
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
            <span class="va-quick-chip-label">Performer Bio</span>
          </button>
        </div>
        <button
          type="button"
          id="vaInlineTabHint"
          class="va-inline-tab-hint"
          aria-label="Autocomplete suggestion with Tab"
          hidden
        ></button>
        <form class="va-composer" id="vaComposer">
          <textarea
            id="vaInput"
            class="va-input"
            rows="1"
            maxlength="800"
            role="combobox"
            aria-autocomplete="list"
            aria-controls="vaSlashMenu"
            aria-expanded="false"
            placeholder="Ask, type /open Model Name, or Tab to autocomplete..."
            aria-label="Message Archive Assistant"
          ></textarea>
          <button type="button" class="va-voice-btn" id="vaVoiceBtn" title="Voice Dictation (Speech-to-Text)"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v1a7 7 0 0 1-14 0v-1"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg></button>
          <button type="submit" class="va-send-btn" id="vaSendBtn">Send</button>
        </form>
      </div>
    `;

    document.body.appendChild(launcher);
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    els = {
      launcher,
      backdrop,
      drawer,
      subtitle: drawer.querySelector('#vaStudioSubtitle'),
      cmdBtn: drawer.querySelector('#vaCmdBtn'),
      settingsBtn: drawer.querySelector('#vaSettingsBtn'),
      modulesPanel: drawer.querySelector('#vaModulesPanel'),
      modulesCloseBtn: drawer.querySelector('#vaModulesCloseBtn'),
      settingsTabGeneral: drawer.querySelector('#vaSettingsTabGeneral'),
      settingsTabOllama: drawer.querySelector('#vaSettingsTabOllama'),
      settingsTabTts: drawer.querySelector('#vaSettingsTabTts'),
      settingsTabAliases: drawer.querySelector('#vaSettingsTabAliases'),
      settingsTabChips: drawer.querySelector('#vaSettingsTabChips'),
      settingsGeneralPane: drawer.querySelector('#vaSettingsGeneralPane'),
      ollamaSettingsPanel: drawer.querySelector('#vaOllamaSettingsPanel'),
      ttsSettingsPanel: drawer.querySelector('#vaTtsSettingsPanel'),
      aliasesSettingsPanel: drawer.querySelector('#vaAliasesSettingsPanel'),
      chipsSettingsPanel: drawer.querySelector('#vaChipsSettingsPanel'),
      personaSelect: drawer.querySelector('#vaPersonaSelect'),
      groundingToggle: drawer.querySelector('#vaGroundingToggle'),
      streamingToggle: drawer.querySelector('#vaStreamingToggle'),
      safetySelect: drawer.querySelector('#vaSafetySelect'),
      ollamaEndpointInput: drawer.querySelector('#vaOllamaEndpointInput'),
      ollamaTestBtn: drawer.querySelector('#vaOllamaTestBtn'),
      ollamaStatusText: drawer.querySelector('#vaOllamaStatusText'),
      ollamaModelSelect: drawer.querySelector('#vaOllamaModelSelect'),
      ollamaModelInput: drawer.querySelector('#vaOllamaModelInput'),
      ollamaTemperatureSlider: drawer.querySelector('#vaOllamaTemperatureSlider'),
      ollamaTemperatureValue: drawer.querySelector('#vaOllamaTemperatureValue'),
      ollamaTopPSlider: drawer.querySelector('#vaOllamaTopPSlider'),
      ollamaTopPValue: drawer.querySelector('#vaOllamaTopPValue'),
      ollamaSummaryText: drawer.querySelector('#vaOllamaSummaryText'),
      ollamaResetBtn: drawer.querySelector('#vaOllamaResetBtn'),
      ttsEndpointInput: drawer.querySelector('#vaTtsEndpointInput'),
      ttsTestBtn: drawer.querySelector('#vaTtsTestBtn'),
      ttsStatusText: drawer.querySelector('#vaTtsStatusText'),
      ttsModelSelect: drawer.querySelector('#vaTtsModelSelect'),
      ttsModelInput: drawer.querySelector('#vaTtsModelInput'),
      ttsVoiceSelect: drawer.querySelector('#vaTtsVoiceSelect'),
      ttsVoiceInput: drawer.querySelector('#vaTtsVoiceInput'),
      ttsLanguageSelect: drawer.querySelector('#vaTtsLanguageSelect'),
      ttsSpeedSlider: drawer.querySelector('#vaTtsSpeedSlider'),
      ttsSpeedValue: drawer.querySelector('#vaTtsSpeedValue'),
      ttsInstructionsInput: drawer.querySelector('#vaTtsInstructionsInput'),
      ttsAutoReadToggle: drawer.querySelector('#vaTtsAutoReadToggle'),
      ttsBrowserFallbackToggle: drawer.querySelector('#vaTtsBrowserFallbackToggle'),
      ttsSpeakTestBtn: drawer.querySelector('#vaTtsSpeakTestBtn'),
      ttsResetBtn: drawer.querySelector('#vaTtsResetBtn'),
      aliasFromInput: drawer.querySelector('#vaAliasFromInput'),
      aliasToInput: drawer.querySelector('#vaAliasToInput'),
      aliasAddBtn: drawer.querySelector('#vaAliasAddBtn'),
      aliasStatusText: drawer.querySelector('#vaAliasStatusText'),
      aliasesList: drawer.querySelector('#vaAliasesList'),
      aliasesResetBtn: drawer.querySelector('#vaAliasesResetBtn'),
      builtinAliasesList: drawer.querySelector('#vaBuiltinAliasesList'),
      chipLabelInput: drawer.querySelector('#vaChipLabelInput'),
      chipPromptInput: drawer.querySelector('#vaChipPromptInput'),
      chipScopeSelect: drawer.querySelector('#vaChipScopeSelect'),
      chipAddBtn: drawer.querySelector('#vaChipAddBtn'),
      chipStatusText: drawer.querySelector('#vaChipStatusText'),
      chipsCustomList: drawer.querySelector('#vaChipsCustomList'),
      chipsPresetsList: drawer.querySelector('#vaChipsPresetsList'),
      chipsResetBtn: drawer.querySelector('#vaChipsResetBtn'),
      clearBtn: drawer.querySelector('#vaClearBtn'),
      closeBtn: drawer.querySelector('#vaCloseBtn'),
      modeGemini: drawer.querySelector('#vaModeGemini'),
      modeOffline: drawer.querySelector('#vaModeOffline'),
      modeOllama: drawer.querySelector('#vaModeOllama'),
      modeNote: drawer.querySelector('#vaModeNote'),
      messages: drawer.querySelector('#vaMessages'),
      slashMenu: drawer.querySelector('#vaSlashMenu'),
      inlineTabHint: drawer.querySelector('#vaInlineTabHint'),
      quickActions: drawer.querySelector('#vaQuickActions'),
      quickTagSummaryBtn: drawer.querySelector('#vaQuickTagSummaryBtn'),
      quickPerformerBioBtn: drawer.querySelector('#vaQuickPerformerBioBtn'),
      composer: drawer.querySelector('#vaComposer'),
      input: drawer.querySelector('#vaInput'),
      sendBtn: drawer.querySelector('#vaSendBtn'),
      voiceBtn: drawer.querySelector('#vaVoiceBtn')
    };

    launcher.addEventListener('click', toggle);
    backdrop.addEventListener('click', close);
    els.closeBtn.addEventListener('click', close);
    els.clearBtn.addEventListener('click', clearHistory);
    els.voiceBtn?.addEventListener('click', toggleVoiceDictation);
    els.settingsBtn.addEventListener('click', () => {
      state.modulesPanelOpen = !state.modulesPanelOpen;
      els.modulesPanel.hidden = !state.modulesPanelOpen;
      if (state.modulesPanelOpen) {
        const preferredTab = (state.settingsTab === 'general' && state.mode === 'ollama')
          ? 'ollama'
          : state.settingsTab;
        setSettingsTab(preferredTab);
        syncModulesUi();
      }
    });
    els.modulesCloseBtn.addEventListener('click', () => {
      state.modulesPanelOpen = false;
      els.modulesPanel.hidden = true;
    });
    els.settingsTabGeneral?.addEventListener('click', () => setSettingsTab('general'));
    els.settingsTabOllama?.addEventListener('click', () => setSettingsTab('ollama'));
    els.settingsTabTts?.addEventListener('click', () => setSettingsTab('tts'));
    els.settingsTabAliases?.addEventListener('click', () => setSettingsTab('aliases'));
    els.settingsTabChips?.addEventListener('click', () => setSettingsTab('chips'));

    els.personaSelect.addEventListener('change', () => {
      state.modules.persona = els.personaSelect.value;
      saveModules();
    });
    els.groundingToggle.addEventListener('change', () => {
      state.modules.groundingEnabled = els.groundingToggle.checked;
      saveModules();
    });
    els.streamingToggle.addEventListener('change', () => {
      state.modules.streamingEnabled = els.streamingToggle.checked;
      saveModules();
    });
    els.safetySelect.addEventListener('change', () => {
      state.modules.safetyFilterLevel = els.safetySelect.value;
      saveModules();
    });
    els.ollamaEndpointInput?.addEventListener('input', () => {
      state.modules.ollamaEndpoint = els.ollamaEndpointInput.value.trim();
      saveModules();
      updateOllamaSummary();
    });
    els.ollamaModelSelect?.addEventListener('change', () => {
      const picked = els.ollamaModelSelect.value;
      if (picked && picked !== '__custom__') {
        state.modules.ollamaModel = picked;
        if (els.ollamaModelInput) els.ollamaModelInput.value = picked;
        saveModules();
        updateOllamaSummary();
        updateHeaderUi();
      } else if (picked === '__custom__' && els.ollamaModelInput) {
        els.ollamaModelInput.focus();
      }
    });
    els.ollamaModelInput?.addEventListener('input', () => {
      const nextModel = els.ollamaModelInput.value.trim();
      state.modules.ollamaModel = nextModel || DEFAULT_OLLAMA_CONFIG.ollamaModel;
      saveModules();
      renderOllamaModelSelect();
      updateOllamaSummary();
      updateHeaderUi();
    });
    els.ollamaTemperatureSlider?.addEventListener('input', () => {
      const temp = clampSettingFloat(els.ollamaTemperatureSlider.value, 0, 2, DEFAULT_OLLAMA_CONFIG.ollamaTemperature);
      state.modules.ollamaTemperature = temp;
      saveModules();
      updateOllamaSummary();
      updateHeaderUi();
    });
    els.ollamaTopPSlider?.addEventListener('input', () => {
      const topP = clampSettingFloat(els.ollamaTopPSlider.value, 0.1, 1, DEFAULT_OLLAMA_CONFIG.ollamaTopP);
      state.modules.ollamaTopP = topP;
      saveModules();
      updateOllamaSummary();
    });
    els.ollamaTestBtn?.addEventListener('click', () => {
      probeOllamaModels();
    });
    els.ollamaResetBtn?.addEventListener('click', () => {
      state.modules.ollamaEndpoint = DEFAULT_OLLAMA_CONFIG.ollamaEndpoint;
      state.modules.ollamaModel = DEFAULT_OLLAMA_CONFIG.ollamaModel;
      state.modules.ollamaTemperature = DEFAULT_OLLAMA_CONFIG.ollamaTemperature;
      state.modules.ollamaTopP = DEFAULT_OLLAMA_CONFIG.ollamaTopP;
      state.ollamaProbeState = 'idle';
      state.ollamaProbeStatus = 'Reset to local defaults';
      saveModules();
      syncModulesUi();
      updateHeaderUi();
    });

    // Local Qwen3-TTS Settings Listeners
    els.ttsEndpointInput?.addEventListener('input', () => {
      state.modules.ttsEndpoint = els.ttsEndpointInput.value.trim();
      saveModules();
      updateTtsSummary();
    });
    els.ttsTestBtn?.addEventListener('click', () => {
      probeTtsServer();
    });
    els.ttsModelSelect?.addEventListener('change', () => {
      const picked = els.ttsModelSelect.value;
      if (picked && picked !== '__custom__') {
        state.modules.ttsModel = picked;
        if (els.ttsModelInput) els.ttsModelInput.value = picked;
        saveModules();
        updateTtsSummary();
      } else if (picked === '__custom__' && els.ttsModelInput) {
        els.ttsModelInput.focus();
      }
    });
    els.ttsModelInput?.addEventListener('input', () => {
      state.modules.ttsModel = els.ttsModelInput.value.trim() || DEFAULT_TTS_CONFIG.ttsModel;
      saveModules();
      renderTtsSelects();
      updateTtsSummary();
    });
    els.ttsVoiceSelect?.addEventListener('change', () => {
      const picked = els.ttsVoiceSelect.value;
      if (picked && picked !== '__custom__') {
        state.modules.ttsVoice = picked;
        if (els.ttsVoiceInput) els.ttsVoiceInput.value = picked;
        saveModules();
        updateTtsSummary();
      } else if (picked === '__custom__' && els.ttsVoiceInput) {
        els.ttsVoiceInput.focus();
      }
    });
    els.ttsVoiceInput?.addEventListener('input', () => {
      state.modules.ttsVoice = els.ttsVoiceInput.value.trim() || DEFAULT_TTS_CONFIG.ttsVoice;
      saveModules();
      renderTtsSelects();
      updateTtsSummary();
    });
    els.ttsLanguageSelect?.addEventListener('change', () => {
      state.modules.ttsLanguage = els.ttsLanguageSelect.value || DEFAULT_TTS_CONFIG.ttsLanguage;
      saveModules();
      updateTtsSummary();
    });
    els.ttsSpeedSlider?.addEventListener('input', () => {
      state.modules.ttsSpeed = clampSettingFloat(els.ttsSpeedSlider.value, 0.5, 2.0, DEFAULT_TTS_CONFIG.ttsSpeed);
      saveModules();
      updateTtsSummary();
    });
    els.ttsInstructionsInput?.addEventListener('input', () => {
      state.modules.ttsInstructions = els.ttsInstructionsInput.value.trim().slice(0, 240);
      saveModules();
    });
    els.ttsAutoReadToggle?.addEventListener('change', () => {
      state.modules.ttsAutoRead = Boolean(els.ttsAutoReadToggle.checked);
      saveModules();
    });
    els.ttsBrowserFallbackToggle?.addEventListener('change', () => {
      state.modules.ttsBrowserFallback = Boolean(els.ttsBrowserFallbackToggle.checked);
      saveModules();
    });
    els.ttsSpeakTestBtn?.addEventListener('click', () => {
      const voice = state.modules.ttsVoice || DEFAULT_TTS_CONFIG.ttsVoice;
      speakText(`Archive Assistant voice check using ${voice}.`, -1);
    });
    els.ttsResetBtn?.addEventListener('click', () => {
      stopSpeaking();
      state.modules.ttsEndpoint = DEFAULT_TTS_CONFIG.ttsEndpoint;
      state.modules.ttsModel = DEFAULT_TTS_CONFIG.ttsModel;
      state.modules.ttsVoice = DEFAULT_TTS_CONFIG.ttsVoice;
      state.modules.ttsLanguage = DEFAULT_TTS_CONFIG.ttsLanguage;
      state.modules.ttsSpeed = DEFAULT_TTS_CONFIG.ttsSpeed;
      state.modules.ttsInstructions = DEFAULT_TTS_CONFIG.ttsInstructions;
      state.modules.ttsAutoRead = DEFAULT_TTS_CONFIG.ttsAutoRead;
      state.modules.ttsBrowserFallback = DEFAULT_TTS_CONFIG.ttsBrowserFallback;
      state.ttsProbeState = 'idle';
      state.ttsProbeStatus = 'Reset to local Qwen3-TTS defaults';
      saveModules();
      syncModulesUi();
    });

    // Aliases Tab Listeners
    const submitNewAlias = () => {
      const fromVal = els.aliasFromInput?.value || '';
      const toVal = els.aliasToInput?.value || '';
      const result = addCustomAlias(fromVal, toVal);
      if (result.ok) {
        if (els.aliasFromInput) els.aliasFromInput.value = '';
        if (els.aliasToInput) els.aliasToInput.value = '';
        els.aliasFromInput?.focus();
      }
    };
    els.aliasAddBtn?.addEventListener('click', submitNewAlias);
    els.aliasFromInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        els.aliasToInput?.focus();
      }
    });
    els.aliasToInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitNewAlias();
      }
    });
    els.aliasesList?.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-va-remove-alias-idx]');
      if (!delBtn) return;
      const idx = Number.parseInt(delBtn.getAttribute('data-va-remove-alias-idx') || '-1', 10);
      if (idx >= 0) removeCustomAlias(idx);
    });
    els.aliasesResetBtn?.addEventListener('click', () => {
      state.modules.customAliases = [];
      state.aliasStatusState = 'idle';
      state.aliasStatus = 'Cleared all custom aliases.';
      saveModules();
      renderAliasesPanel();
    });

    // Quick-Action Chips Tab Listeners
    const submitNewChip = () => {
      const labelVal = els.chipLabelInput?.value || '';
      const promptVal = els.chipPromptInput?.value || '';
      const scopeVal = els.chipScopeSelect?.value || 'always';
      const result = addCustomChip(labelVal, promptVal, scopeVal);
      if (result.ok) {
        if (els.chipLabelInput) els.chipLabelInput.value = '';
        if (els.chipPromptInput) els.chipPromptInput.value = '';
        if (els.chipScopeSelect) els.chipScopeSelect.value = 'always';
        els.chipLabelInput?.focus();
      }
    };
    els.chipAddBtn?.addEventListener('click', submitNewChip);
    els.chipLabelInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        els.chipPromptInput?.focus();
      }
    });
    els.chipPromptInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitNewChip();
      }
    });
    els.chipsCustomList?.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-va-remove-chip-idx]');
      if (!delBtn) return;
      const idx = Number.parseInt(delBtn.getAttribute('data-va-remove-chip-idx') || '-1', 10);
      if (idx >= 0) removeCustomChip(idx);
    });
    els.chipsPresetsList?.addEventListener('change', (e) => {
      const checkbox = e.target.closest('[data-va-toggle-preset-id]');
      if (!checkbox) return;
      const presetId = checkbox.getAttribute('data-va-toggle-preset-id') || '';
      if (presetId) togglePresetChip(presetId, Boolean(checkbox.checked));
    });
    els.chipsResetBtn?.addEventListener('click', () => {
      resetQuickChips();
    });
    els.cmdBtn.addEventListener('click', () => {
      if (state.slashOpen) {
        dismissSlashMenu();
        els.input.focus();
      } else {
        els.input.value = '/';
        els.input.focus();
        updateSlashAutocomplete();
      }
    });
    els.modeGemini.addEventListener('click', () => setMode('gemini'));
    els.modeOffline.addEventListener('click', () => setMode('offline'));
    els.modeOllama?.addEventListener('click', () => setMode('ollama'));

    els.slashMenu.addEventListener('mousedown', (e) => {
      // Prevent textarea blur from stealing focus before click completes
      const row = e.target.closest('[data-va-slash-idx]');
      if (row) e.preventDefault();
    });

    if (els.inlineTabHint) {
      els.inlineTabHint.addEventListener('mousedown', (e) => e.preventDefault());
      els.inlineTabHint.addEventListener('click', () => {
        if (state.slashOpen && state.slashMatches.length > 0) {
          const item = state.slashMatches[state.slashIndex];
          if (item) applySlashSelection(item, false);
        }
      });
    }

    els.slashMenu.addEventListener('click', (e) => {
      const row = e.target.closest('[data-va-slash-idx]');
      if (!row) return;
      const idx = Number.parseInt(row.getAttribute('data-va-slash-idx') || '0', 10);
      const item = state.slashMatches[idx];
      if (item) applySlashSelection(item, item.kind !== 'write');
    });

    els.composer.addEventListener('submit', (e) => {
      e.preventDefault();
      dismissSlashMenu();
      sendMessage(els.input.value);
    });

    els.input.addEventListener('keydown', (e) => {
      if (state.slashOpen && state.slashMatches.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          state.slashNavigated = true;
          state.slashIndex = (state.slashIndex + 1) % state.slashMatches.length;
          renderSlashMenu();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          state.slashNavigated = true;
          state.slashIndex = (state.slashIndex - 1 + state.slashMatches.length) % state.slashMatches.length;
          renderSlashMenu();
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          const item = state.slashMatches[state.slashIndex];
          if (item) applySlashSelection(item, false);
          return;
        }
        if (e.key === 'ArrowRight') {
          const caretAtEnd = typeof els.input.selectionStart === 'number'
            && els.input.selectionStart === els.input.selectionEnd
            && els.input.selectionStart === els.input.value.length;
          if (caretAtEnd) {
            e.preventDefault();
            const item = state.slashMatches[state.slashIndex];
            if (item) applySlashSelection(item, false);
            return;
          }
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          const item = state.slashMatches[state.slashIndex];
          if (state.slashMode !== 'write' || state.slashNavigated) {
            e.preventDefault();
            if (item) applySlashSelection(item, state.slashMode !== 'write');
            return;
          }
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          dismissSlashMenu();
          return;
        }
      }

      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage(els.input.value);
      }
    });

    els.input.addEventListener('input', () => {
      els.input.style.height = 'auto';
      els.input.style.height = `${Math.min(112, els.input.scrollHeight)}px`;
      updateSlashAutocomplete();
    });

    if (els.quickActions) {
      els.quickActions.addEventListener('click', (e) => {
        const expandBtn = e.target.closest('[data-va-quick-expand]');
        if (expandBtn) {
          state.quickActionsExpanded = !state.quickActionsExpanded;
          syncQuickActionUi();
          return;
        }
        const btn = e.target.closest('[data-va-chip-idx]');
        if (!btn || btn.disabled) return;
        const idx = Number.parseInt(btn.getAttribute('data-va-chip-idx') || '-1', 10);
        const chip = state.activeQuickChips[idx];
        if (chip) {
          activateQuickChip(chip, { editOnly: Boolean(e.shiftKey) });
        }
      });
      els.quickActions.addEventListener('keydown', (e) => {
        if (!e.shiftKey || (e.key !== 'Enter' && e.key !== ' ')) return;
        const btn = e.target.closest('[data-va-chip-idx]');
        if (!btn || btn.disabled) return;
        e.preventDefault();
        const idx = Number.parseInt(btn.getAttribute('data-va-chip-idx') || '-1', 10);
        const chip = state.activeQuickChips[idx];
        if (chip) {
          activateQuickChip(chip, { editOnly: true });
        }
      });
    }

    if (els.quickTagSummaryBtn) {
      els.quickTagSummaryBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (!els.quickTagSummaryBtn.disabled) {
          triggerQuickAction('summarize-tags', { editOnly: Boolean(e && e.shiftKey) });
        }
      });
    }

    if (els.quickPerformerBioBtn) {
      els.quickPerformerBioBtn.addEventListener('click', (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (!els.quickPerformerBioBtn.disabled) {
          triggerQuickAction('performer-bio', { editOnly: Boolean(e && e.shiftKey) });
        }
      });
    }

    const handleRouteSync = () => {
      syncQuickActionUi();
      if (state.messages.length === 0 && !state.isSending) {
        renderMessages();
      }
    };

    if (typeof window.addEventListener === 'function') {
      window.addEventListener('hashchange', handleRouteSync);
      window.addEventListener('popstate', handleRouteSync);
    }

    els.messages.addEventListener('click', (e) => {
      const moreBtn = e.target.closest('[data-va-discover-more]');
      if (moreBtn) {
        const catId = moreBtn.getAttribute('data-va-discover-more') || '';
        if (catId) {
          const prevScroll = els.messages.scrollTop;
          state.discoverExpanded[catId] = !state.discoverExpanded[catId];
          renderMessages();
          els.messages.scrollTop = prevScroll;
        }
        return;
      }

      const starter = e.target.closest('[data-va-prompt]');
      if (starter) {
        const promptText = starter.getAttribute('data-va-prompt') || '';
        const execMode = starter.getAttribute('data-va-exec-mode') || 'run';
        if (e.shiftKey || execMode === 'prefill') {
          fillComposerWithPrompt(promptText);
        } else {
          sendMessage(promptText);
        }
        return;
      }

      const retryBtn = e.target.closest('[data-va-action="retry"]');
      if (retryBtn && state.lastFailedPrompt) {
        sendMessage(state.lastFailedPrompt);
        return;
      }

      const switchOfflineBtn = e.target.closest('[data-va-action="switch-offline"]');
      if (switchOfflineBtn) {
        setMode('offline');
        if (state.lastFailedPrompt) sendMessage(state.lastFailedPrompt);
        return;
      }

      const receiptLink = e.target.closest('[data-va-nav-target]');
      if (receiptLink) {
        const target = safeHashHref(receiptLink.getAttribute('data-va-nav-target'));
        if (target) {
          dispatchActions([{ type: 'navigate', target }]);
        }
        return;
      }

      const speakBtn = e.target.closest('[data-va-speak-idx]');
      if (speakBtn) {
        const idx = Number.parseInt(speakBtn.getAttribute('data-va-speak-idx') || '-1', 10);
        const msg = state.messages[idx];
        if (msg && msg.role === 'assistant' && !msg.isError) {
          speakText(msg.content, idx);
        }
        return;
      }

      const cardLink = e.target.closest('a.va-card, a.va-roulette-performer');
      if (cardLink) {
        const href = safeHashHref(cardLink.getAttribute('href'));
        if (!href) {
          e.preventDefault();
          return;
        }
        e.preventDefault();
        dispatchActions([{ type: 'navigate', target: href }]);
        return;
      }


    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.isOpen) {
        if (state.slashOpen) {
          e.preventDefault();
          dismissSlashMenu();
          return;
        }
        e.preventDefault();
        close();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'j') {
        if (isEditableTarget(e.target) && !state.isOpen) return;
        e.preventDefault();
        toggle();
      }
    });
  }

  function setSettingsTab(tabName) {
    const valid = ['general', 'ollama', 'tts', 'aliases', 'chips'];
    const nextTab = valid.includes(tabName) ? tabName : 'general';
    state.settingsTab = nextTab;
    if (!els) return;
    const tabs = [
      ['general', els.settingsTabGeneral, els.settingsGeneralPane],
      ['ollama', els.settingsTabOllama, els.ollamaSettingsPanel],
      ['tts', els.settingsTabTts, els.ttsSettingsPanel],
      ['aliases', els.settingsTabAliases, els.aliasesSettingsPanel],
      ['chips', els.settingsTabChips, els.chipsSettingsPanel]
    ];
    for (const [key, tabEl, paneEl] of tabs) {
      const active = key === nextTab;
      if (tabEl) {
        tabEl.classList.toggle('is-active', active);
        tabEl.setAttribute('aria-selected', String(active));
      }
      if (paneEl) paneEl.hidden = !active;
    }
    if (nextTab === 'aliases') {
      renderAliasesPanel();
    } else if (nextTab === 'chips') {
      renderChipsPanel();
    } else if (nextTab === 'tts') {
      renderTtsSelects();
      updateTtsSummary();
    }
  }

  function renderOllamaModelSelect() {
    if (!els || !els.ollamaModelSelect) return;
    const currentModel = String(state.modules.ollamaModel || DEFAULT_OLLAMA_CONFIG.ollamaModel).trim();
    const discovered = Array.isArray(state.ollamaDiscoveredModels) ? state.ollamaDiscoveredModels : [];
    const presets = Array.isArray(state.ollamaPresets) && state.ollamaPresets.length
      ? state.ollamaPresets
      : DEFAULT_OLLAMA_PRESETS;
    const seen = new Set();
    let html = '';

    if (discovered.length > 0) {
      const opts = discovered
        .filter(name => {
          const clean = String(name || '').trim();
          if (!clean || seen.has(clean)) return false;
          seen.add(clean);
          return true;
        })
        .map(name => `<option value="${escapeHtml(name)}"${name === currentModel ? ' selected' : ''}>${escapeHtml(name)}</option>`)
        .join('');
      if (opts) html += `<optgroup label="Installed on Daemon">${opts}</optgroup>`;
    }

    const presetOpts = presets
      .filter(name => {
        const clean = String(name || '').trim();
        if (!clean || seen.has(clean)) return false;
        seen.add(clean);
        return true;
      })
      .map(name => `<option value="${escapeHtml(name)}"${name === currentModel ? ' selected' : ''}>${escapeHtml(name)}</option>`)
      .join('');
    if (presetOpts) html += `<optgroup label="Popular Models">${presetOpts}</optgroup>`;

    const isCustom = !seen.has(currentModel);
    html += `<option value="__custom__"${isCustom ? ' selected' : ''}>Custom model tag…</option>`;
    els.ollamaModelSelect.innerHTML = html;
    els.ollamaModelSelect.value = isCustom ? '__custom__' : currentModel;
  }

  function updateOllamaSummary() {
    if (!els) return;
    const temp = clampSettingFloat(state.modules.ollamaTemperature, 0, 2, DEFAULT_OLLAMA_CONFIG.ollamaTemperature);
    const topP = clampSettingFloat(state.modules.ollamaTopP, 0.1, 1, DEFAULT_OLLAMA_CONFIG.ollamaTopP);
    const model = String(state.modules.ollamaModel || DEFAULT_OLLAMA_CONFIG.ollamaModel).trim() || DEFAULT_OLLAMA_CONFIG.ollamaModel;

    if (els.ollamaTemperatureValue) {
      els.ollamaTemperatureValue.textContent = `${temp.toFixed(2)} · ${describeTemperature(temp)}`;
    }
    if (els.ollamaTopPValue) {
      els.ollamaTopPValue.textContent = topP.toFixed(2);
    }
    if (els.ollamaSummaryText) {
      els.ollamaSummaryText.textContent = `${model} · Temp ${temp.toFixed(2)} · Top-P ${topP.toFixed(2)}`;
    }
    if (els.ollamaStatusText && state.ollamaProbeStatus) {
      els.ollamaStatusText.textContent = state.ollamaProbeStatus;
      els.ollamaStatusText.setAttribute('data-state', state.ollamaProbeState || 'idle');
    }
  }

  function renderTtsSelects() {
    if (!els) return;
    if (els.ttsModelSelect) {
      const currentModel = String(state.modules.ttsModel || DEFAULT_TTS_CONFIG.ttsModel).trim();
      const discovered = Array.isArray(state.ttsDiscoveredModels) ? state.ttsDiscoveredModels : [];
      const presets = Array.isArray(state.ttsPresets) && state.ttsPresets.length ? state.ttsPresets : DEFAULT_TTS_PRESETS;
      const seen = new Set();
      let html = '';

      if (discovered.length > 0) {
        const opts = discovered
          .filter(name => {
            const clean = String(name || '').trim();
            if (!clean || seen.has(clean)) return false;
            seen.add(clean);
            return true;
          })
          .map(name => `<option value="${escapeHtml(name)}"${name === currentModel ? ' selected' : ''}>${escapeHtml(name)}</option>`)
          .join('');
        if (opts) html += `<optgroup label="Detected on Local Server">${opts}</optgroup>`;
      }

      const presetOpts = presets
        .filter(name => {
          const clean = String(name || '').trim();
          if (!clean || seen.has(clean)) return false;
          seen.add(clean);
          return true;
        })
        .map(name => `<option value="${escapeHtml(name)}"${name === currentModel ? ' selected' : ''}>${escapeHtml(name)}</option>`)
        .join('');
      if (presetOpts) html += `<optgroup label="Qwen3-TTS Presets">${presetOpts}</optgroup>`;

      const isCustom = !seen.has(currentModel);
      html += `<option value="__custom__"${isCustom ? ' selected' : ''}>Custom model tag…</option>`;
      els.ttsModelSelect.innerHTML = html;
      els.ttsModelSelect.value = isCustom ? '__custom__' : currentModel;
    }

    if (els.ttsVoiceSelect) {
      const currentVoice = String(state.modules.ttsVoice || DEFAULT_TTS_CONFIG.ttsVoice).trim();
      const voices = Array.isArray(state.ttsVoices) && state.ttsVoices.length ? state.ttsVoices : DEFAULT_TTS_VOICES;
      const seen = new Set();
      const opts = voices
        .filter(v => {
          const clean = String(v || '').trim();
          if (!clean || seen.has(clean)) return false;
          seen.add(clean);
          return true;
        })
        .map(v => `<option value="${escapeHtml(v)}"${v === currentVoice ? ' selected' : ''}>${escapeHtml(v)}</option>`)
        .join('');
      const isCustom = !seen.has(currentVoice);
      els.ttsVoiceSelect.innerHTML = `${opts}<option value="__custom__"${isCustom ? ' selected' : ''}>Custom…</option>`;
      els.ttsVoiceSelect.value = isCustom ? '__custom__' : currentVoice;
    }

    if (els.ttsLanguageSelect) {
      const currentLang = String(state.modules.ttsLanguage || DEFAULT_TTS_CONFIG.ttsLanguage).trim();
      const langs = Array.isArray(state.ttsLanguages) && state.ttsLanguages.length ? state.ttsLanguages : DEFAULT_TTS_LANGUAGES;
      els.ttsLanguageSelect.innerHTML = langs
        .map(l => `<option value="${escapeHtml(l)}"${l === currentLang ? ' selected' : ''}>${escapeHtml(l)}</option>`)
        .join('');
      els.ttsLanguageSelect.value = langs.includes(currentLang) ? currentLang : DEFAULT_TTS_CONFIG.ttsLanguage;
    }
  }

  function updateTtsSummary() {
    if (!els) return;
    const speed = clampSettingFloat(state.modules.ttsSpeed, 0.5, 2.0, DEFAULT_TTS_CONFIG.ttsSpeed);
    if (els.ttsSpeedValue) els.ttsSpeedValue.textContent = `${speed.toFixed(2)}x`;
    if (els.ttsStatusText && state.ttsProbeStatus) {
      els.ttsStatusText.textContent = state.ttsProbeStatus;
      els.ttsStatusText.setAttribute('data-state', state.ttsProbeState || 'idle');
    }
  }

  function renderAliasesPanel() {
    if (!els) return;
    const customList = sanitizeClientAliases(state.modules.customAliases);
    state.modules.customAliases = customList;

    if (els.aliasStatusText && state.aliasStatus) {
      els.aliasStatusText.textContent = state.aliasStatus;
      els.aliasStatusText.setAttribute('data-state', state.aliasStatusState || 'idle');
    }

    if (els.aliasesList) {
      if (customList.length === 0) {
        els.aliasesList.innerHTML = '<div class="va-alias-empty">No custom aliases yet. Try adding <code>/m</code> → <code>/open</code> or <code>/tags</code> → <code>Summarize archive tags</code>.</div>';
      } else {
        els.aliasesList.innerHTML = customList.map((entry, idx) => `
          <div class="va-alias-row">
            <span class="va-alias-mapping">
              <code class="va-alias-code">${escapeHtml(entry.alias)}</code>
              <span class="va-alias-arrow" aria-hidden="true">→</span>
              <span class="va-alias-target">${escapeHtml(entry.target)}</span>
            </span>
            <button type="button" class="va-alias-del" data-va-remove-alias-idx="${idx}" aria-label="Remove alias ${escapeHtml(entry.alias)}" title="Remove alias">✕</button>
          </div>
        `).join('');
      }
    }

    if (els.builtinAliasesList) {
      const cmds = Array.isArray(state.commands) && state.commands.length ? state.commands : FALLBACK_COMMANDS;
      const featured = cmds.filter(c => Array.isArray(c.aliases) && c.aliases.length > 0).slice(0, 12);
      els.builtinAliasesList.innerHTML = featured.map(c => {
        const aliasCodes = c.aliases.map(a => `<code class="va-alias-code">/${escapeHtml(a)}</code>`).join(' ');
        return `
          <div class="va-alias-builtin-row">
            <span class="va-alias-builtin-left">${aliasCodes}</span>
            <span class="va-alias-builtin-right">→ <code>/${escapeHtml(c.name)}</code></span>
          </div>
        `;
      }).join('');
    }
  }

  function addCustomAlias(rawAlias, rawTarget) {
    let alias = String(rawAlias || '').trim().replace(/\s+/g, ' ');
    const target = String(rawTarget || '').trim().replace(/\s+/g, ' ');
    if (!alias || !target) {
      state.aliasStatusState = 'error';
      state.aliasStatus = 'Enter both a shortcut (e.g. /m) and a target (e.g. /open).';
      renderAliasesPanel();
      return { ok: false };
    }
    if (!alias.startsWith('/')) alias = `/${alias}`;
    if (alias === '/' || alias.length > 48 || target.length > 160) {
      state.aliasStatusState = 'error';
      state.aliasStatus = 'Shortcut must be 1–48 chars and target up to 160 chars.';
      renderAliasesPanel();
      return { ok: false };
    }
    const existing = sanitizeClientAliases(state.modules.customAliases);
    const key = alias.toLowerCase();
    const filtered = existing.filter(e => e.alias.toLowerCase() !== key);
    if (filtered.length >= 40) {
      state.aliasStatusState = 'error';
      state.aliasStatus = 'Maximum 40 custom aliases reached.';
      renderAliasesPanel();
      return { ok: false };
    }
    state.modules.customAliases = [{ alias, target }, ...filtered];
    state.aliasStatusState = 'online';
    state.aliasStatus = `Saved alias ${alias} → ${target}`;
    saveModules();
    renderAliasesPanel();
    return { ok: true, alias, target };
  }

  function removeCustomAlias(index) {
    const existing = sanitizeClientAliases(state.modules.customAliases);
    if (index < 0 || index >= existing.length) return false;
    const removed = existing[index];
    state.modules.customAliases = existing.filter((_, idx) => idx !== index);
    state.aliasStatusState = 'idle';
    state.aliasStatus = `Removed alias ${removed.alias}`;
    saveModules();
    renderAliasesPanel();
    return true;
  }

  function renderChipsPanel() {
    if (!els) return;
    if (els.chipStatusText && state.chipStatus) {
      els.chipStatusText.textContent = state.chipStatus;
      els.chipStatusText.setAttribute('data-state', state.chipStatusState || 'idle');
    }

    const customChips = sanitizeCustomChips(state.modules.customChips);
    if (els.chipsCustomList) {
      if (customChips.length === 0) {
        els.chipsCustomList.innerHTML = '<div class="va-alias-empty">No custom chips yet. Add one above (for example, label <code>Czech 2025</code> → <code>/search Czechia --year 2025</code>).</div>';
      } else {
        els.chipsCustomList.innerHTML = customChips.map((chip, idx) => {
          const scopeText = chip.scope === 'performer' ? 'Performer pages' : 'All pages';
          return `
            <div class="va-chip-row">
              <div class="va-chip-meta">
                <div class="va-chip-head">
                  <span class="va-chip-name">${escapeHtml(chip.label)}</span>
                  <span class="va-chip-scope">${escapeHtml(scopeText)}</span>
                </div>
                <span class="va-chip-prompt-preview">${escapeHtml(chip.prompt)}</span>
              </div>
              <button type="button" class="va-alias-del" data-va-remove-chip-idx="${idx}" aria-label="Remove chip ${escapeHtml(chip.label)}" title="Remove custom chip">✕</button>
            </div>
          `;
        }).join('');
      }
    }

    if (els.chipsPresetsList) {
      const disabled = new Set(sanitizeDisabledPresetIds(state.modules.disabledQuickActionIds));
      const presets = getPresetQuickActions();
      els.chipsPresetsList.innerHTML = presets.map(preset => {
        const enabled = !disabled.has(preset.id);
        return `
          <label class="va-chip-preset-row">
            <span class="va-chip-preset-info">
              <span class="va-chip-name">${escapeHtml(preset.label)}</span>
              <span class="va-chip-prompt-preview">${escapeHtml(preset.prompt)}</span>
            </span>
            <input type="checkbox" data-va-toggle-preset-id="${escapeHtml(preset.id)}"${enabled ? ' checked' : ''}>
          </label>
        `;
      }).join('');
    }
  }

  function addCustomChip(rawLabel, rawPrompt, rawScope = 'always') {
    const label = String(rawLabel || '')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const prompt = String(rawPrompt || '')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!label || !prompt) {
      state.chipStatusState = 'error';
      state.chipStatus = 'Enter both a chip label and a prompt or /command.';
      renderChipsPanel();
      return { ok: false };
    }
    if (label.length > 28 || prompt.length > 240) {
      state.chipStatusState = 'error';
      state.chipStatus = 'Label must be 1–28 chars and prompt up to 240 chars.';
      renderChipsPanel();
      return { ok: false };
    }
    const scope = rawScope === 'performer' ? 'performer' : 'always';
    const existing = sanitizeCustomChips(state.modules.customChips);
    const key = label.toLowerCase();
    const filtered = existing.filter(c => c.label.toLowerCase() !== key);
    if (filtered.length >= MAX_CUSTOM_CHIPS) {
      state.chipStatusState = 'error';
      state.chipStatus = `Maximum ${MAX_CUSTOM_CHIPS} custom chips reached.`;
      renderChipsPanel();
      return { ok: false };
    }
    const slug = key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'chip';
    const nextChip = { id: `custom-${slug}-${Date.now().toString(36).slice(-4)}`, label, prompt, scope };
    state.modules.customChips = [nextChip, ...filtered];
    state.chipStatusState = 'online';
    state.chipStatus = `Saved chip "${label}"`;
    saveModules();
    renderChipsPanel();
    syncQuickActionUi();
    return { ok: true, chip: nextChip };
  }

  function removeCustomChip(index) {
    const existing = sanitizeCustomChips(state.modules.customChips);
    if (index < 0 || index >= existing.length) return false;
    const removed = existing[index];
    state.modules.customChips = existing.filter((_, idx) => idx !== index);
    state.chipStatusState = 'idle';
    state.chipStatus = `Removed chip "${removed.label}"`;
    saveModules();
    renderChipsPanel();
    syncQuickActionUi();
    return true;
  }

  function togglePresetChip(presetId, enabled) {
    const cleanId = String(presetId || '').trim();
    if (!cleanId) return false;
    const disabled = new Set(sanitizeDisabledPresetIds(state.modules.disabledQuickActionIds));
    if (enabled) {
      disabled.delete(cleanId);
    } else {
      disabled.add(cleanId);
    }
    state.modules.disabledQuickActionIds = Array.from(disabled);
    state.chipStatusState = 'idle';
    state.chipStatus = enabled ? `Enabled built-in preset "${cleanId}"` : `Hidden built-in preset "${cleanId}"`;
    saveModules();
    renderChipsPanel();
    syncQuickActionUi();
    return true;
  }

  function resetQuickChips() {
    state.modules.customChips = [];
    state.modules.disabledQuickActionIds = [];
    state.chipStatusState = 'idle';
    state.chipStatus = 'Restored default quick-action chips.';
    saveModules();
    renderChipsPanel();
    syncQuickActionUi();
    return true;
  }

  function updateSpeakButtonsUi() {
    if (!els || !els.messages) return;
    const buttons = els.messages.querySelectorAll('[data-va-speak-idx]');
    for (const btn of buttons) {
      const idx = Number.parseInt(btn.getAttribute('data-va-speak-idx') || '-1', 10);
      const isPlaying = idx >= 0 && idx === state.speakingMsgIndex;
      btn.classList.toggle('is-speaking', isPlaying);
      btn.setAttribute('aria-pressed', String(isPlaying));
      btn.textContent = isPlaying ? (state.ttsBusy ? 'Loading…' : 'Stop') : 'Speak';
    }
  }

  function stopSpeaking() {
    if (activeTtsAudio) {
      try {
        activeTtsAudio.pause();
        activeTtsAudio.src = '';
      } catch (_) {}
      activeTtsAudio = null;
    }
    if (activeTtsObjectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(activeTtsObjectUrl);
      } catch (_) {}
      activeTtsObjectUrl = '';
    }
    if (typeof window.speechSynthesis !== 'undefined' && typeof window.speechSynthesis.cancel === 'function') {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    state.speakingMsgIndex = -1;
    state.ttsBusy = false;
    updateSpeakButtonsUi();
  }

  function speakWithBrowserFallback(cleanText, msgIndex) {
    if (typeof window.speechSynthesis === 'undefined' || typeof window.SpeechSynthesisUtterance !== 'function') {
      return false;
    }
    try {
      const utter = new window.SpeechSynthesisUtterance(cleanText);
      utter.rate = clampSettingFloat(state.modules.ttsSpeed, 0.5, 2.0, DEFAULT_TTS_CONFIG.ttsSpeed);
      utter.onend = () => {
        if (state.speakingMsgIndex === msgIndex) {
          state.speakingMsgIndex = -1;
          state.ttsBusy = false;
          updateSpeakButtonsUi();
        }
      };
      utter.onerror = () => {
        if (state.speakingMsgIndex === msgIndex) {
          state.speakingMsgIndex = -1;
          state.ttsBusy = false;
          updateSpeakButtonsUi();
        }
      };
      state.ttsBusy = false;
      state.speakingMsgIndex = msgIndex;
      updateSpeakButtonsUi();
      window.speechSynthesis.speak(utter);
      return true;
    } catch (_) {
      return false;
    }
  }

  let activeSpeechRecognition = null;

  function toggleVoiceDictation() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser.');
      return;
    }
    const voiceBtn = document.getElementById('vaVoiceBtn');
    if (activeSpeechRecognition) {
      try { activeSpeechRecognition.stop(); } catch (_) {}
      activeSpeechRecognition = null;
      if (voiceBtn) voiceBtn.classList.remove('is-recording');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = window.navigator.language || 'en-US';

    recognition.onstart = () => {
      activeSpeechRecognition = recognition;
      if (voiceBtn) {
        voiceBtn.classList.add('is-recording');
        voiceBtn.title = 'Listening... Click to stop';
      }
      if (els && els.input) {
        els.input.placeholder = 'Listening... Speak your command or question...';
      }
    };

    recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const item = event.results[i];
        if (item.isFinal) {
          final += item[0].transcript;
        } else {
          interim += item[0].transcript;
        }
      }
      const text = final || interim;
      if (els && els.input) {
        els.input.value = text;
        els.input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };

    recognition.onerror = () => {
      stopVoiceDictation();
    };

    recognition.onend = () => {
      stopVoiceDictation();
    };

    try {
      recognition.start();
    } catch (_) {
      stopVoiceDictation();
    }
  }

  function stopVoiceDictation() {
    activeSpeechRecognition = null;
    const voiceBtn = document.getElementById('vaVoiceBtn');
    if (voiceBtn) {
      voiceBtn.classList.remove('is-recording');
      voiceBtn.title = 'Voice Dictation (Speech-to-Text)';
    }
    if (els && els.input) {
      els.input.placeholder = 'Ask, type /open Model Name, or Tab to autocomplete...';
    }
  }

  async function speakText(rawText, msgIndex = -1) {
    const cleanText = stripSpeechMarkdown(rawText);
    if (!cleanText) return { ok: false, engine: 'none' };

    if (msgIndex >= 0 && state.speakingMsgIndex === msgIndex) {
      stopSpeaking();
      return { ok: true, stopped: true };
    }

    stopSpeaking();
    state.speakingMsgIndex = msgIndex;
    state.ttsBusy = true;
    updateSpeakButtonsUi();

    try {
      const res = await fetch('/api/chat/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: rawText,
          modules: state.modules
        })
      });

      if (res.ok && typeof res.blob === 'function' && typeof Audio === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        activeTtsObjectUrl = url;
        const audio = new Audio(url);
        activeTtsAudio = audio;
        state.ttsBusy = false;
        state.ttsProbeState = 'online';
        state.ttsProbeStatus = `Playing via Local Qwen3-TTS (${state.modules.ttsVoice || DEFAULT_TTS_CONFIG.ttsVoice})`;
        updateTtsSummary();
        updateSpeakButtonsUi();

        audio.onended = () => stopSpeaking();
        audio.onerror = () => stopSpeaking();
        await audio.play();
        return { ok: true, engine: 'qwen3-tts' };
      }

      const errData = await res.json().catch(() => ({}));
      if (state.modules.ttsBrowserFallback && speakWithBrowserFallback(cleanText, msgIndex)) {
        state.ttsProbeState = 'offline';
        state.ttsProbeStatus = 'Local Qwen3-TTS offline · Playing via browser voice fallback';
        updateTtsSummary();
        return { ok: true, engine: 'browser' };
      }

      state.ttsProbeState = 'error';
      state.ttsProbeStatus = errData.error || `Local TTS failed (${res.status})`;
      updateTtsSummary();
      stopSpeaking();
      return { ok: false, error: state.ttsProbeStatus };
    } catch (_) {
      if (state.modules.ttsBrowserFallback && speakWithBrowserFallback(cleanText, msgIndex)) {
        state.ttsProbeState = 'offline';
        state.ttsProbeStatus = 'Local Qwen3-TTS offline · Playing via browser voice fallback';
        updateTtsSummary();
        return { ok: true, engine: 'browser' };
      }
      state.ttsProbeState = 'error';
      state.ttsProbeStatus = 'Could not reach local Qwen3-TTS server.';
      updateTtsSummary();
      stopSpeaking();
      return { ok: false, error: state.ttsProbeStatus };
    }
  }

  async function probeTtsServer() {
    if (!els) return { ok: false, online: false, models: [] };
    const endpoint = String(els.ttsEndpointInput?.value || state.modules.ttsEndpoint || DEFAULT_TTS_CONFIG.ttsEndpoint).trim();
    state.modules.ttsEndpoint = endpoint || DEFAULT_TTS_CONFIG.ttsEndpoint;
    saveModules();

    state.ttsProbeState = 'loading';
    state.ttsProbeStatus = 'Checking local Qwen3-TTS server…';
    if (els.ttsTestBtn) els.ttsTestBtn.disabled = true;
    updateTtsSummary();

    try {
      const res = await fetch(`/api/chat/tts/status?url=${encodeURIComponent(state.modules.ttsEndpoint)}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        state.ttsDiscoveredModels = [];
        state.ttsProbeState = 'error';
        state.ttsProbeStatus = data.error || `Blocked or invalid endpoint (${res.status})`;
        renderTtsSelects();
        updateTtsSummary();
        return { ok: false, online: false, models: [] };
      }
      if (Array.isArray(data.presets) && data.presets.length) state.ttsPresets = data.presets;
      if (Array.isArray(data.voices) && data.voices.length) state.ttsVoices = data.voices;
      const models = Array.isArray(data.models) ? data.models : [];
      state.ttsDiscoveredModels = models;
      if (data.online) {
        state.ttsProbeState = 'online';
        state.ttsProbeStatus = models.length > 0
          ? `Connected · ${models.length} TTS ${models.length === 1 ? 'model' : 'models'} ready`
          : 'Connected · Local TTS server responding';
      } else {
        state.ttsProbeState = 'offline';
        state.ttsProbeStatus = 'Local Qwen3-TTS offline · Start local server or use browser fallback';
      }
      renderTtsSelects();
      updateTtsSummary();
      return data;
    } catch (_) {
      state.ttsDiscoveredModels = [];
      state.ttsProbeState = 'offline';
      state.ttsProbeStatus = 'Could not reach local vault proxy';
      renderTtsSelects();
      updateTtsSummary();
      return { ok: false, online: false, models: [] };
    } finally {
      if (els.ttsTestBtn) els.ttsTestBtn.disabled = false;
    }
  }

  function syncModulesUi() {
    if (!els) return;
    if (els.personaSelect) els.personaSelect.value = state.modules.persona;
    if (els.groundingToggle) els.groundingToggle.checked = Boolean(state.modules.groundingEnabled);
    if (els.streamingToggle) els.streamingToggle.checked = Boolean(state.modules.streamingEnabled);
    if (els.safetySelect) els.safetySelect.value = state.modules.safetyFilterLevel;
    if (els.ollamaEndpointInput) els.ollamaEndpointInput.value = state.modules.ollamaEndpoint || DEFAULT_OLLAMA_CONFIG.ollamaEndpoint;
    if (els.ollamaModelInput) els.ollamaModelInput.value = state.modules.ollamaModel || DEFAULT_OLLAMA_CONFIG.ollamaModel;
    if (els.ollamaTemperatureSlider) els.ollamaTemperatureSlider.value = String(state.modules.ollamaTemperature);
    if (els.ollamaTopPSlider) els.ollamaTopPSlider.value = String(state.modules.ollamaTopP);
    if (els.ttsEndpointInput) els.ttsEndpointInput.value = state.modules.ttsEndpoint || DEFAULT_TTS_CONFIG.ttsEndpoint;
    if (els.ttsModelInput) els.ttsModelInput.value = state.modules.ttsModel || DEFAULT_TTS_CONFIG.ttsModel;
    if (els.ttsVoiceInput) els.ttsVoiceInput.value = state.modules.ttsVoice || DEFAULT_TTS_CONFIG.ttsVoice;
    if (els.ttsSpeedSlider) els.ttsSpeedSlider.value = String(clampSettingFloat(state.modules.ttsSpeed, 0.5, 2.0, DEFAULT_TTS_CONFIG.ttsSpeed));
    if (els.ttsInstructionsInput) els.ttsInstructionsInput.value = state.modules.ttsInstructions || '';
    if (els.ttsAutoReadToggle) els.ttsAutoReadToggle.checked = Boolean(state.modules.ttsAutoRead);
    if (els.ttsBrowserFallbackToggle) els.ttsBrowserFallbackToggle.checked = Boolean(state.modules.ttsBrowserFallback);
    renderOllamaModelSelect();
    updateOllamaSummary();
    renderTtsSelects();
    updateTtsSummary();
    renderAliasesPanel();
    renderChipsPanel();
  }

  async function probeOllamaModels() {
    if (!els) return { ok: false, online: false, models: [] };
    const endpoint = String(els.ollamaEndpointInput?.value || state.modules.ollamaEndpoint || DEFAULT_OLLAMA_CONFIG.ollamaEndpoint).trim();
    state.modules.ollamaEndpoint = endpoint || DEFAULT_OLLAMA_CONFIG.ollamaEndpoint;
    saveModules();

    state.ollamaProbeState = 'loading';
    state.ollamaProbeStatus = 'Checking local daemon…';
    if (els.ollamaTestBtn) els.ollamaTestBtn.disabled = true;
    updateOllamaSummary();

    try {
      const res = await fetch(`/api/chat/ollama/models?url=${encodeURIComponent(state.modules.ollamaEndpoint)}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        state.ollamaDiscoveredModels = [];
        state.ollamaProbeState = 'error';
        state.ollamaProbeStatus = data.error || `Blocked or invalid endpoint (${res.status})`;
        renderOllamaModelSelect();
        updateOllamaSummary();
        return { ok: false, online: false, models: [] };
      }
      if (Array.isArray(data.presets) && data.presets.length) {
        state.ollamaPresets = data.presets;
      }
      const models = Array.isArray(data.models) ? data.models : [];
      state.ollamaDiscoveredModels = models;
      if (data.online) {
        state.ollamaProbeState = 'online';
        state.ollamaProbeStatus = models.length > 0
          ? `Connected · ${models.length} local ${models.length === 1 ? 'model' : 'models'} detected`
          : 'Connected · No models pulled yet';
      } else {
        state.ollamaProbeState = 'offline';
        state.ollamaProbeStatus = 'Daemon offline · Using preset model list';
      }
      renderOllamaModelSelect();
      updateOllamaSummary();
      return data;
    } catch (_) {
      state.ollamaDiscoveredModels = [];
      state.ollamaProbeState = 'offline';
      state.ollamaProbeStatus = 'Could not reach local vault proxy';
      renderOllamaModelSelect();
      updateOllamaSummary();
      return { ok: false, online: false, models: [] };
    } finally {
      if (els.ollamaTestBtn) els.ollamaTestBtn.disabled = false;
    }
  }

  function updateHeaderUi() {
    if (!els) return;
    els.subtitle.textContent = `${state.studioName}`;
    els.launcher.setAttribute('data-mode', state.mode);

    const isGemini = state.mode === 'gemini';
    const isOffline = state.mode === 'offline';
    const isOllama = state.mode === 'ollama';

    els.modeGemini.classList.toggle('is-active', isGemini);
    els.modeGemini.setAttribute('aria-pressed', String(isGemini));
    els.modeOffline.classList.toggle('is-active', isOffline);
    els.modeOffline.setAttribute('aria-pressed', String(isOffline));
    const modeOllamaEl = els.modeOllama || els.drawer?.querySelector('#vaModeOllama');
    if (modeOllamaEl) {
      modeOllamaEl.classList.toggle('is-active', isOllama);
      modeOllamaEl.setAttribute('aria-pressed', String(isOllama));
    }

    if (isGemini) {
      els.modeNote.textContent = state.geminiAvailable
        ? 'Gemini AI + slash commands (/whois, /bust, /open, /theme).'
        : 'Gemini key unset — slash commands still work, or switch to Offline Catalog or Ollama.';
    } else if (isOllama) {
      const model = state.modules.ollamaModel || DEFAULT_OLLAMA_CONFIG.ollamaModel;
      const temp = clampSettingFloat(state.modules.ollamaTemperature, 0, 2, DEFAULT_OLLAMA_CONFIG.ollamaTemperature).toFixed(2);
      els.modeNote.textContent = `Local Ollama · ${model} · Temp ${temp}`;
    } else {
      els.modeNote.textContent = '100% offline local catalog search & slash commands.';
    }
  }

  function cardFallbackInitials(card) {
    const kind = String(card.kind || '');
    if (kind === 'location') return 'LOC';
    if (kind === 'collection') return 'TAG';
    if (kind === 'upcoming') return 'NEW';
    const parts = String(card.title || '?').trim().split(/\s+/);
    return parts.slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || 'VA';
  }

  function renderCardsHtml(cards) {
    if (!Array.isArray(cards) || cards.length === 0) return '';
    const items = cards.map(card => {
      const href = safeHashHref(card.href);
      const img = safeImageSrc(card.image);
      const tag = href ? 'a' : 'div';
      const hrefAttr = href ? ` href="${escapeHtml(href)}"` : '';
      const isMissingCard = Boolean(
        card.isMissing ||
        String(card.href || '').includes('itc-missing-') ||
        (card.kind === 'upcoming' && card.isMissing !== false)
      );
      const thumb = img
        ? `<img class="va-card-thumb${isMissingCard ? ' is-missing' : ''}" src="${escapeHtml(img)}" alt="" loading="lazy" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';"><span class="va-card-thumb-fallback" style="display:none">${escapeHtml(cardFallbackInitials(card))}</span>`
        : `<span class="va-card-thumb-fallback">${escapeHtml(cardFallbackInitials(card))}</span>`;
      return `
        <${tag} class="va-card"${hrefAttr}>
          ${thumb}
          <span class="va-card-body">
            <span class="va-card-title">${escapeHtml(card.title)}</span>
            ${card.subtitle ? `<span class="va-card-sub">${escapeHtml(card.subtitle)}</span>` : ''}
            ${card.meta ? `<span class="va-card-meta">${escapeHtml(card.meta)}</span>` : ''}
          </span>
        </${tag}>
      `;
    });
    return `<div class="va-cards">${items.join('')}</div>`;
  }

  function renderActionsHtml(actions) {
    if (!Array.isArray(actions) || actions.length === 0) return '';
    const rows = actions.map(action => {
      if (!action || typeof action !== 'object') return '';
      const label = escapeHtml(action.label || 'Action executed');
      if (action.type === 'navigate') {
        const safeTarget = safeHashHref(action.target);
        if (safeTarget) {
          return `<button type="button" class="va-action-receipt va-action-receipt--btn" data-va-nav-target="${escapeHtml(safeTarget)}">→ ${label}</button>`;
        }
      }
      return `<div class="va-action-receipt">✓ ${label}</div>`;
    }).filter(Boolean);
    return rows.length ? `<div class="va-action-receipts">${rows.join('')}</div>` : '';
  }



  function collectFallbackCatalogCounts() {
    const sets = Array.isArray(window.state?.sets) ? window.state.sets : [];
    const yearMap = new Map();
    const locMap = new Map();
    const tagMap = new Map();
    for (const s of sets) {
      if (!s || typeof s !== 'object') continue;
      const dateStr = String(s.release_date || s.date || '').trim();
      if (/^[12]\d{3}/.test(dateStr)) {
        const yr = dateStr.slice(0, 4);
        yearMap.set(yr, (yearMap.get(yr) || 0) + 1);
      }
      const loc = String(s.shoot_location || s.location || '').trim();
      if (loc) {
        locMap.set(loc, (locMap.get(loc) || 0) + 1);
      }
      const rawTags = Array.isArray(s.tags)
        ? s.tags
        : (typeof s.tags === 'string' ? s.tags.split(',') : []);
      for (const t of rawTags) {
        const cleanTag = String(typeof t === 'object' ? (t?.name || '') : t).trim();
        if (cleanTag) tagMap.set(cleanTag, (tagMap.get(cleanTag) || 0) + 1);
      }
    }
    return {
      years: Array.from(yearMap.entries())
        .sort((a, b) => b[0].localeCompare(a[0]))
        .slice(0, 16)
        .map(([year, count]) => ({ year, count })),
      locations: Array.from(locMap.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 16)
        .map(([name, count]) => ({ name, count })),
      tags: Array.from(tagMap.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 18)
        .map(([name, count]) => ({ name, count }))
    };
  }

  const COMMAND_CHIP_META = {
    audit: { label: 'Audit Log', prompt: '/audit', execMode: 'run' },
    posture: { label: 'Security Posture', prompt: '/posture', execMode: 'run' },
    cache: { label: 'Cache Usage', prompt: '/cache status', execMode: 'run' },
    sync: { label: 'Sync Status', prompt: '/sync status', execMode: 'run' },
    prewarm: { label: 'Prewarm Status', prompt: '/prewarm status', execMode: 'run' },
    dlq: { label: 'AI DLQ', prompt: '/dlq status', execMode: 'run' },
    admin: { label: 'Open Admin', prompt: '/admin', execMode: 'run' },
    scene: { label: 'Scene Info', prompt: '/scene ', execMode: 'prefill' },
    clips: { label: 'List Clips', prompt: '/clips ', execMode: 'prefill' },
    findclip: { label: 'Find Clip', prompt: '/findclip ', execMode: 'prefill' },
    runtime: { label: 'Runtime', prompt: '/runtime ', execMode: 'prefill' },
    play: { label: 'Play Clip', prompt: '/play ', execMode: 'prefill' },
    seek: { label: 'Seek Time', prompt: '/seek ', execMode: 'prefill' },
    nextclip: { label: 'Next Clip', prompt: '/nextclip', execMode: 'run' },
    prevclip: { label: 'Prev Clip', prompt: '/prevclip', execMode: 'run' },
    next: { label: 'Next Set', prompt: '/next', execMode: 'run' },
    prev: { label: 'Prev Set', prompt: '/prev', execMode: 'run' },
    navmode: { label: 'Nav Mode', prompt: '/navmode ', execMode: 'prefill' },
    bust: { label: 'Bust Size', prompt: '/bust ', execMode: 'prefill' },
    measurements: { label: 'Measurements', prompt: '/measurements ', execMode: 'prefill' },
    height: { label: 'Height', prompt: '/height ', execMode: 'prefill' },
    weight: { label: 'Weight', prompt: '/weight ', execMode: 'prefill' },
    ethnicity: { label: 'Ethnicity', prompt: '/ethnicity ', execMode: 'prefill' },
    age: { label: 'Age Range', prompt: '/age ', execMode: 'prefill' },
    country: { label: 'Country', prompt: '/country ', execMode: 'prefill' },
    traits: { label: 'Traits Filter', prompt: '/traits ', execMode: 'prefill' },
    speak: { label: 'Read Aloud', prompt: '/speak', execMode: 'run' },
    mute: { label: 'Stop Voice', prompt: '/mute', execMode: 'run' },
    voice: { label: 'Voice Speaker', prompt: '/voice ', execMode: 'prefill' },
    theme: { label: 'Switch Theme', prompt: '/theme ', execMode: 'prefill' },
    mode: { label: 'Switch Engine', prompt: '/mode ', execMode: 'prefill' },
    help: { label: 'Command Help', prompt: '/help', execMode: 'run' },
    clear: { label: 'Clear Chat', prompt: '/clear', execMode: 'run' },
    totm: { label: 'Treat of Month', prompt: '/totm', execMode: 'run' },
    toty: { label: 'Treat of Year', prompt: '/toty', execMode: 'run' }
  };

  function getMergedCommandsList() {
    const primary = Array.isArray(state.commands) && state.commands.length ? state.commands : [];
    const seen = new Set();
    const out = [];
    for (const src of [primary, FALLBACK_COMMANDS]) {
      for (const cmd of src) {
        if (!cmd || !cmd.name) continue;
        const key = String(cmd.name).trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(cmd);
      }
    }
    return out;
  }

  function formatCommandChipItem(cmd) {
    const name = String(cmd.name || '').trim().toLowerCase();
    const meta = COMMAND_CHIP_META[name] || null;
    const requiresArg = Boolean(cmd.requiresArg);
    const execMode = meta ? meta.execMode : (requiresArg ? 'prefill' : 'run');
    const prompt = meta ? meta.prompt : (requiresArg ? `/${name} ` : `/${name}`);
    const label = meta ? meta.label : capitalizeLabel(name);
    const title = cmd.description
      ? `/${name} — ${cmd.description}`
      : (cmd.syntax || `/${name}`);
    return {
      cmdPrefix: `/${name}`,
      label,
      prompt,
      execMode,
      title
    };
  }

  function buildCommandDiscoverCategories() {
    const allCmds = getMergedCommandsList();
    const adminItems = [];
    const sceneItems = [];
    const attrItems = [];
    const controlItems = [];
    const studioGroups = new Map();

    const adminOrder = ['audit', 'posture', 'cache', 'sync', 'prewarm', 'dlq', 'admin'];
    const sortByNames = (arr, order) => arr.sort((a, b) => {
      const ia = order.indexOf(a.cmdPrefix.slice(1));
      const ib = order.indexOf(b.cmdPrefix.slice(1));
      if (ia === -1 && ib === -1) return a.cmdPrefix.localeCompare(b.cmdPrefix);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });

    for (const cmd of allCmds) {
      const name = String(cmd.name || '').trim().toLowerCase();
      const cat = String(cmd.category || '').trim();
      const catLower = cat.toLowerCase();

      if (catLower === 'admin & sync' || adminOrder.includes(name)) {
        adminItems.push(formatCommandChipItem(cmd));
      } else if (catLower === 'scenes & clips') {
        sceneItems.push(formatCommandChipItem(cmd));
      } else if (catLower === 'attributes') {
        attrItems.push(formatCommandChipItem(cmd));
      } else if (catLower === 'voice' || (catLower === 'navigation' && name !== 'open')) {
        controlItems.push(formatCommandChipItem(cmd));
      } else if (catLower !== 'discovery' && catLower !== 'navigation' && cat) {
        const slug = `cmd-${catLower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
        if (!studioGroups.has(slug)) {
          studioGroups.set(slug, { id: slug, label: cat, defaultLimit: 6, items: [] });
        }
        studioGroups.get(slug).items.push(formatCommandChipItem(cmd));
      }
    }

    sortByNames(adminItems, adminOrder);

    return {
      adminCategory: adminItems.length ? { id: 'cmd-admin', label: 'Admin & Sync', defaultLimit: 6, items: adminItems } : null,
      extraCategories: [
        sceneItems.length ? { id: 'cmd-scenes', label: 'Scenes & Clips', defaultLimit: 6, items: sceneItems } : null,
        attrItems.length ? { id: 'cmd-attributes', label: 'Performer Attributes', defaultLimit: 6, items: attrItems } : null,
        controlItems.length ? { id: 'cmd-controls', label: 'Voice & Controls', defaultLimit: 6, items: controlItems } : null,
        ...Array.from(studioGroups.values()).filter(g => g.items.length > 0)
      ].filter(Boolean)
    };
  }

  function buildEmptyDiscoverCategories() {
    const categories = [];
    const performerPluralCap = capitalizeLabel(state.labels?.performerPlural || 'models');
    const activeChips = Array.isArray(state.activeQuickChips) && state.activeQuickChips.length
      ? state.activeQuickChips
      : resolveActiveQuickChips();
    const commandCats = buildCommandDiscoverCategories();

    // 1. Contextual chips for the active page (only when applicable)
    const contextItems = activeChips
      .filter(c => c && (c.source === 'context' || c.source === 'custom'))
      .map(c => ({
        cmdPrefix: c.cmdPrefix || '',
        label: c.label,
        prompt: c.prompt,
        execMode: c.execMode || 'run',
        title: c.title || c.label
      }));
    if (contextItems.length > 0) {
      categories.push({
        id: 'context',
        label: 'This Page',
        defaultLimit: 6,
        items: contextItems
      });
    }

    // 2. Catalog & Insights (presets + curated discovery prompts + server starter prompts)
    const insightItems = [];
    const seenPrompts = new Set();
    const pushInsight = (label, prompt, title) => {
      const cleanPrompt = String(prompt || '').trim();
      if (!label || !cleanPrompt) return;
      const key = cleanPrompt.toLowerCase();
      if (seenPrompts.has(key)) return;
      seenPrompts.add(key);
      insightItems.push({ label, prompt: cleanPrompt, title: title || label });
    };

    pushInsight('Summarize Tags', 'Summarize archive tags', 'Summarize archive tags and top catalog categories');
    pushInsight('Vault Stats', '/stats', 'Show release, performer, and collection totals');
    pushInsight('Top Rated', '/top', 'Show top-rated releases in this vault');
    pushInsight('Random Pick', '/random', 'Pick a random release spotlight');
    pushInsight('Performer Bio', 'Generate a performer biography', 'Generate a biography for a featured performer');
    pushInsight('Archive Gaps', '/gaps', 'Check missing or unarchived release numbers');
    pushInsight('Upcoming', '/upcoming', 'Check upcoming scheduled releases');
    pushInsight('Release Years', '/years', 'Show release counts by year');
    pushInsight('Active Locations', '/locations', 'List active filming locations');

    for (const starter of (Array.isArray(state.starterPrompts) ? state.starterPrompts : [])) {
      const clean = String(starter || '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seenPrompts.has(key)) continue;
      const shortLabel = clean.replace(/^\/(who is|whois|open)\s+/i, (m, cmd) => (
        cmd.toLowerCase() === 'open' ? 'Open: ' : 'Bio: '
      ));
      pushInsight(shortLabel.slice(0, 32), clean, clean);
    }

    categories.push({
      id: 'insights',
      label: 'Catalog & Insights',
      defaultLimit: 6,
      items: insightItems
    });

    // 3. Admin & Sync commands (surfaced directly as pills for easy one-click access)
    if (commandCats.adminCategory) {
      categories.push(commandCats.adminCategory);
    }

    const fallback = (
      (!state.suggestionSeed.years?.length) ||
      (!state.suggestionSeed.locations?.length) ||
      (!state.suggestionSeed.tags?.length)
    ) ? collectFallbackCatalogCounts() : null;

    // 4. Years (with inline release counts)
    const yearPool = (Array.isArray(state.suggestionSeed.years) && state.suggestionSeed.years.length)
      ? state.suggestionSeed.years
      : (fallback?.years || []);
    if (yearPool.length > 0) {
      categories.push({
        id: 'years',
        label: 'Years',
        defaultLimit: 6,
        items: yearPool
          .map(entry => {
            const yr = String(typeof entry === 'object' ? (entry.year || entry.name || '') : entry).trim();
            const count = typeof entry === 'object' ? Number(entry.count || 0) : 0;
            return yr ? {
              label: yr,
              count: count > 0 ? count : null,
              prompt: `/years ${yr}`,
              title: `Browse releases from ${yr}`
            } : null;
          })
          .filter(Boolean)
      });
    }

    // 5. Locations (with inline counts)
    const locPool = (Array.isArray(state.suggestionSeed.locations) && state.suggestionSeed.locations.length)
      ? state.suggestionSeed.locations
      : (fallback?.locations || []);
    if (locPool.length > 0) {
      categories.push({
        id: 'locations',
        label: 'Locations',
        defaultLimit: 6,
        items: locPool
          .map(entry => {
            const name = String(typeof entry === 'object' ? (entry.name || '') : entry).trim();
            const count = typeof entry === 'object' ? Number(entry.count || 0) : 0;
            return name ? {
              label: name,
              count: count > 0 ? count : null,
              prompt: `/search --country "${name.replace(/"/g, '')}"`,
              title: `Search releases filmed in ${name}`
            } : null;
          })
          .filter(Boolean)
      });
    }

    // 6. Tags (with inline counts)
    const tagPool = (Array.isArray(state.suggestionSeed.tags) && state.suggestionSeed.tags.length)
      ? state.suggestionSeed.tags
      : (fallback?.tags || []);
    if (tagPool.length > 0) {
      categories.push({
        id: 'tags',
        label: 'Tags',
        defaultLimit: 6,
        items: tagPool
          .map(entry => {
            const name = String(typeof entry === 'object' ? (entry.name || '') : entry).trim();
            const count = typeof entry === 'object' ? Number(entry.count || 0) : 0;
            return name ? {
              label: name,
              count: count > 0 ? count : null,
              prompt: `/search ${name}`,
              title: `Search releases tagged ${name}`
            } : null;
          })
          .filter(Boolean)
      });
    }

    // 7. Top Performers (with inline release counts)
    const perfPool = Array.isArray(state.suggestionSeed.performers) ? state.suggestionSeed.performers : [];
    if (perfPool.length > 0) {
      categories.push({
        id: 'performers',
        label: `Top ${performerPluralCap}`,
        defaultLimit: 6,
        items: perfPool
          .slice(0, 18)
          .map(entry => {
            const name = String(typeof entry === 'object' ? (entry.name || '') : entry).trim();
            const count = typeof entry === 'object' ? Number(entry.releaseCount || entry.count || 0) : 0;
            return name ? {
              label: name,
              count: count > 0 ? count : null,
              prompt: `/who is ${name}`,
              title: `View dossier and releases for ${name}`
            } : null;
          })
          .filter(Boolean)
      });
    }

    // 8. Studio Shortcuts (navigation commands)
    categories.push({
      id: 'shortcuts',
      label: 'Studio Shortcuts',
      defaultLimit: 6,
      items: [
        { label: 'Photo Sets', prompt: '/open photos', title: 'Open Photo Sets gallery' },
        { label: 'Videos', prompt: '/open videos', title: 'Open Video releases' },
        { label: 'Featured', prompt: '/open featured', title: 'Open Featured spotlight' },
        { label: 'World Map', prompt: '/open map', title: 'Open filming locations World Map' },
        { label: 'Collections', prompt: '/open collections', title: 'Open Collections view' },
        { label: performerPluralCap, prompt: '/open models', title: `Open ${performerPluralCap} directory` },
        { label: 'Favorites', prompt: '/open favorites', title: 'Open saved Favorites' },
        { label: 'Age Explorer', prompt: '/open age', title: 'Open Age Explorer timeline' }
      ]
    });

    // 9. Remaining slash command categories (Scenes & Clips, Performer Attributes, Voice & Controls, studio-specific awards)
    for (const extraCat of commandCats.extraCategories) {
      categories.push(extraCat);
    }

    return categories;
  }

  function renderEmptyDiscoverHtml() {
    const categories = buildEmptyDiscoverCategories();
    const sectionsHtml = categories.map(cat => {
      const isExpanded = Boolean(state.discoverExpanded[cat.id]);
      const limit = isExpanded ? cat.items.length : (cat.defaultLimit || 6);
      const visibleItems = cat.items.slice(0, limit);
      const hiddenCount = Math.max(0, cat.items.length - visibleItems.length);
      const canToggle = cat.items.length > (cat.defaultLimit || 6);

      const toggleHtml = canToggle
        ? `<button type="button" class="va-discover-more-btn" data-va-discover-more="${escapeHtml(cat.id)}" aria-expanded="${isExpanded ? 'true' : 'false'}">${isExpanded ? 'Show less' : `Show more (+${hiddenCount})`}</button>`
        : '';

      const chipsHtml = visibleItems.map(item => {
        const execMode = item.execMode === 'prefill' ? 'prefill' : 'run';
        const hintSuffix = execMode === 'prefill' ? 'Click to fill command' : 'Shift-click to edit';
        return `
        <button
          type="button"
          class="va-discover-chip${item.cmdPrefix ? ' va-discover-chip--cmd' : ''}"
          data-va-prompt="${escapeHtml(item.prompt)}"
          data-va-exec-mode="${execMode}"
          title="${escapeHtml(`${item.title || item.label} · ${hintSuffix}`)}"
        >
          ${item.cmdPrefix ? `<code class="va-discover-chip-cmd">${escapeHtml(item.cmdPrefix)}</code>` : ''}
          <span class="va-discover-chip-label">${escapeHtml(item.label)}</span>
          ${item.count != null ? `<span class="va-discover-chip-count">${escapeHtml(String(item.count))}</span>` : ''}
        </button>
      `;
      }).join('');

      return `
        <div class="va-discover-cat" data-va-discover-cat="${escapeHtml(cat.id)}">
          <div class="va-discover-cat-head">
            <span class="va-discover-cat-label">${escapeHtml(cat.label)}</span>
            ${toggleHtml}
          </div>
          <div class="va-discover-chips">${chipsHtml}</div>
        </div>
      `;
    }).join('');

    return `<div class="va-discover-sections" role="region" aria-label="Quick Discover categories">${sectionsHtml}</div>`;
  }

  function renderMessages() {
    if (!els) return;
    if (state.messages.length === 0 && !state.isSending) {
      els.messages.innerHTML = `
        <div class="va-empty">
          <div class="va-empty-intro">
            <h3 class="va-empty-heading">Explore ${escapeHtml(state.studioName)}</h3>
            <p class="va-empty-copy">Pick a category below, ask naturally, or type <code>/</code> for commands. Shift-click any chip to edit first.</p>
          </div>
          ${renderEmptyDiscoverHtml()}
        </div>
      `;
      return;
    }

    const parts = state.messages.map((msg, msgIdx) => {
      if (msg.role === 'user') {
        return `
          <div class="va-msg va-msg--user">
            <div class="va-bubble">${renderSafeMarkdown(msg.content)}</div>
          </div>
        `;
      }

      if (msg.isError) {
        return `
          <div class="va-msg va-msg--assistant">
            <div class="va-error" role="alert">
              <div>${escapeHtml(msg.content)}</div>
              <div class="va-error-actions">
                <button type="button" class="va-action-btn" data-va-action="retry">Retry</button>
                ${state.mode === 'gemini' ? '<button type="button" class="va-action-btn va-action-btn--primary" data-va-action="switch-offline">Switch to Offline Catalog</button>' : ''}
              </div>
            </div>
          </div>
        `;
      }

      const engineLabel = msg.engine === 'offline'
        ? 'Offline Catalog'
        : (msg.engine === 'ollama' ? 'Local Ollama' : 'Gemini AI');
      const cmdSuffix = msg.commandUsed ? ` · ${msg.commandUsed}` : '';
      const isSpeaking = msgIdx === state.speakingMsgIndex;
      const speakBtnLabel = isSpeaking ? (state.ttsBusy ? 'Loading…' : 'Stop') : 'Speak';
      return `
        <div class="va-msg va-msg--assistant">
          <div class="va-bubble">${renderSafeMarkdown(msg.content)}</div>
          ${renderActionsHtml(msg.actions)}
          ${renderCardsHtml(msg.cards)}
          <div class="va-meta-row">
            <span>${escapeHtml(engineLabel + cmdSuffix)}</span>
            <button type="button" class="va-speak-btn${isSpeaking ? ' is-speaking' : ''}" data-va-speak-idx="${msgIdx}" aria-pressed="${isSpeaking ? 'true' : 'false'}" title="Read aloud with Local Qwen3-TTS">${speakBtnLabel}</button>
          </div>
        </div>
      `;
    });

    if (state.isSending) {
      parts.push(`
        <div class="va-msg va-msg--assistant" aria-label="Thinking">
          <div class="va-typing"><span></span><span></span><span></span></div>
        </div>
      `);
    }

    els.messages.innerHTML = parts.join('');
    els.messages.scrollTop = els.messages.scrollHeight;
  }

  function fillComposerWithPrompt(promptText) {
    if (!els || !els.input) return;
    const raw = String(promptText || '');
    const trimmed = raw.trim();
    if (!trimmed) return;
    const text = raw.endsWith(' ') ? `${trimmed} ` : trimmed;
    els.input.value = text;
    els.input.style.height = 'auto';
    els.input.style.height = `${Math.min(112, els.input.scrollHeight || 40)}px`;
    if (typeof els.input.focus === 'function') els.input.focus();
    if (typeof els.input.setSelectionRange === 'function') {
      els.input.setSelectionRange(text.length, text.length);
    }
    updateSlashAutocomplete();
    if (els.input.classList) {
      els.input.classList.add('va-input--chip-loaded');
      if (chipHighlightTimer && typeof clearTimeout === 'function') {
        clearTimeout(chipHighlightTimer);
      }
      if (typeof setTimeout === 'function') {
        chipHighlightTimer = setTimeout(() => {
          els.input?.classList?.remove('va-input--chip-loaded');
          chipHighlightTimer = null;
        }, 650);
      }
    }
  }

  function activateQuickChip(chip, opts = {}) {
    if (!chip || !chip.prompt || state.isSending) return;
    if ((opts && opts.editOnly) || chip.execMode === 'prefill') {
      fillComposerWithPrompt(chip.prompt);
      return;
    }
    sendMessage(chip.prompt);
  }

  function syncQuickActionUi() {
    if (!els) return;
    const chips = resolveActiveQuickChips();
    state.activeQuickChips = chips;

    if (els.quickActions) {
      els.quickActions.hidden = chips.length === 0;
      els.quickActions.classList?.toggle?.('is-expanded', Boolean(state.quickActionsExpanded));
      const disabledAttr = state.isSending ? ' disabled' : '';
      const groups = groupQuickChipsByCategory(chips);
      const expanded = Boolean(state.quickActionsExpanded);

      const groupsHtml = groups.map(group => {
        const chipsHtml = group.items.map(({ chip, idx }) => {
          const idAttr = chip.id === 'summarize-tags'
            ? ' id="vaQuickTagSummaryBtn"'
            : (chip.id === 'performer-bio' ? ' id="vaQuickPerformerBioBtn"' : '');
          const extraClass = chip.source === 'custom'
            ? ' va-quick-chip--custom'
            : (chip.source === 'context' ? ' va-quick-chip--context' : (chip.source === 'command' ? ' va-quick-chip--cmd' : ''));
          const titleText = `${chip.title || chip.label} · Shift-click to edit`;
          return `
            <button
              type="button"${idAttr}
              class="va-quick-chip${extraClass}"
              data-va-chip-idx="${idx}"
              data-va-quick-action="${escapeHtml(chip.id)}"
              title="${escapeHtml(titleText)}"${disabledAttr}
            >
              ${chip.cmdPrefix ? `<code class="va-quick-chip-cmd">${escapeHtml(chip.cmdPrefix)}</code>` : getChipIconSvg(chip.icon)}
              <span class="va-quick-chip-label">${escapeHtml(chip.label)}</span>
            </button>
          `;
        }).join('');

        return `
          <div class="va-quick-group" data-va-quick-category="${escapeHtml(group.id)}">
            <div class="va-quick-group-head">
              <span class="va-quick-group-label">${escapeHtml(group.label)}</span>
              <span class="va-quick-group-count">${group.items.length}</span>
            </div>
            <div class="va-quick-group-chips">${chipsHtml}</div>
          </div>
        `;
      }).join('');

      const expandBtnHtml = groups.length > 0
        ? `<button type="button" class="va-quick-expand-btn" data-va-quick-expand aria-expanded="${expanded ? 'true' : 'false'}">${expanded ? 'Compact' : 'Categories'}</button>`
        : '';

      els.quickActions.innerHTML = `
        <div class="va-quick-actions-head">
          <span class="va-quick-actions-title">Quick Actions</span>
          <span class="va-quick-actions-meta">${groups.length} ${groups.length === 1 ? 'group' : 'groups'}</span>
          ${expandBtnHtml}
        </div>
        <div class="va-quick-actions-body">${groupsHtml}</div>
      `;
    }

    const tagChip = chips.find(c => c.id === 'summarize-tags');
    const bioChip = chips.find(c => c.id === 'performer-bio');

    if (els.quickTagSummaryBtn) {
      const labelEl = els.quickTagSummaryBtn.querySelector('.va-quick-chip-label');
      if (labelEl && tagChip) labelEl.textContent = tagChip.label;
      if (tagChip) els.quickTagSummaryBtn.title = `${tagChip.title || tagChip.label} · Shift-click to edit`;
      els.quickTagSummaryBtn.disabled = Boolean(state.isSending);
    }

    if (els.quickPerformerBioBtn) {
      const labelEl = els.quickPerformerBioBtn.querySelector('.va-quick-chip-label');
      if (labelEl && bioChip) labelEl.textContent = bioChip.label;
      if (bioChip) els.quickPerformerBioBtn.title = `${bioChip.title || bioChip.label} · Shift-click to edit`;
      els.quickPerformerBioBtn.disabled = Boolean(state.isSending);
    }
  }

  function triggerQuickAction(actionId, opts = {}) {
    const active = Array.isArray(state.activeQuickChips)
      ? state.activeQuickChips.find(c => c && c.id === actionId)
      : null;
    if (active) {
      activateQuickChip(active, opts);
      return;
    }
    const prompt = resolveQuickActionPrompt(actionId);
    if (!prompt) return;
    activateQuickChip({ id: actionId, prompt }, opts);
  }

  function open() {
    if (!els) return;
    state.isOpen = true;
    syncQuickActionUi();
    if (state.messages.length === 0 && !state.isSending) {
      renderMessages();
    }
    els.drawer.classList.add('is-open');
    els.backdrop.classList.add('is-open');
    els.launcher.setAttribute('aria-expanded', 'true');
    setTimeout(() => els.input?.focus(), 60);
  }

  function close() {
    if (!els) return;
    stopSpeaking();
    dismissSlashMenu();
    state.isOpen = false;
    els.drawer.classList.remove('is-open');
    els.backdrop.classList.remove('is-open');
    els.launcher.setAttribute('aria-expanded', 'false');
    els.launcher.focus();
  }

  function toggle() {
    if (state.isOpen) close();
    else open();
  }

  function setMode(nextMode) {
    const raw = String(nextMode || '').toLowerCase();
    const normalized = raw === 'offline' ? 'offline' : (raw === 'ollama' ? 'ollama' : 'gemini');
    state.mode = normalized;
    saveMode();
    updateHeaderUi();
  }

  function clearHistory() {
    stopSpeaking();
    state.messages = [];
    state.lastFailedPrompt = '';
    try {
      localStorage.removeItem(historyKey());
    } catch (_) {}
    renderMessages();
  }

  async function sendMessage(rawText) {
    const text = String(rawText ?? '').trim();
    if (!text || state.isSending) return;

    stopSpeaking();
    dismissSlashMenu();

    // Fast-path local /clear and /reset commands immediately without waiting on network
    if (/^\/(?:clear|reset)$/i.test(text)) {
      if (els) {
        els.input.value = '';
        els.input.style.height = 'auto';
      }
      clearHistory();
      return;
    }

    state.lastFailedPrompt = '';
    state.messages.push({ role: 'user', content: text });
    state.isSending = true;
    if (els) {
      els.input.value = '';
      els.input.style.height = 'auto';
      els.sendBtn.disabled = true;
      syncQuickActionUi();
    }
    saveHistory();
    renderMessages();

    const historyPayload = state.messages
      .filter(m => !m.isError)
      .slice(-16, -1)
      .map(m => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: state.mode,
          message: text,
          history: historyPayload,
          modules: state.modules
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        state.lastFailedPrompt = text;
        state.messages.push({
          role: 'assistant',
          isError: true,
          content: data.error || `Request failed (${res.status}).`
        });
      } else {
        const actions = Array.isArray(data.actions) ? data.actions : [];
        if (actions.some(a => a && a.type === 'clear_history')) {
          clearHistory();
          return;
        }
        const assistantMsg = {
          role: 'assistant',
          engine: data.engine || state.mode,
          commandUsed: data.commandUsed || '',
          content: data.reply || 'Done.',
          cards: Array.isArray(data.cards) ? data.cards : [],
          actions
        };
        state.messages.push(assistantMsg);
        const newIdx = state.messages.length - 1;
        dispatchActions(actions);
        const hasVoiceAction = actions.some(a => a && (a.type === 'tts_speak' || a.type === 'tts_stop'));
        if (state.modules.ttsEnabled && state.modules.ttsAutoRead && !hasVoiceAction) {
          speakText(assistantMsg.content, newIdx);
        }
      }
    } catch (_) {
      state.lastFailedPrompt = text;
      state.messages.push({
        role: 'assistant',
        isError: true,
        content: state.mode === 'offline'
          ? 'Could not reach the local vault server.'
          : state.mode === 'ollama'
            ? 'Could not reach the local Ollama daemon. Check the endpoint in Options > Local Ollama.'
            : 'Network error contacting Gemini AI. Retry or switch to Offline Catalog.'
      });
    } finally {
      state.isSending = false;
      if (els) {
        els.sendBtn.disabled = false;
        syncQuickActionUi();
      }
      saveHistory();
      renderMessages();
    }
  }

  async function init() {
    injectStylesheet();
    mountUi();

    try {
      const res = await fetch('/api/chat/status', { cache: 'no-store' });
      if (res.ok) {
        const status = await res.json();
        state.vaultId = status.vaultId || state.vaultId;
        state.studioName = status.studioName || state.studioName;
        state.geminiAvailable = Boolean(status.geminiAvailable);
        if (status.labels && typeof status.labels === 'object') {
          state.labels = { ...state.labels, ...status.labels };
        }
        if (status.suggestionSeed && typeof status.suggestionSeed === 'object') {
          state.suggestionSeed = {
            performers: Array.isArray(status.suggestionSeed.performers) ? status.suggestionSeed.performers : [],
            tags: Array.isArray(status.suggestionSeed.tags) ? status.suggestionSeed.tags : [],
            locations: Array.isArray(status.suggestionSeed.locations) ? status.suggestionSeed.locations : [],
            years: Array.isArray(status.suggestionSeed.years) ? status.suggestionSeed.years : []
          };
        }
        if (Array.isArray(status.commands) && status.commands.length) {
          state.commands = status.commands;
        }
        if (Array.isArray(status.starterPrompts) && status.starterPrompts.length) {
          state.starterPrompts = status.starterPrompts;
        }
        if (Array.isArray(status.quickActions) && status.quickActions.length) {
          state.quickActions = status.quickActions;
        }
        if (Array.isArray(status.ollamaPresets) && status.ollamaPresets.length) {
          state.ollamaPresets = status.ollamaPresets;
        }
        if (Array.isArray(status.ttsPresets) && status.ttsPresets.length) {
          state.ttsPresets = status.ttsPresets;
        }
        if (Array.isArray(status.ttsVoices) && status.ttsVoices.length) {
          state.ttsVoices = status.ttsVoices;
        }
        if (Array.isArray(status.ttsLanguages) && status.ttsLanguages.length) {
          state.ttsLanguages = status.ttsLanguages;
        }
      }
    } catch (_) {
      state.geminiAvailable = false;
    }

    loadPersistedState();
    syncModulesUi();
    syncQuickActionUi();
    updateHeaderUi();
    renderMessages();

    // Background-warm full vault performer roster from /api/models for 0ms local /open & write suggestions
    try {
      const modelsRes = await fetch('/api/models', { cache: 'no-store' });
      if (modelsRes.ok) {
        const rawModels = await modelsRes.json();
        if (Array.isArray(rawModels) && rawModels.length > 0) {
          const normalized = rawModels
            .filter(m => m && m.name)
            .map(m => ({
              name: String(m.name).trim(),
              slug: String(m.slug || '').trim(),
              country: String(m.country || '').trim(),
              releaseCount: Number(m.set_count || m.releaseCount || 0)
            }));
          state.suggestionSeed.performers = mergeNamedPool(state.suggestionSeed.performers, normalized);
          if (state.messages.length === 0 && !state.isSending) {
            renderMessages();
          }
          if (state.isOpen && els && els.input && els.input.value.trim()) {
            updateSlashAutocomplete(true);
          }
        }
      }
    } catch (_) {}
  }

  window.ArchiveAssistant = {
    open,
    close,
    toggle,
    setMode,
    setSettingsTab,
    probeOllamaModels,
    probeTtsServer,
    speakText,
    stopSpeaking,
    addCustomAlias,
    removeCustomAlias,
    addCustomChip,
    removeCustomChip,
    togglePresetChip,
    resetQuickChips,
    activateQuickChip,
    getActiveQuickChips: () => state.activeQuickChips.slice(),
    getQuickChipGroups: () => groupQuickChipsByCategory(state.activeQuickChips),
    getDiscoverCategories: () => buildEmptyDiscoverCategories(),
    setQuickActionsExpanded: (expanded) => {
      state.quickActionsExpanded = Boolean(expanded);
      syncQuickActionUi();
    },
    triggerQuickAction,
    getMode: () => state.mode,
    getModules: () => ({ ...state.modules }),
    getCommands: () => state.commands.slice(),
    dispatchActions,
    sendMessage,
    clearHistory
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
