/** `weights` は、並べるマスと同じ順の、足される回数。 */
export type WeightedEquation = { total: number; weights: readonly number[] };

export type ValueListing = {
  count: number;
  /** マスごとに、どれかの並びに現れる数。 */
  values: readonly ReadonlySet<number>[];
};

/** 後ろのマスだけで作れる合計の、最小か最大。 */
function accumulateFromEnd(
  weights: readonly number[],
  values: readonly number[],
): number[] {
  const totals = [0];
  for (let index = weights.length - 1; index >= 0; index -= 1) {
    totals.unshift(totals[0]! + weights[index]! * values[index]!);
  }
  return totals;
}

/** 式を全部満たす数の並びを数え上げる。`limit` 通りを越えたら `null`。 */
export function listEquationValues(
  equations: readonly WeightedEquation[],
  candidates: readonly (readonly number[])[],
  { distinct, limit }: { distinct: boolean; limit: number },
): ValueListing | null {
  const minimums = candidates.map((values) => values[0] ?? 0);
  const maximums = candidates.map((values) => values.at(-1) ?? 0);
  const bounds = equations.map(({ weights }) => ({
    weights,
    minimums: accumulateFromEnd(weights, minimums),
    maximums: accumulateFromEnd(weights, maximums),
  }));
  const picked: number[] = [];
  const values = candidates.map(() => new Set<number>());
  let count = 0;

  function visit(position: number, rests: readonly number[]): boolean {
    if (position === candidates.length) {
      count += 1;
      if (count > limit) {
        return false;
      }
      for (const [index, value] of picked.entries()) {
        values[index]!.add(value);
      }
      return true;
    }
    for (const value of candidates[position]!) {
      if (distinct && picked.includes(value)) {
        continue;
      }
      const nextRests = rests.map(
        (rest, index) => rest - bounds[index]!.weights[position]! * value,
      );
      const reachable = nextRests.every(
        (rest, index) =>
          bounds[index]!.minimums[position + 1]! <= rest &&
          rest <= bounds[index]!.maximums[position + 1]!,
      );
      if (!reachable) {
        continue;
      }
      picked.push(value);
      const withinLimit = visit(position + 1, nextRests);
      picked.pop();
      if (!withinLimit) {
        return false;
      }
    }
    return true;
  }

  return visit(
    0,
    equations.map(({ total }) => total),
  )
    ? { count, values }
    : null;
}
