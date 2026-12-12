import {
  assessNurikabeDifficulty,
  isSameNurikabeAssessment,
} from "@/games/nurikabe/difficulty";
import type { NurikabeDifficultyAnalysis } from "@/games/nurikabe/problem/difficulty-analysis";
import type {
  NurikabeReadingFeatures,
  NurikabeReadingTier,
} from "@/games/nurikabe/problem/generation/human-solver";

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

describe("assessNurikabeDifficulty", () => {
  test.each([
    ["段2 まで・盤 6", analyzed(6, 2), "1"],
    ["段1 だけ・盤 8", analyzed(8, 1), "1"],
    ["段3・盤 9", analyzed(9, 3), "2"],
    ["段4・盤 8", analyzed(8, 4), "3"],
    ["段5・盤 12", analyzed(12, 5), "4"],
    ["段6・盤 10", analyzed(10, 6), "5"],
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

  test("答えが2つ以上の問題を不成立にすること", () => {
    const assessment = assessNurikabeDifficulty({
      status: "invalid",
      reason: "multiple-solutions",
      scale: { width: 3, height: 3, clueCount: 1, maximumClue: 2 },
    });

    expect(assessment).toEqual({ status: "invalid" });
  });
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
