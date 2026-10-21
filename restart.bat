@echo off
title Restart Studio Archive Server
cd /d "%~dp0"
echo ======================================================
echo      STUDIO ARCHIVE - Restarting Website Server       
echo ======================================================
echo.

node scripts/stop_server.js
timeout /t 1 /nobreak >nul
start http://localhost:3000
node server/app.js
