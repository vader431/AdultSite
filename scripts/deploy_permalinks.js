/**
 * Automated Permalinks Deployment Script across all Studio Vaults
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

// 1. Read master permalinks files from AdultSite
const masterPermalinksServer = fs.readFileSync(path.join(adultSite, 'server', 'permalinks.js'), 'utf8');
const masterRouterClient = fs.readFileSync(path.join(adultSite, 'client', 'js', 'router.js'), 'utf8');
const masterAdminPermalinksClient = fs.readFileSync(path.join(adultSite, 'client', 'js', 'admin_permalinks.js'), 'utf8');

// The HTML card to inject in admin.html
const adminHtmlMaster = fs.readFileSync(path.join(adultSite, 'client', 'admin.html'), 'utf8');
const permalinksCardMatch = adminHtmlMaster.match(/<!-- Permalinks & Custom URL Structure -->[\s\S]*?<!-- 18\+ Adult Age Gate/);
if (!permalinksCardMatch) {
  console.error('Could not extract permalinks card from AdultSite admin.html');
  process.exit(1);
}
const permalinksCardHtml = permalinksCardMatch[0].replace('<!-- 18+ Adult Age Gate', '').trim();

console.log('=== Deploying Universal Permalinks Engine to 8 Sister Studios ===');

for (const studio of studios) {
  const studioDir = path.join(root, studio);
  if (!fs.existsSync(studioDir)) continue;
  console.log(`\n📦 Processing [${studio}]...`);

  // A. Deploy server/permalinks.js
  const serverPermalinksPath = path.join(studioDir, 'server', 'permalinks.js');
  fs.writeFileSync(serverPermalinksPath, masterPermalinksServer, 'utf8');
  console.log(`  ✓ Written server/permalinks.js`);

  // B. Deploy client/js/router.js
  const clientRouterPath = path.join(studioDir, 'client', 'js', 'router.js');
  fs.writeFileSync(clientRouterPath, masterRouterClient, 'utf8');
  console.log(`  ✓ Written client/js/router.js`);

  // C. Deploy client/js/admin_permalinks.js
  const clientAdminPermalinksPath = path.join(studioDir, 'client', 'js', 'admin_permalinks.js');
  fs.writeFileSync(clientAdminPermalinksPath, masterAdminPermalinksClient, 'utf8');
  console.log(`  ✓ Written client/js/admin_permalinks.js`);

  // D. Update server/config.js
  const configJsPath = path.join(studioDir, 'server', 'config.js');
  if (fs.existsSync(configJsPath)) {
    let cfgContent = fs.readFileSync(configJsPath, 'utf8');
    if (!cfgContent.includes('permalinks: {')) {
      cfgContent = cfgContent.replace(
        /metadata: \{[\s\S]*?lastAutoSyncTime: null\s*\}\s*\};/,
        `metadata: {
    scrapeContactSheets: true,
    scrapeSampleStills: true,
    autoSyncOnStartup: true,
    autoSyncIntervalHours: 6,
    autoSyncDatesAndLocations: true,
    lastAutoSyncTime: null
  },
  permalinks: {
    mode: 'history',
    preset: 'scene_number',
    structure: '/%scenes%/%set_number%-%slug%',
    performerStructure: '/%performers%/%slug%',
    trailingSlash: false,
    bases: {
      scenes: 'scenes',
      performers: 'performers',
      collections: 'collections',
      tags: 'tags',
      map: 'map',
      search: 'search',
      favorites: 'favorites'
    }
  }
};`
      );

      // Merge in load()
      cfgContent = cfgContent.replace(
        /metadata: \{ \.\.\.DEFAULT_CONFIG\.metadata, \.\.\.\(parsed\.metadata \|\| \{\}\) \},/,
        `metadata: { ...DEFAULT_CONFIG.metadata, ...(parsed.metadata || {}) },
        permalinks: {
          ...DEFAULT_CONFIG.permalinks,
          ...(parsed.permalinks || {}),
          bases: {
            ...DEFAULT_CONFIG.permalinks.bases,
            ...((parsed.permalinks && parsed.permalinks.bases) || {})
          }
        },`
      );

      // Add updatePermalinksConfig
      if (!cfgContent.includes('updatePermalinksConfig')) {
        cfgContent = cfgContent.replace(
          /updateMetadataConfig\(updates = \{\}\) \{[\s\S]*?return this\.config\.metadata;\s*\}/,
          `updateMetadataConfig(updates = {}) {
    this.config.metadata = {
      ...(this.config.metadata || DEFAULT_CONFIG.metadata),
      ...updates
    };
    this.save();
    return this.config.metadata;
  }

  updatePermalinksConfig(updates = {}) {
    const current = this.config.permalinks || DEFAULT_CONFIG.permalinks;
    this.config.permalinks = {
      ...current,
      ...updates,
      bases: {
        ...(current.bases || DEFAULT_CONFIG.permalinks.bases),
        ...(updates.bases || {})
      }
    };
    this.save();
    return this.config.permalinks;
  }`
        );
      }
      fs.writeFileSync(configJsPath, cfgContent, 'utf8');
      console.log(`  ✓ Updated server/config.js`);
    }
  }

  // E. Update server/app.js routes
  const appJsPath = path.join(studioDir, 'server', 'app.js');
  if (fs.existsSync(appJsPath)) {
    let appContent = fs.readFileSync(appJsPath, 'utf8');
    if (!appContent.includes('/api/config/permalinks')) {
      const permalinksRoutesBlock = `
// Permalinks & Custom URL Structure API
const permalinksEngine = require('./permalinks');

app.get('/api/config/permalinks', (req, res) => {
  try {
    const config = permalinksEngine.getPermalinkConfig();
    const preview = permalinksEngine.getSamplePreview(config);
    res.json({
      success: true,
      config,
      presets: permalinksEngine.PRESETS,
      tokens: permalinksEngine.AVAILABLE_TOKENS,
      defaultBases: permalinksEngine.DEFAULT_BASES,
      preview
    });
  } catch (err) {
    console.error('[API] /api/config/permalinks error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/config/permalinks', (req, res) => {
  try {
    const updated = configManager.updatePermalinksConfig(req.body || {});
    const preview = permalinksEngine.getSamplePreview(updated);
    res.json({
      success: true,
      config: updated,
      presets: permalinksEngine.PRESETS,
      tokens: permalinksEngine.AVAILABLE_TOKENS,
      preview
    });
  } catch (err) {
    console.error('[API] POST /api/config/permalinks error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/config/permalinks/preview', (req, res) => {
  try {
    const preview = permalinksEngine.getSamplePreview(req.body || {});
    res.json({ success: true, preview });
  } catch (err) {
    console.error('[API] POST /api/config/permalinks/preview error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});
`;
      // Mount before fallback SPA or before server.listen
      if (appContent.includes('const server = app.listen')) {
        appContent = appContent.replace('const server = app.listen', permalinksRoutesBlock + '\nconst server = app.listen');
      } else if (appContent.includes('app.listen(')) {
        appContent = appContent.replace('app.listen(', permalinksRoutesBlock + '\napp.listen(');
      }
      fs.writeFileSync(appJsPath, appContent, 'utf8');
      console.log(`  ✓ Mounted /api/config/permalinks in server/app.js`);
    }
  }

  // F. Update client/index.html to include router.js
  const indexHtmlPath = path.join(studioDir, 'client', 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    let indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
    if (!indexHtml.includes('/js/router.js')) {
      if (indexHtml.includes('js/app.js')) {
        indexHtml = indexHtml.replace('js/app.js', 'js/router.js"></script>\n  <script src="js/app.js');
      } else if (indexHtml.includes('/js/app.js')) {
        indexHtml = indexHtml.replace('/js/app.js', '/js/router.js"></script>\n  <script src="/js/app.js');
      }
      fs.writeFileSync(indexHtmlPath, indexHtml, 'utf8');
      console.log(`  ✓ Added router.js to client/index.html`);
    }
  }

  // G. Update client/admin.html
  const adminHtmlPath = path.join(studioDir, 'client', 'admin.html');
  if (fs.existsSync(adminHtmlPath)) {
    let adminHtml = fs.readFileSync(adminHtmlPath, 'utf8');
    if (!adminHtml.includes('/js/admin_permalinks.js')) {
      adminHtml = adminHtml.replace('<script src="/js/admin.js"></script>', '<script src="/js/admin_permalinks.js"></script>\n  <script src="/js/admin.js"></script>');
    }
    if (!adminHtml.includes('id="permalinksSettingsCard"')) {
      if (adminHtml.includes('<!-- 18+ Adult Age Gate')) {
        adminHtml = adminHtml.replace('<!-- 18+ Adult Age Gate', permalinksCardHtml + '\n\n          <!-- 18+ Adult Age Gate');
      }
    }
    fs.writeFileSync(adminHtmlPath, adminHtml, 'utf8');
    console.log(`  ✓ Added Permalinks card & script to client/admin.html`);
  }

  // H. Update client/js/admin.js to load permalinks on prefs tab
  const adminJsPath = path.join(studioDir, 'client', 'js', 'admin.js');
  if (fs.existsSync(adminJsPath)) {
    let adminJs = fs.readFileSync(adminJsPath, 'utf8');
    if (!adminJs.includes('loadPermalinksAdmin')) {
      adminJs = adminJs.replace(
        "if (typeof window.loadUpcomingConfigAdmin === 'function') window.loadUpcomingConfigAdmin();",
        "if (typeof window.loadUpcomingConfigAdmin === 'function') window.loadUpcomingConfigAdmin();\n    if (typeof window.loadPermalinksAdmin === 'function') window.loadPermalinksAdmin();"
      );
      fs.writeFileSync(adminJsPath, adminJs, 'utf8');
      console.log(`  ✓ Updated client/js/admin.js`);
    }
  }

  // I. Update config.json if needed
  const configJsonPath = path.join(studioDir, 'config.json');
  if (fs.existsSync(configJsonPath)) {
    try {
      const cfgObj = JSON.parse(fs.readFileSync(configJsonPath, 'utf8'));
      if (!cfgObj.permalinks) {
        cfgObj.permalinks = {
          mode: 'history',
          preset: 'scene_number',
          structure: '/%scenes%/%set_number%-%slug%',
          performerStructure: '/%performers%/%slug%',
          trailingSlash: false,
          bases: {
            scenes: 'scenes',
            performers: 'performers',
            collections: 'collections',
            tags: 'tags',
            map: 'map',
            search: 'search',
            favorites: 'favorites'
          }
        };
        fs.writeFileSync(configJsonPath, JSON.stringify(cfgObj, null, 2), 'utf8');
        console.log(`  ✓ Updated config.json with permalinks`);
      }
    } catch (_) {}
  }
}

console.log('\n✅ Permalinks engine successfully deployed across all studios!');

