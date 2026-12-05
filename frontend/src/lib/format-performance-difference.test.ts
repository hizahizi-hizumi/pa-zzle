import {
  COUNT_DIFFERENCE_WORDS,
  formatDurationDifferenceAmount,
  formatPerformanceDifference,
  getLowerIsBetterTrend,
  SCORE_DIFFERENCE_WORDS,
  TIME_DIFFERENCE_WORDS,
} from "@/lib/format-performance-difference";

describe("formatPerformanceDifference", () => {
  const cases = [
    ["時間が良い向き", "8秒", "better", TIME_DIFFERENCE_WORDS, "8秒短い"],
    ["時間が悪い向き", "1分5秒", "worse", TIME_DIFFERENCE_WORDS, "1分5秒長い"],
    ["回数が良い向き", "2手", "better", COUNT_DIFFERENCE_WORDS, "2手少ない"],
    ["回数が悪い向き", "1回", "worse", COUNT_DIFFERENCE_WORDS, "1回多い"],
    ["点が良い向き", "15点", "better", SCORE_DIFFERENCE_WORDS, "15点高い"],
    ["点が悪い向き", "8点", "worse", SCORE_DIFFERENCE_WORDS, "8点低い"],
    ["差が無い", "0点", "same", SCORE_DIFFERENCE_WORDS, "同じ"],
  ] as const;

  test.each(cases)(
    "差を量と向きの言葉で書くこと: %s",
    (_, amount, trend, words, expected) => {
      expect(formatPerformanceDifference(amount, trend, words)).toBe(expected);
    },
  );
});

describe("getLowerIsBetterTrend", () => {
  test.each([
    [-3, "better"],
    [0, "same"],
    [12, "worse"],
  ] as const)("差 %s を %s とすること", (difference, expected) => {
    expect(getLowerIsBetterTrend(difference)).toBe(expected);
  });
});

describe("formatDurationDifferenceAmount", () => {
  test.each([
    ["1秒に満たない差", 282, "1秒未満"],
    ["秒未満の端数", 8_900, "8秒"],
    ["分を含む差", 97_000, "1分37秒"],
  ] as const)("時間の差の量を秒で書くこと: %s", (_, amountMs, expected) => {
    expect(formatDurationDifferenceAmount(amountMs)).toBe(expected);
  });
});
