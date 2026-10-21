/**
 * update_digitaldesire_centered_6_grid.js
 * Aligns DigitalDesire to match digitaldesire.com:
 * - 6 items per row, cleanly centered in the viewport
 * - max-width: 1440px container for header, hero, era bar, sections, and grids
 * - Section headers and 6-column grids share identical centered width
 * - Both Home (Latest sets, 4K videos, Models) and Models directory page use the 6-item centered grid
 */
const fs = require('node:fs');
const path = require('node:path');

const DD_DIR = 'C:\\Users\\User\\Desktop\\DigitalDesire';

// 1. Update client/css/styles.css
const cssPath = path.join(DD_DIR, 'client', 'css', 'styles.css');
if (fs.existsSync(cssPath)) {
  let css = fs.readFileSync(cssPath, 'utf8');

  // Center header-inner with max-width: 1440px
  css = css.replace(
    /\.header-inner\s*\{\s*max-width:\s*1720px;/,
    `.header-inner {
  max-width: 1440px;`
  );

  // Center app-main with max-width: 1440px
  css = css.replace(
    /\.app-main\s*\{\s*max-width:\s*1720px;\s*margin:\s*0 auto;\s*padding:\s*32px 28px 80px 28px;/,
    `.app-main {
  max-width: 1440px;
  margin: 0 auto;
  padding: 32px 28px 80px 28px;`
  );

  // Update .models-grid, .muse-grid default definition
  css = css.replace(
    /\.models-grid,\s*\.muse-grid\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*repeat\(auto-fill,\s*minmax\([^)]+\)\);\s*gap:\s*[^;]+;\s*margin-bottom:\s*48px;\s*\}/,
    `.models-grid, .muse-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 16px;
  margin: 0 auto 48px auto;
  width: 100%;
}`
  );

  // Update the Home & Models 6-column centered layout rules
  const targetRegex = /\/\* Home Page 6-Column Layout for Latest Sets & Models[\s\S]*?(?=\n\/\* Models Page Directory UI|\n\/\* Two-Page View Modal|$)/;

  const newCentered6GridRules = `/* DigitalDesire 6-Column Centered Layout (Matching digitaldesire.com) */
.home-section {
  width: 100%;
  max-width: 1440px;
  margin: 0 auto 48px auto;
}

.home-sets-grid,
.home-models-grid,
.models-grid,
.muse-grid {
  display: grid !important;
  grid-template-columns: repeat(6, minmax(0, 1fr)) !important;
  gap: 16px !important;
  width: 100% !important;
  max-width: 1440px !important;
  margin: 0 auto 40px auto !important;
}

/* Rounded luxury cards matching digitaldesire.com */
.set-card, .lookbook-card, .model-card, .muse-card {
  border-radius: 16px !important;
  overflow: hidden !important;
}

/* Compact styling for set cards inside home-sets-grid */
.home-sets-grid .card-info {
  padding: 10px 12px !important;
}
.home-sets-grid .card-title {
  font-size: 13px !important;
  font-weight: 600 !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  line-height: 1.25 !important;
}
.home-sets-grid .card-meta {
  font-size: 11px !important;
  margin-top: 3px !important;
}
.home-sets-grid .card-type-badge {
  top: 8px !important;
  left: 8px !important;
  padding: 2px 7px !important;
  font-size: 9px !important;
}

/* Compact styling for model cards inside home-models-grid & models-grid */
.model-info-box,
.muse-info-box {
  padding: 10px 12px !important;
}
.model-name,
.muse-name {
  font-size: 14px !important;
  font-weight: 600 !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
.model-measurements,
.muse-measurements {
  font-size: 11px !important;
}
.model-stats-bar,
.muse-stats-bar {
  margin-top: 4px !important;
  padding-top: 4px !important;
  font-size: 10px !important;
}

@media (max-width: 1400px) {
  .home-sets-grid,
  .home-models-grid,
  .models-grid,
  .muse-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
    gap: 14px !important;
  }
}

@media (max-width: 1180px) {
  .home-sets-grid,
  .home-models-grid,
  .models-grid,
  .muse-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
    gap: 14px !important;
  }
}

@media (max-width: 900px) {
  .home-sets-grid,
  .home-models-grid,
  .models-grid,
  .muse-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
    gap: 12px !important;
  }
}

@media (max-width: 650px) {
  .home-sets-grid,
  .home-models-grid,
  .models-grid,
  .muse-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 10px !important;
  }
}

@media (max-width: 440px) {
  .home-sets-grid,
  .home-models-grid,
  .models-grid,
  .muse-grid {
    grid-template-columns: 1fr !important;
  }
}
`;

  if (targetRegex.test(css)) {
    css = css.replace(targetRegex, newCentered6GridRules);
    fs.writeFileSync(cssPath, css, 'utf8');
    console.log('[styles.css] Replaced grid rules with 6-column centered layout.');
  } else {
    // Append or replace home-sets-grid
    css += '\n' + newCentered6GridRules;
    fs.writeFileSync(cssPath, css, 'utf8');
    console.log('[styles.css] Appended 6-column centered layout.');
  }
}

// 2. Update client/js/app.js to ensure sections use .home-section
const appPath = path.join(DD_DIR, 'client', 'js', 'app.js');
if (fs.existsSync(appPath)) {
  let app = fs.readFileSync(appPath, 'utf8');

  // Add class="home-section" to the home sections
  app = app.replace(
    '<!-- Latest Photo Sets -->\n    <section style="margin-bottom: 48px;">',
    '<!-- Latest Photo Sets -->\n    <section class="home-section">'
  );
  app = app.replace(
    '<!-- Latest Videos (if any) -->\n    ${videoSets.length > 0 ? `\n      <section style="margin-bottom: 48px;">',
    '<!-- Latest Videos (if any) -->\n    ${videoSets.length > 0 ? `\n      <section class="home-section">'
  );
  app = app.replace(
    '<!-- Featured Models -->\n    <section style="margin-bottom: 40px;">',
    '<!-- Featured Models -->\n    <section class="home-section">'
  );

  fs.writeFileSync(appPath, app, 'utf8');
  console.log('[app.js] Added .home-section class to home page sections.');
}

console.log('Centered 6-grid update complete.');
