@echo off
title Stop DigitalDesire Server
cd /d "%~dp0"
echo Stopping DigitalDesire server...
node scripts/stop_server.js
echo Done.
timeout /t 2 /nobreak >nul
