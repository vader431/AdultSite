@echo off
title Stop TwistysArchive Server
cd /d "%~dp0"
echo ======================================================
echo       TWISTYS ARCHIVE - Stopping Website Server       
echo ======================================================
echo.
node scripts/stop_server.js
echo.
echo TwistysArchive has been completely stopped.
timeout /t 2 >nul
