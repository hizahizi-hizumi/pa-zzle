import { listEquationValues } from "@/games/number-pyramid/problem/generation/value-listing";

describe("listEquationValues", () => {
  const digits = [1, 2, 3, 4];
  const cases = [
    [
      "同じ数を重ねない",
      [{ total: 8, weights: [1, 2, 1] }],
      true,
      {
        count: 4,
        values: [
          [1, 2, 3, 4],
          [1, 2],
          [1, 2, 3, 4],
        ],
      },
    ],
    [
      "同じ数を重ねてよい",
      [{ total: 4, weights: [1, 2, 1] }],
      false,
      { count: 1, values: [[1], [1], [1]] },
    ],
    [
      "2つの式を両方満たす",
      [
        { total: 8, weights: [1, 2, 1] },
        { total: 4, weights: [1, 0, 1] },
      ],
      true,
      {
        count: 2,
        values: [[1, 3], [2], [1, 3]],
      },
    ],
  ] as const;

  test.each(cases)(
    "%s並びを数え上げること",
    (_, equations, distinct, expected) => {
      const listing = listEquationValues(equations, [digits, digits, digits], {
        distinct,
        limit: 12,
      });

      expect({
        count: listing?.count,
        values: listing?.values.map((values) => [...values].sort()),
      }).toEqual(expected);
    },
  );

  test("上限を越えたら null を返すこと", () => {
    const listing = listEquationValues(
      [{ total: 8, weights: [1, 2, 1] }],
      [digits, digits, digits],
      { distinct: true, limit: 1 },
    );

    expect(listing).toBeNull();
  });
});
