const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const basePath = 'C:\\Users\\User\\Desktop';
const adultSitePath = path.join(basePath, 'AdultSite');

function getAgeGateBlock(studioName) {
  return `

---

## 🛡️ Age-Verification & Compliance Architecture

- [ ] **Universal 18+ Adult Age-Verification Gate Modal with Persistent Expiration Storage (\`client/js/age_gate.js\` & \`#ageGateModal\`)**:
  - **Aesthetic Glassmorphism Gating Overlay**: High-impact luxury dark backdrop (\`backdrop-filter: blur(20px)\`, \`rgba(0,0,0,0.88)\`) preventing background page interaction, disabling document scrolling, trapping keyboard focus (<kbd>Tab</kbd>, <kbd>Enter</kbd>), and shielding explicit media thumbnails/posters prior to positive consent.
  - **Dual-Action Compliance Controls**:
    - **Affirmative Entry**: Primary action \`[ I AM 18 OR OLDER — ENTER ARCHIVE ]\` confirming majority age and consent to view adult content.
    - **Safe Exit Redirect**: Secondary action \`[ EXIT / LEAVE ]\` immediately redirecting window location to a safe neutral search destination (e.g., \`https://www.google.com\` or \`https://duckduckgo.com\`).
    - **Optional Age Verification Picker**: Configurable Date-of-Birth / Year-of-Birth picker mode for jurisdictions or preferences requiring explicit age verification.
  - **Persistent Expiration Storage Architecture (\`localStorage\` + Fallback Cookie)**:
    - Serialized verification payload stored under key \`studio_age_verified\`: \`{ verified: true, verifiedAt: 1714000000000, expiresAt: 1716592000000, durationDays: 30, studio: "${studioName}" }\`.
    - Configurable Expiration TTL (Default 30 Days; selectable options for *Session-Only*, *24 Hours*, *7 Days*, *30 Days*, *90 Days*, or *Permanent / Device Remembered*).
    - Proactive expiration check on application boot: compares \`Date.now() > record.expiresAt\`; automatically wipes expired consent and re-activates the modal gate.
  - **Zero-Flicker Instant Blocking Pipeline**: Synchronous inline head-script check executed prior to first DOM paint to prevent momentary flash of adult thumbnails or video clips during initial page load.
  - **Settings Modal Integration (Display & Vault Preferences Tab)**:
    - Master toggle to enable/disable the Age-Verification Gate (for private offline single-user vaults vs shared LAN environments).
    - Expiration duration selector dropdown to adjust consent TTL.
    - 1-Click \`Reset Verification Status\` button to instantly revoke stored consent and test/preview the gate modal.
  - **Cross-Studio Shared Standard**: Reusable modular component deployable identically across all 9 studio vaults and the central StudioGateway portal hub.
`;
}

const gatewayBlock = `

---

## 🛡️ Age-Verification & Compliance Gateway Architecture

- [ ] **Universal 18+ Adult Age-Verification Gate Modal with Persistent Expiration Storage (\`html/js/age_gate.js\` & \`#ageGateModal\`)**:
  - **Unified Reverse Proxy Gating Overlay**: Gateway-wide luxury dark glassmorphism modal intercepting visitors across \`localhost\` and RFC 6761 \`*.localhost\` virtual hosts.
  - **Dual-Action Controls**: Affirmative \`[ I AM 18 OR OLDER — ENTER ARCHIVE ]\` vs neutral search engine redirect \`[ EXIT / LEAVE ]\`.
  - **Persistent Expiration Storage Architecture**: Shared root-domain cookie and \`localStorage\` caching consent timestamp across all 9 reverse-proxied studio vaults with configurable TTL (default 30 days).
  - **Settings & Master Portal Deck Integration**: Master toggle and consent revocation controls on the Studio Gateway launchpad dashboard.
`;

const desktopPortalBlock = `- [ ] **18+ Adult Age-Verification Desktop Guard & Expiration Storage**:
  - Embedded WebView2 modal gate overlay shielding vault previews and media playback until adulthood confirmation.
  - Native Tauri persistent store (\`tauri-plugin-store\`) persisting verification state with configurable TTL (default 30 days) across application launches.
  - Quick revocation and gate toggle in desktop app settings.
`;

// 1. Append to TODO_INTHETRACK.md
const itcPath = path.join(adultSitePath, 'TODO_INTHETRACK.md');
let itcContent = fs.readFileSync(itcPath, 'utf8');
if (!itcContent.includes('Age-Verification & Compliance Architecture')) {
  itcContent = itcContent.trimEnd() + getAgeGateBlock('InTheCrack');
  fs.writeFileSync(itcPath, itcContent, 'utf8');
  console.log('Updated AdultSite/TODO_INTHETRACK.md');
}

// 2. Studio definitions
const studioConfigs = [
  { repo: 'CinemaVault', studio: 'CinemaVault', targetFile: 'TODO.md', localCompanion: 'TODO_CINEMAVAULT.md' },
  { repo: 'DigitalDesire', studio: 'DigitalDesire', targetFile: 'TODO.md', localCompanion: 'TODO_DIGITALDESIRE.md', altFiles: ['TODO_DIGITALDESIRE.md'] },
  { repo: 'Girlsway', studio: 'Girlsway', targetFile: 'TODO.md', localCompanion: 'TODO_GIRLSWAY.md' },
  { repo: 'GiveMePink', studio: 'GiveMePink', targetFile: 'TODO.md', localCompanion: 'TODO_GIVEMEPINK.md', altFiles: ['TODO_GIVEMEPINK.md'] },
  { repo: 'MetArtArchive', studio: 'MetArt', targetFile: 'TODO_METART.md', localCompanion: 'TODO_METART.md', syncMasterRoadmap: true },
  { repo: 'PenthouseArchive', studio: 'Penthouse', targetFile: 'TODO.md', localCompanion: 'TODO_PENTHOUSE.md' },
  { repo: 'TwistysArchive', studio: 'Twistys', targetFile: 'TODO.md', localCompanion: 'TODO_TWISTYS.md', altFiles: ['TODO_TWISTYS.md'] },
  { repo: 'WeLiveTogether', studio: 'WeLiveTogether', targetFile: 'TODO.md', localCompanion: 'TODO_WELIVETOGETHER.md' },
  { repo: 'StudioGateway', studio: 'StudioGateway', targetFile: 'TODO.md', localCompanion: 'TODO_STUDIOPORTAL.md', customBlock: gatewayBlock },
  { repo: 'StudioPortalDesktop', studio: 'StudioPortal', targetFile: 'TODO.md', customDesktop: true }
];

for (const sc of studioConfigs) {
  const repoDir = path.join(basePath, sc.repo);
  if (!fs.existsSync(repoDir)) {
    console.warn(`Repo dir ${repoDir} not found, skipping.`);
    continue;
  }

  const block = sc.customBlock || getAgeGateBlock(sc.studio);

  if (sc.customDesktop) {
    const filePath = path.join(repoDir, 'TODO.md');
    let content = fs.readFileSync(filePath, 'utf8');
    if (!content.includes('Age-Verification Desktop Guard')) {
      content = content.trimEnd() + '\n' + desktopPortalBlock + '\n';
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Updated ${sc.repo}/TODO.md`);
    }
    continue;
  }

  // Update target file in studio repo
  const filePath = path.join(repoDir, sc.targetFile);
  let content = fs.readFileSync(filePath, 'utf8');
  if (!content.includes('Age-Verification & Compliance')) {
    content = content.trimEnd() + block;
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated ${sc.repo}/${sc.targetFile}`);
  }

  // Update alternative files in studio repo if present (e.g. TODO_DIGITALDESIRE.md in DigitalDesire)
  if (sc.altFiles) {
    for (const alt of sc.altFiles) {
      const altPath = path.join(repoDir, alt);
      if (fs.existsSync(altPath)) {
        let altContent = fs.readFileSync(altPath, 'utf8');
        if (!altContent.includes('Age-Verification & Compliance')) {
          altContent = altContent.trimEnd() + block;
          fs.writeFileSync(altPath, altContent, 'utf8');
          console.log(`Updated ${sc.repo}/${alt}`);
        }
      }
    }
  }

  // If MetArtArchive has Master Roadmap in TODO.md, sync it with AdultSite/TODO.md
  if (sc.syncMasterRoadmap) {
    const masterPath = path.join(adultSitePath, 'TODO.md');
    const destMasterPath = path.join(repoDir, 'TODO.md');
    fs.copyFileSync(masterPath, destMasterPath);
    console.log(`Synced master TODO.md -> ${sc.repo}/TODO.md`);
  }

  // Update local companion file in AdultSite
  if (sc.localCompanion) {
    const localCompPath = path.join(adultSitePath, sc.localCompanion);
    // Write the updated content from studio targetFile
    fs.writeFileSync(localCompPath, content, 'utf8');
    console.log(`Updated AdultSite/${sc.localCompanion}`);
  }
}

console.log('All TODOs updated successfully.');
