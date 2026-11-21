
function getAiConfig() {
  try {
    const configManager = require('../config');
    return configManager.getConfig().ai || {};
  } catch (_) {
    return {};
  }
}
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
let ort = null;
try {
  ort = require('onnxruntime-node');
} catch (err) {
  console.warn('[FaceAI] onnxruntime-node unavailable:', err.message);
}
const onnxConfig = require('./onnxConfig');
const db = require('../db');

const FACE_DIR = path.join(process.env.CACHE_DIR || path.join(__dirname, '..', '..', 'cache'), 'models', 'face');
const ULTRA_FACE_PATH = path.join(FACE_DIR, 'ultraface.onnx');
const ARC_FACE_PATH = path.join(FACE_DIR, 'arcface.onnx');

let ultraSession = null;
let arcSession = null;
let isInitializing = false;

async function initSessions() {
  if (ultraSession && arcSession) return true;
  if (isInitializing) {
    while (isInitializing) {
      await new Promise(r => setTimeout(r, 100));
    }
    return !!(ultraSession && arcSession);
  }

  isInitializing = true;
  try {
    if (!fs.existsSync(ULTRA_FACE_PATH) || !fs.existsSync(ARC_FACE_PATH)) {
      console.warn('[FaceAI] ONNX face models not found in', FACE_DIR);
      isInitializing = false;
      return false;
    }

    const configManager = require('../config');
    const aiConfig = configManager.getConfig().ai || {};
    const sessionOptions = onnxConfig.getSessionOptions(aiConfig.executionProvider);

    if (!ultraSession) {
      console.log('[FaceAI] Initializing UltraFace detector with providers:', sessionOptions.executionProviders);
      ultraSession = await ort.InferenceSession.create(ULTRA_FACE_PATH, sessionOptions);
      console.log('[FaceAI] UltraFace detector initialized successfully');
    }

    if (!arcSession) {
      console.log('[FaceAI] Initializing ArcFace embedder with providers:', sessionOptions.executionProviders);
      arcSession = await ort.InferenceSession.create(ARC_FACE_PATH, sessionOptions);
      console.log('[FaceAI] ArcFace embedder initialized successfully');
    }

    isInitializing = false;
    return true;
  } catch (err) {
    console.error('[FaceAI] Failed to initialize face models:', err);
    isInitializing = false;
    return false;
  }
}

function resetSessions() {
  if (ultraSession || arcSession) {
    console.log('[FaceAI] Resetting active face ONNX sessions');
    ultraSession = null;
    arcSession = null;
  }
}
onnxConfig.registerSessionResetHandler(resetSessions);

/**
 * Extract raw RGB frame using ffmpeg
 */
function getFrameRGB(imagePath, width = 320, height = 240) {
  try {
    const ff = spawnSync('ffmpeg', [
      '-v', 'error',
      '-i', imagePath,
      '-vf', `scale=${width}:${height}`,
      '-pix_fmt', 'rgb24',
      '-f', 'rawvideo',
      'pipe:1'
    ], { maxBuffer: 10 * 1024 * 1024, windowsHide: true });

    if (ff.status === 0 && ff.stdout && ff.stdout.length === width * height * 3) {
      return ff.stdout;
    }
    return null;
  } catch (e) {
    return null;
  }
}

/**
 * Crop face bounding box with padding and scale to target size (112x112)
 */
function getCroppedFaceRGB(imagePath, box, targetW = 112, targetH = 112) {
  try {
    const probe = spawnSync('ffprobe', [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height',
      '-of', 'csv=s=x:p=0',
      imagePath
    ], { encoding: 'utf8', windowsHide: true });

    if (probe.status !== 0 || !probe.stdout) return null;
    const [origW, origH] = probe.stdout.trim().split('x').map(Number);
    if (!origW || !origH) return null;

    let [x1, y1, x2, y2] = box;
    const bw = (x2 - x1) * origW;
    const bh = (y2 - y1) * origH;
    const padX = bw * 0.15;
    const padY = bh * 0.15;

    const cropX = Math.max(0, Math.floor(x1 * origW - padX));
    const cropY = Math.max(0, Math.floor(y1 * origH - padY));
    const cropW = Math.min(origW - cropX, Math.floor(bw + padX * 2));
    const cropH = Math.min(origH - cropY, Math.floor(bh + padY * 2));

    if (cropW <= 10 || cropH <= 10) return null;

    const ff = spawnSync('ffmpeg', [
      '-v', 'error',
      '-i', imagePath,
      '-vf', `crop=${cropW}:${cropH}:${cropX}:${cropY},scale=${targetW}:${targetH}`,
      '-pix_fmt', 'rgb24',
      '-f', 'rawvideo',
      'pipe:1'
    ], { maxBuffer: 5 * 1024 * 1024, windowsHide: true });

    if (ff.status === 0 && ff.stdout && ff.stdout.length === targetW * targetH * 3) {
      return ff.stdout;
    }
    return null;
  } catch (e) {
    return null;
  }
}

/**
 * Calculate Intersection-over-Union for Non-Maximum Suppression (NMS)
 */
function calculateIoU(boxA, boxB) {
  const xA = Math.max(boxA[0], boxB[0]);
  const yA = Math.max(boxA[1], boxB[1]);
  const xB = Math.min(boxA[2], boxB[2]);
  const yB = Math.min(boxA[3], boxB[3]);

  const interArea = Math.max(0, xB - xA) * Math.max(0, yB - yA);
  const areaA = (boxA[2] - boxA[0]) * (boxA[3] - boxA[1]);
  const areaB = (boxB[2] - boxB[0]) * (boxB[3] - boxB[1]);

  const union = areaA + areaB - interArea;
  return union > 0 ? interArea / union : 0;
}

/**
 * Apply NMS to face candidate boxes
 */
function applyNMS(candidates, iouThreshold = 0.45) {
  candidates.sort((a, b) => b.score - a.score);
  const selected = [];

  for (const cand of candidates) {
    let keep = true;
    for (const prev of selected) {
      if (calculateIoU(cand.box, prev.box) > iouThreshold) {
        keep = false;
        break;
      }
    }
    if (keep) {
      selected.push(cand);
    }
  }
  return selected;
}

/**
 * L2 normalization of embedding vector
 */
function normalizeVector(vec) {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm < 1e-6) return vec;
  const out = new Float32Array(vec.length);
  for (let i = 0; i < vec.length; i++) out[i] = vec[i] / norm;
  return out;
}

/**
 * Cosine similarity between two L2-normalized unit vectors
 */
function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

/**
 * Detect faces in image using UltraFace ONNX
 * Returns array of { box: [x1, y1, x2, y2], score }
 */
async function detectFaces(imagePath, minScore = 0.65) {
  const ready = await initSessions();
  if (!ready) return [];

  const raw = getFrameRGB(imagePath, 320, 240);
  if (!raw) return [];

  // NCHW tensor: [1, 3, 240, 320]
  const tensorData = new Float32Array(1 * 3 * 240 * 320);
  for (let c = 0; c < 3; c++) {
    for (let h = 0; h < 240; h++) {
      for (let w = 0; w < 320; w++) {
        const rawIdx = (h * 320 + w) * 3 + c;
        const chwIdx = c * 240 * 320 + h * 320 + w;
        tensorData[chwIdx] = (raw[rawIdx] - 127.0) / 128.0;
      }
    }
  }

  const tensor = new ort.Tensor('float32', tensorData, [1, 3, 240, 320]);
  const out = await ultraSession.run({ input: tensor });
  const scores = out.scores.data;
  const boxes = out.boxes.data;

  const candidates = [];
  for (let i = 0; i < 4420; i++) {
    const faceScore = scores[i * 2 + 1];
    if (faceScore >= minScore) {
      candidates.push({
        score: faceScore,
        box: [
          Math.max(0, Math.min(1, boxes[i * 4])),
          Math.max(0, Math.min(1, boxes[i * 4 + 1])),
          Math.max(0, Math.min(1, boxes[i * 4 + 2])),
          Math.max(0, Math.min(1, boxes[i * 4 + 3]))
        ]
      });
    }
  }

  return applyNMS(candidates, 0.45);
}

/**
 * Extract 512-d normalized facial embedding using ArcFace ONNX
 */
async function extractFaceEmbedding(imagePath, box) {
  const ready = await initSessions();
  if (!ready) return null;

  const faceRaw = getCroppedFaceRGB(imagePath, box, 112, 112);
  if (!faceRaw) return null;

  // NHWC tensor: [1, 112, 112, 3]
  const arcInput = new Float32Array(1 * 112 * 112 * 3);
  for (let i = 0; i < faceRaw.length; i++) {
    arcInput[i] = (faceRaw[i] - 127.5) / 128.0;
  }

  const arcTensor = new ort.Tensor('float32', arcInput, [1, 112, 112, 3]);
  const arcOut = await arcSession.run({ input_1: arcTensor });
  return normalizeVector(arcOut.embedding.data);
}

/**
 * Extract all faces and their embeddings from an image
 */
async function extractFacesFromImage(imagePath, minScore = 0.65) {
  const faces = await detectFaces(imagePath, minScore);
  const results = [];
  for (const face of faces) {
    const embedding = await extractFaceEmbedding(imagePath, face.box);
    if (embedding) {
      results.push({
        box: face.box,
        score: face.score,
        embedding: Array.from(embedding)
      });
    }
  }
  return results;
}

/**
 * Resolves a local absolute path for an image URL or relative path
 */
function resolveLocalPath(imgUrl) {
  if (!imgUrl) return null;
  const projectRoot = path.join(__dirname, '..', '..');

  if (path.isAbsolute(imgUrl) && fs.existsSync(imgUrl)) {
    return imgUrl;
  }

  // Handle /cache/...
  if (imgUrl.startsWith('/cache/')) {
    const local = path.join(projectRoot, imgUrl.replace(/^\//, '').replace(/\//g, path.sep));
    if (fs.existsSync(local)) return local;
  }

  // Handle cache/...
  if (imgUrl.startsWith('cache/')) {
    const local = path.join(projectRoot, imgUrl.replace(/\//g, path.sep));
    if (fs.existsSync(local)) return local;
  }

  // Handle /media/...
  if (imgUrl.startsWith('/media/')) {
    const configManager = require('../config');
    const allSources = configManager.getResolvedMediaPaths(false);
    const parts = imgUrl.split('?')[0].split('/').filter(Boolean);
    const firstSegment = decodeURIComponent(parts[1]); // e.g. /media/xxx
    const matchedSource = allSources.find(s => s.id === firstSegment);
    if (matchedSource) {
      const subPath = parts.slice(2).map(decodeURIComponent).join(path.sep);
      const local = path.join(matchedSource.resolvedPath, subPath);
      if (fs.existsSync(local)) return local;
    } else {
      const primary = allSources[0];
      if (primary) {
        const subPath = parts.slice(1).map(decodeURIComponent).join(path.sep);
        const local = path.join(primary.resolvedPath, subPath);
        if (fs.existsSync(local)) return local;
      }
    }
  }

  return null;
}

/**
 * Enroll a performer's facial vectors into SQLite
 */
async function enrollPerformer(modelId, maxFaces = null) {
  const aiCfg = getAiConfig();
  if (!maxFaces) maxFaces = aiCfg.maxFaceVectorsPerModel || 5;
  const detectThresh = aiCfg.faceDetectionThreshold || 0.65;
  const ready = await initSessions();
  if (!ready) return { success: false, error: 'Face recognition models not ready' };

  const model = db.getModelBySlug(modelId);
  if (!model) return { success: false, error: 'Performer not found' };

  // Collect candidate images from model's avatar and sets
  const candidateImages = [];

  // Check avatar
  if (model.avatar_url && !model.avatar_url.includes('default.webp')) {
    const localAvatar = resolveLocalPath(model.avatar_url);
    if (localAvatar && fs.existsSync(localAvatar)) {
      candidateImages.push(localAvatar);
    }
  }

  // Collect images from model sets
  const sets = db.db.prepare(`
    SELECT s.id, s.slug, s.cover_image, s.folder_path 
    FROM sets s 
    JOIN set_models sm ON s.id = sm.set_id 
    WHERE sm.model_id = ? 
    ORDER BY s.release_date DESC 
    LIMIT 10
  `).all(model.id);

  const projectRoot = path.join(__dirname, '..', '..');

  
  // Query actual high-resolution photo stills from sets
  try {
    const mediaStills = db.db.prepare(`
      SELECT mi.file_path, mi.thumb_path, mi.relative_path 
      FROM media_items mi 
      JOIN sets s ON mi.set_id = s.id 
      JOIN set_models sm ON s.id = sm.set_id 
      WHERE sm.model_id = ? AND mi.type = 'photo' 
      ORDER BY mi.file_size DESC 
      LIMIT 15
    `).all(model.id);
    for (const m of mediaStills) {
      if (candidateImages.length >= maxFaces * 4) break;
      const p = resolveLocalPath(m.file_path || m.thumb_path || m.relative_path);
      if (p && fs.existsSync(p) && !candidateImages.includes(p)) {
        candidateImages.push(p);
      }
    }
  } catch (_) {}
  
  for (const s of sets) {
    if (candidateImages.length >= maxFaces * 3) break;
    const thumbs = getSetThumbnailPaths(s, 5);
    for (const t of thumbs) {
      if (!candidateImages.includes(t)) {
        candidateImages.push(t);
      }
    }
  }

  let enrolledCount = 0;
  // Clear previous faces for fresh enrollment
  db.deleteFaceEmbeddings(model.id);

  for (const imgPath of candidateImages) {
    if (enrolledCount >= maxFaces) break;

    try {
      const faces = await detectFaces(imgPath, detectThresh);
      if (faces.length === 1) { // Prefer images with exactly 1 clear face for enrollment
        const emb = await extractFaceEmbedding(imgPath, faces[0].box);
        if (emb) {
          db.saveFaceEmbedding(model.id, emb, imgPath, faces[0].score);
          enrolledCount++;
        }
      } else if (faces.length > 1 && enrolledCount === 0) {
        // If no single-face image found yet, take the most prominent face
        faces.sort((a, b) => b.score - a.score);
        const emb = await extractFaceEmbedding(imgPath, faces[0].box);
        if (emb) {
          db.saveFaceEmbedding(model.id, emb, imgPath, faces[0].score);
          enrolledCount++;
        }
      }
    } catch (err) {
      console.warn(`[FaceAI] Error extracting face from ${imgPath}:`, err.message);
    }
  }

  console.log(`[FaceAI] Enrolled ${enrolledCount} face vectors for performer ${model.name} (${model.id})`);
  return { success: true, enrolledCount, modelId: model.id, modelName: model.name };
}

/**
 * Enroll all performers in library
 */
async function enrollAllPerformers(force = false) {
  const ready = await initSessions();
  if (!ready) return { success: false, error: 'Models not ready' };

  const allModels = db.getAllModels();
  let totalEnrolled = 0;

  for (const m of allModels) {
    // If not forced, check if already enrolled
    if (!force) {
      const existing = db.db.prepare('SELECT COUNT(*) as count FROM performer_faces WHERE model_id = ?').get(m.id);
      if (existing && existing.count > 0) continue;
    }
    const res = await enrollPerformer(m.id);
    if (res.success && res.enrolledCount > 0) {
      totalEnrolled += res.enrolledCount;
    }
  }

  return { success: true, totalEnrolled, stats: db.getEnrolledFaceStats() };
}

/**
 * Gather representative thumbnail paths for a set
 */
function getSetThumbnailPaths(set, limit = 10) {
  const projectRoot = path.join(__dirname, '..', '..');
  const found = [];

  // Check cover
  if (set.cover_image) {
    const coverLocal = resolveLocalPath(set.cover_image);
    if (coverLocal && fs.existsSync(coverLocal)) found.push(coverLocal);
  }

  // Potential thumb directories
  const candidateDirs = [
    path.join(projectRoot, 'cache', 'thumbs', set.id),
    path.join(projectRoot, 'cache', 'thumbs', set.slug)
  ];

  // Try matching by set number in cache/thumbs
  if (set.set_number) {
    try {
      const thumbsRoot = path.join(projectRoot, 'cache', 'thumbs');
      if (fs.existsSync(thumbsRoot)) {
        const matchDirs = fs.readdirSync(thumbsRoot).filter(d => d.includes(`-${set.set_number}-`) || d.endsWith(`-${set.set_number}`));
        for (const md of matchDirs) {
          candidateDirs.push(path.join(thumbsRoot, md));
        }
      }
    } catch (e) {}
  }

  for (const tDir of candidateDirs) {
    if (found.length >= limit) break;
    if (fs.existsSync(tDir)) {
      try {
        const files = fs.readdirSync(tDir).filter(f => f.endsWith('.webp') || f.endsWith('.jpg') || f.endsWith('.png'));
        if (files.length > 0) {
          const step = Math.max(1, Math.floor(files.length / limit));
          for (let i = 0; i < files.length && found.length < limit; i += step) {
            const p = path.join(tDir, files[i]);
            if (!found.includes(p)) found.push(p);
          }
        }
      } catch (e) {}
    }
  }

  // If still need images, check media_items
  if (found.length < limit && set.id) {
    try {
      const media = db.db.prepare(`SELECT thumb_path, relative_path FROM media_items WHERE set_id = ? AND type = 'photo' LIMIT ?`).all(set.id, limit);
      for (const m of media) {
        if (found.length >= limit) break;
        const p = resolveLocalPath(m.thumb_path || m.relative_path);
        if (p && fs.existsSync(p) && !found.includes(p)) found.push(p);
      }
    } catch (e) {}
  }

  return found;
}

/**
 * Scan set thumbnails and detect all faces, matching against enrolled performer database
 * Returns credited performers confirmed, plus suggested uncredited co-stars
 */
async function identifySetPerformers(setId, sampleLimit = 8) {
  const ready = await initSessions();
  if (!ready) return { success: false, error: 'Face recognition models not ready' };

  const set = db.getSetBySlug(setId);
  if (!set) return { success: false, error: 'Set not found' };

  // Current credited models
  const creditedModelIds = new Set((set.models || []).map(m => m.id));
  if (set.model_id) creditedModelIds.add(set.model_id);

  // All enrolled face vectors in system
  const enrolledFaces = db.getFaceEmbeddings();
  if (enrolledFaces.length === 0) {
    return {
      success: true,
      setId: set.id,
      facesDetected: 0,
      credited: [],
      suggestions: [],
      message: 'No performers have enrolled face profiles yet. Please enroll performers first.'
    };
  }

  // Gather sample stills from set
  const sampleImages = getSetThumbnailPaths(set, sampleLimit);

  // Detect and compare faces
  let totalFacesDetected = 0;
  const performerMatches = new Map(); // modelId -> { model, maxSim, count, sampleBox, sampleImage }

  for (const imgPath of sampleImages) {
    try {
      const faces = await detectFaces(imgPath, 0.65);
      totalFacesDetected += faces.length;

      for (const face of faces) {
        const emb = await extractFaceEmbedding(imgPath, face.box);
        if (!emb) continue;

        // Compare against enrolled performers
        let bestMatch = null;
        let bestSim = 0;

        for (const enrolled of enrolledFaces) {
          const sim = cosineSimilarity(emb, enrolled.embedding);
          if (sim > bestSim) {
            bestSim = sim;
            bestMatch = enrolled;
          }
        }

        // Match threshold: >= 0.52 indicates confidence
        const matchThreshold = (getAiConfig().faceMatchThreshold || 0.52);
        if (bestSim >= matchThreshold && bestMatch) {
          const current = performerMatches.get(bestMatch.model_id) || {
            modelId: bestMatch.model_id,
            name: bestMatch.model_name,
            slug: bestMatch.model_slug,
            avatar: bestMatch.avatar_url,
            country: bestMatch.country,
            maxSim: 0,
            detectionsCount: 0,
            bestSampleImage: imgPath,
            box: face.box
          };

          current.detectionsCount++;
          if (bestSim > current.maxSim) {
            current.maxSim = bestSim;
            current.bestSampleImage = imgPath;
            current.box = face.box;
          }
          performerMatches.set(bestMatch.model_id, current);
        }
      }
    } catch (err) {
      console.warn(`[FaceAI] Error scanning sample ${imgPath}:`, err.message);
    }
  }

  const creditedList = [];
  const suggestionsList = [];

  for (const match of performerMatches.values()) {
    const isCredited = creditedModelIds.has(match.modelId);
    const item = {
      modelId: match.modelId,
      name: match.name,
      slug: match.slug,
      avatar: match.avatar,
      country: match.country,
      confidence: Math.round(match.maxSim * 100),
      detectionsCount: match.detectionsCount
    };

    if (isCredited) {
      creditedList.push(item);
    } else {
      suggestionsList.push(item);
    }
  }

  // Sort by highest confidence
  creditedList.sort((a, b) => b.confidence - a.confidence);
  suggestionsList.sort((a, b) => b.confidence - a.confidence);

  return {
    success: true,
    setId: set.id,
    setSlug: set.slug,
    totalFacesDetected,
    stillsScanned: sampleImages.length,
    credited: creditedList,
    suggestions: suggestionsList
  };
}

module.exports = {
  initSessions,
  resetSessions,
  detectFaces,
  extractFaceEmbedding,
  extractFacesFromImage,
  cosineSimilarity,
  enrollPerformer,
  enrollAllPerformers,
  identifySetPerformers
};
