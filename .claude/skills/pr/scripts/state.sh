#!/usr/bin/env bash
# pr で、base を取り込み、今のブランチ・未コミットの変更・base に無いコミットを出す。
# 使い方: bash .claude/skills/pr/scripts/state.sh <baseBranch>
set -u
base="${1:?baseBranch を渡す}"

if ! git fetch -q origin "$base"; then
  echo "fetch-failed: $base"
  exit 1
fi

echo "branch: $(git branch --show-current)"
echo "== uncommitted"
git status --porcelain=v1
echo "== commits origin/$base..HEAD"
git log --oneline "origin/$base..HEAD"
