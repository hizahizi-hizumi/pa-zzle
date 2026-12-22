export type LightUpClue = 0 | 1 | 2 | 3 | 4;

export type LightUpSquare =
  | { kind: "white" }
  | { kind: "black"; clue: LightUpClue | null };

/** `squares` は行優先で並べる。 */
export type LightUpBoard = {
  size: number;
  squares: readonly LightUpSquare[];
};

/** `mark` はカメラを置かないと決めた印。黒いマスはいつも `null`。 */
export type LightUpPlacement = "bulb" | "mark" | null;

/** `LightUpBoard` の `squares` と同じ並び。 */
export type LightUpPlacements = readonly LightUpPlacement[];

export type LightUpCellPosition = { row: number; column: number };

const whiteSquare = { kind: "white" } as const satisfies LightUpSquare;

const squareByNotation = {
  ".": whiteSquare,
  "#": { kind: "black", clue: null },
  "0": { kind: "black", clue: 0 },
  "1": { kind: "black", clue: 1 },
  "2": { kind: "black", clue: 2 },
  "3": { kind: "black", clue: 3 },
  "4": { kind: "black", clue: 4 },
} as const satisfies Record<string, LightUpSquare>;

type LightUpSquareNotation = keyof typeof squareByNotation;

function isLightUpSquareNotation(
  value: string,
): value is LightUpSquareNotation {
  return Object.hasOwn(squareByNotation, value);
}

const minimumBoardSize = 2;

export function assertLightUpBoard(board: LightUpBoard): void {
  if (!Number.isInteger(board.size) || board.size < minimumBoardSize) {
    throw new RangeError("Light Up board size must be an integer of 2 or more");
  }

  if (board.squares.length !== board.size * board.size) {
    throw new RangeError("Light Up board squares must fill a square board");
  }
}

export function parseLightUpBoard(rows: readonly string[]): LightUpBoard {
  const isSquare = rows.every((row) => row.length === rows.length);
  if (!isSquare) {
    throw new RangeError("Light Up board rows must match the board size");
  }

  const squares = rows.flatMap(function parseRow(row) {
    return Array.from(row, function parseSquare(notation) {
      if (!isLightUpSquareNotation(notation)) {
        throw new RangeError(`Unknown Light Up square notation: ${notation}`);
      }
      return squareByNotation[notation];
    });
  });
  const board = { size: rows.length, squares };
  assertLightUpBoard(board);
  return board;
}

function formatSquare(square: LightUpSquare): string {
  if (square.kind === "white") {
    return ".";
  }
  return square.clue === null ? "#" : String(square.clue);
}

export function formatLightUpBoard(board: LightUpBoard): string[] {
  return Array.from({ length: board.size }, function formatRow(_, row) {
    return board.squares
      .slice(row * board.size, (row + 1) * board.size)
      .map(formatSquare)
      .join("");
  });
}

export function createEmptyLightUpPlacements(
  board: LightUpBoard,
): LightUpPlacement[] {
  return board.squares.map(() => null);
}

export function getLightUpCellPosition(
  size: number,
  cellIndex: number,
): LightUpCellPosition {
  return { row: Math.floor(cellIndex / size), column: cellIndex % size };
}

export function isLightUpWhiteCell(
  board: LightUpBoard,
  cellIndex: number,
): boolean {
  return board.squares[cellIndex]?.kind === "white";
}

const directions = [
  { rowOffset: -1, columnOffset: 0 },
  { rowOffset: 1, columnOffset: 0 },
  { rowOffset: 0, columnOffset: -1 },
  { rowOffset: 0, columnOffset: 1 },
] as const;

export function listLightUpNeighborIndices(
  size: number,
  cellIndex: number,
): number[] {
  const { row, column } = getLightUpCellPosition(size, cellIndex);
  return directions.flatMap(function getNeighbor({ rowOffset, columnOffset }) {
    const nextRow = row + rowOffset;
    const nextColumn = column + columnOffset;
    const inside =
      nextRow >= 0 && nextRow < size && nextColumn >= 0 && nextColumn < size;
    return inside ? [nextRow * size + nextColumn] : [];
  });
}

/** `cellIndex` に置いたカメラの視界に入る白いマス。そのマス自身は含めない。 */
export function listLightUpSightIndices(
  board: LightUpBoard,
  cellIndex: number,
): number[] {
  if (!isLightUpWhiteCell(board, cellIndex)) {
    return [];
  }

  const { size } = board;
  const { row, column } = getLightUpCellPosition(size, cellIndex);
  return directions.flatMap(function walk({ rowOffset, columnOffset }) {
    const indices: number[] = [];
    let nextRow = row + rowOffset;
    let nextColumn = column + columnOffset;
    while (
      nextRow >= 0 &&
      nextRow < size &&
      nextColumn >= 0 &&
      nextColumn < size &&
      isLightUpWhiteCell(board, nextRow * size + nextColumn)
    ) {
      indices.push(nextRow * size + nextColumn);
      nextRow += rowOffset;
      nextColumn += columnOffset;
    }
    return indices;
  });
}
