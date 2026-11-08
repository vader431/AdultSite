/**
 * Check live health & catalog stats of all 9 studio portals
 */

const STUDIOS = [
  { id: 'itc', name: 'InTheCrack', folder: 'AdultSite', port: 3000 },
  { id: 'dd', name: 'DigitalDesire', folder: 'DigitalDesire', port: 3001 },
  { id: 'metart', name: 'MetArt & MetArtX', folder: 'MetArtArchive', port: 3002 },
  { id: 'twistys', name: 'TwistysArchive', folder: 'TwistysArchive', port: 3003 },
  { id: 'gmp', name: 'GiveMePink', folder: 'GiveMePink', port: 3004 },
  { id: 'gw', name: 'Girlsway Vault', folder: 'Girlsway', port: 3005 },
  { id: 'cv', name: 'CinemaVault', folder: 'CinemaVault', port: 3006 },
  { id: 'wlt', name: 'WeLiveTogether', folder: 'WeLiveTogether', port: 3007 },
  { id: 'penthouse', name: 'Penthouse Gold', folder: 'PenthouseArchive', port: 3010 }
];

(async () => {
  console.log('=== STUDIO SITES ECOSYSTEM STATUS ===\n');
  for (const s of STUDIOS) {
    try {
      const res = await fetch(`http://127.0.0.1:${s.port}/api/stats`, { signal: AbortSignal.timeout(1500) });
      if (res.ok) {
        const data = await res.json();
        const sets = data.setCount ?? data.totalSets ?? data.total_sets ?? data.sceneCount ?? data.movieCount ?? data.photosetCount ?? 0;
        const models = data.modelCount ?? data.totalModels ?? data.total_models ?? data.roommateCount ?? data.performerCount ?? data.petCount ?? 0;
        console.log(`  [ONLINE]  :${s.port}  ${s.name.padEnd(18)} (${s.folder}) — ${sets} releases, ${models} performers`);
      } else {
        console.log(`  [ERROR]   :${s.port}  ${s.name.padEnd(18)} (${s.folder}) — HTTP ${res.status}`);
      }
    } catch (_) {
      console.log(`  [OFFLINE] :${s.port}  ${s.name.padEnd(18)} (${s.folder})`);
    }
  }
})();

