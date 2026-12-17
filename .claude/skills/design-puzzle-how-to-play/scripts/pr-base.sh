#!/bin/sh
# 遊び方の PR の base を出す（SKILL.md の 7-1）。
# 使い方: sh pr-base.sh <始めたときのブランチ>
# 控えたブランチが main でなく、origin にあって origin/main にまだ入っていなければそのブランチを、それ以外は main を出す。
set -u
if [ $# -ne 1 ]; then
  echo "usage: sh pr-base.sh <branch>" >&2
  exit 2
fi
branch=$1
git fetch origin main || exit 1
if [ "$branch" != main ]; then
  git merge-base --is-ancestor "origin/$branch" origin/main 2>/dev/null
  if [ $? -eq 1 ]; then
    echo "$branch"
    exit 0
  fi
fi
echo main
