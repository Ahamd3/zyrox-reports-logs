@echo off
REM ---------------------------------------------------------------------------
REM LAN launcher for Windows: same as dev.cmd, but it also prints this machine's
REM address on the local network so a phone on the same Wi-Fi can open the page.
REM
REM Vite now listens on every interface and the API on 0.0.0.0, so nothing else
REM has to be configured. dev.cmd is still the local-only launcher.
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

set "LAN_IP="
for /f "delims=" %%i in ('node "%~dp0scripts\lan-url.mjs" 2^>nul') do set "LAN_IP=%%i"
if not defined LAN_IP set "LAN_IP=127.0.0.1"

set "LAN_URL=http://%LAN_IP%:5173"
set "LAN_API=http://%LAN_IP%:8000"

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

echo.
echo ============================================================
echo   Phone (same Wi-Fi):  %LAN_URL%
echo   API from the phone:  %LAN_API%
echo ============================================================
echo.
if "%LAN_IP%"=="127.0.0.1" (
  echo NOTE: no LAN address was detected, so the link above is local only.
  echo Run "ipconfig", look for "IPv4 Address" under your Wi-Fi adapter, and
  echo open http://that-address:5173 on the phone instead.
  echo.
)
echo First time only: Windows Defender Firewall asks about Node.js and Python.
echo Tick "Private networks" and click Allow. If you clicked Cancel, the phone
echo cannot reach the laptop until you allow it in the firewall settings.
echo.

echo Starting the API on %LAN_API% (all interfaces) ...
start "ZYROX API" /D "%~dp0backend" cmd /k run-api.bat

echo Starting the web server on %LAN_URL% ...
start "ZYROX Web" /D "%~dp0frontend" cmd /k npm.cmd run dev

echo Waiting for both to answer, then opening the page...
set "ZYROX_API_URL=%LAN_API%"
set "ZYROX_WEB_URL=%LAN_URL%/reports"
node "%~dp0scripts\open-preview.mjs"
if errorlevel 1 (
  echo.
  echo The page was not opened. Check the two windows titled "ZYROX API" and
  echo "ZYROX Web" for the error, fix it, then run this file again.
  echo.
  pause
)
endlocal
