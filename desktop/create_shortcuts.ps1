<#
.SYNOPSIS
    Creates Windows Desktop shortcuts for StudioSites Standalone Cinema App & Tray Manager
#>

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = (Resolve-Path "$scriptDir\..").Path
$desktopDir = [Environment]::GetFolderPath('Desktop')
$icoPath = "$scriptDir\assets\icon.ico"
$trayExePath = "$scriptDir\StudioSitesTray.exe"

$wsh = New-Object -ComObject WScript.Shell

# Resolve browser for direct native GUI app mode (0 console flash, no VBScript)
function Get-BrowserAppPath {
    $candidates = @(
        "$env:ProgramFiles (x86)\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
        "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
        "$env:ProgramFiles (x86)\Google\Chrome\Application\chrome.exe",
        "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
    )
    foreach ($cand in $candidates) {
        if (Test-Path $cand) { return $cand }
    }
    return "msedge.exe"
}

# 1. StudioSites Cinema (Standalone Native App Window)
$browserExe = Get-BrowserAppPath
$appLnkPath = Join-Path $desktopDir "StudioSites Cinema.lnk"
$appLnk = $wsh.CreateShortcut($appLnkPath)
$appLnk.TargetPath = $browserExe
$appLnk.Arguments = "--app=http://localhost:3000?client=desktop --window-size=1600,1000 --start-maximized --disable-features=TranslateUI --new-window"
$appLnk.WorkingDirectory = $rootDir
$appLnk.Description = "Launch StudioSites in Standalone Borderless Cinema App Window"
if (Test-Path $icoPath) {
    $appLnk.IconLocation = "$icoPath,0"
}
$appLnk.Save()
Write-Host "✓ Created Desktop Shortcut: $appLnkPath (Direct Native GUI: $browserExe)" -ForegroundColor Green

# 2. StudioSites Tray Manager (Native Compiled Launcher)
$trayLnkPath = Join-Path $desktopDir "StudioSites Tray Manager.lnk"
$trayLnk = $wsh.CreateShortcut($trayLnkPath)
$trayLnk.TargetPath = $trayExePath
$trayLnk.WorkingDirectory = $scriptDir
$trayLnk.Description = "Run StudioSites System Tray Controller (Monitor 9 Studios, Start/Stop/Audit)"
if (Test-Path $icoPath) {
    $trayLnk.IconLocation = "$icoPath,0"
}
$trayLnk.Save()
Write-Host "✓ Created Desktop Shortcut: $trayLnkPath (Native WinExe: $trayExePath)" -ForegroundColor Green

Write-Host "`n🎉 Desktop shortcuts successfully placed on your Windows Desktop!" -ForegroundColor Cyan
