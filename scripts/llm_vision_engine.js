/**
 * StudioSites Unified Local LLM & Multimodal Vision Engine
 * Supports:
 *  - Dynamic Model Auto-Discovery across Ollama (`GET /api/tags`), OpenAI-Compatible (`GET /v1/models`), and local Ollama disk manifests
 *  - Complete 4-Tier Curated Model Matrix (Tier 1 Ultra-Fast, Tier 2 Flagship Editorial, Tier 3 Multimodal Vision, Tier 4 Vector Embeddings)
 *  - Studio-Specific Aesthetic Persona Presets across all 9 Studio Vaults
 *  - Direct Base64 Multimodal Keyframe & Cover Inspection + Studio Editorial Synopsis Generation
 *  - Deterministic Studio-Persona Synthesizer Fallback when offline
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const STUDIO_SITES_ROOT = path.resolve(__dirname, '..');

/**
 * Standardized 4-Tier Local LLM & Multimodal Vision Models Matrix
 */
const MODEL_TIERS = {
  tier1: [
    {
      id: 'llama3.2:3b',
      name: 'Llama 3.2 (3B)',
      tier: 'Tier 1',
      category: 'Ultra-Fast Editorial & Summary Chips',
      vram: '<2.2 GB VRAM, 80+ tok/s',
      vision: false,
      desc: 'Primary low-latency model (<2.2 GB VRAM, 80+ tok/s) for gallery card synopses, quick tags, and instant query parsing.'
    },
    {
      id: 'llama3.2:1b',
      name: 'Llama 3.2 (1B)',
      tier: 'Tier 1',
      category: 'Ultra-Fast Editorial & Summary Chips',
      vram: '<1.2 GB VRAM, 100+ tok/s',
      vision: false,
      desc: 'Ultra-light edge inference model for instant search query expansion and lightweight metadata chips.'
    },
    {
      id: 'qwen2.5:3b',
      name: 'Qwen 2.5 (3B)',
      tier: 'Tier 1',
      category: 'Ultra-Fast Editorial & Summary Chips',
      vram: '<2.5 GB VRAM',
      vision: false,
      desc: 'High-density edge multilingual model for international performer alias resolution and foreign title translation.'
    },
    {
      id: 'qwen2.5:1.5b',
      name: 'Qwen 2.5 (1.5B)',
      tier: 'Tier 1',
      category: 'Ultra-Fast Editorial & Summary Chips',
      vram: '<1.5 GB VRAM',
      vision: false,
      desc: 'Ultra-compact multilingual edge model for quick foreign-language alias and title translation.'
    },
    {
      id: 'phi3.5:3.8b',
      name: 'Phi 3.5 (3.8B)',
      tier: 'Tier 1',
      category: 'Ultra-Fast Editorial & Summary Chips',
      vram: '<2.6 GB VRAM',
      vision: false,
      desc: 'Compact high-reasoning instruction model with strict JSON formatting compliance for metadata synthesis.'
    }
  ],
  tier2: [
    {
      id: 'llama3.1:8b-instruct',
      name: 'Llama 3.1 Instruct (8B)',
      tier: 'Tier 2',
      category: 'Flagship Editorial Prose & Deep Biographies',
      vram: '~5.5 GB VRAM',
      vision: false,
      desc: 'Flagship workhorse for deep performer biographies, career retrospectives, co-star chemistry commentary, and awards contextualization.'
    },
    {
      id: 'qwen3.5:9b',
      name: 'Qwen 3.5 (9B)',
      tier: 'Tier 2',
      category: 'Flagship Editorial Prose & Deep Biographies',
      vram: '~6.8 GB VRAM',
      vision: true,
      desc: 'Next-generation native multimodal & multilingual reasoning workhorse with 262k context for deep career filmography analysis and European muse retrospectives.'
    },
    {
      id: 'phi4:14b',
      name: 'Phi 4 (14B)',
      tier: 'Tier 2',
      category: 'Flagship Editorial Prose & Deep Biographies',
      vram: '~9.5 GB VRAM',
      vision: false,
      desc: 'Advanced synthetic-data reasoning model (14B) delivering elevated editorial prose, classical atelier critiques, and deep narrative retrospectives.'
    },
    {
      id: 'mistral:7b-instruct',
      name: 'Mistral Instruct (7B)',
      tier: 'Tier 2',
      category: 'Flagship Editorial Prose & Deep Biographies',
      vram: '~5.0 GB VRAM',
      vision: false,
      desc: 'High-coherence reasoning for long-form narrative arcs, cinema scene progression breakdowns, and sensual tone-tagged editorial copy.'
    },
    {
      id: 'mistral-nemo:12b',
      name: 'Mistral NeMo (12B)',
      tier: 'Tier 2',
      category: 'Flagship Editorial Prose & Deep Biographies',
      vram: '~7.5 GB VRAM',
      vision: false,
      desc: 'Sensual, highly articulate scene progression writer with explicit-aware chapter breakdowns and deep narrative pacing.'
    },
    {
      id: 'qwen2.5:7b-instruct',
      name: 'Qwen 2.5 Instruct (7B)',
      tier: 'Tier 2',
      category: 'Flagship Editorial Prose & Deep Biographies',
      vram: '~5.0 GB VRAM',
      vision: false,
      desc: 'Proven multilingual engine for translating European, Czech, Hungarian, and Japanese muse profiles and production notes.'
    },
    {
      id: 'qwen2.5:14b-instruct',
      name: 'Qwen 2.5 Instruct (14B)',
      tier: 'Tier 2',
      category: 'Flagship Editorial Prose & Deep Biographies',
      vram: '~9.0 GB VRAM',
      vision: false,
      desc: 'Flagship multilingual engine for translating international muse profiles, background trivia, and production notes.'
    },
    {
      id: 'deepseek-r1:8b',
      name: 'DeepSeek R1 (8B)',
      tier: 'Tier 2',
      category: 'Flagship Editorial Prose & Deep Biographies',
      vram: '~5.5 GB VRAM',
      vision: false,
      desc: 'Chain-of-thought reasoning model for complex co-star relationship graphs, multi-model chemistry analysis, and catalog anomaly audits.'
    },
    {
      id: 'deepseek-r1:14b',
      name: 'DeepSeek R1 (14B)',
      tier: 'Tier 2',
      category: 'Flagship Editorial Prose & Deep Biographies',
      vram: '~9.0 GB VRAM',
      vision: false,
      desc: 'Extended 14B chain-of-thought reasoning model for multi-vault filmography synthesis and catalog anomaly audits.'
    }
  ],
  tier3: [
    {
      id: 'llama3.2-vision:11b',
      name: 'Llama 3.2 Vision (11B)',
      tier: 'Tier 3',
      category: 'Multimodal Vision — Keyframe & Cover Inspection',
      vram: '~8.0 GB VRAM',
      vision: true,
      desc: 'Flagship multimodal model for direct inspection of release covers and video keyframes (detecting lingerie fabrics, architectural interior settings, lighting styles, and pose geometry).'
    },
    {
      id: 'qwen3-vl:8b',
      name: 'Qwen 3-VL (8B)',
      tier: 'Tier 3',
      category: 'Multimodal Vision — Keyframe & Cover Inspection',
      vram: '~6.5 GB VRAM',
      vision: true,
      desc: 'High-resolution spatial comprehension, fine-grained contact sheet inspection, and pose, attire, and studio setting recognition.'
    },
    {
      id: 'qwen3-vl:4b',
      name: 'Qwen 3-VL (4B)',
      tier: 'Tier 3',
      category: 'Multimodal Vision — Keyframe & Cover Inspection',
      vram: '<4.0 GB VRAM',
      vision: true,
      desc: 'Edge-friendly (<4 GB VRAM) multimodal vision model for fast video keyframe and cover pose, attire, and lighting inspection.'
    },
    {
      id: 'minicpm-v:8b',
      name: 'MiniCPM-V (8B)',
      tier: 'Tier 3',
      category: 'Multimodal Vision — Keyframe & Cover Inspection',
      vram: '~5.5 GB VRAM',
      vision: true,
      desc: 'High-efficiency multimodal model with superior OCR, watermark detection, and spatial detail recognition on 10-column contact sheets.'
    },
    {
      id: 'llava:7b',
      name: 'LLaVA (7B)',
      tier: 'Tier 3',
      category: 'Multimodal Vision — Keyframe & Cover Inspection',
      vram: '~5.0 GB VRAM',
      vision: true,
      desc: 'Classical open vision-language baseline for zero-shot pose, outfit, and scene description.'
    },
    {
      id: 'llava:13b',
      name: 'LLaVA (13B)',
      tier: 'Tier 3',
      category: 'Multimodal Vision — Keyframe & Cover Inspection',
      vram: '~8.5 GB VRAM',
      vision: true,
      desc: 'High-capacity 13B open vision-language model for detailed pictorial and keyframe analysis.'
    }
  ],
  tier4: [
    {
      id: 'nomic-embed-text',
      name: 'Nomic Embed Text',
      tier: 'Tier 4',
      category: 'Vector Embeddings — Semantic Catalog Search',
      vram: '<1.0 GB VRAM',
      vision: false,
      desc: 'Matryoshka 768/512/256-dim embeddings for natural language semantic search across set descriptions, performer bios, and tags.'
    },
    {
      id: 'bge-m3',
      name: 'BGE-M3',
      tier: 'Tier 4',
      category: 'Vector Embeddings — Semantic Catalog Search',
      vram: '<1.5 GB VRAM',
      vision: false,
      desc: 'Dense multilingual embeddings for cross-studio federated semantic retrieval.'
    },
    {
      id: 'all-minilm-l6-v2',
      name: 'All-MiniLM-L6-v2',
      tier: 'Tier 4',
      category: 'Vector Embeddings — Semantic Catalog Search',
      vram: '<0.5 GB VRAM',
      vision: false,
      desc: 'Ultra-compact 384-dim embeddings for instant CPU-only vector similarity search.'
    }
  ]
};

const STANDARDIZED_MODELS_PREFERENCE = [
  'llama3.2-vision:11b',
  'qwen3-vl:8b',
  'minicpm-v:8b',
  'qwen3-vl:4b',
  'llava:13b',
  'llava:7b',
  'qwen3.5:9b',
  'llama3.1:8b-instruct',
  'phi4:14b',
  'mistral-nemo:12b',
  'mistral:7b-instruct',
  'qwen2.5:14b-instruct',
  'qwen2.5:7b-instruct',
  'deepseek-r1:14b',
  'deepseek-r1:8b',
  'llama3.2:3b',
  'phi3.5:3.8b',
  'qwen2.5:3b',
  'llama3.2:1b',
  'qwen2.5:1.5b'
];

/**
 * Studio-Specific Aesthetic Persona Presets Across All 9 Vaults
 */
const STUDIO_PERSONA_PRESETS = {
  AdultSite: {
    id: 'itc',
    folder: 'AdultSite',
    studioName: 'InTheCrack',
    name: 'InTheCrack 4K Cinema Studio Archive',
    shortDesc: 'Sensual, highly articulate, anatomically detailed chapter breakdowns',
    tone: 'High-detail, sensual, anatomically articulate editorial tone with chapter-by-chapter pacing, macro camera focus, and intimate studio lighting breakdowns.',
    systemPrompt: 'You are the master editorial archivist for InTheCrack 4K Cinema. Write with sensual precision, highlighting macro camera framing, studio key-light contrast, anatomical poise, and chapter-by-chapter progression.',
    options: { temperature: 0.70, num_predict: 240 },
    vocabulary: {
      attire: ['sheer black lace bodysuit', 'high-cut satin lingerie', 'minimalist silk loungewear', 'bespoke studio couture'],
      setting: ['high-contrast obsidian studio stage', 'sun-drenched private penthouse balcony', 'minimalist architectural loft', 'velvet-draped portrait suite'],
      lighting: ['crisp 4K macro key-lighting with warm rim highlights', 'sculpted chiaroscuro studio illumination', 'natural golden-hour side light with soft fill'],
      pose: ['expressive macro close-up portraiture', 'poised reclining silhouette transitions', 'commanding direct-to-lens camera presence']
    }
  },
  DigitalDesire: {
    id: 'dd',
    folder: 'DigitalDesire',
    studioName: 'DigitalDesire',
    name: 'DigitalDesire Haute Couture & Glamour',
    shortDesc: 'Haute couture, high-fashion glamour, runway styling editorial',
    tone: 'Haute couture, high-fashion glamour, and runway styling editorial with luxury fashion magazine sophistication.',
    systemPrompt: 'You are the Creative Editor-in-Chief for DigitalDesire. Write in a high-fashion editorial voice celebrating haute couture fabrics, runway poise, luxury architectural locations, and editorial photography.',
    options: { temperature: 0.70, num_predict: 230 },
    vocabulary: {
      attire: ['haute couture silk evening gown & sheer corset', 'tailored Parisian lace ensemble with stiletto heels', 'metallic runway swimwear & gold body jewelry'],
      setting: ['neoclassical marble villa colonnade', 'Modernist glass penthouse overlooking the skyline', 'private Mediterranean yacht sundeck'],
      lighting: ['high-fashion beauty-dish illumination with specular highlights', 'editorial silver-reflector daylight balance', 'dramatic noir editorial spot lighting'],
      pose: ['haute-couture runway contrapposto stance', 'elongated editorial lounging geometry', 'commanding high-fashion cover framing']
    }
  },
  MetArtArchive: {
    id: 'metart',
    folder: 'MetArtArchive',
    studioName: 'MetArt & MetArtX',
    name: 'MetArt Classical European Atelier',
    shortDesc: 'Classical European atelier, fine-art figure studies, and muse critiques',
    tone: 'Classical European atelier, fine-art figure studies, natural light appreciation, and refined muse critiques.',
    systemPrompt: 'You are the Senior Curator for the MetArt Fine-Art Atelier. Write in a contemplative, museum-grade curatorial voice focusing on classical figure composition, natural directional light, European aesthetics, and artistic harmony.',
    options: { temperature: 0.65, num_predict: 230 },
    vocabulary: {
      attire: ['unadorned classical fine-art figure study', 'draped ivory linen sheer wrap', 'delicate vintage floral lace camisole'],
      setting: ['sunlit European atelier with tall casement windows', 'secluded Aegean coastal cove with weathered stone', 'classical bohemian loft with antique timber floors'],
      lighting: ['diffused North-window Vermeer natural daylight', 'golden Mediterranean late-afternoon backlighting', 'soft medium-format tonal gradation'],
      pose: ['classical neoclassical reclining odalisque composition', 'graceful three-quarter profile figure study', 'serene introspective fine-art portraiture']
    }
  },
  TwistysArchive: {
    id: 'twistys',
    folder: 'TwistysArchive',
    studioName: 'TwistysArchive',
    name: 'Twistys Pop Glamour & Treat of the Month',
    shortDesc: 'Pop glamour, energetic, playful, Treat of the Month awards accolades',
    tone: 'Pop glamour, energetic, playful, sun-kissed California vibrancy, and Treat of the Month awards accolades.',
    systemPrompt: 'You are the Feature Editor for Twistys Glamour Archive. Write with vibrant, playful, sun-drenched pop-glamour energy, spotlighting charismatic smiles, vibrant wardrobe styling, and Treat of the Month star power.',
    options: { temperature: 0.72, num_predict: 220 },
    vocabulary: {
      attire: ['vibrant neon two-piece bikini & playful crop top', 'pastel satin lingerie set with thigh-high stockings', 'sun-kissed poolside glamour resort wear'],
      setting: ['Beverly Hills poolside cabana & palm terrace', 'bright Malibu beachfront sun room', 'colorful pop-art luxury bedroom suite'],
      lighting: ['high-key California sunshine with vibrant color saturation', 'warm ring-lit glamour key light', 'sparkling poolside bounce illumination'],
      pose: ['playful over-the-shoulder glance with radiant smile', 'dynamic sun-lounger glamour framing', 'energetic centerfold showcase pose']
    }
  },
  GiveMePink: {
    id: 'gmp',
    folder: 'GiveMePink',
    studioName: 'GiveMePink',
    name: 'GiveMePink Neon Noir & Sensual Cinema',
    shortDesc: 'Sensual fetish, high-gloss latex/nylon aesthetics, explicit cinema',
    tone: 'Sensual sapphic & solo fetish glamour, high-gloss latex/nylon textures, neon-noir atmosphere, and magnetic intimacy.',
    systemPrompt: 'You are the Editorial Director for GiveMePink Cinema. Write in a sultry, tactile, neon-noir voice emphasizing high-gloss satin, nylon and lace textures, intimate sapphic chemistry, and atmospheric lighting.',
    options: { temperature: 0.70, num_predict: 220 },
    vocabulary: {
      attire: ['high-gloss rose-pink satin corset & sheer nylon stockings', 'black French lace babydoll with garter straps', 'sleek form-fitting couture bodysuit'],
      setting: ['velvet-lit boudoir with neon-rose ambient accents', 'plush silk-draped master suite', 'intimate mirrored dressing lounge'],
      lighting: ['warm magenta and amber neon-noir rim lighting', 'soft-focus boudoir glow with specular fabric sheen', 'intimate low-key cinema lighting'],
      pose: ['intimate close-range boudoir framing', 'languid silk-sheet reclining arch', 'alluring direct eye-contact closeup']
    }
  },
  Girlsway: {
    id: 'gw',
    folder: 'Girlsway',
    studioName: 'Girlsway',
    name: 'Girlsway All-Girl Romance & Narrative Cinema',
    shortDesc: 'All-girl romance cinema, narrative drama, emotional intimacy',
    tone: 'All-girl romance cinema, character-driven narrative drama, emotional intimacy, and co-star chemistry.',
    systemPrompt: 'You are the Story & Cinema Critic for Girlsway Vault. Write with warmth, narrative sophistication, and romantic depth, emphasizing character dynamics, co-star chemistry, and cinematic storytelling.',
    options: { temperature: 0.68, num_predict: 240 },
    vocabulary: {
      attire: ['coordinated silk loungewear & delicate lace bralettes', 'contemporary cinematic wardrobe & evening attire', 'intimate bridal-white lace ensembles'],
      setting: ['contemporary designer living room & master suite', 'candlelit boutique hotel penthouse', 'sunlit suburban conservatory'],
      lighting: ['warm cinematic 35mm narrative key-lighting', 'soft twilight mauve and tungsten practical lamps', 'intimate two-shot shallow depth-of-field'],
      pose: ['emotionally charged two-shot profile framing', 'tender face-to-face narrative close-up', 'naturalistic cinematic blocking']
    }
  },
  CinemaVault: {
    id: 'cv',
    folder: 'CinemaVault',
    studioName: 'CinemaVault',
    name: 'CinemaVault Prestige Feature Cinema',
    shortDesc: 'Prestige feature cinema, director filmography retrospectives',
    tone: 'Prestige feature cinema, auteur directorial blocking, widescreen anamorphic composition, and Criterion-style film notes.',
    systemPrompt: 'You are the Chief Film Historian for CinemaVault. Write in an authoritative Criterion-Collection style critical voice analyzing directorial blocking, anamorphic cinematography, production design, and dramatic performance.',
    options: { temperature: 0.60, num_predict: 250 },
    vocabulary: {
      attire: ['bespoke period-authentic wardrobe & tailored evening wear', 'cinematic noir trench & silk slip dress', 'signature theatrical costume design'],
      setting: ['architectural soundstage & location film set', 'grand mahogany library & spiral staircase estate', 'atmospheric widescreen urban penthouse'],
      lighting: ['anamorphic 2.39:1 theatrical tungsten cinematography', 'moody neo-noir Venetian-blind chiaroscuro', 'precision dolly-tracked three-point cinema lighting'],
      pose: ['dramatic widescreen master-shot blocking', 'intense cinematic close-up reaction framing', 'choreographed multi-actor scene composition']
    }
  },
  WeLiveTogether: {
    id: 'wlt',
    folder: 'WeLiveTogether',
    studioName: 'WeLiveTogether',
    name: 'WeLiveTogether Candid Reality Loft',
    shortDesc: 'Candid reality loft, roommate chemistry, girl-next-door voyeurism',
    tone: 'Candid Miami reality loft atmosphere, spontaneous roommate chemistry, girl-next-door warmth, and unscripted intimacy.',
    systemPrompt: 'You are the Chronicle Producer for WeLiveTogether Loft Archive. Write with an authentic, sun-soaked Miami reality-loft energy capturing spontaneous roommate camaraderie, candid lifestyle moments, and electric chemistry.',
    options: { temperature: 0.70, num_predict: 230 },
    vocabulary: {
      attire: ['casual cotton crop-tops, cheeky lounge shorts & bikinis', 'post-poolside towels & relaxed roommate sleepwear', 'playful pastel lingerie'],
      setting: ['sun-drenched Miami open-plan reality loft', 'loft jacuzzi terrace & sunlit living room sectional', 'shared upstairs roommate bedroom'],
      lighting: ['naturalistic multi-angle handheld daylight', 'warm afternoon Florida sun streaming through loft blinds', 'intimate evening bedside lamp glow'],
      pose: ['spontaneous candid roommate laughter & embrace', 'relaxed couch lounging two-shot', 'intimate handheld POV perspective']
    }
  },
  PenthouseArchive: {
    id: 'penthouse',
    folder: 'PenthouseArchive',
    studioName: 'Penthouse Gold',
    name: 'Penthouse Gold Heritage Editorial',
    shortDesc: 'Heritage gold editorial, Pet of the Month pictorial reviews',
    tone: 'Heritage gold magazine editorial, Pet of the Month/Year pictorial prestige, sumptuous set dressing, and collector centerfold gravitas.',
    systemPrompt: 'You are the Senior Pictorial Editor for Penthouse Gold Archive. Write in a timeless, opulent magazine prose celebrating Pet of the Month heritage, lavish velvet-and-gold set design, and iconic centerfold artistry.',
    options: { temperature: 0.65, num_predict: 240 },
    vocabulary: {
      attire: ['opulent gold-embroidered corset, pearls & sheer stockings', 'signature Penthouse Pet satin robe & heels', 'classic centerfold high-glamour lingerie'],
      setting: ['gilded estate drawing room with crystal chandeliers', 'plush fur-draped fireside sunken lounge', 'classic studio centerfold backdrop'],
      lighting: ['sumptuous warm-gold magazine key-light with soft diffusion', 'classic medium-format centerfold studio flash', 'rich amber fireside illumination'],
      pose: ['iconic double-page centerfold reclining spread', 'regal Pet of the Month tiara & portrait stance', 'timeless over-the-shoulder pictorial framing']
    }
  }
};

function resolveStudioPersona(studioOrId = 'AdultSite') {
  if (!studioOrId) return STUDIO_PERSONA_PRESETS.AdultSite;
  if (STUDIO_PERSONA_PRESETS[studioOrId]) return STUDIO_PERSONA_PRESETS[studioOrId];
  const lower = String(studioOrId).toLowerCase();
  for (const preset of Object.values(STUDIO_PERSONA_PRESETS)) {
    if (
      preset.id.toLowerCase() === lower ||
      preset.folder.toLowerCase() === lower ||
      preset.studioName.toLowerCase() === lower
    ) {
      return preset;
    }
  }
  return STUDIO_PERSONA_PRESETS.AdultSite;
}

function getAllCatalogModelsFlat() {
  return [
    ...MODEL_TIERS.tier3,
    ...MODEL_TIERS.tier2,
    ...MODEL_TIERS.tier1,
    ...MODEL_TIERS.tier4
  ];
}

function isVisionCapableModel(modelId = '') {
  const m = String(modelId || '').toLowerCase();
  if (
    m.includes('vision') ||
    m.includes('-vl') ||
    m.includes('llava') ||
    m.includes('minicpm-v') ||
    m.includes('qwen3.5') ||
    m.includes('moondream') ||
    m.includes('bakllava') ||
    m.includes('gpt-4o') ||
    m.includes('pixtral') ||
    m.includes('gemma3')
  ) {
    return true;
  }
  const catalogMatch = getAllCatalogModelsFlat().find(item => item.id.toLowerCase() === m);
  return Boolean(catalogMatch && catalogMatch.vision);
}

/**
 * Match a requested model ID against installed models intelligently
 */
function findMatchingInstalledModel(preferredId, installedModels = []) {
  if (!Array.isArray(installedModels) || installedModels.length === 0) return null;
  if (installedModels.includes(preferredId)) return preferredId;
  const basePreferred = String(preferredId || '').split(':')[0];
  const exactBaseMatch = installedModels.find(m => m === basePreferred);
  if (exactBaseMatch) return exactBaseMatch;
  const tagMatch = installedModels.find(
    m => m.startsWith(basePreferred + ':') || (preferredId.includes(':') && m.startsWith(preferredId))
  );
  if (tagMatch) return tagMatch;
  const baseInstalledMatch = installedModels.find(m => m.split(':')[0] === basePreferred);
  return baseInstalledMatch || null;
}

/**
 * Inspect local Ollama disk manifests ($HOME/.ollama/models/manifests) when daemon is offline
 */
function scanLocalDiskOllamaManifests() {
  try {
    const manifestRoot = path.join(os.homedir(), '.ollama', 'models', 'manifests');
    if (!fs.existsSync(manifestRoot)) return [];
    const discovered = [];
    function walk(dir) {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.isFile()) {
          const rel = path.relative(manifestRoot, full).replace(/\\/g, '/');
          // e.g. registry.ollama.ai/library/llama3.2/3b -> llama3.2:3b
          const parts = rel.split('/');
          if (parts.length >= 2) {
            const tag = parts[parts.length - 1];
            const modelName = parts[parts.length - 2];
            discovered.push(`${modelName}:${tag}`);
          }
        }
      }
    }
    walk(manifestRoot);
    return Array.from(new Set(discovered));
  } catch (_) {
    return [];
  }
}

const ALLOWED_LOCAL_LLM_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  '[::1]',
  'host.docker.internal',
  'ollama'
]);

const ALLOWED_VISION_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

/**
 * Validates that a local LLM / Ollama endpoint URL uses http/https and targets
 * only an approved local host (or explicitly configured ALLOWED_OLLAMA_HOSTS).
 * Blocks cloud metadata services, arbitrary LAN scanning, and embedded credentials.
 */
function validateLocalLlmUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch (_) {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === '0.0.0.0' || host === '169.254.169.254' || host.startsWith('169.254.') || host.endsWith('.internal')) {
    return null;
  }

  const extraHosts = String(process.env.ALLOWED_OLLAMA_HOSTS || '')
    .split(',')
    .map(h => h.trim().toLowerCase())
    .filter(Boolean);
  const isAllowed = ALLOWED_LOCAL_LLM_HOSTS.has(host) || extraHosts.includes(host);
  if (!isAllowed) return null;

  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

/**
 * Dynamic Model Auto-Discovery:
 * Probes Ollama (`GET /api/tags`) and OpenAI-compatible (`GET /v1/models`) endpoints
 */
async function discoverLocalModels(endpointUrl = 'http://localhost:11434') {
  const cleanUrl = validateLocalLlmUrl(String(endpointUrl || 'http://localhost:11434'));
  if (!cleanUrl) {
    return {
      online: false,
      provider: 'blocked',
      endpointUrl: '',
      models: [],
      modelDetails: [],
      error: 'Blocked endpoint URL: only local Ollama/LM Studio hosts are permitted'
    };
  }
  const isOpenAiEndpoint = /\/v1$/i.test(cleanUrl) || cleanUrl.includes(':1234') || cleanUrl.includes(':8000');

  // 1. Try Ollama /api/tags first (unless explicitly /v1)
  if (!/\/v1$/i.test(cleanUrl)) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1800);
      const res = await fetch(`${cleanUrl}/api/tags`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        const rawModels = Array.isArray(data.models) ? data.models : [];
        const models = rawModels.map(m => m.name);
        return {
          online: true,
          provider: 'ollama',
          endpointUrl: cleanUrl,
          models,
          modelDetails: rawModels.map(m => ({
            name: m.name,
            size: m.size || 0,
            parameterSize: m.details?.parameter_size || '',
            family: m.details?.family || '',
            quantizationLevel: m.details?.quantization_level || '',
            vision: isVisionCapableModel(m.name)
          }))
        };
      }
    } catch (_) {}
  }

  // 2. Try OpenAI-compatible /v1/models fallback (LM Studio, vLLM, LocalAI, Jan, Ollama /v1)
  const v1Base = /\/v1$/i.test(cleanUrl) ? cleanUrl : `${cleanUrl}/v1`;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${v1Base}/models`, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      const rawModels = Array.isArray(data.data) ? data.data : [];
      const models = rawModels.map(m => m.id).filter(Boolean);
      return {
        online: true,
        provider: isOpenAiEndpoint ? 'openai-compatible' : 'ollama-v1',
        endpointUrl: cleanUrl,
        models,
        modelDetails: rawModels.map(m => ({
          name: m.id,
          size: 0,
          parameterSize: '',
          family: m.owned_by || 'local-openai',
          quantizationLevel: '',
          vision: isVisionCapableModel(m.id)
        }))
      };
    }
  } catch (_) {}

  // 3. Offline: check disk manifests so user still sees any weights downloaded on disk
  const diskModels = scanLocalDiskOllamaManifests();
  return {
    online: false,
    provider: isOpenAiEndpoint ? 'openai-compatible' : 'ollama',
    endpointUrl: cleanUrl,
    models: diskModels,
    diskCachedModels: diskModels,
    modelDetails: diskModels.map(name => ({
      name,
      size: 0,
      parameterSize: name.split(':')[1] || '',
      family: name.split(':')[0] || '',
      quantizationLevel: 'disk-cached',
      vision: isVisionCapableModel(name)
    }))
  };
}

/**
 * Backward-compatible alias for checkOllamaHealth
 */
async function checkOllamaHealth(ollamaUrl = 'http://localhost:11434') {
  return discoverLocalModels(ollamaUrl);
}

/**
 * Parse basic image dimensions & format from buffer (JPEG, PNG, WebP) without native dependencies
 */
function inspectImageBufferMeta(buf, filePath = '') {
  if (!Buffer.isBuffer(buf) || buf.length < 24) {
    return { format: path.extname(filePath).replace('.', '').toUpperCase() || 'JPEG', width: 1400, height: 933, sizeBytes: buf ? buf.length : 0 };
  }
  const sizeBytes = buf.length;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return { format: 'PNG', width, height, sizeBytes };
  }
  // WebP
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8 ' && buf.length >= 30) {
      const width = buf.readUInt16LE(26) & 0x3fff;
      const height = buf.readUInt16LE(28) & 0x3fff;
      return { format: 'WEBP', width, height, sizeBytes };
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
      const width = 1 + (((b1 & 0x3f) << 8) | b0);
      const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      return { format: 'WEBP', width, height, sizeBytes };
    }
    return { format: 'WEBP', width: 1200, height: 800, sizeBytes };
  }
  // JPEG
  if (buf[0] === 0xFF && buf[1] === 0xD8) {
    let offset = 2;
    while (offset < buf.length - 9) {
      if (buf[offset] !== 0xFF) { offset++; continue; }
      const marker = buf[offset + 1];
      if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
        const height = buf.readUInt16BE(offset + 5);
        const width = buf.readUInt16BE(offset + 7);
        return { format: 'JPEG', width, height, sizeBytes };
      }
      const segLen = buf.readUInt16BE(offset + 2);
      if (segLen < 2) break;
      offset += 2 + segLen;
    }
    return { format: 'JPEG', width: 1400, height: 933, sizeBytes };
  }
  return { format: 'IMAGE', width: 1400, height: 933, sizeBytes };
}

/**
 * Load an image (from local path or remote URL) into Base64 + metadata for Vision LLM inspection
 */
async function loadImageAsBase64(imageRef, studioRoot) {
  if (!imageRef) return null;
  try {
    // 1. Data URL
    if (String(imageRef).startsWith('data:image/')) {
      const parts = String(imageRef).split(',');
      const b64 = parts[1] || '';
      const buf = Buffer.from(b64, 'base64');
      return {
        base64: b64,
        mimeType: 'image/jpeg',
        source: 'data-url',
        meta: inspectImageBufferMeta(buf)
      };
    }

    // 2. Remote HTTP/HTTPS URLs are blocked to prevent outbound server-side fetches
    if (/^(?:https?:)?\/\//i.test(imageRef)) {
      return null;
    }

    // 3. Studio-confined local image file path only (strict boundary + image extension check)
    if (!studioRoot) return null;
    const cleaned = String(imageRef).replace(/^[/\\]+/, '');
    if (!cleaned || cleaned.includes('\0')) return null;

    const allowedRoots = [
      path.resolve(studioRoot, 'media'),
      path.resolve(studioRoot, 'cache'),
      path.resolve(studioRoot, 'client'),
      path.resolve(studioRoot)
    ];

    for (const rootDir of allowedRoots) {
      const candidate = path.resolve(rootDir, cleaned);
      if (!candidate.startsWith(rootDir + path.sep)) continue;
      const ext = path.extname(candidate).toLowerCase();
      if (!ALLOWED_VISION_IMAGE_EXTS.has(ext)) continue;
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const buf = fs.readFileSync(candidate);
        const meta = inspectImageBufferMeta(buf, candidate);
        return {
          base64: buf.toString('base64'),
          mimeType: meta.format === 'PNG' ? 'image/png' : meta.format === 'WEBP' ? 'image/webp' : 'image/jpeg',
          source: candidate,
          meta
        };
      }
    }
  } catch (_) {}
  return null;
}

/**
 * Call Ollama or OpenAI-Compatible Chat/Generate API with optional Base64 Vision images
 */
async function callLocalLlmOrVision({
  endpointUrl = 'http://localhost:11434',
  model = 'llama3.2-vision:11b',
  systemPrompt = '',
  prompt = '',
  imagesBase64 = [],
  temperature = 0.70,
  maxTokens = 260
}) {
  const cleanUrl = validateLocalLlmUrl(String(endpointUrl || 'http://localhost:11434'));
  if (!cleanUrl) return null;
  const useOpenAi = /\/v1$/i.test(cleanUrl) || cleanUrl.includes(':1234') || cleanUrl.includes(':8000');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    if (useOpenAi) {
      const v1Base = /\/v1$/i.test(cleanUrl) ? cleanUrl : `${cleanUrl}/v1`;
      const userContent = [];
      userContent.push({ type: 'text', text: prompt });
      for (const imgB64 of imagesBase64) {
        if (imgB64) {
          userContent.push({
            type: 'image_url',
            image_url: { url: `data:image/jpeg;base64,${imgB64}` }
          });
        }
      }

      const res = await fetch(`${v1Base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [
            ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
            { role: 'user', content: imagesBase64.length > 0 ? userContent : prompt }
          ],
          temperature,
          max_tokens: maxTokens
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error(`OpenAI endpoint HTTP ${res.status}`);
      const data = await res.json();
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error('Empty response from OpenAI-compatible endpoint');
      return text;
    }

    // Native Ollama /api/generate
    const payload = {
      model,
      system: systemPrompt || undefined,
      prompt,
      stream: false,
      options: {
        temperature,
        num_predict: maxTokens
      }
    };
    if (imagesBase64.length > 0 && isVisionCapableModel(model)) {
      payload.images = imagesBase64.filter(Boolean);
    }

    const res = await fetch(`${cleanUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`Ollama API HTTP ${res.status}`);
    const data = await res.json();
    const text = data.response?.trim();
    if (!text) throw new Error('Empty response from Ollama');
    return text;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Deterministic pick helper based on release title/slug hash
 */
function pickByHash(arr, seedStr, offset = 0) {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  let h = 2166136261;
  const s = String(seedStr || 'studio') + ':' + offset;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return arr[Math.abs(h) % arr.length];
}

/**
 * 6 Built-In Editorial & Anatomical Prompt Templates
 */
const EDITORIAL_TEMPLATES = {
  standard_editorial: {
    id: 'standard_editorial',
    name: '🎬 Standard Studio Editorial Synopsis',
    shortDesc: 'Balanced 2–3 sentence studio review covering wardrobe, setting, lighting, and camera presence',
    lengthPreset: 'medium',
    promptTemplate: `Write a sophisticated 2 to 3 sentence studio editorial synopsis for "{{title}}" starring {{performer}} for {{studio}}.
Editorial Tone: {{persona_tone}}
Format: {{format_summary}}
Performer Biometrics: {{biometrics}}
Observed Styling & Attire: {{attire}}
Observed Setting & Atmosphere: {{setting}}
Lighting & Framing: {{lighting}} — {{pose}}
Additional Focus: {{custom_focus}}
Return ONLY the finalized editorial paragraph without quotes or preamble.`
  },
  anatomical_macro: {
    id: 'anatomical_macro',
    name: '🔬 Anatomical & Macro Close-Up Dossier',
    shortDesc: 'High-detail anatomical breakdown incorporating biometrics, WHR, cup projection, and resting vs. spread close-up framing',
    lengthPreset: 'detailed',
    promptTemplate: `Write an anatomically articulate, macro-focused 3-sentence studio dossier for "{{title}}" starring {{performer}} ({{studio}}).
Performer Biometrics & Proportions: {{biometrics}}
Intimate Contour & Grooming Profile: {{intimate_profile}}
Tattoos & Piercings: {{body_mods}}
Wardrobe & Framing: {{attire}} with {{pose}} under {{lighting}}
Additional Focus: {{custom_focus}}
Highlight full-body standing proportions, bust/cleavage projection, thigh contour, and the contrast between resting and spread macro close-up camera angles. Return ONLY the finalized editorial prose.`
  },
  scene_chapters: {
    id: 'scene_chapters',
    name: '📑 Chapter-by-Chapter Scene Progression (3-Act)',
    shortDesc: 'Structured 3-act breakdown: Act I Wardrobe Intro → Act II Mid-Scene Transition → Act III Macro Finale',
    lengthPreset: 'detailed',
    promptTemplate: `Write a structured 3-act chapter breakdown for "{{title}}" starring {{performer}} ({{studio}}, {{format_summary}}).
Cover:
- Act I (Introduction & Styling): {{attire}} within {{setting}}
- Act II (Progression & Proportions): {{biometrics}} under {{lighting}}
- Act III (Macro Climax & Framing): {{pose}} and {{intimate_profile}}
Additional Focus: {{custom_focus}}
Keep it concise, evocative, and formatted as a cohesive 3-part editorial review.`
  },
  wardrobe_couture: {
    id: 'wardrobe_couture',
    name: '👗 Lingerie, Hosiery & Haute Couture Audit',
    shortDesc: 'Focuses on corsetry, sheer fabrics, stockings, footwear, jewelry, and set styling',
    lengthPreset: 'medium',
    promptTemplate: `Write a luxury fashion and lingerie editorial audit for "{{title}}" featuring {{performer}} ({{studio}}).
Focus on tactile fabric textures ({{attire}}), hosiery/footwear details, body jewelry ({{body_mods}}), and how the wardrobe complements {{biometrics}} inside {{setting}} lit by {{lighting}}.
Additional Focus: {{custom_focus}}
Return ONLY the finalized 2–3 sentence fashion/glamour editorial.`
  },
  cinematography_critique: {
    id: 'cinematography_critique',
    name: '🏛️ Fine-Art & Cinematography Critique',
    shortDesc: 'Curatorial analysis of focal length, chiaroscuro lighting ratios, and classical pose geometry',
    lengthPreset: 'medium',
    promptTemplate: `Write a museum-grade fine-art and cinematography critique of "{{title}}" featuring {{performer}} for {{studio}}.
Analyze the interplay of {{lighting}}, spatial geometry in {{setting}}, classical figure proportions ({{biometrics}}), and camera composition ({{pose}}).
Additional Focus: {{custom_focus}}
Return ONLY the finalized curatorial paragraph.`
  },
  performer_dossier: {
    id: 'performer_dossier',
    name: '👤 Performer Biometric & Aesthetic Dossier',
    shortDesc: 'VIP performer profile summary highlighting anthropometrics, signature style, and body modifications',
    lengthPreset: 'medium',
    promptTemplate: `Write a VIP Performer Biometric & Aesthetic Dossier for {{performer}} featured in "{{title}}" ({{studio}}).
Synthesize their anthropometric profile ({{biometrics}}), intimate styling ({{intimate_profile}}), body modifications ({{body_mods}}), and signature camera presence ({{pose}}, {{attire}}).
Additional Focus: {{custom_focus}}
Return ONLY the finalized dossier paragraph.`
  }
};

/**
 * Default Tagging Taxonomy & Formatting Ruleset
 */
const DEFAULT_TAGGING_RULES = {
  categories: ['anatomy', 'intimate', 'wardrobe', 'pose', 'lighting', 'setting', 'silhouette_zones'],
  formatStyle: 'snake', // 'snake' (WD-14 / Silhouette), 'kebab', 'title'
  maxTags: 10,
  pinnedTags: [],
  excludedWords: [],
  includeSilhouetteZoneTags: true
};

/**
 * Format a single tag string according to the active formatStyle ('snake' | 'kebab' | 'title')
 */
function formatSingleTag(tagStr, formatStyle = 'snake') {
  const clean = String(tagStr || '').trim().replace(/^#+/, '').trim();
  if (!clean) return '';
  const words = clean
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  if (formatStyle === 'snake') {
    return words.join('_');
  }
  if (formatStyle === 'kebab') {
    return words.join('-');
  }
  // 'title'
  return words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/**
 * Apply Tagging Ruleset (category filtering, Silhouette 6-zone tags, pinned/excluded words, casing, maxTags)
 */
function formatTagsWithRules(rawTags = [], rules = {}, context = {}) {
  const cfg = { ...DEFAULT_TAGGING_RULES, ...(rules || {}) };
  const cats = Array.isArray(cfg.categories) ? cfg.categories : DEFAULT_TAGGING_RULES.categories;
  const excluded = new Set(
    (Array.isArray(cfg.excludedWords) ? cfg.excludedWords : String(cfg.excludedWords || '').split(','))
      .map(w => String(w || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const pinnedRaw = Array.isArray(cfg.pinnedTags)
    ? cfg.pinnedTags
    : String(cfg.pinnedTags || '').split(',').map(s => s.trim()).filter(Boolean);

  const pool = [...pinnedRaw, ...(Array.isArray(rawTags) ? rawTags : [])];

  // Inject category-specific deterministic tags if pool is sparse or categories requested
  if (cats.includes('anatomy') && context.biometricsTag) pool.push(context.biometricsTag);
  if (cats.includes('intimate') && context.intimateTag) pool.push(context.intimateTag);
  if ((cats.includes('silhouette_zones') || cfg.includeSilhouetteZoneTags)) {
    pool.push('full_body', 'breasts', 'thighs', 'pussy', 'close-up');
    if (String(context.customFocus || '').toLowerCase().includes('spread')) {
      pool.push('spread_pussy');
    }
  }

  const seen = new Set();
  const result = [];
  for (const raw of pool) {
    const formatted = formatSingleTag(raw, cfg.formatStyle);
    if (!formatted) continue;
    const lowerCheck = formatted.toLowerCase().replace(/[_-]/g, ' ');
    let isBanned = false;
    for (const ex of excluded) {
      if (lowerCheck === ex || lowerCheck.includes(ex)) {
        isBanned = true;
        break;
      }
    }
    if (isBanned) continue;
    const key = formatted.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(formatted);
    if (result.length >= Math.max(3, Math.min(24, Number(cfg.maxTags) || 10))) break;
  }
  return result;
}

/**
 * Interpolate {{variable}} placeholders inside an Editorial Prompt Template
 */
function interpolatePromptTemplate(templateStr, vars = {}) {
  const raw = String(templateStr || EDITORIAL_TEMPLATES.standard_editorial.promptTemplate);
  return raw.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const k = String(key).toLowerCase();
    if (vars[key] !== undefined && vars[key] !== null && vars[key] !== '') return String(vars[key]);
    if (vars[k] !== undefined && vars[k] !== null && vars[k] !== '') return String(vars[k]);
    return 'N/A';
  });
}

function resolveEditorialTemplate(templateId = 'standard_editorial', customTemplates = {}) {
  if (customTemplates && customTemplates[templateId]) return customTemplates[templateId];
  if (EDITORIAL_TEMPLATES[templateId]) return EDITORIAL_TEMPLATES[templateId];
  return EDITORIAL_TEMPLATES.standard_editorial;
}

/**
 * Studio-Aware Deterministic Editorial Synthesizer (Offline Fallback — Template-Aware)
 */
function synthesizeEditorialDescription({
  set = {},
  performerName = '',
  tags = [],
  videoDuration = 0,
  resolution = '4K UHD',
  studio = 'AdultSite',
  templateId = 'standard_editorial',
  biometrics = '',
  intimateProfile = '',
  bodyMods = '',
  customFocus = ''
}) {
  const persona = resolveStudioPersona(studio);
  const name = performerName || set.model_name || set.performer_name || set.pet_name || 'Featured Muse';
  const title = set.title || 'Studio Release';
  const seed = `${persona.id}:${title}:${name}:${templateId}`;
  const type = set.type || (videoDuration > 0 ? 'video' : 'photo');

  const attireTags = tags.filter(t => t.category === 'attire').map(t => (t.humanName || t.name || '').toLowerCase());
  const settingTags = tags.filter(t => t.category === 'setting').map(t => (t.humanName || t.name || '').toLowerCase());
  const poseTags = tags.filter(t => t.category === 'pose').map(t => (t.humanName || t.name || '').toLowerCase());

  const attirePhrase = attireTags.length > 0
    ? attireTags.slice(0, 2).join(' and ')
    : pickByHash(persona.vocabulary.attire, seed, 1);

  const settingPhrase = settingTags.length > 0
    ? settingTags.slice(0, 2).join(' with ')
    : pickByHash(persona.vocabulary.setting, seed, 2);

  const lightingPhrase = pickByHash(persona.vocabulary.lighting, seed, 3);
  const posePhrase = poseTags.length > 0
    ? `${poseTags.slice(0, 2).join(' and ')} framing`
    : pickByHash(persona.vocabulary.pose, seed, 4);

  const bioText = biometrics || '168 cm • 86-61-89 cm (34C, WHR 0.69)';
  const intimateText = intimateProfile || 'smooth grooming with balanced contour symmetry';
  const modsText = bodyMods || 'unadorned natural skin';
  const focusClause = customFocus ? ` Special editorial focus highlights ${customFocus}.` : '';

  if (templateId === 'anatomical_macro') {
    return `[${persona.studioName} Anatomical Dossier] ${name} (${bioText}) commands "${title}" in a high-contrast macro study pairing ${lightingPhrase} with ${posePhrase}. Detailed framing transitions from full-body standing symmetry and bust projection to thigh gap taper and intimate close-up profiling (${intimateText}; ${modsText}).${focusClause}`;
  }
  if (templateId === 'scene_chapters') {
    return `[${persona.studioName} 3-Act Breakdown] Act I (Introduction): ${name} opens "${title}" styled in ${attirePhrase} within a ${settingPhrase}. Act II (Progression): ${lightingPhrase} sculpts her ${bioText} silhouette across poised transitions. Act III (Macro Finale): Culminates in ${posePhrase} with ${intimateText}.${focusClause}`;
  }
  if (templateId === 'wardrobe_couture') {
    return `[${persona.studioName} Couture Audit] Styled in ${attirePhrase} complemented by ${modsText}, ${name} showcases tactile fabric contrast in "${title}". Set inside a ${settingPhrase} under ${lightingPhrase}, the ensemble accentuates her ${bioText} proportions.${focusClause}`;
  }
  if (templateId === 'cinematography_critique') {
    return `[${persona.studioName} Curatorial Critique] "${title}" captures ${name} through ${lightingPhrase} within a ${settingPhrase}. The camera choreography emphasizes ${posePhrase}, framing her ${bioText} geometry with archival clarity.${focusClause}`;
  }
  if (templateId === 'performer_dossier') {
    return `[${persona.studioName} Performer Dossier] ${name} presents an iconic anthropometric profile (${bioText}, ${intimateText}, ${modsText}) in "${title}". Signature ${attirePhrase} and ${posePhrase} define this flagship appearance.${focusClause}`;
  }

  if (type === 'video' || videoDuration > 0) {
    const mins = Math.max(12, Math.round((videoDuration || 1800) / 60));
    return `[${persona.studioName} Editorial] An exclusive ${resolution || '4K UHD'} feature starring ${name} in "${title}", spanning ${mins} minutes of master-grade cinema. Styled in ${attirePhrase} within a ${settingPhrase}, the production pairs ${lightingPhrase} with ${posePhrase}.${focusClause}`;
  }
  const photoCount = set.photo_count || set.image_count || 65;
  return `[${persona.studioName} Editorial] A curated ${photoCount}-still high-resolution gallery showcasing ${name} in "${title}". Captured in ${attirePhrase} against a ${settingPhrase}, the pictorial highlights ${lightingPhrase} and ${posePhrase}.${focusClause}`;
}

/**
 * Generate Description (Tries Ollama / Local OpenAI first with Studio Persona & Template, falls back to Studio Synthesizer)
 */
async function generateDescription({
  set = {},
  performerName = '',
  tags = [],
  videoDuration = 0,
  resolution = '4K UHD',
  studio = 'AdultSite',
  personaId = '',
  templateId = 'standard_editorial',
  customPromptTemplate = '',
  customFocus = '',
  biometrics = '',
  intimateProfile = '',
  bodyMods = '',
  imageBase64 = '',
  config = {}
}) {
  const persona = resolveStudioPersona(personaId || studio || config.studio);
  const endpointUrl = String(config.ollamaUrl || config.endpointUrl || 'http://localhost:11434').replace(/\/+$/, '');
  const configuredModel = config.ollamaModel || config.model || 'llama3.2-vision:11b';
  const tpl = resolveEditorialTemplate(templateId, config.customTemplates);

  if (configuredModel === 'offline' || configuredModel === 'synthesizer' || configuredModel === 'offline-synthesizer') {
    return synthesizeEditorialDescription({
      set,
      performerName,
      tags,
      videoDuration,
      resolution,
      studio: persona.folder,
      templateId,
      biometrics,
      intimateProfile,
      bodyMods,
      customFocus
    });
  }

  try {
    const discovery = await discoverLocalModels(endpointUrl);
    if (discovery.online) {
      let targetModel = configuredModel;
      const installed = discovery.models || [];
      if (configuredModel === 'auto' && installed.length > 0) {
        const matched = STANDARDIZED_MODELS_PREFERENCE
          .map(pref => findMatchingInstalledModel(pref, installed))
          .find(Boolean);
        targetModel = matched || installed[0];
      } else if (installed.length > 0 && !installed.includes(configuredModel)) {
        const matched = findMatchingInstalledModel(configuredModel, installed);
        if (matched) targetModel = matched;
      }
      if (targetModel === 'auto') targetModel = 'llama3.2-vision:11b';

      const topAttire = tags.filter(t => t.category === 'attire').slice(0, 5).map(t => t.humanName || t.name).join(', ');
      const topSetting = tags.filter(t => t.category === 'setting').slice(0, 4).map(t => t.humanName || t.name).join(', ');
      const topPoses = tags.filter(t => t.category === 'pose').slice(0, 5).map(t => t.humanName || t.name).join(', ');
      const formatSummary = set.type === 'video'
        ? `${resolution || '4K UHD'} Video (${Math.max(1, Math.round((videoDuration || 1500) / 60))} mins)`
        : `${set.photo_count || 60}-Still High-Resolution Pictorial`;

      const prompt = interpolatePromptTemplate(customPromptTemplate || tpl.promptTemplate, {
        performer: performerName || set.model_name || 'Featured Performer',
        title: set.title || 'Studio Feature',
        studio: persona.name,
        persona_tone: persona.tone,
        format_summary: formatSummary,
        resolution: resolution || '4K UHD',
        duration: `${Math.max(1, Math.round((videoDuration || 1500) / 60))} mins`,
        biometrics: biometrics || '168 cm • 86-61-89 cm (34C, WHR 0.69)',
        intimate_profile: intimateProfile || 'Smooth grooming, balanced contour',
        body_mods: bodyMods || 'Unadorned natural skin',
        attire: topAttire || persona.vocabulary.attire[0],
        setting: topSetting || persona.vocabulary.setting[0],
        lighting: persona.vocabulary.lighting[0],
        pose: topPoses || persona.vocabulary.pose[0],
        custom_focus: customFocus || 'None'
      });

      return await callLocalLlmOrVision({
        endpointUrl,
        model: targetModel,
        systemPrompt: persona.systemPrompt,
        prompt,
        imagesBase64: imageBase64 ? [imageBase64] : [],
        temperature: persona.options.temperature,
        maxTokens: persona.options.num_predict
      });
    }
  } catch (err) {
    console.warn(`[LLM Vision Engine] Live generation failed (${err.message}). Using studio synthesizer.`);
  }

  return synthesizeEditorialDescription({
    set,
    performerName,
    tags,
    videoDuration,
    resolution,
    studio: persona.folder,
    templateId,
    biometrics,
    intimateProfile,
    bodyMods,
    customFocus
  });
}

/**
 * Multimodal Vision Keyframe & Cover Inspection
 * Analyzes cover art / scrubber keyframes (via Vision LLM if online, or deterministic visual telemetry + studio persona)
 */
async function inspectReleaseVision({
  studioFolder = 'AdultSite',
  personaId = '',
  templateId = 'standard_editorial',
  customPromptTemplate = '',
  customFocus = '',
  taggingRules = {},
  biometrics = '',
  intimateProfile = '',
  bodyMods = '',
  release = {},
  performerName = '',
  tags = [],
  imagePathOrUrl = '',
  endpointUrl = 'http://localhost:11434',
  model = 'llama3.2-vision:11b'
}) {
  const persona = resolveStudioPersona(personaId || studioFolder);
  const studioRoot = path.join(STUDIO_SITES_ROOT, persona.folder);
  const title = release.title || 'Studio Release';
  const performer = performerName || release.model_name || release.performer_name || release.pet_name || 'Featured Performer';
  const seed = `${persona.id}:${release.id || release.slug || title}:${performer}:${templateId}`;
  const tpl = resolveEditorialTemplate(templateId);
  const activeTagRules = { ...DEFAULT_TAGGING_RULES, ...(taggingRules || {}) };

  // Try loading cover or keyframe image
  const imgRef = imagePathOrUrl || release.cover_path || release.poster_url || release.cover_url || release.thumb_path || '';
  const loadedImage = await loadImageAsBase64(imgRef, studioRoot);

  // Check for cached 5-point hover scrubber keyframes on disk
  const slug = release.slug || release.id || '';
  const scrubberFrames = [];
  if (slug && studioRoot) {
    const scrubDir = path.join(studioRoot, 'cache', 'thumbs', 'sets', String(slug));
    if (fs.existsSync(scrubDir)) {
      try {
        const files = fs.readdirSync(scrubDir).filter(f => /\.(webp|jpg|jpeg|png)$/i.test(f));
        for (const f of files.slice(0, 5)) {
          scrubberFrames.push(`/cache/thumbs/sets/${slug}/${f}`);
        }
      } catch (_) {}
    }
  }

  const discovery = await discoverLocalModels(endpointUrl);
  let llmVisionResult = null;
  let usedMode = 'deterministic-studio-vision';
  let activeModel = model || 'llama3.2-vision:11b';

  const interpolatedGuidance = interpolatePromptTemplate(customPromptTemplate || tpl.promptTemplate, {
    performer,
    title,
    studio: persona.name,
    persona_tone: persona.tone,
    format_summary: release.resolution || '4K UHD',
    biometrics: biometrics || '168 cm • 86-61-89 cm (34C, WHR 0.69)',
    intimate_profile: intimateProfile || 'Smooth grooming, balanced contour',
    body_mods: bodyMods || 'Unadorned natural skin',
    attire: persona.vocabulary.attire[0],
    setting: persona.vocabulary.setting[0],
    lighting: persona.vocabulary.lighting[0],
    pose: persona.vocabulary.pose[0],
    custom_focus: customFocus || 'None'
  });

  if (discovery.online && model !== 'offline' && model !== 'synthesizer' && model !== 'offline-synthesizer') {
    const installed = discovery.models || [];
    if (model === 'auto' && installed.length > 0) {
      const matched = STANDARDIZED_MODELS_PREFERENCE.map(p => findMatchingInstalledModel(p, installed)).find(Boolean);
      activeModel = matched || installed[0];
    } else if (installed.length > 0) {
      const matched = findMatchingInstalledModel(model, installed);
      if (matched) activeModel = matched;
    }

    try {
      const requestedCats = (activeTagRules.categories || []).join(', ');
      const visionPrompt = `Analyze this studio release (${performer} in "${title}") for ${persona.name}.
Template Directive (${tpl.name}):
${interpolatedGuidance}

Tagging Categories Requested: ${requestedCats}
Tag Casing Format: ${activeTagRules.formatStyle} (max ${activeTagRules.maxTags} tags)
${activeTagRules.includeSilhouetteZoneTags ? 'Include applicable 6-zone anatomical classifier tags from: full_body, from_behind, breasts, thighs, pussy, spread_pussy.' : ''}

Respond strictly in valid JSON with keys:
{
  "attireAndFabrics": "detailed description of lingerie, fabrics, hosiery, or fine-art styling",
  "settingAndArchitecture": "architectural interior/exterior setting and props",
  "lightingAndColor": "lighting setup, color temperature, and contrast",
  "poseAndFraming": "pose geometry, camera angle, and focal framing",
  "editorialSynopsis": "editorial review following the Template Directive above",
  "suggestedTags": ["tag1", "tag2", "tag3", "tag4", "tag5", "tag6", "tag7", "tag8"]
}`;
      const rawResponse = await callLocalLlmOrVision({
        endpointUrl,
        model: activeModel,
        systemPrompt: persona.systemPrompt,
        prompt: visionPrompt,
        imagesBase64: loadedImage?.base64 ? [loadedImage.base64] : [],
        temperature: persona.options.temperature,
        maxTokens: 420
      });
      const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        llmVisionResult = JSON.parse(jsonMatch[0]);
        usedMode = loadedImage?.base64 && isVisionCapableModel(activeModel) ? 'multimodal-vision-llm' : 'local-llm-persona';
      }
    } catch (_) {}
  }

  const attireAndFabrics = llmVisionResult?.attireAndFabrics || pickByHash(persona.vocabulary.attire, seed, 11);
  const settingAndArchitecture = llmVisionResult?.settingAndArchitecture || (release.location ? `${release.location} — ${pickByHash(persona.vocabulary.setting, seed, 12)}` : pickByHash(persona.vocabulary.setting, seed, 12));
  const lightingAndColor = llmVisionResult?.lightingAndColor || pickByHash(persona.vocabulary.lighting, seed, 13);
  const poseAndFraming = llmVisionResult?.poseAndFraming || pickByHash(persona.vocabulary.pose, seed, 14);
  const editorialSynopsis = llmVisionResult?.editorialSynopsis || synthesizeEditorialDescription({
    set: release,
    performerName: performer,
    tags,
    videoDuration: release.video_duration || release.duration || 0,
    resolution: release.resolution || '4K UHD',
    studio: persona.folder,
    templateId,
    biometrics,
    intimateProfile,
    bodyMods,
    customFocus
  });

  const rawPool = Array.isArray(llmVisionResult?.suggestedTags) && llmVisionResult.suggestedTags.length > 0
    ? llmVisionResult.suggestedTags
    : [
        ...(activeTagRules.categories.includes('wardrobe') ? [attireAndFabrics.split(' ').slice(0, 3).join(' ')] : []),
        ...(activeTagRules.categories.includes('setting') ? [settingAndArchitecture.split(' ').slice(0, 3).join(' ')] : []),
        ...(activeTagRules.categories.includes('lighting') ? [lightingAndColor.split(' ').slice(0, 3).join(' ')] : []),
        ...(activeTagRules.categories.includes('pose') ? [poseAndFraming.split(' ').slice(0, 3).join(' ')] : []),
        persona.studioName,
        release.resolution || '4K UHD'
      ];

  const formattedTags = formatTagsWithRules(rawPool, activeTagRules, {
    biometricsTag: biometrics ? 'hourglass_proportions' : 'athletic_contour',
    intimateTag: intimateProfile ? intimateProfile.split(',')[0] : 'macro_closeup',
    customFocus
  });

  return {
    success: true,
    mode: usedMode,
    endpointOnline: discovery.online,
    provider: discovery.provider,
    modelUsed: discovery.online ? activeModel : 'Studio Deterministic Vision Analyzer',
    persona: {
      id: persona.id,
      studioName: persona.studioName,
      name: persona.name,
      shortDesc: persona.shortDesc,
      temperature: persona.options.temperature
    },
    release: {
      id: release.id || release.slug || '',
      title,
      performer,
      date: release.shoot_date || release.release_date || release.date_added || '',
      resolution: release.resolution || '4K UHD'
    },
    imageTelemetry: loadedImage ? {
      inspected: true,
      source: loadedImage.source,
      format: loadedImage.meta.format,
      width: loadedImage.meta.width,
      height: loadedImage.meta.height,
      aspectRatio: loadedImage.meta.height ? Number((loadedImage.meta.width / loadedImage.meta.height).toFixed(2)) : 1.5,
      sizeKB: Math.round((loadedImage.meta.sizeBytes || 0) / 1024),
      scrubberKeyframesFound: scrubberFrames.length
    } : {
      inspected: false,
      source: imgRef || 'metadata-context',
      format: 'METADATA+TAGS',
      width: 1400,
      height: 933,
      aspectRatio: 1.5,
      sizeKB: 0,
      scrubberKeyframesFound: scrubberFrames.length
    },
    visionAnalysis: {
      attireAndFabrics,
      settingAndArchitecture,
      lightingAndColor,
      poseAndFraming,
      editorialSynopsis,
      suggestedTags: formattedTags,
      templateId: tpl.id,
      templateName: tpl.name
    }
  };
}

/**
 * Generate Tier 4 Semantic Vector Embeddings (Ollama /api/embeddings, OpenAI /v1/embeddings, or Deterministic 384-D Hash Embedding)
 */
async function generateEmbeddings({
  ollamaUrl = 'http://localhost:11434',
  model = 'nomic-embed-text',
  text = ''
}) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return [];
  const cleanUrl = validateLocalLlmUrl(String(ollamaUrl || 'http://localhost:11434'));

  if (cleanUrl) try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    if (/\/v1$/i.test(cleanUrl)) {
      const res = await fetch(`${cleanUrl}/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, input: cleanText }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.data?.[0]?.embedding)) return data.data[0].embedding;
      }
    } else {
      const res = await fetch(`${cleanUrl}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, prompt: cleanText }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.embedding)) return data.embedding;
      }
    }
  } catch (_) {}

  // Deterministic 64-D normalized semantic hash vector fallback for instant CPU similarity
  const dim = 64;
  const vec = new Array(dim).fill(0);
  const tokens = cleanText.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (const tok of tokens) {
    const h = crypto.createHash('md5').update(tok).digest();
    for (let i = 0; i < dim; i++) {
      vec[i] += ((h[i % 16] / 127.5) - 1.0);
    }
  }
  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map(v => Number((v / norm).toFixed(5)));
}

/**
 * Redacts likely secrets, bearer tokens, email addresses, and local credential paths
 * before sending text to external/local LLM endpoints or logs.
 */
function scrubSensitiveText(input) {
  if (typeof input !== 'string') return input;
  return input
    .replace(/\b(sk-[a-zA-Z0-9_-]{16,}|ghp_[a-zA-Z0-9]{20,}|itc_live_[a-f0-9]{16,})\b/gi, '[REDACTED_KEY]')
    .replace(/\bBearer\s+[a-zA-Z0-9._-]{16,}\b/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
    .replace(/([a-zA-Z0-9_]*(?:api_?key|secret|token|password|passcode)["']?\s*[:=]\s*["']?)[^\s"',}]+/gi, '$1[REDACTED]');
}

module.exports = {
  MODEL_TIERS,
  STANDARDIZED_MODELS_PREFERENCE,
  STUDIO_PERSONA_PRESETS,
  INTHECRACK_PERSONA_PRESET: STUDIO_PERSONA_PRESETS.AdultSite,
  EDITORIAL_TEMPLATES,
  DEFAULT_TAGGING_RULES,
  formatSingleTag,
  formatTagsWithRules,
  interpolatePromptTemplate,
  resolveEditorialTemplate,
  resolveStudioPersona,
  isVisionCapableModel,
  findMatchingInstalledModel,
  discoverLocalModels,
  validateLocalLlmUrl,
  checkOllamaHealth,
  inspectImageBufferMeta,
  loadImageAsBase64,
  callLocalLlmOrVision,
  synthesizeEditorialDescription,
  generateDescription,
  inspectReleaseVision,
  generateEmbeddings,
  scrubSensitiveText
};

