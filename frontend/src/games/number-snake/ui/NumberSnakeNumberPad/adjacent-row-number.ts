export type NumberPlace = { number: number; left: number; top: number };

/** 何段かに並んだ数字で、`from` の上（-1）か下（1）でいちばん近い段の、横の位置がいちばん近い数字。段が無ければ `null`。 */
export function findNumberInAdjacentRow(
  places: readonly NumberPlace[],
  from: number,
  direction: 1 | -1,
): number | null {
  const start = places.find(({ number }) => number === from);
  if (!start) {
    return null;
  }
  const distances = places
    .map(({ number, left, top }) => ({
      number,
      rows: (top - start.top) * direction,
      columns: Math.abs(left - start.left),
    }))
    .filter(({ rows }) => rows > 0)
    .toSorted(
      (one, other) => one.rows - other.rows || one.columns - other.columns,
    );
  return distances[0]?.number ?? null;
}
