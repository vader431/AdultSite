/**
 * Terminate all processes running on studio vault ports (3000-3010)
 * Cross-platform: Windows (netstat/taskkill) and Linux/macOS (lsof/fuser + SIGTERM).
 */

const { execFileSync } = require('node:child_process');

const PORT_START = 3000;
const PORT_END = 3010;
const IS_WIN = process.platform === 'win32';

console.log('[Stop All] Inspecting studio ports ' + PORT_START + ' to ' + PORT_END + '...');
const killedPids = new Set();

function findPidsForPort(port) {
  const pids = [];
  if (IS_WIN) {
    const stdout = execFileSync('cmd.exe', ['/c', `netstat -ano | findstr :${port}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    for (const line of stdout.split(/\r?\n/)) {
      if (line.includes('LISTENING')) {
        const parts = line.trim().split(/\s+/);
        const pid = parts[parts.length - 1];
        if (pid && /^\d+$/.test(pid) && Number(pid) > 0) pids.push(pid);
      }
    }
  } else {
    try {
      const stdout = execFileSync('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore']
      });
      for (const line of stdout.split(/\r?\n/)) {
        const pid = line.trim();
        if (/^\d+$/.test(pid) && Number(pid) > 0) pids.push(pid);
      }
    } catch (_) {
      // Fallback to fuser if lsof is unavailable
      try {
        const out = execFileSync('fuser', [`${port}/tcp`], {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore']
        });
        for (const token of out.trim().split(/\s+/)) {
          if (/^\d+$/.test(token) && Number(token) > 0) pids.push(token);
        }
      } catch (__) {}
    }
  }
  return pids;
}

for (let port = PORT_START; port <= PORT_END; port++) {
  try {
    const pids = findPidsForPort(port);
    for (const pid of pids) {
      if (!killedPids.has(pid)) {
        try {
          if (IS_WIN) {
            execFileSync('taskkill', ['/F', '/PID', pid], { stdio: 'ignore' });
          } else {
            process.kill(Number(pid), 'SIGTERM');
          }
          killedPids.add(pid);
          console.log('  - Stopped process PID ' + pid + ' (Port ' + port + ')');
        } catch (_) {}
      }
    }
  } catch (_) {}
}

if (killedPids.size === 0) {
  console.log('[Stop All] All studio ports (3000-3010) are already clean.');
} else {
  console.log('[Stop All] Terminated ' + killedPids.size + ' active studio process(es).');
}
