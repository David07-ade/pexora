#!/usr/bin/env bash
# Puts Pexora online. Sends the database address to Vercel as an encrypted setting; it is never printed.
set -euo pipefail; cd "$(dirname "$0")"
npx vercel link --yes --project pexora >/dev/null
url=$(grep '^DATABASE_URL=' .env.local | cut -d= -f2-); [ -n "$url" ] || { echo "DATABASE_URL is missing from .env.local"; exit 1; }
npx vercel env ls production 2>/dev/null | grep -q DATABASE_URL || printf '%s' "$url" | npx vercel env add DATABASE_URL production --sensitive >/dev/null
npx vercel deploy --prod --yes
