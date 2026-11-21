@echo off
title StudioSites Local Desktop Installer Builder
cd /d "%~dp0"
powershell.exe -ExecutionPolicy Bypass -NoProfile -File "%~dp0desktop\build_installers_local.ps1" %*
echo.
pause
