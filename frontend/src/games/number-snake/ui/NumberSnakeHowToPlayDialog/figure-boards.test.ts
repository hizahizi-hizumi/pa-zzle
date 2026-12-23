import {
  isNumberSnakeSolved,
  listNumberSnakeLinks,
} from "@/games/number-snake/puzzle/rules";
import {
  createGoalFigure,
  fillFigures,
  goalPlacementCount,
  linkFigures,
  type NumberSnakeFigure,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

function listFirstLinkStates({ board, numbers }: NumberSnakeFigure): string[] {
  return listNumberSnakeLinks(board.size, numbers)
    .slice(0, 2)
    .map(({ state }) => state);
}

describe("遊び方の図", () => {
  const solvedCases = [
    ["全部入れた例", fillFigures.filled, true],
    ["ゴールの盤面の最後", createGoalFigure(goalPlacementCount), true],
    ["ゴールの盤面の始まり", createGoalFigure(0), false],
  ] as const;

  test.each(solvedCases)(
    "%sが解き終えた盤面かを、本番の判定と合わせること",
    (_, { board, numbers }, expected) => {
      const solved = isNumberSnakeSolved(board.size, numbers);

      expect(solved).toBe(expected);
    },
  );

  const linkCases = [
    ["隣り合う例", linkFigures.connected, "connected"],
    ["離れた例", linkFigures.separated, "separated"],
  ] as const;

  test.each(linkCases)(
    "%sの1・2・3の組が、本番の判定でどちらも同じ状態になること",
    (_, figure, expected) => {
      const states = listFirstLinkStates(figure);

      expect(states).toEqual([expected, expected]);
    },
  );
});
