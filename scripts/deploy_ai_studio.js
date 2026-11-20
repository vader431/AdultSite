/**
 * Automated AI Vision Studio Deployment Script across all Studio Vaults
 */

const fs = require('fs');
const path = require('path');

const studios = [
  'DigitalDesire',
  'MetArtArchive',
  'TwistysArchive',
  'GiveMePink',
  'Girlsway',
  'CinemaVault',
  'WeLiveTogether',
  'PenthouseArchive'
];

const root = path.resolve(__dirname, '..');
const adultSite = path.join(root, 'AdultSite');

// 1. Read master admin_ai_studio.js from AdultSite
const masterAiStudioJs = fs.readFileSync(path.join(adultSite, 'client', 'js', 'admin_ai_studio.js'), 'utf8');

const upgradedPanelAiHtml = `        <!-- 6. AI VISION & RECOGNITION PANEL -->
        <section id="panelAi" class="admin-panel">
          <div class="admin-page-header">
            <div>
              <h1 class="admin-page-title">AI Vision Studio &amp; Editorial Assistant</h1>
              <p class="admin-page-desc">Interactive local LLM vision inference, multimodal keyframe inspection, aesthetic scoring, and studio persona synopsis generator.</p>
            </div>
            <button class="admin-btn-action admin-btn-accent" onclick="window.saveAiStudioConfig()">💾 Save AI Settings</button>
          </div>

          <div id="aiStudioContainer"></div>
        </section>`;

console.log('============================================================================');
console.log('          DEPLOYING AI VISION STUDIO ACROSS ALL 9 VAULTS                     ');
console.log('============================================================================');

for (const studio of studios) {
  const studioDir = path.join(root, studio);
  if (!fs.existsSync(studioDir)) continue;
  console.log(`\n📦 Processing [${studio}]...`);

  // A. Write client/js/admin_ai_studio.js
  const clientJsDir = path.join(studioDir, 'client', 'js');
  if (!fs.existsSync(clientJsDir)) fs.mkdirSync(clientJsDir, { recursive: true });
  fs.writeFileSync(path.join(clientJsDir, 'admin_ai_studio.js'), masterAiStudioJs, 'utf8');
  console.log(`  ✓ Written client/js/admin_ai_studio.js`);

  // B. Update client/admin.html
  const adminHtmlPath = path.join(studioDir, 'client', 'admin.html');
  if (fs.existsSync(adminHtmlPath)) {
    let adminHtml = fs.readFileSync(adminHtmlPath, 'utf8');

    // Replace #panelAi
    if (adminHtml.includes('<section id="panelAi"')) {
      adminHtml = adminHtml.replace(
        /<section id="panelAi" class="admin-panel">[\s\S]*?<\/section>/,
        upgradedPanelAiHtml
      );
      console.log(`  ✓ Upgraded #panelAi markup in admin.html`);
    }

    // Include script tag
    if (!adminHtml.includes('admin_ai_studio.js')) {
      adminHtml = adminHtml.replace(
        /<script src="\/js\/admin\.js"><\/script>/,
        '<script src="/js/admin_ai_studio.js"></script>\n  <script src="/js/admin.js"></script>'
      );
      console.log(`  ✓ Injected <script src="/js/admin_ai_studio.js"></script>`);
    }

    fs.writeFileSync(adminHtmlPath, adminHtml, 'utf8');
  }

  // C. Update client/js/admin.js
  const adminJsPath = path.join(studioDir, 'client', 'js', 'admin.js');
  if (fs.existsSync(adminJsPath)) {
    let adminJs = fs.readFileSync(adminJsPath, 'utf8');
    if (!adminJs.includes("safeTab === 'ai'")) {
      adminJs = adminJs.replace(
        /else if \(safeTab === 'api'/,
        "else if (safeTab === 'ai' && typeof window.loadAiStudio === 'function') window.loadAiStudio();\n  else if (safeTab === 'api'"
      );
      fs.writeFileSync(adminJsPath, adminJs, 'utf8');
      console.log(`  ✓ Injected switchAdminTab('ai') hook into client/js/admin.js`);
    }
  }
}

console.log('\n============================================================================');
console.log('DEPLOYMENT COMPLETE: AI Vision Studio active across all 9 portals!');
console.log('============================================================================');
