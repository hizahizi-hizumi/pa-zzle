import {
  addCellToMask,
  addRectangleToMask,
  createFullMask,
  doMasksOverlap,
  hasCellInMask,
  MASK_WORDS,
  MAXIMUM_MASK_CELL_COUNT,
} from "@/games/shikaku/problem/generation/cell-mask";
import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";

/** 数字の順に並べた、まだ消えていない置き方の番号。 */
export type ShikakuReadingState = readonly (readonly number[])[];

/**
 * 数字ごとの四角の置き方（その数字だけを含み、数と面積が同じ四角）を番号で並べた盤面。
 * - `placementMasks`: 置き方の番号 × `MASK_WORDS` の位置から始まるマスの集合。
 * - `initialState`: 何も置いていないときの置き方。数字はマスの番号の順。
 */
export type ShikakuReadingBoard = {
  rows: number;
  columns: number;
  cellCount: number;
  fullMask: Int32Array;
  placements: readonly ShikakuRectangle[];
  placementMasks: Int32Array;
  initialState: ShikakuReadingState;
};

function listRectanglesAround(
  { rows, columns }: Pick<ShikakuBoard, "rows" | "columns">,
  cellIndex: number,
  area: number,
): ShikakuRectangle[] {
  const row = Math.floor(cellIndex / columns);
  const column = cellIndex % columns;
  const rectangles: ShikakuRectangle[] = [];
  for (let height = 1; height <= Math.min(rows, area); height += 1) {
    const width = area / height;
    if (!Number.isInteger(width) || width > columns) {
      continue;
    }
    for (
      let top = Math.max(0, row - height + 1);
      top <= Math.min(row, rows - height);
      top += 1
    ) {
      for (
        let left = Math.max(0, column - width + 1);
        left <= Math.min(column, columns - width);
        left += 1
      ) {
        rectangles.push({ top, left, height, width });
      }
    }
  }
  return rectangles;
}

export function createShikakuReadingBoard(
  board: ShikakuBoard,
): ShikakuReadingBoard {
  const { rows, columns, clues } = board;
  if (clues.length > MAXIMUM_MASK_CELL_COUNT) {
    throw new RangeError("Shikaku board has too many cells to analyze");
  }

  const clueMask = new Int32Array(MASK_WORDS);
  clues.forEach((clue, cellIndex) => {
    if (clue !== null) {
      addCellToMask(clueMask, 0, cellIndex);
    }
  });

  const placements: ShikakuRectangle[] = [];
  const maskWords: number[] = [];
  const initialState: number[][] = [];
  const mask = new Int32Array(MASK_WORDS);
  const otherClueMask = new Int32Array(MASK_WORDS);
  clues.forEach((clue, cellIndex) => {
    if (clue === null) {
      return;
    }
    otherClueMask.set(clueMask);
    otherClueMask[cellIndex >> 5]! &= ~(1 << (cellIndex & 31));
    const placementIds: number[] = [];
    for (const rectangle of listRectanglesAround(board, cellIndex, clue)) {
      mask.fill(0);
      addRectangleToMask(mask, 0, columns, rectangle);
      if (!doMasksOverlap(mask, 0, otherClueMask, 0)) {
        placementIds.push(placements.length);
        placements.push(rectangle);
        maskWords.push(...mask);
      }
    }
    initialState.push(placementIds);
  });

  return {
    rows,
    columns,
    cellCount: clues.length,
    fullMask: createFullMask(clues.length),
    placements,
    placementMasks: Int32Array.from(maskWords),
    initialState,
  };
}

export function hasPlacementCell(
  { placementMasks }: ShikakuReadingBoard,
  placementId: number,
  cellIndex: number,
): boolean {
  return hasCellInMask(placementMasks, placementId * MASK_WORDS, cellIndex);
}

/** 数字を1つの置き方に決め、重なるほかの数字の置き方を消した状態。 */
export function placeShikakuRectangle(
  { placementMasks }: ShikakuReadingBoard,
  state: ShikakuReadingState,
  clueIndex: number,
  placementId: number,
): ShikakuReadingState {
  const placedOffset = placementId * MASK_WORDS;
  return state.map((placementIds, index) =>
    index === clueIndex
      ? [placementId]
      : placementIds.filter(
          (id) =>
            !doMasksOverlap(
              placementMasks,
              id * MASK_WORDS,
              placementMasks,
              placedOffset,
            ),
        ),
  );
}

/** どの数字からも届かないマスが無いか。 */
export function isEveryCellReachable(
  { fullMask, placementMasks }: ShikakuReadingBoard,
  state: ShikakuReadingState,
): boolean {
  let word0 = 0;
  let word1 = 0;
  let word2 = 0;
  let word3 = 0;
  for (const placementIds of state) {
    for (const placementId of placementIds) {
      const offset = placementId * MASK_WORDS;
      word0 |= placementMasks[offset]!;
      word1 |= placementMasks[offset + 1]!;
      word2 |= placementMasks[offset + 2]!;
      word3 |= placementMasks[offset + 3]!;
    }
  }
  return (
    word0 === fullMask[0] &&
    word1 === fullMask[1] &&
    word2 === fullMask[2] &&
    word3 === fullMask[3]
  );
}

/** `placeShikakuRectangle` で置いた後の、`isEveryCellReachable` の値。状態を作らずに求める。 */
export function isEveryCellReachableAfterPlacing(
  { fullMask, placementMasks }: ShikakuReadingBoard,
  state: ShikakuReadingState,
  clueIndex: number,
  placementId: number,
): boolean {
  const placedOffset = placementId * MASK_WORDS;
  const placed0 = placementMasks[placedOffset]!;
  const placed1 = placementMasks[placedOffset + 1]!;
  const placed2 = placementMasks[placedOffset + 2]!;
  const placed3 = placementMasks[placedOffset + 3]!;
  let word0 = placed0;
  let word1 = placed1;
  let word2 = placed2;
  let word3 = placed3;
  for (let index = 0; index < state.length; index += 1) {
    if (index === clueIndex) {
      continue;
    }
    for (const id of state[index]!) {
      const offset = id * MASK_WORDS;
      const other0 = placementMasks[offset]!;
      const other1 = placementMasks[offset + 1]!;
      const other2 = placementMasks[offset + 2]!;
      const other3 = placementMasks[offset + 3]!;
      if (
        ((other0 & placed0) |
          (other1 & placed1) |
          (other2 & placed2) |
          (other3 & placed3)) ===
        0
      ) {
        word0 |= other0;
        word1 |= other1;
        word2 |= other2;
        word3 |= other3;
      }
    }
  }
  return (
    word0 === fullMask[0] &&
    word1 === fullMask[1] &&
    word2 === fullMask[2] &&
    word3 === fullMask[3]
  );
}
