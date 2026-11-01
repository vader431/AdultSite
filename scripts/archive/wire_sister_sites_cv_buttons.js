/**
 * Inject dedicated CV Studio trigger buttons into each sister site's performer profile view
 */

const fs = require('fs');
const path = require('path');

const BASE = 'C:\\Users\\User\\Desktop';

console.log('=== WIRING UP DEDICATED CV STUDIO BUTTONS ON ALL SISTER SITES ===\n');

// 1. TwistysArchive
try {
  const p = path.join(BASE, 'TwistysArchive', 'client', 'js', 'app.js');
  let code = fs.readFileSync(p, 'utf8');
  if (!code.includes('openPerformerCvModal')) {
    const target = '<div class="model-specs-grid">';
    const btn = `<div style="margin-top:14px; margin-bottom:14px;">
            <button type="button" class="btn-secondary btn-cv-studio" style="padding:7px 14px; font-size:12px; font-weight:700; border-radius:8px; display:inline-flex; align-items:center; gap:6px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.12); color:#fff; cursor:pointer;" onclick="openPerformerCvModal('\${m.slug}')" title="Generate Twistys Treat Talent CV, Comp Card & Print Dossier">
              📄 Treat CV / Comp Card
            </button>
          </div>\n          ${target}`;
    code = code.replace(target, btn);
    fs.writeFileSync(p, code, 'utf8');
    console.log('[TwistysArchive] Injected Treat CV button');
  } else {
    console.log('[TwistysArchive] Already has CV button');
  }
} catch (e) {
  console.warn('[TwistysArchive] Error:', e.message);
}

// 2. MetArtArchive
try {
  const p = path.join(BASE, 'MetArtArchive', 'client', 'js', 'app.js');
  let code = fs.readFileSync(p, 'utf8');
  if (!code.includes('openPerformerCvModal')) {
    const target = 'onclick="syncModelMetadata(\'${data.slug}\')"';
    const match = code.match(/<button class="btn-secondary" id="btn-sync-model"[\s\S]*?<\/button>/);
    if (match) {
      const btn = `${match[0]}\n          <button class="btn-secondary btn-cv-studio" onclick="openPerformerCvModal('\${data.slug}')" title="Generate MetArt Artiste Portfolio & CV">\n            <span>📄</span>\n            <span>Artiste CV / Portfolio</span>\n          </button>`;
      code = code.replace(match[0], btn);
      fs.writeFileSync(p, code, 'utf8');
      console.log('[MetArtArchive] Injected Artiste CV button');
    }
  } else {
    console.log('[MetArtArchive] Already has CV button');
  }
} catch (e) {
  console.warn('[MetArtArchive] Error:', e.message);
}

// 3. Girlsway
try {
  const p = path.join(BASE, 'Girlsway', 'client', 'js', 'app.js');
  let code = fs.readFileSync(p, 'utf8');
  if (!code.includes('openPerformerCvModal')) {
    const target = '<div class="performer-actions">';
    const btn = `${target}\n              <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerCvModal('\${model.slug}')" title="Generate Girlsway Starlet Talent CV & Comp Card">\n                📄 Starlet CV / Comp Card\n              </button>`;
    code = code.replace(target, btn);
    fs.writeFileSync(p, code, 'utf8');
    console.log('[Girlsway] Injected Starlet CV button');
  } else {
    console.log('[Girlsway] Already has CV button');
  }
} catch (e) {
  console.warn('[Girlsway] Error:', e.message);
}

// 4. WeLiveTogether
try {
  const p = path.join(BASE, 'WeLiveTogether', 'client', 'js', 'app.js');
  let code = fs.readFileSync(p, 'utf8');
  if (!code.includes('openPerformerCvModal')) {
    const target = '<div class="performer-cta-group">';
    const btn = `${target}\n            <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerCvModal('\${roommate.slug}')" title="Generate Roommate Talent CV, Comp Card & Print Dossier">\n              📄 Roommate CV / Comp Card\n            </button>`;
    code = code.replace(target, btn);
    fs.writeFileSync(p, code, 'utf8');
    console.log('[WeLiveTogether] Injected Roommate CV button');
  } else {
    console.log('[WeLiveTogether] Already has CV button');
  }
} catch (e) {
  console.warn('[WeLiveTogether] Error:', e.message);
}

// 5. PenthouseArchive
try {
  const p = path.join(BASE, 'PenthouseArchive', 'client', 'js', 'app.js');
  let code = fs.readFileSync(p, 'utf8');
  if (!code.includes('openPerformerCvModal')) {
    const target = '<div class="performer-Sibling-nav">';
    const btn = `${target}\n        <button type="button" class="btn btn-secondary btn-cv-studio" style="padding: 0.45rem 0.95rem; font-size: 0.78rem;" onclick="openPerformerCvModal('\${pet.slug}')" title="Generate Penthouse Pet Talent CV, Comp Card & Print Dossier">\n          📄 Pet CV / Comp Card\n        </button>`;
    code = code.replace(target, btn);
    fs.writeFileSync(p, code, 'utf8');
    console.log('[PenthouseArchive] Injected Pet CV button');
  } else {
    console.log('[PenthouseArchive] Already has CV button');
  }
} catch (e) {
  console.warn('[PenthouseArchive] Error:', e.message);
}

// 6. CinemaVault
try {
  const p = path.join(BASE, 'CinemaVault', 'client', 'js', 'app.js');
  let code = fs.readFileSync(p, 'utf8');
  if (!code.includes('openPerformerCvModal')) {
    const target = 'openBoxArt(\'${featured.slug}\')">3D Box Art</button>';
    if (code.includes(target)) {
      const btn = `${target}\n          <button type="button" class="btn btn-secondary btn-cv-studio" onclick="openPerformerCvModal('\${castMember?.slug || slug}')" title="Generate Star Talent CV & Filmography Dossier">\n            📄 Star CV / Filmography\n          </button>`;
      code = code.replace(target, btn);
      fs.writeFileSync(p, code, 'utf8');
      console.log('[CinemaVault] Injected Star CV button');
    }
  } else {
    console.log('[CinemaVault] Already has CV button');
  }
} catch (e) {
  console.warn('[CinemaVault] Error:', e.message);
}

// 7. GiveMePink
try {
  const htmlPath = path.join(BASE, 'GiveMePink', 'client', 'index.html');
  let html = fs.readFileSync(htmlPath, 'utf8');
  if (!html.includes('openPerformerCvModal')) {
    const target = '<div class="prof-actions">';
    const btn = `${target}\n            <button type="button" class="settings-btn-secondary btn-cv-studio" onclick="openPerformerCvModal(currentPerformerProfile?.slug || currentPerformerProfile?.id)" title="Generate Performer Talent CV & Comp Card" style="padding:10px 16px; font-size:12px; font-weight:700; border-radius:8px; cursor:pointer;">\n              📄 Performer CV / Comp Card\n            </button>`;
    html = html.replace(target, btn);
    fs.writeFileSync(htmlPath, html, 'utf8');
    console.log('[GiveMePink] Injected Performer CV button into index.html');
  } else {
    console.log('[GiveMePink] Already has CV button in index.html');
  }
} catch (e) {
  console.warn('[GiveMePink] Error:', e.message);
}

console.log('\n=== WIRING COMPLETE! ===');
