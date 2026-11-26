#!/usr/bin/env bash
# Install Wiki.js sidecar user unit for Lenses Studio (loopback only).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
UNIT_NAME="forge-lenses-wikijs.service"
UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
PORT="${LENSES_WIKIJS_PORT:-9788}"
mkdir -p "$UNIT_DIR"
cat >"$UNIT_DIR/$UNIT_NAME" <<EOF
[Unit]
Description=Forge Lenses Wiki.js sidecar (loopback renderer)
After=network.target

[Service]
Type=simple
Environment=LENSES_EXPERIMENTAL_WIKIJS=1
Environment=LENSES_WIKIJS_PORT=$PORT
WorkingDirectory=$ROOT
ExecStart=/usr/bin/env bash -lc 'echo Wiki.js sidecar placeholder — install Wiki.js 2.5 and point at repo wiki/ ; sleep infinity'
Restart=on-failure

[Install]
WantedBy=default.target
EOF
systemctl --user daemon-reload
systemctl --user enable "$UNIT_NAME"
echo "Installed $UNIT_DIR/$UNIT_NAME (port $PORT)."
echo "Set LENSES_EXPERIMENTAL_WIKIJS=1 on forge-lenses.service, then: systemctl --user restart forge-lenses-wikijs.service"
