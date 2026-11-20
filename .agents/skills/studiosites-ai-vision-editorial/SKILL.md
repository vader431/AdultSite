---
name: studiosites-ai-vision-editorial
description: >-
  Orchestrate the local LLM and multimodal vision inference pipeline for StudioSites. Use when
  querying Ollama models, selecting model tiers (Tier 1-4), generating studio-specific editorial
  synopses from video keyframes, or configuring offline persona synthesizers.
---

# StudioSites AI Vision & Editorial Engine Skill

This skill details the usage and extension of the local Multimodal Vision & Large Language Model inference engine (`scripts/llm_vision_engine.js`).

## 1. Standard 4-Tier Model Matrix

StudioSites categorizes local models into 4 distinct operational tiers based on VRAM requirements, latency, and capabilities:

| Tier | Model ID | Primary Use Case | Hardware Footprint |
| :--- | :--- | :--- | :--- |
| **Tier 1** | `llama3.2:3b`<br>`llama3.2:1b`<br>`qwen2.5:3b`<br>`qwen2.5:1.5b` | Ultra-fast editorial chips, instant search query expansion, performer alias resolution | <2.5 GB VRAM<br>80-120 tok/s |
| **Tier 2** | `mistral:7b`<br>`llama3.1:8b`<br>`qwen2.5:7b`<br>`gemma2:9b` | Full editorial reviews, high-register prose, scene narratives, collection essays | 4.5 - 8 GB VRAM<br>35-60 tok/s |
| **Tier 3** | `llama3.2-vision:11b`<br>`qwen2-vl:7b`<br>`llava:7b`<br>`minicpm-v:8b` | Multimodal video keyframe & cover analysis, wardrobe/setting detection, aesthetic appraisal | 6 - 12 GB VRAM<br>Direct Image Input |
| **Tier 4** | `nomic-embed-text`<br>`bge-m3`<br>`all-minilm` | High-dimensional semantic search, visual-perceptual vector embeddings | <1 GB VRAM<br>Embedding Output |

---

## 2. Dynamic Model Auto-Discovery

The vision engine automatically discovers locally available models in priority order:
1. **Ollama HTTP API:** `GET http://localhost:11434/api/tags`
2. **Local Ollama Manifest Directory:** Scans `~/.ollama/models/manifests/registry.ollama.ai/library/` for installed weights.
3. **OpenAI-Compatible Local Runners:** Probes `http://localhost:1234/v1/models` (LM Studio) or `http://localhost:5000/v1` (vLLM / text-generation-webui).

---

## 3. Studio Aesthetic Persona Presets

When generating editorial descriptions or synopsis chips, the engine injects studio-specific aesthetic personas:

- **InTheCrack (`itc`):** High-contrast editorial tone, intense anatomical focus, hyper-detailed lighting and lens aesthetics, unapologetic clarity.
- **DigitalDesire (`dd`):** High-glamour, soft ambient studio lighting, intimate romantic elegance, sensual boudoir style.
- **MetArt Archive (`metart`):** Classical European fine-art critique, natural aesthetics, classical fine-art portraiture framing, poetic appreciation.
- **Twistys Archive (`twistys`):** Vibrant pop-glamour, playful energy, sun-drenched modern aesthetics.
- **GiveMePink (`givemepink`):** Intimate documentary realism, organic warmth, authentic contemporary staging.
- **Girlsway (`girlsway`):** Cinematic romance, narrative-driven chemistry, moody atmospheric framing.
- **CinemaVault (`cinemavault`):** Prestige theatrical cinematography, narrative tension, directorial panache.
- **WeLiveTogether (`welivetogether`):** Playful lifestyle documentary, spontaneous shared-space intimacy.
- **Penthouse Archive (`penthouse`):** Golden-era vintage glamour, opulent retro styling, iconic editorial luxury.

---

## 4. Keyframe Inspection & Vision Prompts

To analyze a scene using a multimodal model (e.g. `llama3.2-vision` or `qwen2-vl`):
```javascript
const { inspectKeyframe, generateSceneSynopsis } = require('./scripts/llm_vision_engine');

// 1. Analyze an image file
const analysis = await inspectKeyframe('path/to/keyframe.jpg', {
  studioId: 'itc',
  tier: 'tier3'
});

// Output format:
// {
//   tags: ['high-contrast', 'natural light', 'solo'],
//   synopsis: '...',
//   aestheticScore: 9.4
// }
```

---

## 5. Offline Fallback Synthesizer

When no local LLM daemon is reachable, the engine never throws a raw error. It falls back to a deterministic studio-persona synthesis algorithm that constructs grammatically pristine, stylistically matched descriptions using scene metadata, performer filmographies, and pre-compiled stylistic dictionaries.
