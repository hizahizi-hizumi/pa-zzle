import { difficultyLevels } from "@/games/difficulty";
import {
  assessPegSolitaireDifficulty,
  pegSolitaireLevelCombinations,
} from "@/games/peg-solitaire/difficulty";
import type { PegSolitaireDifficultyFeatures } from "@/games/peg-solitaire/problem/difficulty-analysis";

/** 代わりに書いた値のほかは、レベル2に当たる特徴。 */
function assess(change: Partial<PegSolitaireDifficultyFeatures>) {
  const readingDepth = change.readingDepth ?? 3;
  return assessPegSolitaireDifficulty({
    status: "analyzed",
    features: {
      pegCount: 9,
      readingDepth,
      gatherReadingDepth: readingDepth,
      shallowestOtherReadingDepth: readingDepth,
      shallowReaderClearRatio: 1,
      explainedLossRatio: 1,
      heaviestReadPositionCount: 9,
      trapCount: 1,
      readPositionCount: 9,
      randomClearRatio: 0.01,
      openingJumpCount: 6,
      losingOpeningJumpCount: 3,
      ...change,
    },
  });
}

/** レベル5に当たる特徴。 */
const hardest = {
  pegCount: 12,
  readingDepth: 8,
  heaviestReadPositionCount: 250,
  trapCount: 3,
  shallowReaderClearRatio: 0.03,
} as const;

describe("assessPegSolitaireDifficulty", () => {
  const levels = [
    [
      "自然な手だけで解ける",
      {
        pegCount: 8,
        readingDepth: 0,
        heaviestReadPositionCount: 0,
        trapCount: 0,
      },
      "1",
    ],
    [
      "2手先の並びで間違いに気づく",
      { readingDepth: 2, heaviestReadPositionCount: 3 },
      "1",
    ],
    ["3手先まで見比べて気づく", {}, "2"],
    [
      "4手先まで見比べて気づく",
      { readingDepth: 4, heaviestReadPositionCount: 20 },
      "3",
    ],
    [
      "6手先まで多くの並びを見比べる",
      { readingDepth: 6, heaviestReadPositionCount: 50, trapCount: 2 },
      "4",
    ],
    ["8手先まで読み、読みの浅い人はほとんど解けない", hardest, "5"],
  ] as const;

  test.each(levels)("%s問題を、そのレベルに分けること", (_, change, level) => {
    const assessment = assess(change);

    expect(assessment).toMatchObject({
      status: "classified",
      difficulty: level,
    });
  });

  const outOfRangeCases = [
    ["別の見方をすれば浅く解ける", { shallowestOtherReadingDepth: 2 }],
    ["ペグを近づけるだけの人には、もっと深い", { gatherReadingDepth: 4 }],
    ["でたらめに跳んでも解けやすい", { randomClearRatio: 0.26 }],
    ["1手目に間違いが無い", { losingOpeningJumpCount: 0 }],
    ["1か所で見比べる並びが多すぎる", { heaviestReadPositionCount: 16 }],
    [
      "深く読まなくても、ある見方をすれば解けることの多い",
      { ...hardest, shallowReaderClearRatio: 0.2 },
    ],
    [
      "深く読んでも、間違いの理由を短く言えない",
      { ...hardest, explainedLossRatio: 0.7 },
    ],
  ] as const;

  test.each(outOfRangeCases)("%s問題を、提供しないこと", (_, change) => {
    const { status } = assess(change);

    expect(status).toBe("out-of-range");
  });

  test.each(["invalid", "unsupported"] as const)(
    "分析できなかった問題の状態 %s をそのまま返すこと",
    (status) => {
      const assessment = assessPegSolitaireDifficulty({ status });

      expect(assessment).toEqual({ status });
    },
  );
});

describe("pegSolitaireLevelCombinations", () => {
  const combinations = difficultyLevels.map(
    ({ id }) => pegSolitaireLevelCombinations[id],
  );
  const keys = [
    "pegCount",
    "readingDepth",
    "heaviestReadPositionCount",
    "trapCount",
  ] as const;

  test.each(keys)("上のレベルほど、%s の下限と上限を下げないこと", (key) => {
    const minimums = combinations.map((ranges) => ranges[key].minimum);
    const maximums = combinations.map((ranges) => ranges[key].maximum);

    expect(minimums).toEqual(minimums.toSorted((left, right) => left - right));
    expect(maximums).toEqual(maximums.toSorted((left, right) => left - right));
  });
});
