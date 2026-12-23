/** 同じ番号の丸2つのマス。並びの位置が線の番号（0 始まり）になる。 */
export type LineConnectPair = readonly [number, number];

// マス番号は行優先（row * width + column）。
export type LineConnectBoard = {
  width: number;
  height: number;
  pairs: readonly LineConnectPair[];
};

export const lineConnectDirections = ["up", "right", "down", "left"] as const;

export type LineConnectDirection = (typeof lineConnectDirections)[number];

const directionOffsets = {
  up: { row: -1, column: 0 },
  right: { row: 0, column: 1 },
  down: { row: 1, column: 0 },
  left: { row: 0, column: -1 },
} as const satisfies Record<
  LineConnectDirection,
  { row: number; column: number }
>;

export type LineConnectCellPosition = { row: number; column: number };

type LineConnectBoardSize = Pick<LineConnectBoard, "width" | "height">;

export function getLineConnectCellPosition(
  { width }: Pick<LineConnectBoard, "width">,
  cell: number,
): LineConnectCellPosition {
  return { row: Math.floor(cell / width), column: cell % width };
}

export function countLineConnectCells({
  width,
  height,
}: LineConnectBoardSize): number {
  return width * height;
}

export function listLineConnectCells(size: LineConnectBoardSize): number[] {
  return Array.from({ length: countLineConnectCells(size) }, (_, cell) => cell);
}

export function getLineConnectNeighborCell(
  { width, height }: LineConnectBoardSize,
  cell: number,
  direction: LineConnectDirection,
): number | null {
  const position = getLineConnectCellPosition({ width }, cell);
  const offset = directionOffsets[direction];
  const row = position.row + offset.row;
  const column = position.column + offset.column;
  if (row < 0 || row >= height || column < 0 || column >= width) {
    return null;
  }
  return row * width + column;
}

export function areLineConnectCellsAdjacent(
  size: LineConnectBoardSize,
  left: number,
  right: number,
): boolean {
  return lineConnectDirections.some(
    (direction) => getLineConnectNeighborCell(size, left, direction) === right,
  );
}

/** そのマスに丸があれば、丸の線の番号。 */
export function findLineConnectTerminalLine(
  { pairs }: Pick<LineConnectBoard, "pairs">,
  cell: number,
): number | null {
  const line = pairs.findIndex((pair) => pair.includes(cell));
  return line < 0 ? null : line;
}

export function assertLineConnectBoard({
  width,
  height,
  pairs,
}: LineConnectBoard): void {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1
  ) {
    throw new RangeError("Line Connect board sides must be positive integers");
  }
  const terminals = pairs.flat();
  if (
    terminals.length === 0 ||
    new Set(terminals).size !== terminals.length ||
    !terminals.every(
      (cell) => Number.isInteger(cell) && cell >= 0 && cell < width * height,
    )
  ) {
    throw new RangeError(
      "Line Connect terminals must be distinct cells on the board",
    );
  }
}

const emptyNotation = ".";
const lineNotations = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** 1行が1つの文字列で、丸のマスは線の番号の順の英大文字、ほかのマスは `.`。 */
export function parseLineConnectBoard(
  rows: readonly string[],
): LineConnectBoard {
  const width = rows[0]?.length ?? 0;
  if (rows.some((row) => row.length !== width)) {
    throw new RangeError("Line Connect notation rows must have the same width");
  }
  const cellsByLine = new Map<number, number[]>();
  for (const [cell, notation] of Array.from(rows.join("")).entries()) {
    if (notation === emptyNotation) {
      continue;
    }
    const line = lineNotations.indexOf(notation);
    if (line < 0) {
      throw new RangeError(`Unknown Line Connect cell notation: ${notation}`);
    }
    cellsByLine.set(line, [...(cellsByLine.get(line) ?? []), cell]);
  }
  const pairs = Array.from({ length: cellsByLine.size }, (_, line) => {
    const [first, second, ...rest] = cellsByLine.get(line) ?? [];
    if (first === undefined || second === undefined || rest.length > 0) {
      throw new RangeError(
        "Line Connect notation must have two terminals for each line from A",
      );
    }
    return [first, second] as const;
  });
  const board = { width, height: rows.length, pairs };
  assertLineConnectBoard(board);
  return board;
}

/** {@link parseLineConnectBoard} の記法の行。 */
export function formatLineConnectBoard(board: LineConnectBoard): string[] {
  return Array.from({ length: board.height }, (_, row) =>
    Array.from({ length: board.width }, (__, column) => {
      const line = findLineConnectTerminalLine(
        board,
        row * board.width + column,
      );
      return line === null ? emptyNotation : lineNotations[line];
    }).join(""),
  );
}
