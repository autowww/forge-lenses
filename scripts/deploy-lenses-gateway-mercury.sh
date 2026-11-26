#!/usr/bin/env bash
# Publish the Lenses user gateway to Mercury and restart it.
# https://lenses.forgedc.net is the Mercury Cloudflare tunnel to 127.0.0.1:8090.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOST="${LENSES_MERCURY_SSH:-mercury}"
DEST="${LENSES_MERCURY_DEST:-/home/leo/forge-lenses/deploy/user-gateway}"

rsync -a --exclude '__pycache__/' --exclude '*.pyc' \
  "$ROOT/deploy/user-gateway/" "${HOST}:${DEST}/"

ssh -o BatchMode=yes "$HOST" \
  'cd /home/leo/forge-lenses && ./deploy/user-gateway/build-user-image.sh'

ssh -o BatchMode=yes "$HOST" \
  'for c in $(docker ps -aq --filter name=^lenses-u-); do docker rm -f "$c" || true; done'

ssh -o BatchMode=yes "$HOST" \
  'systemctl --user restart forge-lenses-gateway.service && systemctl --user is-active forge-lenses-gateway.service'

curl -fsS --max-time 20 https://lenses.forgedc.net/gateway/health
echo
probe="$(mktemp)"
code="$(curl -sS --max-time 20 -o "$probe" -w '%{http_code}' https://lenses.forgedc.net/wizards || true)"
echo "wizards_http=${code}"
if grep -q 'Not found' "$probe" && ! grep -q 'Sign in with Google' "$probe"; then
  echo "wizard route still returns Not found" >&2
  rm -f "$probe"
  exit 1
fi
rm -f "$probe"
echo "lenses.forgedc.net is serving the Mercury gateway"
