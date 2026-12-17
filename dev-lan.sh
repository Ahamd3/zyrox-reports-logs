#!/usr/bin/env sh
# LAN launcher: same as dev.sh, but it prints this machine's address on the local
# network so a phone on the same Wi-Fi can open the page.
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js was not found on PATH. Install Node 18 or newer from https://nodejs.org" >&2
  exit 1
fi

if ! LAN_IP="$(node scripts/lan-url.mjs)"; then
  echo "No LAN address detected - run: ipconfig (Windows) or ip addr (Linux/macOS)" >&2
  LAN_IP="127.0.0.1"
fi

LAN_URL="http://$LAN_IP:5173"
LAN_API="http://$LAN_IP:8000"

echo
echo "============================================================"
echo "  Phone (same Wi-Fi):  $LAN_URL"
echo "  API from the phone:  $LAN_API"
echo "============================================================"
echo
echo "First time only: allow Node and Python through the firewall on private networks."
echo

echo "Starting the API on $LAN_API (all interfaces) ..."
( cd backend && ./run-api.sh ) &

if [ ! -d frontend/node_modules ]; then
  echo "First run: installing web dependencies..."
  ( cd frontend && npm install )
fi

echo "Starting the web server on $LAN_URL ..."
( cd frontend && npm run dev ) &

ZYROX_API_URL="$LAN_API" ZYROX_WEB_URL="$LAN_URL/reports" node scripts/open-preview.mjs
