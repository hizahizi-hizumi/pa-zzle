import { countLightUpSolutions } from "@/games/light-up/problem/generation/exact-solver";
import { createLightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";

describe("countLightUpSolutions", () => {
  test("答えが2つある盤面で、2つ目を見つけた所で止めること", () => {
    const board = createLightUpReadingBoard(["..", ".."]);

    const result = countLightUpSolutions(board);

    expect(result.solutionCount).toBe(2);
  });

  test("局面の数が上限を超えたら打ち切ったと返すこと", () => {
    const board = createLightUpReadingBoard(["....", "....", "....", "...."]);

    const result = countLightUpSolutions(board, 1_000, 3);

    expect(result).toMatchObject({ nodeCount: 4, exceededNodeLimit: true });
  });
});
