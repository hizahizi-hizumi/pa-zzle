import { countFleetPuzzleSolutions } from "@/games/fleet-puzzle/problem/generation/exact-solver";
import {
  type FleetPuzzleStall,
  traceFleetPuzzleHumanSolve,
} from "@/games/fleet-puzzle/problem/generation/human-solver";
import { createFleetPuzzleReadingBoard } from "@/games/fleet-puzzle/problem/generation/reading-board";
import type {
  FleetPuzzleProblem,
  FleetPuzzleReadingTier,
  FleetPuzzleSolveWorkload,
} from "@/games/fleet-puzzle/problem/problem";

/** 未定のマスがこの数以下になった終盤は、残りを全部見渡せるので、そこでの読みを `…Total` のほかには数えない。 */
const ENDGAME_CELL_COUNT = 6;

const lookaheadDepthByTier = {
  basic: 0,
  shape: 0,
  continuation: 0,
  placement: 0,
  "line-filling": 0,
  "one-step": 1,
  "one-step-fleet": 1,
  "two-step": 2,
  "two-step-fleet": 2,
  "three-step": 3,
  "three-step-fleet": 3,
} as const satisfies Record<FleetPuzzleReadingTier, number>;

const fleetTiers: ReadonlySet<FleetPuzzleReadingTier> = new Set([
  "continuation",
  "placement",
  "line-filling",
  "one-step-fleet",
  "two-step-fleet",
  "three-step-fleet",
]);

/**
 * 基本の読みでは進めなくなった回数を、要った読みの種類ごとに数えたもの。`…Total` のほかは終盤を除く。
 * - `deepestLookahead`: 終盤も含めた、いちばん深い先読みの手数（先読みが無ければ 0）。
 * - `lookaheadCount`: 先読みが要った回数。
 * - `deepLookaheadCount`: 2手先以上の先読みが要った回数。
 * - `narrowestTrialRatio`: 先読みで効く仮置きの数 ÷ 未定のマスの数の最小。小さいほど、効く1か所を見つけにくい。
 */
export type FleetPuzzleStallSummary = {
  deepestLookahead: number;
  shapeCount: number;
  continuationCount: number;
  placementCount: number;
  placementTotal: number;
  lineFillingCount: number;
  oneStepCount: number;
  oneStepFleetCount: number;
  oneStepFleetTotal: number;
  lookaheadCount: number;
  deepLookaheadCount: number;
  fleetReadingCount: number;
  fleetReadingTotal: number;
  stallTotal: number;
  narrowestTrialRatio: number | null;
};

export type FleetPuzzleBoardScale = {
  size: number;
  shipCellCount: number;
  givenCount: number;
  shownShipCellCount: number;
  zeroClueCount: number;
};

/**
 * - `entryRatio`: 最初に基本の読みで進めなくなるまでに決まる、見えていないマスの割合。
 * - `requiresFleet`: 船の一覧を使わないと、3手先まで読んでも解けないか。
 * - `requiresShapes`: 見えている船の形を使わないと、同じ深さの読みでは解けないか。
 */
export type FleetPuzzleReadingFeatures = FleetPuzzleStallSummary & {
  entryRatio: number;
  requiresFleet: boolean;
  requiresShapes: boolean;
};

/** `unsupported` は、答えは1つだが、読むモデルでは解けない盤面。 */
export type FleetPuzzleDifficultyAnalysis =
  | {
      status: "analyzed";
      scale: FleetPuzzleBoardScale;
      reading: FleetPuzzleReadingFeatures;
    }
  | { status: "unsupported" }
  | { status: "invalid"; reason: "not-unique" | "too-many-positions" };

export function summarizeFleetPuzzleStalls(
  stalls: readonly FleetPuzzleStall[],
  endgameCellCount = ENDGAME_CELL_COUNT,
): FleetPuzzleStallSummary {
  const beforeEndgame = stalls.filter(
    ({ undecidedCount }) => undecidedCount > endgameCellCount,
  );
  const lookaheads = beforeEndgame.filter(
    ({ tier }) => lookaheadDepthByTier[tier] > 0,
  );

  function countTier(
    counted: readonly FleetPuzzleStall[],
    tier: FleetPuzzleReadingTier,
  ): number {
    return counted.filter((stall) => stall.tier === tier).length;
  }
  function countFleetReadings(counted: readonly FleetPuzzleStall[]): number {
    return counted.filter(({ tier }) => fleetTiers.has(tier)).length;
  }

  return {
    deepestLookahead: Math.max(
      0,
      ...stalls.map(({ tier }) => lookaheadDepthByTier[tier]),
    ),
    shapeCount: countTier(beforeEndgame, "shape"),
    continuationCount: countTier(beforeEndgame, "continuation"),
    placementCount: countTier(beforeEndgame, "placement"),
    placementTotal: countTier(stalls, "placement"),
    lineFillingCount: countTier(beforeEndgame, "line-filling"),
    oneStepCount: countTier(beforeEndgame, "one-step"),
    oneStepFleetCount: countTier(beforeEndgame, "one-step-fleet"),
    oneStepFleetTotal: countTier(stalls, "one-step-fleet"),
    lookaheadCount: lookaheads.length,
    deepLookaheadCount: lookaheads.filter(
      ({ tier }) => lookaheadDepthByTier[tier] > 1,
    ).length,
    fleetReadingCount: countFleetReadings(beforeEndgame),
    fleetReadingTotal: countFleetReadings(stalls),
    stallTotal: stalls.length,
    narrowestTrialRatio:
      lookaheads.length === 0
        ? null
        : Math.min(
            ...lookaheads.map(
              ({ effectiveTrialCount, undecidedCount }) =>
                effectiveTrialCount / undecidedCount,
            ),
          ),
  };
}

/** 先読みの深さごとの、いちばん上の段。 */
const hardestTierByDepth = [
  "line-filling",
  "one-step-fleet",
  "two-step-fleet",
  "three-step-fleet",
] as const satisfies readonly FleetPuzzleReadingTier[];

export function analyzeFleetPuzzleDifficulty({
  board,
}: FleetPuzzleProblem): FleetPuzzleDifficultyAnalysis {
  const readingBoard = createFleetPuzzleReadingBoard(board);
  const trace = traceFleetPuzzleHumanSolve(readingBoard);
  if (trace.status === "stuck") {
    const { solutions, exceededNodeLimit } =
      countFleetPuzzleSolutions(readingBoard);
    if (exceededNodeLimit) {
      return { status: "invalid", reason: "too-many-positions" };
    }
    return solutions.length === 1
      ? { status: "unsupported" }
      : { status: "invalid", reason: "not-unique" };
  }

  const summary = summarizeFleetPuzzleStalls(trace.stalls);
  const hiddenCellCount = board.givens.filter((given) => given === null).length;
  const firstUndecidedCount = trace.stalls[0]?.undecidedCount ?? 0;
  const shownCells = board.givens.filter((given) => given !== null);
  return {
    status: "analyzed",
    scale: {
      size: board.size,
      shipCellCount: readingBoard.shipCellCount,
      givenCount: shownCells.length,
      shownShipCellCount: shownCells.filter((given) => given !== "water")
        .length,
      zeroClueCount: readingBoard.lineClues.filter((clue) => clue === 0).length,
    },
    reading: {
      ...summary,
      entryRatio: 1 - firstUndecidedCount / hiddenCellCount,
      requiresFleet:
        traceFleetPuzzleHumanSolve(readingBoard, {
          hardestTier: "three-step",
          readsFleet: false,
        }).status === "stuck",
      requiresShapes:
        traceFleetPuzzleHumanSolve(readingBoard, {
          hardestTier: hardestTierByDepth[summary.deepestLookahead],
          readsShapes: false,
        }).status === "stuck",
    },
  };
}

export function createFleetPuzzleSolveWorkload({
  scale,
  reading,
}: Extract<
  FleetPuzzleDifficultyAnalysis,
  { status: "analyzed" }
>): FleetPuzzleSolveWorkload {
  return {
    hiddenCellCount: scale.size * scale.size - scale.givenCount,
    stallCount: reading.stallTotal,
    fleetReadingCount: reading.fleetReadingTotal,
    lookaheadCount: reading.lookaheadCount,
    deepLookaheadCount: reading.deepLookaheadCount,
  };
}
