#!/usr/bin/env bash
# smart-pr で、未追跡のファイルを差分に載せ、base との分岐点からの差分を出す。
# 使い方: bash .claude/skills/smart-pr/scripts/diff.sh <baseBranch>
set -euo pipefail
base="${1:?baseBranch を渡す}"

git ls-files -z --others --exclude-standard | xargs -0 -r git add -N --
point="$(git merge-base "origin/$base" HEAD)"
echo "merge-base: $point"
git diff -M --stat "$point"
git diff "$point"
