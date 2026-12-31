import { isTentsSolved } from "@/games/tents/puzzle/rules";
import {
  goalFigure,
  parseTentsFigure,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";

describe("parseTentsFigure", () => {
  test("見せる置き方と、答えのテントから数えた外の数字を分けて読むこと", () => {
    const figure = parseTentsFigure(["Tx", ".A"], ["T.", "A."]);

    expect(figure).toEqual({
      board: {
        size: 2,
        squares: ["tree", "ground", "ground", "ground"],
        rowTentCounts: [0, 1],
        columnTentCounts: [1, 0],
      },
      placements: [null, "grass", null, "tent"],
    });
  });
});

describe("goalFigure", () => {
  test("本番の判定で解けた盤面であること", () => {
    const solved = isTentsSolved(goalFigure.board, goalFigure.placements);

    expect(solved).toBe(true);
  });
});
