#!/usr/bin/env bash
# enhance-factory の改善候補を、ラベル factory の Issue として探す・起票する・コメントする。
set -euo pipefail

LABEL=factory

command=${1:?search・create・comment のどれかを渡す}
argument=${2:-}

case "$command" in
  # 閉じた Issue も同じ候補として返す。
  search)
    : "${argument:?語を渡す}"
    gh api -X GET search/issues -F q="repo:{owner}/{repo} is:issue label:$LABEL in:title $argument" -F per_page=20 \
      --jq '.items[] | [.number, .state, .title] | @tsv'
    ;;
  create)
    : "${argument:?タイトルを渡す}"
    created=$(gh api repos/{owner}/{repo}/issues -f title="$argument" -F body=@- -f "labels[]=$LABEL" \
      --jq "[.html_url, any(.labels[]; .name == \"$LABEL\")] | @tsv")
    IFS=$'\t' read -r url labeled <<<"$created"
    if [[ "$labeled" != true ]]; then
      echo "ラベル $LABEL が付かず、ラベルの無い $url が残った" >&2
      exit 1
    fi
    echo "$url"
    ;;
  comment)
    : "${argument:?番号を渡す}"
    gh api "repos/{owner}/{repo}/issues/$argument/comments" -F body=@- --jq '.html_url'
    ;;
  *)
    echo "search・create・comment のどれかを渡す" >&2
    exit 2
    ;;
esac
