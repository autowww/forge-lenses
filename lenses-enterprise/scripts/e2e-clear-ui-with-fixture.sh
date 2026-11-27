#!/usr/bin/env bash
# Run Lenses Studio on a disposable copy of the clear UI fixture workspace, with a fake Fleet beside it.
#
# Meant to run as a transient user service, so it survives the agent's shell and is stopped explicitly:
#
#   systemd-run --user --unit=fl-clear-ui-fixture --collect \
#     --working-directory="$REPO" "$REPO/lenses-enterprise/scripts/e2e-clear-ui-with-fixture.sh"
#   systemctl --user is-active fl-clear-ui-fixture.service
#   journalctl --user -u fl-clear-ui-fixture.service -n 40 --no-pager
#   systemctl --user stop fl-clear-ui-fixture.service
#
# ($REPO is the forge-lenses checkout.) It never builds the Studio bundle and never touches the real
# workspace: everything lives in a mktemp directory that is removed on exit.
set -euo pipefail

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'
  exit 0
fi

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PORT="${E2E_CLEAR_UI_PORT:-17561}"
FLEET_PORT="${E2E_CLEAR_UI_FLEET_PORT:-17562}"
INFO_FILE="${E2E_CLEAR_UI_INFO:-${XDG_RUNTIME_DIR:-/tmp}/fl-clear-ui-fixture.json}"

# A fixed, minimal PATH. The openspec CLI must not be found: the fixture changes are judged by Lenses'
# file-check fallback, the same rule the unit tests pin, so both layers see the same columns.
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

[[ -f "$ROOT/lenses/static/studio/index.html" ]] || {
  echo "Studio bundle missing: run 'npm run build' in lenses-enterprise first (this script never builds)." >&2
  exit 1
}

TMP="$(mktemp -d -t fl-clear-ui-XXXXXX)"
WS="$TMP/ws"
FLEET_PID=""

cleanup() {
  [[ -n "$FLEET_PID" ]] && kill "$FLEET_PID" 2>/dev/null || true
  rm -f "$INFO_FILE"
  rm -rf "$TMP"
}
trap cleanup EXIT

python3 "$ROOT/tests/fixtures/clear_ui_workspace/build_workspace.py" --sessions "$WS" >/dev/null

python3 "$ROOT/tests/fixtures/clear_ui_workspace/bin/fake_fleet.py" --port "$FLEET_PORT" &
FLEET_PID=$!

printf '{"port": %s, "fleet_port": %s, "workspace": "%s"}\n' "$PORT" "$FLEET_PORT" "$WS" > "$INFO_FILE"

# The fixture Studio may only ever talk to the fake Fleet, whatever the operator's environment holds.
export LENSES_FLEET_URL="http://127.0.0.1:${FLEET_PORT}"
export LENSES_FLEET_TOKEN="fixture-token"
export LENSES_STICKERBOARD_PORT=0
export LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION="${LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION:-1}"
unset LENSES_ALLOW_ACTIONS LENSES_WORKSPACE_ROOT

cd "$ROOT"
# Foreground, not exec, so the EXIT trap removes the temporary workspace when the service stops.
python3 -m lenses --host 127.0.0.1 --port "$PORT" --workspace-root "$WS"
