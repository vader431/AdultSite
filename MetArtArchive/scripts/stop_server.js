const { execSync } = require('node:child_process');
const PORT = parseInt(process.env.PORT || '3002', 10);

function stopServer() {
  console.log(`[MetArtArchive] Checking port ${PORT}...`);
  try {
    if (process.platform === 'win32') {
      const output = execSync('netstat -ano -p tcp', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      for (const line of output.split('\n')) {
        if (line.includes(`:${PORT}`) && line.includes('LISTENING')) {
          const pid = parseInt(line.trim().split(/\s+/).pop(), 10);
          if (pid && pid !== process.pid) execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
        }
      }
    }
  } catch (e) {}
  console.log(`[MetArtArchive] Port ${PORT} is clean.`);
}

if (require.main === module) stopServer();
module.exports = { stopServer };
