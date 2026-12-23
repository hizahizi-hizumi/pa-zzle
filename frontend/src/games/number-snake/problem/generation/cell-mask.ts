/** マスの集まり。マスごとに1ビットを割り当て、行の右端に使わないビットを1つ挟んで、隣の行へ回り込まないようにする。 */
export type CellMask = bigint;

export const NO_CELLS: CellMask = 0n;

export type CellGrid = {
  size: number;
  rowShift: bigint;
  allCells: CellMask;
  /** マスの番号（行×一辺＋列）ごとの、そのマスだけの集まり。 */
  cellMasks: readonly CellMask[];
  cellIndexByMask: ReadonlyMap<CellMask, number>;
  /** マスの番号ごとの、隣り合うマスの集まり。 */
  neighborMasks: readonly CellMask[];
};

function expandMask(
  mask: CellMask,
  rowShift: bigint,
  allCells: CellMask,
): CellMask {
  const sides = (mask << 1n) | (mask >> 1n);
  const line = mask | sides;
  return (sides | (line << rowShift) | (line >> rowShift)) & allCells;
}

export function createCellGrid(size: number): CellGrid {
  const cellMasks = Array.from(
    { length: size * size },
    (_, cellIndex) =>
      1n <<
      BigInt(Math.floor(cellIndex / size) * (size + 1) + (cellIndex % size)),
  );
  const rowShift = BigInt(size + 1);
  const allCells = cellMasks.reduce((mask, cell) => mask | cell, NO_CELLS);
  return {
    size,
    rowShift,
    allCells,
    cellMasks,
    cellIndexByMask: new Map(cellMasks.map((mask, index) => [mask, index])),
    neighborMasks: cellMasks.map((mask) =>
      expandMask(mask, rowShift, allCells),
    ),
  };
}

/** `mask` のどれかのマスと隣り合うマス。 */
export function expandCells(
  { rowShift, allCells }: CellGrid,
  mask: CellMask,
): CellMask {
  return expandMask(mask, rowShift, allCells);
}

export function getCellMask(
  { cellMasks }: CellGrid,
  cellIndex: number,
): CellMask {
  return cellMasks[cellIndex] ?? NO_CELLS;
}

/** `mask` が1マスのときの、そのマスの番号。 */
export function getOnlyCellIndex(
  { cellIndexByMask }: CellGrid,
  mask: CellMask,
): number {
  const cellIndex = cellIndexByMask.get(mask);
  if (cellIndex === undefined) {
    throw new RangeError("Mask must have exactly one cell");
  }
  return cellIndex;
}

/** マスの番号の小さい順に、1マスずつの集まりにする。 */
export function splitCells(mask: CellMask): CellMask[] {
  const cells: CellMask[] = [];
  for (let rest = mask; rest !== NO_CELLS; ) {
    const cell = rest & -rest;
    cells.push(cell);
    rest ^= cell;
  }
  return cells;
}

export function countCells(mask: CellMask): number {
  let count = 0;
  for (let rest = mask; rest !== NO_CELLS; rest &= rest - 1n) {
    count += 1;
  }
  return count;
}

export function hasAtMostOneCell(mask: CellMask): boolean {
  return (mask & (mask - 1n)) === NO_CELLS;
}
