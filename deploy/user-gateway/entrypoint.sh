#!/bin/sh
set -eu
PYTHONPATH="${PYTHONPATH:-/opt/forge-lenses}"
export LENSES_WORKSPACE_ROOT="${LENSES_WORKSPACE_ROOT:-/workspace}"
python3 /opt/forge-lenses/deploy/user-gateway/profile_sidecar.py &
exec python3 -m lenses --host 0.0.0.0 --port 8080 --bind-all-interfaces --workspace-root "$LENSES_WORKSPACE_ROOT"