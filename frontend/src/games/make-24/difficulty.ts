import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  type NoAssessmentDetail,
} from "@/games/difficulty";
import type {
  Make24DifficultyAnalysis,
  Make24DifficultyFeatures,
} from "@/games/make-24/problem/difficulty-analysis";
import {
  type Make24FormStage,
  measureMake24AverageFirstCalculationMisses,
} from "@/games/make-24/problem/problem";

export type Make24Difficulty = DifficultyLevel;

export type Make24Entrance = "wide" | "narrow";

export type Make24LevelCombination = {
  formStage: Make24FormStage;
  entrance: Make24Entrance;
};

/**
 * 形の段ごとに、最初の計算を外す回数の平均がこの値以上なら、入口が狭い。
 * 回り道をする段3 以上では、入口がもっと狭くならないと、1つ上の段ほどには思いつきにくくならない。境は人間の実プレイで確かめる前の暫定値。
 */
const minimumMissesOfNarrowEntrance = {
  1: 6,
  2: 6,
  3: 9,
  4: 9,
  5: 9,
} as const satisfies Record<Make24FormStage, number>;

/**
 * 形の段が1つ上がるか、同じ段で入口が狭くなると、レベルが1つ上がる。段5 は、入口によらずレベル5 にする。
 * 段1 で入口だけ狭い組は、すぐ見える形のままで上のレベルの挑戦にならないので、どのレベルにも入れない。
 */
export const make24LevelCombinations = {
  "1": [{ formStage: 1, entrance: "wide" }],
  "2": [{ formStage: 2, entrance: "wide" }],
  "3": [
    { formStage: 2, entrance: "narrow" },
    { formStage: 3, entrance: "wide" },
  ],
  "4": [
    { formStage: 3, entrance: "narrow" },
    { formStage: 4, entrance: "wide" },
  ],
  "5": [
    { formStage: 4, entrance: "narrow" },
    { formStage: 5, entrance: "wide" },
    { formStage: 5, entrance: "narrow" },
  ],
} as const satisfies Record<
  Make24Difficulty,
  readonly Make24LevelCombination[]
>;

/** `nothing-to-find` は、全部足すだけか2つの数だけで24になり、組み合わせを思いつく所が無い問題。 */
export type Make24DifficultyAssessment = DifficultyAssessment<{
  classified: NoAssessmentDetail;
  outOfRange: { reason: "nothing-to-find" | "unlisted-combination" };
  unsupported: never;
  invalid: NoAssessmentDetail;
}>;

function getMake24LevelCombination(
  features: Make24DifficultyFeatures,
): Make24LevelCombination {
  return {
    formStage: features.formStage,
    entrance:
      measureMake24AverageFirstCalculationMisses(features) >=
      minimumMissesOfNarrowEntrance[features.formStage]
        ? "narrow"
        : "wide",
  };
}

export function assessMake24Difficulty(
  analysis: Make24DifficultyAnalysis,
): Make24DifficultyAssessment {
  if (analysis.status === "invalid") {
    return { status: "invalid" };
  }
  const { features } = analysis;
  if (features.addsUpToTarget || features.cancelsDownToTwoNumbers) {
    return { status: "out-of-range", reason: "nothing-to-find" };
  }
  const { formStage, entrance } = getMake24LevelCombination(features);
  const difficulty = difficultyLevels.find(({ id }) =>
    make24LevelCombinations[id].some(
      (combination) =>
        combination.formStage === formStage &&
        combination.entrance === entrance,
    ),
  )?.id;
  return difficulty
    ? { status: "classified", difficulty }
    : { status: "out-of-range", reason: "unlisted-combination" };
}
