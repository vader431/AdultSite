@echo off
title Stop WeLiveTogether Server
cd /d "%~dp0"
echo Stopping WeLiveTogether server...
node scripts/stop_server.js
echo WeLiveTogether server stopped.
timeout /t 2 >nul
