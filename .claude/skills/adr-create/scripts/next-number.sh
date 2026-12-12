#!/bin/sh
adr_directory=${1:-docs/adr}
# 整理済み ADR-0024 までの番号を再利用しない。
minimum_next=25
for adr in "$adr_directory"/ADR-[0-9][0-9][0-9][0-9]-*.md; do
  printf '%s\n' "${adr##*/}"
done | sort | tail -n 1 | awk -F- -v minimum="$minimum_next" '{next_number = $2 + 1; printf "%04d\n", next_number < minimum ? minimum : next_number}'
