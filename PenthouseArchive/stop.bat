@echo off
title Stop Penthouse Server
cd /d "%~dp0"
echo Stopping Penthouse server...
node scripts/stop_server.js
echo Penthouse server stopped.
timeout /t 2 >nul
