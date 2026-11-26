#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
export LENSES_STUDIO_UI=1
export LENSES_EXPERIMENTAL_BLUEPRINTS_WIZARD="${LENSES_EXPERIMENTAL_BLUEPRINTS_WIZARD:-1}"
"$SCRIPT_DIR/ensure-studio-bundle.sh"
exec ./node_modules/.bin/electron . --no-sandbox
