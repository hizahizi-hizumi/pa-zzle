/** マスの番号は左上から右へ数えた 0〜35。32ビットの整数1つに収まらないので、上3行と下3行を18ビットずつに分けて持つ。 */
export type TsumeReversiCellSet = {
  upper: number;
  lower: number;
};

const HALF_CELL_COUNT = 18;

export const emptyTsumeReversiCellSet: TsumeReversiCellSet = {
  upper: 0,
  lower: 0,
};

export function createTsumeReversiCellSet(
  cellIndices: readonly number[],
): TsumeReversiCellSet {
  let upper = 0;
  let lower = 0;
  for (const cellIndex of cellIndices) {
    if (cellIndex < HALF_CELL_COUNT) upper |= 1 << cellIndex;
    else lower |= 1 << (cellIndex - HALF_CELL_COUNT);
  }
  return { upper, lower };
}

export function hasTsumeReversiCell(
  { upper, lower }: TsumeReversiCellSet,
  cellIndex: number,
): boolean {
  return cellIndex < HALF_CELL_COUNT
    ? ((upper >>> cellIndex) & 1) === 1
    : ((lower >>> (cellIndex - HALF_CELL_COUNT)) & 1) === 1;
}

export function isEmptyTsumeReversiCellSet({
  upper,
  lower,
}: TsumeReversiCellSet): boolean {
  return upper === 0 && lower === 0;
}

export function uniteTsumeReversiCellSets(
  left: TsumeReversiCellSet,
  right: TsumeReversiCellSet,
): TsumeReversiCellSet {
  return { upper: left.upper | right.upper, lower: left.lower | right.lower };
}

export function subtractTsumeReversiCellSet(
  from: TsumeReversiCellSet,
  removed: TsumeReversiCellSet,
): TsumeReversiCellSet {
  return {
    upper: from.upper & ~removed.upper,
    lower: from.lower & ~removed.lower,
  };
}

export function intersectsTsumeReversiCellSet(
  left: TsumeReversiCellSet,
  right: TsumeReversiCellSet,
): boolean {
  return (left.upper & right.upper) !== 0 || (left.lower & right.lower) !== 0;
}

export function listTsumeReversiCells(cells: TsumeReversiCellSet): number[] {
  return Array.from(
    { length: HALF_CELL_COUNT * 2 },
    (_, cellIndex) => cellIndex,
  ).filter((cellIndex) => hasTsumeReversiCell(cells, cellIndex));
}

function countBits(bits: number): number {
  let count = 0;
  for (let rest = bits; rest !== 0; rest &= rest - 1) count += 1;
  return count;
}

export function countTsumeReversiCells({
  upper,
  lower,
}: TsumeReversiCellSet): number {
  return countBits(upper) + countBits(lower);
}

/** マスの集まりごとに異なる数。36ビットなので、倍精度の数で誤差なく表せる。 */
export function toTsumeReversiCellSetKey({
  upper,
  lower,
}: TsumeReversiCellSet): number {
  return upper * 2 ** HALF_CELL_COUNT + lower;
}
