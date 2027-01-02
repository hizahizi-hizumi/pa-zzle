import type { PipeDirection, PipeKind } from "@/games/pipe-puzzle/puzzle/pipe";

/** マスの番号は左上から右へ数える。`pipes` は、マスの番号の順。 */
export type PipePuzzleBoard = {
  columns: number;
  rows: number;
  pipes: readonly PipeKind[];
};

/** どちらもマスの番号の順。`turns` の数え方は `listPipeOpenings` を参照。 */
export type PipePuzzleBoardState = {
  turns: readonly number[];
  locks: readonly boolean[];
};

export type PipePuzzleCellPosition = { row: number; column: number };

const neighborOffsets = {
  up: { row: -1, column: 0 },
  right: { row: 0, column: 1 },
  down: { row: 1, column: 0 },
  left: { row: 0, column: -1 },
} as const satisfies Record<PipeDirection, PipePuzzleCellPosition>;

export function getPipePuzzleCellPosition(
  { columns }: Pick<PipePuzzleBoard, "columns">,
  cellIndex: number,
): PipePuzzleCellPosition {
  return {
    row: Math.floor(cellIndex / columns),
    column: cellIndex % columns,
  };
}

/** 盤の外へ出るときは `null`。盤の向かい合う端はつながらない。 */
export function findPipePuzzleNeighborCell(
  board: PipePuzzleBoard,
  cellIndex: number,
  direction: PipeDirection,
): number | null {
  const position = getPipePuzzleCellPosition(board, cellIndex);
  const offset = neighborOffsets[direction];
  const row = position.row + offset.row;
  const column = position.column + offset.column;
  return row < 0 || row >= board.rows || column < 0 || column >= board.columns
    ? null
    : row * board.columns + column;
}

/** 水の出る、盤の真ん中のマス。 */
export function getPipePuzzleSourceCell({
  columns,
  rows,
}: Pick<PipePuzzleBoard, "columns" | "rows">): number {
  return Math.floor(rows / 2) * columns + Math.floor(columns / 2);
}

export function createUnlockedPipePuzzleState(
  turns: readonly number[],
): PipePuzzleBoardState {
  return { turns, locks: turns.map(() => false) };
}
