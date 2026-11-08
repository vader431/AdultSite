/**
 * AI Auto-Description & Multimodal Vision Engine (InTheCrack / AdultSite Adapter)
 * Delegates to the shared StudioSites Local LLM & Vision Engine (`scripts/llm_vision_engine.js`).
 */

const path = require('node:path');
const engine = require(path.resolve(__dirname, '../../../scripts/llm_vision_engine'));

module.exports = {
  ...engine,
  generateWithOllama: async ({ ollamaUrl, model, set, performerName, tags, videoDuration, resolution, personaId }) =>
    engine.generateDescription({
      set,
      performerName,
      tags,
      videoDuration,
      resolution,
      studio: 'AdultSite',
      personaId,
      config: { ollamaUrl, ollamaModel: model }
    })
};
