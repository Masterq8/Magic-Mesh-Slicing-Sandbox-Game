@echo off
setlocal
set "PORT=5173"
set "FOUND="

for /f "tokens=5" %%P in ('netstat -ano ^| findstr /R /C:":%PORT% .*LISTENING"') do (
    set "FOUND=1"
    taskkill /F /T /PID %%P >nul 2>&1
)

if not defined FOUND (
    echo Dev server is not running.
    pause
    exit /b 0
)

echo Dev server stopped.
pause
