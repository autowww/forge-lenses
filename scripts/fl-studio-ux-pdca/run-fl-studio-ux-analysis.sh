#!/usr/bin/env bash
# Forge Lenses Studio UX improver — analysis-only (posts IMPLEMENT? jobs, no Cursor).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
KS_ANALYSIS=""

for candidate in \
  "$REPO_ROOT/../forgesdlc-kitchensink/tools/studio-ux-pdca/run-studio-ux-analysis.sh" \
  "$HOME/Code/forgesdlc-kitchensink/tools/studio-ux-pdca/run-studio-ux-analysis.sh"; do
  if [[ -f "$candidate" ]]; then
    KS_ANALYSIS="$candidate"
    break
  fi
done

[[ -n "$KS_ANALYSIS" ]] || { echo "KS run-studio-ux-analysis.sh not found" >&2; exit 1; }

BRIDGE_ENV="${FORGE_CURSOR_BRIDGE_ENV:-$HOME/Code/forge-cursor-bridge/.env}"
if [[ -f "$BRIDGE_ENV" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$BRIDGE_ENV"
  set +a
fi

export FL_STUDIO_BASE_URL="${FL_STUDIO_BASE_URL:-http://127.0.0.1:8080}"
export FM_STUDIO_BASE_URL="${FM_STUDIO_BASE_URL:-$FL_STUDIO_BASE_URL}"
export FM_STUDIO_UX_HOOKS_DIR="$SCRIPT_DIR"
export FM_STUDIO_UX_MATRIX_ROOM_ID="${FM_STUDIO_UX_MATRIX_ROOM_ID:-!XpWhlVkoxnjDQHvYlX:matrix.forgedc.net}"
export NOTIFY_PYTHON="${NOTIFY_PYTHON:-$HOME/Code/forge-cursor-bridge/.venv/bin/python3}"
export ASSESS_PYTHON="${ASSESS_PYTHON:-}"
if [[ -z "$ASSESS_PYTHON" ]]; then
  for candidate in \
    "$REPO_ROOT/.venv/bin/python" \
    "$HOME/Code/forge-market/.venv/bin/python" \
    "$HOME/Code/forge-cdp-manager/.venv/bin/python" \
    "$HOME/Code/forge-lcdl/.venv/bin/python"; do
    if [[ -x "$candidate" ]]; then
      ASSESS_PYTHON="$candidate"
      break
    fi
  done
fi
export ASSESS_PYTHON="${ASSESS_PYTHON:-python3}"
export CDP_URL="${CDP_URL:-http://127.0.0.1:9222}"
export FM_STUDIO_UX_CHATGPT_PROJECT="${FM_STUDIO_UX_CHATGPT_PROJECT-Forge Lenses}"
export FM_STUDIO_UX_MODE="${FM_STUDIO_UX_MODE:-auto}"
export SKIP_CURSOR_AGENT="${SKIP_CURSOR_AGENT:-1}"

if [[ "${1:-}" != "--dry-run" ]]; then
  if ! curl -fsS "${FL_STUDIO_BASE_URL}/api/workspace-state" >/dev/null 2>&1; then
    echo "Starting Forge Lenses…" >&2
    if [[ "${FM_STUDIO_UX_SKIP_RESTART:-0}" == "1" || "${FL_STUDIO_UX_SKIP_RESTART:-0}" == "1" ]]; then
      (
        cd "$REPO_ROOT"
        export PYTHONPATH="$REPO_ROOT"
        export LENSES_WORKSPACE_ROOT="${LENSES_WORKSPACE_ROOT:-$(cd "$REPO_ROOT/.." && pwd)}"
        exec python3 -m lenses --host 127.0.0.1 --port 8080
      ) >/dev/null 2>&1 &
    else
      bash "$REPO_ROOT/scripts/restart-lenses.sh" >/dev/null 2>&1 &
    fi
    for _i in $(seq 1 45); do
      if curl -fsS "${FL_STUDIO_BASE_URL}/api/workspace-state" >/dev/null 2>&1; then
        break
      fi
      sleep 1
    done
    curl -fsS "${FL_STUDIO_BASE_URL}/api/workspace-state" >/dev/null 2>&1 || {
      echo "Forge Lenses not healthy on ${FL_STUDIO_BASE_URL} after start" >&2
      exit 1
    }
  fi
fi

exec bash "$KS_ANALYSIS" "$REPO_ROOT" "scripts/fl-studio-ux-pdca/pages.manifest.yaml" --split-mode "$@"
