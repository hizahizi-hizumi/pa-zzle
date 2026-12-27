import type {
  PackingPuzzleCell,
  PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

/** `openCells` は行優先で並べ、欠けと穴を `false` にする。 */
export type PackingPuzzleFrame = {
  rowCount: number;
  columnCount: number;
  openCells: readonly boolean[];
};

/** `pieces` は始めの向きの形で持つ。 */
export type PackingPuzzleBoard = {
  frame: PackingPuzzleFrame;
  pieces: readonly PackingPuzzleShape[];
};

/**
 * - `rotation`: 始めの向きから時計回りに90度回した回数。向きの種類の数で一周する。
 * - `position`: 枠に置いた形の、外接する四角の左上のマス。手元にあれば `null`。
 */
export type PackingPuzzlePieceState = {
  rotation: number;
  position: PackingPuzzleCell | null;
};

/** `PackingPuzzleBoard` の `pieces` と同じ並び。 */
export type PackingPuzzleState = readonly PackingPuzzlePieceState[];

export function createInitialPackingPuzzleState({
  pieces,
}: PackingPuzzleBoard): PackingPuzzleState {
  return pieces.map(() => ({ rotation: 0, position: null }));
}

export function isInitialPackingPuzzleState(
  state: PackingPuzzleState,
): boolean {
  return state.every(
    ({ rotation, position }) => rotation === 0 && position === null,
  );
}

export function isPackingPuzzleOpenCell(
  { rowCount, columnCount, openCells }: PackingPuzzleFrame,
  { row, column }: PackingPuzzleCell,
): boolean {
  return (
    row >= 0 &&
    row < rowCount &&
    column >= 0 &&
    column < columnCount &&
    openCells[row * columnCount + column] === true
  );
}

export function listPackingPuzzleOpenCells({
  columnCount,
  openCells,
}: PackingPuzzleFrame): PackingPuzzleCell[] {
  return openCells.flatMap((open, index) =>
    open
      ? [{ row: Math.floor(index / columnCount), column: index % columnCount }]
      : [],
  );
}
