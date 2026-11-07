@echo off
title TwistysArchive Server - Port 3003
cd /d "%~dp0"
echo ======================================================
echo       TWISTYS ARCHIVE - Pop Glamour Studio Server     
echo ======================================================
echo.
node scripts/start_server.js --open
pause
