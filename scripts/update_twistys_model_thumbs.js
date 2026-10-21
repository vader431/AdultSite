/**
 * update_twistys_model_thumbs.js
 * Updates TwistysArchive model cards to use 2:3 aspect ratio thumbnails instead of 1:1.
 */
const fs = require('node:fs');
const path = require('node:path');

const TWISTYS_DIR = 'C:\\Users\\User\\Desktop\\TwistysArchive';

// 1. Update client/css/styles.css
const cssPath = path.join(TWISTYS_DIR, 'client', 'css', 'styles.css');
if (fs.existsSync(cssPath)) {
  let css = fs.readFileSync(cssPath, 'utf8');

  // Replace aspect-ratio: 1 / 1 with aspect-ratio: 2 / 3
  css = css.replace(
    /\.model-avatar-wrap\s*\{\s*aspect-ratio:\s*1\s*\/\s*1;/,
    `.model-avatar-wrap {
  aspect-ratio: 2 / 3;`
  );

  // Update .models-grid minmax from 240px to 180px for balanced 2:3 proportions
  css = css.replace(
    /\.models-grid\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(240px,\s*1fr\)\);\s*gap:\s*20px;\s*\}/,
    `.models-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
}`
  );

  // Refine model-card-body padding & text sizing
  css = css.replace(
    /\.model-card-body\s*\{\s*padding:\s*14px;/,
    `.model-card-body {
  padding: 10px 12px;`
  );

  css = css.replace(
    /\.model-card-name\s*\{\s*font-size:\s*16px;/,
    `.model-card-name {
  font-size: 15px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;`
  );

  css = css.replace(
    /\.model-card-specs\s*\{\s*font-size:\s*12px;\s*color:\s*var\(--text-muted\);\s*line-height:\s*1\.4;\s*\}/,
    `.model-card-specs {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.35;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}`
  );

  fs.writeFileSync(cssPath, css, 'utf8');
  console.log('[TwistysArchive] Updated styles.css: model thumbnails are now 2:3 aspect ratio.');
}

// 2. Update client/js/app.js to include model showcase on Home & refined card display
const appPath = path.join(TWISTYS_DIR, 'client', 'js', 'app.js');
if (fs.existsSync(appPath)) {
  let app = fs.readFileSync(appPath, 'utf8');

  // Update renderHome Promise.all to fetch models as well
  app = app.replace(
    `const [stats, sets, awards] = await Promise.all([
    API.getStats(),
    API.getSets({ limit: 12 }),
    API.getAwardsMatrix()
  ]);`,
    `const [stats, sets, awards, models] = await Promise.all([
    API.getStats(),
    API.getSets({ limit: 12 }),
    API.getAwardsMatrix(),
    API.getModels()
  ]);`
  );

  // Add Twistys Queens & Models section to Home
  const homeEndTag = `      <div class="media-grid">
        \${sets.map(s => createSetCardHtml(s)).join('')}
      </div>
    </section>
  \`;`;

  const newHomeSection = `      <div class="media-grid">
        \${sets.map(s => createSetCardHtml(s)).join('')}
      </div>
    </section>

    <!-- Twistys Queens & Models Showcase (2:3 Vertical Glamour Cards) -->
    <section style="margin-top: 36px;">
      <div class="section-header">
        <h2 class="section-title">Twistys Queens & Models <span class="section-count">\${models.length} Beauties</span></h2>
        <a href="#/models" style="color:var(--accent-ruby); font-size:13px; font-weight:700; text-decoration:none;">View All Models &rarr;</a>
      </div>
      <div class="models-grid">
        \${models.slice(0, 6).map(m => \`
          <a href="#/models/\${m.slug}" class="model-card">
            <div class="model-avatar-wrap">
              <img src="\${m.avatar_url || '/assets/demo/avatars/tori-black.webp'}" alt="\${m.name}" loading="lazy">
              \${m.is_toty_winner ? '<span class="totm-badge" style="top:10px; right:10px;">🏆 TOTY</span>' : (m.totm_count ? \`<span class="totm-badge" style="top:10px; right:10px;">👑 \${m.totm_count}x</span>\` : '')}
            </div>
            <div class="model-card-body">
              <h3 class="model-card-name">\${m.name} \${m.country_flag || ''}</h3>
              <div class="model-card-specs">
                \${m.set_count || 0} Sets • \${m.bust_size || 'Natural'}
              </div>
            </div>
          </a>
        \`).join('')}
      </div>
    </section>
  \`;`;

  if (app.includes(homeEndTag)) {
    app = app.replace(homeEndTag, newHomeSection);
  }

  // Refine models page cards to show set count & specs cleanly
  app = app.replace(
    `            <h3 class="model-card-name">\${m.name} \${m.country_flag || ''}</h3>
            <div class="model-card-specs">
              Bust: \${m.bust_size || 'N/A'} (\${m.bust_type || ''})<br>
              Hair: \${m.hair_color || 'N/A'} • Debut: \${m.debut_year || 'N/A'}
            </div>`,
    `            <h3 class="model-card-name">\${m.name} \${m.country_flag || ''}</h3>
            <div class="model-card-specs">
              \${m.set_count || 0} Sets • \${m.bust_size || 'Natural'} (\${m.bust_type || ''})<br>
              Hair: \${m.hair_color || 'Blonde'} • \${m.country_name || 'USA'}
            </div>`
  );

  fs.writeFileSync(appPath, app, 'utf8');
  console.log('[TwistysArchive] Updated app.js: added models showcase on Home & enhanced 2:3 card specs.');
}

console.log('TwistysArchive 2:3 model thumbnails update completed.');
