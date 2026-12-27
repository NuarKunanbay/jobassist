#!/bin/sh
# Builds and starts the full version. Accounts are kept in the volume jobassist-data.
set -e
cd "$(dirname "$0")"
docker build -q -t jobassist .
docker rm -f jobassist >/dev/null 2>&1 || true
docker run -d --name jobassist --restart unless-stopped -p 127.0.0.1:3310:3000 --env-file .env -e TRUST_PROXY=1 -v jobassist-data:/data \
  --read-only --cap-drop ALL --security-opt no-new-privileges --memory 512m --cpus 1 --pids-limit 100 jobassist
