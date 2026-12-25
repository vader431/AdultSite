/**
 * [🏴‍☠️ Cpt.Jack/Stop] Stop PenthouseArchive Server and Release Port 3010
 * Uses execFileSync (no shell string execution) with strict numeric PID/port validation.
 */

const { execFileSync } = require('node:child_process');
const { createLogger } = require('../../scripts/logger');

const log = createLogger('Stop');
const DEFAULT_PORT = 3010;
const parsedPort = Number.parseInt(process.env.PORT || String(DEFAULT_PORT), 10);
const PORT = (Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535) ? parsedPort : DEFAULT_PORT;
const VAULT_MARKER = 'PenthouseArchive';

function getPidsListeningOnPort(port) {
  const pids = new Set();
  const safePort = Number.parseInt(port, 10);
  if (!Number.isInteger(safePort) || safePort <= 0 || safePort > 65535) return [];
  try {
    if (process.platform === 'win32') {
      const output = execFileSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      for (const line of output.split(/\r?\n/)) {
        if (line.includes(':' + safePort) && line.includes('LISTENING')) {
          const parts = line.trim().split(/\s+/);
          const pid = Number.parseInt(parts[parts.length - 1], 10);
          if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) pids.add(pid);
        }
      }
    } else {
      const output = execFileSync('lsof', ['-ti', 'tcp:' + safePort], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      for (const line of output.split(/\r?\n/)) {
        const pid = Number.parseInt(line.trim(), 10);
        if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) pids.add(pid);
      }
    }
  } catch (_) {
    // Port may already be free
  }
  return Array.from(pids);
}

function getNodeServerPids() {
  const pids = new Set();
  if (process.platform !== 'win32') return [];
  try {
    const psScript = "Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\" | Where-Object { $_.CommandLine -like '*" + VAULT_MARKER + "*server/app.js*' -or $_.CommandLine -like '*" + VAULT_MARKER + "*server\\app.js*' } | Select-Object -ExpandProperty ProcessId";
    const output = execFileSync('powershell.exe', ['-NoProfile', '-Command', psScript], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    for (const line of output.split(/\r?\n/)) {
      const pid = Number.parseInt(line.trim(), 10);
      if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) pids.add(pid);
    }
  } catch (_) {
    // Ignore if unavailable
  }
  return Array.from(pids);
}

function killPid(pid) {
  const safePid = Number.parseInt(pid, 10);
  if (!Number.isInteger(safePid) || safePid <= 0 || safePid === process.pid) return false;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/F', '/T', '/PID', String(safePid)], { stdio: 'ignore' });
    } else {
      process.kill(safePid, 'SIGKILL');
    }
    return true;
  } catch (_) {
    return false;
  }
}

function stopServer() {
  log.info('Checking for running ' + VAULT_MARKER + ' instances on port ' + PORT + '...');
  const allPids = Array.from(new Set([...getPidsListeningOnPort(PORT), ...getNodeServerPids()]));
  if (allPids.length === 0) {
    log.info('Port ' + PORT + ' is already free.');
    return;
  }
  let killed = 0;
  for (const pid of allPids) {
    if (killPid(pid)) {
      log.ok('Terminated PID ' + pid + ' on port ' + PORT + '.');
      killed++;
    }
  }
  log.info('Stopped ' + killed + '/' + allPids.length + ' process(es) on port ' + PORT + '.');
}

if (require.main === module) {
  stopServer();
}

module.exports = { stopServer, getPidsListeningOnPort, killPid };
