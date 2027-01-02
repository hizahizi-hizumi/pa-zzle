import {
  describeNumberPyramidPoolProblem,
  judgeNumberPyramidPoolProblem,
} from "@/games/number-pyramid/problem/generation/pool-rules";

describe("judgeNumberPyramidPoolProblem", () => {
  const accepted = [
    describeNumberPyramidPoolProblem("1", {
      baseValues: [1, 2, 3, 4],
      clueCellIndices: [0, 3, 9],
    }),
  ];
  const cases = [
    [
      "答えの左右を裏返した問題",
      "2",
      { baseValues: [4, 3, 2, 1], clueCellIndices: [1, 5] },
      "same-answer",
    ],
    [
      "考え始める盤の形が上限まである問題",
      "1",
      { baseValues: [5, 6, 7, 8], clueCellIndices: [0, 3, 9] },
      "position-full",
    ],
    [
      "ほかのレベルにだけ、同じ盤の形がある問題",
      "2",
      { baseValues: [5, 6, 7, 8], clueCellIndices: [0, 3, 9] },
      "accept",
    ],
    [
      "見えている3つのうち2つが、左右を裏返すと同じ問題",
      "2",
      { baseValues: [4, 5, 6, 1], clueCellIndices: [0, 3, 8] },
      "near",
    ],
    [
      "見えている4つのうち2つだけが同じ問題",
      "2",
      { baseValues: [1, 5, 6, 4], clueCellIndices: [0, 1, 3, 8] },
      "accept",
    ],
  ] as const;

  test.each(cases)(
    "%sを、正しく判断すること",
    (_, difficulty, candidate, expected) => {
      const decision = judgeNumberPyramidPoolProblem(
        describeNumberPyramidPoolProblem(difficulty, candidate),
        accepted,
        1,
      );

      expect(decision).toBe(expected);
    },
  );
});

describe("describeNumberPyramidPoolProblem", () => {
  const original = { baseValues: [1, 2, 3, 4], clueCellIndices: [0, 1, 9] };
  const cases = [
    [
      "見せるマスが違っても、始めの足し引きで同じ所が埋まれば、同じ",
      { baseValues: [5, 6, 7, 8], clueCellIndices: [0, 4, 9] },
      true,
    ],
    [
      "左右を裏返しただけなら、同じ",
      { baseValues: [5, 6, 7, 8], clueCellIndices: [2, 3, 9] },
      true,
    ],
    [
      "埋まる所が違えば、違う",
      { baseValues: [1, 2, 3, 4], clueCellIndices: [0, 2, 9] },
      false,
    ],
  ] as const;

  test.each(cases)(
    "考え始める盤の形は、%sとみなすこと",
    (_, candidate, expected) => {
      const same =
        describeNumberPyramidPoolProblem("1", candidate).position ===
        describeNumberPyramidPoolProblem("1", original).position;

      expect(same).toBe(expected);
    },
  );
});
