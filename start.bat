@echo off
title Studio Archive Server
cd /d "%~dp0"
echo ======================================================
echo          STUDIO ARCHIVE - Local Media Vault           
echo ======================================================
echo Starting server on http://localhost:3000...
echo (Any lingering or overlapping instance will be cleared automatically)
echo.

node scripts/stop_server.js
timeout /t 1 /nobreak >nul
start http://localhost:3000
node server/app.js

if errorlevel 1 (
    echo.
    echo Server stopped or exited with error.
    pause
)
