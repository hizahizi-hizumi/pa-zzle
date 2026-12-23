import { countShikakuSolutions } from "@/games/shikaku/problem/generation/exact-solver";
import {
  countShikakuEntryClues,
  findShikakuRequiredReading,
  isShikakuLookahead,
  type ShikakuReadingStep,
  type ShikakuRequiredReading,
  traceShikakuHeldReadings,
  traceShikakuHumanSolve,
} from "@/games/shikaku/problem/generation/human-solver";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import type {
  ShikakuProblem,
  ShikakuSolveWorkload,
} from "@/games/shikaku/problem/problem";
import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";

/** 置き方の決まっていない数字がこの数以下の先読みは、残りを見渡せる終盤として、読みの量に数えない。 */
const endgameClueCount = 3;

/**
 * - `averagePlacementCount`: 何も置いていないときの、数字1つあたりの置き方の数。
 * - `entryRatio`: 最初に基本の読みを1回当てて決まる数字の割合。
 * - `exactNodeCount`: 一意性を確かめた探索の局面の数。
 */
export type ShikakuScaleFeatures = {
  rows: number;
  columns: number;
  clueCount: number;
  averagePlacementCount: number;
  entryRatio: number;
  exactNodeCount: number;
};

/** 答えの四角のうち、幅1の帯・2×2・いちばん多い寸法（縦横を区別する）の割合。 */
export type ShikakuShapeFeatures = {
  stripRatio: number;
  twoByTwoRatio: number;
  commonestSizeRatio: number;
};

/**
 * 先読みの回数は、終盤を除いて数える。
 * - `basicReadingCount`: 解き切るまでに、基本の読みを盤面全体へ当てた回数。
 * - `deepLookaheadCount`: 2手先と3手先の合計。
 * - `heldReadingCount`: 盤面に置いた四角だけを見て、次の四角が決まるまでに読みを重ねる回数の最大。
 * - `narrowestLookaheadRatio`: 先読みで消える置き方 ÷ 残りの置き方、の最小（先読みが無ければ 1）。
 */
export type ShikakuReadingFeatures = {
  requiredReading: ShikakuRequiredReading;
  basicReadingCount: number;
  oneAheadCount: number;
  deepLookaheadCount: number;
  threeAheadCount: number;
  endgameLookaheadCount: number;
  heldReadingCount: number;
  narrowestLookaheadRatio: number;
};

/**
 * - `invalid`: 答えが無い、2つ以上ある、一意性の探索が上限に達した。
 * - `unsupported`: 答えは1つだが、3手先まで読んでも決まらない。
 */
export type ShikakuDifficultyAnalysis =
  | { status: "invalid" }
  | { status: "unsupported" }
  | {
      status: "analyzed";
      solution: readonly ShikakuRectangle[];
      scale: ShikakuScaleFeatures;
      shape: ShikakuShapeFeatures;
      reading: ShikakuReadingFeatures;
    };

function summarizeShapes(
  rectangles: readonly ShikakuRectangle[],
): ShikakuShapeFeatures {
  const counts = new Map<string, number>();
  for (const { height, width } of rectangles) {
    const size = `${height}x${width}`;
    counts.set(size, (counts.get(size) ?? 0) + 1);
  }
  const strips = rectangles.filter(
    ({ height, width }) => height === 1 || width === 1,
  );
  return {
    stripRatio: strips.length / rectangles.length,
    twoByTwoRatio: (counts.get("2x2") ?? 0) / rectangles.length,
    commonestSizeRatio: Math.max(...counts.values()) / rectangles.length,
  };
}

function summarizeSteps(
  steps: readonly ShikakuReadingStep[],
): Pick<
  ShikakuReadingFeatures,
  | "basicReadingCount"
  | "oneAheadCount"
  | "deepLookaheadCount"
  | "threeAheadCount"
  | "endgameLookaheadCount"
  | "narrowestLookaheadRatio"
> {
  const lookaheads = steps.filter(({ reading }) => isShikakuLookahead(reading));
  const beforeEndgame = lookaheads.filter(
    ({ openClueCount }) => openClueCount > endgameClueCount,
  );
  const oneAheadCount = beforeEndgame.filter(
    ({ reading }) => reading === "one-ahead",
  ).length;
  return {
    basicReadingCount: steps.length - lookaheads.length,
    oneAheadCount,
    deepLookaheadCount: beforeEndgame.length - oneAheadCount,
    threeAheadCount: beforeEndgame.filter(
      ({ reading }) => reading === "three-ahead",
    ).length,
    endgameLookaheadCount: lookaheads.length - beforeEndgame.length,
    narrowestLookaheadRatio: Math.min(
      1,
      ...beforeEndgame.map(
        ({ removedPlacementCount, placementCount }) =>
          removedPlacementCount / placementCount,
      ),
    ),
  };
}

export function analyzeShikakuDifficulty({
  board: { rows, columns, clues },
}: ShikakuProblem): ShikakuDifficultyAnalysis {
  const board = createShikakuReadingBoard({ rows, columns, clues });
  const exact = countShikakuSolutions(board);
  if (exact.solutionCount !== 1 || exact.exceededNodeLimit) {
    return { status: "invalid" };
  }

  const { status, state, steps } = traceShikakuHumanSolve(board);
  const requiredReading = findShikakuRequiredReading(board);
  const heldReadings = traceShikakuHeldReadings(board);
  if (status !== "solved" || !requiredReading || !heldReadings) {
    return { status: "unsupported" };
  }

  const solution = state.map(([placementId = 0]) => {
    const rectangle = board.placements[placementId];
    if (!rectangle) {
      throw new Error("Solved Shikaku clue must have a placement");
    }
    return rectangle;
  });
  const clueCount = solution.length;
  return {
    status: "analyzed",
    solution,
    scale: {
      rows,
      columns,
      clueCount,
      averagePlacementCount: board.placements.length / clueCount,
      entryRatio: countShikakuEntryClues(board) / clueCount,
      exactNodeCount: exact.nodeCount,
    },
    shape: summarizeShapes(solution),
    reading: {
      requiredReading,
      ...summarizeSteps(steps),
      heldReadingCount: Math.max(
        ...heldReadings.map(({ readingCount }) => readingCount),
      ),
    },
  };
}

/** 記録と採点に渡す作業の量。 */
export function createShikakuSolveWorkload({
  scale: { clueCount },
  reading: { basicReadingCount, oneAheadCount, deepLookaheadCount },
}: Extract<
  ShikakuDifficultyAnalysis,
  { status: "analyzed" }
>): ShikakuSolveWorkload {
  return { clueCount, basicReadingCount, oneAheadCount, deepLookaheadCount };
}
