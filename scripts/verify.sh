#!/usr/bin/env bash
set -uo pipefail

# 同じリポジトリの作業ツリーどうしで同時に流すと、Vitest の worker がメモリと CPU を取り合って強制終了や時間切れで落ちるので、ロックを取れるときは1つずつ流す。
if command -v flock >/dev/null 2>&1 &&
  git_common_dir="$(git rev-parse --git-common-dir 2>/dev/null)" &&
  lock_file="$git_common_dir/verify.lock" &&
  { exec 9>"$lock_file"; } 2>/dev/null; then
  if ! flock --nonblock 9; then
    printf 'Waiting for another verify.sh to finish: %s\n' "$lock_file" >&2
    flock 9
  fi
fi

failed_checks=()

run_check() {
  local name="$1"
  shift

  printf '\n==> %s\n' "$name"
  # 検査の子孫のプロセスが verify.sh より長く残ってもロックが解けるよう、子にはロックの fd を渡さない。
  if "$@" 9>&-; then
    printf '<== PASS: %s\n' "$name"
  else
    local exit_code=$?
    printf '<== FAIL (%d): %s\n' "$exit_code" "$name" >&2
    failed_checks+=("$name")
  fi
}

run_check "Frontend Biome" bun run --cwd frontend check
run_check "Frontend TypeScript" bun run --cwd frontend typecheck
run_check "Frontend Vitest" bun run --cwd frontend test
run_check "Frontend build" bun run --cwd frontend build

if (( ${#failed_checks[@]} > 0 )); then
  printf '\nQuality verification failed:\n' >&2
  printf ' - %s\n' "${failed_checks[@]}" >&2
  exit 1
fi

printf '\nAll quality checks passed.\n'
