@echo off
title Stop MetArt Server
cd /d "%~dp0"
node scripts/stop_server.js
timeout /t 2 >nul
