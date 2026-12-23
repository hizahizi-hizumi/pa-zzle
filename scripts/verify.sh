#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF_USAGE'
Usage:
  ./scripts/verify.sh                   全品質検証
  ./scripts/verify.sh static            静的検査とビルド
  ./scripts/verify.sh test <番号>/<数>  テストを <数> 個に分けたうちの <番号> 番目
EOF_USAGE
}

failed_checks=()

run_check() {
  local name="$1"
  shift

  printf '\n==> %s\n' "$name"
  if "$@"; then
    printf '<== PASS: %s\n' "$name"
  else
    local exit_code=$?
    printf '<== FAIL (%d): %s\n' "$exit_code" "$name" >&2
    failed_checks+=("$name")
  fi
}

run_static_checks() {
  run_check "Frontend Biome" bun run --cwd frontend check
  run_check "Frontend TypeScript" bun run --cwd frontend typecheck
  run_check "Frontend build" bun run --cwd frontend build
}

case "${1:-all}" in
  all)
    run_static_checks
    run_check "Frontend Vitest" bun run --cwd frontend test
    ;;
  static)
    run_static_checks
    ;;
  test)
    run_check "Frontend Vitest ${2:?分け方を <番号>/<数> で指定する}" bun run --cwd frontend test --shard="$2"
    ;;
  *)
    usage >&2
    exit 2
    ;;
esac

if (( ${#failed_checks[@]} > 0 )); then
  printf '\nQuality verification failed:\n' >&2
  printf ' - %s\n' "${failed_checks[@]}" >&2
  exit 1
fi

printf '\nAll quality checks passed.\n'
