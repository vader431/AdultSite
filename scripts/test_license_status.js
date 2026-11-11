const ports = [3000, 3001, 3002, 3003, 3004, 3005, 3006, 3007, 3010];

(async () => {
  console.log('Testing /api/license/status across all 9 studio servers:');
  for (const port of ports) {
    try {
      const res = await fetch('http://localhost:' + port + '/api/license/status');
      const data = await res.json();
      console.log('Port ' + port + ' [' + res.status + ']: activated=' + data.activated + ', vault=' + data.vaultCode + ', tier=' + data.tier + ', studio=' + data.studioName);
    } catch (e) {
      console.error('Port ' + port + ': FAILED -> ' + e.message);
    }
  }
})();

