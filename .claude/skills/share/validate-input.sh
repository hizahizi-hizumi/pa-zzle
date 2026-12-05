#!/bin/bash
# validate-input.sh [baseBranch]
# Default baseBranch: main

set -euo pipefail

BASE_BRANCH="${1:-main}"

if ! git rev-parse --git-dir >/dev/null 2>&1; then
  echo "ERROR: Git管理下ではありません" >&2
  exit 1
fi

CURRENT_BRANCH="$(git branch --show-current)"
if [ -z "$CURRENT_BRANCH" ]; then
  echo "ERROR: detached HEADでは実行できません" >&2
  exit 1
fi

if git show-ref --verify --quiet "refs/heads/$BASE_BRANCH"; then
  BASE_REF="$BASE_BRANCH"
elif git show-ref --verify --quiet "refs/remotes/origin/$BASE_BRANCH"; then
  BASE_REF="origin/$BASE_BRANCH"
else
  echo "ERROR: baseBranch '$BASE_BRANCH' がローカルにもoriginにも存在しません" >&2
  exit 1
fi

if [ "$CURRENT_BRANCH" = "main" ] && [ "$BASE_BRANCH" != "main" ]; then
  echo "ERROR: main の上から別base '$BASE_BRANCH' への作業はしません" >&2
  exit 1
fi

if [ "$CURRENT_BRANCH" = "$BASE_BRANCH" ]; then
  IS_CREATE_BRANCH=true
else
  IS_CREATE_BRANCH=false
fi

echo "baseBranch=$BASE_BRANCH"
echo "baseRef=$BASE_REF"
echo "currentBranch=$CURRENT_BRANCH"
echo "isCreateBranch=$IS_CREATE_BRANCH"
