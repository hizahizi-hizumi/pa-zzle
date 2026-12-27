export type TentsSquare = "ground" | "tree";

/** `squares` は行優先で並べる。`rowTentCounts` は上から、`columnTentCounts` は左から並べた外の数字。 */
export type TentsBoard = {
  size: number;
  squares: readonly TentsSquare[];
  rowTentCounts: readonly number[];
  columnTentCounts: readonly number[];
};

/** `grass` はテントを張らないと決めた印。木のマスはいつも `null`。 */
export type TentsPlacement = "tent" | "grass" | null;

/** `TentsBoard` の `squares` と同じ並び。 */
export type TentsPlacements = readonly TentsPlacement[];

export type TentsCellPosition = { row: number; column: number };

export type TentsSolvedLayout = {
  board: TentsBoard;
  solution: TentsPlacements;
};

export const TENTS_MINIMUM_BOARD_SIZE = 2;

function isTentCounts(counts: readonly number[], size: number): boolean {
  return (
    counts.length === size &&
    counts.every((count) => Number.isInteger(count) && count >= 0)
  );
}

export function assertTentsBoard({
  size,
  squares,
  rowTentCounts,
  columnTentCounts,
}: TentsBoard): void {
  if (!Number.isInteger(size) || size < TENTS_MINIMUM_BOARD_SIZE) {
    throw new RangeError("Tents board size must be an integer of 2 or more");
  }
  if (squares.length !== size * size) {
    throw new RangeError("Tents board squares must fill a square board");
  }
  if (
    !isTentCounts(rowTentCounts, size) ||
    !isTentCounts(columnTentCounts, size)
  ) {
    throw new RangeError("Tents board must have a tent count for every line");
  }
}

export function getTentsCellPosition(
  size: number,
  cellIndex: number,
): TentsCellPosition {
  return { row: Math.floor(cellIndex / size), column: cellIndex % size };
}

export type TentsLineCounts = Pick<
  TentsBoard,
  "rowTentCounts" | "columnTentCounts"
>;

export function countTentsByLine(
  size: number,
  placements: TentsPlacements,
): TentsLineCounts {
  const rowTentCounts = Array<number>(size).fill(0);
  const columnTentCounts = Array<number>(size).fill(0);
  placements.forEach(function countTent(placement, cellIndex) {
    if (placement !== "tent") {
      return;
    }
    const { row, column } = getTentsCellPosition(size, cellIndex);
    rowTentCounts[row] = (rowTentCounts[row] ?? 0) + 1;
    columnTentCounts[column] = (columnTentCounts[column] ?? 0) + 1;
  });
  return { rowTentCounts, columnTentCounts };
}

const layoutNotations = ["T", "A", "."] as const;

type TentsLayoutNotation = (typeof layoutNotations)[number];

function isTentsLayoutNotation(value: string): value is TentsLayoutNotation {
  return (layoutNotations as readonly string[]).includes(value);
}

/** 答えのテントまで書いた盤面を読む。`T` は木、`A` はテント、`.` は空き地。外の数字は答えのテントを数えて作る。 */
export function parseTentsSolvedLayout(
  rows: readonly string[],
): TentsSolvedLayout {
  const size = rows.length;
  if (!rows.every((row) => row.length === size)) {
    throw new RangeError("Tents layout rows must match the board size");
  }

  const notations = rows.flatMap((row) =>
    Array.from(row, function parseNotation(notation) {
      if (!isTentsLayoutNotation(notation)) {
        throw new RangeError(`Unknown Tents layout notation: ${notation}`);
      }
      return notation;
    }),
  );
  const solution = notations.map(
    (notation): TentsPlacement => (notation === "A" ? "tent" : null),
  );
  const board: TentsBoard = {
    size,
    squares: notations.map((notation) =>
      notation === "T" ? "tree" : "ground",
    ),
    ...countTentsByLine(size, solution),
  };
  assertTentsBoard(board);
  return { board, solution };
}

export function createEmptyTentsPlacements(
  board: TentsBoard,
): TentsPlacement[] {
  return board.squares.map(() => null);
}

export function isTentsTreeCell(
  board: Pick<TentsBoard, "squares">,
  cellIndex: number,
): boolean {
  return board.squares[cellIndex] === "tree";
}

export function isTentsGroundCell(
  board: TentsBoard,
  cellIndex: number,
): boolean {
  return board.squares[cellIndex] === "ground";
}

type TentsCellOffset = { rowOffset: number; columnOffset: number };

const adjacentOffsets: readonly TentsCellOffset[] = [
  { rowOffset: -1, columnOffset: 0 },
  { rowOffset: 1, columnOffset: 0 },
  { rowOffset: 0, columnOffset: -1 },
  { rowOffset: 0, columnOffset: 1 },
];

const surroundingOffsets: readonly TentsCellOffset[] = [
  ...adjacentOffsets,
  { rowOffset: -1, columnOffset: -1 },
  { rowOffset: -1, columnOffset: 1 },
  { rowOffset: 1, columnOffset: -1 },
  { rowOffset: 1, columnOffset: 1 },
];

function listOffsetIndices(
  size: number,
  cellIndex: number,
  offsets: readonly TentsCellOffset[],
): number[] {
  const { row, column } = getTentsCellPosition(size, cellIndex);
  return offsets.flatMap(function getOffsetIndex({ rowOffset, columnOffset }) {
    const nextRow = row + rowOffset;
    const nextColumn = column + columnOffset;
    const inside =
      nextRow >= 0 && nextRow < size && nextColumn >= 0 && nextColumn < size;
    return inside ? [nextRow * size + nextColumn] : [];
  });
}

/** 上下左右のマス。木とテントが組になれる位置。 */
export function listTentsAdjacentIndices(
  size: number,
  cellIndex: number,
): number[] {
  return listOffsetIndices(size, cellIndex, adjacentOffsets);
}

/** 斜めを含むまわりのマス。テントどうしがくっつく位置。 */
export function listTentsSurroundingIndices(
  size: number,
  cellIndex: number,
): number[] {
  return listOffsetIndices(size, cellIndex, surroundingOffsets);
}
