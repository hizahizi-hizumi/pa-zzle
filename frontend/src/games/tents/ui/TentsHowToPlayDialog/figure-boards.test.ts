import type { TentsBoardView } from "@/games/tents/session/session";
import {
  adjacencyFigures,
  countFigures,
  createGoalFigure,
  goalTentCount,
  spacingFigures,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";

/** 赤くなるマスの番号と、多すぎる行・列の数。 */
function listReds({ cells, rows, columns }: TentsBoardView) {
  return {
    cells: cells.flatMap(({ violations }, cellIndex) =>
      violations.length > 0 ? [cellIndex] : [],
    ),
    overfilledLineCount: [...rows, ...columns].filter(
      ({ state }) => state === "over",
    ).length,
  };
}

describe("ルールの図", () => {
  const none = { cells: [], overfilledLineCount: 0 };
  const cases = [
    ["木の隣に張った図", adjacencyFigures.adjacent, none],
    [
      "木の斜めに張った図",
      adjacencyFigures.diagonal,
      { cells: [2], overfilledLineCount: 0 },
    ],
    ["離して張った図", spacingFigures.apart, none],
    [
      "くっつけて張った図",
      spacingFigures.touching,
      { cells: [1, 5], overfilledLineCount: 0 },
    ],
    ["数字どおりに張った図", countFigures.exact, none],
    [
      "数字より多く張った図",
      countFigures.over,
      { cells: [], overfilledLineCount: 1 },
    ],
  ] as const;

  test.each(cases)(
    "%s は、伝える所だけが赤くなること",
    (_, figure, expected) => {
      const reds = listReds(figure);

      expect(reds).toEqual(expected);
    },
  );
});

describe("createGoalFigure", () => {
  test("全部張ると、どの行と列も数字どおりで赤い所が無いこと", () => {
    const figure = createGoalFigure(goalTentCount);

    const states = [...figure.rows, ...figure.columns].map(
      ({ state }) => state,
    );
    expect(new Set(states)).toEqual(new Set(["exact"]));
    expect(listReds(figure).cells).toEqual([]);
  });

  test("渡した数だけ張ること", () => {
    const figure = createGoalFigure(2);

    const tentCount = figure.cells.filter(
      ({ placement }) => placement === "tent",
    ).length;
    expect(tentCount).toBe(2);
  });
});
