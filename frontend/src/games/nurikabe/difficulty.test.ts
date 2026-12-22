import {
  assessNurikabeDifficulty,
  isSameNurikabeAssessment,
  type NurikabeDifficultyAssessment,
} from "@/games/nurikabe/difficulty";
import type { NurikabeDifficultyAnalysis } from "@/games/nurikabe/problem/difficulty-analysis";
import type {
  NurikabeReadingFeatures,
  NurikabeReadingTier,
} from "@/games/nurikabe/problem/generation/human-solver";
import researchReference from "@/games/nurikabe/problem/generation/research-reference.json";

const noRounds = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };

function analyzed(
  size: number,
  maximumTier: NurikabeReadingTier,
  overrides: Partial<NurikabeReadingFeatures> = {},
): NurikabeDifficultyAnalysis {
  return {
    status: "analyzed",
    scale: { width: size, height: size, clueCount: 10, maximumClue: 5 },
    features: {
      maximumTier,
      roundCount: 12,
      roundCountByTier: noRounds,
      cellCountByTier: noRounds,
      hardRoundCount: 0,
      thinRoundCount: 0,
      entryCellCount: 5,
      initialUnknownCount: 40,
      longTrialChainMaximum: maximumTier === 6 ? 2 : 0,
      shapeAbortCount: 0,
      shapeNodeCount: 0,
      ...overrides,
    },
  };
}

const expectedAssessments: Readonly<
  Record<string, NurikabeDifficultyAssessment>
> = {
  "1": { status: "classified", difficulty: "1" },
  "2": { status: "classified", difficulty: "2" },
  "3": { status: "classified", difficulty: "3" },
  "4": { status: "classified", difficulty: "4" },
  "5": { status: "classified", difficulty: "5" },
  "out:long-trial": { status: "out-of-range", reason: "long-trial" },
  "out:size": { status: "out-of-range", reason: "unlisted-combination" },
};

describe("assessNurikabeDifficulty", () => {
  test.each([
    ["段2 まで・盤 6", analyzed(6, 2), "1"],
    ["段1 だけ・盤 8", analyzed(8, 1), "1"],
    ["段3・盤 9", analyzed(9, 3), "2"],
    ["段4・盤 8", analyzed(8, 4), "3"],
    ["段5・盤 12", analyzed(12, 5), "4"],
    ["段6・盤 10", analyzed(10, 6), "5"],
    ["段の数が4", analyzed(8, 2, { roundCount: 4 }), "1"],
    [
      "長い仮置きの矛盾まで4段",
      analyzed(10, 6, { longTrialChainMaximum: 4 }),
      "5",
    ],
  ] as const)("%s の問題をレベル %s に分類すること", (_, analysis, level) => {
    const assessment = assessNurikabeDifficulty(analysis);

    expect(assessment).toEqual({ status: "classified", difficulty: level });
  });

  test.each([
    ["段の数が3以下", analyzed(8, 2, { roundCount: 3 }), "too-light"],
    [
      "長い仮置きの矛盾まで5段",
      analyzed(10, 6, { longTrialChainMaximum: 5 }),
      "long-trial",
    ],
    ["段6 で盤 9", analyzed(9, 6), "unlisted-combination"],
    ["段1 で盤 9", analyzed(9, 1), "unlisted-combination"],
  ] as const)(
    "%s の問題を提供範囲外（%s）にすること",
    (_, analysis, reason) => {
      const assessment = assessNurikabeDifficulty(analysis);

      expect(assessment).toEqual({ status: "out-of-range", reason });
    },
  );

  const referenceCases = researchReference.items.map(
    ({
      seed,
      rows,
      maximumTier,
      roundCount,
      longTrialChainMaximum,
      classification,
    }) =>
      [
        seed,
        analyzed(rows.length, maximumTier as NurikabeReadingTier, {
          roundCount,
          longTrialChainMaximum,
        }),
        expectedAssessments[classification],
      ] as const,
  );

  test.each(referenceCases)(
    "調査コードの seed %i の問題を、調査コードと同じに分類すること",
    (_, analysis, expected) => {
      const assessment = assessNurikabeDifficulty(analysis);

      expect(assessment).toEqual(expected);
    },
  );

  const scale = { width: 3, height: 3, clueCount: 1, maximumClue: 2 };
  const unclassifiedCases: readonly [
    string,
    string,
    NurikabeDifficultyAnalysis,
  ][] = [
    [
      "答えが2つ以上の",
      "invalid",
      { status: "invalid", reason: "multiple-solutions", scale },
    ],
    [
      "読むモデルで解き切れない",
      "unsupported",
      { status: "unsupported", scale },
    ],
  ];

  test.each(unclassifiedCases)(
    "%s問題を、レベルに分類せず %s とすること",
    (_, status, analysis) => {
      const assessment = assessNurikabeDifficulty(analysis);

      expect(assessment).toEqual({ status });
    },
  );
});

describe("isSameNurikabeAssessment", () => {
  test.each([
    [
      { status: "classified", difficulty: "3" },
      { status: "classified", difficulty: "3" },
      true,
    ],
    [
      { status: "classified", difficulty: "3" },
      { status: "classified", difficulty: "4" },
      false,
    ],
    [
      { status: "out-of-range", reason: "too-light" },
      { status: "out-of-range", reason: "too-light" },
      true,
    ],
    [
      { status: "out-of-range", reason: "too-light" },
      { status: "out-of-range", reason: "long-trial" },
      false,
    ],
    [
      { status: "classified", difficulty: "1" },
      { status: "out-of-range", reason: "too-light" },
      false,
    ],
  ] as const)(
    "%o と %o を同じとみなすかが %s であること",
    (left, right, same) => {
      const result = isSameNurikabeAssessment(left, right);

      expect(result).toBe(same);
    },
  );
});
