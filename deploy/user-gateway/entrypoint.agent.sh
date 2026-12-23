#!/bin/sh
set -eu
export LENSES_WORKSPACE_ROOT="${LENSES_WORKSPACE_ROOT:-/workspace}"
exec python3 /opt/forge-sdlc-agent/profile_sidecar.py
