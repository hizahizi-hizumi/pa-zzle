/** 値ごとの件数。値を文字の順に並べ、`numeric` なら続く数字を数の順に比べる（`9` を `10` より前にする）。 */
export function countOccurrences(
  values: Iterable<string | number>,
  { numeric = false } = {},
): [value: string, count: number][] {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(String(value), (counts.get(String(value)) ?? 0) + 1);
  }
  return [...counts].sort(([left], [right]) =>
    left.localeCompare(right, "en", { numeric }),
  );
}
