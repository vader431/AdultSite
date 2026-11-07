@echo off
title GiveMePink Server - Port 3004
cd /d "%~dp0"
node scripts/start_server.js --open
pause
