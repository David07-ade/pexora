#!/usr/bin/env bash
# Builds and serves Pexora on port 4320 for the tests.
set -euo pipefail; cd "$(dirname "$0")"; powershell.exe -NoProfile -Command "Get-NetTCPConnection -LocalPort 4320 -State Listen -EA SilentlyContinue | % { Stop-Process -Id \$_.OwningProcess -Force }"
mkdir -p .data; npm run build > .data/build.log 2>&1 || { tail -25 .data/build.log; exit 1; }
(npx next start -p 4320 > .data/start.log 2>&1 &); for i in $(seq 1 30); do curl -s -o /dev/null http://localhost:4320 && break; sleep 1; done; echo serving
