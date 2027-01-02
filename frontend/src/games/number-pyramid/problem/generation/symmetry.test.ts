import {
  mirrorNumberPyramidBoard,
  mirrorNumberPyramidCandidate,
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

describe("mirrorNumberPyramidCandidate", () => {
  test("答えと見せるマスの両方を裏返し、見せるマスを番号順に返すこと", () => {
    const mirrored = mirrorNumberPyramidCandidate({
      baseValues: [1, 2, 5],
      clueCellIndices: [0, 1, 3],
    });

    expect(mirrored).toEqual({
      baseValues: [5, 2, 1],
      clueCellIndices: [1, 2, 4],
    });
  });
});
