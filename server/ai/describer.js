/**
 * AI Auto-Description Engine
 * Supports Ollama LLM / Vision model integration with an offline editorial synthesizer fallback.
 */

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
 * Generate description using Ollama API
 */
async function generateWithOllama({ ollamaUrl = 'http://localhost:11434', model = 'llama3.2-vision', set, performerName, tags, videoDuration, resolution }) {
  const topAttire = tags.filter(t => t.category === 'attire').slice(0, 5).map(t => t.humanName || t.name).join(', ');
  const topSetting = tags.filter(t => t.category === 'setting').slice(0, 4).map(t => t.humanName || t.name).join(', ');
  const topPoses = tags.filter(t => t.category === 'pose').slice(0, 5).map(t => t.humanName || t.name).join(', ');

  const prompt = `
Write a sophisticated, alluring, and elegant 2 to 3 sentence editorial description for this studio release.
Performer: ${performerName}
Release Title: ${set.title || 'Studio Feature'}
Type: ${set.type === 'video' ? `Video (${Math.round(videoDuration / 60)} minutes)` : `${set.photo_count || 'Multi-shot'} Photo Set`}
${set.type === 'video' || set.type === 'hybrid' ? `Resolution: ${resolution || '4K UHD'}` : 'Format: High-Resolution Photo Stills'}
Observed Styling & Attire: ${topAttire || 'Lingerie and elegant styling'}
Observed Setting & Atmosphere: ${topSetting || 'Intimate studio environment'}
Key Poses & Camera Shots: ${topPoses || 'Portraiture and detailed angles'}

Guidelines:
- Tone: Premium, sensual, artistic, and polished.
- Do NOT use crude, vulgar, or generic slang.
- Focus on the visual aesthetics, mood, lighting, and performer elegance.
- Return ONLY the description text, no introductory preamble or quotes.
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
        temperature: 0.70,
        num_predict: 220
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
  const configuredModel = config.ollamaModel || 'llama3.2-vision';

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
        const preferredOrder = [
          'llama3.2-vision',
          'minicpm-v',
          'qwen2.5vl',
          'llava-llama3',
          'llava',
          'llama3.3',
          'llama3.1',
          'mistral-nemo',
          'gemma2',
          'qwen2.5'
        ];
        const matched = preferredOrder
          .map(pref => installed.find(m => m === pref || m.startsWith(pref + ':')))
          .find(Boolean);
        targetModel = matched || installed[0];
      } else if (installed.length > 0 && !installed.includes(configuredModel)) {
        const baseName = configuredModel.split(':')[0];
        const tagMatch = installed.find(m => m === baseName || m.startsWith(baseName + ':'));
        if (tagMatch) {
          targetModel = tagMatch;
        }
      }

      if (targetModel === 'auto') {
        targetModel = 'llama3.2-vision';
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
  checkOllamaHealth,
  generateWithOllama,
  synthesizeEditorialDescription,
  generateDescription
};
