/**
 * Stop TwistysArchive Server and Release Port 3003
 */
const { execSync } = require('node:child_process');
const PORT = parseInt(process.env.PORT || '3003', 10);

function getPidsListeningOnPort(port) {
  const pids = new Set();
  try {
    if (process.platform === 'win32') {
      const output = execSync('netstat -ano -p tcp', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      for (const line of output.split('\n')) {
        if (line.includes(`:${port}`) && line.includes('LISTENING')) {
          const parts = line.trim().split(/\s+/);
          const pid = parseInt(parts[parts.length - 1], 10);
          if (!isNaN(pid) && pid > 0 && pid !== process.pid) pids.add(pid);
        }
      }
    } else {
      const output = execSync(`lsof -ti tcp:${port}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      output.split('\n').forEach(line => {
        const pid = parseInt(line.trim(), 10);
        if (!isNaN(pid) && pid !== process.pid) pids.add(pid);
      });
    }
  } catch (err) {}
  return Array.from(pids);
}

function getNodeServerPids() {
  const pids = new Set();
  try {
    if (process.platform === 'win32') {
      const psCmd = 'powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\\"Name = \'node.exe\'\\\" | Where-Object { $_.CommandLine -like \'*TwistysArchive*server/app.js*\' -or $_.CommandLine -like \'*TwistysArchive*server\\\\app.js*\' } | Select-Object -ExpandProperty ProcessId"';
      const output = execSync(psCmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      output.split(/\r?\n/).forEach(line => {
        const pid = parseInt(line.trim(), 10);
        if (!isNaN(pid) && pid > 0 && pid !== process.pid) pids.add(pid);
      });
    }
  } catch (err) {}
  return Array.from(pids);
}

function terminatePid(pid) {
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
    } else {
      process.kill(pid, 'SIGKILL');
    }
    return true;
  } catch (err) {
    return false;
  }
}

function stopServer() {
  console.log(`[TwistysArchive] Checking for running instances on port ${PORT}...`);
  const portPids = getPidsListeningOnPort(PORT);
  const nodePids = getNodeServerPids();
  const allPids = Array.from(new Set([...portPids, ...nodePids]));

  if (allPids.length === 0) {
    console.log(`[TwistysArchive] Port ${PORT} is already free.`);
    return;
  }

  console.log(`[TwistysArchive] Terminating PID(s): ${allPids.join(', ')}...`);
  for (const pid of allPids) terminatePid(pid);
  console.log(`[TwistysArchive] Port ${PORT} released cleanly.`);
}

if (require.main === module) stopServer();
module.exports = { stopServer, getPidsListeningOnPort };
