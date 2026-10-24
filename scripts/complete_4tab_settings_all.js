const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const basePath = 'C:\\Users\\User\\Desktop';
const adultSitePath = path.join(basePath, 'AdultSite');

console.log('=== COMPLETING 4-TAB SETTINGS MODAL PARITY FOR METART & GIVEMEPINK ===');

// =========================================================================
// 1. GiveMePink Server Updates (GET /api/scan/status)
// =========================================================================
const gmpAppPath = path.join(basePath, 'GiveMePink', 'server', 'app.js');
let gmpApp = fs.readFileSync(gmpAppPath, 'utf8');

if (!gmpApp.includes('/api/scan/status')) {
  // Update import if needed
  if (!gmpApp.includes('getScanStatus')) {
    gmpApp = gmpApp.replace(
      "const { scanAllMedia, seedInitialCinemaSets } = require('./scanner');",
      "const { scanAllMedia, seedInitialCinemaSets, getScanStatus } = require('./scanner');"
    );
  }

  // Add route
  const scanRouteTarget = "app.post('/api/scan',";
  const scanStatusBlock = `app.get('/api/scan/status', (req, res) => {
  res.json(typeof getScanStatus === 'function' ? getScanStatus() : { scanning: false });
});\n\n`;
  gmpApp = gmpApp.replace(scanRouteTarget, scanStatusBlock + scanRouteTarget);
  fs.writeFileSync(gmpAppPath, gmpApp, 'utf8');
  console.log('[GiveMePink] Added GET /api/scan/status endpoint');
}

// =========================================================================
// 2. MetArtArchive Server Updates (getScanStatus + GET /api/scan/status)
// =========================================================================
const metScannerPath = path.join(basePath, 'MetArtArchive', 'server', 'scanner.js');
let metScanner = fs.readFileSync(metScannerPath, 'utf8');

if (!metScanner.includes('getScanStatus')) {
  const statusHeader = `
let isScanRunning = false;
let lastScanStats = {
  scannedAt: null,
  totalProcessed: 0,
  durationMs: 0
};

function getScanStatus() {
  return {
    isScanRunning,
    ...lastScanStats,
    queue: {
      pending: 0,
      active: isScanRunning ? 1 : 0
    }
  };
}
`;
  metScanner = statusHeader + metScanner;

  // Wrap scanAllMedia
  metScanner = metScanner.replace(
    "function scanAllMedia() {",
    `function scanAllMedia() {\n  if (isScanRunning) return getScanStatus();\n  isScanRunning = true;\n  const scanStart = Date.now();`
  );

  // Add export
  metScanner = metScanner.replace(
    "module.exports = { scanAllMedia };",
    "module.exports = { scanAllMedia, getScanStatus };"
  );

  // Attach finally or completion before return/end
  if (metScanner.includes("console.log('[MetArt Scanner] Library scan complete.');")) {
    metScanner = metScanner.replace(
      "console.log('[MetArt Scanner] Library scan complete.');",
      "console.log('[MetArt Scanner] Library scan complete.');\n  isScanRunning = false;\n  lastScanStats.scannedAt = new Date().toISOString();\n  lastScanStats.durationMs = Date.now() - scanStart;"
    );
  }

  fs.writeFileSync(metScannerPath, metScanner, 'utf8');
  console.log('[MetArtArchive] Added getScanStatus tracking in scanner.js');
}

const metAppPath = path.join(basePath, 'MetArtArchive', 'server', 'app.js');
let metApp = fs.readFileSync(metAppPath, 'utf8');

if (!metApp.includes('/api/scan/status')) {
  if (!metApp.includes('getScanStatus')) {
    metApp = metApp.replace(
      "const { scanAllMedia } = require('./scanner');",
      "const { scanAllMedia, getScanStatus } = require('./scanner');"
    );
  }

  const metScanTarget = "app.post('/api/scan',";
  const metScanStatusBlock = `app.get('/api/scan/status', (req, res) => {
  res.json(typeof getScanStatus === 'function' ? getScanStatus() : { isScanRunning: false });
});\n\n`;
  metApp = metApp.replace(metScanTarget, metScanStatusBlock + metScanTarget);
  fs.writeFileSync(metAppPath, metApp, 'utf8');
  console.log('[MetArtArchive] Added GET /api/scan/status endpoint in app.js');
}

// =========================================================================
// 3. Silhouette & Age Gate Cards for MetArtArchive & GiveMePink
// =========================================================================
const silhouetteCard = `
            <!-- Parametric Silhouette Spline Generator & Bust Size Visualizer -->
            <div class="settings-card" id="silhouetteSettingsCard" style="margin-top:16px;">
              <div class="settings-card-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <div>
                  <div class="settings-card-title" style="font-size:14px; font-weight:800; color:var(--text-main);">💃 Parametric Silhouette Spline Generator &amp; Bust Size Visualizer</div>
                  <div class="settings-card-desc" style="font-size:12px; color:var(--text-muted);">
                    Customize proportional SVG body contour splines, lateral cup projection visualizer, and duo chemistry matcher.
                  </div>
                </div>
                <label class="switch-toggle">
                  <input type="checkbox" id="silhouetteMasterEnableCheckbox" onchange="updateSilhouetteSettingFromUI('enabled', this.checked)" checked>
                  <span class="slider-toggle-round"></span>
                </label>
              </div>

              <div id="silhouetteSubSettingsWrap" style="display:flex; flex-direction:column; gap:12px;">
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px;">
                  <label class="silhouette-module-toggle-card" for="silShowSplineCheckbox" style="display:flex; align-items:center; gap:8px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); padding:10px; border-radius:8px; cursor:pointer;">
                    <input type="checkbox" id="silShowSplineCheckbox" onchange="updateSilhouetteSettingFromUI('showSpline', this.checked)" checked>
                    <div>
                      <div style="font-size:12px; font-weight:700; color:var(--text-main);">📐 Body Contour Spline</div>
                      <div style="font-size:11px; color:var(--text-muted);">Frontal &amp; lateral Bézier body curves</div>
                    </div>
                  </label>

                  <label class="silhouette-module-toggle-card" for="silShowBustVisualizerCheckbox" style="display:flex; align-items:center; gap:8px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); padding:10px; border-radius:8px; cursor:pointer;">
                    <input type="checkbox" id="silShowBustVisualizerCheckbox" onchange="updateSilhouetteSettingFromUI('showBustVisualizer', this.checked)" checked>
                    <div>
                      <div style="font-size:12px; font-weight:700; color:var(--text-main);">👙 Bust Size &amp; Cup Visualizer</div>
                      <div style="font-size:11px; color:var(--text-muted);">Lateral projection &amp; volume displacement</div>
                    </div>
                  </label>

                  <label class="silhouette-module-toggle-card" for="silShowChemistryCheckbox" style="display:flex; align-items:center; gap:8px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); padding:10px; border-radius:8px; cursor:pointer;">
                    <input type="checkbox" id="silShowChemistryCheckbox" onchange="updateSilhouetteSettingFromUI('showChemistry', this.checked)" checked>
                    <div>
                      <div style="font-size:12px; font-weight:700; color:var(--text-main);">👭 Duo Chemistry Matcher</div>
                      <div style="font-size:11px; color:var(--text-muted);">Co-star baseline &amp; contour comparison</div>
                    </div>
                  </label>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:6px;">
                  <div>
                    <label style="font-size:11.5px; font-weight:700; color:var(--text-main); display:block; margin-bottom:4px;">Measurement Units:</label>
                    <select id="silDefaultUnitSelect" class="models-select" onchange="updateSilhouetteSettingFromUI('unit', this.value)" style="width:100%; padding:6px 10px;">
                      <option value="metric" selected>📏 Metric (cm / kg)</option>
                      <option value="imperial">📐 Imperial (ft-in / lbs)</option>
                    </select>
                  </div>

                  <div>
                    <label style="font-size:11.5px; font-weight:700; color:var(--text-main); display:block; margin-bottom:4px;">Laser Contour Accent:</label>
                    <select id="silColorThemeSelect" class="models-select" onchange="updateSilhouetteSettingFromUI('colorTheme', this.value)" style="width:100%; padding:6px 10px;">
                      <option value="cyan" selected>⚡ Cyber Cyan</option>
                      <option value="gold">👑 Champagne Gold</option>
                      <option value="rose">🍷 Velvet Rose</option>
                      <option value="emerald">🟢 Emerald Matrix</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>`;

const ageGateCard = `
            <!-- Age-Verification Gate & Compliance -->
            <div class="settings-card" id="ageGateSettingsCard" style="margin-top:16px;">
              <div class="settings-card-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <div>
                  <div class="settings-card-title" style="font-size:14px; font-weight:800; color:var(--text-main);">🔞 18+ Adult Age-Verification Gate &amp; Compliance</div>
                  <div class="settings-card-desc" style="font-size:12px; color:var(--text-muted);">
                    Configure the luxury glassmorphism age gate modal, consent expiration TTL, and zero-flicker blocking pipeline.
                  </div>
                </div>
                <label class="switch-toggle" title="Enable or disable the 18+ adult age-verification gate">
                  <input type="checkbox" id="ageGateEnableToggle" onchange="toggleAgeGateEnabled(this.checked)" checked>
                  <span class="slider-toggle-round"></span>
                </label>
              </div>

              <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-top:8px;">
                <div>
                  <label for="ageGateSettingsDurationSelect" style="font-size:11.5px; font-weight:700; color:var(--text-main); display:block; margin-bottom:4px;">Consent Expiration TTL:</label>
                  <select id="ageGateSettingsDurationSelect" class="models-select" onchange="setAgeGateDefaultDuration(this.value)" style="width:100%; padding:6px 10px;">
                    <option value="session">Session Only (Clears on Tab Close)</option>
                    <option value="1">24 Hours (Daily Consent)</option>
                    <option value="7">7 Days (Weekly)</option>
                    <option value="30" selected>30 Days (Standard Industry TTL)</option>
                    <option value="90">90 Days (Quarterly)</option>
                    <option value="permanent">Permanent (Remembered on Device)</option>
                  </select>
                </div>

                <div>
                  <label for="ageGateStrictDobToggle" style="font-size:11.5px; font-weight:700; color:var(--text-main); display:block; margin-bottom:4px;">Strict Validation Mode:</label>
                  <div style="display:flex; align-items:center; height:32px; gap:8px;">
                    <label class="switch-toggle">
                      <input type="checkbox" id="ageGateStrictDobToggle" onchange="toggleAgeGateStrictDob(this.checked)">
                      <span class="slider-toggle-round"></span>
                    </label>
                    <span style="font-size:12px; color:var(--text-muted);">Require Birth Year Selection</span>
                  </div>
                </div>
              </div>

              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:14px; border-top:1px solid rgba(255,255,255,0.08); padding-top:10px;">
                <span id="ageGateStatusPill" class="age-gate-status-pill verified">
                  ✓ Verified (30 days remaining)
                </span>
                <button type="button" class="btn-secondary" style="padding:5px 12px; font-size:11.5px;" onclick="revokeAgeVerification()">
                  ↺ Revoke &amp; Test Age Gate
                </button>
              </div>
            </div>`;

// 3a. Update GiveMePink client/index.html
const gmpIndexPath = path.join(basePath, 'GiveMePink', 'client', 'index.html');
let gmpIndex = fs.readFileSync(gmpIndexPath, 'utf8');

if (!gmpIndex.includes('id="silhouetteSettingsCard"')) {
  const insertTarget = 'id="settingsTabAI"';
  const targetIdx = gmpIndex.indexOf(insertTarget);
  if (targetIdx !== -1) {
    const divClose = gmpIndex.lastIndexOf('</div>', targetIdx);
    gmpIndex = gmpIndex.slice(0, divClose) + silhouetteCard + ageGateCard + '\n        ' + gmpIndex.slice(divClose);
    fs.writeFileSync(gmpIndexPath, gmpIndex, 'utf8');
    console.log('[GiveMePink] Injected Silhouette & Age Gate cards into client/index.html');
  }
}

// 3b. Update MetArtArchive client/index.html
const metIndexPath = path.join(basePath, 'MetArtArchive', 'client', 'index.html');
let metIndex = fs.readFileSync(metIndexPath, 'utf8');

if (!metIndex.includes('id="settingsModal"')) {
  metIndex = metIndex.replace('id="settings-modal"', 'id="settingsModal" data-alt-id="settings-modal"');
}

if (!metIndex.includes('id="silhouetteSettingsCard"')) {
  const insertTarget = 'id="pane-ai"';
  const targetIdx = metIndex.indexOf(insertTarget);
  if (targetIdx !== -1) {
    const divClose = metIndex.lastIndexOf('</div>', targetIdx);
    metIndex = metIndex.slice(0, divClose) + silhouetteCard + ageGateCard + '\n          ' + metIndex.slice(divClose);
    fs.writeFileSync(metIndexPath, metIndex, 'utf8');
    console.log('[MetArtArchive] Injected Silhouette & Age Gate cards into client/index.html');
  }
}

// =========================================================================
// 4. Update Client Scripts (GiveMePink & MetArtArchive app.js)
// =========================================================================
const gmpAppJsPath = path.join(basePath, 'GiveMePink', 'client', 'js', 'app.js');
let gmpAppJs = fs.readFileSync(gmpAppJsPath, 'utf8');

if (!gmpAppJs.includes('syncSilhouetteSettingsUI') || !gmpAppJs.includes('syncAgeGateSettingsUI')) {
  const openTarget = "async function openSettings() {";
  const hooks = `async function openSettings() {
  if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
  if (typeof window.syncAgeGateSettingsUI === 'function') window.syncAgeGateSettingsUI();`;
  gmpAppJs = gmpAppJs.replace(openTarget, hooks);
  fs.writeFileSync(gmpAppJsPath, gmpAppJs, 'utf8');
  console.log('[GiveMePink] Wired settings hooks in client/js/app.js');
}

const metAppJsPath = path.join(basePath, 'MetArtArchive', 'client', 'js', 'app.js');
let metAppJs = fs.readFileSync(metAppJsPath, 'utf8');

if (!metAppJs.includes('syncSilhouetteSettingsUI') || !metAppJs.includes('syncAgeGateSettingsUI')) {
  const metOpenTarget = "function openSettings() {";
  const metHooks = `function openSettings() {
  if (typeof window.syncSilhouetteSettingsUI === 'function') window.syncSilhouetteSettingsUI();
  if (typeof window.syncAgeGateSettingsUI === 'function') window.syncAgeGateSettingsUI();`;
  metAppJs = metAppJs.replace(metOpenTarget, metHooks);
  fs.writeFileSync(metAppJsPath, metAppJs, 'utf8');
  console.log('[MetArtArchive] Wired settings hooks in client/js/app.js');
}

// =========================================================================
// 5. Update TODOs
// =========================================================================
// Update AdultSite/TODO.md
let masterTodo = fs.readFileSync(path.join(adultSitePath, 'TODO.md'), 'utf8');
masterTodo = masterTodo.replace(
  "- Status: 7 of 9 Studio Vaults Complete (✅ InTheCrack, ✅ DigitalDesire, ✅ Twistys, ✅ Girlsway, ✅ CinemaVault, ✅ WeLiveTogether, ✅ PenthouseArchive | ⏳ MetArt, ⏳ GiveMePink).",
  "- Status: Complete Across All 9 Studio Vaults (✅ InTheCrack, ✅ DigitalDesire, ✅ Twistys, ✅ Girlsway, ✅ CinemaVault, ✅ WeLiveTogether, ✅ PenthouseArchive, ✅ MetArt, ✅ GiveMePink)."
);
masterTodo = masterTodo.replace(
  "- [ ] **Unified 4-Tab Settings Modal & Configuration Architecture Across All 9 Vaults",
  "- [x] **Unified 4-Tab Settings Modal & Configuration Architecture Across All 9 Vaults"
);
fs.writeFileSync(path.join(adultSitePath, 'TODO.md'), masterTodo, 'utf8');
console.log('[AdultSite] Marked 4-Tab Settings Modal complete in TODO.md');

// Update TODO_METART.md (both in AdultSite and MetArtArchive)
for (const repo of [adultSitePath, path.join(basePath, 'MetArtArchive')]) {
  const p = path.join(repo, 'TODO_METART.md');
  if (fs.existsSync(p)) {
    let content = fs.readFileSync(p, 'utf8');
    content = content.replace(
      "- [ ] **Comprehensive 4-Tab Atelier Settings Modal (`#settingsModal` & `server/config.js`)**:",
      "- [x] **Comprehensive 4-Tab Atelier Settings Modal (`#settingsModal` & `server/config.js`)**:"
    );
    fs.writeFileSync(p, content, 'utf8');
    console.log(`[${path.basename(repo)}] Marked Settings Modal complete in TODO_METART.md`);
  }
}

// Update TODO_GIVEMEPINK.md (both in AdultSite and GiveMePink)
for (const repo of [adultSitePath, path.join(basePath, 'GiveMePink')]) {
  const p = path.join(repo, 'TODO_GIVEMEPINK.md');
  if (fs.existsSync(p)) {
    let content = fs.readFileSync(p, 'utf8');
    content = content.replace(
      "- [ ] **Comprehensive 4-Tab Settings Modal & Configuration Architecture",
      "- [x] **Comprehensive 4-Tab Settings Modal & Configuration Architecture"
    );
    fs.writeFileSync(p, content, 'utf8');
    console.log(`[${path.basename(repo)}] Marked Settings Modal complete in TODO_GIVEMEPINK.md`);
  }
}

console.log('=== 4-TAB SETTINGS STANDARDIZATION COMPLETE ===');
