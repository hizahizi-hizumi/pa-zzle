import { countPackingPuzzleSolutions } from "@/games/packing-puzzle/problem/generation/exact-solver";
import {
  attentivePackingPuzzleReaders,
  keenPackingPuzzleReader,
  type PackingPuzzleReadingTrace,
  tracePackingPuzzleHumanSolve,
} from "@/games/packing-puzzle/problem/generation/human-solver";
import { estimatePackingPuzzleMistakes } from "@/games/packing-puzzle/problem/generation/mistake-estimate";
import {
  createPackingPuzzleReadingBoard,
  type PackingPuzzleReadingBoard,
} from "@/games/packing-puzzle/problem/generation/reading-board";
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
 * - `deepestReading`: 要る読みの深さの最大（`PackingPuzzleReadingDepth`）。
 * - `keenDeepestReading`: 見落とさずに先まで追う人（`keenPackingPuzzleReader`）が読んだときの、同じ最大。
 * - `stepCount`: 決まる所を探した回数。
 * - `lookaheadStepCount`: 見て分かるだけでは進めず、1個先以上を読んだ回数。
 * - `followStepCount`: 2個先以上を追った回数。
 * - `heaviestSpotWeight` / `imaginedPlacementCount`: 1か所を絞るのに頭の中で置くピースの数の、最大と合計。
 * - `settledBeforeDeepest`: 最も深い読みが初めて要るまでに置けるピースの数。
 * - `widestSpotCandidateCount`: 決まる所に入る置き方の数の最大。
 * - `glanceRatio`: 見比べる置き方が3つ以下の、見て分かる所で決まるピースの割合。
 */
export type PackingPuzzleReadingFeatures = {
  deepestReading: number;
  keenDeepestReading: number;
  stepCount: number;
  lookaheadStepCount: number;
  followStepCount: number;
  heaviestSpotWeight: number;
  imaginedPlacementCount: number;
  settledBeforeDeepest: number;
  widestSpotCandidateCount: number;
  glanceRatio: number;
};

export type PackingPuzzleReadingEffort = Pick<
  PackingPuzzleReadingFeatures,
  "deepestReading" | "heaviestSpotWeight" | "imaginedPlacementCount"
>;

/**
 * - `analyzed`: `expectedMistakeCount` は、先を読まずにくぼみから試す人が、正しくない置き方を置く数の期待値。
 *   `readAttentively` は、`attentivePackingPuzzleReaders` のそれぞれで読んだときの読みを返す。気づくまでの手間は重さに数えない。
 *   1個先までの読みで解ける盤面では、深さが変わらないので空を返す。何通りも読み直して重いので、要るときだけ呼ぶ。
 * - `unsupported`: 答えは1つだが、上限まで読んでも置き場所を絞れないか、期待値の計算を打ち切った。
 * - `invalid`: 答えが1つでないか、1つであることを確かめる探索を打ち切った。
 */
export type PackingPuzzleDifficultyAnalysis =
  | {
      status: "analyzed";
      scale: PackingPuzzleScale;
      reading: PackingPuzzleReadingFeatures;
      readAttentively: () => PackingPuzzleReadingEffort[];
      expectedMistakeCount: number;
    }
  | { status: "unsupported" }
  | { status: "invalid"; reason: "multiple-solutions" | "node-limit" };

const glanceCandidateLimit = 3;

function summarizePackingPuzzleReading(
  { steps, stuckPieceCount }: PackingPuzzleReadingTrace,
  pieceCount: number,
): Omit<PackingPuzzleReadingFeatures, "keenDeepestReading"> {
  const lightestSpots = steps.map(({ spots }) => spots[0]!);
  const deepestReading = getDeepestReading(steps);
  const glancedPieceCount = steps
    .filter(({ depth }) => depth === 0)
    .flatMap(({ spots }) => spots)
    .filter(
      ({ candidateCount }) => candidateCount <= glanceCandidateLimit,
    ).length;
  const firstDeepest = steps.find(({ depth }) => depth === deepestReading);
  return {
    deepestReading,
    stepCount: steps.length,
    lookaheadStepCount: steps.filter(({ depth }) => depth >= 1).length,
    followStepCount: steps.filter(({ depth }) => depth >= 2).length,
    heaviestSpotWeight: Math.max(
      0,
      ...lightestSpots.map(({ weight }) => weight),
    ),
    imaginedPlacementCount: lightestSpots.reduce(
      (sum, { weight }) => sum + weight,
      0,
    ),
    settledBeforeDeepest:
      pieceCount - (firstDeepest?.remainingPieceCount ?? stuckPieceCount),
    widestSpotCandidateCount: Math.max(
      0,
      ...lightestSpots.map(({ candidateCount }) => candidateCount),
    ),
    glanceRatio: glancedPieceCount / pieceCount,
  };
}

function getDeepestReading(steps: PackingPuzzleReadingTrace["steps"]): number {
  return Math.max(-1, ...steps.map(({ depth }) => depth));
}

/** 1個先までの読みで解ける盤面は、見落とさない人が読んでも深さが変わらないので、読み直さない。 */
function getKeenDeepestReading(
  board: PackingPuzzleReadingBoard,
  deepestReading: number,
): number {
  return deepestReading <= 1
    ? deepestReading
    : getDeepestReading(
        tracePackingPuzzleHumanSolve(board, keenPackingPuzzleReader).steps,
      );
}

function listAttentiveReadings(
  board: PackingPuzzleReadingBoard,
  deepestReading: number,
): PackingPuzzleReadingEffort[] {
  if (deepestReading <= 1) {
    return [];
  }
  return attentivePackingPuzzleReaders.map((reader) => {
    const reading = summarizePackingPuzzleReading(
      tracePackingPuzzleHumanSolve(board, reader),
      board.pieceCount,
    );
    return {
      deepestReading: reading.deepestReading,
      heaviestSpotWeight: reading.heaviestSpotWeight,
      imaginedPlacementCount: reading.imaginedPlacementCount,
    };
  });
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

  const reading = summarizePackingPuzzleReading(trace, board.pieceCount);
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
      ...reading,
      keenDeepestReading: getKeenDeepestReading(board, reading.deepestReading),
    },
    readAttentively: () => listAttentiveReadings(board, reading.deepestReading),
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

export const _private = { summarizePackingPuzzleReading };
