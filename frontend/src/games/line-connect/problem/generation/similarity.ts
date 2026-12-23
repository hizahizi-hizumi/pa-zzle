/** 比べる問題。`lines` は答えの線で、それぞれ端から端までのマスの並び。 */
export type LineConnectSolvedBoard = {
  width: number;
  height: number;
  lines: readonly (readonly number[])[];
};

/** 向きをそろえた盤面。`pairs` は丸の組、`edges` は答えの線が通る辺を、それぞれ番号の集まりで持つ。 */
type OrientedBoard = {
  pairs: ReadonlySet<number>;
  edges: ReadonlySet<number>;
};

/** 回転・反転した全部の向き。先頭は元の向き。 */
export type LineConnectBoardForms = readonly OrientedBoard[];

/**
 * - `differentPairCount`: 一致しない丸の組の数。
 * - `differentLineRatio`: 片方だけに通る辺の数を、両方の辺の数の和で割った値。0 なら線の引き方が同じ。
 */
export type LineConnectBoardDistance = {
  differentPairCount: number;
  differentLineRatio: number;
};

const SIMILAR_PAIR_COUNT = 2;

const SIMILAR_LINE_RATIO = 0.1;

/** 長方形は同じ縦横のままの4つ、正方形は8つの向きを作る。 */
export function createLineConnectBoardForms({
  width,
  height,
  lines,
}: LineConnectSolvedBoard): LineConnectBoardForms {
  const cellCount = width * height;
  const swaps = width === height ? [false, true] : [false];
  return swaps.flatMap((swapsAxes) =>
    [false, true].flatMap((flipsColumns) =>
      [false, true].map((flipsRows) => {
        function toCell(cell: number): number {
          const column = cell % width;
          const row = Math.floor(cell / width);
          const toColumn = flipsColumns ? width - 1 - column : column;
          const toRow = flipsRows ? height - 1 - row : row;
          return swapsAxes
            ? toColumn * width + toRow
            : toRow * width + toColumn;
        }
        function toKey(left: number, right: number): number {
          const from = toCell(left);
          const to = toCell(right);
          return Math.min(from, to) * cellCount + Math.max(from, to);
        }
        return {
          pairs: new Set(
            lines.map((line) => toKey(line[0]!, line[line.length - 1]!)),
          ),
          edges: new Set(
            lines.flatMap((line) =>
              line.slice(1).map((cell, index) => toKey(line[index]!, cell)),
            ),
          ),
        };
      }),
    ),
  );
}

function countShared(
  left: ReadonlySet<number>,
  right: ReadonlySet<number>,
): number {
  let count = 0;
  for (const value of left) {
    if (right.has(value)) {
      count += 1;
    }
  }
  return count;
}

/** 同じ大きさの2問の違い。2つの量のそれぞれで、いちばん近くなる向きどうしを比べる。 */
export function measureLineConnectDistance(
  forms: LineConnectBoardForms,
  otherForms: LineConnectBoardForms,
): LineConnectBoardDistance {
  const [{ pairs, edges }] = forms as readonly [OrientedBoard];
  return {
    differentPairCount: Math.min(
      ...otherForms.map(
        (other) =>
          Math.max(pairs.size, other.pairs.size) -
          countShared(pairs, other.pairs),
      ),
    ),
    differentLineRatio: Math.min(
      ...otherForms.map((other) => {
        const totalCount = edges.size + other.edges.size;
        return (totalCount - 2 * countShared(edges, other.edges)) / totalCount;
      }),
    ),
  };
}

export function isSimilarLineConnectBoard({
  differentPairCount,
  differentLineRatio,
}: LineConnectBoardDistance): boolean {
  return (
    differentPairCount <= SIMILAR_PAIR_COUNT ||
    differentLineRatio <= SIMILAR_LINE_RATIO
  );
}
