import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type { LightUpDifficultyAnalysis } from "@/games/light-up/problem/difficulty-analysis";
import {
  type LightUpClueRemovalCheck,
  type LightUpGenerationConditions,
  lightUpBlackDensities,
  lightUpBoardSizes,
  lightUpClueKeepRatios,
  lightUpClueRemovalChecks,
} from "@/games/light-up/problem/problem";

export type LightUpDifficulty = DifficultyLevel;

/**
 * レベルごとの基準。読みの量は、終盤（未定のマスが6以下）の手詰まりを除いて数える。
 * - `boardSize`: 盤面の一辺。規模はレベルを決めず、隣のレベルと1つ重ねて許す範囲にだけ使う。
 * - `lookaheadStallCount`: 先読みが要った手詰まりの数。
 * - `clueLookaheadStallCount` / `lightLookaheadStallCount`: 数字の先読み・照らしの先読みが要った手詰まりの数。
 * - `chainStallCount`: 2手先以上の読みが要った手詰まりの数（2手先と3手先の合計。マスの数ではない）。
 * - `deepChainStallCount`: 3手先以上の読みが要った手詰まりの数。
 * - `deepestChainDepth`: 終盤も含めた先読みの深さの最大（先読みが無ければ -1、2手先が 1、3手先が 2）。
 * - `unnumberedBlackShare`: 数字の無い黒いマスの割合。
 * - `entryRatio`: 最初の基本の読み1回で決まるマスの割合。
 */
export type LightUpLevelCombination = {
  boardSize: NumericRange;
  lookaheadStallCount: NumericRange;
  clueLookaheadStallCount: NumericRange;
  lightLookaheadStallCount: NumericRange;
  chainStallCount: NumericRange;
  deepChainStallCount: NumericRange;
  deepestChainDepth: NumericRange;
  unnumberedBlackShare: NumericRange;
  entryRatio: NumericRange;
};

const unbounded: NumericRange = {
  minimum: Number.NEGATIVE_INFINITY,
  maximum: Number.POSITIVE_INFINITY,
};

const none: NumericRange = { minimum: 0, maximum: 0 };

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

/** 先読みの深さが3手先（深さ2）まで。先読みが無ければ -1。 */
const withinThreeSteps = between(-1, 2);

/**
 * 上のレベルへ1つずつ新しい読みの種類を足す（基本 → 数字の先読み → 照らしの先読み → 2手先 → 2手先以上を何回も）。
 * - L1〜L3 は要る読みの種類で分ける。
 * - L4 は2手先の手詰まりが1〜2回で3手先が無いもの、L5 は2手先以上（2手先と3手先を合わせた）の手詰まりが3回以上のもの。
 *   3手先が要るが2手先以上の手詰まりが1〜2回の盤面は、どちらにも当たらず提供範囲外になる。
 * - 推理は3手先までとし、終盤も含めて4手先が要る盤面はどのレベルにも入れない。
 * どのレベルの組み合わせも重ならない。
 * 数字の無い黒いマスの割合の帯は、上のレベルほど下限を下げず、隣と重ねる。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
export const lightUpLevelCombinations = {
  "1": {
    boardSize: between(6, 7),
    lookaheadStallCount: none,
    clueLookaheadStallCount: none,
    lightLookaheadStallCount: none,
    chainStallCount: none,
    deepChainStallCount: none,
    deepestChainDepth: withinThreeSteps,
    unnumberedBlackShare: between(0, 0.5),
    // 基本の読みだけで「順に決まっていく」盤面にする。下限は、解き始めが L2 の典型より狭くならないように。
    // 上限は、最初の1回で半分を超えて決まり、順に読む所が残らない盤面を除くため。
    entryRatio: between(0.2, 0.5),
  },
  "2": {
    boardSize: between(7, 8),
    lookaheadStallCount: atLeast(1),
    clueLookaheadStallCount: atLeast(1),
    lightLookaheadStallCount: none,
    chainStallCount: none,
    deepChainStallCount: none,
    deepestChainDepth: withinThreeSteps,
    unnumberedBlackShare: between(0.3, 0.65),
    entryRatio: unbounded,
  },
  "3": {
    boardSize: between(8, 9),
    lookaheadStallCount: atLeast(1),
    clueLookaheadStallCount: unbounded,
    lightLookaheadStallCount: atLeast(1),
    chainStallCount: none,
    deepChainStallCount: none,
    deepestChainDepth: withinThreeSteps,
    unnumberedBlackShare: between(0.4, 0.8),
    entryRatio: unbounded,
  },
  "4": {
    boardSize: between(9, 10),
    lookaheadStallCount: atLeast(1),
    clueLookaheadStallCount: unbounded,
    lightLookaheadStallCount: unbounded,
    chainStallCount: between(1, 2),
    deepChainStallCount: none,
    deepestChainDepth: withinThreeSteps,
    unnumberedBlackShare: between(0.45, 1),
    entryRatio: unbounded,
  },
  "5": {
    boardSize: between(10, 10),
    lookaheadStallCount: atLeast(1),
    clueLookaheadStallCount: unbounded,
    lightLookaheadStallCount: unbounded,
    chainStallCount: atLeast(3),
    deepChainStallCount: unbounded,
    deepestChainDepth: withinThreeSteps,
    unnumberedBlackShare: between(0.55, 1),
    entryRatio: unbounded,
  },
} as const satisfies Record<LightUpDifficulty, LightUpLevelCombination>;

export type LightUpAssessedFeatures = Record<
  keyof LightUpLevelCombination,
  number
>;

export type LightUpDifficultyAssessment = DifficultyAssessment<{
  classified: { features: LightUpAssessedFeatures };
  outOfRange:
    | { reason: "requires-trial" }
    | { reason: "unlisted-combination"; features: LightUpAssessedFeatures };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function matchesCombination(
  features: LightUpAssessedFeatures,
  combination: LightUpLevelCombination,
): boolean {
  return (Object.keys(combination) as (keyof LightUpLevelCombination)[]).every(
    (key) => isInNumericRange(features[key], combination[key]),
  );
}

export function assessLightUpDifficulty(
  analysis: LightUpDifficultyAnalysis,
): LightUpDifficultyAssessment {
  switch (analysis.status) {
    case "invalid":
      return { status: "invalid" };
    case "unsupported":
      return { status: "unsupported" };
    case "analyzed": {
      if (analysis.requiresTrial) {
        return { status: "out-of-range", reason: "requires-trial" };
      }
      const { scale, reading } = analysis;
      const features: LightUpAssessedFeatures = {
        boardSize: scale.size,
        lookaheadStallCount: reading.lookaheadStallCount,
        clueLookaheadStallCount: reading.clueLookaheadStallCount,
        lightLookaheadStallCount: reading.lightLookaheadStallCount,
        chainStallCount: reading.chainStallCount,
        deepChainStallCount: reading.deepChainStallCount,
        deepestChainDepth: reading.deepestChainDepth,
        unnumberedBlackShare: scale.unnumberedBlackShare,
        entryRatio: reading.entryRatio,
      };
      const difficulty = difficultyLevels.find(({ id }) =>
        matchesCombination(features, lightUpLevelCombinations[id]),
      )?.id;
      return difficulty
        ? { status: "classified", difficulty, features }
        : { status: "out-of-range", reason: "unlisted-combination", features };
    }
  }
}

type ClueRemoval = Pick<
  LightUpGenerationConditions,
  "clueRemovalCheck" | "clueKeepRatio"
>;

function listClueRemovals(
  checks: readonly LightUpClueRemovalCheck[],
  keepRatios: readonly LightUpGenerationConditions["clueKeepRatio"][],
): ClueRemoval[] {
  return checks.flatMap((clueRemovalCheck) =>
    keepRatios.map((clueKeepRatio) => ({ clueRemovalCheck, clueKeepRatio })),
  );
}

/**
 * レベルごとの数字の外し方。L4・L5 は、1手先までで解けるときだけ外す外し方（2手先が要る盤面を作らない）と、
 * 数字を残す目安 0.6（数字の無い割合が 0.4 + 1/黒いマスの数 未満になり、L4・L5 の帯にほとんど入らない）を除く。
 */
const clueRemovalsByLevel = {
  "1": listClueRemovals(lightUpClueRemovalChecks, lightUpClueKeepRatios),
  "2": listClueRemovals(lightUpClueRemovalChecks, lightUpClueKeepRatios),
  "3": listClueRemovals(lightUpClueRemovalChecks, lightUpClueKeepRatios),
  "4": listClueRemovals(["reading", "uniqueness"], [0, 0.3]),
  "5": listClueRemovals(["reading", "uniqueness"], [0, 0.3]),
} as const satisfies Record<LightUpDifficulty, readonly ClueRemoval[]>;

/**
 * そのレベルの問題集を作るときに巡回する生成条件。盤面はそのレベルが許す一辺だけにする。
 * 生成条件は候補が現れる領域を決めるだけで、採るかどうかは分析と分類で決める。
 */
export function listLightUpGenerationConditions(
  difficulty: LightUpDifficulty,
): LightUpGenerationConditions[] {
  const { boardSize } = lightUpLevelCombinations[difficulty];
  return lightUpBoardSizes
    .filter((size) => isInNumericRange(size, boardSize))
    .flatMap((size) =>
      lightUpBlackDensities.flatMap((blackDensity) =>
        [true, false].flatMap((pointSymmetric) =>
          clueRemovalsByLevel[difficulty].map((removal) => ({
            size,
            blackDensity,
            pointSymmetric,
            ...removal,
          })),
        ),
      ),
    );
}
