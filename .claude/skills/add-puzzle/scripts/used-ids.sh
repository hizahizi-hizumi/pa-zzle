#!/bin/sh
# origin の全ブランチの docs/ で使われている PZL 番号・候補 ID・ADR 番号を、使っているブランチとともに1行ずつ出す。
# 使い方: sh used-ids.sh <リポジトリか worktree のパス>
# 出力: <ID>\t<使っているブランチ（カンマ区切り）>（ID 順）。
set -eu
repo=${1:?リポジトリのパスを渡す}
git -C "$repo" for-each-ref --format='%(refname:short)' refs/remotes/origin |
  grep -v '^origin$' | grep -v '/HEAD$' |
  while read -r ref; do
    {
      git -C "$repo" ls-tree -r --name-only "$ref" -- docs
      git -C "$repo" grep -ohE 'PZL-[0-9]{3}|PUZZLE-[0-9]{3}|ADR-[0-9]{4}' "$ref" -- docs || true
    } | grep -oE 'PZL-[0-9]{3}|PUZZLE-[0-9]{3}|ADR-[0-9]{4}' | sort -u | sed "s|\$|	$ref|"
  done | sort | awk -F'\t' '$1 != id { if (id != "") print id "\t" refs; id = $1; refs = $2; next } { refs = refs "," $2 } END { if (id != "") print id "\t" refs }'
