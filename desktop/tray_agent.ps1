<#
.SYNOPSIS
    StudioSites Windows System Tray Manager & Background Service Host
.DESCRIPTION
    Provides native taskbar tray monitoring, live port health status, one-click studio launching,
    standalone borderless cinema app launching, and startup management for StudioSites.
#>

param(
    [switch]$StartServersOnLaunch
)

# Ensure single instance
$mutexName = "StudioSites_TrayAgent_Mutex"
$mutex = New-Object System.Threading.Mutex($false, $mutexName)
if (-not $mutex.WaitOne(0, $false)) {
    [System.Windows.Forms.MessageBox]::Show("StudioSites Tray Manager is already running in the Windows notification area.", "StudioSites", [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Information)
    exit
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = (Resolve-Path "$scriptDir\..").Path
$icoPath = "$scriptDir\assets\icon.ico"

# Port & Studio Definitions
$studios = @(
    @{ Name = "InTheCrack"; Port = 3000; Icon = "🔥"; Code = "ITC"; Folder = "AdultSite" },
    @{ Name = "DigitalDesire"; Port = 3001; Icon = "💎"; Code = "DD"; Folder = "DigitalDesire" },
    @{ Name = "MetArt & MetArtX"; Port = 3002; Icon = "🏛️"; Code = "MET"; Folder = "MetArtArchive" },
    @{ Name = "Twistys Archive"; Port = 3003; Icon = "👑"; Code = "TW"; Folder = "TwistysArchive" },
    @{ Name = "GiveMePink"; Port = 3004; Icon = "🌸"; Code = "GMP"; Folder = "GiveMePink" },
    @{ Name = "Girlsway"; Port = 3005; Icon = "🌹"; Code = "GW"; Folder = "Girlsway" },
    @{ Name = "CinemaVault"; Port = 3006; Icon = "🎬"; Code = "CV"; Folder = "CinemaVault" },
    @{ Name = "We Live Together"; Port = 3007; Icon = "🏠"; Code = "WLT"; Folder = "WeLiveTogether" },
    @{ Name = "Penthouse Gold"; Port = 3010; Icon = "⭐"; Code = "PH"; Folder = "PenthouseArchive" }
)

# Startup shortcut path
$startupLnk = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup\StudioSites Tray.lnk"

# Function to check if a TCP port is active
function Test-StudioPort([int]$port) {
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $iar = $tcp.BeginConnect("127.0.0.1", $port, $null, $null)
        $wait = $iar.AsyncWaitHandle.WaitOne(120, $false)
        if (-not $wait) {
            $tcp.Close()
            return $false
        }
        $tcp.EndConnect($iar)
        $tcp.Close()
        return $true
    } catch {
        return $false
    }
}

# Function to launch URL in browser
function Open-StudioUrl([string]$url) {
    Start-Process $url
}

# Function to launch in Standalone Borderless App Mode (Edge/Chrome)
function Open-CinemaAppMode([string]$url = "http://localhost:3000") {
    $edgePath = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
    if (-not (Test-Path $edgePath)) {
        $edgePath = "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
    }

    if (Test-Path $edgePath) {
        Start-Process -FilePath $edgePath -ArgumentList "--app=`"$url`"", "--window-size=1600,1000", "--start-maximized"
    } else {
        Start-Process $url
    }
}

# Tray Icon Setup
$notifyIcon = New-Object System.Windows.Forms.NotifyIcon
if (Test-Path $icoPath) {
    $notifyIcon.Icon = New-Object System.Drawing.Icon($icoPath)
} else {
    $notifyIcon.Icon = [System.Drawing.SystemIcons]::Application
}
$notifyIcon.Text = "StudioSites Ecosystem (9 Vaults)"
$notifyIcon.Visible = $true

# Context Menu
$contextMenu = New-Object System.Windows.Forms.ContextMenuStrip

# Header
$headerItem = New-Object System.Windows.Forms.ToolStripMenuItem
$headerItem.Text = "👑 StudioSites Ecosystem (9 Vaults)"
$headerItem.Font = New-Object System.Drawing.Font($contextMenu.Font, [System.Drawing.FontStyle]::Bold)
$headerItem.Enabled = $false
$contextMenu.Items.Add($headerItem) | Out-Null
$contextMenu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator)) | Out-Null

# Studio Items Dictionary
$studioMenuItems = @{}
foreach ($s in $studios) {
    $item = New-Object System.Windows.Forms.ToolStripMenuItem
    $item.Text = "$($s.Icon) $($s.Name) (:$($s.Port))"
    $port = $s.Port
    $item.add_Click({
        Open-StudioUrl "http://localhost:$port"
    })
    $studioMenuItems[$s.Port] = $item
    $contextMenu.Items.Add($item) | Out-Null
}

$contextMenu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator)) | Out-Null

# Keygen Console Item
$keygenItem = New-Object System.Windows.Forms.ToolStripMenuItem
$keygenItem.Text = "🔑 Studio Licensing Keygen (:3099)"
$keygenItem.add_Click({
    if (-not (Test-StudioPort 3099)) {
        $keygenBat = "C:\Users\User\Desktop\StudioLicensing\Start_Keygen_Studio.bat"
        if (Test-Path $keygenBat) {
            Start-Process -FilePath "cmd.exe" -ArgumentList "/c `"$keygenBat`"" -WindowStyle Hidden
            Start-Sleep -Milliseconds 800
        }
    }
    Open-StudioUrl "http://localhost:3099"
})
$contextMenu.Items.Add($keygenItem) | Out-Null

# Standalone Cinema App Window
$appModeItem = New-Object System.Windows.Forms.ToolStripMenuItem
$appModeItem.Text = "🖥️ Open Standalone Cinema App Window"
$appModeItem.Font = New-Object System.Drawing.Font($contextMenu.Font, [System.Drawing.FontStyle]::Bold)
$appModeItem.add_Click({
    # If port 3000 is not running, start all servers first
    if (-not (Test-StudioPort 3000)) {
        Start-Process -FilePath "node" -ArgumentList "$rootDir\scripts\start_all.js" -WorkingDirectory $rootDir -WindowStyle Hidden
        Start-Sleep -Seconds 2
    }
    Open-CinemaAppMode "http://localhost:3000"
})
$contextMenu.Items.Add($appModeItem) | Out-Null

$contextMenu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator)) | Out-Null

# Start All Studios
$startAllItem = New-Object System.Windows.Forms.ToolStripMenuItem
$startAllItem.Text = "⚡ Start All Studios (Ports 3000-3010)"
$startAllItem.add_Click({
    Start-Process -FilePath "node" -ArgumentList "$rootDir\scripts\start_all.js" -WorkingDirectory $rootDir -WindowStyle Hidden
    $notifyIcon.ShowBalloonTip(3000, "StudioSites Starting", "Launching all 9 studio portals in background...", [System.Windows.Forms.ToolTipIcon]::Info)
    Start-Sleep -Seconds 2
    Update-StudioStatus
})
$contextMenu.Items.Add($startAllItem) | Out-Null

# Stop All Studios
$stopAllItem = New-Object System.Windows.Forms.ToolStripMenuItem
$stopAllItem.Text = "🛑 Stop All Studios"
$stopAllItem.add_Click({
    Start-Process -FilePath "node" -ArgumentList "$rootDir\scripts\stop_all.js" -WorkingDirectory $rootDir -WindowStyle Hidden -Wait
    $notifyIcon.ShowBalloonTip(3000, "StudioSites Stopped", "All 9 studio portals have been stopped.", [System.Windows.Forms.ToolTipIcon]::Warning)
    Update-StudioStatus
})
$contextMenu.Items.Add($stopAllItem) | Out-Null

# Restart All Studios
$restartItem = New-Object System.Windows.Forms.ToolStripMenuItem
$restartItem.Text = "🔄 Restart All Studios"
$restartItem.add_Click({
    Start-Process -FilePath "node" -ArgumentList "$rootDir\scripts\stop_all.js" -WorkingDirectory $rootDir -WindowStyle Hidden -Wait
    Start-Process -FilePath "node" -ArgumentList "$rootDir\scripts\start_all.js" -WorkingDirectory $rootDir -WindowStyle Hidden
    $notifyIcon.ShowBalloonTip(3000, "StudioSites Restarted", "All 9 studio portals have been restarted.", [System.Windows.Forms.ToolTipIcon]::Info)
    Start-Sleep -Seconds 2
    Update-StudioStatus
})
$contextMenu.Items.Add($restartItem) | Out-Null

# Ecosystem Audit
$auditItem = New-Object System.Windows.Forms.ToolStripMenuItem
$auditItem.Text = "🔍 Run Ecosystem Audit"
$auditItem.add_Click({
    $p = Start-Process -FilePath "node" -ArgumentList "$rootDir\scripts\audit_all.js" -WorkingDirectory $rootDir -NoNewWindow -PassThru -Wait
    if ($p.ExitCode -eq 0) {
        $notifyIcon.ShowBalloonTip(4000, "Ecosystem Audit Passed", "All 279+ JS files verified with 0 errors across all 9 studios.", [System.Windows.Forms.ToolTipIcon]::Info)
    } else {
        $notifyIcon.ShowBalloonTip(4000, "Ecosystem Audit Issues", "One or more issues detected during audit. Check audit_all output.", [System.Windows.Forms.ToolTipIcon]::Error)
    }
})
$contextMenu.Items.Add($auditItem) | Out-Null

$contextMenu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator)) | Out-Null

# Startup Toggle
$startupItem = New-Object System.Windows.Forms.ToolStripMenuItem
$startupItem.Text = "📌 Run on Windows Startup"
$startupItem.CheckOnClick = $true
$startupItem.Checked = (Test-Path $startupLnk)
$startupItem.add_Click({
    $wsh = New-Object -ComObject WScript.Shell
    if ($startupItem.Checked) {
        $vbsPath = "$scriptDir\run_tray_silent.vbs"
        $shortcut = $wsh.CreateShortcut($startupLnk)
        $shortcut.TargetPath = "wscript.exe"
        $shortcut.Arguments = "`"$vbsPath`""
        $shortcut.WorkingDirectory = $rootDir
        if (Test-Path $icoPath) { $shortcut.IconLocation = $icoPath }
        $shortcut.Save()
        $notifyIcon.ShowBalloonTip(2500, "Startup Enabled", "StudioSites Tray will start automatically when Windows boots.", [System.Windows.Forms.ToolTipIcon]::Info)
    } else {
        if (Test-Path $startupLnk) { Remove-Item $startupLnk -Force }
        $notifyIcon.ShowBalloonTip(2500, "Startup Disabled", "Removed StudioSites Tray from Windows startup.", [System.Windows.Forms.ToolTipIcon]::Info)
    }
})
$contextMenu.Items.Add($startupItem) | Out-Null

# Exit
$exitItem = New-Object System.Windows.Forms.ToolStripMenuItem
$exitItem.Text = "✕ Exit Tray Manager"
$exitItem.add_Click({
    $timer.Stop()
    $notifyIcon.Visible = $false
    $notifyIcon.Dispose()
    $mutex.ReleaseMutex()
    [System.Windows.Forms.Application]::Exit()
})
$contextMenu.Items.Add($exitItem) | Out-Null

$notifyIcon.ContextMenuStrip = $contextMenu

# Double-click opens primary cinema window
$notifyIcon.add_DoubleClick({
    Open-CinemaAppMode "http://localhost:3000"
})

# Status updater function
function Update-StudioStatus {
    $activeCount = 0
    foreach ($s in $studios) {
        $isOnline = Test-StudioPort $s.Port
        $item = $studioMenuItems[$s.Port]
        if ($isOnline) {
            $activeCount++
            $item.Text = "🟢 $($s.Icon) $($s.Name) (:$($s.Port))"
        } else {
            $item.Text = "⚪ $($s.Icon) $($s.Name) (:$($s.Port))"
        }
    }

    $isKeygenOnline = Test-StudioPort 3099
    if ($isKeygenOnline) {
        $keygenItem.Text = "🟢 🔑 Studio Licensing Keygen (:3099)"
    } else {
        $keygenItem.Text = "⚪ 🔑 Studio Licensing Keygen (:3099)"
    }

    $notifyIcon.Text = "StudioSites: $activeCount of 9 Studios Online"
}

# Timer for periodic status refresh
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 5000
$timer.add_Tick({
    Update-StudioStatus
})
$timer.Start()

# Initial status update
Update-StudioStatus

if ($StartServersOnLaunch) {
    if (-not (Test-StudioPort 3000)) {
        Start-Process -FilePath "node" -ArgumentList "$rootDir\scripts\start_all.js" -WorkingDirectory $rootDir -WindowStyle Hidden
    }
}

# Initial welcome toast
$notifyIcon.ShowBalloonTip(3000, "StudioSites Active", "StudioSites Tray Manager is active in the taskbar notification area.", [System.Windows.Forms.ToolTipIcon]::Info)

# Windows Forms Application Loop
[System.Windows.Forms.Application]::Run()
