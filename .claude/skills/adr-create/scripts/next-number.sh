#!/bin/sh
adr_directory=${1:-docs/adr}
for adr in "$adr_directory"/ADR-[0-9][0-9][0-9][0-9]-*.md; do
  printf '%s\n' "${adr##*/}"
done | sort | tail -n 1 | awk -F- '{printf "%04d\n", $2 + 1}'
