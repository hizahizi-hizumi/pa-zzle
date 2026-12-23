import { countPackingPuzzleSolutions } from "@/games/packing-puzzle/problem/generation/exact-solver";
import {
  type PackingPuzzleReadingTrace,
  tracePackingPuzzleHumanSolve,
} from "@/games/packing-puzzle/problem/generation/human-solver";
import { estimatePackingPuzzleMistakes } from "@/games/packing-puzzle/problem/generation/mistake-estimate";
import { createPackingPuzzleReadingBoard } from "@/games/packing-puzzle/problem/generation/reading-board";
import {
  type PackingPuzzleSolvedGrid,
  parsePackingPuzzleGrid,
} from "@/games/packing-puzzle/problem/problem";

/** `solutionNodeCount` は、答えが1つであることを確かめるのに調べた局面の数。 */
export type PackingPuzzleScale = {
  rowCount: number;
  columnCount: number;
  openCellCount: number;
  pieceCount: number;
  solutionNodeCount: number;
};

/**
 * 読み解く道筋から取る特徴。決まる所を探した1回ごとに、最も軽い所の読みを取る。
 * - `deepestReading`: 要る読みの深さの最大（0 が見て分かる、3 が3手先）。
 * - `stepCount`: 決まる所を探した回数。
 * - `lookaheadStepCount`: 見て分かるだけでは進めず、1手先以上を読んだ回数。
 * - `deepStepCount`: 2手先以上を読んだ回数。
 * - `sequentialDeepStepCount`: 同じ回数を、決まる所を1個ずつ置いて数えたもの。
 * - `heaviestSpotWeight` / `imaginedPlacementCount`: 1か所を絞るのに頭の中で置くピースの数の、最大と合計。
 * - `settledBeforeStall`: 見て分かるだけで始めから置けるピースの数。
 * - `widestSpotCandidateCount`: 決まる所に入る置き方の数の最大。
 * - `glanceRatio`: 見比べる置き方が3つ以下の、見て分かる所で決まるピースの割合。
 */
export type PackingPuzzleReadingFeatures = {
  deepestReading: number;
  stepCount: number;
  lookaheadStepCount: number;
  deepStepCount: number;
  sequentialDeepStepCount: number;
  heaviestSpotWeight: number;
  imaginedPlacementCount: number;
  settledBeforeStall: number;
  widestSpotCandidateCount: number;
  glanceRatio: number;
};

/**
 * - `analyzed`: `expectedMistakeCount` は、先を読まずに試す人が正しくない置き方を置く数の期待値。
 * - `unsupported`: 答えは1つだが、3手先まで読んでも置き場所を絞れないか、期待値の計算を打ち切った。
 * - `invalid`: 答えが1つでないか、1つであることを確かめる探索を打ち切った。
 */
export type PackingPuzzleDifficultyAnalysis =
  | {
      status: "analyzed";
      scale: PackingPuzzleScale;
      reading: PackingPuzzleReadingFeatures;
      expectedMistakeCount: number;
    }
  | { status: "unsupported" }
  | { status: "invalid"; reason: "multiple-solutions" | "node-limit" };

const glanceCandidateLimit = 3;

export function summarizePackingPuzzleReading(
  { steps, stuckPieceCount }: PackingPuzzleReadingTrace,
  pieceCount: number,
): Omit<PackingPuzzleReadingFeatures, "sequentialDeepStepCount"> {
  const lightestSpots = steps.map(({ spots }) => spots[0]!);
  const glancedPieceCount = steps
    .flatMap(({ spots }) => spots)
    .filter(
      ({ weight, candidateCount }) =>
        weight === 0 && candidateCount <= glanceCandidateLimit,
    ).length;
  const firstStall = steps.find(({ depth }) => depth >= 1);
  return {
    deepestReading: Math.max(-1, ...steps.map(({ depth }) => depth)),
    stepCount: steps.length,
    lookaheadStepCount: steps.filter(({ depth }) => depth >= 1).length,
    deepStepCount: countDeepSteps(steps),
    heaviestSpotWeight: Math.max(
      0,
      ...lightestSpots.map(({ weight }) => weight),
    ),
    imaginedPlacementCount: lightestSpots.reduce(
      (sum, { weight }) => sum + weight,
      0,
    ),
    settledBeforeStall:
      pieceCount - (firstStall?.remainingPieceCount ?? stuckPieceCount),
    widestSpotCandidateCount: Math.max(
      0,
      ...lightestSpots.map(({ candidateCount }) => candidateCount),
    ),
    glanceRatio: glancedPieceCount / pieceCount,
  };
}

function countDeepSteps(steps: PackingPuzzleReadingTrace["steps"]): number {
  return steps.filter(({ depth }) => depth >= 2).length;
}

/** 答えの格子だけから、答えの数を数え直して読み解く。 */
export function analyzePackingPuzzleDifficulty(
  solvedGrid: PackingPuzzleSolvedGrid,
): PackingPuzzleDifficultyAnalysis {
  const board = createPackingPuzzleReadingBoard(solvedGrid);
  const { solutionCount, nodeCount, exceededNodeLimit } =
    countPackingPuzzleSolutions(board);
  if (exceededNodeLimit) {
    return { status: "invalid", reason: "node-limit" };
  }
  if (solutionCount !== 1) {
    return { status: "invalid", reason: "multiple-solutions" };
  }

  const trace = tracePackingPuzzleHumanSolve(board);
  if (trace.stuckPieceCount > 0) {
    return { status: "unsupported" };
  }
  const expectedMistakeCount = estimatePackingPuzzleMistakes(board);
  if (expectedMistakeCount === null) {
    return { status: "unsupported" };
  }

  const { frame } = solvedGrid;
  return {
    status: "analyzed",
    scale: {
      rowCount: frame.rowCount,
      columnCount: frame.columnCount,
      openCellCount: frame.openCells.filter(Boolean).length,
      pieceCount: board.pieceCount,
      solutionNodeCount: nodeCount,
    },
    reading: {
      ...summarizePackingPuzzleReading(trace, board.pieceCount),
      sequentialDeepStepCount: countDeepSteps(
        tracePackingPuzzleHumanSolve(board, "lightest-first").steps,
      ),
    },
    expectedMistakeCount,
  };
}

/** 問題集の1問が、答えの格子と一緒に持つ読みの量。遊ぶときに読み解き直さないために持つ。 */
export type PackingPuzzleReadingWorkload = Pick<
  PackingPuzzleReadingFeatures,
  "lookaheadStepCount" | "imaginedPlacementCount"
>;

/** 評価できない問題なら `null`。 */
export function measurePackingPuzzleReadingWorkload(
  grid: string,
): PackingPuzzleReadingWorkload | null {
  const analysis = analyzePackingPuzzleDifficulty(parsePackingPuzzleGrid(grid));
  if (analysis.status !== "analyzed") {
    return null;
  }
  const { lookaheadStepCount, imaginedPlacementCount } = analysis.reading;
  return { lookaheadStepCount, imaginedPlacementCount };
}
