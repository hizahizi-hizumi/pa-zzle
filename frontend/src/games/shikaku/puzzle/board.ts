/** `clues` は行優先で並べる。 */
export type ShikakuBoard = {
  rows: number;
  columns: number;
  clues: readonly (number | null)[];
};

export type ShikakuCellPosition = { row: number; column: number };

export type ShikakuRectangle = {
  top: number;
  left: number;
  height: number;
  width: number;
};

const emptyNotation = ".";

const clueRadix = 36;

const clueNotationPattern = /^[1-9a-z]$/;

const minimumBoardSide = 2;

export function assertShikakuBoard({
  rows,
  columns,
  clues,
}: ShikakuBoard): void {
  const hasValidSides = [rows, columns].every(
    (side) => Number.isInteger(side) && side >= minimumBoardSide,
  );
  if (!hasValidSides) {
    throw new RangeError("Shikaku board sides must be integers of 2 or more");
  }

  if (clues.length !== rows * columns) {
    throw new RangeError("Shikaku board clues must fill the board");
  }

  const hasValidClues = clues.every(
    (clue) => clue === null || (Number.isInteger(clue) && clue > 0),
  );
  if (!hasValidClues) {
    throw new RangeError("Shikaku clues must be positive integers");
  }
}

function parseClue(notation: string): number | null {
  if (notation === emptyNotation) {
    return null;
  }
  if (!clueNotationPattern.test(notation)) {
    throw new RangeError(`Unknown Shikaku clue notation: ${notation}`);
  }
  return Number.parseInt(notation, clueRadix);
}

/** 1マスを1文字で書く。`.` は数字の無いマス、`1`〜`9` と `a`（10）〜`z`（35）は数字。 */
export function parseShikakuBoard(rows: readonly string[]): ShikakuBoard {
  const columns = rows[0]?.length ?? 0;
  if (rows.some((row) => row.length !== columns)) {
    throw new RangeError("Shikaku board rows must have the same length");
  }

  const board = {
    rows: rows.length,
    columns,
    clues: rows.flatMap((row) => Array.from(row, parseClue)),
  };
  assertShikakuBoard(board);
  return board;
}

export function formatShikakuBoard({
  rows,
  columns,
  clues,
}: ShikakuBoard): string[] {
  return Array.from({ length: rows }, (_, row) =>
    clues
      .slice(row * columns, (row + 1) * columns)
      .map((clue) => (clue === null ? emptyNotation : clue.toString(clueRadix)))
      .join(""),
  );
}

export function getShikakuCellPosition(
  { columns }: Pick<ShikakuBoard, "columns">,
  cellIndex: number,
): ShikakuCellPosition {
  return { row: Math.floor(cellIndex / columns), column: cellIndex % columns };
}

export function createShikakuRectangleBetweenCells(
  board: Pick<ShikakuBoard, "columns">,
  cellIndex: number,
  oppositeCellIndex: number,
): ShikakuRectangle {
  const start = getShikakuCellPosition(board, cellIndex);
  const end = getShikakuCellPosition(board, oppositeCellIndex);
  return {
    top: Math.min(start.row, end.row),
    left: Math.min(start.column, end.column),
    height: Math.abs(start.row - end.row) + 1,
    width: Math.abs(start.column - end.column) + 1,
  };
}

export function getShikakuRectangleArea({
  height,
  width,
}: ShikakuRectangle): number {
  return height * width;
}

export function isShikakuRectangleInsideBoard(
  { rows, columns }: ShikakuBoard,
  { top, left, height, width }: ShikakuRectangle,
): boolean {
  return (
    top >= 0 &&
    left >= 0 &&
    height > 0 &&
    width > 0 &&
    top + height <= rows &&
    left + width <= columns
  );
}

export function listShikakuRectangleCellIndices(
  { columns }: Pick<ShikakuBoard, "columns">,
  { top, left, height, width }: ShikakuRectangle,
): number[] {
  return Array.from({ length: height }, (_, rowOffset) =>
    Array.from(
      { length: width },
      (_, columnOffset) => (top + rowOffset) * columns + left + columnOffset,
    ),
  ).flat();
}

export function doShikakuRectanglesOverlap(
  one: ShikakuRectangle,
  other: ShikakuRectangle,
): boolean {
  return (
    one.top < other.top + other.height &&
    other.top < one.top + one.height &&
    one.left < other.left + other.width &&
    other.left < one.left + one.width
  );
}

export function areSameShikakuRectangles(
  one: ShikakuRectangle,
  other: ShikakuRectangle,
): boolean {
  return (
    one.top === other.top &&
    one.left === other.left &&
    one.height === other.height &&
    one.width === other.width
  );
}
