@echo off
title Studio Sites Ecosystem - Stopper
cd /d "%~dp0"
echo ======================================================
echo    STUDIO SITES VAULTS - Stopping All Portals
echo ======================================================
echo.
node scripts\stop_all.js
pause

