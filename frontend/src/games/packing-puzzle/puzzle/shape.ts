export type PackingPuzzleCell = { row: number; column: number };

/** `cells` は外接する四角の左上を原点とし、行優先で並べる。 */
export type PackingPuzzleShape = {
  rowCount: number;
  columnCount: number;
  cells: readonly PackingPuzzleCell[];
};

const quarterTurnCount = 4;

export function createPackingPuzzleShape(
  cells: readonly PackingPuzzleCell[],
): PackingPuzzleShape {
  if (cells.length === 0) {
    throw new RangeError("Packing puzzle shape must have a cell");
  }
  const top = Math.min(...cells.map(({ row }) => row));
  const left = Math.min(...cells.map(({ column }) => column));
  const normalized = cells
    .map(({ row, column }) => ({ row: row - top, column: column - left }))
    .toSorted(
      (first, second) => first.row - second.row || first.column - second.column,
    );
  return {
    rowCount: Math.max(...normalized.map(({ row }) => row)) + 1,
    columnCount: Math.max(...normalized.map(({ column }) => column)) + 1,
    cells: normalized,
  };
}

function turnClockwise({
  rowCount,
  cells,
}: PackingPuzzleShape): PackingPuzzleShape {
  return createPackingPuzzleShape(
    cells.map(({ row, column }) => ({
      row: column,
      column: rowCount - 1 - row,
    })),
  );
}

export function rotatePackingPuzzleShape(
  shape: PackingPuzzleShape,
  quarterTurns: number,
): PackingPuzzleShape {
  let rotated = shape;
  for (let turn = 0; turn < quarterTurns; turn += 1) {
    rotated = turnClockwise(rotated);
  }
  return rotated;
}

export function isSamePackingPuzzleShape(
  first: PackingPuzzleShape,
  second: PackingPuzzleShape,
): boolean {
  return (
    first.cells.length === second.cells.length &&
    first.cells.every(
      ({ row, column }, index) =>
        second.cells[index]?.row === row &&
        second.cells[index]?.column === column,
    )
  );
}

/** 90度ずつ回したときの違う向きの数。正方形は1、180度で元に戻る形は2。 */
export function countPackingPuzzleOrientations(
  shape: PackingPuzzleShape,
): number {
  let rotated = turnClockwise(shape);
  let count = 1;
  while (
    count < quarterTurnCount &&
    !isSamePackingPuzzleShape(rotated, shape)
  ) {
    rotated = turnClockwise(rotated);
    count += 1;
  }
  return count;
}

/** 回すと重なる形は同じ、裏返さないと重ならない形は違うキーになる。 */
export function getPackingPuzzleRotationKey(shape: PackingPuzzleShape): string {
  const keys = Array.from({ length: quarterTurnCount }, (_, quarterTurns) =>
    rotatePackingPuzzleShape(shape, quarterTurns)
      .cells.map(({ row, column }) => `${row}${column}`)
      .join(" "),
  );
  return keys.toSorted()[0]!;
}

export function getPackingPuzzleShapeLength({
  rowCount,
  columnCount,
}: PackingPuzzleShape): number {
  return Math.max(rowCount, columnCount);
}

export function isPackingPuzzleShapeConnected({
  cells,
}: PackingPuzzleShape): boolean {
  const reached = new Set([cells[0]!]);
  // Set は反復中に足した要素も回るので、つながるマスが尽きるまで広がる。
  for (const { row, column } of reached) {
    for (const cell of cells) {
      if (Math.abs(cell.row - row) + Math.abs(cell.column - column) === 1) {
        reached.add(cell);
      }
    }
  }
  return reached.size === cells.length;
}
