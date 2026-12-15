@echo off
REM ---------------------------------------------------------------------------
REM Double-click launcher for Windows.
REM Starts the FastAPI backend and the Vite dev server, then opens the page
REM once both answer. Safe with spaces in the project path (every path below is
REM quoted, and "start /D" sets each window's working directory).
REM ---------------------------------------------------------------------------
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js was not found on PATH. Install Node 18 or newer from https://nodejs.org
  echo and run this file again.
  echo.
  pause
  exit /b 1
)

if not exist "%~dp0backend\run-api.bat" (
  echo Could not find "%~dp0backend\run-api.bat". Run this file from inside the project folder.
  pause
  exit /b 1
)

if not exist "%~dp0frontend\node_modules" (
  echo First run: installing web dependencies...
  pushd "%~dp0frontend"
  call npm.cmd install
  if errorlevel 1 (
    echo.
    echo npm install failed. Scroll up for the reason, then run this file again.
    popd
    pause
    exit /b 1
  )
  popd
)

echo Starting the API on http://127.0.0.1:8000 ...
start "ZYROX API" /D "%~dp0backend" cmd /k run-api.bat

echo Starting the web server on http://127.0.0.1:5173 ...
start "ZYROX Web" /D "%~dp0frontend" cmd /k npm.cmd run dev

echo Waiting for both to answer, then opening the page...
node "%~dp0scripts\open-preview.mjs"
if errorlevel 1 (
  echo.
  echo The page was not opened. Check the two windows titled "ZYROX API" and
  echo "ZYROX Web" for the error, fix it, then run this file again.
  echo.
  pause
)
endlocal
