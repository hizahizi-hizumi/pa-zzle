import { buildSlidePuzzleAllStateDistances } from "@/games/slide-puzzle/problem/generation/all-state-distances";
import {
  buildSlidePuzzlePatternDatabase,
  createSlidePuzzlePatternDatabaseHeuristic,
} from "@/games/slide-puzzle/problem/generation/pattern-database";
import { solveSlidePuzzleOptimally } from "@/games/slide-puzzle/problem/generation/solver";
import type {
  SlidePuzzleBoard,
  SlidePuzzleBoardSize,
} from "@/games/slide-puzzle/puzzle/state";

type SlidePuzzleOptimalMoveCounterOptions = {
  nodeLimit?: number;
};

export type SlidePuzzleOptimalMoveCounter = (
  board: SlidePuzzleBoard,
) => number | null;

/** 5×5 のパターンデータベースは構築に数分・数百 MB を使うので、問題集の事前生成と分析だけで作る。 */
export function createSlidePuzzleOptimalMoveCounter(
  boardSize: SlidePuzzleBoardSize,
  { nodeLimit }: SlidePuzzleOptimalMoveCounterOptions = {},
): SlidePuzzleOptimalMoveCounter {
  if (boardSize === 3) {
    const allStateDistances = buildSlidePuzzleAllStateDistances();
    return (board) => allStateDistances.distanceOf(board);
  }

  const heuristic = createSlidePuzzlePatternDatabaseHeuristic(
    buildSlidePuzzlePatternDatabase(boardSize),
  );
  return (board) => {
    const solved = solveSlidePuzzleOptimally(board, { heuristic, nodeLimit });
    return solved.status === "solved" ? solved.optimalMoveCount : null;
  };
}
