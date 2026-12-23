#!/usr/bin/env bash
# Build forge-lenses-user:local (Lenses + in-container profile sidecar).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
GW="$(cd "$(dirname "$0")" && pwd)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -r "$ROOT/lenses" "$ROOT/requirements.txt" "$STAGE/"
cp "$GW/requirements-user-image.txt" "$GW/profile_sidecar.py" "$GW/entrypoint.sh" "$GW/Dockerfile" "$STAGE/"
docker build -t "${LENSES_USER_IMAGE:-forge-lenses-user:local}" "$STAGE"
echo "built ${LENSES_USER_IMAGE:-forge-lenses-user:local}"