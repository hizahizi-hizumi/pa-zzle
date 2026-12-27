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

// 5×5のパターンデータベースは構築コストが大きいため、事前生成・分析に限って使う。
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
