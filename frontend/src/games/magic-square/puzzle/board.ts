export type MagicSquareCell = number | null;

export type MagicSquareBoard = {
  size: number;
  cells: readonly MagicSquareCell[];
};

export type MagicSquareLine =
  | { kind: "row"; index: number }
  | { kind: "column"; index: number }
  | { kind: "diagonal"; from: "top-left" | "top-right" };

export type MagicSquareCellPosition = { row: number; column: number };

export function getMagicSquareMaxValue(size: number): number {
  return size * size;
}

export function getMagicSquareMagicSum(size: number): number {
  return (size * (size * size + 1)) / 2;
}

export function isMagicSquareValue(size: number, value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= 1 &&
    value <= getMagicSquareMaxValue(size)
  );
}

export function isMagicSquareCellIndex(
  size: number,
  cellIndex: number,
): boolean {
  return (
    Number.isInteger(cellIndex) && cellIndex >= 0 && cellIndex < size * size
  );
}

export function assertMagicSquareBoard(board: MagicSquareBoard): void {
  const { size, cells } = board;
  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError("Magic square board size must be a positive integer");
  }
  if (cells.length !== size * size) {
    throw new RangeError("Magic square board cells must fill a square board");
  }

  const placedValues = cells.filter((cell) => cell !== null);
  if (!placedValues.every((value) => isMagicSquareValue(size, value))) {
    throw new RangeError(
      `Magic square board values must be from 1 to ${getMagicSquareMaxValue(size)}`,
    );
  }
  if (new Set(placedValues).size !== placedValues.length) {
    throw new RangeError("Magic square board must not repeat a value");
  }
}

export function parseMagicSquareBoard(
  rows: readonly string[],
): MagicSquareBoard {
  const size = rows.length;
  const cells = rows.flatMap(function parseRow(row) {
    const notations = row.trim().split(/\s+/);
    if (notations.length !== size) {
      throw new RangeError("Magic square board rows must match the board size");
    }
    return notations.map(function parseCell(notation): MagicSquareCell {
      if (notation === ".") {
        return null;
      }
      if (!/^[1-9][0-9]*$/.test(notation)) {
        throw new RangeError(`Unknown magic square cell notation: ${notation}`);
      }
      return Number(notation);
    });
  });
  const board = { size, cells };
  assertMagicSquareBoard(board);
  return board;
}

export function getMagicSquareCellPosition(
  size: number,
  cellIndex: number,
): MagicSquareCellPosition {
  return { row: Math.floor(cellIndex / size), column: cellIndex % size };
}

export function listMagicSquareLines(size: number): MagicSquareLine[] {
  const indices = Array.from({ length: size }, (_, index) => index);
  return [
    ...indices.map((index): MagicSquareLine => ({ kind: "row", index })),
    ...indices.map((index): MagicSquareLine => ({ kind: "column", index })),
    { kind: "diagonal", from: "top-left" },
    { kind: "diagonal", from: "top-right" },
  ];
}

export function getMagicSquareLineCellIndices(
  size: number,
  line: MagicSquareLine,
): number[] {
  return Array.from({ length: size }, function getCellIndex(_, position) {
    if (line.kind === "row") {
      return line.index * size + position;
    }
    if (line.kind === "column") {
      return position * size + line.index;
    }
    return line.from === "top-left"
      ? position * size + position
      : position * size + (size - 1 - position);
  });
}

export function isSameMagicSquareLine(
  left: MagicSquareLine,
  right: MagicSquareLine,
): boolean {
  if (left.kind === "diagonal" || right.kind === "diagonal") {
    return (
      left.kind === "diagonal" &&
      right.kind === "diagonal" &&
      left.from === right.from
    );
  }
  return left.kind === right.kind && left.index === right.index;
}

export function listMagicSquareLinesThroughCell(
  size: number,
  cellIndex: number,
): MagicSquareLine[] {
  return listMagicSquareLines(size).filter((line) =>
    getMagicSquareLineCellIndices(size, line).includes(cellIndex),
  );
}
