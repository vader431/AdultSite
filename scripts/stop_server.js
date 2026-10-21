/**
 * Stop Studio Archive Server and Release Port 3000
 * Safely terminates any existing process on port 3000 or node server/app.js instances
 */

const { execSync } = require('node:child_process');

const PORT = parseInt(process.env.PORT || '3000', 10);

function getPidsListeningOnPort(port) {
  const pids = new Set();
  try {
    if (process.platform === 'win32') {
      const output = execSync(`netstat -ano -p tcp`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const lines = output.split('\n');
      for (const line of lines) {
        if (line.includes(`:${port}`) && line.includes('LISTENING')) {
          const parts = line.trim().split(/\s+/);
          const pid = parseInt(parts[parts.length - 1], 10);
          if (!isNaN(pid) && pid > 0 && pid !== process.pid) {
            pids.add(pid);
          }
        }
      }
    } else {
      const output = execSync(`lsof -ti tcp:${port}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      output.split('\n').forEach(line => {
        const pid = parseInt(line.trim(), 10);
        if (!isNaN(pid) && pid !== process.pid) pids.add(pid);
      });
    }
  } catch (err) {
    // Port might not be in use
  }
  return Array.from(pids);
}

function getNodeServerPids() {
  const pids = new Set();
  try {
    if (process.platform === 'win32') {
      // Find node processes running server/app.js or server\app.js
      const psCmd = `powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"Name = 'node.exe'\\" | Where-Object { $_.CommandLine -like '*server/app.js*' -or $_.CommandLine -like '*server\\\\app.js*' } | Select-Object -ExpandProperty ProcessId"`;
      const output = execSync(psCmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      output.split(/\r?\n/).forEach(line => {
        const pid = parseInt(line.trim(), 10);
        if (!isNaN(pid) && pid > 0 && pid !== process.pid) {
          pids.add(pid);
        }
      });
    }
  } catch (err) {
    // Ignore
  }
  return Array.from(pids);
}

function killPid(pid) {
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /F /T /PID ${pid}`, { stdio: 'ignore' });
    } else {
      process.kill(pid, 'SIGKILL');
    }
    return true;
  } catch (err) {
    return false;
  }
}

function stopServer() {
  console.log(`[Studio Archive] Checking for running instances on port ${PORT}...`);

  const portPids = getPidsListeningOnPort(PORT);
  const serverPids = getNodeServerPids();
  const allPids = Array.from(new Set([...portPids, ...serverPids]));

  if (allPids.length === 0) {
    console.log(`[Studio Archive] No existing website process found on port ${PORT}. Port is already free.`);
    return;
  }

  console.log(`[Studio Archive] Found running instance(s) with PID(s): ${allPids.join(', ')}.`);
  let killedCount = 0;
  for (const pid of allPids) {
    if (killPid(pid)) {
      console.log(`[Studio Archive] Successfully terminated process (PID: ${pid}).`);
      killedCount++;
    }
  }

  // Brief pause to verify port released
  let remaining = getPidsListeningOnPort(PORT);
  let attempts = 0;
  while (remaining.length > 0 && attempts < 5) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
    remaining = getPidsListeningOnPort(PORT);
    attempts++;
  }

  if (remaining.length === 0) {
    console.log(`[Studio Archive] Port ${PORT} is completely free and ready.`);
  } else {
    console.warn(`[Studio Archive] Warning: Port ${PORT} still has active listener(s): ${remaining.join(', ')}.`);
  }
}

if (require.main === module) {
  stopServer();
}

module.exports = { stopServer, getPidsListeningOnPort };
