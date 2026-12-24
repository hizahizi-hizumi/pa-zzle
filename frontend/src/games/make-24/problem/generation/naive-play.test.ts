import {
  measureMake24RandomPlayChance,
  sweepMake24,
} from "@/games/make-24/problem/generation/naive-play";
import { createProblemSeededRandom } from "@/games/problem-seed";

describe("sweepMake24", () => {
  test("同じ乱数なら、同じ試し方になること", () => {
    const results = [0, 1].map(() =>
      sweepMake24(
        [1, 3, 4, 6],
        "exhaustive",
        createProblemSeededRandom("naive"),
      ),
    );

    expect(results[0]).toEqual(results[1]);
  });

  test("24にするまでの計算は、捨てた計算と、残した3つの計算になること", () => {
    const { calculationCount, discardedCount } = sweepMake24(
      [1, 3, 4, 6],
      "target-divisors",
      createProblemSeededRandom("naive"),
    );

    expect(calculationCount).toBe(discardedCount + 3);
  });
});

describe("measureMake24RandomPlayChance", () => {
  const cases = [
    ["24を作れない組", [1, 1, 1, 1], 0],
    ["足すと24になる残り2つの数", [11, 13], 1 / 4],
  ] as const;

  test.each(cases)("%s の確率を返すこと", (_, numbers, expected) => {
    const chance = measureMake24RandomPlayChance(numbers);

    expect(chance).toBe(expected);
  });
});
