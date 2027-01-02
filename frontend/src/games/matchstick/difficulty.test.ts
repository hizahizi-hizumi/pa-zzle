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
  calculationCount: 30,
  calculationCountByEnd: { first: 30, last: 30 },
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
  const twoChanges = { changedCharacterCount: 2 };
  const levelCases = [
    [
      "1本で1つの字を直す",
      { moveLimit: 1, changedCharacterCount: 1, calculationCount: 1 },
      "1",
    ],
    [
      "1本で2つの字を直し、計算が 5.5 回の",
      { moveLimit: 1, ...twoChanges, calculationCount: 5.5 },
      "1",
    ],
    [
      "2本で2つの字を直し、計算が 5 回の",
      { ...twoChanges, calculationCount: 5 },
      "2",
    ],
    [
      "2本で2つの字を直し、計算が 11.5 回の",
      { ...twoChanges, calculationCount: 11.5 },
      "2",
    ],
    [
      "2本で2つの字を直し、計算が 12 回の",
      { ...twoChanges, calculationCount: 12 },
      "3",
    ],
    ["2本で3つの字を直し、計算が 19.5 回の", { calculationCount: 19.5 }, "3"],
    ["2本で3つの字を直し、計算が 20 回の", { calculationCount: 20 }, "4"],
    ["2本で3つの字を直し、計算が 34.5 回の", { calculationCount: 34.5 }, "4"],
    ["2本で3つの字を直し、計算が 35 回の", { calculationCount: 35 }, "5"],
    [
      "2本で4つの字を直し、計算が 69.5 回の",
      { changedCharacterCount: 4, calculationCount: 69.5 },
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
    ["計算する式が多すぎる", { calculationCount: 70 }, "unlisted-combination"],
    [
      "計算する式が少ない割に、多くの字が変わる",
      { calculationCount: 11.5 },
      "unlisted-combination",
    ],
    [
      "位で絞らない人には、レベル4より軽い",
      { calculationCount: 35, unfilteredCalculationCount: 64.5 },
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
      { first: 30, last: 34.5 },
      true,
    ],
    ["右端の字を計算で出すとレベル5", { first: 30, last: 35 }, false],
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
