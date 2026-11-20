---
name: studiosites-desktop-cinema
description: >-
  Manage and troubleshoot the StudioSites Windows standalone desktop application, WinForms system
  tray manager, and desktop shortcuts. Use when configuring silent background execution, borderless
  cinema window flags, Windows Startup integration, or refreshing .lnk shortcuts.
---

# StudioSites Desktop Cinema & System Tray Skill

This skill details operational procedures, architecture standards, and debugging steps for the StudioSites native Windows standalone desktop experience.

## Component Overview

| File | Purpose | Execution Mode |
| :--- | :--- | :--- |
| `desktop/StudioSitesTray.exe` | Native compiled WinExe headless background service host | C# / .NET WinExe (0 console) |
| `desktop/src/StudioSitesLauncher.cs` | Source code for native headless launcher (`csc.exe /target:winexe`) | C# Source |
| `desktop/tray_agent.ps1` | Windows Forms `NotifyIcon` background service host & menu | PowerShell (STA mode) |
| `desktop/launch_cinema_app.bat` | Borderless cinema window launcher via Chromium/Edge | Batch / Shell |
| `desktop/create_shortcuts.ps1` | Creates Windows Desktop `.lnk` shortcuts to native GUI binaries | PowerShell / COM |
| `desktop/assets/icon.ico` | High-resolution multi-size application icon (16px - 256px) | Binary Asset |

---

## 1. Zero-Console-Flash & Zero-VBScript Invariant

**CRITICAL RULE:** Windows background scripts, system tray hosts, and desktop shortcuts must **NEVER** flash or leave open a console/cmd prompt window, and must **NEVER** rely on deprecated VBScript (`wscript.exe` / `cscript.exe`).

All background execution routes through native compiled WinExe binaries:
- `desktop/StudioSitesTray.exe` is compiled using the Windows built-in C# compiler (`C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /target:winexe /win32icon:desktop/assets/icon.ico /out:desktop/StudioSitesTray.exe desktop/src/StudioSitesLauncher.cs`).
- Because `/target:winexe` sets the PE header subsystem to GUI, the Windows kernel **never allocates a console window**, ensuring 0.00ms flash.
- The **StudioSites Cinema.lnk** shortcut directly targets the native browser binary (`msedge.exe`) with `--app="..."`, eliminating any intermediate wrapper script.

Invocation commands:
```bash
# Launch silent tray manager
npm run desktop
# or directly:
desktop\StudioSitesTray.exe
```

---

## 2. Standalone Borderless Cinema App Mode

The desktop viewer strips away all standard browser chrome (address bar, navigation buttons, bookmark bars, and tabs) to present an immersive, native media center window.

### Standard Launch Arguments (Microsoft Edge / Chromium)
```batch
msedge.exe --app="http://localhost:3000" --window-size=1600,1000 --start-maximized --disable-features=TranslateUI --new-window
```

If Microsoft Edge is unavailable, fall back to Google Chrome (`chrome.exe`) with identical flags.

```bash
# Launch cinema app window
npm run app
# or directly:
cmd.exe /c desktop\launch_cinema_app.bat
```

---

## 3. Windows System Tray Agent (`desktop/tray_agent.ps1`)

The tray agent is implemented using standard .NET Windows Forms (`System.Windows.Forms.NotifyIcon`) and `System.Drawing.Icon`:
- **Zero Overhead:** Consumes <15 MB RAM, eliminating the need for 300+ MB Electron runtimes.
- **Dynamic Port Probing:** Probes TCP ports `3000-3010` and `3099` to display real-time green/red health indicators for all 9 studio vaults.
- **Context Menu Actions:**
  - *Open Cinema Player (App Mode)*
  - *Open in Default Browser*
  - *Open Nginx Gateway Hub (`http://localhost`)*
  - *Studios Submenu:* Quick-launch any specific studio (InTheCrack, MetArt, Twistys, etc.)
  - *Service Controls:* Start All Servers (`scripts/start_all.js`), Stop All Servers (`scripts/stop_all.js`)
  - *Create / Refresh Desktop Shortcuts*
  - *Run at Windows Startup:* Toggles `.lnk` shortcut inside `shell:startup`
  - *Exit:* Gracefully disposes NotifyIcon and unhooks process.

---

## 4. Desktop Shortcut Management

To regenerate or fix shortcuts on `C:\Users\<User>\Desktop\`:
```bash
npm run shortcuts
# or:
powershell.exe -ExecutionPolicy Bypass -File desktop/create_shortcuts.ps1
```

Generates:
1. `StudioSites Cinema.lnk` -> Launches borderless cinema player with custom icon.
2. `StudioSites Tray Manager.lnk` -> Launches background system tray controller silently.
