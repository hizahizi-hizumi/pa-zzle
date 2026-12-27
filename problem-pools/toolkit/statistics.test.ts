import {
  correlateEnoughRanks,
  correlateRanks,
  exceedingQuantile,
  interpolatedQuantile,
  lowerQuantile,
  nearestQuantile,
  rankWithTies,
} from "./statistics";

describe.each([
  ["interpolatedQuantile", interpolatedQuantile, 27],
  ["exceedingQuantile", exceedingQuantile, 30],
  ["lowerQuantile", lowerQuantile, 20],
  ["nearestQuantile", nearestQuantile, 30],
] as const)("%s", (_, quantile, expectedBetween) => {
  const betweenRatio = 0.5 + 0.2 / 3;

  test("値の間に当たる割合を、その定義で求めること", () => {
    const value = quantile([10, 20, 30, 40], betweenRatio);

    expect(value).toBeCloseTo(expectedBetween);
  });

  test.each([
    [0, 1],
    [1, 9],
  ])("割合 %i には端の値を返すこと", (ratio, expected) => {
    const value = quantile([1, 5, 9], ratio);

    expect(value).toBe(expected);
  });

  test("値が無ければ NaN を返すこと", () => {
    const value = quantile([], 0.5);

    expect(value).toBeNaN();
  });
});

describe("rankWithTies", () => {
  test("同じ値には平均の順位を付けること", () => {
    const ranks = rankWithTies([30, 10, 20, 20]);

    expect(ranks).toEqual([3, 0, 1.5, 1.5]);
  });
});

describe("correlateRanks", () => {
  test.each([
    ["同じ順なら 1", [1, 10, 100], 1],
    ["逆の順なら -1", [3, 2, 1], -1],
    ["1種類の値だけなら NaN", [5, 5, 5], Number.NaN],
  ])("%s を返すこと", (_, right, expected) => {
    const correlation = correlateRanks([1, 2, 3], right);

    expect(correlation).toBe(expected);
  });
});

describe("correlateEnoughRanks", () => {
  test.each([
    ["値が3つあれば相関", [1, 2, 3], [4, 5, 6], 1],
    ["値が3つ未満なら null", [1, 2], [1, 2], null],
    ["1種類の値だけなら null", [1, 2, 3], [5, 5, 5], null],
  ])("%s を返すこと", (_, left, right, expected) => {
    const correlation = correlateEnoughRanks(left, right);

    expect(correlation).toBe(expected);
  });
});
