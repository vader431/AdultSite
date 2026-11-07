@echo off
title Restart DigitalDesire Server
cd /d "%~dp0"
echo Restarting DigitalDesire server...
node scripts/stop_server.js
timeout /t 1 /nobreak >nul
start http://localhost:3001
node server/app.js
