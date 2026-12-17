#!/usr/bin/env bash
# smart-pr で、base を取り込み、今のブランチ・未コミットの変更・base に無いコミットを出す。
# 使い方: bash .claude/skills/smart-pr/scripts/state.sh <baseBranch>
set -u
base="${1:?baseBranch を渡す}"

for ref in main "$base"; do
  if ! git fetch -q origin "$ref"; then
    echo "fetch-failed: $ref"
    exit 1
  fi
  [ "$base" = main ] && break
done

echo "branch: $(git branch --show-current)"
echo "== uncommitted"
git status --porcelain=v1 -uall
echo "== commits origin/$base..HEAD"
git log --oneline "origin/$base..HEAD"
