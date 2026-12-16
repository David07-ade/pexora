#!/usr/bin/env bash
# Puts Pexora online. Sends the database address to Vercel as an encrypted setting; it is never printed.
set -euo pipefail; cd "$(dirname "$0")"
url=$(grep '^DATABASE_URL=' .env.local | cut -d= -f2-); [ -n "$url" ] || { echo "DATABASE_URL is missing from .env.local"; exit 1; }
echo "1/4 project"; npx vercel project add pexora >/dev/null 2>&1 || true   # already there is fine
npx vercel link --yes --project pexora >/dev/null 2>&1 || { echo "Couldn't link the pexora project"; exit 1; }
echo "2/4 database setting"; npx vercel env ls production 2>/dev/null | grep -q DATABASE_URL || printf '%s' "$url" | npx vercel env add DATABASE_URL --environment production --sensitive --yes >/dev/null 2>&1 || { echo "Couldn't save the database setting"; exit 1; }
echo "3/4 deploying, this takes a few minutes"; npx vercel deploy --prod --yes
echo "4/4 address"; npx vercel domains add pexora-app.vercel.app pexora || true
