import {
  getNumberPyramidSymmetryKey,
  mirrorNumberPyramidBoard,
} from "@/games/number-pyramid/problem/generation/symmetry";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

describe("mirrorNumberPyramidBoard", () => {
  test("どの段も、左右を裏返すこと", () => {
    const mirrored = mirrorNumberPyramidBoard(
      parseNumberPyramidBoard(["8", "3 .", "1 . 3"]),
    );

    expect(mirrored).toEqual(parseNumberPyramidBoard(["8", ". 3", "3 . 1"]));
  });
});

describe("getNumberPyramidSymmetryKey", () => {
  const original = { baseValues: [1, 2, 3], clueCellIndices: [0, 3] };
  const cases = [
    [
      "左右を裏返した問題は同じ",
      { baseValues: [3, 2, 1], clueCellIndices: [2, 4] },
      true,
    ],
    [
      "見せるマスだけを裏返した問題は違う",
      { baseValues: [1, 2, 3], clueCellIndices: [2, 4] },
      false,
    ],
  ] as const;

  test.each(cases)("%s値になること", (_, other, expected) => {
    const same =
      getNumberPyramidSymmetryKey(other) ===
      getNumberPyramidSymmetryKey(original);

    expect(same).toBe(expected);
  });
});
