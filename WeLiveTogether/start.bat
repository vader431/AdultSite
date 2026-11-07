@echo off
title WeLiveTogether Loft Server - Port 3007
cd /d "%~dp0"
echo ========================================================
echo   Starting We Live Together Loft Archive on port 3007...
echo ========================================================
node scripts/start_server.js --open
pause
