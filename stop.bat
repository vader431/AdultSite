@echo off
title Stop Studio Archive Server
cd /d "%~dp0"
echo ======================================================
echo       STUDIO ARCHIVE - Stopping Website Server        
echo ======================================================
echo.

node scripts/stop_server.js

echo.
echo Website server has been stopped and port 3000 is free.
echo Closing window in 3 seconds...
timeout /t 3 /nobreak >nul
