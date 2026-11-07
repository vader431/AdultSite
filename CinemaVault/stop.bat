@echo off
title Stop CinemaVault Server
cd /d "%~dp0"
echo Stopping CinemaVault server...
node scripts/stop_server.js
echo CinemaVault server stopped.
timeout /t 2 >nul
