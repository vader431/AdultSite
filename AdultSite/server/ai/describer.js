/**
 * AI Auto-Description Engine
 * Supports Ollama LLM / Vision model integration with an offline editorial synthesizer fallback.
 */

/**
 * Standardized Model Catalog Matrix
 */
const MODEL_TIERS = {
  tier1: [
    {
      id: 'llama3.2:3b',
      name: 'Llama 3.2 (3B)',
      tier: 'Tier 1',
      vram: '<2.2 GB VRAM, 80+ tok/s',
      desc: 'Default recommended ultra-fast model (<2.2 GB VRAM, 80+ tok/s) for real-time chapter synopsis generation, video breakdown chips, and instant search query expansion.'
    },
    {
      id: 'llama3.2:1b',
      name: 'Llama 3.2 (1B)',
      tier: 'Tier 1',
      vram: '<1.2 GB VRAM, 100+ tok/s',
      desc: 'Ultra-light edge inference model for instant search query expansion and lightweight metadata chips.'
    },
    {
      id: 'phi3.5:3.8b',
      name: 'Phi 3.5 (3.8B)',
      tier: 'Tier 1',
      vram: '<2.6 GB VRAM',
      desc: 'Compact high-reasoning instruction model with strict JSON formatting compliance for metadata synthesis.'
    },
    {
      id: 'qwen2.5:3b',
      name: 'Qwen 2.5 (3B)',
      tier: 'Tier 1',
      vram: '<2.5 GB VRAM',
      desc: 'High-density edge multilingual model for quick foreign-language alias and title translation.'
    },
    {
      id: 'qwen2.5:1.5b',
      name: 'Qwen 2.5 (1.5B)',
      tier: 'Tier 1',
      vram: '<1.5 GB VRAM',
      desc: 'Ultra-compact multilingual edge model for quick foreign-language alias and title translation.'
    }
  ],
  tier2: [
    {
      id: 'llama3.1:8b-instruct',
      name: 'Llama 3.1 Instruct (8B)',
      tier: 'Tier 2',
      vram: '~5.5 GB VRAM',
      desc: 'Flagship all-rounder for comprehensive performer career retrospectives, milestone release retrospectives, and co-star pairing notes.'
    },
    {
      id: 'qwen3.5:9b',
      name: 'Qwen 3.5 (9B)',
      tier: 'Tier 2',
      vram: '~6.8 GB VRAM',
      desc: 'Next-generation native multimodal & multilingual reasoning workhorse with 262k context for deep career filmography analysis.'
    },
    {
      id: 'mistral:7b-instruct',
      name: 'Mistral Instruct (7B)',
      tier: 'Tier 2',
      vram: '~5.0 GB VRAM',
      desc: 'Sensual, highly articulate scene progression writer with explicit-aware chapter breakdowns.'
    },
    {
      id: 'mistral-nemo:12b',
      name: 'Mistral NeMo (12B)',
      tier: 'Tier 2',
      vram: '~7.5 GB VRAM',
      desc: 'Sensual, highly articulate scene progression writer with explicit-aware chapter breakdowns and deep narrative pacing.'
    },
    {
      id: 'qwen2.5:7b-instruct',
      name: 'Qwen 2.5 Instruct (7B)',
      tier: 'Tier 2',
      vram: '~5.0 GB VRAM',
      desc: 'Leading multilingual model for translating foreign performer aliases, background trivia, and international fan community notes.'
    },
    {
      id: 'qwen2.5:14b-instruct',
      name: 'Qwen 2.5 Instruct (14B)',
      tier: 'Tier 2',
      vram: '~9.0 GB VRAM',
      desc: 'Leading multilingual flagship model for deep foreign performer aliases, background trivia, and international community retrospectives.'
    },
    {
      id: 'phi4:14b',
      name: 'Phi 4 (14B)',
      tier: 'Tier 2',
      vram: '~9.5 GB VRAM',
      desc: 'Advanced synthetic-data reasoning model delivering elevated editorial prose, classical atelier critiques, and deep narrative retrospectives.'
    },
    {
      id: 'deepseek-r1:8b',
      name: 'DeepSeek R1 (8B)',
      tier: 'Tier 2',
      vram: '~5.5 GB VRAM',
      desc: 'Chain-of-thought reasoning model for complex co-star relationship graphs, multi-model chemistry analysis, and catalog anomaly audits.'
    }
  ],
  tier3: [
    {
      id: 'llama3.2-vision:11b',
      name: 'Llama 3.2 Vision (11B)',
      tier: 'Tier 3',
      vram: '~8.0 GB VRAM',
      desc: 'Flagship vision-language model for analyzing 1400w cover stills, contact sheets, and promotional artwork.'
    },
    {
      id: 'qwen3-vl:8b',
      name: 'Qwen 3-VL (8B)',
      tier: 'Tier 3',
      vram: '~6.5 GB VRAM',
      desc: 'High-precision multimodal model for detailed contact sheet inspection, attire classification, and spatial scene layout.'
    },
    {
      id: 'qwen3-vl:4b',
      name: 'Qwen 3-VL (4B)',
      tier: 'Tier 3',
      vram: '~3.5 GB VRAM',
      desc: 'Lightweight edge vision-language model for fast video keyframe and thumbnail pose analysis.'
    },
    {
      id: 'llava:7b',
      name: 'LLaVA (7B)',
      tier: 'Tier 3',
      vram: '~5.0 GB VRAM',
      desc: 'Direct visual analysis of cover stills and contact sheets for outfits, camera angles, physical attributes, and production settings.'
    },
    {
      id: 'minicpm-v:8b',
      name: 'MiniCPM-V (8B)',
      tier: 'Tier 3',
      vram: '~5.5 GB VRAM',
      desc: 'High-density visual analysis of cover stills and 10-column contact sheets for fine-grained styling, camera angles, and production details.'
    }
  ],
  tier4: [
    {
      id: 'nomic-embed-text',
      name: 'Nomic Embed Text',
      tier: 'Tier 4',
      vram: '<1.0 GB VRAM',
      desc: 'Dense vector indexing for natural language catalog queries (e.g., "brunette outdoor balcony oil 4k") with 8192 context.'
    },
    {
      id: 'bge-m3',
      name: 'BGE-M3',
      tier: 'Tier 4',
      vram: '<1.5 GB VRAM',
      desc: 'Dense multilingual vector indexing and semantic catalog search.'
    }
  ]
};

/**
 * Standardized Model Preference Order for Auto-Routing (Cleaned up, no duplicate mess)
 */
const STANDARDIZED_MODELS_PREFERENCE = [
  'llama3.2-vision:11b',
  'minicpm-v:8b',
  'llava:7b',
  'llama3.1:8b-instruct',
  'mistral-nemo:12b',
  'mistral:7b-instruct',
  'qwen2.5:14b-instruct',
  'qwen2.5:7b-instruct',
  'phi4:14b',
  'deepseek-r1:8b',
  'llama3.2:3b',
  'llama3.2:1b',
  'phi3.5:3.8b',
  'qwen2.5:3b',
  'qwen2.5:1.5b'
];

/**
 * InTheCrack Persona & Tone Preset
 */
const INTHECRACK_PERSONA_PRESET = {
  name: 'InTheCrack 4K Cinema Studio Archive',
  tone: 'High-detail, sensual, anatomically articulate editorial tone with chapter-by-chapter pacing and camera shot breakdowns',
  options: {
    temperature: 0.70,
    num_predict: 220
  }
};

/**
 * Match a requested model ID against installed Ollama models intelligently
 */
function findMatchingInstalledModel(preferredId, installedModels = []) {
  if (!Array.isArray(installedModels) || installedModels.length === 0) return null;
  // 1. Exact match
  if (installedModels.includes(preferredId)) return preferredId;
  // 2. Base match (e.g. llama3.2-vision matching llama3.2-vision:11b or llama3.2 matching llama3.2:3b)
  const basePreferred = preferredId.split(':')[0];
  const exactBaseMatch = installedModels.find(m => m === basePreferred);
  if (exactBaseMatch) return exactBaseMatch;
  // 3. Tag match with base prefix
  const tagMatch = installedModels.find(m => m.startsWith(basePreferred + ':') || (preferredId.includes(':') && m.startsWith(preferredId)));
  if (tagMatch) return tagMatch;
  // 4. Check if installed is base of preferred
  const baseInstalledMatch = installedModels.find(m => {
    const instBase = m.split(':')[0];
    return instBase === basePreferred;
  });
  return baseInstalledMatch || null;
}

/**
 * Check if Ollama service is reachable
 */
async function checkOllamaHealth(ollamaUrl = 'http://localhost:11434') {
  try {
    const cleanUrl = String(ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${cleanUrl}/api/tags`, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return { online: false, models: [], modelDetails: [] };
    const data = await res.json();
    const rawModels = Array.isArray(data.models) ? data.models : [];
    return {
      online: true,
      models: rawModels.map(m => m.name),
      modelDetails: rawModels.map(m => ({
        name: m.name,
        size: m.size || 0,
        parameterSize: m.details?.parameter_size || '',
        family: m.details?.family || '',
        quantizationLevel: m.details?.quantization_level || ''
      }))
    };
  } catch (err) {
    return { online: false, models: [], modelDetails: [] };
  }
}

/**
 * Generate description using Ollama API with InTheCrack Persona & Tone Preset
 */
async function generateWithOllama({ ollamaUrl = 'http://localhost:11434', model = 'llama3.2-vision:11b', set, performerName, tags, videoDuration, resolution }) {
  const topAttire = tags.filter(t => t.category === 'attire').slice(0, 5).map(t => t.humanName || t.name).join(', ');
  const topSetting = tags.filter(t => t.category === 'setting').slice(0, 4).map(t => t.humanName || t.name).join(', ');
  const topPoses = tags.filter(t => t.category === 'pose').slice(0, 5).map(t => t.humanName || t.name).join(', ');

  const prompt = `
You are the master editorial writer for the InTheCrack 4K Cinema Studio Archive.
Write a sophisticated, highly-detailed, sensual, and anatomically articulate editorial description for this studio release.

Release Context:
Performer: ${performerName}
Release Title: ${set.title || 'Studio Feature'}
Type: ${set.type === 'video' ? `4K Video (${Math.round(videoDuration / 60)} minutes)` : `${set.photo_count || 'Multi-shot'} Ultra-HD Photo Set`}
${set.type === 'video' || set.type === 'hybrid' ? `Resolution: ${resolution || '4K UHD'}` : 'Format: High-Resolution Photo Stills'}
Observed Styling & Attire: ${topAttire || 'Lingerie and elegant studio styling'}
Observed Setting & Atmosphere: ${topSetting || 'Intimate high-contrast studio environment'}
Key Poses & Camera Shots: ${topPoses || 'Detailed portraiture, graceful angles, and close-up camera presence'}

Editorial Pacing & Style Guidelines:
- InTheCrack Persona & Tone: High-detail, sensual, anatomically articulate editorial tone with chapter-by-chapter pacing and camera shot breakdowns.
- Structure: Capture chapter-by-chapter movement, lighting nuances, camera shot breakdowns, and physical presence across 2 to 3 rich sentences.
- Do NOT use vulgar or crude slang; maintain a polished, artistic, and alluring editorial tone.
- Return ONLY the finalized description text without any conversational preamble or quotes.
`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  const res = await fetch(`${ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      options: {
        temperature: INTHECRACK_PERSONA_PRESET.options.temperature,
        num_predict: INTHECRACK_PERSONA_PRESET.options.num_predict
      }
    }),
    signal: controller.signal
  });
  clearTimeout(timeoutId);

  if (!res.ok) {
    throw new Error(`Ollama API error: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  const description = data.response?.trim();
  if (!description) throw new Error('Empty response from Ollama');
  return description;
}

/**
 * Generate vector embeddings via Ollama API (Tier 4 Embeddings: nomic-embed-text / bge-m3)
 */
async function generateEmbeddings({ ollamaUrl = 'http://localhost:11434', model = 'nomic-embed-text', text = '' }) {
  if (!text || !text.trim()) return [];
  const cleanUrl = String(ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(`${cleanUrl}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt: text }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!res.ok) throw new Error(`Ollama Embedding error: ${res.status}`);
    const data = await res.json();
    return data.embedding || [];
  } catch (err) {
    console.warn(`[AI Describer] Embedding generation failed (${err.message})`);
    return [];
  }
}

/**
 * Offline Editorial Description Synthesizer
 * Generates natural, magazine-quality summaries based on detected tag categories.
 */
function synthesizeEditorialDescription({ set, performerName, tags = [], videoDuration = 0, resolution = '4K UHD' }) {
  const name = performerName || 'Featured Model';
  const type = set.type || 'photo';

  const attire = tags.filter(t => t.category === 'attire').map(t => (t.humanName || t.name || '').toLowerCase());
  const setting = tags.filter(t => t.category === 'setting').map(t => (t.humanName || t.name || '').toLowerCase());
  const poses = tags.filter(t => t.category === 'pose').map(t => (t.humanName || t.name || '').toLowerCase());

  // Pick unique styling highlights
  let stylingClause = '';
  if (attire.length >= 2) {
    stylingClause = `styled in ${attire[0]} and ${attire[1]}`;
  } else if (attire.length === 1) {
    stylingClause = `styled in delicate ${attire[0]}`;
  } else {
    stylingClause = `styled in elegant studio couture`;
  }

  // Pick setting atmosphere
  let settingClause = '';
  if (setting.length >= 2) {
    settingClause = `set against an intimate ${setting[0]} ambiance with ${setting[1]}`;
  } else if (setting.length === 1) {
    settingClause = `set in an atmospheric ${setting[0]} scene`;
  } else {
    settingClause = `captured under pristine high-contrast studio lighting`;
  }

  // Pick shot & pose dynamics
  let poseClause = '';
  if (poses.includes('close-up') || poses.includes('portrait')) {
    poseClause = 'highlighting intimate close-up details, expressive portraiture, and natural focus transitions';
  } else if (poses.length >= 2) {
    poseClause = `featuring relaxed ${poses[0]} poses and stunning ${poses[1]} perspectives`;
  } else {
    poseClause = 'showcasing graceful movements, magnetic camera presence, and crisp visual clarity';
  }

  if (type === 'video') {
    const mins = Math.max(1, Math.round(videoDuration / 60));
    return `An exclusive ${resolution} cinematic feature with ${name}, spanning ${mins} minutes of continuous high-definition footage. Filmed ${stylingClause} and ${settingClause}, the release delivers captivating pacing ${poseClause}.`;
  } else if (type === 'hybrid') {
    const photoNum = set.photo_count || 40;
    return `A comprehensive dual-format release presenting ${photoNum} high-resolution stills alongside companion video captures of ${name}. Captured ${stylingClause} within a lavish ${settingClause}, the collection emphasizes ${poseClause}.`;
  } else {
    const photoNum = set.photo_count || 50;
    return `A masterfully shot high-resolution photo collection showcasing ${name} across ${photoNum} pristine stills. Featuring ${name} ${stylingClause} and ${settingClause}, the gallery shines with ${poseClause}.`;
  }
}

/**
 * Main entry point: Try Ollama first if enabled & online, otherwise fallback to offline synthesizer
 */
async function generateDescription({
  set,
  performerName = '',
  tags = [],
  videoDuration = 0,
  resolution = '4K UHD',
  config = {}
}) {
  const ollamaUrl = String(config.ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
  const configuredModel = config.ollamaModel || 'llama3.2-vision:11b';

  // If user explicitly selected deterministic offline synthesizer mode, skip Ollama
  if (configuredModel === 'offline' || configuredModel === 'synthesizer') {
    return synthesizeEditorialDescription({
      set,
      performerName,
      tags,
      videoDuration,
      resolution
    });
  }

  // 1. Try Ollama if enabled
  try {
    const health = await checkOllamaHealth(ollamaUrl);
    if (health.online) {
      let targetModel = configuredModel;
      const installed = health.models || [];

      if (configuredModel === 'auto' && installed.length > 0) {
        const matched = STANDARDIZED_MODELS_PREFERENCE
          .map(pref => findMatchingInstalledModel(pref, installed))
          .find(Boolean);
        targetModel = matched || installed[0];
      } else if (installed.length > 0 && !installed.includes(configuredModel)) {
        const matched = findMatchingInstalledModel(configuredModel, installed);
        if (matched) {
          targetModel = matched;
        }
      }

      if (targetModel === 'auto') {
        targetModel = 'llama3.2-vision:11b';
      }

      console.log(`[AI Describer] Ollama is online. Using model "${targetModel}"...`);
      return await generateWithOllama({
        ollamaUrl,
        model: targetModel,
        set,
        performerName,
        tags,
        videoDuration,
        resolution
      });
    }
  } catch (err) {
    console.warn(`[AI Describer] Ollama generation failed (${err.message}). Falling back to offline synthesizer.`);
  }

  // 2. Offline fallback synthesizer
  return synthesizeEditorialDescription({
    set,
    performerName,
    tags,
    videoDuration,
    resolution
  });
}

module.exports = {
  MODEL_TIERS,
  STANDARDIZED_MODELS_PREFERENCE,
  INTHECRACK_PERSONA_PRESET,
  findMatchingInstalledModel,
  checkOllamaHealth,
  generateWithOllama,
  generateEmbeddings,
  synthesizeEditorialDescription,
  generateDescription
};
