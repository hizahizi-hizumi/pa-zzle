import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleMarks,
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
          violation: null,
        },
      },
      {
        given: null,
        mark: "ship",
        ship: {
          shape: "right",
          connectedSides: ["left"],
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

  describe("なぞっている途中の船がある場合", () => {
    const tracingMarks = extendedMarks.with(2, "ship");

    test("船の形は、なぞった所までの長さで返すこと", () => {
      const view = createFleetPuzzleBoardView(
        board,
        tracingMarks,
        extendedMarks,
      );
      const shapes = view.cells.slice(0, 3).map(({ ship }) => ship?.shape);

      expect(shapes).toEqual(["left", "middle", "right"]);
    });

    test("知らせは、指を離した操作までの盤面から読むこと", () => {
      const view = createFleetPuzzleBoardView(
        board,
        tracingMarks,
        extendedMarks,
      );

      expect(listViolatingCells(view)).toEqual([]);
      expect(view.overlongRuns).toEqual([]);
      expect(view.lines.map(({ state }) => state)).not.toContain("over");
    });
  });

  describe("一覧でへこませる船", () => {
    /** 船が数字に届かず、海を付けるまで両端の決まらない盤面。 */
    const openBoard = {
      ...parseFleetPuzzleBoard(
        "5x5|33222221111|44444|44444|T..M.....................",
      ),
      rowClues: [5, 5, 5, 5, 5],
      columnClues: [5, 5, 5, 5, 5],
    };
    const openMarks = createInitialFleetPuzzleMarks(openBoard);

    function placeShips(cellIndices: readonly number[]): FleetPuzzleMarks {
      return openMarks.map((mark, cellIndex) =>
        cellIndices.includes(cellIndex) ? "ship" : mark,
      );
    }

    const markCases = [
      ["見えている端と途中だけの盤面", [], [0, 0, 0]],
      ["1マス置いた船", [22], [0, 0, 1]],
      ["2マスに伸ばした船", [22, 23], [0, 1, 0]],
      ["3マスに伸ばした船", [21, 22, 23], [1, 0, 0]],
      ["一覧のいちばん長い船より長い船", [20, 21, 22, 23], [0, 0, 0]],
      ["曲がった船", [17, 22, 23], [0, 0, 0]],
      ["斜めにくっついた船", [16, 22, 23], [0, 0, 0]],
      ["見えている端とつないだ船", [5], [0, 1, 0]],
      ["先が切れている、見えている途中とつないだ船", [2], [0, 0, 0]],
      ["一覧の数を超えて置いた船", [10, 12, 14, 20, 22, 24], [0, 0, 4]],
    ] as const;

    test.each(markCases)(
      "%s を、両端が決まらなくても、1隻の船に見える長さに、一覧の数まで数えること",
      (_, cellIndices, expected) => {
        const { fleet } = createFleetPuzzleBoardView(
          openBoard,
          placeShips(cellIndices),
        );

        expect(fleet.map(({ markedCount }) => markedCount)).toEqual(expected);
      },
    );

    const surplusCells = [10, 12, 14, 20, 22, 24] as const;

    test("置いただけで一覧の数を超えても、多すぎる知らせを出さないこと", () => {
      const { fleet } = createFleetPuzzleBoardView(
        openBoard,
        placeShips(surplusCells),
      );

      expect(fleet[2]).toMatchObject({ surplusCount: 0, violated: false });
    });

    test("両端の決まった船が一覧の数を超えると、多い数を知らせること", () => {
      const { fleet } = createFleetPuzzleBoardView(
        openBoard,
        placeShips(surplusCells).map((mark) => mark ?? "water"),
      );

      expect(fleet[2]).toMatchObject({
        markedCount: 4,
        surplusCount: 2,
        violated: true,
      });
    });

    test("なぞって伸ばしている間は、指を離した操作までの長さに付けておくこと", () => {
      const { fleet } = createFleetPuzzleBoardView(
        openBoard,
        placeShips([22, 23]),
        placeShips([22]),
      );

      expect(fleet.map(({ markedCount }) => markedCount)).toEqual([0, 0, 1]);
    });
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
