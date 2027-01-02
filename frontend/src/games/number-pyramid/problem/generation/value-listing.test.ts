import { listEquationValues } from "@/games/number-pyramid/problem/generation/value-listing";

const digits = [1, 2, 3, 4];

describe("listEquationValues", () => {
  const cases = [
    [
      "同じ数を重ねない",
      [{ total: 8, weights: [1, 2, 1] }],
      true,
      [
        [1, 2, 3],
        [2, 1, 4],
        [3, 2, 1],
        [4, 1, 2],
      ],
    ],
    [
      "同じ数を重ねてよい",
      [{ total: 4, weights: [1, 2, 1] }],
      false,
      [[1, 1, 1]],
    ],
    [
      "2つの式を両方満たす",
      [
        { total: 8, weights: [1, 2, 1] },
        { total: 4, weights: [1, 0, 1] },
      ],
      true,
      [
        [1, 2, 3],
        [3, 2, 1],
      ],
    ],
  ] as const;

  test.each(cases)(
    "%s並びを全部挙げること",
    (_, equations, distinct, expected) => {
      const listing = listEquationValues(equations, [digits, digits, digits], {
        distinct,
        limit: 12,
      });

      expect(listing?.arrangements).toEqual(expected);
    },
  );

  test("途中で捨てた並びも含めて、当てはめた数を数えること", () => {
    // 1・2・4 の後は 2+b = 5、1+b = 5、b+4 = 5 を、重ねずに満たす数が無い。
    const listing = listEquationValues(
      [{ total: 9, weights: [2, 1, 1] }],
      [
        [1, 2],
        [3, 4],
        [3, 4],
      ],
      { distinct: true, limit: 12 },
    );

    expect(listing).toEqual({
      arrangements: [
        [1, 3, 4],
        [1, 4, 3],
      ],
      triedCount: 5,
    });
  });

  test("上限を越えたら null を返すこと", () => {
    const listing = listEquationValues(
      [{ total: 8, weights: [1, 2, 1] }],
      [digits, digits, digits],
      { distinct: true, limit: 1 },
    );

    expect(listing).toBeNull();
  });
});
