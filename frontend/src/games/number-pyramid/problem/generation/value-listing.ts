/** `weights` は、並べるマスと同じ順の、足される回数。 */
export type WeightedEquation = { total: number; weights: readonly number[] };

export type ValueListing = {
  /** 式を全部満たす並び。1つの並びは、マスと同じ順の数。 */
  arrangements: readonly (readonly number[])[];
  /** 途中で合わないと分かって捨てた並びも含めて、マスに当てはめた数の延べの数。 */
  triedCount: number;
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
  const rests = equations.map(({ total }) => total);
  const picked: number[] = [];
  const arrangements: number[][] = [];
  let triedCount = 0;

  /** 残りのマスで作れる合計に、式の残りが全部入っているか。 */
  function isReachable(position: number): boolean {
    for (let index = 0; index < bounds.length; index += 1) {
      const rest = rests[index]!;
      const bound = bounds[index]!;
      if (
        bound.minimums[position]! > rest ||
        rest > bound.maximums[position]!
      ) {
        return false;
      }
    }
    return true;
  }

  // 問題を探す時間の大半を使うので、1つ当てはめるたびに配列を作らず、引いた分を戻して使い回す。
  function subtract(position: number, value: number): void {
    for (let index = 0; index < bounds.length; index += 1) {
      rests[index]! -= bounds[index]!.weights[position]! * value;
    }
  }

  function visit(position: number): boolean {
    if (position === candidates.length) {
      arrangements.push([...picked]);
      return arrangements.length <= limit;
    }
    for (const value of candidates[position]!) {
      if (distinct && picked.includes(value)) {
        continue;
      }
      subtract(position, value);
      let withinLimit = true;
      if (isReachable(position + 1)) {
        triedCount += 1;
        picked.push(value);
        withinLimit = visit(position + 1);
        picked.pop();
      }
      subtract(position, -value);
      if (!withinLimit) {
        return false;
      }
    }
    return true;
  }

  return visit(0) ? { arrangements, triedCount } : null;
}
