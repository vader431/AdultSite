@echo off
title Stop GiveMePink Server
cd /d "%~dp0"
node scripts/stop_server.js
timeout /t 2 >nul
