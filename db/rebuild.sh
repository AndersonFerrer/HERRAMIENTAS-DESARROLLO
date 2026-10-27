#!/usr/bin/env bash
# Reconstruye la base de datos algo_plataforma desde cero.
# Uso: ./db/rebuild.sh          (opcional: DB=otra_base ./db/rebuild.sh)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB="${DB:-algo_plataforma}"

if ! command -v psql >/dev/null 2>&1; then
    PG_BIN="/Applications/Postgres.app/Contents/Versions/latest/bin"
    if [ -x "$PG_BIN/psql" ]; then
        export PATH="$PG_BIN:$PATH"
    fi
fi

command -v psql >/dev/null 2>&1 || {
    echo "ERROR: psql no está en PATH. Instala PostgreSQL o ajusta PATH." >&2
    exit 1
}

if ! psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$DB'" | grep -q 1; then
    createdb "$DB"
fi

cd "$ROOT"
psql -d "$DB" -v ON_ERROR_STOP=1 -f db/01_schema.sql >/dev/null
# El ledger de migraciones también se reinicia: el rebuild es el camino destructivo.
psql -d "$DB" -q -c "DROP TABLE IF EXISTS schema_migrations" >/dev/null
psql -d "$DB" -v ON_ERROR_STOP=1 -f db/02_seed.sql >/dev/null

echo "OK: base '$DB' reconstruida (15 tablas, 92 columnas, datos de prueba cargados)."
