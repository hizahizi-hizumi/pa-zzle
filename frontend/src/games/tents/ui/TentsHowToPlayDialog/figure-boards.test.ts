import { isTentsSolved } from "@/games/tents/puzzle/rules";
import {
  createGoalFigure,
  goalTentCount,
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

describe("createGoalFigure", () => {
  test("渡した数だけ、上の行から張ること", () => {
    const { placements } = createGoalFigure(2);

    const tentCells = placements.flatMap((placement, cellIndex) =>
      placement === "tent" ? [cellIndex] : [],
    );

    expect(tentCells).toEqual([1, 3]);
  });

  test("最後の1つを張ったときに、初めて解けること", () => {
    const solved = Array.from({ length: goalTentCount + 1 }, (_, count) => {
      const { board, placements } = createGoalFigure(count);
      return isTentsSolved(board, placements);
    });

    expect(solved.indexOf(true)).toBe(goalTentCount);
  });
});
