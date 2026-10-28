/**
 * ============================================================================
 * BATCH DEPLOYMENT: PERFORMER TALENT CV & COMP CARD STUDIO
 * Standardizes and activates the Performer CV & Comp Card engine across all
 * 9 primary Studio Vault archives on Desktop.
 * ============================================================================
 */

const fs = require('fs');
const path = require('path');

const BASE_DESKTOP = 'C:\\Users\\User\\Desktop';
const SOURCE_REPO = path.join(BASE_DESKTOP, 'AdultSite');

const CV_JS_SOURCE = path.join(SOURCE_REPO, 'client', 'js', 'cv_generator.js');
const CV_CSS_SOURCE = path.join(SOURCE_REPO, 'client', 'css', 'cv_generator.css');

if (!fs.existsSync(CV_JS_SOURCE) || !fs.existsSync(CV_CSS_SOURCE)) {
  console.error('Source CV generator files not found in AdultSite!');
  process.exit(1);
}

const cvJsContent = fs.readFileSync(CV_JS_SOURCE, 'utf8');
const cvCssContent = fs.readFileSync(CV_CSS_SOURCE, 'utf8');

const TARGET_REPOSITORIES = [
  { name: 'DigitalDesire', label: 'Cover Star', profileFn: 'renderModelProfile', slugVar: 'model.slug' },
  { name: 'TwistysArchive', label: 'Treat', profileFn: 'renderModelDetail', slugVar: 'model.slug' },
  { name: 'MetArtArchive', label: 'Artiste', profileFn: 'renderModelMonograph', slugVar: 'model.slug || model.name' },
  { name: 'Girlsway', label: 'Performer', profileFn: 'renderModelDetail', slugVar: 'model.slug' },
  { name: 'WeLiveTogether', label: 'Roommate', profileFn: 'renderRoommateDetail', slugVar: 'roommate.slug || roommate.id || (model && model.slug)' },
  { name: 'PenthouseArchive', label: 'Pet', profileFn: 'renderPetDetail', slugVar: 'pet.slug || pet.id || (model && model.slug)' },
  { name: 'CinemaVault', label: 'Star', profileFn: 'renderCastDetail', slugVar: 'star.slug || star.id || (castMember && castMember.slug) || (model && model.slug)' },
  { name: 'GiveMePink', label: 'Performer', profileFn: 'renderPerformers', slugVar: 'model.slug || model.name' }
];

console.log('=== DEPLOYING PERFORMER CV & COMP CARD STUDIO ACROSS SISTER SITES ===\n');

for (const target of TARGET_REPOSITORIES) {
  const repoDir = path.join(BASE_DESKTOP, target.name);
  if (!fs.existsSync(repoDir)) {
    console.warn(`[${target.name}] Directory not found, skipping.`);
    continue;
  }

  console.log(`[${target.name}] Starting deployment...`);

  // 1. Copy Assets
  const targetJsDir = path.join(repoDir, 'client', 'js');
  const targetCssDir = path.join(repoDir, 'client', 'css');

  if (!fs.existsSync(targetJsDir)) fs.mkdirSync(targetJsDir, { recursive: true });
  if (!fs.existsSync(targetCssDir)) fs.mkdirSync(targetCssDir, { recursive: true });

  const targetJs = path.join(targetJsDir, 'cv_generator.js');
  const targetCss = path.join(targetCssDir, 'cv_generator.css');

  fs.writeFileSync(targetJs, cvJsContent, 'utf8');
  fs.writeFileSync(targetCss, cvCssContent, 'utf8');
  console.log(`  -> Copied cv_generator.js and cv_generator.css`);

  // 2. Wire up client/index.html
  const htmlPath = path.join(repoDir, 'client', 'index.html');
  if (fs.existsSync(htmlPath)) {
    let html = fs.readFileSync(htmlPath, 'utf8');
    let htmlModified = false;

    // Add stylesheet if missing
    if (!html.includes('cv_generator.css')) {
      if (html.includes('</head>')) {
        html = html.replace('</head>', '  <link rel="stylesheet" href="/css/cv_generator.css?v=1.0">\n</head>');
        htmlModified = true;
        console.log(`  -> Added cv_generator.css to <head>`);
      }
    }

    // Add script before app.js if missing
    if (!html.includes('cv_generator.js')) {
      if (html.includes('<script src="/js/app.js')) {
        html = html.replace('<script src="/js/app.js', '<script src="/js/cv_generator.js?v=1.0"></script>\n  <script src="/js/app.js');
        htmlModified = true;
        console.log(`  -> Added cv_generator.js before app.js`);
      } else if (html.includes('</body>')) {
        html = html.replace('</body>', '  <script src="/js/cv_generator.js?v=1.0"></script>\n</body>');
        htmlModified = true;
        console.log(`  -> Added cv_generator.js before </body>`);
      }
    }

    if (htmlModified) {
      fs.writeFileSync(htmlPath, html, 'utf8');
    }
  }

  // 3. Inject Action Button in client/js/app.js
  const appPath = path.join(targetJsDir, 'app.js');
  if (fs.existsSync(appPath)) {
    let appCode = fs.readFileSync(appPath, 'utf8');

    if (!appCode.includes('openPerformerCvModal')) {
      // Determine injection point based on repository
      let buttonHtml = `<button type="button" class="btn-secondary btn-cv-studio" onclick="openPerformerCvModal(\${${target.slugVar}})" title="Generate ${target.label} Talent CV, Comp Card & Print Dossier">📄 ${target.label} CV / Comp Card</button>`;

      let injected = false;

      // Check common patterns:
      if (target.name === 'DigitalDesire') {
        const targetPattern = '<div class="cover-actions-row">';
        if (appCode.includes(targetPattern)) {
          appCode = appCode.replace(targetPattern, `${targetPattern}\n          ${buttonHtml}`);
          injected = true;
        }
      } else if (appCode.includes('model-vip-actions')) {
        const targetPattern = '<div class="model-vip-actions">';
        appCode = appCode.replace(targetPattern, `${targetPattern}\n            ${buttonHtml}`);
        injected = true;
      } else if (appCode.includes('pet-vip-actions')) {
        const targetPattern = '<div class="pet-vip-actions">';
        appCode = appCode.replace(targetPattern, `${targetPattern}\n            ${buttonHtml}`);
        injected = true;
      } else if (appCode.includes('roommate-actions')) {
        const targetPattern = '<div class="roommate-actions">';
        appCode = appCode.replace(targetPattern, `${targetPattern}\n            ${buttonHtml}`);
        injected = true;
      } else if (appCode.includes('cast-actions')) {
        const targetPattern = '<div class="cast-actions">';
        appCode = appCode.replace(targetPattern, `${targetPattern}\n            ${buttonHtml}`);
        injected = true;
      } else {
        // Find profile function and inject before end of hero section or after favorite button
        const favPattern = /toggleFavorite(?:Model|Pet|Roommate|Star|Cast|Performer)\([^)]*\)[^>]*>[^<]*<\/button>/;
        const match = appCode.match(favPattern);
        if (match) {
          appCode = appCode.replace(match[0], `${match[0]}\n          ${buttonHtml}`);
          injected = true;
        }
      }

      if (injected) {
        fs.writeFileSync(appPath, appCode, 'utf8');
        console.log(`  -> Injected ${target.label} CV / Comp Card button into app.js`);
      } else {
        console.log(`  -> Note: Module installed, openPerformerCvModal() globally available in ${target.name}.`);
      }
    } else {
      console.log(`  -> openPerformerCvModal button already present in app.js.`);
    }
  }

  console.log(`[${target.name}] Deployment completed successfully!\n`);
}

console.log('=== ALL SISTER SITE DEPLOYMENTS COMPLETED! ===');
