const { spawnSync } = require('node:child_process');
const tagger = require('./tagger');

/**
 * Format seconds to HH:MM:SS
 */
function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Extract raw 448x448 BGR frame buffer at specific timestamp
 */
function extractFrameTensor(videoPath, timeOffset) {
  const timeStr = typeof timeOffset === 'number' ? formatTime(timeOffset) : timeOffset;
  const res = spawnSync('ffmpeg', [
    '-v', 'error',
    '-ss', timeStr,
    '-i', videoPath,
    '-vframes', '1',
    '-vf', 'scale=448:448:force_original_aspect_ratio=decrease,pad=448:448:(ow-iw)/2:(oh-ih)/2:color=white',
    '-f', 'rawvideo',
    '-pix_fmt', 'bgr24',
    'pipe:1'
  ], { maxBuffer: 10 * 1024 * 1024 });

  if (res.status !== 0 || !res.stdout || res.stdout.length !== 448 * 448 * 3) {
    return null;
  }

  const rawBytes = res.stdout;
  const float32Data = new Float32Array(448 * 448 * 3);
  for (let i = 0; i < rawBytes.length; i++) {
    float32Data[i] = rawBytes[i];
  }

  return float32Data;
}

/**
 * Process a video by sampling multiple keyframes and aggregating tags
 * @param {string} videoPath - Absolute path to video file
 * @param {number} duration - Video duration in seconds
 * @param {number} sampleCount - Number of frames to sample (default: 5)
 * @param {number} threshold - Tag confidence threshold (default: 0.35)
 */
async function processVideo(videoPath, duration = 0, sampleCount = 5, threshold = 0.35) {
  const dur = Math.max(duration, 30);
  // Percentages along the timeline to sample
  const percentages = [0.12, 0.30, 0.50, 0.70, 0.88];
  const activePercentages = percentages.slice(0, Math.min(sampleCount, percentages.length));

  const frameTags = [];
  const aggregateRatings = { general: 0, sensitive: 0, questionable: 0, explicit: 0 };
  let validFrames = 0;

  for (const pct of activePercentages) {
    const timestamp = Math.round(dur * pct);
    try {
      const tensor = extractFrameTensor(videoPath, timestamp);
      if (!tensor) continue;

      const result = await tagger.tagRawTensor(tensor, threshold);
      validFrames++;

      for (const [rKey, rVal] of Object.entries(result.ratings)) {
        aggregateRatings[rKey] = (aggregateRatings[rKey] || 0) + rVal;
      }

      frameTags.push({
        timestamp,
        timeFormatted: formatTime(timestamp),
        tags: result.tags
      });
    } catch (err) {
      console.warn(`[AI Video Processor] Failed to sample frame at ${timestamp}s:`, err.message);
    }
  }

  if (validFrames === 0) {
    throw new Error(`Could not extract any valid video frames from ${videoPath}`);
  }

  // Average ratings
  for (const key of Object.keys(aggregateRatings)) {
    aggregateRatings[key] = Math.round((aggregateRatings[key] / validFrames) * 100) / 100;
  }

  // Aggregate tags with multi-frame voting
  const tagMap = new Map();
  for (const frame of frameTags) {
    for (const tag of frame.tags) {
      const existing = tagMap.get(tag.name);
      if (existing) {
        existing.count += 1;
        existing.totalConf += tag.confidence;
        existing.maxConf = Math.max(existing.maxConf, tag.confidence);
      } else {
        tagMap.set(tag.name, {
          name: tag.name,
          humanName: tag.humanName,
          category: tag.category,
          count: 1,
          totalConf: tag.confidence,
          maxConf: tag.confidence
        });
      }
    }
  }

  const consolidatedTags = [];
  for (const [_, info] of tagMap.entries()) {
    const avgConf = info.totalConf / info.count;
    // Multi-frame presence boost
    const persistenceRatio = info.count / validFrames;
    const weightedScore = avgConf * (0.6 + 0.4 * persistenceRatio);

    consolidatedTags.push({
      name: info.name,
      humanName: info.humanName,
      category: info.category,
      confidence: Math.round(weightedScore * 1000) / 1000,
      frameCount: info.count,
      totalFrames: validFrames
    });
  }

  // Sort by weighted confidence score
  consolidatedTags.sort((a, b) => b.confidence - a.confidence);

  return {
    sampleCount: validFrames,
    ratings: aggregateRatings,
    tags: consolidatedTags,
    frames: frameTags
  };
}

module.exports = {
  extractFrameTensor,
  processVideo,
  formatTime
};
