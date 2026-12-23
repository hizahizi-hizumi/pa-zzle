import {
  addMaskToMask,
  doMasksOverlap,
  hasCellInMask,
  MASK_WORDS,
} from "@/games/shikaku/problem/generation/cell-mask";
import {
  hasPlacementCell,
  type ShikakuReadingBoard,
} from "@/games/shikaku/problem/generation/reading-board";

/** `solutionCount` は `solutionLimit` で数え止め、`exceededNodeLimit` なら数え切れていない。 */
export type ShikakuSolutionCount = {
  solutionCount: number;
  nodeCount: number;
  exceededNodeLimit: boolean;
};

// 問題集の盤面は数百局面までで決まる。上限は人の能力ではなく計算の打ち切り。
export const SHIKAKU_EXACT_NODE_LIMIT = 200_000;

type CellOption = { clueIndex: number; placementId: number };

/**
 * 読むモデルと別の手順の、完全な解探索。空いたマスのうち、埋められる置き方が最も少ないマス（同じ数なら番号の小さいマス）を、
 * どの置き方で埋めるかで分ける。
 */
export function countShikakuSolutions(
  board: ShikakuReadingBoard,
  solutionLimit = 2,
  nodeLimit = SHIKAKU_EXACT_NODE_LIMIT,
): ShikakuSolutionCount {
  const { cellCount, initialState, placementMasks } = board;
  const options = initialState.flatMap((placementIds, clueIndex) =>
    placementIds.map((placementId) => ({ clueIndex, placementId })),
  );
  const optionsByCell = Array.from({ length: cellCount }, (_, cellIndex) =>
    options.filter(({ placementId }) =>
      hasPlacementCell(board, placementId, cellIndex),
    ),
  );
  const isClueUsed = new Uint8Array(initialState.length);
  let nodeCount = 0;
  let solutionCount = 0;
  let exceededNodeLimit = false;

  function search(filled: Int32Array): void {
    let fewest: readonly CellOption[] | null = null;
    for (let cellIndex = 0; cellIndex < cellCount; cellIndex += 1) {
      if (hasCellInMask(filled, 0, cellIndex)) {
        continue;
      }
      const available = optionsByCell[cellIndex]!.filter(
        ({ clueIndex, placementId }) =>
          isClueUsed[clueIndex] === 0 &&
          !doMasksOverlap(placementMasks, placementId * MASK_WORDS, filled, 0),
      );
      if (fewest === null || available.length < fewest.length) {
        fewest = available;
        if (available.length <= 1) {
          break;
        }
      }
    }
    if (fewest === null) {
      solutionCount += 1;
      return;
    }
    nodeCount += 1;
    if (nodeCount > nodeLimit) {
      exceededNodeLimit = true;
      return;
    }
    for (const { clueIndex, placementId } of fewest) {
      const nextFilled = filled.slice();
      addMaskToMask(nextFilled, 0, placementMasks, placementId * MASK_WORDS);
      isClueUsed[clueIndex] = 1;
      search(nextFilled);
      isClueUsed[clueIndex] = 0;
      if (solutionCount >= solutionLimit || exceededNodeLimit) {
        return;
      }
    }
  }

  search(new Int32Array(MASK_WORDS));
  return { solutionCount, nodeCount, exceededNodeLimit };
}
