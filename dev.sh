#!/usr/bin/env sh
# Starts the API and the web server, then opens the page once both answer.
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js was not found on PATH. Install Node 18 or newer from https://nodejs.org" >&2
  exit 1
fi

echo "Starting the API on http://127.0.0.1:8000 ..."
( cd backend && ./run-api.sh ) &

if [ ! -d frontend/node_modules ]; then
  echo "First run: installing web dependencies..."
  ( cd frontend && npm install )
fi

echo "Starting the web server on http://127.0.0.1:5173 ..."
( cd frontend && npm run dev ) &

node scripts/open-preview.mjs
