@echo off
setlocal
cd /d "%~dp0"

where node.exe >nul 2>&1
if errorlevel 1 (
    if exist "%USERPROFILE%\.trae-cn\sdks\versions\node\current\node.exe" (
        set "PATH=%USERPROFILE%\.trae-cn\sdks\versions\node\current;%PATH%"
    ) else (
        echo [ERROR] Node.js was not found.
        echo Install Node.js or add it to PATH, then run this file again.
        pause
        exit /b 1
    )
)

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm.cmd was not found in the Node.js directory.
    pause
    exit /b 1
)

if not exist "node_modules\" (
    echo First run: installing dependencies...
    call npm.cmd install
    if errorlevel 1 (
        echo [ERROR] Dependency installation failed.
        pause
        exit /b 1
    )
)

echo Starting dev server at http://127.0.0.1:5173
echo Keep this window open while using the game.
echo Open http://127.0.0.1:5173 in your browser.
echo To stop: run stop.bat or press Ctrl+C in this window.
echo.

call npm.cmd run dev

echo.
echo Dev server has stopped. If this was unexpected, see the messages above.
pause
