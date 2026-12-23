import { difficultyLevels } from "@/games/difficulty";
import { createNumberSnakeSymmetryKey } from "@/games/number-snake/problem/generation/likeness";
import {
  listNumberSnakePoolEntries,
  toNumberSnakePooledProblem,
} from "@/games/number-snake/problem/problem-pool";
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

      const solved = isNumberSnakeSolved(board.size, numbers);

      expect(solved).toBe(expected);
    },
  );

  const tutorialBoard = numberSnakeTutorial.start().session.problem.board;

  test("チュートリアルの盤面と、向きと数字の順をそろえても重ならないこと", () => {
    const keys = numberSnakeHowToPlayBoards.map(createNumberSnakeSymmetryKey);

    expect(keys).not.toContain(createNumberSnakeSymmetryKey(tutorialBoard));
  });

  test("チュートリアルの盤面とともに、向きと数字の順をそろえても、問題集のどの問題とも重ならないこと", () => {
    const shownBoards = [tutorialBoard, ...numberSnakeHowToPlayBoards];
    const sizes = new Set(shownBoards.map(({ size }) => size));
    const shownKeys = new Set(shownBoards.map(createNumberSnakeSymmetryKey));

    const overlapping = difficultyLevels
      .flatMap(({ id: difficulty }) =>
        listNumberSnakePoolEntries(difficulty).map(
          (entry) =>
            toNumberSnakePooledProblem(entry, difficulty).problem.board,
        ),
      )
      .filter(
        (board) =>
          sizes.has(board.size) &&
          shownKeys.has(createNumberSnakeSymmetryKey(board)),
      );

    expect(overlapping).toEqual([]);
  });
});
