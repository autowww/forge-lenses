#!/usr/bin/env bash
# Update the Lenses gateway on Mercury. Public URL is the Mercury tunnel.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
exec "$ROOT/scripts/deploy-lenses-gateway-mercury.sh"
