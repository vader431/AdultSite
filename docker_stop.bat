@echo off
title StudioSites Docker Ecosystem Shutdown
echo ==============================================================================
echo   StudioSites Archive Ecosystem -- Multi-Container Shutdown
echo ==============================================================================
echo Stopping all running StudioSites containers...
docker compose down
echo.
echo All studio containers and reverse proxy stopped cleanly.
echo ==============================================================================
pause

