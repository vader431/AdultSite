@echo off
title Restart TwistysArchive Server
cd /d "%~dp0"
node scripts/stop_server.js
timeout /t 1 /nobreak >nul
node scripts/start_server.js --open
