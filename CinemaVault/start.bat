@echo off
title CinemaVault Theatrical Server - Port 3006
cd /d "%~dp0"
echo ========================================================
echo   Starting CinemaVault Theatrical Archive on port 3006...
echo ========================================================
node scripts/start_server.js --open
pause
