import { difficultyLevels, isInNumericRange } from "@/games/difficulty";
import {
  assessPearlLoopDifficulty,
  type PearlLoopLevelCombination,
  pearlLoopLevelCombinations,
} from "@/games/pearl-loop/difficulty";
import type {
  PearlLoopDifficultyAnalysis,
  PearlLoopReadingFeatures,
} from "@/games/pearl-loop/problem/difficulty-analysis";

const scale = {
  threadCount: 50,
  pearlCount: 16,
  blackPearlCount: 4,
  pearlDensity: 0.32,
};

/** レベル 5 の代表的な特徴。 */
const deepReading: PearlLoopReadingFeatures = {
  basicRemainder: 0.6,
  loopRemainder: 0.5,
  pairRemainder: 0.5,
  noviceRemainder: 0.5,
  expertRemainder: 0.3,
  expertWithoutPairRemainder: 0.4,
  loopOnlyDepth: 4,
  noviceDepth: 4,
  expertDepth: 3,
  loopBlindDepth: Number.POSITIVE_INFINITY,
  headDepth: 2,
  headStageCount: 2,
  entryRatio: 0.2,
  openingPearlRatio: 0.3,
  stageCount: 2,
  heldEdgeCount: 12,
  usefulGuessRatio: 0.1,
  luckyGuessRatio: 0,
  roundCount: 24,
};

/** レベル 2 の代表的な特徴。 */
const pairReading: PearlLoopReadingFeatures = {
  ...deepReading,
  loopRemainder: 0.4,
  pairRemainder: 0.1,
  noviceRemainder: 0,
  expertRemainder: 0,
  expertWithoutPairRemainder: 0.3,
  loopOnlyDepth: 1,
  noviceDepth: 0,
  expertDepth: 0,
  loopBlindDepth: 0,
  headDepth: 0,
  headStageCount: 0,
  stageCount: 0,
  luckyGuessRatio: 1,
};

function assess(reading: PearlLoopReadingFeatures) {
  const analysis: PearlLoopDifficultyAnalysis = {
    status: "analyzed",
    scale,
    reading,
    stalls: [],
  };
  const assessment = assessPearlLoopDifficulty(analysis);
  switch (assessment.status) {
    case "classified":
      return assessment.difficulty;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

describe("assessPearlLoopDifficulty", () => {
  test.each([
    ["見比べだけが要る", pairReading, "2"],
    [
      "見比べに加えて、離れた糸の輪も要る",
      { ...pairReading, pairRemainder: 0.2 },
      "3",
    ],
    [
      "慣れた人の読みでは、見比べがほとんど要らない",
      { ...pairReading, expertWithoutPairRemainder: 0.199 },
      "unlisted-combination",
    ],
    ["3〜4手先まで何度か読む", deepReading, "5"],
    [
      "1本当てただけで終わることが多い",
      { ...deepReading, luckyGuessRatio: 0.151 },
      "unlisted-combination",
    ],
    [
      "慣れた人の頭の中では1手先で足りる",
      { ...deepReading, headDepth: 1 },
      "unlisted-combination",
    ],
    [
      "輪と見比べだけを知る人に5手先が要る",
      { ...deepReading, noviceDepth: 5 },
      "requires-trial",
    ],
    [
      "ほかの真珠が通れなくなることを2手先まで読む",
      {
        ...deepReading,
        noviceDepth: 2,
        expertDepth: 2,
        loopBlindDepth: 2,
        stageCount: 1,
        luckyGuessRatio: 0.5,
      },
      "4",
    ],
  ])("%s盤面を分類すること", (_, reading, expected) => {
    const result = assess(reading);

    expect(result).toBe(expected);
  });

  test.each(["invalid", "unsupported"] as const)(
    "%s の盤面を、レベルに入れずそのまま返すこと",
    (status) => {
      const assessment = assessPearlLoopDifficulty({ status });

      expect(assessment).toEqual({ status });
    },
  );
});

describe("pearlLoopLevelCombinations", () => {
  test("どの2つのレベルにも、同時に当たる特徴の組が無いこと", () => {
    const combinations = difficultyLevels.map(
      ({ id }): PearlLoopLevelCombination => pearlLoopLevelCombinations[id],
    );
    const keys = Object.keys(
      combinations[0] ?? {},
    ) as (keyof PearlLoopLevelCombination)[];

    const overlapping = combinations.flatMap((one, index) =>
      combinations
        .slice(index + 1)
        .filter((other) =>
          keys.every(
            (key) =>
              isInNumericRange(one[key].minimum, other[key]) ||
              isInNumericRange(other[key].minimum, one[key]),
          ),
        ),
    );

    expect(overlapping).toEqual([]);
  });
});
