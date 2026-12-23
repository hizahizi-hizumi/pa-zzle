import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  getLoopPuzzleClueState,
  isEveryLoopPuzzleClueMatched,
  type LoopPuzzleClueState,
} from "@/games/loop-puzzle/puzzle/clues";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  isSingleLoopPuzzleLoop,
  listLoopPuzzleBranchingDots,
} from "@/games/loop-puzzle/puzzle/loop";

export type LoopPuzzleBoardStatus = {
  /** マスの番号の順。数字の無いマスは `null`。 */
  clueStates: readonly (LoopPuzzleClueState | null)[];
  branchingDots: readonly number[];
  /** 数字は全部合っているのに、線が1つの輪になっていない。 */
  onlyLoopUnfinished: boolean;
};

export function isLoopPuzzleSolved(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): boolean {
  return (
    isEveryLoopPuzzleClueMatched(board, edgeStates) &&
    isSingleLoopPuzzleLoop(board, edgeStates)
  );
}

export function inspectLoopPuzzleBoard(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): LoopPuzzleBoardStatus {
  return {
    clueStates: board.clues.map((_, cell) =>
      getLoopPuzzleClueState(board, edgeStates, cell),
    ),
    branchingDots: listLoopPuzzleBranchingDots(board, edgeStates),
    onlyLoopUnfinished:
      isEveryLoopPuzzleClueMatched(board, edgeStates) &&
      !isSingleLoopPuzzleLoop(board, edgeStates),
  };
}
