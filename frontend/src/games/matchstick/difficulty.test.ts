import {
  assessMatchstickDifficulty,
  isSteadyMatchstickLevel,
} from "@/games/matchstick/difficulty";
import type { MatchstickDifficultyFeatures } from "@/games/matchstick/problem/difficulty-analysis";

const features: MatchstickDifficultyFeatures = {
  moveLimit: 2,
  changedCharacterCount: 3,
  operatorChange: "none",
  readableEquationCount: 300,
  calculationCount: 10,
  calculationCountByEnd: { first: 10, last: 10 },
  unfilteredCalculationCount: 100,
  readingGain: 5,
  plainAnswer: null,
};

function assess(change: Partial<MatchstickDifficultyFeatures>) {
  return assessMatchstickDifficulty({
    status: "analyzed",
    answerEquation: "7-1=6",
    features: { ...features, ...change },
  });
}

describe("assessMatchstickDifficulty", () => {
  const oneStick = { moveLimit: 1, changedCharacterCount: 2 } as const;
  const twoChanges = { changedCharacterCount: 2 };
  const levelCases = [
    [
      "1本で、計算が 1.5 回の",
      { ...oneStick, calculationCount: 1.5, unfilteredCalculationCount: 1.5 },
      "1",
    ],
    [
      "1本で、計算が 3 回の",
      { ...oneStick, calculationCount: 3, unfilteredCalculationCount: 12 },
      "1",
    ],
    [
      "2本で2つの字を直し、計算が 2.5 回の",
      { ...twoChanges, calculationCount: 2.5, unfilteredCalculationCount: 3.5 },
      "2",
    ],
    [
      "2本で2つの字を直し、計算が 4 回の",
      { ...twoChanges, calculationCount: 4, unfilteredCalculationCount: 20 },
      "2",
    ],
    [
      "2本で2つの字を直し、計算が 4.5 回の",
      { ...twoChanges, calculationCount: 4.5, unfilteredCalculationCount: 13 },
      "3",
    ],
    [
      "2本で3つの字を直し、計算が 6 回の",
      { calculationCount: 6, unfilteredCalculationCount: 42 },
      "3",
    ],
    [
      "2本で3つの字を直し、計算が 6.5 回の",
      { calculationCount: 6.5, unfilteredCalculationCount: 24 },
      "4",
    ],
    [
      "2本で3つの字を直し、計算が 8.5 回の",
      { calculationCount: 8.5, unfilteredCalculationCount: 62 },
      "4",
    ],
    [
      "2本で3つの字を直し、計算が 9 回の",
      { calculationCount: 9, unfilteredCalculationCount: 44 },
      "5",
    ],
    [
      "2本で4つの字を直し、計算が 29.5 回の",
      {
        changedCharacterCount: 4,
        calculationCount: 29.5,
        unfilteredCalculationCount: 199.5,
      },
      "5",
    ],
  ] as const satisfies readonly (readonly [
    string,
    Partial<MatchstickDifficultyFeatures>,
    string,
  ])[];

  test.each(levelCases)("%s問題を分けること", (_, change, expected) => {
    const assessment = assess(change);

    expect(assessment).toMatchObject({
      status: "classified",
      difficulty: expected,
    });
  });

  const outOfRangeCases = [
    ["答えに0が入る", { plainAnswer: "zero-term" }, "plain-answer"],
    [
      "考えても、試すのと手間が変わらない",
      { readingGain: 1.4 },
      "little-reading-gain",
    ],
    ["計算する式が多すぎる", { calculationCount: 30 }, "unlisted-combination"],
    [
      "計算する式が少ない割に、多くの字が変わる",
      { calculationCount: 4, unfilteredCalculationCount: 13 },
      "unlisted-combination",
    ],
    [
      "1本で、計算がほとんど要らない",
      { ...oneStick, calculationCount: 1, unfilteredCalculationCount: 1 },
      "unlisted-combination",
    ],
    [
      "十の位で絞らない人には、レベル3より軽い",
      { calculationCount: 6.5, unfilteredCalculationCount: 23.5 },
      "unlisted-combination",
    ],
    [
      "十の位で絞らない人には、レベル4より重い",
      { calculationCount: 6, unfilteredCalculationCount: 42.5 },
      "unlisted-combination",
    ],
  ] as const satisfies readonly (readonly [
    string,
    Partial<MatchstickDifficultyFeatures>,
    string,
  ])[];

  test.each(outOfRangeCases)(
    "%s問題を、理由を付けて提供範囲外にすること",
    (_, change, expected) => {
      const assessment = assess(change);

      expect(assessment).toMatchObject({
        status: "out-of-range",
        reason: expected,
      });
    },
  );

  test("成り立たない問題は、成り立たない理由をそのまま返すこと", () => {
    const assessment = assessMatchstickDifficulty({
      status: "invalid",
      reason: "no-answer",
    });

    expect(assessment).toEqual({ status: "invalid", reason: "no-answer" });
  });
});

describe("isSteadyMatchstickLevel", () => {
  const steadyCases = [
    [
      "どちらの端の字を計算で出しても同じレベル",
      { first: 10, last: 29.5 },
      true,
    ],
    ["右端の字を計算で出すとレベル4", { first: 10, last: 8.5 }, false],
  ] as const;

  test.each(steadyCases)(
    "%sになる問題を見分けること",
    (_, calculationCountByEnd, expected) => {
      const steady = isSteadyMatchstickLevel({
        ...features,
        calculationCountByEnd,
      });

      expect(steady).toBe(expected);
    },
  );
});
