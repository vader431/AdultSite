/**
 * Shared HTTP retry helper with exponential backoff and random jitter.
 */
async function withRetry(fn, options = {}) {
  const {
    retries = 3,
    baseDelayMs = 400,
    maxDelayMs = 8000,
    shouldRetry = () => true
  } = options;

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (attempt >= retries || !shouldRetry(err, attempt)) {
        throw err;
      }
      const exp = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
      const jitter = Math.floor(Math.random() * Math.max(50, exp * 0.25));
      await new Promise(resolve => setTimeout(resolve, exp + jitter));
    }
  }
  throw lastError;
}

module.exports = { withRetry };
