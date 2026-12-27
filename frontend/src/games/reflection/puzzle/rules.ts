import {
  countReflectionBoardPieces,
  isSameReflectionInventory,
  type ReflectionBoard,
  type ReflectionInventory,
} from "@/games/reflection/puzzle/board";
import {
  areSameReflectionClues,
  computeReflectionClues,
  getReflectionEntryIndex,
  isSameReflectionClue,
  listReflectionEntries,
  type ReflectionClue,
  traceReflectionLaser,
} from "@/games/reflection/puzzle/laser";

export type ReflectionTarget = {
  inventory: ReflectionInventory;
  clues: readonly ReflectionClue[];
};

/** 問題は一意解なので、正解配置とのマスごとの比較は要らない。 */
export function isReflectionSolved(
  board: ReflectionBoard,
  target: ReflectionTarget,
): boolean {
  return (
    isSameReflectionInventory(
      countReflectionBoardPieces(board),
      target.inventory,
    ) && areSameReflectionClues(computeReflectionClues(board), target.clues)
  );
}

/** 光路は逆にもたどれるため、出た先の目標も照合する必要がある。 */
export function isReflectionClueMatch(
  clues: readonly ReflectionClue[],
  index: number,
  actual: ReflectionClue,
  exitIndex: number | null,
): boolean {
  const clue = clues[index];
  if (clue === undefined || !isSameReflectionClue(actual, clue)) {
    return false;
  }
  if (actual.outcome !== "exit") {
    return true;
  }
  const exitClue = exitIndex === null ? undefined : clues[exitIndex];
  return exitClue !== undefined && isSameReflectionClue(exitClue, clue);
}

export function listReflectionClueMatches(
  board: ReflectionBoard,
  clues: readonly ReflectionClue[],
): boolean[] {
  return listReflectionEntries(board.size).map(
    function matchClue(entry, index) {
      const trace = traceReflectionLaser(board, entry);
      return isReflectionClueMatch(
        clues,
        index,
        trace,
        trace.exit === null
          ? null
          : getReflectionEntryIndex(board.size, trace.exit),
      );
    },
  );
}
