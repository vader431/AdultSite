/**
 * Ecosystem-standard structured logger honoring NO_COLOR and TTY detection.
 */

const ANSI = {
  reset: '\x1b[0m',
  info: '\x1b[36m',
  warn: '\x1b[33m',
  error: '\x1b[31m',
  ok: '\x1b[32m',
  dim: '\x1b[2m'
};

function shouldUseColor(stream = process.stdout) {
  if (process.env.NO_COLOR !== undefined && process.env.NO_COLOR !== '') return false;
  if (process.env.FORCE_COLOR === '0') return false;
  if (process.env.FORCE_COLOR && process.env.FORCE_COLOR !== '0') return true;
  return Boolean(stream && stream.isTTY);
}

function formatLine(scope, level, message, useColor = shouldUseColor()) {
  const cleanScope = String(scope || 'ecosystem').trim() || 'ecosystem';
  const prefix = `[🏴‍☠️ Cpt.Jack/${cleanScope}]`;
  const tag = `[${String(level || 'info').toUpperCase()}]`;
  if (!useColor) {
    return `${prefix} ${tag} ${message}`;
  }
  const color = ANSI[level] || ANSI.info;
  return `${ANSI.dim}${prefix}${ANSI.reset} ${color}${tag}${ANSI.reset} ${message}`;
}

function createLogger(scope) {
  return {
    info: (msg) => console.log(formatLine(scope, 'info', msg, shouldUseColor(process.stdout))),
    ok: (msg) => console.log(formatLine(scope, 'ok', msg, shouldUseColor(process.stdout))),
    warn: (msg) => console.warn(formatLine(scope, 'warn', msg, shouldUseColor(process.stderr))),
    error: (msg) => console.error(formatLine(scope, 'error', msg, shouldUseColor(process.stderr))),
    format: (level, msg, useColor) => formatLine(scope, level, msg, useColor)
  };
}

module.exports = {
  shouldUseColor,
  formatLine,
  createLogger
};
