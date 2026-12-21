#!/usr/bin/env bash
# Update the live site: back up the database, pull main, rebuild and restart the app.
#   deploy/update.sh
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO"
"$REPO/deploy/backup.sh"
git pull --ff-only
docker compose --env-file deploy/.env up -d --build
docker compose --env-file deploy/.env ps
