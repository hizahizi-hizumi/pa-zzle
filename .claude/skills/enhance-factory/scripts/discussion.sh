#!/usr/bin/env bash
# enhance-factory の改善候補を、ラベル factory の Discussion として探す・起票する・コメントする。
#
# 使い方:
#   discussion.sh search <語>           タイトルに <語> を含む Discussion を50件まで探し、ラベル factory のものを「番号<TAB>タイトル」で出す
#   discussion.sh create <タイトル>      標準入力を本文にして Ideas カテゴリに起票し、ラベル factory を付けて URL を出す
#   discussion.sh comment <番号>         標準入力を本文にして、その Discussion にコメントを足して URL を出す
#
# GitHub の Discussion は GraphQL でしか書けない。
set -euo pipefail

CATEGORY_SLUG=ideas
LABEL=factory

command=${1:?search・create・comment のどれかを渡す}
argument=${2:-}

case "$command" in
  search)
    : "${argument:?語を渡す}"
    gh api graphql -F q="repo:{owner}/{repo} in:title $argument" -f query='
      query($q: String!) {
        search(type: DISCUSSION, query: $q, first: 50) {
          nodes { ... on Discussion { number title labels(first: 20) { nodes { name } } } }
        }
      }' --jq ".data.search.nodes[] | select(any(.labels.nodes[]; .name == \"$LABEL\")) | [.number, .title] | @tsv"
    ;;
  create)
    : "${argument:?タイトルを渡す}"
    ids=$(gh api graphql -F owner='{owner}' -F name='{repo}' -f slug="$CATEGORY_SLUG" -f label="$LABEL" -f query='
      query($owner: String!, $name: String!, $slug: String!, $label: String!) {
        repository(owner: $owner, name: $name) {
          id
          discussionCategory(slug: $slug) { id }
          label(name: $label) { id }
        }
      }' --jq '.data.repository | "\(.id)|\(.discussionCategory.id // "")|\(.label.id // "")"')
    IFS='|' read -r repository_id category_id label_id <<<"$ids"
    if [[ -z "$category_id" || -z "$label_id" ]]; then
      echo "カテゴリ $CATEGORY_SLUG かラベル $LABEL が無い" >&2
      exit 1
    fi
    created=$(gh api graphql -f repositoryId="$repository_id" -f categoryId="$category_id" -f title="$argument" -F body=@- -f query='
      mutation($repositoryId: ID!, $categoryId: ID!, $title: String!, $body: String!) {
        createDiscussion(input: {repositoryId: $repositoryId, categoryId: $categoryId, title: $title, body: $body}) {
          discussion { id url }
        }
      }' --jq '.data.createDiscussion.discussion | [.id, .url] | @tsv')
    IFS=$'\t' read -r discussion_id url <<<"$created"
    if ! gh api graphql -f labelableId="$discussion_id" -f labelId="$label_id" -f query='
      mutation($labelableId: ID!, $labelId: ID!) {
        addLabelsToLabelable(input: {labelableId: $labelableId, labelIds: [$labelId]}) { clientMutationId }
      }' >/dev/null; then
      if gh api graphql -f id="$discussion_id" -f query='
        mutation($id: ID!) { deleteDiscussion(input: {id: $id}) { clientMutationId } }' >/dev/null; then
        echo "ラベル $LABEL を付けられず、起票を取り消した" >&2
      else
        echo "ラベル $LABEL を付けられず、ラベルの無い $url が残った" >&2
      fi
      exit 1
    fi
    echo "$url"
    ;;
  comment)
    : "${argument:?番号を渡す}"
    discussion_id=$(gh api graphql -F owner='{owner}' -F name='{repo}' -F number="$argument" -f query='
      query($owner: String!, $name: String!, $number: Int!) {
        repository(owner: $owner, name: $name) { discussion(number: $number) { id } }
      }' --jq '.data.repository.discussion.id')
    gh api graphql -f discussionId="$discussion_id" -F body=@- -f query='
      mutation($discussionId: ID!, $body: String!) {
        addDiscussionComment(input: {discussionId: $discussionId, body: $body}) { comment { url } }
      }' --jq '.data.addDiscussionComment.comment.url'
    ;;
  *)
    echo "search・create・comment のどれかを渡す" >&2
    exit 2
    ;;
esac
