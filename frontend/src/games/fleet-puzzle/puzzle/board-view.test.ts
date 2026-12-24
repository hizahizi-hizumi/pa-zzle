import {
  createInitialFleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";

/**
 * ```
 * L . .
 * . . .
 * . . .
 * ```
 */
const board = parseFleetPuzzleBoard("3x3|21|201|210|L........");
const initialMarks = createInitialFleetPuzzleMarks(board);

function listViolatingCells(
  view: ReturnType<typeof createFleetPuzzleBoardView>,
) {
  return view.cells.flatMap(({ ship }, cellIndex) =>
    ship?.violation ? [[cellIndex, ship.violation]] : [],
  );
}

describe("createFleetPuzzleBoardView", () => {
  const extendedMarks = initialMarks.with(1, "ship").with(3, "water");

  test("見えているマスと置いたマスを、船の形とつながる向きを添えて返すこと", () => {
    const { cells } = createFleetPuzzleBoardView(board, extendedMarks);

    expect(cells.slice(0, 4)).toEqual([
      {
        given: "left",
        mark: "ship",
        ship: {
          shape: "left",
          connectedSides: ["right"],
          found: true,
          violation: null,
        },
      },
      {
        given: null,
        mark: "ship",
        ship: {
          shape: "right",
          connectedSides: ["left"],
          found: true,
          violation: null,
        },
      },
      { given: null, mark: null, ship: null },
      { given: null, mark: "water", ship: null },
    ]);
  });

  test("行と列の数字の比べと、押すと海になる空白が残っているかを返すこと", () => {
    const { lines } = createFleetPuzzleBoardView(
      board,
      extendedMarks.with(4, "water").with(5, "water"),
    );

    expect(
      lines.map(({ clue, state, fillable }) => [clue, state, fillable]),
    ).toEqual([
      [2, "exact", true],
      [0, "exact", false],
      [1, "short", false],
      [2, "short", false],
      [1, "exact", true],
      [0, "exact", true],
    ]);
  });

  describe("まだ落ち着いていない船がある場合", () => {
    const touchingMarks = initialMarks.with(4, "ship");

    test("置いた船は描き、知らせは落ち着いた盤面から読むこと", () => {
      const view = createFleetPuzzleBoardView(
        board,
        touchingMarks,
        initialMarks,
      );

      expect(view.cells[4]?.ship?.shape).toBe("undecided");
      expect(view.touchingPairs).toEqual([]);
      expect(view.lines.map(({ state }) => state)).not.toContain("over");
    });
  });

  describe("見つけた船の隣に、まだ落ち着いていない船を置いた場合", () => {
    const settledView = createFleetPuzzleBoardView(board, extendedMarks);
    const view = createFleetPuzzleBoardView(
      board,
      extendedMarks.with(4, "ship"),
      extendedMarks,
    );

    test("見つけた船の形とつながる向きを変えないこと", () => {
      const found = view.cells.slice(0, 2);

      expect(found).toEqual(settledView.cells.slice(0, 2));
    });

    test("置いた船は、見つけた船へつなげず、まだ形の決まらない船にすること", () => {
      const { ship } = view.cells[4] ?? {};

      expect(ship).toMatchObject({
        shape: "undecided",
        connectedSides: [],
        found: false,
      });
    });

    test("落ち着くと、ひと続きの船として見せること", () => {
      const { cells } = createFleetPuzzleBoardView(
        board,
        extendedMarks.with(4, "ship"),
      );

      expect(cells[1]?.ship?.found).toBe(false);
      expect(cells[1]?.ship?.connectedSides).toEqual(["left", "down"]);
    });
  });

  test("見つけた船のマスをなぞって消しかけている間は、残りを見つけた船にしないこと", () => {
    const { cells } = createFleetPuzzleBoardView(
      board,
      extendedMarks.with(1, null),
      extendedMarks,
    );

    expect(cells[0]?.ship?.found).toBe(false);
  });

  test("くっついた船には、両端が決まっていても見つけた印を付けないこと", () => {
    const { cells, fleet } = createFleetPuzzleBoardView(
      board,
      extendedMarks.with(5, "ship"),
    );

    expect(cells[0]?.ship?.found).toBe(false);
    expect(fleet[0]?.foundCount).toBe(0);
  });

  const violationCases = [
    [
      "くっついた船",
      extendedMarks.with(5, "ship"),
      [
        [0, "misplaced"],
        [1, "misplaced"],
        [5, "misplaced"],
      ],
      [
        [2, false],
        [1, false],
      ],
    ],
    [
      "長すぎる船",
      extendedMarks.with(2, "ship"),
      [
        [0, "misplaced"],
        [1, "misplaced"],
        [2, "misplaced"],
      ],
      [
        [2, true],
        [1, false],
      ],
    ],
    [
      "多すぎる船",
      initialMarks
        .with(3, "water")
        .with(5, "water")
        .with(6, "ship")
        .with(7, "water")
        .with(8, "ship"),
      [
        [6, "surplus"],
        [8, "surplus"],
      ],
      [
        [2, false],
        [1, true],
      ],
    ],
  ] as const;

  test.each(violationCases)(
    "%s のマスに船ごと反し方を付け、一覧の当たる長さにも示すこと",
    (_, marks, violatingCells, fleet) => {
      const view = createFleetPuzzleBoardView(board, marks);

      expect(listViolatingCells(view)).toEqual(violatingCells);
      expect(
        view.fleet.map(({ length, violated }) => [length, violated]),
      ).toEqual(fleet);
    },
  );
});
