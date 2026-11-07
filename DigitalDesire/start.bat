@echo off
title DigitalDesire Archive Server
cd /d "%~dp0"
echo ======================================================
echo       DIGITALDESIRE - Editorial Glamour Archive           
echo ======================================================
echo Starting server on http://localhost:3001...
echo (Any lingering instance on port 3001 will be cleared automatically)
echo.

node scripts/stop_server.js
timeout /t 1 /nobreak >nul
start http://localhost:3001
node server/app.js

if errorlevel 1 (
    echo.
    echo Server stopped or exited with error.
    pause
)
