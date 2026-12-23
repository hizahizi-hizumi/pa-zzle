import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type { ShikakuDifficultyAnalysis } from "@/games/shikaku/problem/difficulty-analysis";
import type { ShikakuRequiredReading } from "@/games/shikaku/problem/generation/human-solver";
import type {
  ShikakuAreaProfile,
  ShikakuGenerationConditions,
} from "@/games/shikaku/problem/problem";

export type ShikakuDifficulty = DifficultyLevel;

type BoardSize = Pick<ShikakuGenerationConditions, "rows" | "columns">;

type AnalyzedShikaku = Extract<
  ShikakuDifficultyAnalysis,
  { status: "analyzed" }
>;

export type ShikakuLevelCombination = {
  boardSizes: readonly BoardSize[];
  requiredReadings: readonly ShikakuRequiredReading[];
  oneAheadCount: NumericRange;
  deepLookaheadCount: NumericRange;
  averagePlacementCount: NumericRange;
  entryRatio: NumericRange;
  clueCount: NumericRange;
  heldReadingCount: NumericRange;
};

const unbounded: NumericRange = {
  minimum: Number.NEGATIVE_INFINITY,
  maximum: Number.POSITIVE_INFINITY,
};

const none: NumericRange = { minimum: 0, maximum: 0 };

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
 * レベルは要る読みの種類で分ける（置き方1つ → 必ず入るマスと届くのは1つのマスのどちらか → 両方 → 1手先 → 2手先以上を何回も）。
 * 読みの種類は当てる順に依らず決まるので、数え方を変えても隣のレベルへは移らない。
 * - 必ず入るマスと届くのは1つのマスの、決まった片方でしか解けない盤面は、もう片方だけを知る人には L3 と同じ手間になるので、どのレベルにも入れない。
 * - 2手先以上が1回だけの盤面は、試し置きの手間が L4 と変わらないので、どのレベルにも入れない。
 * - 置き方の平均の下限は、数字の置き方の多さを上のレベルほど増やす帯。
 *   上限の 4.99 と 6.99 は「5未満」「7未満」で、平均の分母（数字の数、60以下）から間の値は無い。
 * - 入口の上限は上のレベルほど狭くし、L3・L4 では重ねる読みの下限も置いて、下のレベルの典型より軽い盤面を除く。
 * - 四角の数の下限と重ねる読みの上限は、同じレベルの中の極端な盤面を除くためのもの。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
export const shikakuLevelCombinations = {
  "1": {
    boardSizes: [{ rows: 7, columns: 7 }],
    requiredReadings: ["single-placement"],
    oneAheadCount: none,
    deepLookaheadCount: none,
    averagePlacementCount: atMost(4.99),
    entryRatio: between(0.4, 0.85),
    clueCount: atLeast(8),
    heldReadingCount: unbounded,
  },
  "2": {
    boardSizes: [
      { rows: 7, columns: 7 },
      { rows: 8, columns: 8 },
    ],
    requiredReadings: ["must-cover-or-sole-reach"],
    oneAheadCount: none,
    deepLookaheadCount: none,
    averagePlacementCount: between(3, 6.99),
    entryRatio: between(0.25, 0.6),
    clueCount: atLeast(8),
    heldReadingCount: unbounded,
  },
  "3": {
    boardSizes: [
      { rows: 8, columns: 8 },
      { rows: 9, columns: 9 },
    ],
    requiredReadings: ["must-cover-and-sole-reach"],
    oneAheadCount: none,
    deepLookaheadCount: none,
    averagePlacementCount: atLeast(4),
    entryRatio: atMost(0.4),
    clueCount: atLeast(10),
    heldReadingCount: atLeast(2),
  },
  "4": {
    boardSizes: [
      { rows: 9, columns: 9 },
      { rows: 10, columns: 10 },
    ],
    requiredReadings: ["one-ahead"],
    oneAheadCount: atLeast(1),
    deepLookaheadCount: none,
    averagePlacementCount: atLeast(5),
    entryRatio: atMost(0.3),
    clueCount: atLeast(11),
    heldReadingCount: between(3, 9),
  },
  "5": {
    boardSizes: [
      { rows: 10, columns: 10 },
      { rows: 12, columns: 10 },
    ],
    requiredReadings: ["two-ahead", "three-ahead"],
    oneAheadCount: unbounded,
    deepLookaheadCount: atLeast(2),
    averagePlacementCount: atLeast(5.5),
    entryRatio: atMost(0.2),
    clueCount: atLeast(12),
    heldReadingCount: atMost(16),
  },
} as const satisfies Record<ShikakuDifficulty, ShikakuLevelCombination>;

/** 幅1の帯・2×2・同じ寸法の四角ばかりの単調な盤面を、どのレベルからも除く上限。 */
const shapeRatioLimits = {
  stripRatio: 0.6,
  twoByTwoRatio: 0.25,
  commonestSizeRatio: 0.35,
} as const satisfies Record<keyof AnalyzedShikaku["shape"], number>;

export type ShikakuDifficultyAssessment = DifficultyAssessment<{
  classified: NoAssessmentDetail;
  outOfRange: { reason: "unlisted-combination" | "monotonous-shapes" };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function matchesCombination(
  { scale, reading }: AnalyzedShikaku,
  combination: ShikakuLevelCombination,
): boolean {
  return (
    combination.boardSizes.some(
      ({ rows, columns }) => rows === scale.rows && columns === scale.columns,
    ) &&
    combination.requiredReadings.includes(reading.requiredReading) &&
    isInNumericRange(reading.oneAheadCount, combination.oneAheadCount) &&
    isInNumericRange(
      reading.deepLookaheadCount,
      combination.deepLookaheadCount,
    ) &&
    isInNumericRange(
      scale.averagePlacementCount,
      combination.averagePlacementCount,
    ) &&
    isInNumericRange(scale.entryRatio, combination.entryRatio) &&
    isInNumericRange(scale.clueCount, combination.clueCount) &&
    isInNumericRange(reading.heldReadingCount, combination.heldReadingCount)
  );
}

export function assessShikakuDifficulty(
  analysis: ShikakuDifficultyAnalysis,
): ShikakuDifficultyAssessment {
  switch (analysis.status) {
    case "invalid":
      return { status: "invalid" };
    case "unsupported":
      return { status: "unsupported" };
    case "analyzed": {
      const { shape } = analysis;
      const isMonotonous = (
        Object.keys(shapeRatioLimits) as (keyof typeof shapeRatioLimits)[]
      ).some((key) => shape[key] > shapeRatioLimits[key]);
      if (isMonotonous) {
        return { status: "out-of-range", reason: "monotonous-shapes" };
      }
      const difficulty = difficultyLevels.find(({ id }) =>
        matchesCombination(analysis, shikakuLevelCombinations[id]),
      )?.id;
      return difficulty
        ? { status: "classified", difficulty }
        : { status: "out-of-range", reason: "unlisted-combination" };
    }
  }
}

/** 巡回する数の選び方。L5 は、2手先が重なりやすい `large` を半分にする。 */
const areaProfilesByLevel = {
  "1": ["small", "medium", "large"],
  "2": ["medium", "large"],
  "3": ["medium", "large", "extra-large"],
  "4": ["medium", "large", "extra-large"],
  "5": ["large", "medium", "large", "extra-large"],
} as const satisfies Record<ShikakuDifficulty, readonly ShikakuAreaProfile[]>;

/** 候補番号の順に巡回する生成条件。盤の大きさは1つおきに替わる。 */
export function listShikakuGenerationConditions(
  difficulty: ShikakuDifficulty,
): ShikakuGenerationConditions[] {
  const { boardSizes } = shikakuLevelCombinations[difficulty];
  return areaProfilesByLevel[difficulty].flatMap((areaProfile) =>
    boardSizes.map((boardSize) => ({ ...boardSize, areaProfile })),
  );
}
