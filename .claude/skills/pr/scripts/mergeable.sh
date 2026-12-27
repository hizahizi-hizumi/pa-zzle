#!/usr/bin/env bash
# pr で、PR の mergeable を、GitHub の計算中（null）なら5秒おきに5回まで取り直して出す。
# 使い方: bash .claude/skills/pr/scripts/mergeable.sh <PR番号>
set -euo pipefail
number="${1:?PR番号を渡す}"

for attempt in 1 2 3 4 5; do
  value=$(gh api "repos/{owner}/{repo}/pulls/$number" --method GET --jq .mergeable)
  if [ -n "$value" ] && [ "$value" != null ]; then
    echo "mergeable: $value"
    exit 0
  fi
  [ "$attempt" -lt 5 ] && sleep 5
done
echo "mergeable: null"
