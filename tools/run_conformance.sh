#!/usr/bin/env bash
# Run the official Open Agentic Web conformance check (cognizant-ai-labs/agentic-web)
# against this site served on 127.0.0.1.
#
# Usage:
#   bash tools/run_conformance.sh
#   PORT=8090 CHROME=/path/to/chrome bash tools/run_conformance.sh
#   CONFORMANCE_OTARI_API_KEY=otk_... bash tools/run_conformance.sh   # also makes the one real model request
#
# Needs Node.js 22+, git, and Chrome/Chromium 120+ (or the CHROME variable).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-8080}"
WORK="${WORK:-${TMPDIR:-/tmp}/agentic-web-conformance}"
CHROME="${CHROME:-}"

if [ ! -d "$WORK/.git" ]; then
  git clone --depth 1 https://github.com/cognizant-ai-labs/agentic-web.git "$WORK"
fi

node "$ROOT/tools/agentify/scripts/serve_site.mjs" "$ROOT" --port "$PORT" --host 127.0.0.1 > "$WORK/serve.log" 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT
sleep 2

ARGS=( "$WORK/conformance/check_site.mjs" "http://127.0.0.1:$PORT/" "--local-site" )
if [ -n "$CHROME" ]; then
  ARGS+=( "--chrome" "$CHROME" )
fi
node "${ARGS[@]}"
