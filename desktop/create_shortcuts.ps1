<#
.SYNOPSIS
    Creates Windows Desktop shortcuts for StudioSites Standalone Cinema App & Tray Manager
#>

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = (Resolve-Path "$scriptDir\..").Path
$desktopDir = [Environment]::GetFolderPath('Desktop')
$icoPath = "$scriptDir\assets\icon.ico"

$wsh = New-Object -ComObject WScript.Shell

# 1. StudioSites Cinema (Standalone App Window)
$appLnkPath = Join-Path $desktopDir "StudioSites Cinema.lnk"
$appLnk = $wsh.CreateShortcut($appLnkPath)
$appLnk.TargetPath = "wscript.exe"
$appLnk.Arguments = "`"$scriptDir\launch_cinema_app_silent.vbs`""
$appLnk.WorkingDirectory = $rootDir
$appLnk.Description = "Launch StudioSites in Standalone Borderless Cinema App Window"
if (Test-Path $icoPath) {
    $appLnk.IconLocation = "$icoPath,0"
}
$appLnk.Save()
Write-Host "✓ Created Desktop Shortcut: $appLnkPath" -ForegroundColor Green

# 2. StudioSites Tray Manager (Background System Tray Controller)
$trayLnkPath = Join-Path $desktopDir "StudioSites Tray Manager.lnk"
$trayLnk = $wsh.CreateShortcut($trayLnkPath)
$trayLnk.TargetPath = "wscript.exe"
$trayLnk.Arguments = "`"$scriptDir\run_tray_silent.vbs`""
$trayLnk.WorkingDirectory = $rootDir
$trayLnk.Description = "Run StudioSites System Tray Controller (Monitor 9 Studios, Start/Stop/Audit)"
if (Test-Path $icoPath) {
    $trayLnk.IconLocation = "$icoPath,0"
}
$trayLnk.Save()
Write-Host "✓ Created Desktop Shortcut: $trayLnkPath" -ForegroundColor Green

Write-Host "`n🎉 Desktop shortcuts successfully placed on your Windows Desktop!" -ForegroundColor Cyan
