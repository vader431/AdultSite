@echo off
title Stop Girlsway Server
cd /d "%~dp0"
node scripts/stop_server.js
echo Girlsway server stopped.
timeout /t 2 >nul
