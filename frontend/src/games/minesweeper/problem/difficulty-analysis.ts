import {
  type MinesweeperDeductionLevel,
  type MinesweeperHumanSolveRound,
  type MinesweeperHumanSolverOptions,
  type MinesweeperTotalMineCountUsage,
  minesweeperDeductionLevels,
  traceMinesweeperHumanSolve,
} from "@/games/minesweeper/problem/generation/human-solver";
import type { MinesweeperProblem } from "@/games/minesweeper/problem/problem";
import { getMinesweeperCellCount } from "@/games/minesweeper/puzzle/board";

export type MinesweeperScaleMetrics = {
  cellCount: number;
  mineCount: number;
  mineDensity: number;
  initialRevealedCellCount: number;
  initialRevealedSafeCellRatio: number;
  safeCellCountToReveal: number;
};

export type MinesweeperHumanSolveFeatures = {
  highestDeductionLevel: MinesweeperDeductionLevel | null;
  roundCountByDeductionLevel: Readonly<
    Record<MinesweeperDeductionLevel, number>
  >;
  overlapOrHarderRoundCount: number;
  maximumInferenceWidth: number | null;
  roundCount: number;
  meanDiscoveryCount: number | null;
  minimumDiscoveryCount: number | null;
  singleDiscoveryRoundCount: number;
  singleLocationRoundCount: number;
  totalMineCountUsage: MinesweeperTotalMineCountUsage;
  maximumDiscoveryRowSpan: number | null;
  maximumDiscoveryColumnSpan: number | null;
  containmentEquivalentRoundCount: number;
  overlapEquivalentRoundCount: number;
  multiNumberTotalMineCountRoundCount: number;
  chainedGroupRoundCount: number;
};

export type MinesweeperDifficultyAnalysis =
  | {
      status: "analyzed";
      scale: MinesweeperScaleMetrics;
      features: MinesweeperHumanSolveFeatures;
    }
  | {
      status: "unsupported";
      reason: "technique-limit" | "computation-limit";
      scale: MinesweeperScaleMetrics;
    }
  | {
      status: "invalid";
      scale: MinesweeperScaleMetrics;
    };

function measureScale(problem: MinesweeperProblem): MinesweeperScaleMetrics {
  const cellCount = getMinesweeperCellCount(problem.board);
  const mineCount = problem.board.mineCellIndices.length;
  const safeCellCount = cellCount - mineCount;
  const initialRevealedCellCount = problem.initialRevealedCellIndices.length;

  return {
    cellCount,
    mineCount,
    mineDensity: mineCount / cellCount,
    initialRevealedCellCount,
    initialRevealedSafeCellRatio: initialRevealedCellCount / safeCellCount,
    safeCellCountToReveal: safeCellCount - initialRevealedCellCount,
  };
}

const totalMineCountUsageOrder: readonly MinesweeperTotalMineCountUsage[] = [
  "none",
  "trivial",
  "combination",
];

function maximumOrNull(values: readonly (number | null)[]): number | null {
  const presentValues = values.filter((value) => value !== null);
  return presentValues.length > 0 ? Math.max(...presentValues) : null;
}

const NESTED_SUM_OVERLAP_EQUIVALENT_INFERENCE_WIDTH = 3;

function isContainmentEquivalentRound(
  round: MinesweeperHumanSolveRound,
): boolean {
  return (
    round.deductionLevel === 2 ||
    round.totalMineCountCombinationShape === "one-number"
  );
}

function isOverlapEquivalentRound(round: MinesweeperHumanSolveRound): boolean {
  return (
    round.deductionLevel === 3 ||
    round.totalMineCountCombinationShape === "two-disjoint-numbers" ||
    (round.connectedGroupShape === "nested-sum" &&
      round.inferenceWidth === NESTED_SUM_OVERLAP_EQUIVALENT_INFERENCE_WIDTH)
  );
}

function isMultiNumberTotalMineCountRound(
  round: MinesweeperHumanSolveRound,
): boolean {
  return (
    round.totalMineCountCombinationShape === "three-or-more-disjoint-numbers" ||
    round.totalMineCountCombinationShape === "component-combination"
  );
}

function isChainedGroupRound(round: MinesweeperHumanSolveRound): boolean {
  return round.deductionLevel === 4 && !isOverlapEquivalentRound(round);
}

function summarizeRounds(
  rounds: readonly MinesweeperHumanSolveRound[],
): MinesweeperHumanSolveFeatures {
  const roundCountByDeductionLevel = Object.fromEntries(
    minesweeperDeductionLevels.map((level) => [
      level,
      rounds.filter((round) => round.deductionLevel === level).length,
    ]),
  ) as Record<MinesweeperDeductionLevel, number>;
  const discoveryCounts = rounds.map((round) => round.discoveryCount);
  const hasRounds = rounds.length > 0;

  return {
    highestDeductionLevel: maximumOrNull(
      rounds.map((round) => round.deductionLevel),
    ) as MinesweeperDeductionLevel | null,
    roundCountByDeductionLevel,
    overlapOrHarderRoundCount: rounds.filter(
      (round) => round.deductionLevel >= 3,
    ).length,
    maximumInferenceWidth: maximumOrNull(
      rounds.map((round) => round.inferenceWidth),
    ),
    roundCount: rounds.length,
    meanDiscoveryCount: hasRounds
      ? discoveryCounts.reduce((sum, count) => sum + count, 0) / rounds.length
      : null,
    minimumDiscoveryCount: hasRounds ? Math.min(...discoveryCounts) : null,
    singleDiscoveryRoundCount: discoveryCounts.filter((count) => count === 1)
      .length,
    singleLocationRoundCount: rounds.filter(
      (round) => round.deductionLocationCount === 1,
    ).length,
    totalMineCountUsage:
      totalMineCountUsageOrder[
        maximumOrNull(
          rounds.map((round) =>
            totalMineCountUsageOrder.indexOf(round.totalMineCountUsage),
          ),
        ) ?? 0
      ]!,
    maximumDiscoveryRowSpan: maximumOrNull(
      rounds.map((round) => round.maximumDiscoveryRowSpan),
    ),
    maximumDiscoveryColumnSpan: maximumOrNull(
      rounds.map((round) => round.maximumDiscoveryColumnSpan),
    ),
    containmentEquivalentRoundCount: rounds.filter(isContainmentEquivalentRound)
      .length,
    overlapEquivalentRoundCount: rounds.filter(isOverlapEquivalentRound).length,
    multiNumberTotalMineCountRoundCount: rounds.filter(
      isMultiNumberTotalMineCountRound,
    ).length,
    chainedGroupRoundCount: rounds.filter(isChainedGroupRound).length,
  };
}

export function analyzeMinesweeperDifficulty(
  problem: MinesweeperProblem,
  options: MinesweeperHumanSolverOptions = {},
): MinesweeperDifficultyAnalysis {
  const scale = measureScale(problem);
  const solve = traceMinesweeperHumanSolve(problem, options);

  switch (solve.status) {
    case "solved":
      return {
        status: "analyzed",
        scale,
        features: summarizeRounds(solve.rounds),
      };
    case "unsupported":
      return { status: "unsupported", reason: solve.reason, scale };
    case "guess-required":
      return { status: "invalid", scale };
  }
}
