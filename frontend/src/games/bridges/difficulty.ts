import type { BridgesDifficultyAnalysis } from "@/games/bridges/problem/difficulty-analysis";
import { countBridgesTargetIslands } from "@/games/bridges/problem/generation/island-spread";
import {
  type BridgesBoardSize,
  type BridgesGenerationConditions,
  type BridgesRefinementGoal,
  type BridgesRefinementSteps,
  bridgesBoardSizes,
  bridgesDoubleBridgeRates,
  bridgesExtraBridgeRates,
  bridgesIslandDensities,
  bridgesLayoutSymmetries,
  bridgesSplitRates,
} from "@/games/bridges/problem/problem";
import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";

export type BridgesDifficulty = DifficultyLevel;

export type BridgesLevelCombination = {
  boardSize: NumericRange<BridgesBoardSize>;
  islandCount: NumericRange;
  openingEdgeRatio: NumericRange;
  countRoundCount: NumericRange;
  connectivityRoundCount: NumericRange;
  countReasoningUndecidedRatio: NumericRange;
};

export type BridgesLevelReading = {
  readingRoundCount: NumericRange;
  openingSaturatedIslandCount: NumericRange;
  closureRoundCount: NumericRange;
  groupClosureRoundCount: NumericRange;
  passageRoundCount: NumericRange;
  lookaheadRoundCount: NumericRange;
  countLookaheadRoundCount: NumericRange;
  groupLookaheadRoundCount: NumericRange;
  chainedLookaheadRoundCount: NumericRange;
  crossingBlockCount: NumericRange;
  clueMean: NumericRange;
  highClueCount: NumericRange;
  veryHighClueCount: NumericRange;
  dominantClueShare: NumericRange;
  twoClueShare: NumericRange;
  doubleBridgeRatio: NumericRange;
  loopCount: NumericRange;
  borderBridgeShare: NumericRange;
  usedEdgeShare: NumericRange;
  islandShare: NumericRange;
};

const unbounded: NumericRange = {
  minimum: 0,
  maximum: Number.POSITIVE_INFINITY,
};

const none: NumericRange = { minimum: 0, maximum: 0 };

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function atMost(maximum: number): NumericRange {
  return { minimum: 0, maximum };
}

const baseClueQuality = {
  clueMean: atLeast(2.75),
  dominantClueShare: atMost(0.36),
  twoClueShare: atMost(0.32),
  doubleBridgeRatio: atLeast(0.3),
  borderBridgeShare: atMost(0.5),
  usedEdgeShare: atMost(0.85),
} as const satisfies Partial<BridgesLevelReading>;

const upperClueQuality = {
  ...baseClueQuality,
  clueMean: atLeast(3),
} as const satisfies Partial<BridgesLevelReading>;

const smallBoardClueQuality = {
  ...baseClueQuality,
  dominantClueShare: atMost(0.4),
  twoClueShare: atMost(0.35),
  borderBridgeShare: atMost(0.45),
} as const satisfies Partial<BridgesLevelReading>;

export const bridgesLevelCombinations = {
  "1": {
    boardSize: { minimum: 6, maximum: 7 },
    islandCount: { minimum: 9, maximum: 12 },
    openingEdgeRatio: { minimum: 0.3, maximum: 0.95 },
    countRoundCount: atMost(1),
    connectivityRoundCount: none,
    countReasoningUndecidedRatio: unbounded,
  },
  "2": {
    boardSize: { minimum: 7, maximum: 8 },
    islandCount: { minimum: 13, maximum: 17 },
    openingEdgeRatio: atMost(0.6),
    countRoundCount: atLeast(1),
    connectivityRoundCount: { minimum: 1, maximum: 1 },
    countReasoningUndecidedRatio: unbounded,
  },
  "3": {
    boardSize: { minimum: 8, maximum: 9 },
    islandCount: { minimum: 17, maximum: 22 },
    openingEdgeRatio: atMost(0.6),
    countRoundCount: atLeast(1),
    connectivityRoundCount: atLeast(2),
    countReasoningUndecidedRatio: unbounded,
  },
  "4": {
    boardSize: { minimum: 9, maximum: 10 },
    islandCount: { minimum: 20, maximum: 22 },
    openingEdgeRatio: atMost(0.6),
    countRoundCount: atLeast(2),
    connectivityRoundCount: atLeast(3),
    countReasoningUndecidedRatio: unbounded,
  },
  "5": {
    boardSize: { minimum: 10, maximum: 10 },
    islandCount: { minimum: 24, maximum: 26 },
    openingEdgeRatio: atMost(0.6),
    countRoundCount: atLeast(2),
    connectivityRoundCount: atLeast(3),
    countReasoningUndecidedRatio: unbounded,
  },
} as const satisfies Record<BridgesDifficulty, BridgesLevelCombination>;

export const bridgesLevelReadings = {
  "1": {
    ...smallBoardClueQuality,
    readingRoundCount: atMost(1),
    openingSaturatedIslandCount: atLeast(1),
    closureRoundCount: none,
    groupClosureRoundCount: none,
    passageRoundCount: none,
    lookaheadRoundCount: none,
    countLookaheadRoundCount: none,
    groupLookaheadRoundCount: none,
    chainedLookaheadRoundCount: none,
    crossingBlockCount: atMost(2),
    highClueCount: unbounded,
    veryHighClueCount: unbounded,
    loopCount: unbounded,
    islandShare: unbounded,
  },
  "2": {
    ...baseClueQuality,
    readingRoundCount: unbounded,
    openingSaturatedIslandCount: atLeast(1),
    closureRoundCount: { minimum: 1, maximum: 1 },
    groupClosureRoundCount: none,
    passageRoundCount: none,
    lookaheadRoundCount: none,
    countLookaheadRoundCount: none,
    groupLookaheadRoundCount: none,
    chainedLookaheadRoundCount: none,
    crossingBlockCount: unbounded,
    highClueCount: unbounded,
    veryHighClueCount: unbounded,
    loopCount: atLeast(1),
    islandShare: unbounded,
  },
  "3": {
    ...upperClueQuality,
    readingRoundCount: unbounded,
    openingSaturatedIslandCount: unbounded,
    closureRoundCount: atLeast(1),
    groupClosureRoundCount: unbounded,
    passageRoundCount: unbounded,
    lookaheadRoundCount: none,
    countLookaheadRoundCount: none,
    groupLookaheadRoundCount: none,
    chainedLookaheadRoundCount: none,
    crossingBlockCount: atLeast(1),
    highClueCount: atLeast(1),
    veryHighClueCount: unbounded,
    loopCount: atLeast(1),
    islandShare: unbounded,
  },
  "4": {
    ...upperClueQuality,
    readingRoundCount: atLeast(5),
    openingSaturatedIslandCount: unbounded,
    closureRoundCount: atLeast(1),
    groupClosureRoundCount: unbounded,
    passageRoundCount: unbounded,
    lookaheadRoundCount: atLeast(1),
    countLookaheadRoundCount: unbounded,
    groupLookaheadRoundCount: unbounded,
    chainedLookaheadRoundCount: none,
    crossingBlockCount: atLeast(1),
    highClueCount: atLeast(2),
    veryHighClueCount: unbounded,
    loopCount: atLeast(2),
    islandShare: unbounded,
  },
  "5": {
    ...upperClueQuality,
    readingRoundCount: atLeast(6),
    openingSaturatedIslandCount: unbounded,
    closureRoundCount: atLeast(1),
    groupClosureRoundCount: unbounded,
    passageRoundCount: unbounded,
    lookaheadRoundCount: atLeast(2),
    countLookaheadRoundCount: unbounded,
    groupLookaheadRoundCount: atLeast(1),
    chainedLookaheadRoundCount: unbounded,
    crossingBlockCount: atLeast(2),
    highClueCount: atLeast(3),
    veryHighClueCount: atLeast(1),
    loopCount: atLeast(2),
    islandShare: unbounded,
  },
} as const satisfies Record<BridgesDifficulty, BridgesLevelReading>;

export type BridgesLevelStructure = {
  diagonalNeighborShare: NumericRange;
  borderIslandShare: NumericRange;
  shortBridgeShare: NumericRange;
  longBridgeCount: NumericRange;
  lookaheadSpotCount: NumericRange;
  longestLookaheadChain: NumericRange;
  lastConnectivityDecidedRatio: NumericRange;
};

const smallLayoutShape = {
  diagonalNeighborShare: atMost(0.5),
  borderIslandShare: unbounded,
  shortBridgeShare: atMost(0.6),
  longBridgeCount: atLeast(1),
} as const satisfies Partial<BridgesLevelStructure>;

const layoutShape = {
  ...smallLayoutShape,
  borderIslandShare: atMost(0.5),
  shortBridgeShare: atMost(0.5),
} as const satisfies Partial<BridgesLevelStructure>;

const LATE_CLIMAX_MINIMUM = 0.5;

export const bridgesLevelStructures = {
  "1": {
    ...smallLayoutShape,
    lookaheadSpotCount: none,
    longestLookaheadChain: none,
    lastConnectivityDecidedRatio: unbounded,
  },
  "2": {
    ...smallLayoutShape,
    lookaheadSpotCount: none,
    longestLookaheadChain: none,
    lastConnectivityDecidedRatio: unbounded,
  },
  "3": {
    ...layoutShape,
    lookaheadSpotCount: none,
    longestLookaheadChain: none,
    lastConnectivityDecidedRatio: unbounded,
  },
  "4": {
    ...layoutShape,
    lookaheadSpotCount: { minimum: 1, maximum: 1 },
    longestLookaheadChain: { minimum: 1, maximum: 1 },
    lastConnectivityDecidedRatio: atLeast(LATE_CLIMAX_MINIMUM),
  },
  "5": {
    ...layoutShape,
    longBridgeCount: atLeast(2),
    lookaheadSpotCount: atLeast(2),
    longestLookaheadChain: atLeast(1),
    lastConnectivityDecidedRatio: atLeast(LATE_CLIMAX_MINIMUM),
  },
} as const satisfies Record<BridgesDifficulty, BridgesLevelStructure>;

export type BridgesAssessedFeatures = Record<
  | keyof BridgesLevelCombination
  | keyof BridgesLevelReading
  | keyof BridgesLevelStructure,
  number
>;

export type BridgesDifficultyAssessment = DifficultyAssessment<{
  classified: { features: BridgesAssessedFeatures };
  outOfRange:
    | { reason: "requires-trial" }
    | { reason: "unlisted-combination"; features: BridgesAssessedFeatures };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function matchesRanges<Key extends keyof BridgesAssessedFeatures>(
  features: BridgesAssessedFeatures,
  ranges: Record<Key, NumericRange>,
): boolean {
  return (Object.keys(ranges) as Key[]).every((key) =>
    isInNumericRange(features[key], ranges[key]),
  );
}

export function assessBridgesDifficulty(
  analysis: BridgesDifficultyAnalysis,
): BridgesDifficultyAssessment {
  switch (analysis.status) {
    case "invalid":
      return { status: "invalid" };
    case "unsupported":
      return { status: "unsupported" };
    case "analyzed": {
      if (analysis.requiresTrial) {
        return { status: "out-of-range", reason: "requires-trial" };
      }
      const { scale, reasoning } = analysis;
      const features: BridgesAssessedFeatures = {
        boardSize: scale.size,
        islandCount: scale.islandCount,
        openingEdgeRatio: reasoning.openingEdgeRatio,
        countRoundCount: reasoning.countRoundCount,
        connectivityRoundCount: reasoning.connectivityRoundCount,
        countReasoningUndecidedRatio: reasoning.countReasoningUndecidedRatio,
        openingSaturatedIslandCount: reasoning.openingSaturatedIslandCount,
        closureRoundCount: reasoning.closureRoundCount,
        groupClosureRoundCount: reasoning.groupClosureRoundCount,
        passageRoundCount: reasoning.passageRoundCount,
        lookaheadRoundCount: reasoning.lookaheadRoundCount,
        countLookaheadRoundCount: reasoning.countLookaheadRoundCount,
        readingRoundCount: reasoning.readingRoundCount,
        groupLookaheadRoundCount: reasoning.groupLookaheadRoundCount,
        chainedLookaheadRoundCount: reasoning.chainedLookaheadRoundCount,
        crossingBlockCount: reasoning.crossingBlockCount,
        clueMean: scale.clueMean,
        highClueCount: scale.highClueCount,
        veryHighClueCount: scale.veryHighClueCount,
        dominantClueShare: scale.dominantClueShare,
        twoClueShare: scale.twoClueShare,
        doubleBridgeRatio: scale.doubleBridgeRatio,
        loopCount: scale.loopCount,
        borderBridgeShare: scale.borderBridgeShare,
        usedEdgeShare: scale.usedEdgeShare,
        islandShare: scale.islandShare,
        diagonalNeighborShare: scale.diagonalNeighborShare,
        borderIslandShare: scale.borderIslandShare,
        shortBridgeShare: scale.shortBridgeShare,
        longBridgeCount: scale.longBridgeCount,
        lookaheadSpotCount: reasoning.lookaheadSpotCount,
        longestLookaheadChain: reasoning.longestLookaheadChain,
        lastConnectivityDecidedRatio: reasoning.lastConnectivityDecidedRatio,
      };
      const difficulty = difficultyLevels.find(
        ({ id }) =>
          matchesRanges(features, bridgesLevelCombinations[id]) &&
          matchesRanges(features, bridgesLevelReadings[id]) &&
          matchesRanges(features, bridgesLevelStructures[id]),
      )?.id;
      return difficulty
        ? { status: "classified", difficulty, features }
        : { status: "out-of-range", reason: "unlisted-combination", features };
    }
  }
}

const refinementGoalByLevel = {
  "1": "entry",
  "2": "count",
  "3": "closure",
  "4": "lookahead",
  "5": "spots",
} as const satisfies Record<BridgesDifficulty, BridgesRefinementGoal>;

const refinementStepsByLevel = {
  "1": [150, 500],
  "2": [500, 1500],
  "3": [500, 1500],
  "4": [2000],
  "5": [2000],
} as const satisfies Record<
  BridgesDifficulty,
  readonly BridgesRefinementSteps[]
>;

const symmetricLayoutLevels: ReadonlySet<BridgesDifficulty> = new Set([
  "3",
  "4",
  "5",
]);

export function listBridgesGenerationConditions(
  difficulty: BridgesDifficulty,
): BridgesGenerationConditions[] {
  const { boardSize, islandCount } = bridgesLevelCombinations[difficulty];
  const symmetries = symmetricLayoutLevels.has(difficulty)
    ? bridgesLayoutSymmetries
    : (["none"] as const);
  return bridgesBoardSizes
    .filter((size) => isInNumericRange(size, boardSize))
    .flatMap((size) =>
      bridgesIslandDensities
        .filter(
          (islandDensity, index) =>
            isInNumericRange(
              countBridgesTargetIslands(size, islandDensity),
              islandCount,
            ) &&
            countBridgesTargetIslands(size, islandDensity) !==
              countBridgesTargetIslands(
                size,
                bridgesIslandDensities[index - 1] ?? 0,
              ),
        )
        .flatMap((islandDensity) =>
          bridgesDoubleBridgeRates.flatMap((doubleBridgeRate) =>
            bridgesExtraBridgeRates.flatMap((extraBridgeRate) =>
              bridgesSplitRates.flatMap((splitRate) =>
                refinementStepsByLevel[difficulty].flatMap((refinementSteps) =>
                  symmetries.map((layoutSymmetry) => ({
                    size,
                    islandDensity,
                    doubleBridgeRate,
                    extraBridgeRate,
                    splitRate,
                    refinementSteps,
                    refinementGoal: refinementGoalByLevel[difficulty],
                    layoutSymmetry,
                  })),
                ),
              ),
            ),
          ),
        ),
    );
}
