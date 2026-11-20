---
name: studiosites-orchestrator
description: >-
  Manage, audit, and propagate updates across the 9 StudioSites portals (ports 3000-3010).
  Use when starting/stopping all servers, verifying syntax and release parity, propagating client/server
  modules across studios, or maintaining Express route ordering invariants.
---

# StudioSites Ecosystem Orchestrator Skill

This skill governs multi-studio orchestration, ecosystem parity auditing, and architectural invariants across all 9 studio portals.

## Studio Port & Vault Code Directory

| Studio Folder | Port | Vault Code | Branding / Theme |
| :--- | :--- | :--- | :--- |
| `AdultSite` | `3000` | `ITC` | InTheCrack (Sets, Photo/Video) |
| `DigitalDesire` | `3001` | `DD` | DigitalDesire Cinema Vault |
| `MetArtArchive` | `3002` | `MET` | MetArt & MetArtX Atelier |
| `TwistysArchive` | `3003` | `TW` | Twistys Glamour & Awards |
| `GiveMePink` | `3004` | `GMP` | GiveMePink Cinema |
| `Girlsway` | `3005` | `GW` | Girlsway Romance Vault |
| `CinemaVault` | `3006` | `CV` | CinemaVault Theatrical Features |
| `WeLiveTogether` | `3007` | `WLT` | We Live Together Reality Loft |
| `PenthouseArchive` | `3010` | `PH` | Penthouse Gold Pet Vault |

---

## Core Operational Runbooks

### 1. Full Ecosystem Health & Parity Audit
Before committing changes or landing ecosystem-wide updates, execute:
```bash
node scripts/audit_all.js
```
The audit verifies:
- JavaScript syntax check across all ~280 files (0 errors required).
- Release count, performer count, and parity across all active SQLite databases.
- Shared module resolution (`express`, `cors`, `onnxruntime-node`).

### 2. Multi-Studio Process Management
- **Start all 9 servers in background daemon mode:**
  ```bash
  node scripts/start_all.js
  ```
- **Stop all active studio processes (ports 3000-3010):**
  ```bash
  node scripts/stop_all.js
  ```
- **Verify status of specific endpoints:**
  ```bash
  node scripts/test_license_status.js
  node scripts/test_permalinks_status.js
  ```

### 3. Route Ordering Invariant (Express Server)
In any studio's `server/app.js`:
All custom routes, API endpoints, and bridges MUST precede the fallback SPA router:
```javascript
// 1. Core API & Configuration routes
app.use('/api/config', ...);
app.use('/api/license', ...);

// 2. MUST BE LAST: Fallback SPA router immediately before server.listen
app.use((req, res) => {
  if (req.path.startsWith('/api/') || ...) return res.status(404).send('Not found');
  res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});

const server = app.listen(PORT, HOST, () => ...);
```

---

### 4. Desktop Application & System Tray Operations
- **Launch Silent Tray Manager:**
  ```bash
  npm run desktop
  # or: wscript desktop/run_tray_silent.vbs
  ```
- **Launch Borderless Cinema Window:**
  ```bash
  npm run app
  # or: desktop/launch_cinema_app.bat
  ```
- **Generate / Refresh Desktop Shortcuts:**
  Places `StudioSites Cinema.lnk` and `StudioSites Tray Manager.lnk` on the user's Windows Desktop:
  ```bash
  npm run shortcuts
  # or: powershell -ExecutionPolicy Bypass -File desktop/create_shortcuts.ps1
  ```
- **Windows Startup Integration:**
  Managed via the tray icon context menu or placing `StudioSites Tray.lnk` in `shell:startup`.
