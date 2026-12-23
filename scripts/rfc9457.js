/**
 * RFC 9457 Problem Details helper for HTTP API error responses.
 * Opt-in via `Accept: application/problem+json` header or `RFC9457_ERRORS=1`
 * so existing `{ error: "..." }` API consumers remain 100% compatible.
 */

function wantsProblemJson(req) {
  if (process.env.RFC9457_ERRORS === '1') return true;
  const accept = req && req.headers && typeof req.headers.accept === 'string'
    ? req.headers.accept.toLowerCase()
    : '';
  return accept.includes('application/problem+json');
}

function buildProblemObject({ status = 500, title = 'Internal Server Error', detail = '', type = 'about:blank', instance = undefined, extra = null } = {}) {
  const problem = {
    type,
    title,
    status: Number(status) || 500
  };
  if (detail) problem.detail = String(detail);
  if (instance) problem.instance = String(instance);
  if (extra && typeof extra === 'object') {
    for (const [k, v] of Object.entries(extra)) {
      if (!(k in problem)) problem[k] = v;
    }
  }
  return problem;
}

function sendApiError(req, res, options = {}) {
  const status = Number(options.status) || 500;
  const detail = options.detail || options.message || options.title || 'Request failed';
  if (wantsProblemJson(req)) {
    const problem = buildProblemObject({
      status,
      title: options.title || 'Request Error',
      detail,
      type: options.type || 'about:blank',
      instance: options.instance || (req && req.originalUrl) || undefined,
      extra: options.extra || null
    });
    res.setHeader('Content-Type', 'application/problem+json; charset=utf-8');
    return res.status(status).json(problem);
  }
  return res.status(status).json({ error: detail });
}

module.exports = {
  wantsProblemJson,
  buildProblemObject,
  sendApiError
};
