import { listNumberPyramidAnswers } from "@/games/number-pyramid/problem/generation/solver";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

describe("listNumberPyramidAnswers", () => {
  const cases = [
    [
      "答えがいくつもある",
      ["8", ". .", ". . ."],
      [
        [1, 2, 3],
        [2, 1, 4],
        [3, 2, 1],
        [4, 1, 2],
      ],
    ],
    ["答えが1つだけの", ["8", "3 .", "1 . ."], [[1, 2, 3]]],
    ["答えが無い", ["8", "9 .", ". . ."], []],
  ] as const;

  test.each(cases)(
    "%s問題の、下の段の並びを全部返すこと",
    (_, rows, expected) => {
      const answers = listNumberPyramidAnswers(
        parseNumberPyramidBoard(rows),
        9,
      );

      expect(answers).toEqual(expected);
    },
  );

  test("上限の数で打ち切ること", () => {
    const answers = listNumberPyramidAnswers(
      parseNumberPyramidBoard([".", ". ."]),
      2,
    );

    expect(answers).toHaveLength(2);
  });
});
