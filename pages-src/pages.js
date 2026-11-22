(function () {
  'use strict';

  const GITLAB_RELEASES_API = 'https://gitlab.com/api/v4/projects/88191320/releases';
  const PACKAGE_BASE_FALLBACK = 'https://gitlab.com/api/v4/projects/88191320/packages/generic/studiosites';

  window.copyText = function (elId, btn) {
    const el = document.getElementById(elId);
    if (!el || !navigator.clipboard) return;
    navigator.clipboard.writeText(el.textContent.trim()).then(() => {
      const orig = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = orig; }, 1500);
    });
  };

  async function loadDownloads() {
    const grid = document.getElementById('downloadsGrid');
    const statusLine = document.getElementById('releaseStatusLine');
    const tagBadge = document.getElementById('activeReleaseTag');
    if (!grid) return;

    let manifests = {};
    try {
      manifests = await fetch('data/manifests.json').then(r => r.json());
    } catch (err) {
      grid.innerHTML = '<div class="card">Failed to load studio manifests.</div>';
      return;
    }

    let latestRelease = null;
    try {
      const releases = await fetch(GITLAB_RELEASES_API).then(r => r.ok ? r.json() : []);
      if (Array.isArray(releases) && releases.length > 0) {
        latestRelease = releases[0];
      }
    } catch (_) {}

    const releaseTag = latestRelease?.tag_name || (tagBadge ? tagBadge.textContent.trim() : 'v1.1.0');
    if (tagBadge) tagBadge.textContent = releaseTag;

    const links = latestRelease?.assets?.links || [];
    if (statusLine) {
      statusLine.textContent = links.length > 0
        ? `Showing ${links.length} verified installers from GitLab Release ${releaseTag}.`
        : `Direct package links for release ${releaseTag} (push a v* tag to publish installers).`;
    }

    const items = Object.values(manifests);
    grid.innerHTML = items.map(m => {
      const safeName = m.productName.replace(/ /g, '_');
      const debLink = links.find(l => l.name.includes(safeName) && l.name.endsWith('.deb'))?.url
        || `${PACKAGE_BASE_FALLBACK}/${releaseTag}/${encodeURIComponent(safeName)}_1.1.0_amd64.deb`;
      const exeLink = links.find(l => l.name.includes(safeName) && l.name.endsWith('.exe'))?.url
        || `${PACKAGE_BASE_FALLBACK}/${releaseTag}/${encodeURIComponent(safeName)}_1.1.0_x64-setup.exe`;

      return `
        <div class="card">
          <div class="card-top">
            <h3 class="card-title">${m.name}</h3>
            <span class="badge">${m.vaultCode} • :${m.port}</span>
          </div>
          <div style="font-size:12.5px; color:var(--text-muted);">
            ${m.isHub ? 'All 9 Studio Vaults unified in one desktop application.' : `Standalone desktop cinema vault for ${m.name}.`}
          </div>
          <div class="dl-actions">
            <a class="dl-btn" href="${exeLink}" target="_blank" rel="noopener">🪟 Windows (.exe)</a>
            <a class="dl-btn" href="${debLink}" target="_blank" rel="noopener">🐧 Linux (.deb)</a>
          </div>
        </div>
      `;
    }).join('');
  }

  function initSilhouetteSandbox() {
    const mount = document.getElementById('silhouetteSandboxMount');
    if (!mount || !window.SilhouetteEngine) return;

    const sampleModelA = {
      id: 1,
      name: 'Elena Vance (Sample)',
      slug: 'elena-vance-demo',
      height: '170 cm',
      weight: '55 kg',
      measurements: '34C-24-36',
      tattoos: 'Lower back script, Left ribcage floral, Ankle star',
      piercings: 'Navel ring',
      tags: ['athletic', 'slim', 'navel piercing', 'smooth'],
      set_count: 14
    };

    const sampleModelB = {
      id: 2,
      name: 'Aria Moreau (Sample)',
      slug: 'aria-moreau-demo',
      height: '163 cm',
      weight: '51 kg',
      measurements: '32DD-23-35',
      tattoos: 'Collarbone vine',
      piercings: 'Nipple piercings',
      tags: ['petite', 'landing strip'],
      set_count: 9
    };

    mount.innerHTML = window.SilhouetteEngine.renderModelSilhouetteStudioHtml(
      sampleModelA,
      [sampleModelA, sampleModelB],
      [{ id: 2, count: 3 }]
    );
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadDownloads();
    initSilhouetteSandbox();
  });
})();
