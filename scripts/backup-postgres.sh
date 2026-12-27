#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL environment variable is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/universal-lms-${STAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"
echo "[backup] Dumping PostgreSQL database to ${OUT_FILE}"
pg_dump "${DATABASE_URL}" --no-owner --no-privileges | gzip -9 > "${OUT_FILE}"

echo "[backup] Pruning backups older than ${RETENTION_DAYS} days"
find "${BACKUP_DIR}" -name "universal-lms-*.sql.gz" -type f -mtime +"${RETENTION_DAYS}" -delete

echo "[backup] Done: ${OUT_FILE}"
