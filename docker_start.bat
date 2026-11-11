@echo off
title StudioSites Docker Ecosystem Launcher
echo ==============================================================================
echo   StudioSites Archive Ecosystem -- Multi-Container Launcher
echo ==============================================================================
echo Starting Nginx reverse proxy and all 9 studio microservices in background...
docker compose up -d
echo.
echo Active Containers:
docker compose ps
echo.
echo Gateway Hub: http://localhost
echo InTheCrack:  http://inthecrack.localhost
echo ==============================================================================
pause

