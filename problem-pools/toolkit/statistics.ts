/*
 * 分位点は、値の間を補うかと、端の数え方で結果が変わる。境目の調整に使った値が動くので、ゲームが使う定義を替えない。
 * どの関数も、昇順に並べた値を受け取り、値が無ければ NaN を返す。
 */

/** 隣り合う値の間を、位置に比例して補う。 */
export function interpolatedQuantile(
  sorted: readonly number[],
  ratio: number,
): number {
  const position = (sorted.length - 1) * ratio;
  const lower = sorted[Math.floor(position)] ?? Number.NaN;
  const upper = sorted[Math.ceil(position)] ?? Number.NaN;
  return lower === upper
    ? lower
    : lower + (upper - lower) * (position - Math.floor(position));
}

/** 全体の `ratio` を超えた最初の値。 */
export function exceedingQuantile(
  sorted: readonly number[],
  ratio: number,
): number {
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(ratio * sorted.length))] ??
    Number.NaN
  );
}

/** 補う位置の、1つ下の値。 */
export function lowerQuantile(
  sorted: readonly number[],
  ratio: number,
): number {
  return sorted[Math.floor((sorted.length - 1) * ratio)] ?? Number.NaN;
}

/** 補う位置に、いちばん近い値。 */
export function nearestQuantile(
  sorted: readonly number[],
  ratio: number,
): number {
  return sorted[Math.round((sorted.length - 1) * ratio)] ?? Number.NaN;
}

export function sortAscending(values: readonly number[]): number[] {
  return values.toSorted((left, right) => left - right);
}

/** 小さい順の順位（0 から）。同じ値には平均の順位を付ける。 */
export function rankWithTies(values: readonly number[]): number[] {
  const order = [...values.entries()].sort(
    ([, left], [, right]) => left - right,
  );
  const ranks = new Array<number>(values.length);
  for (let start = 0; start < order.length; ) {
    let end = start;
    while (order[end + 1]?.[1] === order[start]![1]) {
      end += 1;
    }
    for (const [index] of order.slice(start, end + 1)) {
      ranks[index] = (start + end) / 2;
    }
    start = end + 1;
  }
  return ranks;
}

/** スピアマンの順位相関。どちらかが1種類の値しか持たなければ NaN。 */
export function correlateRanks(
  left: readonly number[],
  right: readonly number[],
): number {
  const leftRanks = rankWithTies(left);
  const rightRanks = rankWithTies(right);
  const middle = (left.length - 1) / 2;
  function sumProducts(first: readonly number[], second: readonly number[]) {
    return first.reduce(
      (sum, rank, index) => sum + (rank - middle) * (second[index]! - middle),
      0,
    );
  }
  return (
    sumProducts(leftRanks, rightRanks) /
    Math.sqrt(
      sumProducts(leftRanks, leftRanks) * sumProducts(rightRanks, rightRanks),
    )
  );
}

/** 傾向として読める相関だけを返す。値が3つ未満か、どちらかが1種類の値しか持たなければ null。 */
export function correlateEnoughRanks(
  left: readonly number[],
  right: readonly number[],
): number | null {
  const correlation =
    left.length < 3 ? Number.NaN : correlateRanks(left, right);
  return Number.isNaN(correlation) ? null : correlation;
}
