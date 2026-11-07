@echo off
title Finalize AdultSite Move into StudioSites
cd /d "%~dp0"
echo Completing physical move of AdultSite into StudioSites\AdultSite...
if exist "%~dp0AdultSite" (
  fsutil reparsepoint query "%~dp0AdultSite" >nul 2>&1
  if %errorlevel% equ 0 (
    rmdir "%~dp0AdultSite"
  )
)
if exist "C:\Users\User\Desktop\AdultSite\node_modules" (
  fsutil reparsepoint query "C:\Users\User\Desktop\AdultSite\node_modules" >nul 2>&1
  if %errorlevel% equ 0 (
    rmdir "C:\Users\User\Desktop\AdultSite\node_modules"
  )
)
if exist "C:\Users\User\Desktop\AdultSite" (
  move "C:\Users\User\Desktop\AdultSite" "%~dp0AdultSite"
  echo AdultSite moved cleanly into StudioSites\AdultSite (sharing StudioSites\node_modules)!
) else (
  echo AdultSite is already inside StudioSites\AdultSite.
)
pause
