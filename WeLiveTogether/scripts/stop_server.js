/**
 * Stop WeLiveTogether Server and Release Port 3007
 */
const { execSync } = require('node:child_process');
const PORT = parseInt(process.env.PORT || '3000', 10);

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

function stopServer() {
  console.log(`[WeLiveTogether] Checking for running instances on port ${PORT}...`);
  const portPids = getPidsListeningOnPort(PORT);
  if (portPids.length === 0) {
    console.log(`[WeLiveTogether] Port ${PORT} is already free.`);
    return;
  }

  for (const pid of portPids) {
    try {
      if (process.platform === 'win32') {
        execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
      } else {
        process.kill(pid, 'SIGKILL');
      }
      console.log(`[WeLiveTogether] Terminated process ${pid} on port ${PORT}`);
    } catch (e) {}
  }
}

if (require.main === module) stopServer();
module.exports = { stopServer, getPidsListeningOnPort };
