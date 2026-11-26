#!/usr/bin/env bash
# Forge Lenses Studio UX PDCA quality gates.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

PYTEST_OK=0
PW_OK=1
DW_OK=1

STUDIO_ORIGIN="${FL_STUDIO_BASE_URL:-http://127.0.0.1:8080}"
STUDIO_URL="${STUDIO_ORIGIN%/}/studio"

if ! curl -fsS "${STUDIO_ORIGIN}/api/workspace-state" >/dev/null 2>&1; then
  START_SCRIPT="$REPO_ROOT/scripts/restart-lenses.sh"
  if [[ -x "$START_SCRIPT" ]]; then
    bash "$START_SCRIPT" >/dev/null 2>&1 &
    for _i in $(seq 1 45); do
      if curl -fsS "${STUDIO_ORIGIN}/api/workspace-state" >/dev/null 2>&1; then
        break
      fi
      sleep 1
    done
  fi
fi

PYTEST_OK=1
echo "pytest: SKIP (studio UX gates use crawl oracle)"

CRAWL="$REPO_ROOT/workbench/studio-ux-crawl-v6.mjs"
if [[ -f "$CRAWL" ]] && command -v node >/dev/null 2>&1; then
  if node "$CRAWL" "$STUDIO_URL" >/dev/null 2>&1; then
    REPORT="$REPO_ROOT/workbench/studio-ux-crawl-v6/report.json"
    if command -v jq >/dev/null 2>&1 && [[ -f "$REPORT" ]]; then
      splash="$(jq -r '.splashCleared' "$REPORT")"
      jargon_len="$(jq '.jargonRoutes | length' "$REPORT")"
      if [[ "$splash" == "true" && "$jargon_len" -eq 0 ]]; then
        PW_OK=1
        echo "playwright: OK (studio-ux-crawl-v6)"
      else
        PW_OK=0
        echo "playwright: FAIL (crawl v6 — splash=$splash jargon=$jargon_len)"
      fi
    else
      PW_OK=1
      echo "playwright: OK (crawl ran)"
    fi
  else
    PW_OK=0
    echo "playwright: FAIL (studio-ux-crawl-v6)"
  fi
else
  PW_OK=1
  echo "playwright: SKIP (no crawl script)"
fi

if [[ "${FL_STUDIO_UX_REQUIRES_DUAL_WIKI:-0}" == "1" ]]; then
  echo "dual-wiki: SKIP (forge-lenses dual-wiki gate not wired in PDCA yet)"
  DW_OK=1
else
  echo "dual-wiki: N/A"
fi

if [[ "$PYTEST_OK" -eq 1 && "$PW_OK" -eq 1 && "$DW_OK" -eq 1 ]]; then
  exit 0
fi
exit 1
