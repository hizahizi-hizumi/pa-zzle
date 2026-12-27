import { isNumberSnakeSolved } from "@/games/number-snake/puzzle/rules";
import {
  createGoalFigure,
  goalPlacementCount,
} from "@/games/number-snake/tutorial/figure-boards";

describe("遊び方の盤面", () => {
  const goalCases = [
    ["始まり", 0, false],
    ["最後", goalPlacementCount, true],
  ] as const;

  test.each(goalCases)(
    "ゴールの盤面の%sが解き終えた盤面かを、本番の判定と合わせること",
    (_, placedCount, expected) => {
      const { board, numbers } = createGoalFigure(placedCount);

      const solved = isNumberSnakeSolved(board.size, numbers);

      expect(solved).toBe(expected);
    },
  );
});
