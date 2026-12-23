import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  getLoopPuzzleClueState,
  isEveryLoopPuzzleClueMatched,
  type LoopPuzzleClueState,
} from "@/games/loop-puzzle/puzzle/clues";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  getLoopPuzzleLineShape,
  listLoopPuzzleBranchingDots,
} from "@/games/loop-puzzle/puzzle/loop";

export type LoopPuzzleBoardStatus = {
  /** マスの番号の順。数字の無いマスは `null`。 */
  clueStates: readonly (LoopPuzzleClueState | null)[];
  branchingDots: readonly number[];
  /** 数字が全部合い、途切れも枝分かれも無いのに、輪が2つ以上に分かれている。 */
  splitIntoLoops: boolean;
};

export function isLoopPuzzleSolved(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
): boolean {
  return (
    isEveryLoopPuzzleClueMatched(board, edgeStates) &&
    getLoopPuzzleLineShape(board, edgeStates) === "one-loop"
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
    splitIntoLoops:
      isEveryLoopPuzzleClueMatched(board, edgeStates) &&
      getLoopPuzzleLineShape(board, edgeStates) === "many-loops",
  };
}
