import {
  createInitialFleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";

describe("createFleetPuzzleBoardView", () => {
  /**
   * ```
   * L . .
   * . . .
   * . . .
   * ```
   */
  const board = parseFleetPuzzleBoard("3x3|21|201|210|L........");
  const marks = createInitialFleetPuzzleMarks(board)
    .with(1, "ship")
    .with(3, "water")
    .with(8, "ship");

  test("見えているマスと置いたマスを、船の形とつながる向きを添えて返すこと", () => {
    const { cells } = createFleetPuzzleBoardView(board, marks);

    expect(cells.slice(0, 4)).toEqual([
      {
        given: true,
        mark: "ship",
        ship: { shape: "left", connectedSides: ["right"] },
        violating: false,
      },
      {
        given: false,
        mark: "ship",
        ship: { shape: "undecided", connectedSides: ["left"] },
        violating: false,
      },
      { given: false, mark: null, ship: null, violating: false },
      { given: false, mark: "water", ship: null, violating: false },
    ]);
  });

  test("行と列の数字の比べと、船の一覧を返すこと", () => {
    const { lines, fleet } = createFleetPuzzleBoardView(board, marks);

    expect(lines.map(({ clue, state }) => [clue, state])).toEqual([
      [2, "exact"],
      [0, "exact"],
      [1, "exact"],
      [2, "short"],
      [1, "exact"],
      [0, "over"],
    ]);
    expect(fleet.map(({ length }) => length)).toEqual([2, 1]);
  });

  const violationCases = [
    ["くっついた船", marks.with(5, "ship").with(8, null), [1, 5]],
    ["長すぎる船", marks.with(2, "ship").with(8, null), [0, 1, 2]],
    [
      "多すぎる船",
      createInitialFleetPuzzleMarks(board)
        .with(6, "ship")
        .with(3, "water")
        .with(7, "water")
        .with(5, "water")
        .with(8, "ship"),
      [6, 8],
    ],
  ] as const;

  test.each(violationCases)(
    "%s のマスを違反として返すこと",
    (_, violatingMarks, expected) => {
      const { cells } = createFleetPuzzleBoardView(board, violatingMarks);

      expect(
        cells.flatMap(({ violating }, cellIndex) =>
          violating ? [cellIndex] : [],
        ),
      ).toEqual(expected);
    },
  );
});
