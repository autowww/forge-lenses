#!/usr/bin/env bash
# Capture Forge Lenses Studio main screens and package for ribbon UX design sessions.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
PKG_DIR="$ROOT/workbench/studio-ribbon-prep/forge-lenses-ribbon-prep-${STAMP}"
SNAP_DIR="$PKG_DIR/snapshots"
BASE_URL="${FL_STUDIO_BASE_URL:-http://127.0.0.1:8080/studio}"

mkdir -p "$SNAP_DIR"

health_ok() {
  curl -fsS "${BASE_URL%/studio}/api/workspace-state" >/dev/null 2>&1
}

if ! health_ok; then
  echo "[ribbon-prep] Starting Lenses on :8080…" >&2
  if [[ -x "$ROOT/scripts/restart-lenses.sh" ]]; then
    "$ROOT/scripts/restart-lenses.sh" >/tmp/fl-ribbon-prep-start.log 2>&1 &
    for _ in $(seq 1 90); do
      health_ok && break
      sleep 2
    done
  else
    "$ROOT/scripts/run-lenses.sh" >/tmp/fl-ribbon-prep-start.log 2>&1 &
    for _ in $(seq 1 90); do
      health_ok && break
      sleep 2
    done
  fi
fi

if ! health_ok; then
  echo "[ribbon-prep] Lenses not healthy on :8080 — see /tmp/fl-ribbon-prep-start.log" >&2
  exit 1
fi

echo "[ribbon-prep] Building Studio UI (if needed)…" >&2
if [[ -d "$ROOT/lenses-enterprise/node_modules" ]]; then
  (cd "$ROOT/lenses-enterprise" && npm run build) >/tmp/fl-ribbon-prep-build.log 2>&1 || true
fi

echo "[ribbon-prep] Capturing main screens…" >&2
CONSUMER_REPO_ROOT="$ROOT" STUDIO_UI_ROOT="$ROOT/lenses-enterprise" \
  STUDIO_UX_MAX_CAPTURE_HEIGHT="${STUDIO_UX_MAX_CAPTURE_HEIGHT:-12000}" \
  node "$ROOT/scripts/fl-studio-ribbon-prep/capture-main-screens.mjs" \
  --out "$SNAP_DIR" \
  --base "$BASE_URL"

cp "$ROOT/scripts/fl-studio-ribbon-prep/main-screens.json" "$PKG_DIR/"
cp "$ROOT/scripts/fl-studio-ribbon-prep/ribbon-navigation-analysis.md" "$PKG_DIR/"
cp "$ROOT/scripts/fl-studio-ribbon-prep/chatgpt-ribbon-ux-session.md" "$PKG_DIR/"
cp "$ROOT/lenses-enterprise/src/nav/navigationConfig.ts" "$PKG_DIR/navigationConfig.ts.snapshot"

ZIP="$ROOT/workbench/studio-ribbon-prep/forge-lenses-ribbon-prep-${STAMP}.zip"
(
  cd "$(dirname "$PKG_DIR")"
  zip -qr "$(basename "$ZIP")" "$(basename "$PKG_DIR")"
)

echo "[ribbon-prep] Package: $PKG_DIR"
echo "[ribbon-prep] Zip:     $ZIP"
ln -sfn "$(basename "$PKG_DIR")" "$ROOT/workbench/studio-ribbon-prep/latest"
