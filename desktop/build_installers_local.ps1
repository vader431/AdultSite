<#
.SYNOPSIS
    Interactive & CLI Local Installer Builder for StudioSites Desktop Apps (NSIS .exe & MSI .msi)
.EXAMPLE
    .\desktop\build_installers_local.ps1
    .\desktop\build_installers_local.ps1 -Studio itc
    .\desktop\build_installers_local.ps1 -All
#>

param(
    [string]$Studio = "",
    [switch]$All,
    [switch]$DebugBuild,
    [switch]$NoOpen
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = (Resolve-Path "$scriptDir\..").Path
Set-Location $rootDir

Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host "          STUDIOSITES LOCAL DESKTOP INSTALLER BUILDER (NSIS + MSI)          " -ForegroundColor Cyan
Write-Host "============================================================================" -ForegroundColor Cyan

# 1. Pre-flight toolchain checks
$nodeVer = (node -v 2>$null)
$cargoVer = (cargo --version 2>$null)
if (-not $nodeVer) {
    Write-Host "[ERROR] Node.js is not installed or not in PATH." -ForegroundColor Red
    exit 1
}
if (-not $cargoVer) {
    Write-Host "[ERROR] Rust / Cargo is not installed or not in PATH." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] Toolchain: Node $nodeVer | $cargoVer" -ForegroundColor Green

# Ensure root & desktop-apps dependencies are installed
if (-not (Test-Path "$rootDir\node_modules")) {
    Write-Host "[INFO] Installing root Node dependencies..." -ForegroundColor Yellow
    npm ci --omit=dev
}
if (-not (Test-Path "$rootDir\desktop-apps\node_modules")) {
    Write-Host "[INFO] Installing Tauri CLI dependencies in desktop-apps/..." -ForegroundColor Yellow
    Push-Location "$rootDir\desktop-apps"
    npm ci
    Pop-Location
}

# 2. Interactive selection if no CLI flags provided
if (-not $All -and [string]::IsNullOrWhiteSpace($Studio)) {
    Write-Host "`nSelect which Desktop App Installer(s) to build:" -ForegroundColor White
    Write-Host "  [0] ALL 10 Apps (Unified Hub + all 9 Studios)" -ForegroundColor Yellow
    Write-Host "  [1] hub            - StudioSites Cinema Hub (Unified)"
    Write-Host "  [2] itc            - InTheCrack Cinema"
    Write-Host "  [3] dd             - DigitalDesire Cinema"
    Write-Host "  [4] metart         - MetArt Atelier"
    Write-Host "  [5] twistys        - Twistys Archive"
    Write-Host "  [6] givemepink     - GiveMePink Vault"
    Write-Host "  [7] girlsway       - Girlsway Cinema"
    Write-Host "  [8] cinemavault    - CinemaVault Studio"
    Write-Host "  [9] welivetogether - WeLiveTogether Loft"
    Write-Host " [10] penthouse      - Penthouse Gold Archive"
    Write-Host ""

    $choice = Read-Host "Enter choice (0-10 or studio ID, default=1)"
    if ([string]::IsNullOrWhiteSpace($choice)) { $choice = "1" }

    switch ($choice.Trim().ToLower()) {
        "0"   { $All = $true }
        "all" { $All = $true }
        "1"   { $Studio = "hub" }
        "2"   { $Studio = "itc" }
        "3"   { $Studio = "dd" }
        "4"   { $Studio = "metart" }
        "5"   { $Studio = "twistys" }
        "6"   { $Studio = "givemepink" }
        "7"   { $Studio = "girlsway" }
        "8"   { $Studio = "cinemavault" }
        "9"   { $Studio = "welivetogether" }
        "10"  { $Studio = "penthouse" }
        default { $Studio = $choice.Trim().ToLower() }
    }

    if (-not $DebugBuild) {
        $modeChoice = Read-Host "Build profile: [R] Release (optimized, default) or [D] Debug (faster)?"
        if ($modeChoice -match "^[dD]") {
            $DebugBuild = $true
        }
    }
}

# 3. Build arguments & run scripts/build_desktop_apps.js
$nodeArgs = @("$rootDir\scripts\build_desktop_apps.js")
if ($All) {
    $nodeArgs += "--all"
} else {
    $nodeArgs += "--studio"
    $nodeArgs += $Studio
}
if ($DebugBuild) {
    $nodeArgs += "--debug"
}

Write-Host "`nStarting local installer build..." -ForegroundColor Cyan
& node @nodeArgs
if ($LASTEXITCODE -ne 0) {
    Write-Host "`n[ERROR] Installer build failed with exit code $LASTEXITCODE." -ForegroundColor Red
    exit $LASTEXITCODE
}

$outFolder = if ($All) { "$rootDir\dist\desktop" } else { "$rootDir\dist\desktop\$Studio" }
Write-Host "`n============================================================================" -ForegroundColor Green
Write-Host " INSTALLERS READY: $outFolder" -ForegroundColor Green
Write-Host "============================================================================" -ForegroundColor Green

if (-not $NoOpen -and (Test-Path $outFolder)) {
    Start-Process explorer.exe $outFolder
}
