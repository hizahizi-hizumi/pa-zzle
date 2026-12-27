import { countBridgesSolutions } from "@/games/bridges/problem/generation/exact-solver";
import {
  BRIDGES_SHARP_ROUND_EDGE_LIMIT,
  type BridgesReasoningTier,
  bridgesConnectivityTiers,
  bridgesReasoningTiers,
  countBridgesCornerOpeningIslands,
  countBridgesCountReadingPhases,
  countBridgesOpeningEdges,
  countBridgesOpeningSaturatedIslands,
  summarizeBridgesLookaheads,
  traceBridgesHumanSolve,
} from "@/games/bridges/problem/generation/human-solver";
import { tryBridgesNaively } from "@/games/bridges/problem/generation/naive-solver";
import { getBridgesSymmetryKey } from "@/games/bridges/problem/generation/symmetry";
import type { BridgesProblem } from "@/games/bridges/problem/problem";
import { getBridgesNetwork } from "@/games/bridges/puzzle/board";
import { createProblemSeededRandom } from "@/games/problem-seed";

export type BridgesScaleMetrics = {
  size: number;
  islandCount: number;
  edgeCount: number;
  bridgeCount: number;
  clueMean: number;
  highClueCount: number;
  veryHighClueCount: number;
  maximumClue: number;
  dominantClueShare: number;
  twoClueShare: number;
  doubleBridgeRatio: number;
  loopCount: number;
  borderBridgeShare: number;
  longBridgeShare: number;
  usedEdgeShare: number;
  islandShare: number;
  diagonalNeighborShare: number;
  shortBridgeShare: number;
  longBridgeCount: number;
  pointSymmetric: number;
  borderIslandShare: number;
  gridAlignmentShare: number;
};

export type BridgesReasoningFeatures = {
  maximumTier: Exclude<BridgesReasoningTier, "T">;
  countRoundCount: number;
  connectivityRoundCount: number;
  roundCountByTier: Readonly<Record<BridgesReasoningTier, number>>;
  countReasoningUndecidedRatio: number;
  openingEdgeRatio: number;
  openingSaturatedIslandCount: number;
  closureRoundCount: number;
  sweepRoundCount: number;
  groupClosureRoundCount: number;
  lookaheadRoundCount: number;
  passageRoundCount: number;
  readingRoundCount: number;
  groupLookaheadRoundCount: number;
  chainedLookaheadRoundCount: number;
  crossingBlockCount: number;
  cornerOpeningIslandCount: number;
  countLookaheadRoundCount: number;
  cappingLookaheadRoundCount: number;
  isolatingLookaheadRoundCount: number;
  lookaheadSpotCount: number;
  longestLookaheadChain: number;
  readingCappingLookaheadRoundCount: number;
  lastConnectivityDecidedRatio: number;
  firstLookaheadDecidedRatio: number;
  lookaheadReasonKindCount: number;
};

export type BridgesTrialFeatures = {
  medianBacktrackCount: number;
  medianDisconnectedFullCount: number;
  firstTrySolvedRatio: number;
};

export type BridgesDifficultyAnalysis =
  | {
      status: "analyzed";
      requiresTrial: false;
      scale: BridgesScaleMetrics;
      reasoning: BridgesReasoningFeatures;
      trial: BridgesTrialFeatures;
    }
  | { status: "analyzed"; requiresTrial: true; scale: BridgesScaleMetrics }
  | { status: "unsupported"; scale: BridgesScaleMetrics }
  | {
      status: "invalid";
      reason: "no-solution" | "multiple-solutions" | "search-limit";
    };

export const BRIDGES_UNIQUENESS_NODE_LIMIT = 200_000;

export const BRIDGES_NAIVE_TRIAL_COUNT = 5;

const bridgesDeductionTiers = bridgesReasoningTiers.filter(
  (tier): tier is Exclude<BridgesReasoningTier, "T"> => tier !== "T",
);

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

function measureScale(
  problem: BridgesProblem,
  solution: readonly number[],
): BridgesScaleMetrics {
  const clues = problem.islands.map(({ clue }) => clue);
  const clueCounts = new Map<number, number>();
  for (const clue of clues) {
    clueCounts.set(clue, (clueCounts.get(clue) ?? 0) + 1);
  }
  const usedEdgeCount = solution.filter((count) => count > 0).length;
  const { edges } = getBridgesNetwork(problem);
  const last = problem.width - 1;
  let borderBridges = 0;
  let longBridges = 0;
  let shortBridges = 0;
  for (const [edge, { from, to }] of edges.entries()) {
    if (solution[edge]! === 0) {
      continue;
    }
    const start = problem.islands[from]!;
    const end = problem.islands[to]!;
    if (
      (start.row === end.row && (start.row === 0 || start.row === last)) ||
      (start.column === end.column &&
        (start.column === 0 || start.column === last))
    ) {
      borderBridges += 1;
    }
    const length =
      Math.abs(start.row - end.row) + Math.abs(start.column - end.column);
    if (length * 2 >= problem.width) {
      longBridges += 1;
    }
    if (length === 2) {
      shortBridges += 1;
    }
  }
  const occupied = new Set(
    problem.islands.map(({ row, column }) => `${row}:${column}`),
  );
  const diagonalNeighbors = problem.islands.filter(({ row, column }) =>
    [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ].some(([rowStep, columnStep]) =>
      occupied.has(`${row + rowStep!}:${column + columnStep!}`),
    ),
  ).length;
  const pointSymmetric = problem.islands.every(({ row, column }) =>
    occupied.has(`${problem.height - 1 - row}:${problem.width - 1 - column}`),
  );
  return {
    size: problem.width,
    islandCount: problem.islands.length,
    edgeCount: edges.length,
    bridgeCount: solution.reduce((total, count) => total + count, 0),
    clueMean: clues.reduce((total, clue) => total + clue, 0) / clues.length,
    highClueCount: clues.filter((clue) => clue >= HIGH_CLUE_MINIMUM).length,
    veryHighClueCount: clues.filter((clue) => clue >= VERY_HIGH_CLUE_MINIMUM)
      .length,
    maximumClue: Math.max(...clues),
    dominantClueShare: Math.max(...clueCounts.values()) / clues.length,
    twoClueShare: (clueCounts.get(2) ?? 0) / clues.length,
    doubleBridgeRatio:
      usedEdgeCount === 0
        ? 0
        : solution.filter((count) => count === 2).length / usedEdgeCount,
    loopCount: usedEdgeCount - problem.islands.length + 1,
    borderBridgeShare: usedEdgeCount === 0 ? 0 : borderBridges / usedEdgeCount,
    longBridgeShare: usedEdgeCount === 0 ? 0 : longBridges / usedEdgeCount,
    usedEdgeShare: edges.length === 0 ? 0 : usedEdgeCount / edges.length,
    islandShare: problem.islands.length / (problem.width * problem.height),
    diagonalNeighborShare: diagonalNeighbors / problem.islands.length,
    shortBridgeShare: usedEdgeCount === 0 ? 0 : shortBridges / usedEdgeCount,
    longBridgeCount: longBridges,
    pointSymmetric: pointSymmetric ? 1 : 0,
    borderIslandShare:
      problem.islands.filter(
        ({ row, column }) =>
          row === 0 || row === last || column === 0 || column === last,
      ).length / problem.islands.length,
    gridAlignmentShare:
      Math.max(
        ...[0, 1, 2, 3].map(
          (parity) =>
            problem.islands.filter(
              ({ row, column }) => (row % 2) * 2 + (column % 2) === parity,
            ).length,
        ),
      ) / problem.islands.length,
  };
}

const HIGH_CLUE_MINIMUM = 5;

const VERY_HIGH_CLUE_MINIMUM = 6;

const closureTiers: readonly BridgesReasoningTier[] = ["C1p", "C1g"];

export function measureBridgesTrialFeatures(
  problem: BridgesProblem,
): BridgesTrialFeatures {
  const boardKey = getBridgesSymmetryKey(problem);
  const results = Array.from(
    { length: BRIDGES_NAIVE_TRIAL_COUNT },
    (_, trial) =>
      tryBridgesNaively(
        problem,
        createProblemSeededRandom(`bridges-naive:${trial}:${boardKey}`),
      ),
  );
  return {
    medianBacktrackCount: median(
      results.map((result) => result.backtrackCount),
    ),
    medianDisconnectedFullCount: median(
      results.map((result) => result.disconnectedFullCount),
    ),
    firstTrySolvedRatio:
      results.filter((result) => result.solved && result.backtrackCount === 0)
        .length / results.length,
  };
}

function countRounds(
  rounds: readonly { tier: BridgesReasoningTier }[],
): Record<BridgesReasoningTier, number> {
  const counts = Object.fromEntries(
    bridgesReasoningTiers.map((tier) => [tier, 0]),
  ) as Record<BridgesReasoningTier, number>;
  for (const { tier } of rounds) {
    counts[tier] += 1;
  }
  return counts;
}

export function analyzeBridgesDifficulty(
  problem: BridgesProblem,
): BridgesDifficultyAnalysis {
  const count = countBridgesSolutions(problem, {
    limit: 2,
    nodeLimit: BRIDGES_UNIQUENESS_NODE_LIMIT,
  });
  if (count.exceededNodeLimit) {
    return { status: "invalid", reason: "search-limit" };
  }
  if (count.solutionCount !== 1 || count.firstSolution === null) {
    return {
      status: "invalid",
      reason: count.solutionCount === 0 ? "no-solution" : "multiple-solutions",
    };
  }
  const solution = count.firstSolution;
  const scale = measureScale(problem, solution);
  const trace = traceBridgesHumanSolve(problem, "T");
  if (trace.status !== "solved") {
    return { status: "unsupported", scale };
  }
  if (trace.bridges.some((bridges, edge) => bridges !== solution[edge])) {
    throw new Error("The human solver disagrees with the exact solver");
  }
  const roundCountByTier = countRounds(trace.rounds);
  if (roundCountByTier.T > 0) {
    return { status: "analyzed", requiresTrial: true, scale };
  }
  const maximumTier =
    bridgesDeductionTiers.findLast((tier) => roundCountByTier[tier] > 0) ??
    "A1";
  const countTrace = traceBridgesHumanSolve(problem, "A2");
  const connectivityRounds = trace.rounds.filter(({ tier }) =>
    (bridgesConnectivityTiers as readonly BridgesReasoningTier[]).includes(
      tier,
    ),
  );
  const { lookaheads, mergedRoundCount, spotCount, longestChain } =
    summarizeBridgesLookaheads(trace.rounds);
  const countRoundCount = countBridgesCountReadingPhases(trace.rounds);
  const connectivityRoundCount = connectivityRounds.length - mergedRoundCount;
  return {
    status: "analyzed",
    requiresTrial: false,
    scale,
    reasoning: {
      maximumTier,
      countRoundCount,
      connectivityRoundCount,
      roundCountByTier,
      countReasoningUndecidedRatio: countTrace.undecidedEdgeRatio,
      openingEdgeRatio:
        scale.edgeCount === 0
          ? 0
          : countBridgesOpeningEdges(problem) / scale.edgeCount,
      openingSaturatedIslandCount: countBridgesOpeningSaturatedIslands(problem),
      closureRoundCount: trace.rounds.filter(
        ({ tier, edgeCount }) =>
          closureTiers.includes(tier) &&
          edgeCount <= BRIDGES_SHARP_ROUND_EDGE_LIMIT,
      ).length,
      sweepRoundCount: connectivityRounds.filter(
        ({ edgeCount }) => edgeCount > BRIDGES_SHARP_ROUND_EDGE_LIMIT,
      ).length,
      groupClosureRoundCount: roundCountByTier.C1g,
      lookaheadRoundCount: lookaheads.length,
      passageRoundCount: roundCountByTier.C3,
      readingRoundCount: countRoundCount + connectivityRoundCount,
      groupLookaheadRoundCount: lookaheads.filter(
        ({ readsGroup }) => readsGroup,
      ).length,
      chainedLookaheadRoundCount: lookaheads.length - spotCount,
      crossingBlockCount: trace.crossingBlockCount,
      cornerOpeningIslandCount: countBridgesCornerOpeningIslands(problem),
      countLookaheadRoundCount: lookaheads.filter(
        ({ readsCount }) => readsCount,
      ).length,
      cappingLookaheadRoundCount: lookaheads.filter(
        ({ lowersUpper }) => lowersUpper,
      ).length,
      isolatingLookaheadRoundCount: lookaheads.filter(
        ({ readsIsolation }) => readsIsolation,
      ).length,
      lookaheadSpotCount: spotCount,
      longestLookaheadChain: longestChain,
      readingCappingLookaheadRoundCount: lookaheads.filter(
        ({ lowersUpperByReading }) => lowersUpperByReading,
      ).length,
      lastConnectivityDecidedRatio:
        connectivityRounds.at(-1)?.decidedRatio ?? 0,
      firstLookaheadDecidedRatio:
        trace.rounds.find(({ tier }) => tier === "D")?.decidedRatio ?? 0,
      lookaheadReasonKindCount: [
        lookaheads.some(({ readsClosure }) => readsClosure),
        lookaheads.some(({ readsIsolation }) => readsIsolation),
        lookaheads.some(({ readsCount }) => readsCount),
        lookaheads.some(({ lowersUpper }) => lowersUpper),
      ].filter(Boolean).length,
    },
    trial: measureBridgesTrialFeatures(problem),
  };
}
