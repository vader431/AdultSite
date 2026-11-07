/**
 * Terminate all processes running on studio vault ports (3000-3010)
 */

const { execSync } = require('node:child_process');

const PORT_START = 3000;
const PORT_END = 3010;

console.log('[Stop All] Inspecting studio ports ' + PORT_START + ' to ' + PORT_END + '...');
const killedPids = new Set();

for (let port = PORT_START; port <= PORT_END; port++) {
  try {
    const stdout = execSync('netstat -ano | findstr :' + port, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
    const lines = stdout.split('\n').filter(Boolean);
    for (const line of lines) {
      if (line.includes('LISTENING')) {
        const parts = line.trim().split(/\s+/);
        const pid = parts[parts.length - 1];
        if (pid && !killedPids.has(pid) && parseInt(pid, 10) > 0) {
          try {
            execSync('taskkill /F /PID ' + pid, { stdio: 'ignore' });
            killedPids.add(pid);
            console.log('  - Killed process PID ' + pid + ' (Port ' + port + ')');
          } catch (e) {}
        }
      }
    }
  } catch (e) {}
}

if (killedPids.size === 0) {
  console.log('[Stop All] All studio ports (3000-3010) are already clean.');
} else {
  console.log('[Stop All] Terminated ' + killedPids.size + ' active studio process(es).');
}

