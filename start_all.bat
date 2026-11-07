@echo off
title Studio Sites Ecosystem - Master Spawner
cd /d "%~dp0"
echo ======================================================
echo    STUDIO SITES VAULTS - Starting All 9 Portals
echo ======================================================
echo.
node scripts\start_all.js
pause

