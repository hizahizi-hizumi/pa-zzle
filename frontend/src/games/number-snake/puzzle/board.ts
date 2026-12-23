/** マスごとの数字を行優先で並べる。数字の無いマスは `null`。 */
export type NumberSnakeNumbers = readonly (number | null)[];

export type NumberSnakeBoard = {
  size: number;
  givens: NumberSnakeNumbers;
};

export type NumberSnakeCellPosition = { row: number; column: number };

const minimumBoardSize = 2;
const emptyCellNotation = ".";

export function getNumberSnakeLastNumber({
  size,
}: Pick<NumberSnakeBoard, "size">): number {
  return size * size;
}

export function listNumberSnakeCellsByNumber(
  numbers: NumberSnakeNumbers,
): ReadonlyMap<number, number> {
  return new Map(
    numbers.flatMap((number, cellIndex) =>
      number === null ? [] : [[number, cellIndex] as const],
    ),
  );
}

export function assertNumberSnakeBoard(board: NumberSnakeBoard): void {
  const { size, givens } = board;
  if (!Number.isInteger(size) || size < minimumBoardSize) {
    throw new RangeError(
      "Number Snake board size must be an integer of 2 or more",
    );
  }

  const lastNumber = getNumberSnakeLastNumber(board);
  if (givens.length !== lastNumber) {
    throw new RangeError("Number Snake givens must fill a square board");
  }

  const shown = givens.filter((number) => number !== null);
  const inRange = shown.every(
    (number) => Number.isInteger(number) && number >= 1 && number <= lastNumber,
  );
  if (!inRange || new Set(shown).size !== shown.length) {
    throw new RangeError(
      "Number Snake givens must be distinct numbers on the path",
    );
  }

  if (!shown.includes(1) || !shown.includes(lastNumber)) {
    throw new RangeError(
      "Number Snake givens must include the first and last numbers",
    );
  }
}

/** 1行を、空白で区切った数字と `.`（数字の無いマス）で書く。 */
export function parseNumberSnakeNumbers(
  rows: readonly string[],
): (number | null)[] {
  return rows.flatMap((row) =>
    row
      .trim()
      .split(/\s+/)
      .map((notation) =>
        notation === emptyCellNotation ? null : Number(notation),
      ),
  );
}

export function parseNumberSnakeBoard(
  rows: readonly string[],
): NumberSnakeBoard {
  const board = { size: rows.length, givens: parseNumberSnakeNumbers(rows) };
  assertNumberSnakeBoard(board);
  return board;
}

export function getNumberSnakeCellPosition(
  size: number,
  cellIndex: number,
): NumberSnakeCellPosition {
  return { row: Math.floor(cellIndex / size), column: cellIndex % size };
}

/** 縦・横・斜めに、1つのマスから隣へ何回移れば着くか。 */
export function getNumberSnakeCellDistance(
  size: number,
  cellIndex: number,
  otherCellIndex: number,
): number {
  const cell = getNumberSnakeCellPosition(size, cellIndex);
  const other = getNumberSnakeCellPosition(size, otherCellIndex);
  return Math.max(
    Math.abs(cell.row - other.row),
    Math.abs(cell.column - other.column),
  );
}

export function isNumberSnakeGivenCell(
  { givens }: NumberSnakeBoard,
  cellIndex: number,
): boolean {
  return typeof givens[cellIndex] === "number";
}

export function listUnplacedNumberSnakeNumbers(
  numbers: NumberSnakeNumbers,
): number[] {
  const placed = new Set(numbers);
  return numbers.flatMap((_, cellIndex) => {
    const number = cellIndex + 1;
    return placed.has(number) ? [] : [number];
  });
}

/** `number` の前と後ろで、それぞれいちばん近い盤面にある数字。 */
export function findSurroundingNumberSnakeNumbers(
  numbers: NumberSnakeNumbers,
  number: number,
): { before: number | null; after: number | null } {
  const placed = numbers.filter((other) => other !== null);
  const before = Math.max(...placed.filter((other) => other < number));
  const after = Math.min(...placed.filter((other) => other > number));
  return {
    before: Number.isFinite(before) ? before : null,
    after: Number.isFinite(after) ? after : null,
  };
}
