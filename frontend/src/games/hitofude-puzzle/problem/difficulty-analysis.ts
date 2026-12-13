import {
  analyzeHitofudePuzzleDrawingBranches,
  type HitofudePuzzleDrawingBranches,
} from "@/games/hitofude-puzzle/problem/generation/drawing-branches";
import {
  type HitofudePuzzleHumanSolveOptions,
  type HitofudePuzzleHumanSolveTrace,
  type HitofudePuzzleReasoningStage,
  measureHitofudePuzzleLookaheadLoad,
  traceHitofudePuzzleHumanSolve,
} from "@/games/hitofude-puzzle/problem/generation/human-solver";
import {
  countHitofudePuzzleSolutions,
  type HitofudePuzzleSolutionSearchResult,
} from "@/games/hitofude-puzzle/problem/generation/solver";
import {
  type HitofudePuzzleBoardOrientation,
  listHitofudePuzzleBoardOrientations,
} from "@/games/hitofude-puzzle/problem/generation/symmetry";
import type {
  HitofudePuzzleProblem,
  HitofudePuzzleSolveWorkload,
} from "@/games/hitofude-puzzle/problem/problem";
import { listHitofudePuzzleOpenCells } from "@/games/hitofude-puzzle/puzzle/board";

export type HitofudePuzzleScaleMetrics = {
  size: number;
  cellCount: number;
  openCellCount: number;
  holeCount: number;
};

/**
 * 人間向け解法器（段階1〜6）で、始点と盤面だけから道を決め切った経過から求めた特徴。回転・反転した8通りの盤面のうち、
 * 最も上手に読めた向きの経過（`analyzeHitofudePuzzleDifficulty`）で、盤面の向きに依らない。
 */
export type HitofudePuzzleReasoningFeatures = {
  localReasoningSuffices: boolean;
  regionalReasoningUsed: boolean;
  assumptionCount: number;
  deepAssumptionCount: number;
  longestRefutationLength: number;
  refutationLengths: readonly number[];
  lookaheadLoad: number;
  stallCount: number;
  firstStallDecidedEdgeRatio: number;
  firingCountByStage: Readonly<Record<HitofudePuzzleReasoningStage, number>>;
};

export type HitofudePuzzleDifficultyAnalysis =
  | {
      status: "analyzed";
      scale: HitofudePuzzleScaleMetrics;
      reasoning: HitofudePuzzleReasoningFeatures;
      drawing: HitofudePuzzleDrawingBranches;
    }
  | {
      status: "unsupported";
      reason: "unresolved" | "computation-limit";
      scale: HitofudePuzzleScaleMetrics;
    }
  | {
      status: "invalid";
      reason: "no-solution" | "multiple-solutions" | "search-limit-reached";
      scale: HitofudePuzzleScaleMetrics;
    };

export type HitofudePuzzleAnalyzedDifficulty = Extract<
  HitofudePuzzleDifficultyAnalysis,
  { status: "analyzed" }
>;

/**
 * 分析で一意性を確かめる探索の節点数の上限。生成器（20,000）より大きくとり、生成器が一意と確かめた問題を
 * 上限で退けないようにする。研究用 Python が分析前の最終確認に使った値（`node_limit * 5`）と同じ。
 */
const UNIQUENESS_SEARCH_STEP_LIMIT = 100_000;

/**
 * 分析の前に、解を2つまで数えて一意性を確かめる。内部診断が分析と同じ探索の結果を見せられるよう、
 * 分析とは別に呼べるようにしている。
 */
export function searchHitofudePuzzleSolutionsForAnalysis(
  problem: HitofudePuzzleProblem,
): HitofudePuzzleSolutionSearchResult {
  return countHitofudePuzzleSolutions(problem, {
    searchStepLimit: UNIQUENESS_SEARCH_STEP_LIMIT,
  });
}

function measureScale(
  problem: HitofudePuzzleProblem,
): HitofudePuzzleScaleMetrics {
  return {
    size: problem.size,
    cellCount: problem.size * problem.size,
    openCellCount: listHitofudePuzzleOpenCells(problem).length,
    holeCount: problem.holes.length,
  };
}

function summarizeReasoning(
  trace: HitofudePuzzleHumanSolveTrace,
): HitofudePuzzleReasoningFeatures {
  const [local, loop, region, parity, single, deep] = trace.firingCountByStage;
  const longestRefutationLength = Math.max(0, ...trace.refutationLengths);
  return {
    localReasoningSuffices: trace.stallCount === 0,
    regionalReasoningUsed: region + parity > 0,
    assumptionCount: trace.assumptionCount,
    deepAssumptionCount: trace.deepAssumptionCount,
    longestRefutationLength,
    refutationLengths: trace.refutationLengths,
    lookaheadLoad: measureHitofudePuzzleLookaheadLoad(
      trace.assumptionCount,
      longestRefutationLength,
    ),
    stallCount: trace.stallCount,
    firstStallDecidedEdgeRatio: trace.firstStallDecidedEdgeRatio,
    firingCountByStage: {
      1: local,
      2: loop,
      3: region,
      4: parity,
      5: single,
      6: deep,
    },
  };
}

function sumRefutationLengths({
  refutationLengths,
}: HitofudePuzzleReasoningFeatures): number {
  return refutationLengths.reduce((sum, length) => sum + length, 0);
}

function compareSerialized(left: unknown, right: unknown): number {
  const leftText = JSON.stringify(left);
  const rightText = JSON.stringify(right);
  return leftText < rightText ? -1 : leftText > rightText ? 1 : 0;
}

function compareReasoning(
  left: HitofudePuzzleReasoningFeatures,
  right: HitofudePuzzleReasoningFeatures,
): number {
  return (
    left.deepAssumptionCount - right.deepAssumptionCount ||
    left.lookaheadLoad - right.lookaheadLoad ||
    left.assumptionCount - right.assumptionCount ||
    sumRefutationLengths(left) - sumRefutationLengths(right) ||
    left.longestRefutationLength - right.longestRefutationLength ||
    // それでも並ぶ読み方は特徴全体の表記の順で決め、どの向きの盤面から数えても同じ読み方を選ぶ。
    compareSerialized(left, right)
  );
}

type OrientedReasoning = {
  orientation: HitofudePuzzleBoardOrientation;
  reasoning: HitofudePuzzleReasoningFeatures;
};

/**
 * どの向きでも解法器は同じ推論を使うが、仮置きを試す辺の順がマスの番号に従うので、
 * 盤面の向きによって仮置きで決まる辺、ひいては後の局面の数や先読みの手数が変わることがある。
 */
function readInEveryOrientation(
  problem: HitofudePuzzleProblem,
  options: HitofudePuzzleHumanSolveOptions,
): OrientedReasoning[] | "unresolved" | "computation-limit" {
  const traces = listHitofudePuzzleBoardOrientations(problem).map(
    (orientation) => ({
      orientation,
      trace: traceHitofudePuzzleHumanSolve(orientation.board, options),
    }),
  );
  if (traces.some(({ trace }) => trace.status === "contradiction")) {
    throw new Error(
      "Human solver found a contradiction in a uniquely solvable Hitofude puzzle problem",
    );
  }
  const readings = traces.flatMap(({ orientation, trace }) =>
    trace.status === "solved"
      ? [{ orientation, reasoning: summarizeReasoning(trace) }]
      : [],
  );
  if (readings.length > 0) {
    return readings;
  }
  return traces.some(({ trace }) => trace.status === "unresolved")
    ? "unresolved"
    : "computation-limit";
}

export function analyzeHitofudePuzzleDifficulty(
  problem: HitofudePuzzleProblem,
  options: HitofudePuzzleHumanSolveOptions = {},
  solutionSearch = searchHitofudePuzzleSolutionsForAnalysis(problem),
): HitofudePuzzleDifficultyAnalysis {
  const scale = measureScale(problem);
  if (solutionSearch.status === "search-limit-reached") {
    return { status: "invalid", reason: "search-limit-reached", scale };
  }
  if (solutionSearch.solutionCount !== 1) {
    return {
      status: "invalid",
      reason:
        solutionSearch.solutionCount === 0
          ? "no-solution"
          : "multiple-solutions",
      scale,
    };
  }

  const readings = readInEveryOrientation(problem, options);
  if (!Array.isArray(readings)) {
    return { status: "unsupported", reason: readings, scale };
  }
  const [best] = readings.toSorted((left, right) =>
    compareReasoning(left.reasoning, right.reasoning),
  ) as [OrientedReasoning];
  const solution = solutionSearch.firstSolutions[0]!;
  // 同じ読み方になる向きが複数あっても、描画視点の分岐は向きで変わりうるので、どの向きから数えても同じものを選ぶ。
  const drawings = readings
    .filter(
      ({ reasoning }) => compareReasoning(reasoning, best.reasoning) === 0,
    )
    .map(({ orientation }) =>
      analyzeHitofudePuzzleDrawingBranches(
        orientation.board,
        solution.map(orientation.transformCell),
        options,
      ),
    )
    .filter((drawing) => drawing !== "work-limit-reached");
  const [drawing] = drawings.toSorted(compareSerialized);
  if (!drawing) {
    return { status: "unsupported", reason: "computation-limit", scale };
  }
  return { status: "analyzed", scale, reasoning: best.reasoning, drawing };
}

export function getHitofudePuzzleSolveWorkload({
  scale,
  reasoning,
  drawing,
}: HitofudePuzzleAnalyzedDifficulty): HitofudePuzzleSolveWorkload {
  return {
    openCellCount: scale.openCellCount,
    assumptionCount: reasoning.assumptionCount,
    refutationStepCount: sumRefutationLengths(reasoning),
    longestRefutationLength: reasoning.longestRefutationLength,
    fatalBranchCount: drawing.fatalBranchCount,
  };
}
