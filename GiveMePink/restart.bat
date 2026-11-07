@echo off
title Restart GiveMePink Server
cd /d "%~dp0"
node scripts/stop_server.js
timeout /t 1 >nul
node scripts/start_server.js --open
