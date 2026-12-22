#!/usr/bin/env bash
# Consistent daily backup of the results database (no passwords in this file).
#   deploy/backup.sh              run from anywhere; cron runs it once a day
# Uses SQLite "VACUUM INTO" through the running app container (node:sqlite), so the
# copy is consistent even while the site is in use. Backups never go into git.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
DEST="${BACKUP_DIR:-/root/backups/cybersafe}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
TMP=".backup-$STAMP.sqlite"

cd "$REPO"
[ -f data/cybersafe.sqlite ] || { echo "no database yet (data/cybersafe.sqlite), nothing to back up"; exit 0; }
umask 077
mkdir -p "$DEST" && chmod 700 "$DEST"

docker compose --env-file deploy/.env exec -T app node --disable-warning=ExperimentalWarning -e '
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync("/data/cybersafe.sqlite");
  db.exec("VACUUM INTO \x27/data/" + process.argv[1] + "\x27");
  db.close();' "$TMP"

mv "data/$TMP" "$DEST/cybersafe-$STAMP.sqlite"
chmod 600 "$DEST/cybersafe-$STAMP.sqlite"
# The answer key is not in git either: keep a copy next to the database.
if [ -f data/answer-keys.json ]; then cp data/answer-keys.json "$DEST/answer-keys-$STAMP.json" && chmod 600 "$DEST/answer-keys-$STAMP.json"; fi
find "$DEST" \( -name 'cybersafe-*.sqlite' -o -name 'answer-keys-*.json' \) -type f -mtime +"$KEEP_DAYS" -delete
echo "backup: $DEST/cybersafe-$STAMP.sqlite ($(stat -c %s "$DEST/cybersafe-$STAMP.sqlite") bytes)"
