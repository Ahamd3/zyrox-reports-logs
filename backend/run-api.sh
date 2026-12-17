#!/usr/bin/env sh
# Start the API on http://127.0.0.1:8000  (docs at /docs)
# It listens on 0.0.0.0, so a phone on the same Wi-Fi can reach it too.
# Same steps as run-api.bat, with the same fail-fast checks.
set -e
cd "$(dirname "$0")"

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 was not found on PATH. Install Python 3.11 or newer." >&2
  exit 1
fi

if [ ! -x .venv/bin/python ]; then
  echo "Creating the Python virtual environment..."
  python3 -m venv .venv
fi

PY="$(pwd)/.venv/bin/python"

echo "Installing backend dependencies..."
"$PY" -m pip install -q --upgrade pip
"$PY" -m pip install -q -r requirements.txt

[ -f .env ] || cp .env.example .env

echo "Preparing the database..."
"$PY" -m alembic upgrade head
"$PY" -m app.seed

echo
echo "API ready:  http://127.0.0.1:8000      docs: http://127.0.0.1:8000/docs"
echo "On the local network it answers on port 8000 of this machine's address too."
echo "Leave this terminal open. Press Ctrl+C to stop the API."
echo
exec "$PY" -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
