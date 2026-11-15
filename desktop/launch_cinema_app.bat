@echo off
setlocal
cd /d "%~dp0\.."

echo Checking studio server status...
powershell -Command "try { $t=New-Object System.Net.Sockets.TcpClient('127.0.0.1',3000); $t.Close(); exit 0 } catch { exit 1 }"
if %ERRORLEVEL% NEQ 0 (
    echo Starting 9 Studio Vaults in background...
    start "" /b node scripts\start_all.js
    timeout /t 2 /nobreak >nul
)

set EDGE_EXE=
if exist "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" set EDGE_EXE=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe
if exist "C:\Program Files\Microsoft\Edge\Application\msedge.exe" set EDGE_EXE=C:\Program Files\Microsoft\Edge\Application\msedge.exe

if defined EDGE_EXE (
    start "" "%EDGE_EXE%" --app="http://localhost:3000" --window-size=1600,1000 --start-maximized
    exit /b 0
)

start http://localhost:3000
exit /b 0
