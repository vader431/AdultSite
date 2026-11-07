@echo off
title Penthouse Gold Server - Port 3010
cd /d "%~dp0"
echo ========================================================
echo   Starting Penthouse Gold Archive on port 3010...
echo ========================================================
node scripts/start_server.js --open
pause
