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
| `desktop/tray_agent.ps1` | Windows Forms `NotifyIcon` background service host & menu | PowerShell (STA mode) |
| `desktop/run_tray_silent.vbs` | Headless wrapper for the Tray Agent | `wscript.exe` (Style `0`) |
| `desktop/launch_cinema_app.bat` | Borderless cinema window launcher via Chromium/Edge | Batch / Shell |
| `desktop/launch_cinema_app_silent.vbs` | Headless launcher for the cinema app | `wscript.exe` (Style `0`) |
| `desktop/create_shortcuts.ps1` | Creates Windows Desktop `.lnk` shortcuts | PowerShell / COM |
| `desktop/assets/icon.ico` | High-resolution multi-size application icon (16px - 256px) | Binary Asset |

---

## 1. Silent Background Execution Invariant

**CRITICAL RULE:** Windows background scripts, system tray hosts, and desktop shortcuts must **NEVER** flash or leave open an unsightly black console/cmd prompt window.

All background execution must route through a VBScript wrapper with execution style `0`:
```vbscript
' desktop/run_tray_silent.vbs
Set WshShell = CreateObject("WScript.Shell")
WshShell.Run "powershell.exe -ExecutionPolicy Bypass -NoProfile -WindowStyle Hidden -File ""...desktop\tray_agent.ps1""", 0, False
```

Invocation commands:
```bash
# Launch silent tray manager
npm run desktop
# or directly:
wscript.exe desktop/run_tray_silent.vbs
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
