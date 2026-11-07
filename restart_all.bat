@echo off
title Studio Sites Ecosystem - Restart
cd /d "%~dp0"
call stop_all.bat
timeout /t 1 /nobreak >nul
call start_all.bat

