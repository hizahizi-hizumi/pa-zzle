import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  FleetPuzzleDifficultyAnalysis,
  FleetPuzzleReadingFeatures,
} from "@/games/fleet-puzzle/problem/difficulty-analysis";
import {
  type FleetPuzzleBoardSize,
  type FleetPuzzleGenerationConditions,
  type FleetPuzzleGenerationTier,
  fleetPuzzleRevealPolicies,
} from "@/games/fleet-puzzle/problem/problem";

export type FleetPuzzleDifficulty = DifficultyLevel;

/**
 * 読みの回数は、名前に Total の付くもののほかは、終盤（未定のマスが6以下）を除いて数える。
 * - `deepestLookahead`: 終盤も含めた、いちばん深い先読みの手数。
 * - `placementCount`: 残りの船の置き場所を探す読みが要った回数。
 * - `lineFillingCount`: 1つの行か列の中で、残りの船に合う埋め方を見比べる読みが要った回数。
 * - `oneStepCount` / `oneStepFleetCount`: 1手先で、数字か形が合わなくなる読みと、残りの船が入りきらなくなる読みが要った回数。
 * - `listSearchCount`: 残りの船の置き場所を探す読み（終盤も含む）と、見つけた船の続き方の読みの回数の和。
 * - `entryRatio`: 最初に基本の読みで進めなくなるまでに決まるマスの割合。
 */
export type FleetPuzzleLevelCombination = {
  boardSize: NumericRange;
  deepestLookahead: NumericRange;
  placementCount: NumericRange;
  lineFillingCount: NumericRange;
  listSearchCount: NumericRange;
  oneStepCount: NumericRange;
  oneStepFleetCount: NumericRange;
  oneStepFleetTotal: NumericRange;
  lookaheadCount: NumericRange;
  deepLookaheadCount: NumericRange;
  entryRatio: NumericRange;
  /** 真なら、見えている船の形を使わないと解けない盤面だけにする。 */
  requiresShapes: boolean;
};

const unbounded: NumericRange = {
  minimum: Number.NEGATIVE_INFINITY,
  maximum: Number.POSITIVE_INFINITY,
};

const none: NumericRange = { minimum: 0, maximum: 0 };

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function atMost(maximum: number): NumericRange {
  return { minimum: Number.NEGATIVE_INFINITY, maximum };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

/**
 * 上のレベルへ、要る読みを1つずつ足す。
 * 数字と形 → 残りの船の置き場所を探す → 1手先で数字が合わなくなる → 1手先で残りの船が入りきらなくなる → 2手先。
 * 1つの行か列の埋め方を見比べる読みは、L3 から上で混ざる。
 * 回数で分けると、読みを1つずつ数えるかまとめて数えるかでレベルが動くので、種類で分け、回数は下限にだけ使う。
 * どのレベルの組み合わせも重ならない。境界は人間の実プレイで確かめる前の暫定値。
 */
export const fleetPuzzleLevelCombinations = {
  "1": {
    boardSize: between(6, 7),
    deepestLookahead: none,
    placementCount: none,
    lineFillingCount: none,
    listSearchCount: unbounded,
    oneStepCount: none,
    oneStepFleetCount: none,
    oneStepFleetTotal: none,
    lookaheadCount: none,
    deepLookaheadCount: none,
    // 上限は、ほとんど決まり切ってから初めて考える盤面を除くため。下限は、最初の数マスしか決まらない盤面を除くため。
    entryRatio: between(0.3, 0.9),
    requiresShapes: true,
  },
  "2": {
    boardSize: between(7, 8),
    deepestLookahead: none,
    placementCount: atLeast(1),
    lineFillingCount: none,
    listSearchCount: unbounded,
    oneStepCount: none,
    oneStepFleetCount: none,
    oneStepFleetTotal: none,
    lookaheadCount: none,
    deepLookaheadCount: none,
    entryRatio: atMost(0.8),
    requiresShapes: true,
  },
  "3": {
    boardSize: between(8, 9),
    deepestLookahead: exactly(1),
    placementCount: unbounded,
    lineFillingCount: unbounded,
    // 数字の先読みだけの問題を除き、このパズルならではの船の一覧の読みも要るようにする。
    listSearchCount: atLeast(1),
    oneStepCount: atLeast(1),
    oneStepFleetCount: none,
    oneStepFleetTotal: none,
    lookaheadCount: atLeast(1),
    deepLookaheadCount: none,
    entryRatio: atMost(0.7),
    requiresShapes: false,
  },
  "4": {
    boardSize: between(9, 10),
    deepestLookahead: exactly(1),
    placementCount: unbounded,
    lineFillingCount: unbounded,
    listSearchCount: unbounded,
    oneStepCount: unbounded,
    oneStepFleetCount: atLeast(1),
    oneStepFleetTotal: atLeast(1),
    lookaheadCount: atLeast(2),
    deepLookaheadCount: none,
    entryRatio: atMost(0.6),
    requiresShapes: false,
  },
  "5": {
    boardSize: exactly(10),
    deepestLookahead: exactly(2),
    placementCount: unbounded,
    lineFillingCount: unbounded,
    listSearchCount: unbounded,
    oneStepCount: unbounded,
    oneStepFleetCount: unbounded,
    oneStepFleetTotal: unbounded,
    lookaheadCount: atLeast(3),
    deepLookaheadCount: atLeast(2),
    entryRatio: atMost(0.5),
    requiresShapes: false,
  },
} as const satisfies Record<FleetPuzzleDifficulty, FleetPuzzleLevelCombination>;

export type FleetPuzzleAssessedFeatures = {
  [Key in keyof FleetPuzzleLevelCombination]: FleetPuzzleLevelCombination[Key] extends NumericRange
    ? number
    : boolean;
};

export type FleetPuzzleDifficultyAssessment = DifficultyAssessment<{
  classified: { features: FleetPuzzleAssessedFeatures };
  outOfRange:
    | { reason: "requires-trial" }
    | {
        reason: "unlisted-combination";
        features: FleetPuzzleAssessedFeatures;
      };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

/** 頭の中で3手先まで進めないと決まらない問題は、試しに置いて確かめる遊びになるので出さない。 */
const DEEPEST_REASONED_LOOKAHEAD = 2;

type RangedFeature = Exclude<
  keyof FleetPuzzleLevelCombination,
  "requiresShapes"
>;

function matchesCombination(
  features: FleetPuzzleAssessedFeatures,
  { requiresShapes, ...ranges }: FleetPuzzleLevelCombination,
): boolean {
  return (
    (features.requiresShapes || !requiresShapes) &&
    (Object.keys(ranges) as RangedFeature[]).every((key) =>
      isInNumericRange(features[key], ranges[key]),
    )
  );
}

function toAssessedFeatures(
  boardSize: number,
  reading: FleetPuzzleReadingFeatures,
): FleetPuzzleAssessedFeatures {
  return {
    boardSize,
    deepestLookahead: reading.deepestLookahead,
    placementCount: reading.placementCount,
    lineFillingCount: reading.lineFillingCount,
    listSearchCount: reading.placementTotal + reading.continuationCount,
    oneStepCount: reading.oneStepCount,
    oneStepFleetCount: reading.oneStepFleetCount,
    oneStepFleetTotal: reading.oneStepFleetTotal,
    lookaheadCount: reading.lookaheadCount,
    deepLookaheadCount: reading.deepLookaheadCount,
    entryRatio: reading.entryRatio,
    requiresShapes: reading.requiresShapes,
  };
}

export function assessFleetPuzzleDifficulty(
  analysis: FleetPuzzleDifficultyAnalysis,
): FleetPuzzleDifficultyAssessment {
  switch (analysis.status) {
    case "invalid":
      return { status: "invalid" };
    case "unsupported":
      return { status: "unsupported" };
    case "analyzed": {
      const { scale, reading } = analysis;
      if (reading.deepestLookahead > DEEPEST_REASONED_LOOKAHEAD) {
        return { status: "out-of-range", reason: "requires-trial" };
      }
      const features = toAssessedFeatures(scale.size, reading);
      // 船の長さと数を考えることがこのパズルならではの面白さなので、どのレベルも船の一覧が要り、船が1マスは見えている問題にする。
      const usesFleetAndShownShip =
        reading.requiresFleet && scale.shownShipCellCount > 0;
      const difficulty = usesFleetAndShownShip
        ? difficultyLevels.find(({ id }) =>
            matchesCombination(features, fleetPuzzleLevelCombinations[id]),
          )?.id
        : undefined;
      return difficulty
        ? { status: "classified", difficulty, features }
        : { status: "out-of-range", reason: "unlisted-combination", features };
    }
  }
}

/** 盤面の大きさごとの船の一覧。船のマスを盤面の約2〜3割にそろえ、同じレベルの中で違う艦隊を探せるようにする。 */
const fleetsBySize = {
  6: ["322111", "33211", "42211"],
  7: ["432211", "3322111", "4222111"],
  8: ["43322111", "5332211", "433222111"],
  9: ["43322111", "4332221111", "543322111"],
  10: ["4332221111", "5433222111", "54433222111"],
} as const satisfies Record<FleetPuzzleBoardSize, readonly string[]>;

const generationByDifficulty = {
  "1": { sizes: [6, 7], hardestTier: "placement" },
  "2": { sizes: [7, 8], hardestTier: "placement" },
  "3": { sizes: [8, 9], hardestTier: "one-step" },
  "4": { sizes: [9, 10], hardestTier: "one-step-fleet" },
  "5": { sizes: [10], hardestTier: "two-step-fleet" },
} as const satisfies Record<
  FleetPuzzleDifficulty,
  {
    sizes: readonly FleetPuzzleBoardSize[];
    hardestTier: FleetPuzzleGenerationTier;
  }
>;

export type FleetPuzzleFleetGroup = Pick<
  FleetPuzzleGenerationConditions,
  "size" | "fleet"
>;

/** そのレベルの盤面の大きさと船の一覧の組。問題集では、この順に1問ずつ並べる。 */
export function listFleetPuzzleFleetGroups(
  difficulty: FleetPuzzleDifficulty,
): FleetPuzzleFleetGroup[] {
  const sizes: readonly FleetPuzzleBoardSize[] =
    generationByDifficulty[difficulty].sizes;
  return [0, 1, 2].flatMap((fleetIndex) =>
    sizes.map((size) => ({
      size,
      fleet: fleetsBySize[size][fleetIndex] ?? "",
    })),
  );
}

/** 候補番号の順に巡回する生成条件。大きさと船の一覧の組が、続けて一巡ずつ並ぶ。 */
export function listFleetPuzzleGenerationConditions(
  difficulty: FleetPuzzleDifficulty,
): FleetPuzzleGenerationConditions[] {
  const { hardestTier } = generationByDifficulty[difficulty];
  return fleetPuzzleRevealPolicies.flatMap((revealPolicy) =>
    listFleetPuzzleFleetGroups(difficulty).map((group) => ({
      ...group,
      revealPolicy,
      hardestTier,
    })),
  );
}
