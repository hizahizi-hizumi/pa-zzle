#!/usr/bin/env bash
# review-changes で、比較の基準を求め、未追跡のファイルを差分に載せ、実行ごとの作業ディレクトリに diff.patch と files.txt を書き、
# 画面に関わるファイル、プレイ画面の見た目に関わるファイル、.md 以外のファイルがあるか、開発情報のレビュアーに渡すファイルを出す。
# 使い方: bash .claude/skills/review-changes/scripts/prepare.sh
set -euo pipefail

if git fetch -q origin main; then
  echo "fetch: ok"
else
  echo "fetch: failed（手元の origin/main で比べる）"
fi
base=$(git merge-base origin/main HEAD)
echo "base: $base"

echo "== git add -N"
untracked=$(git ls-files --others --exclude-standard)
if [ -n "$untracked" ]; then
  printf '%s\n' "$untracked"
  git ls-files -z --others --exclude-standard | xargs -0 git add -N --
fi

mkdir -p /tmp/review-changes
work=$(mktemp -d /tmp/review-changes/run-XXXXXX)
git diff --output="$work/diff.patch" "$base"
git diff --name-only --output="$work/files.txt" "$base"
echo "work: $work"
echo "files: $(wc -l <"$work/files.txt")"

# テスト・型宣言・設定・問題集・問題生成を除いた frontend/src・public・styles と shared のファイル。
screen=$(grep -E '^"?(frontend/(src|public|styles)/|shared/.+\.ts"?$)' "$work/files.txt" \
  | grep -Ev '\.test\.|^"?frontend/src/testing/|^"?shared/[^/]+\.config\.ts"?$|\.d\.ts"?$|(^|/)problem-pool[^/]*\.json"?$|(^|/)problem/generation/' \
  || true)
echo "== screen"
[ -n "$screen" ] && printf '%s\n' "$screen" || true

# そのうち、プレイ画面・チュートリアル・遊び方の盤と操作の見た目を決めるファイル。
echo "== play-design"
printf '%s\n' "$screen" \
  | grep -E '^"?frontend/(styles/puzzle\.css|src/games/([^/]+/ui/|board-line-unit\.ts|fitted-board-style\.ts)|src/components/(Play|play-|GamePlayFrame|Tutorial|HowToPlay|how-to-play-|UndoButton))' \
  | grep -Ev '/ui/result/|Diagnostics' \
  || true

if grep -qEv '\.md"?$' "$work/files.txt"; then
  echo "non-md: yes"
else
  echo "non-md: no"
fi

# 開発情報のレビュアーに渡すファイル（消したファイルは除く）。スキルは変えたファイルを含む SKILL.md か share/ のファイルにする。
changed=$(git -c core.quotePath=false diff --name-only --diff-filter=d "$base")
skills=$(printf '%s\n' "$changed" | sed -nE 's#^(\.claude/skills/share/.+)$#\1#p;t;s#^(\.claude/skills/[^/]+)/.*#\1/SKILL.md#p' \
  | sort -u | while IFS= read -r f; do [ -f "$f" ] && echo "$f"; done || true)
echo "== skills"
[ -n "$skills" ] && printf '%s\n' "$skills" || true
echo "== rules"
printf '%s\n' "$changed" | grep -E '^\.claude/rules/[^/]+\.md$' || true
echo "== agents"
printf '%s\n' "$changed" | grep -E '^\.claude/agents/[^/]+\.md$' || true
echo "== dev-info"
{
  printf '%s\n' "$changed" | grep -E '^(AGENTS\.md|CLAUDE\.md|\.claude/(rules|agents)/[^/]+\.md|docs/開発/.+\.md)$' || true
  [ -n "$skills" ] && printf '%s\n' "$skills" | grep -E '\.md$' || true
} | sort -u
