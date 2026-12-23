import { numberSnakeBoardSizes } from "@/games/number-snake/problem/problem";
import { isNumberSnakeSolved } from "@/games/number-snake/puzzle/rules";
import {
  createGoalFigure,
  goalPlacementCount,
  numberSnakeHowToPlayBoards,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

describe("遊び方の盤面", () => {
  const goalCases = [
    ["始まり", 0, false],
    ["最後", goalPlacementCount, true],
  ] as const;

  test.each(goalCases)(
    "ゴールの盤面の%sが解き終えた盤面かを、本番の判定と合わせること",
    (_, placedCount, expected) => {
      const { board, numbers } = createGoalFigure(placedCount);

      expect(isNumberSnakeSolved(board.size, numbers)).toBe(expected);
    },
  );

  test("問題集に無い大きさで、どの問題とも重ならないこと", () => {
    const sizes = new Set<number>(numberSnakeBoardSizes);
    const overlapping = numberSnakeHowToPlayBoards.filter(({ size }) =>
      sizes.has(size),
    );

    expect(overlapping).toEqual([]);
  });
});
