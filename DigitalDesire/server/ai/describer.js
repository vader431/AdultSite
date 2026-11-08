/**
 * AI Auto-Description & Multimodal Vision Engine (DigitalDesire Adapter)
 * Delegates to the shared StudioSites Local LLM & Vision Engine (`scripts/llm_vision_engine.js`).
 */

const path = require('node:path');
const engine = require(path.resolve(__dirname, '../../../scripts/llm_vision_engine'));

module.exports = {
  ...engine,
  generateDescription: (opts = {}) =>
    engine.generateDescription({ studio: 'DigitalDesire', ...opts }),
  synthesizeEditorialDescription: (opts = {}) =>
    engine.synthesizeEditorialDescription({ studio: 'DigitalDesire', ...opts })
};
