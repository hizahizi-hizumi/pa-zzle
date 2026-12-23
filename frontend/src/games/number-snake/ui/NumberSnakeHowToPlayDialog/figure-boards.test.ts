import { createNumberSnakeSymmetryKey } from "@/games/number-snake/problem/generation/likeness";
import { numberSnakeBoardSizes } from "@/games/number-snake/problem/problem";
import { isNumberSnakeSolved } from "@/games/number-snake/puzzle/rules";
import { numberSnakeTutorial } from "@/games/number-snake/tutorial/tutorial";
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

  const tutorialBoard = numberSnakeTutorial.start().session.problem.board;

  test("チュートリアルの盤面と、向きと数字の順をそろえても重ならないこと", () => {
    const keys = numberSnakeHowToPlayBoards.map(createNumberSnakeSymmetryKey);

    expect(keys).not.toContain(createNumberSnakeSymmetryKey(tutorialBoard));
  });

  test("チュートリアルの盤面とともに、問題集に無い大きさで、どの問題とも重ならないこと", () => {
    const sizes = new Set<number>(numberSnakeBoardSizes);
    const overlapping = [tutorialBoard, ...numberSnakeHowToPlayBoards].filter(
      ({ size }) => sizes.has(size),
    );

    expect(overlapping).toEqual([]);
  });
});
