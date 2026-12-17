@echo off
REM ---------------------------------------------------------------------------
REM Start the API on http://127.0.0.1:8000  (docs at /docs)
REM It listens on 0.0.0.0, so a phone on the same Wi-Fi can reach it too.
REM
REM Works from any current directory and from paths with spaces. Every step is
REM checked: if one fails the window stays open with the reason instead of
REM carrying on with a half-set-up environment.
REM ---------------------------------------------------------------------------
setlocal
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found on PATH. Install Python 3.11 or newer from
  echo https://www.python.org/downloads/windows/ and tick "Add python.exe to PATH".
  pause
  exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
  echo Creating the Python virtual environment...
  python -m venv .venv
  if errorlevel 1 goto :failed
)

set "PY=%~dp0.venv\Scripts\python.exe"

echo Installing backend dependencies...
"%PY%" -m pip install -q --upgrade pip
if errorlevel 1 goto :failed
"%PY%" -m pip install -q -r requirements.txt
if errorlevel 1 goto :failed

if not exist ".env" (
  copy /y ".env.example" ".env" >nul
  if errorlevel 1 goto :failed
)

echo Preparing the database...
"%PY%" -m alembic upgrade head
if errorlevel 1 goto :failed
"%PY%" -m app.seed
if errorlevel 1 goto :failed

echo.
echo API ready:  http://127.0.0.1:8000      docs: http://127.0.0.1:8000/docs
echo On the local network it answers on port 8000 of this machine's address too.
echo Leave this window open. Press Ctrl+C to stop the API.
echo.
"%PY%" -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
if errorlevel 1 goto :failed
goto :eof

:failed
echo.
echo Setup stopped: the step above failed. Fix it and run this file again.
echo.
pause
exit /b 1
