#!/usr/bin/env bash
# enhance-factory の改善候補を、ラベル factory の Discussion として探す・起票する・コメントする。
#
# 使い方:
#   discussion.sh search <語>           タイトルに <語> を含むラベル factory の Discussion を「番号<TAB>タイトル」で出す
#   discussion.sh create <タイトル>      標準入力を本文にして起票し、終わるのを待って URL を出す
#   discussion.sh comment <番号>         標準入力を本文にしてその Discussion にコメントし、終わるのを待って URL を出す
#
# 起票とコメントは .github/workflows/factory-discussion.yml に任せる（理由はそのファイルの冒頭）。
set -euo pipefail

WORKFLOW=factory-discussion.yml
LABEL=factory

command=${1:?search・create・comment のどれかを渡す}
argument=${2:-}
# --jq の文字列に埋め込むので、引用符と逆斜線を逃がす。
escaped=${argument//\\/\\\\}
escaped=${escaped//\"/\\\"}

dispatch_and_wait() {
  local run_id
  run_id=$(gh api -X POST "repos/{owner}/{repo}/actions/workflows/$WORKFLOW/dispatches" \
    -f ref=main -F return_run_details=true "$@" --jq '.workflow_run_id')
  if [[ -z "$run_id" ]]; then
    echo "実行の ID が返らなかった。起動したかを Actions の $WORKFLOW の実行一覧で確かめる" >&2
    exit 1
  fi
  local status=""
  for _ in $(seq 120); do
    status=$(gh api "repos/{owner}/{repo}/actions/runs/$run_id" --jq '"\(.status)|\(.conclusion // "")|\(.html_url)"' || true)
    [[ "$status" == completed\|* ]] && break
    sleep 5
  done
  IFS='|' read -r state conclusion run_url <<<"$status"
  if [[ "$state" != completed ]]; then
    echo "実行が終わるのを待ちきれなかった。起票・コメントされたかを $run_url で確かめる" >&2
    exit 1
  fi
  if [[ "$conclusion" != success ]]; then
    echo "実行が成功しなかった（$conclusion）: $run_url" >&2
    exit 1
  fi
}

case "$command" in
  search)
    : "${argument:?語を渡す}"
    gh api --paginate "repos/{owner}/{repo}/discussions?per_page=100" \
      --jq ".[] | select(any(.labels[]; .name == \"$LABEL\")) | select(.title | ascii_downcase | contains(\"$escaped\" | ascii_downcase)) | [.number, .title] | @tsv"
    ;;
  create)
    : "${argument:?タイトルを渡す}"
    dispatch_and_wait -f "inputs[title]=$argument" -F "inputs[body]=@-"
    url=$(gh api --paginate "repos/{owner}/{repo}/discussions?per_page=100" \
      --jq ".[] | select(any(.labels[]; .name == \"$LABEL\")) | select(.title == \"$escaped\") | [.number, .html_url] | @tsv" \
      | sort -n | tail -n 1 | cut -f 2)
    if [[ -z "$url" ]]; then
      echo "起票した Discussion が一覧に見つからない" >&2
      exit 1
    fi
    echo "$url"
    ;;
  comment)
    : "${argument:?番号を渡す}"
    dispatch_and_wait -f "inputs[number]=$argument" -F "inputs[body]=@-"
    gh api "repos/{owner}/{repo}/discussions/$argument" --jq '.html_url'
    ;;
  *)
    echo "search・create・comment のどれかを渡す" >&2
    exit 2
    ;;
esac
