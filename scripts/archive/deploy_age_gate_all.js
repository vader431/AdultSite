const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const basePath = 'C:\\Users\\User\\Desktop';
const adultSitePath = path.join(basePath, 'AdultSite');

const cssSource = fs.readFileSync(path.join(adultSitePath, 'client', 'css', 'age_gate.css'), 'utf8');
const jsSource = fs.readFileSync(path.join(adultSitePath, 'client', 'js', 'age_gate.js'), 'utf8');

const studios = [
  { name: 'CinemaVault', htmlDir: 'client', studioName: 'CinemaVault' },
  { name: 'DigitalDesire', htmlDir: 'client', studioName: 'DigitalDesire' },
  { name: 'Girlsway', htmlDir: 'client', studioName: 'Girlsway' },
  { name: 'GiveMePink', htmlDir: 'client', studioName: 'GiveMePink' },
  { name: 'MetArtArchive', htmlDir: 'client', studioName: 'MetArt' },
  { name: 'PenthouseArchive', htmlDir: 'client', studioName: 'Penthouse' },
  { name: 'TwistysArchive', htmlDir: 'client', studioName: 'Twistys' },
  { name: 'WeLiveTogether', htmlDir: 'client', studioName: 'WeLiveTogether' },
  { name: 'StudioGateway', htmlDir: 'html', studioName: 'StudioGateway', isGateway: true }
];

const headBlock = `  <link rel="stylesheet" href="/css/age_gate.css?v=3.4">
  <script>
    (function() {
      try {
        var gateEnabled = localStorage.getItem("vault_age_gate_enabled");
        if (gateEnabled !== "false") {
          var verified = false;
          // 1. Check URL query override (?gate=1, ?agegate, or #agegate)
          if (location.search.indexOf("gate") !== -1 || location.search.indexOf("agegate") !== -1 || location.hash === "#agegate") {
            try {
              localStorage.removeItem("studio_age_verified");
              sessionStorage.removeItem("studio_age_verified");
              document.cookie = "studio_age_verified=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
            } catch (_) {}
            document.documentElement.classList.add("age-gate-locked");
            return;
          }
          // 2. Check session storage for current session
          var sessRaw = sessionStorage.getItem("studio_age_verified");
          if (sessRaw) {
            try {
              var sData = JSON.parse(sessRaw);
              if (sData && sData.verified === true) verified = true;
            } catch (e) {}
          }
          // 3. Check persistent localStorage with valid future expiration
          if (!verified) {
            var raw = localStorage.getItem("studio_age_verified");
            if (raw) {
              try {
                var data = JSON.parse(raw);
                if (data && data.verified === true && data.expiresAt && Number(data.expiresAt) > Date.now()) {
                  verified = true;
                }
              } catch (e) {}
            }
          }
          if (!verified) {
            document.documentElement.classList.add("age-gate-locked");
          }
        }
      } catch (e) {}
    })();
  </script>`;

const settingsCard = `
            <!-- Age-Verification Gate & Compliance -->
            <div class="settings-card" id="ageGateSettingsCard" data-settings-keywords="age gate verification adult 18+ compliance legal expiration ttl reset test">
              <div class="settings-card-header">
                <div>
                  <div class="settings-card-title">🔞 18+ Adult Age-Verification Gate &amp; Compliance</div>
                  <div class="settings-card-desc">
                    Configure the luxury glassmorphism age gate modal, consent expiration TTL, and zero-flicker blocking pipeline.
                  </div>
                </div>
                <label class="switch-toggle" title="Enable or disable the 18+ adult age-verification gate">
                  <input type="checkbox" id="ageGateEnableToggle" onchange="toggleAgeGateEnabled(this.checked)" checked>
                  <span class="slider-toggle-round"></span>
                </label>
              </div>

              <div class="form-row" style="gap:16px; flex-wrap:wrap; margin-top:4px;">
                <div class="form-group" style="flex:1; min-width:180px;">
                  <label for="ageGateSettingsDurationSelect">Consent Expiration TTL</label>
                  <select id="ageGateSettingsDurationSelect" class="models-sort-select settings-select" onchange="setAgeGateDefaultDuration(this.value)">
                    <option value="session">Session Only (Clears on Tab Close)</option>
                    <option value="1">24 Hours (Daily Consent)</option>
                    <option value="7">7 Days (Weekly)</option>
                    <option value="30" selected>30 Days (Standard Industry TTL)</option>
                    <option value="90">90 Days (Quarterly)</option>
                    <option value="permanent">Permanent (Remembered on Device)</option>
                  </select>
                </div>

                <div class="form-group" style="flex:1; min-width:180px;">
                  <label for="ageGateStrictDobToggle">Strict Age Validation Mode</label>
                  <div style="display:flex; align-items:center; height:38px; gap:10px;">
                    <label class="switch-toggle" title="Require explicit birth year selection in addition to affirmative consent">
                      <input type="checkbox" id="ageGateStrictDobToggle" onchange="toggleAgeGateStrictDob(this.checked)">
                      <span class="slider-toggle-round"></span>
                    </label>
                    <span style="font-size:12px; color:var(--text-muted);">Require Birth Year Selection</span>
                  </div>
                </div>
              </div>

              <div class="settings-card-footer-row" style="margin-top:14px; border-top:1px solid var(--border-light); padding-top:12px;">
                <span id="ageGateStatusPill" class="age-gate-status-pill verified">
                  ✓ Verified (30 days remaining)
                </span>
                <button type="button" class="btn-secondary" style="padding:6px 14px; font-size:12px;" onclick="revokeAgeVerification()">
                  ↺ Revoke &amp; Test Age Gate
                </button>
              </div>
            </div>`;

console.log('=== DEPLOYING AGE GATE STANDARDS ACROSS ALL STUDIOS ===');

for (const studio of studios) {
  const repoDir = path.join(basePath, studio.name);
  if (!fs.existsSync(repoDir)) {
    console.warn(`[${studio.name}] Directory not found, skipping.`);
    continue;
  }

  const cssDir = path.join(repoDir, studio.htmlDir, 'css');
  const jsDir = path.join(repoDir, studio.htmlDir, 'js');
  if (!fs.existsSync(cssDir)) fs.mkdirSync(cssDir, { recursive: true });
  if (!fs.existsSync(jsDir)) fs.mkdirSync(jsDir, { recursive: true });

  // 1. Write CSS & JS assets
  fs.writeFileSync(path.join(cssDir, 'age_gate.css'), cssSource, 'utf8');
  fs.writeFileSync(path.join(jsDir, 'age_gate.js'), jsSource, 'utf8');
  console.log(`[${studio.name}] Copied age_gate.css and age_gate.js`);

  // 2. Update index.html
  const indexPath = path.join(repoDir, studio.htmlDir, 'index.html');
  if (fs.existsSync(indexPath)) {
    let html = fs.readFileSync(indexPath, 'utf8');
    const isCRLF = html.includes('\r\n');
    const eol = isCRLF ? '\r\n' : '\n';

    // Inject Head if not present
    if (!html.includes('age_gate.css')) {
      const headTarget = '</head>';
      html = html.replace(headTarget, `${headBlock}${eol}${headTarget}`);
    }

    // Inject Settings card if settingsModal exists and card not present
    if (!studio.isGateway && !html.includes('id="ageGateSettingsCard"')) {
      const footerMarker = '<!-- Sticky Footer -->';
      if (html.includes(footerMarker)) {
        const targetSplit = html.indexOf(footerMarker);
        const insertPoint = html.lastIndexOf('</div>', targetSplit);
        if (insertPoint !== -1) {
          html = html.slice(0, insertPoint) + settingsCard + `${eol}          ` + html.slice(insertPoint);
        }
      } else if (html.includes('id="silhouetteSettingsCard"')) {
        const silIdx = html.indexOf('id="silhouetteSettingsCard"');
        const cardCloseIdx = html.indexOf('</div>', silIdx);
        // Find closing of that card
        const cardEnd = html.indexOf('</div>\n', silIdx);
        if (cardEnd !== -1) {
          html = html.slice(0, cardEnd + 6) + settingsCard + html.slice(cardEnd + 6);
        }
      }
    }

    // Inject script tag
    if (!html.includes('/js/age_gate.js')) {
      if (html.includes('/js/silhouette.js')) {
        const silScript = html.match(/<script src="[^"]*\/js\/silhouette\.js[^"]*"><\/script>/);
        if (silScript) {
          html = html.replace(silScript[0], `${silScript[0]}${eol}  <script src="/js/age_gate.js?v=3.4"></script>`);
        } else {
          html = html.replace('</body>', `  <script src="/js/age_gate.js?v=3.4"></script>${eol}</body>`);
        }
      } else {
        html = html.replace('</body>', `  <script src="/js/age_gate.js?v=3.4"></script>${eol}</body>`);
      }
    }

    fs.writeFileSync(indexPath, html, 'utf8');
    console.log(`[${studio.name}] Updated ${studio.htmlDir}/index.html`);
  }

  // 3. Update client/js/app.js if present
  const appJsPath = path.join(repoDir, studio.htmlDir, 'js', 'app.js');
  if (fs.existsSync(appJsPath)) {
    let appJs = fs.readFileSync(appJsPath, 'utf8');
    const isCRLF = appJs.includes('\r\n');
    const eol = isCRLF ? '\r\n' : '\n';

    if (!appJs.includes('syncAgeGateSettingsUI')) {
      const openSettingsMarker = 'if (typeof window.syncUpcomingPrefsUI === \'function\') window.syncUpcomingPrefsUI();';
      const silMarker = 'if (typeof window.syncSilhouetteSettingsUI === \'function\') window.syncSilhouetteSettingsUI();';
      if (appJs.includes(openSettingsMarker)) {
        appJs = appJs.replace(openSettingsMarker, `${openSettingsMarker}${eol}  if (typeof window.syncAgeGateSettingsUI === 'function') window.syncAgeGateSettingsUI();`);
      } else if (appJs.includes(silMarker)) {
        appJs = appJs.replace(silMarker, `${silMarker}${eol}  if (typeof window.syncAgeGateSettingsUI === 'function') window.syncAgeGateSettingsUI();`);
      }
    }

    if (!appJs.includes('resetAgeGateSettingsToDefault')) {
      const resetSilMarker = 'if (typeof window.resetSilhouetteSettingsToDefault === \'function\') window.resetSilhouetteSettingsToDefault(true);';
      if (appJs.includes(resetSilMarker)) {
        appJs = appJs.replace(resetSilMarker, `${resetSilMarker}${eol}  if (typeof window.resetAgeGateSettingsToDefault === 'function') window.resetAgeGateSettingsToDefault();`);
      }
    }

    fs.writeFileSync(appJsPath, appJs, 'utf8');
    console.log(`[${studio.name}] Updated ${studio.htmlDir}/js/app.js`);
  }

  // 4. Update TODO.md in repo
  const todoFiles = ['TODO.md', `TODO_${studio.studioName.toUpperCase()}.md`];
  for (const tf of todoFiles) {
    const todoPath = path.join(repoDir, tf);
    if (fs.existsSync(todoPath)) {
      let todoContent = fs.readFileSync(todoPath, 'utf8');
      if (todoContent.includes('- [ ] **Universal 18+ Adult Age-Verification Gate Modal')) {
        todoContent = todoContent.replace(
          '- [ ] **Universal 18+ Adult Age-Verification Gate Modal',
          '- [x] **Universal 18+ Adult Age-Verification Gate Modal'
        );
        fs.writeFileSync(todoPath, todoContent, 'utf8');
        console.log(`[${studio.name}] Marked Age Gate completed in ${tf}`);
      }
    }
  }

  // Also update AdultSite companion TODO files if they exist
  const localCompanion = path.join(adultSitePath, `TODO_${studio.studioName.toUpperCase()}.md`);
  if (fs.existsSync(localCompanion)) {
    let compContent = fs.readFileSync(localCompanion, 'utf8');
    if (compContent.includes('- [ ] **Universal 18+ Adult Age-Verification Gate Modal')) {
      compContent = compContent.replace(
        '- [ ] **Universal 18+ Adult Age-Verification Gate Modal',
        '- [x] **Universal 18+ Adult Age-Verification Gate Modal'
      );
      fs.writeFileSync(localCompanion, compContent, 'utf8');
      console.log(`[AdultSite] Marked Age Gate completed in TODO_${studio.studioName.toUpperCase()}.md`);
    }
  }
}

console.log('=== DEPLOYMENT COMPLETE ===');
