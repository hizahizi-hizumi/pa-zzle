import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  LightsOffDifficultyAnalysis,
  LightsOffDifficultyFeatures,
} from "@/games/lights-off/problem/difficulty-analysis";

export type LightsOffDifficulty = DifficultyLevel;

/** 各特徴の数え方は `LightsOffDifficultyFeatures` を参照。 */
type LightsOffAssessedFeature = Exclude<
  keyof LightsOffDifficultyFeatures,
  "lightCount" | "stepCount" | "totalCost"
>;

export type LightsOffLevelCombination = Record<
  LightsOffAssessedFeature,
  NumericRange
>;

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

/** 1手先の読みだけで決まるレベルの、1段の重さの上限。候補をほとんど全部調べて初めて決まる段は、手が止まる所と変わらない。 */
const HEAVIEST_LIGHT_STEP_COST = 6;

/** 候補が4か所ある明かりを、2手先まで全部確かめる量。これより重い1段は、人が読み切れるかが怪しい。 */
const HEAVIEST_READABLE_STEP_COST = 24;

/**
 * 上のレベルへ、読みの種類を1つずつ足す。離れた固まりの数だけ押す → 跡が重なって1か所多く押す → 消えているマスも手がかりに
 * 使う → 消えているマスを使っても2手先まで確かめる → 3手先まで確かめる。
 * - レベルは、読みの深さと、固まりの数との差で分ける。どのレベルの組み合わせも重ならない。
 * - 読みの深さは、押さないと分かったマスを覚えておける人でも同じ深さになる問題だけを採る。読み方の違いで、下のレベルの読みで
 *   解けてしまわないようにする。点いているマスしか見ない人には、もっと深い読みが要る。
 * - 盤の大きさと押す数は許す範囲で、隣のレベルと重ねる。
 * - 上のレベルは、手順や見た目だけの押し方で、読まずに消える問題を除く。穴は、盤の形で覚えた手順を使えなくする。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
export const lightsOffLevelCombinations = {
  "1": {
    size: exactly(5),
    holeCount: exactly(0),
    minimumPressCount: between(3, 5),
    readingDepth: exactly(1),
    rememberingReadingDepth: exactly(1),
    litOnlyReadingDepth: exactly(1),
    hiddenPressCount: exactly(0),
    entryCount: atLeast(1),
    unlitStepCount: exactly(0),
    stopCount: exactly(0),
    rememberingStopCount: exactly(0),
    heaviestStepCost: between(0, HEAVIEST_LIGHT_STEP_COST),
    clearFootprintCount: atLeast(1),
    overlappedFootprintCount: atLeast(1),
    firstPassDirectionCount: atLeast(0),
    memorizedProcedureDirectionCount: atLeast(0),
    straightSolveChance: atLeast(0),
  },
  "2": {
    size: between(5, 6),
    holeCount: exactly(0),
    minimumPressCount: between(4, 7),
    readingDepth: exactly(1),
    rememberingReadingDepth: exactly(1),
    litOnlyReadingDepth: exactly(1),
    hiddenPressCount: exactly(1),
    entryCount: atLeast(1),
    unlitStepCount: exactly(0),
    stopCount: exactly(0),
    rememberingStopCount: exactly(0),
    heaviestStepCost: between(0, HEAVIEST_LIGHT_STEP_COST),
    clearFootprintCount: atLeast(0),
    overlappedFootprintCount: atLeast(0),
    firstPassDirectionCount: atLeast(0),
    memorizedProcedureDirectionCount: atLeast(0),
    straightSolveChance: atLeast(0),
  },
  "3": {
    size: between(6, 7),
    holeCount: exactly(0),
    minimumPressCount: between(6, 9),
    readingDepth: exactly(1),
    rememberingReadingDepth: exactly(1),
    litOnlyReadingDepth: between(2, 3),
    hiddenPressCount: atLeast(0),
    entryCount: between(1, 3),
    unlitStepCount: atLeast(2),
    stopCount: exactly(0),
    rememberingStopCount: exactly(0),
    heaviestStepCost: between(0, HEAVIEST_LIGHT_STEP_COST),
    clearFootprintCount: atLeast(0),
    overlappedFootprintCount: atLeast(0),
    firstPassDirectionCount: exactly(0),
    memorizedProcedureDirectionCount: atLeast(0),
    straightSolveChance: between(0, 0.5),
  },
  "4": {
    size: between(6, 7),
    holeCount: between(3, 4),
    minimumPressCount: between(7, 10),
    readingDepth: exactly(2),
    rememberingReadingDepth: exactly(2),
    litOnlyReadingDepth: exactly(3),
    hiddenPressCount: atLeast(1),
    entryCount: exactly(0),
    unlitStepCount: atLeast(0),
    stopCount: atLeast(2),
    rememberingStopCount: atLeast(1),
    heaviestStepCost: between(7, 14),
    clearFootprintCount: atLeast(0),
    overlappedFootprintCount: atLeast(0),
    firstPassDirectionCount: exactly(0),
    memorizedProcedureDirectionCount: exactly(0),
    straightSolveChance: exactly(0),
  },
  "5": {
    size: between(6, 7),
    holeCount: between(4, 6),
    minimumPressCount: between(7, 11),
    readingDepth: exactly(3),
    rememberingReadingDepth: exactly(3),
    litOnlyReadingDepth: atLeast(3),
    hiddenPressCount: atLeast(2),
    entryCount: exactly(0),
    unlitStepCount: atLeast(0),
    stopCount: atLeast(2),
    rememberingStopCount: atLeast(2),
    heaviestStepCost: between(15, HEAVIEST_READABLE_STEP_COST),
    clearFootprintCount: atLeast(0),
    overlappedFootprintCount: atLeast(0),
    firstPassDirectionCount: exactly(0),
    memorizedProcedureDirectionCount: exactly(0),
    straightSolveChance: exactly(0),
  },
} as const satisfies Record<LightsOffDifficulty, LightsOffLevelCombination>;

/**
 * 問題集に採る `totalCost`。レベルの中で軽すぎる問題と重すぎる問題を除く。
 * 1段で押す数の数え方で値が変わるので、レベルの判定には使わない。
 */
export const lightsOffPooledTotalCosts = {
  "1": between(1, 6),
  "2": between(3, 12),
  "3": between(7, 18),
  "4": between(16, 34),
  "5": between(26, 52),
} as const satisfies Record<LightsOffDifficulty, NumericRange>;

export type LightsOffDifficultyAssessment = DifficultyAssessment<{
  classified: { features: LightsOffDifficultyFeatures };
  outOfRange: {
    reason: "unlisted-combination";
    features: LightsOffDifficultyFeatures;
  };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function matchesCombination(
  features: LightsOffDifficultyFeatures,
  combination: LightsOffLevelCombination,
): boolean {
  return (Object.keys(combination) as LightsOffAssessedFeature[]).every((key) =>
    isInNumericRange(features[key], combination[key]),
  );
}

export function assessLightsOffDifficulty(
  analysis: LightsOffDifficultyAnalysis,
): LightsOffDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  const { features } = analysis;
  const difficulty = difficultyLevels.find(({ id }) =>
    matchesCombination(features, lightsOffLevelCombinations[id]),
  )?.id;
  return difficulty
    ? { status: "classified", difficulty, features }
    : { status: "out-of-range", reason: "unlisted-combination", features };
}
