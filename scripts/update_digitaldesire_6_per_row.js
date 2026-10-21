/**
 * Update DigitalDesire Front Page to Render 6 Items Per Row for Latest Sets and Models
 */
const fs = require('node:fs');
const path = require('node:path');

const DD_DIR = 'C:\\Users\\User\\Desktop\\DigitalDesire';

// 1. Update client/js/app.js
const appPath = path.join(DD_DIR, 'client', 'js', 'app.js');
if (fs.existsSync(appPath)) {
  let app = fs.readFileSync(appPath, 'utf8');

  // Update getSets / getModels limits and slicing
  app = app.replace(
    /API\.getSets\(\{\s*limit:\s*12,\s*sortBy:\s*'newest'\s*\}\),\s*API\.getModels\(\{\s*limit:\s*6,\s*sortBy:\s*'sets'\s*\}\)/,
    "API.getSets({ limit: 24, sortBy: 'newest' }),\n    API.getModels({ limit: 12, sortBy: 'sets' })"
  );

  app = app.replace(
    /const photoSets = setsList\.filter\(s => s\.type === 'photo'\)\.slice\(0,\s*5\);\s*const videoSets = setsList\.filter\(s => s\.type === 'video' \|\| s\.type === 'hybrid'\)\.slice\(0,\s*5\);/,
    "const photoSets = setsList.filter(s => s.type === 'photo').slice(0, 6);\n  const videoSets = setsList.filter(s => s.type === 'video' || s.type === 'hybrid').slice(0, 6);\n  const homeModels = models.slice(0, 6);"
  );

  // Update grid classes in renderHome
  app = app.replace(
    '<div class="sets-grid">\n        ${photoSets.map(s => renderSetCard(s)).join(\'\')}\n      </div>',
    '<div class="sets-grid home-sets-grid">\n        ${photoSets.map(s => renderSetCard(s)).join(\'\')}\n      </div>'
  );

  app = app.replace(
    '<div class="sets-grid">\n          ${videoSets.map(s => renderSetCard(s)).join(\'\')}\n        </div>',
    '<div class="sets-grid home-sets-grid">\n          ${videoSets.map(s => renderSetCard(s)).join(\'\')}\n        </div>'
  );

  app = app.replace(
    '<div class="models-grid">\n        ${models.slice(0, 5).map(m => renderModelCard(m)).join(\'\')}\n      </div>',
    '<div class="models-grid home-models-grid">\n        ${homeModels.map(m => renderModelCard(m)).join(\'\')}\n      </div>'
  );

  fs.writeFileSync(appPath, app, 'utf8');
  console.log('[DigitalDesire] Updated client/js/app.js for 6 items per row');
}

// 2. Update client/css/styles.css
const cssPath = path.join(DD_DIR, 'client', 'css', 'styles.css');
if (fs.existsSync(cssPath)) {
  let css = fs.readFileSync(cssPath, 'utf8');

  const rule = `
/* Home Page 6-Column Layout for Latest Sets & Models */
.home-sets-grid,
.home-models-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr) !important;
  gap: 16px !important;
  margin-bottom: 48px;
}

@media (max-width: 1480px) {
  .home-sets-grid,
  .home-models-grid {
    grid-template-columns: repeat(4, 1fr) !important;
    gap: 16px !important;
  }
}

@media (max-width: 1024px) {
  .home-sets-grid,
  .home-models-grid {
    grid-template-columns: repeat(3, 1fr) !important;
    gap: 14px !important;
  }
}

@media (max-width: 768px) {
  .home-sets-grid,
  .home-models-grid {
    grid-template-columns: repeat(2, 1fr) !important;
    gap: 12px !important;
  }
}

@media (max-width: 480px) {
  .home-sets-grid,
  .home-models-grid {
    grid-template-columns: 1fr !important;
  }
}
`;

  if (!css.includes('.home-sets-grid')) {
    css += rule;
    fs.writeFileSync(cssPath, css, 'utf8');
    console.log('[DigitalDesire] Added .home-sets-grid and .home-models-grid CSS to styles.css');
  } else {
    console.log('[DigitalDesire] CSS rules already present in styles.css');
  }
}

console.log('[DigitalDesire] Front page 6-items-per-row update complete.');
