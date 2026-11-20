---
name: studiosites-cross-studio-bridge
description: >-
  Manage cross-studio performer federation, biometric indexing, and universal navigation across
  the 9 StudioSites vaults and 20 SinglePerformers solo portals. Use when auditing cross-vault
  appearances, updating ecosystem bar hotkeys, or querying biometric comparison endpoints.
---

# StudioSites Cross-Studio Ecosystem Bridge Skill

This skill governs performer federation, cross-vault filmography deep-linking, unified biometric comparison, and the shared ecosystem navigation bar.

## 1. Ecosystem Topology

StudioSites links 9 core studio vaults with 20 standalone SinglePerformers portals:

```text
StudioSites Hub (localhost:80 / hub.localhost)
 ├── Port 3000: InTheCrack (ITC)
 ├── Port 3001: DigitalDesire (DD)
 ├── Port 3002: MetArt Archive (MetArt)
 ├── Port 3003: Twistys Archive (Twistys)
 ├── Port 3004: GiveMePink
 ├── Port 3005: Girlsway
 ├── Port 3006: CinemaVault
 ├── Port 3007: WeLiveTogether
 ├── Port 3010: Penthouse Archive
 └── Port 3099+: SinglePerformers Solo Portals (20 Dedicated Model Archives)
```

---

## 2. Shared Ecosystem Bridge Endpoints

Implemented in `scripts/ecosystem_bridge.js` and mounted into every studio's Express server:

### A. Studio Registry & Live Status
`GET /api/ecosystem/studios`
- Returns array of all 9 studios and 20 solo portals.
- Probes TCP port reachability on localhost.
- Queries each vault's SQLite database synchronously (`DatabaseSync`) for release and performer counts.

### B. Performer Cross-Studio Filmography
`GET /api/cross-studio/performer/:slug`
- Resolves performer appearance across all 9 databases using alias normalization and slug matching.
- Returns list of matching releases with deep links (e.g. `http://localhost:3002/#/models/clara-morgane`).
- Detects if the performer has a dedicated SinglePerformers portal and returns its deep link.

### C. Biometric Performer Roster
`GET /api/cross-studio/performers-index`
- Returns unified index of performers with measurements, eye color, hair color, height, tattoos, and piercings.
- Used by client-side biometric comparison drawers to render side-by-side silhouette analysis.

---

## 3. Universal Navigation Bar (`scripts/ecosystem_bar.js`)

Injected dynamically into the client HTML:
- **Sticky Quick-Switcher Dock:** Floating dock displaying studio badges with active port status dots (green = online, red = offline).
- **Cross-Studio Performer Badges:** Shows pill badges on model profile cards indicating appearances in other studios (e.g. `[MetArt: 12] [Twistys: 5]`).
- **Unified Global Hotkeys:**
  - `M`: Toggle universal studio switcher overlay.
  - `H`: Navigate to current studio home.
  - `R` / `C`: Trigger random scene discovery.
  - `F`: Focus main search input.
  - `T`: Toggle biometric comparison drawer.
  - `,` / `<`: Toggle cinema app mini-player view.

---

## 4. Verification & Testing

Verify cross-studio bridge endpoints across running studios:
```bash
# Verify studio port status and counts
curl -s http://localhost:3000/api/ecosystem/studios | jq .

# Verify performer cross-studio resolution
curl -s http://localhost:3000/api/cross-studio/performer/aleta-ocean | jq .
```
