@echo off
title MetArt Atelier Server - Port 3002
cd /d "%~dp0"
node scripts/start_server.js --open
pause
