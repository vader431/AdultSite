const path = require('node:path');
const fs = require('node:fs');
let ort = null;
try {
  ort = require('onnxruntime-node');
} catch (err) {
  console.warn('[ONNX Hardware] onnxruntime-node unavailable:', err.message);
}

/**
 * Hardware Acceleration & Execution Provider configuration for ONNX Runtime Node.
 * Supports DirectML (DirectX 12 GPU on Windows) and CUDA (NVIDIA GPU), with automatic CPU fallback.
 */

// Cached references to active session reset handlers
const registeredResetHandlers = new Set();

function registerSessionResetHandler(handler) {
  if (typeof handler === 'function') {
    registeredResetHandlers.add(handler);
  }
}

function unregisterSessionResetHandler(handler) {
  registeredResetHandlers.delete(handler);
}

function resetAllSessions() {
  console.log('[ONNX Hardware] Resetting all active ONNX inference sessions for re-initialization...');
  for (const handler of registeredResetHandlers) {
    try {
      handler();
    } catch (err) {
      console.warn('[ONNX Hardware] Error calling session reset handler:', err.message);
    }
  }
}

/**
 * Get list of backends supported by onnxruntime-node
 */
function getSupportedBackends() {
  try {
    if (ort && typeof ort.listSupportedBackends === 'function') {
      return ort.listSupportedBackends();
    }
  } catch (err) {
    console.warn('[ONNX Hardware] Could not list supported backends:', err.message);
  }
  return [{ name: 'cpu', bundled: true }];
}

/**
 * Resolve execution provider array based on configuration or environment
 * @param {string} preference - 'auto' | 'dml' | 'cuda' | 'webgpu' | 'cpu'
 * @returns {string[]} Execution providers array in order of preference
 */
function resolveExecutionProviders(preference = 'auto') {
  const pref = (preference || 'auto').toLowerCase().trim();
  const supported = getSupportedBackends().map(b => b.name.toLowerCase());
  const hasDml = supported.includes('dml');
  const hasCuda = supported.includes('cuda');
  const isWindows = process.platform === 'win32';

  // Environment override takes absolute precedence if set
  if (process.env.ONNX_EXECUTION_PROVIDERS) {
    return process.env.ONNX_EXECUTION_PROVIDERS.split(',').map(s => s.trim().toLowerCase());
  }

  if (pref === 'cpu') {
    return ['cpu'];
  }

  if (pref === 'dml') {
    return hasDml ? ['dml', 'cpu'] : ['cpu'];
  }

  if (pref === 'cuda') {
    return hasCuda ? ['cuda', 'cpu'] : (hasDml ? ['dml', 'cpu'] : ['cpu']);
  }

  if (pref === 'webgpu') {
    return supported.includes('webgpu') ? ['webgpu', 'cpu'] : ['cpu'];
  }

  // 'auto' mode:
  // On Windows, DirectML is bundled with onnxruntime-node and supports DirectX 12 GPUs (NVIDIA/AMD/Intel).
  if (isWindows && hasDml) {
    return ['dml', 'cpu'];
  }

  if (hasCuda) {
    return ['cuda', 'cpu'];
  }

  return ['cpu'];
}

/**
 * Return ONNX session options with hardware acceleration configured
 * @param {string} preference - 'auto' | 'dml' | 'cuda' | 'cpu'
 */
function getSessionOptions(preference = 'auto') {
  const providers = resolveExecutionProviders(preference);
  return {
    executionProviders: providers,
    graphOptimizationLevel: 'all'
  };
}

/**
 * Return system diagnostics about ONNX hardware acceleration status
 */
function getHardwareStatus(currentPreference = 'auto') {
  const supported = getSupportedBackends();
  const resolved = resolveExecutionProviders(currentPreference);
  const primaryProvider = resolved[0] || 'cpu';

  let providerLabel = 'CPU (Standard Multi-threaded)';
  let isAccelerated = false;

  if (primaryProvider === 'dml') {
    providerLabel = 'DirectML (DirectX 12 GPU Acceleration)';
    isAccelerated = true;
  } else if (primaryProvider === 'cuda') {
    providerLabel = 'CUDA (NVIDIA TensorRT / GPU)';
    isAccelerated = true;
  } else if (primaryProvider === 'webgpu') {
    providerLabel = 'WebGPU (Hardware Accelerated)';
    isAccelerated = true;
  }

  return {
    platform: process.platform,
    arch: process.arch,
    supportedBackends: supported,
    currentPreference,
    resolvedProviders: resolved,
    primaryProvider,
    providerLabel,
    isAccelerated
  };
}

/**
 * Run a quick benchmark comparing active execution provider vs CPU fallback
 * @param {string} modelPath - Optional path to an ONNX model to benchmark
 */
async function benchmarkInference(modelPath = null) {
  const testModel = modelPath || path.join(__dirname, '..', '..', 'cache', 'models', 'face', 'ultraface.onnx');
  if (!fs.existsSync(testModel)) {
    throw new Error(`Benchmark model not found at ${testModel}`);
  }

  // Measure CPU
  const cpuOptions = { executionProviders: ['cpu'], graphOptimizationLevel: 'all' };
  const cpuSession = await ort.InferenceSession.create(testModel, cpuOptions);
  const inputName = cpuSession.inputNames[0];

  // Create dummy input tensor according to input shape
  const dummyData = new Float32Array(1 * 3 * 240 * 320); // UltraFace input shape: 1, 3, 240, 320
  const cpuTensor = new ort.Tensor('float32', dummyData, [1, 3, 240, 320]);

  // Warmup CPU
  await cpuSession.run({ [inputName]: cpuTensor });

  const cpuRuns = [];
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now();
    await cpuSession.run({ [inputName]: cpuTensor });
    cpuRuns.push(performance.now() - t0);
  }
  const avgCpu = Math.round((cpuRuns.reduce((a, b) => a + b, 0) / cpuRuns.length) * 10) / 10;

  // Measure Configured / Accelerated
  const accelProviders = resolveExecutionProviders('auto');
  const accelOptions = { executionProviders: accelProviders, graphOptimizationLevel: 'all' };
  const accelSession = await ort.InferenceSession.create(testModel, accelOptions);

  const accelTensor = new ort.Tensor('float32', dummyData, [1, 3, 240, 320]);
  // Warmup Accelerated (compiles shaders/kernels on GPU)
  await accelSession.run({ [inputName]: accelTensor });

  const accelRuns = [];
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now();
    await accelSession.run({ [inputName]: accelTensor });
    accelRuns.push(performance.now() - t0);
  }
  const avgAccel = Math.round((accelRuns.reduce((a, b) => a + b, 0) / accelRuns.length) * 10) / 10;

  const speedup = avgAccel > 0 ? Math.round((avgCpu / avgAccel) * 10) / 10 : 1;

  return {
    model: path.basename(testModel),
    activeProvider: accelProviders[0],
    cpuAvgMs: avgCpu,
    acceleratedAvgMs: avgAccel,
    speedupRatio: speedup,
    runs: {
      cpu: cpuRuns.map(r => Math.round(r * 10) / 10),
      accelerated: accelRuns.map(r => Math.round(r * 10) / 10)
    }
  };
}

module.exports = {
  getSupportedBackends,
  resolveExecutionProviders,
  getSessionOptions,
  getHardwareStatus,
  benchmarkInference,
  registerSessionResetHandler,
  unregisterSessionResetHandler,
  resetAllSessions
};
