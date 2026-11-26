#!/usr/bin/env bash
# Ensure lenses/static/studio includes the hybrid ribbon shell (StudioShellV2).
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
STUDIO_DIR="$REPO_ROOT/lenses/static/studio"
ENT_ROOT="$REPO_ROOT/lenses-enterprise"

needs_build() {
  [[ ! -f "$STUDIO_DIR/index.html" ]] && return 0
  local layout
  layout="$(find "$STUDIO_DIR/assets" -maxdepth 1 -name 'layout-*.js' 2>/dev/null | head -1 || true)"
  [[ -z "$layout" ]] && return 0
  if grep -qE 'studio-shell-v2|le-shell-v2' "$layout" 2>/dev/null; then
    return 1
  fi
  return 0
}

if needs_build; then
  echo "[forge-studio] Building Studio UI (ribbon shell)…" >&2
  if ! (cd "$ENT_ROOT" && npm run build); then
    echo "[forge-studio] warn: Studio build failed — launching with existing bundle" >&2
  fi
fi
