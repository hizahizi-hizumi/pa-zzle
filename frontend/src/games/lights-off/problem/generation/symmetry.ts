import {
  type CellSet,
  countCells,
  emptyCellSet,
  listCells,
} from "@/games/lights-off/problem/generation/cell-set";

type CellTransform = (row: number, column: number) => [number, number];

/** 盤の回転・裏返しの8通り。1つ目は動かさない。 */
function listTransforms(size: number): CellTransform[] {
  const last = size - 1;
  return [
    (row, column) => [row, column],
    (row, column) => [column, last - row],
    (row, column) => [last - row, last - column],
    (row, column) => [last - column, row],
    (row, column) => [row, last - column],
    (row, column) => [last - row, column],
    (row, column) => [column, row],
    (row, column) => [last - column, last - row],
  ];
}

const cellMovesBySize = new Map<number, readonly (readonly CellSet[])[]>();

/** 8通りの向きごとの、マスの番号から移った先のマスへの表。 */
function getCellMoves(size: number): readonly (readonly CellSet[])[] {
  const known = cellMovesBySize.get(size);
  if (known !== undefined) {
    return known;
  }
  const moves = listTransforms(size).map((transform) =>
    Array.from({ length: size * size }, (_, cellIndex) => {
      const [row, column] = transform(
        Math.floor(cellIndex / size),
        cellIndex % size,
      );
      return 1n << BigInt(row * size + column);
    }),
  );
  cellMovesBySize.set(size, moves);
  return moves;
}

/** 盤を8通りの向きから見たときの、左上から右へ読むマスの順。 */
export function listOrientedCellOrders(size: number): number[][] {
  return listTransforms(size).map((transform) =>
    Array.from({ length: size * size }, (_, order) => {
      const [row, column] = transform(Math.floor(order / size), order % size);
      return row * size + column;
    }),
  );
}

/** 回転・裏返した8通り。1つ目は `cells` のまま。 */
export function listOrientations(size: number, cells: CellSet): CellSet[] {
  const cellIndices = listCells(cells);
  return getCellMoves(size).map((moves) =>
    cellIndices.reduce(
      (moved, cellIndex) => moved | moves[cellIndex]!,
      emptyCellSet,
    ),
  );
}

/** 回転・裏返しで重なるマスの集まりに共通の値。 */
export function getOrientationKey(size: number, cells: CellSet): CellSet {
  return listOrientations(size, cells).reduce((left, right) =>
    left < right ? left : right,
  );
}

/**
 * 2つの答えの近さ。小さいほど似ている。
 * - `oneAdded`: 押すマスが1つ多いか少ない。
 * - `oneShifted`: 押すマスの1つが、上下左右か斜めの隣へずれただけ。
 * - `oneMoved`: 押すマスの1つが、離れたマスへ動いただけ。
 */
export const lightsOffCloseness = {
  same: 0,
  oneAdded: 1,
  oneShifted: 2,
  oneMoved: 3,
  distinct: 4,
} as const;

export type LightsOffCloseness =
  (typeof lightsOffCloseness)[keyof typeof lightsOffCloseness];

function compareSolutions(
  size: number,
  left: CellSet,
  right: CellSet,
): LightsOffCloseness {
  const difference = left ^ right;
  const differenceCount = countCells(difference);
  if (differenceCount === 0) {
    return lightsOffCloseness.same;
  }
  if (differenceCount === 1) {
    return lightsOffCloseness.oneAdded;
  }
  if (differenceCount > 2 || countCells(left & difference) !== 1) {
    return lightsOffCloseness.distinct;
  }
  const [from = 0, to = 0] = listCells(difference);
  const distance = Math.max(
    Math.abs(Math.floor(from / size) - Math.floor(to / size)),
    Math.abs((from % size) - (to % size)),
  );
  return distance === 1
    ? lightsOffCloseness.oneShifted
    : lightsOffCloseness.oneMoved;
}

/** 同じ大きさの盤の答えどうしの、回転・裏返しで重ねたときのいちばん近い近さ。穴の位置は見ない。 */
export function measureLightsOffCloseness(
  size: number,
  solution: CellSet,
  otherOrientations: readonly CellSet[],
): LightsOffCloseness {
  return otherOrientations.reduce<LightsOffCloseness>((closest, other) => {
    const closeness = compareSolutions(size, solution, other);
    return closeness < closest ? closeness : closest;
  }, lightsOffCloseness.distinct);
}
