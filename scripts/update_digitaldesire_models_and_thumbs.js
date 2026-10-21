/**
 * update_digitaldesire_models_and_thumbs.js
 * Updates:
 * 1. Models page with interactive search, sort, alphabet ribbon, live count, and compact layout.
 * 2. Smaller thumbnails on both Home page (max-width 1240px, tight gap, compact typography) and Models page (minmax 160px, 2:3 ratio).
 */
const fs = require('node:fs');
const path = require('node:path');

const DD_DIR = 'C:\\Users\\User\\Desktop\\DigitalDesire';

// 1. Update client/css/styles.css
const cssPath = path.join(DD_DIR, 'client', 'css', 'styles.css');
if (fs.existsSync(cssPath)) {
  let css = fs.readFileSync(cssPath, 'utf8');

  // Replace default .models-grid minmax(260px, 1fr) with minmax(160px, 1fr) and gap 14px
  css = css.replace(
    /\.models-grid,\s*\.muse-grid\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(260px,\s*1fr\)\);\s*gap:\s*24px;\s*margin-bottom:\s*48px;\s*\}/,
    `.models-grid, .muse-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 14px;
  margin-bottom: 48px;
}`
  );

  // Update .model-info-box padding and child font sizes
  css = css.replace(
    /\.model-info-box,\s*\.muse-info-box\s*\{\s*padding:\s*16px;/,
    `.model-info-box, .muse-info-box {
  padding: 10px 12px;`
  );

  css = css.replace(
    /\.model-name,\s*\.muse-name\s*\{\s*font-family:\s*var\(--font-editorial\);\s*font-size:\s*18px;/,
    `.model-name, .muse-name {
  font-family: var(--font-editorial);
  font-size: 15px;`
  );

  // Update home-sets-grid and home-models-grid to be compact (smaller thumbnails)
  const homeRulesRegex = /\/\* Home Page 6-Column Layout for Latest Sets & Models \*\/[\s\S]*?(?=\n\/\*|$)/;
  const newHomeAndModelsRules = `/* Home Page 6-Column Layout for Latest Sets & Models - Compact Edition */
.home-sets-grid,
.home-models-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr) !important;
  gap: 12px !important;
  max-width: 1240px;
  margin-bottom: 36px;
}

/* Compact styling for set cards inside home-sets-grid */
.home-sets-grid .card-info {
  padding: 8px 10px !important;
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
  padding: 2px 6px !important;
  font-size: 9px !important;
}

/* Compact styling for model cards inside home-models-grid */
.home-models-grid .model-info-box {
  padding: 8px 10px !important;
}
.home-models-grid .model-name {
  font-size: 14px !important;
  font-weight: 600 !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
.home-models-grid .model-measurements {
  font-size: 11px !important;
}
.home-models-grid .model-stats-bar {
  margin-top: 4px !important;
  padding-top: 4px !important;
  font-size: 10px !important;
}

@media (max-width: 1480px) {
  .home-sets-grid,
  .home-models-grid {
    grid-template-columns: repeat(4, 1fr) !important;
    gap: 12px !important;
    max-width: 900px;
  }
}

@media (max-width: 1024px) {
  .home-sets-grid,
  .home-models-grid {
    grid-template-columns: repeat(3, 1fr) !important;
    gap: 10px !important;
    max-width: 680px;
  }
}

@media (max-width: 768px) {
  .home-sets-grid,
  .home-models-grid {
    grid-template-columns: repeat(2, 1fr) !important;
    gap: 10px !important;
  }
}

@media (max-width: 480px) {
  .home-sets-grid,
  .home-models-grid {
    grid-template-columns: 1fr !important;
  }
}

/* Models Page Directory UI & Alphabet Filter Bar */
.models-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 20px;
}

.models-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.model-search-wrap {
  position: relative;
  width: 260px;
}

.model-search-wrap svg {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  width: 15px;
  height: 15px;
  stroke: var(--text-dim);
  pointer-events: none;
}

.model-search-input {
  width: 100%;
  padding: 8px 32px 8px 36px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  color: #fff;
  font-size: 13px;
  outline: none;
  transition: border-color var(--transition-fast);
}

.model-search-input:focus {
  border-color: var(--accent-magenta);
}

.model-search-clear {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 14px;
  display: none;
}

.model-sort-select {
  padding: 8px 14px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  color: #fff;
  font-size: 13px;
  cursor: pointer;
  outline: none;
  transition: border-color var(--transition-fast);
}

.model-sort-select:focus {
  border-color: var(--accent-magenta);
}

.alpha-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-subtle);
  margin-bottom: 28px;
  scrollbar-width: thin;
}

.alpha-btn {
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-muted);
  font-family: var(--font-display);
  font-size: 11px;
  font-weight: 700;
  min-width: 30px;
  height: 30px;
  padding: 0 4px;
  border-radius: 6px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all var(--transition-fast);
}

.alpha-btn:hover:not(.disabled) {
  color: #ffffff;
  border-color: var(--border-light);
  background: rgba(255, 255, 255, 0.05);
}

.alpha-btn.active {
  background: linear-gradient(135deg, rgba(225, 29, 72, 0.25) 0%, rgba(168, 85, 247, 0.25) 100%);
  border-color: var(--accent-magenta);
  color: #ffffff;
  box-shadow: 0 0 10px rgba(225, 29, 72, 0.3);
}

.alpha-btn.disabled {
  opacity: 0.25;
  cursor: not-allowed;
}

.models-empty-state {
  text-align: center;
  padding: 60px 20px;
  background: var(--bg-surface);
  border: 1px dashed var(--border-subtle);
  border-radius: var(--radius-lg);
  margin-bottom: 48px;
}

.models-empty-state h3 {
  font-family: var(--font-editorial);
  font-size: 20px;
  color: #fff;
  margin-bottom: 8px;
}

.models-empty-state p {
  color: var(--text-muted);
  font-size: 13px;
  margin-bottom: 16px;
}`;

  if (homeRulesRegex.test(css)) {
    css = css.replace(homeRulesRegex, newHomeAndModelsRules);
  } else {
    css += '\n' + newHomeAndModelsRules;
  }

  fs.writeFileSync(cssPath, css, 'utf8');
  console.log('[styles.css] Successfully updated styles for smaller thumbnails and models directory UI.');
}

// 2. Update client/js/app.js
const appPath = path.join(DD_DIR, 'client', 'js', 'app.js');
if (fs.existsSync(appPath)) {
  let app = fs.readFileSync(appPath, 'utf8');

  // New renderModelsDirectory implementation
  const oldRenderRegex = /\/\/ 9\. Models Directory View[\s\S]*?(?=\/\/ 10\. Model Profile View)/;
  
  const newRenderModelsDirectory = `// 9. Models Directory View (Enhanced with Instant Search, A-Z Filter, Sort & Compact Thumbnails)
let _allModelsCache = null;
let _modelSearchTerm = '';
let _modelActiveLetter = 'ALL';
let _modelSortKey = 'sets';

async function renderModelsDirectory(container) {
  container.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Loading resident models...</p></div>';

  try {
    _allModelsCache = await API.getModels({ sortBy: 'sets' });
  } catch (err) {
    _allModelsCache = [];
  }

  const allModels = _allModelsCache || [];

  function filterAndSortModels() {
    let list = [...allModels];

    // Alphabet filter
    if (_modelActiveLetter && _modelActiveLetter !== 'ALL') {
      list = list.filter(m => (m.name || '').trim().toUpperCase().startsWith(_modelActiveLetter));
    }

    // Search query filter
    if (_modelSearchTerm.trim()) {
      const q = _modelSearchTerm.trim().toLowerCase();
      list = list.filter(m => 
        (m.name || '').toLowerCase().includes(q) ||
        (m.country || '').toLowerCase().includes(q) ||
        (m.measurements || '').toLowerCase().includes(q) ||
        (m.bio || '').toLowerCase().includes(q)
      );
    }

    // Sort order
    if (_modelSortKey === 'sets') {
      list.sort((a, b) => (b.set_count || 0) - (a.set_count || 0) || (a.name || '').localeCompare(b.name || ''));
    } else if (_modelSortKey === 'name_asc') {
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (_modelSortKey === 'name_desc') {
      list.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
    } else if (_modelSortKey === 'photos') {
      list.sort((a, b) => (b.total_photos || 0) - (a.total_photos || 0) || (a.name || '').localeCompare(b.name || ''));
    } else if (_modelSortKey === 'country') {
      list.sort((a, b) => (a.country || '').localeCompare(b.country || '') || (a.name || '').localeCompare(b.name || ''));
    }

    return list;
  }

  function renderDirectory() {
    const filtered = filterAndSortModels();
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

    container.innerHTML = \`
      <div class="models-toolbar">
        <div>
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:4px;">
            <h1 class="section-title" style="font-size:30px; margin:0;">Resident Models</h1>
            <span class="section-badge" style="font-size:11px;">\${filtered.length} of \${allModels.length} MODELS</span>
          </div>
          <p style="color:var(--text-muted); font-size:13px; margin:0;">
            Browse official DigitalDesire glamour stars, editorial lookbooks, and high-res galleries.
          </p>
        </div>

        <div class="models-controls">
          <div class="model-search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input type="text" id="modelSearchInput" class="model-search-input" placeholder="Search models or country..." value="\${_modelSearchTerm}">
            <button id="modelSearchClear" class="model-search-clear" style="display:\${_modelSearchTerm ? 'block' : 'none'};">✕</button>
          </div>

          <select id="modelSortSelect" class="model-sort-select">
            <option value="sets" \${_modelSortKey === 'sets' ? 'selected' : ''}>Sort by: Most Sets</option>
            <option value="name_asc" \${_modelSortKey === 'name_asc' ? 'selected' : ''}>Sort: Name (A–Z)</option>
            <option value="name_desc" \${_modelSortKey === 'name_desc' ? 'selected' : ''}>Sort: Name (Z–A)</option>
            <option value="photos" \${_modelSortKey === 'photos' ? 'selected' : ''}>Sort: Most Photos</option>
            <option value="country" \${_modelSortKey === 'country' ? 'selected' : ''}>Sort: Nationality</option>
          </select>
        </div>
      </div>

      <!-- Alphabet Quick Jump Ribbon -->
      <div class="alpha-bar">
        <button class="alpha-btn \${_modelActiveLetter === 'ALL' ? 'active' : ''}" data-letter="ALL">ALL</button>
        \${letters.map(letter => {
          const hasLetter = allModels.some(m => (m.name || '').trim().toUpperCase().startsWith(letter));
          const isActive = _modelActiveLetter === letter;
          return \`<button class="alpha-btn \${isActive ? 'active' : ''} \${!hasLetter ? 'disabled' : ''}" data-letter="\${letter}" \${!hasLetter ? 'disabled' : ''}>\${letter}</button>\`;
        }).join('')}
      </div>

      <!-- Models Grid -->
      \${filtered.length > 0 ? \`
        <div class="models-grid">
          \${filtered.map(m => renderModelCard(m)).join('')}
        </div>
      \` : \`
        <div class="models-empty-state">
          <h3>No models found</h3>
          <p>No model matches "\${_modelSearchTerm || _modelActiveLetter}". Try searching for another name or clearing filters.</p>
          <button id="modelResetBtn" class="btn-primary" style="padding:8px 18px; font-size:12px; cursor:pointer;">Reset Filters</button>
        </div>
      \`}
    \`;

    // Bind event handlers
    const searchInput = document.getElementById('modelSearchInput');
    const searchClear = document.getElementById('modelSearchClear');
    const sortSelect = document.getElementById('modelSortSelect');
    const resetBtn = document.getElementById('modelResetBtn');

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        _modelSearchTerm = e.target.value;
        if (searchClear) searchClear.style.display = _modelSearchTerm ? 'block' : 'none';
        renderDirectory();
        // Keep focus
        const newInp = document.getElementById('modelSearchInput');
        if (newInp) {
          newInp.focus();
          newInp.selectionStart = newInp.selectionEnd = newInp.value.length;
        }
      });
    }

    if (searchClear) {
      searchClear.addEventListener('click', () => {
        _modelSearchTerm = '';
        renderDirectory();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        _modelSortKey = e.target.value;
        renderDirectory();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        _modelSearchTerm = '';
        _modelActiveLetter = 'ALL';
        _modelSortKey = 'sets';
        renderDirectory();
      });
    }

    document.querySelectorAll('.alpha-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('disabled')) return;
        _modelActiveLetter = btn.getAttribute('data-letter') || 'ALL';
        renderDirectory();
      });
    });
  }

  renderDirectory();
}

`;

  if (oldRenderRegex.test(app)) {
    app = app.replace(oldRenderRegex, newRenderModelsDirectory);
    fs.writeFileSync(appPath, app, 'utf8');
    console.log('[app.js] Successfully replaced renderModelsDirectory with enhanced interactive directory.');
  } else {
    console.warn('[app.js] Could not find matching section for renderModelsDirectory, inspecting fallback...');
  }
}

console.log('Update script completed.');
