#!/usr/bin/env bash
# Build di prova (mai contro il database vero), avvio e test nel browser.
set -e
export NEXT_PUBLIC_SUPABASE_URL=http://supabase.test NEXT_PUBLIC_SUPABASE_ANON_KEY=test NEXT_TELEMETRY_DISABLED=1
npx next build >/dev/null
npx next start -p 3123 >/dev/null 2>&1 & S=$!
trap 'kill $S 2>/dev/null; pkill -f "next-server" 2>/dev/null || true' EXIT
for _ in $(seq 40); do curl -sf -o /dev/null localhost:3123 && break; sleep 0.5; done
APP_URL=http://localhost:3123 node tests/e2e.mjs
