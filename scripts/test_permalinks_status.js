const ports = [3000, 3001, 3002, 3003, 3004, 3005, 3006, 3007, 3010];

(async () => {
  console.log('Testing /api/config/permalinks across all 9 studio servers:');
  for (const port of ports) {
    try {
      const res = await fetch('http://localhost:' + port + '/api/config/permalinks');
      const data = await res.json();
      console.log('Port ' + port + ' [' + res.status + ']: preset=' + data.config?.preset + ', mode=' + data.config?.mode + ', scenePreview=' + data.preview?.sampleVideoUrl + ', perfPreview=' + data.preview?.samplePerformerUrl);
    } catch (e) {
      console.error('Port ' + port + ': FAILED -> ' + e.message);
    }
  }
})();

