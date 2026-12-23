#!/usr/bin/env bash
# Build the isolated Forge SDLC agent image (not the Lenses studio image).
set -euo pipefail
GW="$(cd "$(dirname "$0")" && pwd)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp "$GW/requirements-user-image.txt" "$GW/profile_sidecar.py" "$GW/entrypoint.agent.sh" "$GW/Dockerfile.agent" "$STAGE/"
docker build -f "$STAGE/Dockerfile.agent" -t "${FORGE_SDLC_AGENT_IMAGE:-forge-sdlc-agent:local}" "$STAGE"
echo "built ${FORGE_SDLC_AGENT_IMAGE:-forge-sdlc-agent:local}"
