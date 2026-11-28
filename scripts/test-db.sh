#!/usr/bin/env bash
# Roda os testes de RLS/permissões em supabase/tests/*.test.sql.
#
# Modos:
#   DATABASE_URL=postgresql://... ./scripts/test-db.sh
#       Usa um banco existente com as migrações já aplicadas
#       (ex.: Supabase local após `npx supabase db reset`).
#
#   ./scripts/test-db.sh
#       Sem DATABASE_URL: sobe um PostgreSQL temporário (precisa de initdb/pg_ctl
#       no PATH ou em /usr/lib/postgresql/*/bin), aplica o stub do Supabase e
#       as migrações, roda os testes e apaga tudo.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TESTS=("$ROOT"/supabase/tests/*.test.sql)

run_tests() {
  local url="$1"
  for t in "${TESTS[@]}"; do
    echo "→ $(basename "$t")"
    psql "$url" -X -q -v ON_ERROR_STOP=1 -o /dev/null -f "$t"
  done
}

if [[ -n "${DATABASE_URL:-}" ]]; then
  run_tests "$DATABASE_URL"
  exit 0
fi

PG_BIN="$(dirname "$(command -v initdb 2>/dev/null || ls -d /usr/lib/postgresql/*/bin/initdb 2>/dev/null | sort -V | tail -1)")"
if [[ ! -x "$PG_BIN/initdb" ]]; then
  echo "initdb não encontrado. Instale o PostgreSQL ou defina DATABASE_URL." >&2
  exit 1
fi

TMP="$(mktemp -d)"
PORT="${TEST_PG_PORT:-54399}"

# O PostgreSQL se recusa a rodar como root; nesse caso usa o usuário "postgres".
AS_PG=()
if [[ "$EUID" -eq 0 ]]; then
  chmod 755 "$TMP"
  chown postgres "$TMP"
  AS_PG=(runuser -u postgres --)
fi

cleanup() {
  "${AS_PG[@]}" "$PG_BIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

"${AS_PG[@]}" "$PG_BIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
"${AS_PG[@]}" "$PG_BIN/pg_ctl" -D "$TMP/data" -o "-p $PORT -k $TMP -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null

URL="postgresql://postgres@/postgres?host=$TMP&port=$PORT"
psql "$URL" -X -q -v ON_ERROR_STOP=1 -f "$ROOT/supabase/tests/_stub_supabase.sql"
for m in "$ROOT"/supabase/migrations/*.sql; do
  echo "→ migração $(basename "$m")"
  psql "$URL" -X -q -v ON_ERROR_STOP=1 -f "$m"
done

run_tests "$URL"
