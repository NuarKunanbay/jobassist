#!/bin/sh
# Starts Grafana next to the full version. Run ../deploy.sh first. Viewers need no password; the admin password is random and unused.
set -e
cd "$(dirname "$0")"
docker volume create jobassist-usage >/dev/null
docker run --rm --user root -v jobassist-usage:/out jobassist chown node:node /out
docker rm -f jobassist-sync jobassist-grafana >/dev/null 2>&1 || true
touch group.csv # optional: kind,label,people. Totals only, never names. Not in git.
docker run -d --name jobassist-sync --restart unless-stopped --network none -v jobassist-data:/data -v jobassist-usage:/out -v "$PWD/group.csv:/group.csv:ro" -e GROUP_FILE=/group.csv \
  --read-only --cap-drop ALL --security-opt no-new-privileges --memory 128m --pids-limit 50 jobassist node grafana/sync.js
docker run -d --name jobassist-grafana --restart unless-stopped -p 127.0.0.1:3311:3000 --memory 512m --cpus 1 --cap-drop ALL --security-opt no-new-privileges \
  -v jobassist-usage:/usage:ro -v "$PWD/provisioning:/etc/grafana/provisioning:ro" -v "$PWD/dashboards:/dashboards:ro" \
  -e GF_SECURITY_ADMIN_PASSWORD="$(head -c 24 /dev/urandom | base64)" -e GF_AUTH_BASIC_ENABLED=false -e GF_AUTH_DISABLE_LOGIN_FORM=true \
  -e GF_AUTH_ANONYMOUS_ENABLED=true -e GF_AUTH_ANONYMOUS_ORG_ROLE=Viewer -e GF_USERS_DEFAULT_THEME=light \
  -e GF_ANALYTICS_REPORTING_ENABLED=false -e GF_ANALYTICS_CHECK_FOR_UPDATES=false -e GF_NEWS_NEWS_FEED_ENABLED=false \
  -e GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH=/dashboards/usage.json -e GF_PLUGINS_PREINSTALL=frser-sqlite-datasource@4.1.3 \
  grafana/grafana-oss:13.0.2
